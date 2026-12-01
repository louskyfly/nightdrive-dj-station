/* Écran récepteur — affiche la portion d'image assignée à un appareil */

import { fitRect, DEVICE_TYPES } from './utils.js';

const $ = (s) => document.querySelector(s);
const params = new URLSearchParams(location.search);
const target = params.get('d') || 'all';
const isAll = target === 'all';

const cv = $('#cv');
const ctx = cv.getContext('2d', { alpha: false });
const idle = $('#idle');
const hud = $('#hud');
const fsBtn = $('#fsBtn');
const hint = $('#hint');

let state = null;
let img = null;
let imgUrl = null;
let device = null;
let connected = false;
let guides = true;
let vw = 1;
let vh = 1;
let dpr = 1;
let hudTimer = 0;

const TYPE_LABEL = { ipad: 'iPad', phone: 'Téléphone', screen: 'Écran' };
const WALL_KEY = 'nightdrive.wall.v1';

let localMode = false;

function readLocalState() {
  try {
    const raw = localStorage.getItem(WALL_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (!d || !Array.isArray(d.devices) || !d.devices.length) return null;
    return { wall: d.wall, image: d.image, devices: d.devices };
  } catch {
    return null;
  }
}

/* ----------------------------- canvas ----------------------------- */

function fitCanvas() {
  dpr = Math.min(2.5, window.devicePixelRatio || 1);
  vw = window.innerWidth;
  vh = window.innerHeight;
  cv.width = Math.max(1, Math.round(vw * dpr));
  cv.height = Math.max(1, Math.round(vh * dpr));
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingQuality = 'high';
  draw();
}

function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, vw, vh);

  const hasImage = !!(state && state.image && img);
  const hasDevice = isAll || !!device;

  if (!hasImage || !hasDevice) {
    idle.classList.remove('hidden');
    updateIdle();
    return;
  }
  idle.classList.add('hidden');

  if (isAll) drawWall();
  else drawDevice();
}

function drawWall() {
  const aspect = state.wall.aspect || 16 / 9;
  const W = 1000;
  const H = 1000 / aspect;
  const s = Math.min(vw / W, vh / H);
  const ox = (vw - W * s) / 2;
  const oy = (vh - H * s) / 2;

  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(s, s);
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);

  const fit = fitRect(img.naturalWidth, img.naturalHeight, W, H, state.wall.imgFit);
  ctx.drawImage(img, fit.x, fit.y, fit.w, fit.h);

  if (guides) {
    ctx.textAlign = 'left';
    state.devices.forEach((d, i) => {
      const x = d.x * W;
      const y = d.y * H;
      const w = d.w * W;
      const h = d.h * H;
      ctx.strokeStyle = 'rgba(255,255,255,.35)';
      ctx.lineWidth = 1 / s;
      ctx.strokeRect(x, y, w, h);
      const label = `${i + 1} · ${d.name || ''}`;
      ctx.font = `${Math.max(9, 11 / s)}px "Segoe UI", system-ui, sans-serif`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(x + 6 / s, y + 6 / s, tw + 10 / s, 16 / s);
      ctx.fillStyle = 'rgba(255,255,255,.8)';
      ctx.fillText(label, x + 11 / s, y + 17 / s);
    });
  }
  ctx.restore();
}

function drawDevice() {
  if (!device || !state.image) return;
  const wall = state.wall;
  const W = 1000;
  const H = 1000 / (wall.aspect || 16 / 9);

  if (wall.mode === 'same') {
    const s = Math.max(vw / img.naturalWidth, vh / img.naturalHeight);
    const w = img.naturalWidth * s;
    const h = img.naturalHeight * s;
    ctx.drawImage(img, (vw - w) / 2, (vh - h) / 2, w, h);
    return;
  }

  const tile = { x: device.x * W, y: device.y * H, w: device.w * W, h: device.h * H };
  const fit = fitRect(img.naturalWidth, img.naturalHeight, W, H, wall.imgFit);

  const ix = Math.max(tile.x, fit.x);
  const iy = Math.max(tile.y, fit.y);
  const ix2 = Math.min(tile.x + tile.w, fit.x + fit.w);
  const iy2 = Math.min(tile.y + tile.h, fit.y + fit.h);
  if (ix2 <= ix || iy2 <= iy) return;

  const sx = ((ix - fit.x) / fit.w) * img.naturalWidth;
  const sy = ((iy - fit.y) / fit.h) * img.naturalHeight;
  const sw = ((ix2 - ix) / fit.w) * img.naturalWidth;
  const sh = ((iy2 - iy) / fit.h) * img.naturalHeight;

  const s = Math.max(vw / tile.w, vh / tile.h);
  const ox = (vw - tile.w * s) / 2;
  const oy = (vh - tile.h * s) / 2;

  ctx.drawImage(
    img,
    sx, sy, sw, sh,
    ox + (ix - tile.x) * s,
    oy + (iy - tile.y) * s,
    (ix2 - ix) * s,
    (iy2 - iy) * s
  );
}

