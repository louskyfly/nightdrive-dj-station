/* Mur d'images — composition multi-écrans + synchronisation */

import { clamp, uid, fitRect, debounce, DEVICE_TYPES, deviceAspect } from './utils.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const KEY = 'nightdrive.wall.v1';
const CLIENT_ID = 'ctl-' + Math.random().toString(36).slice(2, 10);
const GAP = 9;

const ICONS = {
  ipad: '<svg viewBox="0 0 24 24"><rect x="3.2" y="5" width="17.6" height="14" rx="2"/><circle cx="12" cy="16.6" r=".7" fill="currentColor" stroke="none"/></svg>',
  phone: '<svg viewBox="0 0 24 24"><rect x="7" y="2.6" width="10" height="18.8" rx="2.2"/><path d="M10.5 5h3"/></svg>',
  screen: '<svg viewBox="0 0 24 24"><rect x="2.5" y="4.5" width="19" height="12" rx="1.4"/><path d="M9 20h6M12 16.5V20"/></svg>',
};

export class Wall {
  constructor({ notify }) {
    this.notify = notify || (() => {});
    this.state = {
      wall: { aspect: 16 / 9, imgFit: 'cover', mode: 'split' },
      image: null,
      devices: [],
    };
    this.selectedId = null;
    this.frameW = 800;
    this.frameH = 450;
    this.tiles = new Map();
    this.previews = new Map();
    this.img = null;
    this.info = { urls: [], host: location.origin };
    this.serverOnline = false;
    this._demoMode = false;

    this._cacheEls();
    let firstRun = false;
    try {
      firstRun = !localStorage.getItem(KEY);
    } catch {}
    this._firstRun = firstRun;
    this._restore();
    this._wire();
    this._syncControls();
    this._initServer();
    this._renderAll();
  }

  _cacheEls() {
    this.frame = $('#wallFrame');
    this.tilesEl = $('#tiles');
    this.bg = $('#wallBg');
    this.empty = $('#wallEmpty');
    this.drop = $('#wallDrop');
    this.thumb = $('#wallThumb');
    this.deviceList = $('#deviceList');
    this.countEl = $('#deviceCount');
    this.previewStrip = $('#previewStrip');
    this.stage = $('#stage');
  }

  /* --------------------------- état --------------------------- */

