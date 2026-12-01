'use strict';

/**
 * DJ Station — serveur local
 * Sert l'application (public/), la bibliothèque musicale (music/),
 * les images importées (data/) et synchronise le mur d'images
 * entre plusieurs appareils via SSE.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { exec } = require('child_process');

const ROOT = __dirname;
const PUBLIC = path.join(ROOT, 'public');
const MUSIC_DIR = path.join(ROOT, 'music');
const DATA_DIR = path.join(ROOT, 'data');

for (const dir of [PUBLIC, MUSIC_DIR, DATA_DIR]) fs.mkdirSync(dir, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.aac': 'audio/aac',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
  '.flac': 'audio/flac',
  '.opus': 'audio/opus',
  '.txt': 'text/plain; charset=utf-8',
};

const AUDIO_EXT = new Set(['.mp3', '.m4a', '.aac', '.wav', '.ogg', '.flac', '.opus', '.webm']);

/* ------------------------------------------------------------------ */
/* État partagé du mur d'images                                        */
/* ------------------------------------------------------------------ */

function defaultState() {
  return {
    version: 1,
    client: null,
    wall: { aspect: 16 / 9, imgFit: 'cover', mode: 'split' },
    image: null, // { url, w, h, name }
    devices: [],
    updatedAt: Date.now(),
  };
}

let state = defaultState();
let version = 1;
const sseClients = new Set();