/* ------------------------------ état ------------------------------ */

function updateHud() {
  const name = isAll ? 'Mur complet' : device?.name || 'Écran';
  $('#hudName').textContent = name;
  const type = device ? TYPE_LABEL[device.type] || 'Écran' : 'Aperçu';
  const dims = device && DEVICE_TYPES[device.type] ? ` · ${DEVICE_TYPES[device.type].w}×${DEVICE_TYPES[device.type].h}` : '';
  const status = localMode ? ' · aperçu local' : connected ? '' : ' · reconnexion…';
  $('#hudSub').textContent = type + dims + status;
  $('#dot').classList.toggle('off', !connected && !localMode);
  showHud();
}

function updateIdle() {
  const name = isAll ? 'MUR COMPLET' : device?.name || 'ÉCRAN';
  $('#idleName').textContent = name.toUpperCase();
  let msg = 'En attente du contenu…';
  if (!connected && !localMode) msg = 'Serveur hors ligne — mode aperçu indisponible.';
  else if (state && !state.image) msg = 'Aucune image sélectionnée sur la station.';
  else if (!isAll && !device) msg = 'Cet appareil n\'est plus dans la scène.';
  else if (state && state.image && !img) msg = 'Chargement de l\'image…';
  $('#idleMsg').textContent = msg;
}

function showHud() {
  hud.classList.remove('hide');
  fsBtn.classList.remove('hide');
  hint.classList.remove('hide');
  clearTimeout(hudTimer);
  hudTimer = setTimeout(() => {
    hud.classList.add('hide');
    fsBtn.classList.add('hide');
    hint.classList.add('hide');
  }, 4200);
}

function applyState(next) {
  state = next;
  if (!isAll) {
    device = (state.devices || []).find((d) => d.id === target) || null;
  }
  if (state.image?.url && state.image.url !== imgUrl) {
    loadImage(state.image.url);
  } else {
    updateHud();
    draw();
  }
  updateIdle();
}

function loadImage(url) {
  imgUrl = url;
  const im = new Image();
  im.onload = () => {
    img = im;
    draw();
    updateHud();
  };
  im.onerror = () => {
    img = null;
    imgUrl = null;
    draw();
  };
  im.src = url;
}

/* ---------------------------- réseau ----------------------------- */

async function boot() {
  fitCanvas();

  let online = false;
  try {
    const res = await fetch('/api/state', { cache: 'no-store' });
    if (!res.ok) throw new Error('offline');
    const data = await res.json();
    if (!data || !Array.isArray(data.devices)) throw new Error('bad state');
    applyState(data);
    connected = true;
    online = true;
  } catch {
    connected = false;
  }

  if (!online) {
    const local = readLocalState();
    if (local) {
      localMode = true;
      applyState(local);
    } else {
      updateIdle();
    }
  }

  let es = null;
  const connectSSE = () => {
    if (es) return;
    es = new EventSource('/api/events');
    es.addEventListener('state', (ev) => {
      connected = true;
      localMode = false;
      try {
        applyState(JSON.parse(ev.data));
        updateHud();
      } catch {}
    });
    es.onopen = () => {
      connected = true;
      localMode = false;
      updateHud();
      draw();
    };
    es.onerror = () => {
      connected = false;
      if (!localMode) updateHud();
    };
  };
  if (online) connectSSE();

  // même navigateur, sans serveur : la scène sauvegardée sert d'aperçu
  window.addEventListener('storage', (ev) => {
    if (ev.key !== WALL_KEY) return;
    const local = readLocalState();
    if (!local) return;
    localMode = true;
    connected = false;
    applyState(local);
    updateHud();
  });

  // filet de sécurité si SSE est bloqué
  setInterval(async () => {
    if (connected) return;
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) return;
      applyState(await res.json());
      connected = true;
      localMode = false;
      updateHud();
      connectSSE();
    } catch {}
  }, 5000);

  if ('wakeLock' in navigator) {
    navigator.wakeLock.request('screen').catch(() => {});
  }
}

/* --------------------------- interactions ------------------------ */

fsBtn.addEventListener('click', async (ev) => {
  ev.stopPropagation();
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    hint.textContent = 'Plein écran indisponible — ajoutez à l\'écran d\'accueil';
    showHud();
  }
});

document.addEventListener('pointerdown', () => showHud());

window.addEventListener('keydown', (ev) => {
  if (ev.key === 'g' || ev.key === 'G') {
    guides = !guides;
    draw();
    showHud();
  }
  if (ev.key === 'f' || ev.key === 'F') fsBtn.click();
});

window.addEventListener('resize', () => fitCanvas());
window.addEventListener('orientationchange', () => setTimeout(fitCanvas, 260));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) fitCanvas();
});

boot().then(showHud);
