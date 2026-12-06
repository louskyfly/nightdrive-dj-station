/* Auto Mix — file d'attente + enchaînements automatiques calés sur le tempo */

import { analyzeBpm } from './utils.js';

const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const seg = (p, a, b) => clamp((p - a) / (b - a), 0, 1);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (s) => { s = Math.max(0, Math.round(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

const STYLES = {
  bass: 'Échange des basses',
  filter: 'Balayage de filtres',
  build: 'Montée + drop',
  echo: 'Écho de sortie',
  brake: 'Frein vinyle',
  cut: 'Coupe sèche',
};
const AUTO_ORDER = ['bass', 'filter', 'build', 'bass', 'echo', 'filter', 'brake'];
const wrap = (x) => x - Math.round(x);

/* Position du premier temps fort (phase de la grille), en secondes */
function gridPhase(buffer, bpm) {
  try {
    const sr = buffer.sampleRate;
    const d = buffer.getChannelData(0);
    const hop = 256;
    const len = Math.min(d.length, sr * 40);
    const n = Math.floor(len / hop);
    const env = new Float32Array(n);
    let prev = 0;
    for (let i = 0; i < n; i++) {
      let s = 0;
      const o = i * hop;
      for (let j = 0; j < hop; j += 2) s += d[o + j] * d[o + j];
      const e = Math.sqrt(s / (hop / 2));
      env[i] = Math.max(0, e - prev);
      prev = e;
    }
    const beatFrames = (60 / bpm) * sr / hop;
    let best = 0, bestScore = -1;
    for (let ph = 0; ph < beatFrames; ph += 0.5) {
      let sc = 0;
      for (let k = ph; k < n; k += beatFrames) sc += env[Math.round(k)] || 0;
      if (sc > bestScore) { bestScore = sc; best = ph; }
    }
    let phase = (best * hop) / sr;
    // saute une intro silencieuse : premier temps où le son démarre vraiment
    const beat = 60 / bpm;
    let rmsMax = 0;
    const win = Math.floor(sr * 0.05);
    const rmsAt = (t) => {
      const o = Math.floor(t * sr);
      let s = 0;
      for (let j = 0; j < win && o + j < d.length; j += 4) s += d[o + j] * d[o + j];
      return Math.sqrt(s / (win / 4));
    };
    for (let t = 0; t < Math.min(buffer.duration, 30); t += 0.5) rmsMax = Math.max(rmsMax, rmsAt(t));
    while (phase + beat < buffer.duration * 0.4 && rmsAt(phase) < rmsMax * 0.08) phase += beat;
    return phase;
  } catch { return 0; }
}

export class AutoMix {
  constructor({ booth, notify }) {
    this.booth = booth;
    this.notify = notify || (() => {});
    this.queue = [];
    this.on = false;
    this.cur = null;          // 'A' | 'B'
    this.next = null;         // { deckId, item, ready, phase }
    this.trans = null;        // transition en cours
    this.styleIdx = 0;
    this.settings = Object.assign({ style: 'auto', beats: 16, limit: 0 }, JSON.parse(localStorage.getItem('nightdrive.automix') || '{}'));
    try {
      this.queue = (JSON.parse(localStorage.getItem('nightdrive.queue') || '[]') || []).filter((q) => q.url);
    } catch { this.queue = []; }
    this.meta = { A: null, B: null };
    this._build();
    this._render();
    setInterval(() => this._tick(), 40);
  }

  /* ------------------------------ UI ------------------------------ */

  _build() {
    const btn = document.createElement('button');
    btn.className = 'btn ghost am-btn';
    btn.id = 'btnAutoMix';
    btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h4l10 10h4M3 17h4l3-3M14 10l3-3h4M18 4l3 3-3 3M18 14l3 3-3 3"/></svg><span>Auto Mix</span>`;
    $('#btnLibrary').before(btn);
    this.btn = btn;
    btn.addEventListener('click', () => this.toggle());

    const p = document.createElement('aside');
    p.className = 'am-panel';
    p.id = 'autoMixPanel';
    p.innerHTML = `
      <div class="am-head">
        <b>AUTO MIX</b>
        <span class="am-live"></span>
        <button class="btn icon am-close" title="Fermer">×</button>
      </div>
      <div class="am-now">
        <div class="am-now-row"><span class="am-tag">EN COURS</span><b class="am-cur">—</b><small class="am-cur-t"></small></div>
        <div class="am-now-row"><span class="am-tag nx">ENSUITE</span><b class="am-nx">—</b><small class="am-nx-t"></small></div>
        <div class="am-prog"><i></i></div>
        <div class="am-status">Ajoute des titres puis lance le mix.</div>
      </div>
      <div class="am-ctrl">
        <button class="btn am-go">▶ Lancer l'Auto Mix</button>
        <button class="btn am-skip" title="Enchaîner tout de suite">⏭ Mixer maintenant</button>
      </div>
      <div class="am-opts">
        <label>Transition<select class="am-style">
          <option value="auto">Auto (varie)</option>
          ${Object.entries(STYLES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}
        </select></label>
        <div class="am-len">Longueur
          <div class="am-len-ctl"><button class="am-mini am-lm" title="Plus court">−</button><b class="am-lv">16 temps</b><button class="am-mini am-lp" title="Plus long">+</button></div>
        </div>
        <label>Chaque titre<select class="am-limit">
          <option value="0">En entier</option><option value="150">~2 min 30</option><option value="90">~1 min 30</option><option value="60">~1 min</option>
        </select></label>
      </div>
      <div class="am-qhead">
        <b>File d'attente</b><small class="am-count"></small>
        <button class="btn tiny am-add">＋ Titres</button>
        <button class="btn tiny am-files">＋ Fichiers</button>
        <button class="btn tiny am-clear">Vider</button>
        <input type="file" accept="audio/*" multiple hidden>
      </div>
      <div class="am-queue"></div>`;
    document.body.appendChild(p);
    this.panel = p;
    const q = (s) => p.querySelector(s);
    this.el = {
      live: q('.am-live'), cur: q('.am-cur'), curT: q('.am-cur-t'), nx: q('.am-nx'), nxT: q('.am-nx-t'),
      prog: q('.am-prog i'), status: q('.am-status'), go: q('.am-go'), skip: q('.am-skip'),
      queue: q('.am-queue'), count: q('.am-count'), file: q('input[type=file]'),
    };
    q('.am-close').addEventListener('click', () => this.close());
    this.el.go.addEventListener('click', () => (this.on ? this.stop() : this.start()));
    this.el.skip.addEventListener('click', () => this.mixNow());
    q('.am-add').addEventListener('click', () => { this.booth.openLibrary(); });
    q('.am-files').addEventListener('click', () => this.el.file.click());
    q('.am-clear').addEventListener('click', () => { this.queue = []; this._save(); this._render(); });
    this.el.file.addEventListener('change', () => {
      for (const f of this.el.file.files) {
        this.add({ title: f.name.replace(/\.[^.]+$/, ''), artist: 'FICHIER LOCAL', file: f, src: 'fichier' }, true);
      }
      this.el.file.value = '';
    });
    this.el.lv = q('.am-lv');
    const stepLen = (dir) => {
      const k = this.booth.mixKnob;
      const steps = this.booth.mixSteps || [16];
      if (!k) return;
      const i = clamp(steps.indexOf(this.booth.mixBeats) + dir, 0, steps.length - 1);
      k.set(i / (steps.length - 1));
    };
    q('.am-lm').addEventListener('click', () => stepLen(-1));
    q('.am-lp').addEventListener('click', () => stepLen(1));
    this.booth.onMixLen = () => this._onLen();
    this._onLen();
    for (const [cls, key] of [['.am-style', 'style'], ['.am-limit', 'limit']]) {
      const s = q(cls);
      s.value = String(this.settings[key]);
      s.addEventListener('change', () => {
        this.settings[key] = key === 'style' ? s.value : Number(s.value);
        localStorage.setItem('nightdrive.automix', JSON.stringify(this.settings));
        if (this.cur && !this.trans) this._planMix();
      });
    }
  }

  get beats() { return this.booth.mixBeats || 16; }

  _onLen() {
    const b = this.beats;
    if (this.el?.lv) this.el.lv.textContent = b === 1 ? 'coupe sèche' : b + ' temps';
    if (this.on && this.cur && !this.trans && !this._armed) this._planMix();
  }

  toggle() { this.panel.classList.contains('open') ? this.close() : this.open(); }
  open() { this.panel.classList.add('open'); }
  close() { this.panel.classList.remove('open'); }

  add(item, quiet = false) {
    this.queue.push({ ...item, qid: Math.random().toString(36).slice(2) });
    this._save();
    this._render();
    if (!quiet) this.notify(`File d'attente · ${item.title}`, 'ok');
    this.btn.classList.add('pulse');
    setTimeout(() => this.btn.classList.remove('pulse'), 600);
    if (this.on && !this.next) this._prepareNext();
  }

  _save() {
    localStorage.setItem('nightdrive.queue', JSON.stringify(this.queue.filter((q) => !q.file).slice(0, 200)));
  }

  _render() {
    const box = this.el.queue;
    this.el.count.textContent = this.queue.length ? this.queue.length + ' titre' + (this.queue.length > 1 ? 's' : '') : '';
    if (!this.queue.length) {
      box.innerHTML = `<div class="am-empty">File vide. Ouvre la Bibliothèque et appuie sur <b>＋</b> à côté d'un titre, ou ajoute tes fichiers.</div>`;
    } else {
      box.innerHTML = '';
      this.queue.forEach((it, i) => {
        const row = document.createElement('div');
        row.className = 'am-row';
        row.innerHTML = `
          <span class="am-n">${i + 1}</span>
          <div class="am-art">${it.art ? `<img src="${esc(it.art)}" alt="" loading="lazy">` : ''}</div>
          <div class="am-txt"><b>${esc(it.title)}</b><small>${esc([it.artist, it.bpm ? Math.round(it.bpm) + ' BPM' : '', it.src === 'extrait' ? '30 s' : ''].filter(Boolean).join(' · '))}</small></div>
          <button class="am-mini" data-a="up" title="Monter">↑</button>
          <button class="am-mini" data-a="down" title="Descendre">↓</button>
          <button class="am-mini" data-a="del" title="Retirer">×</button>`;
        row.querySelector('img')?.addEventListener('error', (e) => e.target.remove());
        row.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => {
          const a = b.dataset.a;
          if (a === 'del') this.queue.splice(i, 1);
          if (a === 'up' && i > 0) [this.queue[i - 1], this.queue[i]] = [this.queue[i], this.queue[i - 1]];
          if (a === 'down' && i < this.queue.length - 1) [this.queue[i + 1], this.queue[i]] = [this.queue[i], this.queue[i + 1]];
          this._save();
          this._render();
        }));
        box.appendChild(row);
      });
    }
    this.el.go.textContent = this.on ? '■ Arrêter l\'Auto Mix' : '▶ Lancer l\'Auto Mix';
    this.el.go.classList.toggle('on', this.on);
    this.btn.classList.toggle('on', this.on);
    this.panel.classList.toggle('running', this.on);
  }

  /* --------------------------- chargement --------------------------- */

  async _decode(item) {
    let arr;
    if (item.file) arr = await item.file.arrayBuffer();
    else {
      const r = await fetch(item.url);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      arr = await r.arrayBuffer();
    }
    return this.booth.ctx.decodeAudioData(arr);
  }

  async _loadInto(deckId, item) {
    const deck = this.booth.decks[deckId];
    deck.el.title.textContent = 'AUTO MIX · CHARGEMENT · ' + String(item.title).toUpperCase();
    const buffer = await this._decode(item);
    let bpm = item.bpm && item.bpm > 60 && item.bpm < 200 ? item.bpm : analyzeBpm(buffer) || 0;
    await deck.loadBuffer(buffer, { name: item.title, artist: item.artist || '', bpm });
    deck.setPitch(0);
    const phase = bpm ? gridPhase(buffer, bpm) : 0;
    this.meta[deckId] = { item, phase, startPos: phase };
    return { phase, bpm };
  }

  /* ---------------------------- contrôle ---------------------------- */

  async start() {
    const b = this.booth;
    if (b.ctx.state === 'suspended') await b.ctx.resume();
    const playing = ['A', 'B'].find((k) => b.decks[k].playing && b.decks[k].buffer);
    if (!playing && !this.queue.length) {
      this.notify('Ajoute d\'abord des titres à la file', 'err');
      this.booth.openLibrary();
      return;
    }
    this.on = true;
    this._render();
    if (playing) {
      this.cur = playing;
      this.meta[playing] = this.meta[playing] || { item: { title: b.decks[playing].name }, phase: 0, startPos: b.decks[playing].position };
      this._crossTo(playing, 0);
      this._planMix();
    } else {
      const item = this.queue.shift();
      this._save();
      this._render();
      this._status('Chargement de ' + item.title + '…');
      try {
        const { phase } = await this._loadInto('A', item);
        if (!this.on) return;
        this._resetDeck('A');
        this._crossTo('A', 0);
        const d = b.decks.A;
        d.seek(Math.max(0, phase - 0.02));
        this.meta.A.startPos = d.position;
        d.play();
        this.cur = 'A';
        b._setMasterDeck('A');
        this._planMix();
      } catch (e) {
        console.error(e);
        this.notify('Impossible de charger ' + item.title, 'err');
        this.on = false;
        this._render();
        return;
      }
    }
    this.notify('Auto Mix lancé', 'ok');
    this._prepareNext();
  }

  stop() {
    this.on = false;
    this._armed = false;
    clearTimeout(this._armTimer);
    if (this.trans) this._finishTransition(true);
    this.next = null;
    this._render();
    this._status('Auto Mix arrêté. La musique continue, tu reprends la main.');
    this.btn.querySelector('span').textContent = 'Auto Mix';
  }

  mixNow() {
    if (!this.on || this.trans) return;
    if (!this.next?.ready) { this.notify('Le titre suivant charge encore…'); this.forceSoon = true; return; }
    this.mixAt = 0;
  }

  async _prepareNext() {
    if (!this.on || this.next || !this.cur || !this.queue.length) return;
    const deckId = this.cur === 'A' ? 'B' : 'A';
    const item = this.queue.shift();
    this._save();
    this._render();
    const nx = { deckId, item, ready: false };
    this.next = nx;
    try {
      const { phase } = await this._loadInto(deckId, item);
      if (this.next !== nx) return;
      this._resetDeck(deckId);
      this.booth.decks[deckId].seek(Math.max(0, phase - 0.02));
      nx.phase = phase;
      nx.ready = true;
      this._planMix();
      if (this.forceSoon) { this.forceSoon = false; this.mixAt = 0; }
    } catch (e) {
      console.error(e);
      this.notify('Titre sauté (chargement impossible) · ' + item.title, 'err');
      if (this.next === nx) this.next = null;
      this._prepareNext();
    }
  }

  /* ----------------------------- calcul ----------------------------- */

  _beat(deckId) {
    const d = this.booth.decks[deckId];
    return d.bpm ? 60 / d.bpm : 0.5;
  }

  _planMix() {
    if (!this.cur) return;
    const d = this.booth.decks[this.cur];
    const meta = this.meta[this.cur] || { startPos: 0 };
    const beat = this._beat(this.cur);
    const short = d.duration < 45;
    const beats = short ? Math.min(this.beats, 8) : this.beats;
    const transLen = beats * beat;
    let at = d.duration - transLen - (short ? 0.4 : 4 * beat);
    if (this.settings.limit && !short) at = Math.min(at, (meta.startPos || 0) + this.settings.limit);
    // cale le départ sur une phrase (16 temps) ou au moins une mesure
    const ph = meta.phase || 0;
    const unit = (short ? 4 : 16) * beat;
    if (d.bpm && at > ph + unit) at = ph + Math.floor((at - ph) / unit) * unit;
    at = Math.max(at, (meta.startPos || 0) + Math.min(8, d.duration * 0.3));
    this.mixAt = at;
    this.transBeats = beats;
  }

  _chooseStyle(synced) {
    if (this.transBeats <= 2) return 'cut';
    if (!synced) return 'echo';
    if (this.settings.style !== 'auto') return this.settings.style;
    const s = AUTO_ORDER[this.styleIdx % AUTO_ORDER.length];
    this.styleIdx++;
    return s;
  }

  /* ------------------------- pilotage mixer ------------------------- */

  _knob(deckId, k, v) {
    const ref = this.booth.knobRefs?.[`${deckId}.${k}`];
    if (ref && Math.abs(ref.get() - v) > 0.003) ref.set(v);
  }

  _crossTo(deckId, v) {
    // v = 0 : tout sur deckId, v = 1 : tout sur l'autre
    const x = deckId === 'A' ? v : 1 - v;
    if (Math.abs((this.booth.crossVal ?? 0.5) - x) > 0.002) this.booth.crossFader.set(x);
  }

  _masterFilter(v) {
    const k = this.booth.masterFilterKnob;
    if (k) { if (Math.abs(k.get() - v) > 0.003) k.set(v); } else this.booth.setMasterFilter(v);
  }

  _echo(deckId, on) {
    const d = this.booth.decks[deckId];
    if (d.echoOn === on) return;
    const btn = document.querySelector(`.btn.fx[data-fx="${deckId}"]`);
    if (btn) btn.click(); else d.toggleEcho();
  }

  _resetDeck(deckId) {
    for (const k of ['low', 'mid', 'hi', 'color']) this._knob(deckId, k, 0.5);
    this._echo(deckId, false);
  }

  /* ------------------------------ boucle ----------------------------- */

  _status(t) { this.el.status.textContent = t; }

  _tick() {
    const b = this.booth;
    // affichage
    const cd = this.cur ? b.decks[this.cur] : null;
    this.el.cur.textContent = cd?.buffer ? cd.name : '—';
    this.el.curT.textContent = cd?.buffer ? `${fmt(cd.position)} / ${fmt(cd.duration)}${cd.bpm ? ' · ' + cd.effectiveBpm.toFixed(1) + ' BPM' : ''}` : '';
    this.el.nx.textContent = this.next ? this.next.item.title : (this.queue[0]?.title || '—');
    this.el.nxT.textContent = this.next ? (this.next.ready ? 'prêt sur le deck ' + this.next.deckId : 'chargement…') : '';
    if (!this.on || !cd) { this.el.prog.style.width = '0%'; return; }

    if (!this.trans) {
      const left = this.mixAt - cd.position;
      const span = Math.max(1, this.mixAt - (this.meta[this.cur]?.startPos || 0));
      this.el.prog.style.width = (100 * clamp(1 - left / span, 0, 1)).toFixed(1) + '%';
      this.el.prog.parentElement.classList.remove('hot');
      if (this.next?.ready) {
        this._status(left > 0 ? `Prochaine transition dans ${fmt(left / (cd._playRate || 1))}` : 'Transition au prochain temps…');
        this.btn.querySelector('span').textContent = 'Auto · ' + fmt(Math.max(0, left / (cd._playRate || 1)));
        if (left <= 0.3 && !this._armed) this._arm();
      } else if (!this.queue.length && !this.next) {
        this._status('Dernier titre de la file. Ajoute des morceaux pour continuer.');
        this.btn.querySelector('span').textContent = 'Auto · fin';
        if (!cd.playing && cd.position < 0.1) { this.stop(); this.notify('File terminée', 'ok'); }
      } else {
        this._status('Chargement du titre suivant…');
      }
      // ramène doucement le tempo vers 0 entre deux transitions
      if (Math.abs(cd.pitchPercent) > 0.05 && cd.position - (this.meta[this.cur]?.startPos || 0) > 20 && left > 20) {
        const step = 0.01 * Math.sign(cd.pitchPercent);
        cd.setPitch(Math.abs(cd.pitchPercent) < 0.02 ? 0 : cd.pitchPercent - step);
      }
      if (!cd.playing && cd.buffer && this.next?.ready && !this._armed) this._arm(true);
      return;
    }
    this._runTransition();
  }

  /* Démarre le titre suivant pile sur un temps de la phrase en cours */
  _arm(now = false) {
    this._armed = true;
    const b = this.booth;
    const c = b.decks[this.cur];
    const nxId = this.next.deckId;
    const n = b.decks[nxId];

    // calage du tempo
    let synced = false;
    if (c.bpm && n.bpm && c.playing) {
      let target = c.effectiveBpm;
      let nb = n.bpm;
      if (Math.abs(nb * 2 - target) < Math.abs(nb - target)) nb *= 2;
      else if (Math.abs(nb / 2 - target) < Math.abs(nb - target)) nb /= 2;
      const pct = (target / nb - 1) * 100;
      if (Math.abs(pct) <= 8) {
        n.bpm = nb;
        n.setPitch(Math.round(pct * 100) / 100);
        synced = true;
      }
    }
    const style = this._chooseStyle(synced);

    // préparation du deck entrant
    this._knob(nxId, 'low', style === 'filter' ? 0.32 : 0.1);
    if (style === 'filter') this._knob(nxId, 'color', 0.12);
    this._crossTo(this.cur, 0);

    let delay = 0;
    if (synced && !now) {
      const meta = this.meta[this.cur];
      const beat = 60 / c.bpm;
      const rel = (c.position - (meta.phase || 0)) / beat;
      const nextBeat = Math.ceil(rel / 4 - 0.02) * 4; // début de mesure
      delay = ((nextBeat - rel) * beat) / (c._playRate || 1);
      if (delay < 0) delay = 0;
      if (delay > 4 * beat) delay = ((Math.ceil(rel + 0.001) - rel) * beat) / (c._playRate || 1);
    }
    clearTimeout(this._armTimer);
    this._armTimer = setTimeout(() => {
      if (!this.on || !this.next) { this._armed = false; return; }
      n.seek(Math.max(0, (this.next.phase || 0) - 0.005));
      n.play();
      const beatN = n.bpm ? 60 / n.bpm : 0.5;
      this.trans = {
        style, synced,
        from: this.cur, to: nxId,
        startPos: n.position,
        len: (synced ? this.transBeats : Math.min(4, this.transBeats)) * beatN,
        nPhase: this.next.phase || 0,
        t0: b.ctx.currentTime,
        echoed: false,
      };
      this._status(`Transition · ${STYLES[style]}${synced ? ' · calée à ' + c.effectiveBpm.toFixed(1) + ' BPM' : ''}`);
      this.panel.classList.add('mixing');
    }, Math.max(0, delay * 1000 - 8));
  }

  _runTransition() {
    const t = this.trans;
    const b = this.booth;
    const n = b.decks[t.to];
    const p = clamp((n.position - t.startPos) / t.len, 0, 1);
    const F = t.from, T = t.to;
    this.el.prog.style.width = (p * 100).toFixed(1) + '%';
    this.el.prog.parentElement.classList.add('hot');
    this.btn.querySelector('span').textContent = 'Auto · mix ' + Math.round(p * 100) + '%';

    // verrouillage de phase : les temps des deux titres restent superposés
    const c = b.decks[F];
    if (t.synced && c.playing && c.bpm && n.bpm) {
      const pc = (c.position - (this.meta[F]?.phase || 0)) / (60 / c.bpm);
      const pn = (n.position - t.nPhase) / (60 / n.bpm);
      const err = wrap(pn - pc);
      const bend = Math.abs(err) < 0.012 ? 0 : clamp(-err * 40, -3, 3);
      if (Math.abs(bend - n.bend) > 0.05) { n.bend = bend; n._applyRate(); }
    }
    // boucle de sortie : le titre sortant ne s'arrête jamais en plein mix
    if (c.playing && !t.looped && c.bpm && t.style !== 'brake' && t.style !== 'cut') {
      const leftF = (c.duration - c.position) / (c._playRate || 1);
      const need = ((1 - p) * t.len) / (n._playRate || 1) + 0.35;
      if (leftF < need) {
        const beat = 60 / c.bpm;
        const bl = [4, 2, 1].find((k) => k * beat < (c.duration - c.position) - 0.05);
        if (bl) { c.autoLoop(bl); t.looped = true; }
      }
    }

    switch (t.style) {
      case 'cut': {
        if (!t.echoed) { this._echo(F, true); t.echoed = true; }
        this._crossTo(F, ease(seg(p, 0, 0.2)));
        this._knob(T, 'low', 0.5);
        break;
      }
      case 'brake': {
        this._crossTo(F, p < 0.78 ? 0.4 * ease(seg(p, 0, 0.7)) : 0.4 + 0.6 * ease(seg(p, 0.8, 0.86)));
        this._knob(T, 'low', p < 0.8 ? 0.1 : 0.5);
        this._knob(T, 'hi', lerp(0.35, 0.5, seg(p, 0, 0.6)));
        if (p >= 0.78 && c.playing) {
          if (!t.brakeT) t.brakeT = b.ctx.currentTime;
          const dur = Math.max(0.5, 1.5 * (60 / (c.bpm || 120)));
          const k = clamp((b.ctx.currentTime - t.brakeT) / dur, 0, 1);
          c.bend = -99 * k * k;
          c._applyRate();
          if (k >= 1) c.pause();
        }
        break;
      }
      case 'bass': {
        this._crossTo(F, p < 0.5 ? 0.5 * ease(seg(p, 0, 0.5)) : 0.5 + 0.5 * ease(seg(p, 0.56, 1)));
        const sw = ease(seg(p, 0.5, 0.56));
        this._knob(T, 'low', lerp(0.1, 0.5, sw));
        this._knob(F, 'low', lerp(0.5, 0.08, sw));
        this._knob(F, 'hi', lerp(0.5, 0.3, seg(p, 0.6, 1)));
        break;
      }
      case 'filter': {
        this._crossTo(F, ease(seg(p, 0.1, 0.9)));
        this._knob(F, 'color', lerp(0.5, 0.86, ease(seg(p, 0.25, 1))));
        this._knob(T, 'color', lerp(0.12, 0.5, ease(seg(p, 0, 0.75))));
        this._knob(T, 'low', lerp(0.32, 0.5, seg(p, 0.5, 0.8)));
        this._knob(F, 'low', lerp(0.5, 0.2, seg(p, 0.5, 0.8)));
        break;
      }
      case 'build': {
        // montée : le filtre master monte, puis tout retombe sur le drop du nouveau titre
        this._crossTo(F, p < 0.75 ? 0.5 * ease(seg(p, 0, 0.6)) : 1);
        this._masterFilter(p < 0.75 ? lerp(0.5, 0.78, ease(seg(p, 0.25, 0.75))) : 0.5);
        this._knob(T, 'low', p < 0.75 ? 0.1 : 0.5);
        this._knob(F, 'low', p < 0.75 ? lerp(0.5, 0.25, seg(p, 0.4, 0.75)) : 0.08);
        if (p >= 0.62 && !t.echoed) { this._echo(F, true); t.echoed = true; }
        break;
      }
      case 'echo':
      default: {
        if (t.synced) {
          this._crossTo(F, p < 0.75 ? 0.45 * ease(seg(p, 0, 0.75)) : 0.45 + 0.55 * ease(seg(p, 0.75, 0.82)));
          this._knob(T, 'low', p < 0.75 ? 0.1 : 0.5);
          if (p >= 0.72 && !t.echoed) { this._echo(F, true); t.echoed = true; }
        } else {
          if (!t.echoed) { this._echo(F, true); t.echoed = true; }
          this._crossTo(F, ease(seg(p, 0, 0.45)));
          this._knob(T, 'low', lerp(0.1, 0.5, seg(p, 0.2, 0.6)));
          this._knob(F, 'color', lerp(0.5, 0.8, seg(p, 0, 0.4)));
        }
        break;
      }
    }
    if (p >= 1 || !n.playing) this._finishTransition();
  }

  _finishTransition(aborted = false) {
    const t = this.trans;
    if (!t) return;
    const b = this.booth;
    const F = t.from, T = t.to;
    this.trans = null;
    this._armed = false;
    this.panel.classList.remove('mixing');
    this._masterFilter(0.5);
    const nd = b.decks[T];
    nd.bend = 0; nd._applyRate();
    const fd = b.decks[F];
    if (fd.bend) { fd.bend = 0; fd._applyRate(); }
    if (t.looped) { fd.loop.active = false; fd._updateLoopFlags(); }
    if (aborted) return;
    this._crossTo(T, 0);
    this._knob(T, 'low', 0.5);
    this._knob(T, 'color', 0.5);
    const from = b.decks[F];
    // laisse la queue d'écho résonner puis coupe proprement
    setTimeout(() => {
      if (this.cur === F) return;
      from.stop();
      from.setPitch(0);
      this._resetDeck(F);
    }, t.echoed ? 1200 : 150);
    this.cur = T;
    b._setMasterDeck(T);
    this.meta[T].startPos = t.startPos;
    this.next = null;
    this._planMix();
    setTimeout(() => this._prepareNext(), t.echoed ? 1400 : 300);
  }
}