function broadcast() {
  const payload = 'event: state\ndata: ' + JSON.stringify(state) + '\n\n';
  for (const res of sseClients) {
    try {
      res.write(payload);
    } catch {
      sseClients.delete(res);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Utilitaires HTTP                                                    */
/* ------------------------------------------------------------------ */

function sendJSON(res, code, data) {
  const body = JSON.stringify(data);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(new Error('too_large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function safeJoin(base, target) {
  const full = path.normalize(path.join(base, target));
  if (!full.startsWith(path.normalize(base + path.sep))) return null;
  return full;
}

function serveFile(req, res, filePath, cache = 'no-cache') {
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('404 — introuvable');
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const type = MIME[ext] || 'application/octet-stream';

    // Support des requêtes Range (lecture audio, scrubbing vidéo…)
    const range = req.headers.range;
    if (range && /^bytes=/.test(range)) {
      const match = /bytes=(\d*)-(\d*)/.exec(range);
      let start = match[1] ? parseInt(match[1], 10) : 0;
      let end = match[2] ? parseInt(match[2], 10) : stat.size - 1;
      if (Number.isNaN(start) || start < 0) start = 0;
      if (Number.isNaN(end) || end >= stat.size) end = stat.size - 1;
      if (start > end) {
        res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` });
        res.end();
        return;
      }
      res.writeHead(206, {
        'Content-Type': type,
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Cache-Control': cache,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes',
      'Cache-Control': cache,
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

/* ------------------------------------------------------------------ */
/* Routes                                                              */
/* ------------------------------------------------------------------ */

function lanAddresses() {
  const out = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal && !net.address.startsWith('169.254.')) {
        out.push(net.address);
      }
    }
  }
  const rank = (ip) => {
    if (ip.startsWith('192.168.')) return 0;
    if (ip.startsWith('10.')) return 1;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(ip)) return 2;
    return 3;
  };
  return out.sort((a, b) => rank(a) - rank(b));
}

let PORT = 3000;

function apiInfo(req, res) {
  const ips = lanAddresses();
  sendJSON(res, 200, {
    port: PORT,
    ips,
    urls: ips.map((ip) => `http://${ip}:${PORT}`),
    host: `http://localhost:${PORT}`,
    version,
  });
}

function apiMusic(req, res) {
  fs.readdir(MUSIC_DIR, { withFileTypes: true }, (err, entries) => {
    if (err) return sendJSON(res, 200, { tracks: [], folder: MUSIC_DIR });
    const tracks = entries
      .filter((e) => e.isFile() && AUDIO_EXT.has(path.extname(e.name).toLowerCase()))
      .map((e) => {
        const full = path.join(MUSIC_DIR, e.name);
        let size = 0;
        try {
          size = fs.statSync(full).size;
        } catch {}
        return {
          name: e.name,
          label: path.basename(e.name, path.extname(e.name)),
          size,
          url: '/music/' + encodeURIComponent(e.name),
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    sendJSON(res, 200, { tracks, folder: MUSIC_DIR });
  });
}

async function apiUploadImage(req, res) {
  const url = new URL(req.url, 'http://x');
  const name = (url.searchParams.get('name') || 'image').slice(0, 120);
  const type = (req.headers['content-type'] || 'image/jpeg').split(';')[0];
  const extByType = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif',
  };
  const ext = extByType[type] || path.extname(name).toLowerCase() || '.jpg';
  if (!MIME[ext]) return sendJSON(res, 400, { error: 'format_non_supporte' });

  try {
    const body = await readBody(req, 20 * 1024 * 1024);
    if (!body.length) return sendJSON(res, 400, { error: 'fichier_vide' });
    const file = `img-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}${ext}`;
    fs.writeFileSync(path.join(DATA_DIR, file), body);
    sendJSON(res, 200, { url: '/data/' + file, name });
  } catch (e) {
    sendJSON(res, 413, { error: e.message === 'too_large' ? 'trop_volumineux' : 'erreur' });
  }
}

async function apiSetState(req, res) {
  try {
    const raw = await readBody(req, 512 * 1024);
    const next = JSON.parse(raw.toString('utf8'));
    if (!next || typeof next !== 'object' || !Array.isArray(next.devices)) {
      return sendJSON(res, 400, { error: 'state_invalide' });
    }
    version += 1;
    state = {
      version,
      client: next.client || null,
      wall: next.wall || state.wall,
      image: next.image === undefined ? state.image : next.image,
      devices: next.devices,
      updatedAt: Date.now(),
    };
    broadcast();
    sendJSON(res, 200, { ok: true, version });
  } catch (e) {
    sendJSON(res, 400, { error: 'json_invalide' });
  }
}

function apiEvents(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 2000\n\n');
  res.write('event: state\ndata: ' + JSON.stringify(state) + '\n\n');
  sseClients.add(res);
  const ping = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {}
  }, 25000);
  req.on('close', () => {
    clearInterval(ping);
    sseClients.delete(res);
  });
}

function router(req, res) {
  const url = new URL(req.url, 'http://localhost');
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    pathname = url.pathname;
  }

  if (pathname === '/api/info') return apiInfo(req, res);
  if (pathname === '/api/music') return apiMusic(req, res);
  if (pathname === '/api/state' && req.method === 'GET') return sendJSON(res, 200, state);
  if (pathname === '/api/state' && (req.method === 'PUT' || req.method === 'POST')) return apiSetState(req, res);
  if (pathname === '/api/events') return apiEvents(req, res);
  if (pathname === '/api/image' && req.method === 'POST') return apiUploadImage(req, res);

  if (pathname.startsWith('/data/')) {
    const file = safeJoin(DATA_DIR, pathname.slice('/data/'.length));
    if (!file) return sendJSON(res, 403, { error: 'interdit' });
    return serveFile(req, res, file, 'public, max-age=86400');
  }

  if (pathname.startsWith('/music/')) {
    const file = safeJoin(MUSIC_DIR, pathname.slice('/music/'.length));
    if (!file) return sendJSON(res, 403, { error: 'interdit' });
    return serveFile(req, res, file, 'public, max-age=3600');
  }

  if (pathname === '/' || pathname === '/index.html') {
    return serveFile(req, res, path.join(PUBLIC, 'index.html'));
  }
  if (pathname === '/screen' || pathname === '/screen/' || pathname === '/screen.html') {
    return serveFile(req, res, path.join(PUBLIC, 'screen.html'));
  }

  const file = safeJoin(PUBLIC, pathname.replace(/^\/+/, ''));
  if (!file) return sendJSON(res, 403, { error: 'interdit' });
  return serveFile(req, res, file);
}

const server = http.createServer((req, res) => {
  try {
    router(req, res);
  } catch (err) {
    console.error(err);
    if (!res.headersSent) sendJSON(res, 500, { error: 'serveur' });
  }
});

function listen(port) {
  server.once('error', (err) => {
    if (err.code === 'EADDRINUSE' && port < 3120) {
      listen(port + 1);
    } else {
      console.error('Impossible de démarrer le serveur :', err.message);
      process.exit(1);
    }
  });
  server.listen(port, '0.0.0.0', () => {
    PORT = port;
    const urls = lanAddresses().map((ip) => `http://${ip}:${port}`);
    console.log('');
    console.log('  ====================================================');
    console.log('                 D J   S T A T I O N');
    console.log('  ====================================================');
    console.log('');
    console.log(`   Cette machine :  http://localhost:${port}`);
    urls.forEach((u) => console.log(`   Appareils LAN :  ${u}`));
    console.log('');
    console.log(`   Musique       :  ${MUSIC_DIR}`);
    console.log('   Arret         :  Ctrl + C');
    console.log('');
    if (process.argv.includes('--open')) {
      const cmd = process.platform === 'win32' ? `start "" "http://localhost:${port}"` : `open "http://localhost:${port}"`;
      exec(cmd);
    }
  });
}

listen(Number(process.env.PORT) || 3100);