  _restore() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data.wall) this.state.wall = { ...this.state.wall, ...data.wall };
      if (data.devices) this.state.devices = data.devices;
      if (data.image && data.image.url && !data.image.url.startsWith('blob:')) this.state.image = data.image;
    } catch {}
  }

  cleanDevices() {
    return this.state.devices.map((d) => ({
      id: d.id,
      name: d.name,
      type: d.type,
      x: d.x,
      y: d.y,
      w: d.w,
      h: d.h,
      custom: !!d.custom,
    }));
  }

  save = debounce(() => {
    try {
      const image = this.state.image && !this.state.image.url.startsWith('blob:') ? this.state.image : null;
      localStorage.setItem(KEY, JSON.stringify({ wall: this.state.wall, devices: this.cleanDevices(), image }));
    } catch {}
    this._push();
  }, 220);

  _push = debounce(() => {
    if (!this.serverOnline) return;
    fetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client: CLIENT_ID,
        wall: this.state.wall,
        image: this.state.image,
        devices: this.cleanDevices(),
      }),
    }).catch(() => {});
  }, 90);

  async _initServer() {
    try {
      const info = await fetch('/api/info').then((r) => r.json());
      this.info = info;
      this.serverOnline = true;
      this._updateShareUI();

      const remote = await fetch('/api/state').then((r) => r.json());
      if (remote && remote.devices && remote.devices.length) {
        this.state.wall = remote.wall || this.state.wall;
        this.state.devices = remote.devices;
        if (remote.image) this.state.image = remote.image;
        this._syncControls();
        this._renderAll();
        this._loadStateImage();
      } else {
        this._push();
      }

      // premier lancement : petit exemple pour montrer la découpe
      if (this._firstRun && !this.state.devices.length && !this.state.image) {
        this.loadDemo(true);
      }

      const es = new EventSource('/api/events');
      this._es = es;
      es.addEventListener('state', (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data.client === CLIENT_ID) return;
          if (!data.devices?.length) return;
          this.state.wall = data.wall || this.state.wall;
          this.state.devices = data.devices;
          if (data.image) this.state.image = data.image;
          this._syncControls();
          this._renderAll();
          this._loadStateImage();
        } catch {}
      });
      es.onerror = () => {
        this.serverOnline = false;
        this._updateShareUI();
      };
      es.onopen = () => {
        this.serverOnline = true;
        this._updateShareUI();
        if (this.state.devices.length) this._push();
      };
    } catch {
      this.serverOnline = false;
      this._updateShareUI();
      if (this._firstRun && !this.state.devices.length && !this.state.image) this.loadDemo(true);
    }
  }

  _syncControls() {
    const sel = $('#wallAspect');
    const opts = [...sel.options];
    const match = opts.find((o) => Math.abs(parseFloat(o.value) - this.state.wall.aspect) < 0.02);
    if (match) sel.value = match.value;
    $('#wallFit').value = this.state.wall.imgFit;
    $$('#wallMode button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === this.state.wall.mode)));
    if (this.state.image) {
      this.thumb.src = this.state.image.url;
      this.thumb.hidden = false;
      $('#wallDropHint').style.display = 'none';
      this._loadStateImage();
    }
    this.frame.style.setProperty('--ratio', this.state.wall.aspect);
  }

  _updateShareUI() {
    const badge = $('#wallHint');
    if (!badge) return;
    if (this.serverOnline) {
      badge.textContent = 'Glissez les écrans, redimensionnez avec la poignée.';
    } else {
      badge.textContent = 'Serveur hors ligne — lancez start.bat pour diffuser sur d\'autres appareils.';
    }
  }

  /* --------------------------- image -------------------------- */

  _loadStateImage() {
    if (!this.state.image?.url) {
      this.img = null;
      this._renderAll();
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      this.img = img;
      this.thumb.src = this.state.image.url;
      this.thumb.hidden = false;
      $('#wallDropHint').style.display = 'none';
      this._renderAll();
    };
    img.onerror = () => {
      this.img = null;
      this.notify('Image introuvable', 'err');
      this._renderAll();
    };
    img.src = this.state.image.url;
  }

  async _setImageFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      this.notify('Ce fichier n\'est pas une image', 'err');
      return;
    }
    this.notify('Import de l\'image…');
    const blobUrl = URL.createObjectURL(file);
    let dims;
    try {
      dims = await new Promise((resolve, reject) => {
        const i = new Image();
        i.onload = () => resolve({ w: i.naturalWidth, h: i.naturalHeight });
        i.onerror = reject;
        i.src = blobUrl;
      });
    } catch {
      this.notify('Image illisible', 'err');
      return;
    }

    let finalUrl = blobUrl;
    if (this.serverOnline) {
      try {
        const res = await fetch('/api/image?name=' + encodeURIComponent(file.name), {
          method: 'POST',
          headers: { 'Content-Type': file.type || 'image/jpeg' },
          body: file,
        });
        if (res.ok) {
          const data = await res.json();
          finalUrl = data.url;
        }
      } catch {}
    } else if (file.size <= 2.2 * 1024 * 1024) {
      // hébergement statique : on garde l'image dans la scène sauvegardée
      try {
        finalUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      } catch {}
    }

    this.state.image = { url: finalUrl, w: dims.w, h: dims.h, name: file.name };
    this.thumb.src = finalUrl;
    this.thumb.hidden = false;
    $('#wallDropHint').style.display = 'none';
    this.save();
    this._loadStateImage();
    this._renderAll();
    this.notify('Image chargée · ' + dims.w + ' × ' + dims.h, 'ok');
  }

  async loadDemo(silent = false) {
    this.state.image = { url: 'assets/demo-wall.jpg', w: 2400, h: 1350, name: 'demo-wall.jpg' };
    this.thumb.src = this.state.image.url;
    this.thumb.hidden = false;
    $('#wallDropHint').style.display = 'none';
    if (!this.state.devices.length) {
      const types = ['ipad', 'phone', 'screen'];
      this.state.devices = types.map((type, i) => {
        const t = DEVICE_TYPES[type];
        return {
          id: uid('dev'),
          name: t.label + ' 1',
          type,
          x: 0.05 + i * 0.25,
          y: 0.2,
          w: 0.2,
          h: 0.4,
          custom: false,
        };
      });
      this.autoLayout('grid');
      if (!silent) this.notify('3 appareils de démonstration ajoutés', 'ok');
    } else {
      this.save();
      this._renderAll();
    }
    this._loadStateImage();
    if (!silent) this.notify('Visuel de démonstration chargé', 'ok');
  }

  /* ------------------------- appareils ------------------------ */

  _addDevice(type) {
    const t = DEVICE_TYPES[type] || DEVICE_TYPES.ipad;
    const count = this.state.devices.filter((d) => d.type === type).length + 1;
    const dev = {
      id: uid('dev'),
      name: t.label + (count > 1 ? ' ' + count : ''),
      type,
      x: 0.1,
      y: 0.1,
      w: 0.2,
      h: 0.5,
      custom: false,
    };
    const aspect = this.state.wall.aspect;
    let h = type === 'phone' ? 0.66 : 0.54;
    let w = (h * t.aspect) / aspect;
    if (w > 0.92) {
      w = 0.92;
      h = (w * aspect) / t.aspect;
    }
    dev.w = w;
    dev.h = h;
    dev.x = 0.5 - w / 2;
    dev.y = 0.5 - h / 2;

    const hasCustom = this.state.devices.some((d) => d.custom);
    this.state.devices.push(dev);
    this.selectedId = dev.id;
    if (!hasCustom && this.state.devices.length > 1) this.autoLayout('grid');
    else if (!hasCustom) this._centerDevice(dev);
    else {
      const n = this.state.devices.length - 1;
      dev.x = clamp(0.06 + (n % 5) * 0.06, 0, 1 - dev.w);
      dev.y = clamp(0.08 + (n % 4) * 0.07, 0, 1 - dev.h);
    }
    this.save();
    this._renderAll();
    this.notify(t.label + ' ajouté', 'ok');
  }

  _centerDevice(dev) {
    dev.x = 0.5 - dev.w / 2;
    dev.y = 0.5 - dev.h / 2;
  }

  _removeDevice(id) {
    this.state.devices = this.state.devices.filter((d) => d.id !== id);
    if (this.selectedId === id) this.selectedId = null;
    this.save();
    this._renderAll();
    this.notify('Appareil retiré');
  }

  autoLayout(kind = 'grid') {
    const devs = this.state.devices;
    const n = devs.length;
    if (!n) {
      this._renderAll();
      return;
    }
    const aspect = this.state.wall.aspect;
    const W = 1000;
    const H = 1000 / aspect;
    const gap = GAP;

    const apply = (d, x, y, w, h) => {
      d.x = clamp(x / W, 0, 1);
      d.y = clamp(y / H, 0, 1);
      d.w = clamp(w / W, 0.01, 1);
      d.h = clamp(h / H, 0.01, 1);
      d.custom = false;
    };

    if (kind === 'row' || kind === 'column') {
      if (kind === 'row') {
        const sumR = devs.reduce((s, d) => s + deviceAspect(d), 0);
        let h = (W - gap * (n + 1)) / sumR;
        if (h > H - gap * 2) h = H - gap * 2;
        const totalW = sumR * h + gap * (n - 1);
        let x = (W - totalW) / 2;
        const y = (H - h) / 2;
        for (const d of devs) {
          const w = h * deviceAspect(d);
          apply(d, x, y, w, h);
          x += w + gap;
        }
      } else {
        const sumInv = devs.reduce((s, d) => s + 1 / deviceAspect(d), 0);
        let w = (H - gap * (n + 1)) / sumInv;
        if (w > W - gap * 2) w = W - gap * 2;
        const totalH = devs.reduce((s, d) => s + w / deviceAspect(d), 0) + gap * (n - 1);
        let y = (H - totalH) / 2;
        const x = (W - w) / 2;
        for (const d of devs) {
          const h = w / deviceAspect(d);
          apply(d, x, y, w, h);
          y += h + gap;
        }
      }
    } else if (kind === 'spread') {
      const cols = Math.ceil(Math.sqrt(n * (W / H) * 0.6));
      const rows = Math.ceil(n / cols);
      const cw = (W - gap * (cols + 1)) / cols;
      const ch = (H - gap * (rows + 1)) / rows;
      devs.forEach((d, i) => {
        const r = Math.floor(i / cols);
        const c = i % cols;
        apply(d, gap + c * (cw + gap), gap + r * (ch + gap), cw, ch);
      });
    } else {
      // grille : lignes équilibrées, proportions d'écran respectées
      let rows = Math.round(Math.sqrt(n * (H / W)) + 0.001);
      rows = clamp(rows, 1, n);
      const perRow = [];
      let remaining = n;
      for (let r = 0; r < rows; r++) {
        const k = Math.ceil(remaining / (rows - r));
        perRow.push(k);
        remaining -= k;
      }
      const bandH = (H - gap * (rows + 1)) / rows;
      let y = gap;
      for (let r = 0; r < rows; r++) {
        const k = perRow[r];
        const rowDevs = devs.slice(perRow.slice(0, r).reduce((a, b) => a + b, 0), perRow.slice(0, r + 1).reduce((a, b) => a + b, 0));
        const sumR = rowDevs.reduce((s, d) => s + deviceAspect(d), 0);
        let h = (W - gap * (k + 1)) / sumR;
        if (h > bandH) h = bandH;
        const totalW = sumR * h + gap * (k - 1);
        let x = (W - totalW) / 2;
        const yy = y + (bandH - h) / 2;
        for (const d of rowDevs) {
          const w = h * deviceAspect(d);
          apply(d, x, yy, w, h);
          x += w + gap;
        }
        y += bandH + gap;
      }
    }
    this.save();
    this._renderAll();
  }

  /* --------------------------- rendu -------------------------- */

  _renderAll() {
    this.frame.style.setProperty('--ratio', this.state.wall.aspect);
    this.empty.classList.toggle('hidden', !!this.state.image);
    this._layoutFrame();
    this._renderDevices();
    this._renderTiles();
    this._renderPreviews();
    this._renderBg();
  }

  _layoutFrame() {
    if (!$('#view-wall') || $('#view-wall').classList.contains('hidden')) return;
    const rect = this.stage.getBoundingClientRect();
    const pad = 44;
    const aw = Math.max(120, rect.width - pad);
    const ah = Math.max(80, rect.height - pad);
    const aspect = this.state.wall.aspect;
    let w = aw;
    let h = w / aspect;
    if (h > ah) {
      h = ah;
      w = h * aspect;
    }
    this.frameW = w;
    this.frameH = h;
    this.frame.style.width = w + 'px';
    this.frame.style.height = h + 'px';
  }

  _renderBg() {
    if (!this.state.image?.url) {
      this.bg.style.backgroundImage = 'none';
      this.frame.classList.remove('has-image');
      return;
    }
    this.frame.classList.add('has-image');
    this.bg.style.backgroundImage = `url("${this.state.image.url}")`;
    if (!this.img) return;
    const fit = fitRect(this.img.naturalWidth, this.img.naturalHeight, this.frameW, this.frameH, this.state.wall.imgFit);
    this.bg.style.backgroundSize = `${fit.w}px ${fit.h}px`;
    this.bg.style.backgroundPosition = `${fit.x}px ${fit.y}px`;
  }

  _renderDevices() {
    this.countEl.textContent = this.state.devices.length;
    this.deviceList.innerHTML = '';
    this.state.devices.forEach((dev, i) => {
      const t = DEVICE_TYPES[dev.type] || DEVICE_TYPES.screen;
      const row = document.createElement('div');
      row.className = 'dev-row' + (dev.id === this.selectedId ? ' sel' : '');
      row.innerHTML = `
        <div class="dev-badge">${ICONS[dev.type] || ICONS.screen}</div>
        <div style="min-width:0">
          <input class="dev-name" value="${escapeAttr(dev.name)}" spellcheck="false" aria-label="Nom de l'appareil">
          <span class="dev-size">${t.label} · ${t.w}×${t.h}</span>
        </div>
        <div class="dev-actions">
          <button data-qr title="QR code / lien">QR</button>
          <button data-open title="Ouvrir l'écran">↗</button>
          <button data-del class="danger" title="Retirer">×</button>
        </div>`;
      row.addEventListener('pointerdown', () => {
        this.selectedId = dev.id;
        $$('.dev-row').forEach((r, j) => r.classList.toggle('sel', this.state.devices[j]?.id === dev.id));
        this._renderTiles();
      });
      const nameInput = row.querySelector('.dev-name');
      nameInput.addEventListener('input', () => {
        dev.name = nameInput.value.slice(0, 40);
        this.save();
        this._renderTiles();
        this._renderPreviews();
      });
      row.querySelector('[data-qr]').addEventListener('click', () => this.showQR(dev));
      row.querySelector('[data-open]').addEventListener('click', () => this.openScreen(dev));
      row.querySelector('[data-del]').addEventListener('click', () => this._removeDevice(dev.id));
      this.deviceList.appendChild(row);
    });
  }

  _renderTiles() {
    const alive = new Set(this.state.devices.map((d) => d.id));
    for (const [id, el] of this.tiles) {
      if (!alive.has(id)) {
        el.remove();
        this.tiles.delete(id);
      }
    }
    this.state.devices.forEach((dev, i) => {
      let el = this.tiles.get(dev.id);
      if (!el) {
        el = document.createElement('div');
        el.className = 'tile';
        el.innerHTML = `<canvas></canvas>
          <div class="tile-tag"><i></i><span></span></div>
          <div class="tile-num"></div>
          <div class="handle"></div>`;
        this.tilesEl.appendChild(el);
        this.tiles.set(dev.id, el);
        this._attachTile(el, dev);
      }
      el.dataset.id = dev.id;
      el.style.left = dev.x * 100 + '%';
      el.style.top = dev.y * 100 + '%';
      el.style.width = dev.w * 100 + '%';
      el.style.height = dev.h * 100 + '%';
      el.classList.toggle('sel', dev.id === this.selectedId);
      el.querySelector('.tile-tag span').textContent = dev.name;
      el.querySelector('.tile-num').textContent = String(i + 1).padStart(2, '0');
      this._paintTile(el, dev);
    });
  }

  _attachTile(el, dev) {
    let mode = null;
    let start = null;
    const onDown = (ev) => {
      if (ev.target.classList.contains('handle')) mode = 'resize';
      else mode = 'move';
      ev.preventDefault();
      ev.stopPropagation();
      this.selectedId = dev.id;
      this._renderDevices();
      this._renderTiles();
      el.setPointerCapture(ev.pointerId);
      const r = this.frame.getBoundingClientRect();
      start = {
        mx: ev.clientX,
        my: ev.clientY,
        x: dev.x,
        y: dev.y,
        w: dev.w,
        h: dev.h,
        fw: r.width,
        fh: r.height,
      };
    };
    const onMove = (ev) => {
      if (!start) return;
      const dx = (ev.clientX - start.mx) / start.fw;
      const dy = (ev.clientY - start.my) / start.fh;
      if (mode === 'move') {
        dev.x = clamp(start.x + dx, 0, 1 - dev.w);
        dev.y = clamp(start.y + dy, 0, 1 - dev.h);
      } else {
        dev.w = clamp(start.w + dx, 0.05, 1 - dev.x);
        dev.h = clamp(start.h + dy, 0.04, 1 - dev.y);
      }
      dev.custom = true;
      el.style.left = dev.x * 100 + '%';
      el.style.top = dev.y * 100 + '%';
      el.style.width = dev.w * 100 + '%';
      el.style.height = dev.h * 100 + '%';
      this._paintTile(el, dev);
      const pv = this.previews.get(dev.id);
      if (pv) this._paintPreview(pv, dev);
    };
    const onUp = () => {
      if (!start) return;
      start = null;
      this.save();
      this._renderPreviews();
    };
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  }

  _paintTile(el, dev) {
    const c = el.querySelector('canvas');
    if (!c) return;
    const fw = this.frameW;
    const fh = this.frameH;
    const vw = Math.max(2, Math.round(fw * dev.w));
    const vh = Math.max(2, Math.round(fh * dev.h));
    this._paintCanvas(c, dev, vw, vh);
  }

  _paintCanvas(canvas, dev, vw, vh) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(2, Math.floor(vw * dpr));
    canvas.height = Math.max(2, Math.floor(vh * dpr));
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, vw, vh);

    if (!this.img || !this.state.image) return;
    const img = this.img;

    if (this.state.wall.mode === 'same') {
      const s = Math.max(vw / img.naturalWidth, vh / img.naturalHeight);
      const w = img.naturalWidth * s;
      const h = img.naturalHeight * s;
      ctx.drawImage(img, (vw - w) / 2, (vh - h) / 2, w, h);
      return;
    }

    const W = this.frameW;
    const H = this.frameH;
    const fit = fitRect(img.naturalWidth, img.naturalHeight, W, H, this.state.wall.imgFit);
    const tile = { x: dev.x * W, y: dev.y * H, w: dev.w * W, h: dev.h * H };
    const ix = Math.max(tile.x, fit.x);
    const iy = Math.max(tile.y, fit.y);
    const ix2 = Math.min(tile.x + tile.w, fit.x + fit.w);
    const iy2 = Math.min(tile.y + tile.h, fit.y + fit.h);
    if (ix2 <= ix || iy2 <= iy) return;

    const sx = ((ix - fit.x) / fit.w) * img.naturalWidth;
    const sy = ((iy - fit.y) / fit.h) * img.naturalHeight;
    const sw = ((ix2 - ix) / fit.w) * img.naturalWidth;
    const sh = ((iy2 - iy) / fit.h) * img.naturalHeight;

    // le contenu de la tuile est ajusté pour couvrir la zone de l'écran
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

  _renderPreviews() {
    this.previewStrip.innerHTML = '';
    this.previews.clear();
    if (!this.state.devices.length) {
      this.previewStrip.innerHTML = `<div class="pv" style="width:220px"><div class="pv-frame" style="width:100%"><div class="pv-empty">Aucun appareil.<br>Ajoutez un iPad ou un téléphone.</div></div></div>`;
      return;
    }
    for (const dev of this.state.devices) {
      const t = DEVICE_TYPES[dev.type] || DEVICE_TYPES.screen;
      const wrap = document.createElement('div');
      wrap.className = 'pv ' + dev.type;
      wrap.innerHTML = `<div class="pv-frame"><div class="pv-img"></div><div class="pv-label"></div></div><div class="pv-name"></div>`;
      const frame = wrap.querySelector('.pv-frame');
      frame.classList.add('pv-' + dev.type);
      const canvas = document.createElement('canvas');
      canvas.style.width = '100%';
      canvas.style.height = '100%';
      canvas.style.display = 'block';
      frame.prepend(canvas);
      wrap.querySelector('.pv-label').textContent = t.label.toUpperCase();
      wrap.querySelector('.pv-name').textContent = dev.name;
      this.previewStrip.appendChild(wrap);
      const pv = { frame, canvas, dev };
      this.previews.set(dev.id, pv);
      this._paintPreview(pv, dev);
    }
  }

  _paintPreview(pv, dev) {
    const r = pv.frame.getBoundingClientRect();
    if (!r.width) return;
    this._paintCanvas(pv.canvas, dev, r.width, r.height);
  }

  /* ------------------------- partage -------------------------- */

  _base() {
    if (this.info?.urls?.length) return this.info.urls[0].replace(/\/+$/, '') + '/';
    // hébergement statique (GitHub Pages) : on reste dans le dossier courant
    return location.origin + location.pathname.replace(/[^/]*$/, '');
  }

  _screenUrl(dev) {
    return `${this._base()}screen.html?d=${encodeURIComponent(dev.id)}`;
  }

  openScreen(dev) {
    const w = window.open(this._screenUrl(dev), '_blank');
    if (!w) this.notify('Autorisez les pop-ups pour ouvrir l\'écran', 'err');
  }

  showQR(dev) {
    if (!this.serverOnline) {
      this.notify('La diffusion multi-appareils nécessite le serveur local (start.bat)', 'err');
      return;
    }
    const url = this._screenUrl(dev);
    $('#qrTitle').textContent = dev.name;
    $('#qrUrl').textContent = url;
    const canvas = $('#qrCanvas');
    try {
      const qr = window.qrcode(0, 'M');
      qr.addData(url);
      qr.make();
      const count = qr.getModuleCount();
      const size = canvas.width;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, size, size);
      const margin = 10;
      const cell = (size - margin * 2) / count;
      ctx.fillStyle = '#000';
      for (let r = 0; r < count; r++) {
        for (let c = 0; c < count; c++) {
          if (qr.isDark(r, c)) {
            ctx.fillRect(margin + c * cell, margin + r * cell, cell + 0.4, cell + 0.4);
          }
        }
      }
    } catch (err) {
      console.error(err);
    }
    $('#qrOpen').onclick = () => this.openScreen(dev);
    $('#qrCopy').onclick = async () => {
      try {
        await navigator.clipboard.writeText(url);
        this.notify('Lien copié', 'ok');
      } catch {
        this.notify('Copie impossible — sélectionnez le lien', 'err');
      }
    };
    openModal('#qrModal');
  }

  openAllPreviews() {
    if (!this.state.devices.length) {
      this.notify('Ajoutez d\'abord un appareil', 'err');
      return;
    }
    let blocked = 0;
    for (const dev of this.state.devices) {
      const w = window.open(this._screenUrl(dev), '_blank');
      if (!w) blocked++;
    }
    if (blocked) this.notify(`${blocked} fenêtre(s) bloquée(s) — autorisez les pop-ups`, 'err');
  }

  openFull() {
    const url = `${this._base()}screen.html?d=all`;
    const w = window.open(url, '_blank');
    if (!w) this.notify('Autorisez les pop-ups', 'err');
  }

  /* --------------------------- events ------------------------- */

  _wire() {
    $('#wallFile').addEventListener('change', (ev) => {
      const f = ev.target.files[0];
      if (f) this._setImageFile(f);
      ev.target.value = '';
    });
    $('#wallPick').addEventListener('click', () => $('#wallFile').click());
    $('#wallDemo').addEventListener('click', () => this.loadDemo());
    $('#wallAspect').addEventListener('change', (ev) => {
      this.state.wall.aspect = parseFloat(ev.target.value) || 16 / 9;
      if (!this.state.devices.some((d) => d.custom)) this.autoLayout('grid');
      else this._renderAll();
      this.save();
    });
    $('#wallFit').addEventListener('change', (ev) => {
      this.state.wall.imgFit = ev.target.value;
      this._renderAll();
      this.save();
    });
    $$('#wallMode button').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.wall.mode = btn.dataset.mode;
        $$('#wallMode button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        this._renderAll();
        this.save();
      });
    });
    $$('[data-add]').forEach((btn) => btn.addEventListener('click', () => this._addDevice(btn.dataset.add)));
    $$('[data-layout]').forEach((btn) => btn.addEventListener('click', () => this.autoLayout(btn.dataset.layout)));
    $('#wallOpenAll').addEventListener('click', () => this.openAllPreviews());
    $('#wallFull').addEventListener('click', () => this.openFull());

    // dépôt d'image
    const drop = this.drop;
    ['dragenter', 'dragover'].forEach((type) => {
      drop.addEventListener(type, (ev) => {
        ev.preventDefault();
        drop.classList.add('hot');
      });
    });
    ['dragleave', 'drop'].forEach((type) => {
      drop.addEventListener(type, (ev) => {
        ev.preventDefault();
        drop.classList.remove('hot');
      });
    });
    drop.addEventListener('drop', (ev) => {
      const f = [...(ev.dataTransfer?.files || [])].find((x) => x.type.startsWith('image/'));
      if (f) this._setImageFile(f);
    });

    // dépôt sur la scène
    const stage = this.stage;
    stage.addEventListener('dragover', (ev) => ev.preventDefault());
    stage.addEventListener('drop', (ev) => {
      ev.preventDefault();
      const f = [...(ev.dataTransfer?.files || [])].find((x) => x.type.startsWith('image/'));
      if (f) this._setImageFile(f);
    });

    // fenêtre
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(() => {
        this._layoutFrame();
        this._renderTiles();
        this._renderBg();
        this._renderPreviews();
      });
      this._ro.observe(this.stage);
    }

    // suppression au clavier
    window.addEventListener('keydown', (ev) => {
      if ($('#view-wall').classList.contains('hidden')) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target?.tagName)) return;
      if ((ev.key === 'Delete' || ev.key === 'Backspace') && this.selectedId) {
        ev.preventDefault();
        this._removeDevice(this.selectedId);
      }
    });

    // visibilité de l'onglet
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        this._layoutFrame();
        this._renderAll();
      }
    });
  }

  onShow() {
    requestAnimationFrame(() => {
      this._layoutFrame();
      this._renderAll();
    });
  }
}

/* --------------------------- helpers --------------------------- */

function escapeAttr(str = '') {
  return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

export function openModal(sel) {
  const el = typeof sel === 'string' ? $(sel) : sel;
  if (!el) return;
  el.classList.remove('hidden');
  el.setAttribute('aria-hidden', 'false');
}

export function closeModal(sel) {
  const el = typeof sel === 'string' ? $(sel) : sel;
  if (!el) return;
  el.classList.add('hidden');
  el.setAttribute('aria-hidden', 'true');
}
