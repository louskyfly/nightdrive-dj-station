/* Deck — moteur audio + interface d'un lecteur */

import { clamp, computePeaks, fmtTime } from './utils.js';

const KEY_NAMES = ['1A', '2A', '3A', '4A', '5A', '6A', '7A', '8A', '9A', '10A', '11A', '12A',
  '1B', '2B', '3B', '4B', '5B', '6B', '7B', '8B', '9B', '10B', '11B', '12B'];

function keyForName(name = '') {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return KEY_NAMES[h % KEY_NAMES.length];
}

export class Deck {
  constructor({ id, ctx, master, root, notify }) {
    this.id = id;
    this.ctx = ctx;
    this.master = master;
    this.root = root;
    this.notify = notify || (() => {});

    this.buffer = null;
    this.peaks = null;
    this.duration = 0;
    this.name = '';
    this.artist = '';
    this.bpm = 0;
    this.key = '—';
    this.playing = false;
    this._source = null;
    this._startedAt = 0;
    this._anchorPos = 0;
    this._anchorTime = 0;
    this._rate = 1;
    this._playRate = 1;
    this.pitchPercent = 0;
    this.range = 6;
    this.tempoPos = 0.5;
    this.bend = 0;
    this.loop = { start: 0, end: 0, active: false, beats: 0 };
    this.hotCues = [null, null, null, null];
    this.level = 0;
    this.levelSm = 0;
    this.peakHold = 0;
    this._scratchAngle = 0;
    this._lastAngle = 0;
    this._lastSecond = -1;
    this._lastBpmText = '';
    this.isMaster = false;
    this.loading = false;
    this.echoOn = false;

    this.liveMode = false;
    this.liveStream = null;
    this.liveNode = null;
    this.liveLabel = '';
    this._liveHistory = new Array(180).fill(0);
    this._liveBuf = null;

    this._buildAudio();
    this._cacheEls();
    this._wire();
    this._initCanvas();
  }

  /* -------------------------- audio -------------------------- */

  _buildAudio() {
    const ctx = this.ctx;
    this.in = ctx.createGain();

    this.lp = ctx.createBiquadFilter();
    this.lp.type = 'lowpass';
    this.lp.frequency.value = 20000;
    this.lp.Q.value = 0.9;

    this.hp = ctx.createBiquadFilter();
    this.hp.type = 'highpass';
    this.hp.frequency.value = 18;
    this.hp.Q.value = 0.7;

    this.eqLow = ctx.createBiquadFilter();
    this.eqLow.type = 'lowshelf';
    this.eqLow.frequency.value = 220;

    this.eqMid = ctx.createBiquadFilter();
    this.eqMid.type = 'peaking';
    this.eqMid.frequency.value = 1100;
    this.eqMid.Q.value = 0.9;

    this.eqHigh = ctx.createBiquadFilter();
    this.eqHigh.type = 'highshelf';
    this.eqHigh.frequency.value = 4200;

    this.trim = ctx.createGain();
    this.trim.gain.value = 1;

    this.channel = ctx.createGain();
    this.channel.gain.value = 0.8;

    this.cross = ctx.createGain();
    this.cross.gain.value = Math.SQRT1_2;

    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.2;
    this._timeData = new Float32Array(this.analyser.fftSize);

    this.in.connect(this.lp);
    this.lp.connect(this.hp);
    this.hp.connect(this.eqLow);
    this.eqLow.connect(this.eqMid);
    this.eqMid.connect(this.eqHigh);
    this.eqHigh.connect(this.trim);
    this.trim.connect(this.channel);
    this.channel.connect(this.analyser);
    this.channel.connect(this.cross);
    this.cross.connect(this.master);

    // écoute casque / PFL : retour direct pré-fader, indépendant du crossfader
    this.pfl = ctx.createGain();
    this.pfl.gain.value = 0;
    this.trim.connect(this.pfl);
    this.pfl.connect(this.master);
    this.pflOn = false;

    // send d'écho
    this.echoSend = ctx.createGain();
    this.echoSend.gain.value = 0;
    this.delay = ctx.createDelay(1.2);
    this.delay.delayTime.value = 0.36;
    this.echoFb = ctx.createGain();
    this.echoFb.gain.value = 0.34;
    this.echoTone = ctx.createBiquadFilter();
    this.echoTone.type = 'lowpass';
    this.echoTone.frequency.value = 3200;
    this.echoWet = ctx.createGain();
    this.echoWet.gain.value = 0.5;

    this.channel.connect(this.echoSend);
    this.echoSend.connect(this.delay);
    this.delay.connect(this.echoTone);
    this.echoTone.connect(this.echoFb);
    this.echoFb.connect(this.delay);
    this.echoTone.connect(this.echoWet);
    this.echoWet.connect(this.master);
  }

  _cacheEls() {
    const q = (s) => this.root.querySelector(s);
    this.el = {
      title: q('.js-title'),
      source: q('.js-source'),
      bpm: q('.js-bpm'),
      time: q('.js-time'),
      remain: q('.js-remain'),
      key: q('.js-key'),
      pitch: q('.js-pitch'),
      tempoRead: q('.js-tempo-read'),
      progress: q('.js-progress'),
      flagLoop: q('.js-flag-loop'),
      flagCue: q('.js-flag-cue'),
      flagMaster: q('.js-flag-master'),
      cue: q('.js-cue'),
      play: q('.js-play'),
      sync: q('.js-sync'),
      master: q('.js-master'),
      loopIn: q('.js-loopin'),
      loopOut: q('.js-loopout'),
      loopAuto: q('.js-loopauto'),
      reloop: q('.js-reloop'),
      jog: q('.js-jog'),
      platter: q('.js-platter'),
      tempoFader: q('.js-tempo-fader'),
      lcdWave: q('.js-lcd-wave'),
      overview: q('.js-overview'),
      waveover: q('.js-waveover'),
      cursor: q('.js-cursor'),
      wipe: q('.js-wave-hint'),
      rangeBtns: [...this.root.querySelectorAll('[data-range]')],
      hotPads: [...this.root.querySelectorAll('[data-hot]')],
      loopPads: [...this.root.querySelectorAll('[data-loop]')],
    };
    this.el.letter = this.root.querySelector('.js-letter');
  }

  _wire() {
    const e = this.el;
    e.play.addEventListener('click', () => this.toggle());
    e.cue.addEventListener('click', () => this.cue());

    e.sync.addEventListener('click', () => this.onSync?.());
    e.master.addEventListener('click', () => this.onMaster?.());

    e.loopIn.addEventListener('click', () => this.setLoopIn());
    e.loopOut.addEventListener('click', () => this.setLoopOut());
    e.loopAuto.addEventListener('click', () => this.autoLoop(4));
    e.reloop.addEventListener('click', () => this.reloop());

    e.rangeBtns.forEach((btn) => {
      btn.addEventListener('click', () => this.setRange(parseFloat(btn.dataset.range)));
    });

    this.root.querySelectorAll('[data-bend]').forEach((btn) => {
      const dir = parseFloat(btn.dataset.bend);
      const on = (ev) => {
        ev.preventDefault();
        this.bend = dir * 4;
        this._applyRate();
      };
      const off = () => {
        this.bend = 0;
        this._applyRate();
      };
      btn.addEventListener('pointerdown', on);
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointerleave', off);
      btn.addEventListener('pointercancel', off);
    });

    e.hotPads.forEach((pad) => {
      pad.addEventListener('click', () => this.hotCue(parseInt(pad.dataset.hot, 10)));
    });
    e.loopPads.forEach((pad) => {
      pad.addEventListener('click', () => {
        const beats = parseFloat(pad.dataset.loop);
        this.autoLoop(beats);
        pad.classList.add('on');
        setTimeout(() => pad.classList.remove('on'), 180);
      });
    });

    // waveform : navigation
    let seeking = false;
    const seekFromEvent = (ev) => {
      if (!this.buffer) return;
      const r = e.waveover.getBoundingClientRect();
      const frac = clamp((ev.clientX - r.left) / r.width, 0, 1);
      this.seek(frac * this.duration);
    };
    e.waveover.addEventListener('pointerdown', (ev) => {
      seeking = true;
      e.waveover.setPointerCapture(ev.pointerId);
      seekFromEvent(ev);
    });
    e.waveover.addEventListener('pointermove', (ev) => {
      if (seeking) seekFromEvent(ev);
    });
    const stopSeek = () => (seeking = false);
    e.waveover.addEventListener('pointerup', stopSeek);
    e.waveover.addEventListener('pointercancel', stopSeek);

    // jog : scratch
    this._jogDrag = null;
    e.jog.addEventListener('pointerdown', (ev) => this._jogDown(ev));
    e.jog.addEventListener('pointermove', (ev) => this._jogMove(ev));
    e.jog.addEventListener('pointerup', () => this._jogUp());
    e.jog.addEventListener('pointercancel', () => this._jogUp());

    // tempo fader
    this._tempoDrag = null;
    const tempoDown = (ev) => {
      ev.preventDefault();
      e.tempoFader.setPointerCapture(ev.pointerId);
      const r = e.tempoFader.getBoundingClientRect();
      this._tempoDrag = { h: r.height, top: r.top };
      this._tempoFromY(ev.clientY);
    };
    const tempoMove = (ev) => {
      if (this._tempoDrag) this._tempoFromY(ev.clientY);
    };
    const tempoUp = () => (this._tempoDrag = null);
    e.tempoFader.addEventListener('pointerdown', tempoDown);
    e.tempoFader.addEventListener('pointermove', tempoMove);
    e.tempoFader.addEventListener('pointerup', tempoUp);
    e.tempoFader.addEventListener('pointercancel', tempoUp);
    e.tempoFader.addEventListener('dblclick', () => this.setPitch(0));
    e.tempoFader.addEventListener('wheel', (ev) => {
      ev.preventDefault();
      this.setPitch(this.pitchPercent - Math.sign(ev.deltaY) * (ev.shiftKey ? 0.1 : 0.5));
    }, { passive: false });
  }

  _tempoFromY(y) {
    const d = this._tempoDrag;
    if (!d) return;
    const p = clamp(1 - (y - d.top) / d.h, 0, 1);
    const pct = (p - 0.5) * 2 * this.range;
    this.setPitch(pct);
  }

  /* ------------------------- chargement ----------------------- */

  async loadBuffer(buffer, meta = {}) {
    if (this.liveMode) this.releaseLive();
    this.stop();
    this.buffer = buffer;
    this.duration = buffer.duration;
    this.peaks = computePeaks(buffer, 2600);
    this.name = meta.name || 'Piste sans nom';
    this.artist = meta.artist || '';
    this.bpm = meta.bpm || 0;
    this.key = meta.key || keyForName(this.name);
    this.hotCues = [null, null, null, null];
    this.loop = { start: 0, end: 0, active: false, beats: 0 };
    this.cuePoint = 0;
    this._anchorPos = 0;
    this._lastSecond = -1;
    this.el.title.textContent = this.name + (this.artist ? '  ·  ' + this.artist : '');
    this.el.title.title = this.name;
    this.el.key.textContent = this.key;
    this.el.sync.classList.remove('on');
    this._updatePads();
    this._updateLoopFlags();
    this._sized = false;
    this.drawOverview();
    this.onLoaded?.(this);
  }

  async loadFile(file) {
    if (!file) return;
    this.loading = true;
    this.el.title.textContent = 'CHARGEMENT · ' + file.name.replace(/\.[^.]+$/, '').toUpperCase();
    this.el.title.classList.add('loading');
    try {
      const arr = await file.arrayBuffer();
      const buffer = await this.ctx.decodeAudioData(arr);
      this.loading = false;
      this.el.title.classList.remove('loading');
      await this.loadBuffer(buffer, {
        name: file.name.replace(/\.[^.]+$/, ''),
        artist: 'FICHIER LOCAL',
        key: keyForName(file.name),
      });
      this.notify(`Deck ${this.id} · ${this.name}`, 'ok');
      this.onLoaded?.(this);
    } catch (err) {
      this.loading = false;
      this.el.title.classList.remove('loading');
      this.el.title.textContent = 'ERREUR DE LECTURE';
      this.notify('Format audio non pris en charge', 'err');
    }
  }

  setMasterFlag(on) {
    this.isMaster = on;
    this.el.flagMaster.classList.toggle('on', on);
    this.el.master.classList.toggle('on', on);
  }

  /* ------------------------- transport ------------------------ */

  async startLive(stream, label = 'SOURCE') {
    if (!stream) return false;
    this.pause();
    this.releaseLive();
    this.liveStream = stream;
    this.liveLabel = label;
    this.liveMode = true;
    this._liveBuf = new Float32Array(this.analyser.fftSize);
    this.liveNode = this.ctx.createMediaStreamSource(stream);
    this.liveNode.connect(this.in);

    this.root.classList.add('live');
    this.el.source.textContent = 'LIVE';
    this.el.title.textContent = 'ENTRÉE LIVE · ' + String(label).toUpperCase();
    this.el.key.textContent = '—';
    this.el.bpm.textContent = '—';
    this.el.time.textContent = 'LIVE';
    this.el.remain.textContent = '∞';
    this.el.progress.style.width = '0%';
    this.el.cursor.style.left = '0%';
    this.el.platter.style.transform = 'rotate(0deg)';
    this.el.flagCue.classList.remove('on');
    this.el.flagLoop.classList.remove('on');
    this.el.flagLoop.textContent = 'LOOP';

    for (const track of stream.getTracks()) {
      track.addEventListener('ended', () => {
        if (this.liveStream === stream) {
          this.releaseLive();
          this.notify('Entrée live arrêtée', 'ok');
        }
      });
    }
    this.drawLcd();
    this.drawOverview();
    this.onLiveChange?.('start', label);
    return true;
  }

  releaseLive() {
    if (!this.liveMode && !this.liveStream) return;
    const stream = this.liveStream;
    this.liveStream = null;
    if (this.liveNode) {
      try {
        this.liveNode.disconnect();
      } catch {}
      this.liveNode = null;
    }
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {}
      }
    }
    this.liveMode = false;
    this.root.classList.remove('live');
    this.el.source.textContent = 'USB · LOCAL';
    this.el.flagLoop.classList.remove('on');
    this.el.flagLoop.textContent = 'LOOP';
    if (this.buffer) {
      this.el.title.textContent = this.name + (this.artist ? ' · ' + this.artist : '');
      this.el.bpm.textContent = this.bpm ? this.effectiveBpm.toFixed(1) : '—';
      this.el.key.textContent = this.key;
      this.el.time.textContent = fmtTime(this.position);
      this.el.remain.textContent = '-' + fmtTime(Math.max(0, this.duration - this.position));
      this.el.progress.style.width = (clamp(this.position / this.duration, 0, 1) * 100).toFixed(2) + '%';
    } else {
      this.el.title.textContent = 'AUCUNE PISTE CHARGÉE';
      this.el.key.textContent = '—';
      this.el.bpm.textContent = '—';
      this.el.time.textContent = '0:00';
      this.el.remain.textContent = '-0:00';
      this.el.progress.style.width = '0%';
    }
    this.drawLcd();
    this.drawOverview();
    this.onLiveChange?.('stop');
  }

  get position() {
    if (!this.buffer) return 0;
    if (this.playing) {
      return this._anchorPos + (this.ctx.currentTime - this._anchorTime) * this._playRate;
    }
    return this._anchorPos;
  }

  get effectiveBpm() {
    return this.bpm ? this.bpm * this._rate : 0;
  }

  _startSource(offset) {
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.playbackRate.value = this._playRate;
    src.connect(this.in);
    const safe = clamp(offset, 0, Math.max(0, this.duration - 0.02));
    src.start(0, safe);
    this._source = src;
    src.onended = () => {
      if (src._stopped) return;
      if (this._source !== src) return;
      this.playing = false;
      this._anchorPos = 0;
      this._source = null;
      this._anchorTime = this.ctx.currentTime;
      this._setPlayUI();
    };
  }

  _stopSource() {
    if (this._source) {
      this._source._stopped = true;
      try {
        this._source.stop();
      } catch {}
      try {
        this._source.disconnect();
      } catch {}
      this._source = null;
    }
  }

  play() {
    if (this.liveMode) {
      this.notify('Entrée live : mixe avec les faders, l\'EQ et le filtre', 'ok');
      return false;
    }
    if (!this.buffer) {
      this.notify('Chargez une piste sur ce deck', 'err');
      return false;
    }
    if (this.playing) return true;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (this._anchorPos >= this.duration - 0.05) this._anchorPos = 0;
    this.playing = true;
    this._anchorTime = this.ctx.currentTime;
    this._startSource(this._anchorPos);
    this._setPlayUI();
    return true;
  }

  pause() {
    if (!this.playing) return;
    this._anchorPos = clamp(this.position, 0, this.duration);
    this.playing = false;
    this._stopSource();
    this._anchorTime = this.ctx.currentTime;
    this._setPlayUI();
  }

  toggle() {
    this.playing ? this.pause() : this.play();
  }

  stop() {
    this.playing = false;
    this._stopSource();
    this._anchorPos = 0;
    this._anchorTime = this.ctx.currentTime;
    this._setPlayUI();
  }

  seek(t) {
    if (!this.buffer || this.liveMode) return;
    const was = this.playing;
    this._anchorPos = clamp(t, 0, this.duration);
    this._anchorTime = this.ctx.currentTime;
    if (was) {
      this._stopSource();
      this._anchorTime = this.ctx.currentTime;
      this._startSource(this._anchorPos);
    }
    this._lastSecond = -1;
  }

  cue() {
    if (this.liveMode) {
      this.notify('Entrée live : pas de point de repère', 'ok');
      return;
    }
    if (!this.buffer) {
      this.notify('Chargez une piste sur ce deck', 'err');
      return;
    }
    if (this.playing) {
      this.pause();
      this.seek(this.cuePoint || 0);
      this.el.flagCue.classList.add('on');
      setTimeout(() => this.el.flagCue.classList.remove('on'), 500);
    } else {
      this.cuePoint = this.position;
      this.seek(this.cuePoint);
      this.el.flagCue.classList.toggle('on');
      setTimeout(() => this.el.flagCue.classList.remove('on'), 600);
    }
  }

  /* --------------------------- tempo -------------------------- */

  setRange(range) {
    this.range = range;
    this.el.rangeBtns.forEach((b) => b.classList.toggle('on', parseFloat(b.dataset.range) === range));
    this.setPitch(this.pitchPercent);
  }

  setPitch(pct) {
    // élargit automatiquement la plage si nécessaire
    const abs = Math.abs(pct);
    if (abs > this.range) {
      const r = abs <= 10 ? 10 : abs <= 16 ? 16 : 50;
      if (r > this.range) {
        this.range = r;
        this.el.rangeBtns.forEach((b) => b.classList.toggle('on', parseFloat(b.dataset.range) === r));
      }
    }
    this.pitchPercent = clamp(pct, -this.range, this.range);
    this.tempoPos = clamp((this.pitchPercent + this.range) / (2 * this.range), 0, 1);
    this._rate = 1 + this.pitchPercent / 100;
    this._applyRate();
    this._updateTempoUI();
  }

  _applyRate() {
    const p = this.position;
    this._anchorPos = clamp(p, 0, this.duration || p);
    this._anchorTime = this.ctx.currentTime;
    this._playRate = this._rate * (1 + this.bend / 100);
    if (this._source) {
      try {
        this._source.playbackRate.setValueAtTime(this._playRate, this.ctx.currentTime);
      } catch {}
    }
  }

  _updateTempoUI() {
    const pct = this.pitchPercent;
    const fader = this.el.tempoFader;
    fader.style.setProperty('--pct', (4 + this.tempoPos * 92).toFixed(2) + '%');
    this.el.tempoRead.textContent = (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%';
    this.el.pitch.textContent = (pct >= 0 ? '+' : '') + pct.toFixed(1) + '%';
    this.el.pitch.classList.toggle('hot', Math.abs(pct) > 0.05);
  }

  syncTo(other) {
    if (!this.bpm || !other?.bpm) {
      this.notify('BPM indisponible pour le SYNC', 'err');
      return;
    }
    const targetRate = (other.effectiveBpm || other.bpm) / this.bpm;
    const pct = (targetRate - 1) * 100;
    if (Math.abs(pct) > 50) {
      this.notify('Écart de tempo trop important', 'err');
      return;
    }
    this.setPitch(Math.round(pct * 10) / 10);
    this.el.sync.classList.add('on');
    setTimeout(() => this.el.sync.classList.remove('on'), 900);
    this.notify(`Sync · ${this.effectiveBpm.toFixed(1)} BPM`, 'ok');
  }

  /* --------------------------- loops -------------------------- */

  setLoopIn() {
    if (!this.buffer || this.liveMode) return;
    this.loop.start = this.position;
    if (this.loop.end > this.loop.start + 0.05) {
      this.loop.active = true;
    }
    this.el.loopIn.classList.add('on');
    setTimeout(() => this.el.loopIn.classList.remove('on'), 160);
    this._updateLoopFlags();
  }

  setLoopOut() {
    if (!this.buffer || this.liveMode) return;
    const t = this.position;
    if (t <= this.loop.start + 0.05) {
      this.notify('Point de boucle trop court', 'err');
      return;
    }
    this.loop.end = t;
    this.loop.active = true;
    this.el.loopOut.classList.add('on');
    setTimeout(() => this.el.loopOut.classList.remove('on'), 160);
    this._updateLoopFlags();
  }

  autoLoop(beats) {
    if (!this.buffer || this.liveMode) return;
    const bpm = this.bpm || 120;
    const start = this.position;
    const len = (beats * 60) / bpm;
    this.loop = { start, end: Math.min(this.duration, start + len), active: true, beats };
    this._updateLoopFlags();
  }

  reloop() {
    if (!this.buffer || !this.loop.end) return;
    this.loop.active = true;
    this.seek(this.loop.start);
    this._updateLoopFlags();
  }

  _updateLoopFlags() {
    this.el.flagLoop.classList.toggle('on', this.loop.active);
    this.el.flagLoop.textContent = this.loop.active
      ? 'LOOP ' + (this.loop.beats ? this.loop.beats + '/4' : fmtTime(this.loop.end - this.loop.start, true))
      : 'LOOP';
  }

  /* ------------------------- hot cues ------------------------- */

  hotCue(i) {
    if (!this.buffer || this.liveMode) return;
    if (this.hotCues[i] == null) {
      this.hotCues[i] = this.position;
      this._updatePads();
      this.notify(`Hot cue ${'ABCD'[i]} placé`, 'ok');
    } else {
      this.seek(this.hotCues[i]);
      if (!this.playing) this.play();
      this._updatePads(i);
    }
  }

  _updatePads(activeIndex = -1) {
    this.el.hotPads.forEach((pad, i) => {
      pad.classList.toggle('set', this.hotCues[i] != null);
      pad.classList.toggle('active', i === activeIndex);
    });
    if (activeIndex >= 0) setTimeout(() => this._updatePads(), 140);
  }

  /* ------------------------- playback UI ---------------------- */

  _setPlayUI() {
    this.el.play.classList.toggle('on', this.playing);
    this.el.jog.classList.toggle('spinning', this.playing);
    this.el.title.classList.toggle('playing', this.playing);
  }

  /* --------------------------- jog ---------------------------- */

  _jogDown(ev) {
    if (!this.buffer || this.liveMode) return;
    ev.preventDefault();
    this._jogDrag = { x: ev.clientX, moved: false, wasPlaying: this.playing, lastGrain: 0 };
    this.el.jog.setPointerCapture(ev.pointerId);
    this.el.jog.classList.add('grabbing');
  }

  _jogMove(ev) {
    const d = this._jogDrag;
    if (!d) return;
    const dx = ev.clientX - d.x;
    d.x = ev.clientX;
    if (Math.abs(dx) < 0.6) return;
    if (!d.moved) {
      d.moved = true;
      if (this.playing) this.pause();
    }
    const delta = dx * 0.0022;
    this._anchorPos = clamp(this._anchorPos + delta, 0, this.duration);
    this._anchorTime = this.ctx.currentTime;
    this._lastSecond = -1;

    const now = performance.now();
    if (now - d.lastGrain > 50) {
      d.lastGrain = now;
      this._playGrain(clamp(this._anchorPos, 0, this.duration - 0.12));
    }
  }

  _jogUp() {
    const d = this._jogDrag;
    if (!d) return;
    this._jogDrag = null;
    this.el.jog.classList.remove('grabbing');
    if (d.moved) {
      if (d.wasPlaying) this.play();
      this.el.wipe && (this.el.wipe.style.opacity = '0');
    }
  }

  _playGrain(offset) {
    if (!this.buffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.buffer;
    src.playbackRate.value = 1;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.5, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
    src.connect(g);
    g.connect(this.in);
    src.start(t, clamp(offset, 0, Math.max(0, this.duration - 0.1)), 0.1);
  }

  /* -------------------------- canvas -------------------------- */

  _initCanvas() {
    this.lcdCanvas = this.el.lcdWave;
    this.lcdCtx = this.lcdCanvas.getContext('2d');
    this.ovCanvas = this.el.overview;
    this.ovCtx = this.ovCanvas.getContext('2d');
    this._dpr = Math.min(2, window.devicePixelRatio || 1);
    this._resize();
    if (window.ResizeObserver) {
      this._ro = new ResizeObserver(() => this._resize());
      this._ro.observe(this.root);
    }
  }

  _resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this._dpr = dpr;
    for (const c of [this.lcdCanvas, this.ovCanvas]) {
      const w = Math.max(1, Math.floor(c.clientWidth));
      const h = Math.max(1, Math.floor(c.clientHeight));
      if (c.width !== Math.floor(w * dpr) || c.height !== Math.floor(h * dpr)) {
        c.width = Math.floor(w * dpr);
        c.height = Math.floor(h * dpr);
      }
    }
    this.drawOverview();
  }

  drawOverview() {
    const c = this.ovCtx;
    const cv = this.ovCanvas;
    if (!c) return;
    const dpr = this._dpr;
    const w = cv.width / dpr;
    const h = cv.height / dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    if (this.liveMode) {
      this._drawLiveOverview(c, w, h);
      return;
    }

    if (!this.buffer || !this.peaks) {
      c.strokeStyle = 'rgba(63, 228, 255, .10)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(0, h / 2);
      c.lineTo(w, h / 2);
      c.stroke();
      c.fillStyle = 'rgba(143, 246, 255, .22)';
      c.font = '8px "Cascadia Mono", monospace';
      c.textAlign = 'center';
      c.fillText('AUCUNE PISTE · DÉPOSEZ UN FICHIER OU CHARGER', w / 2, h / 2 + 3);
      return;
    }

    const pos = this.position;
    const frac = clamp(pos / this.duration, 0, 1);
    const mid = h / 2;
    const n = this.peaks.length;

    // fond
    c.fillStyle = 'rgba(63, 228, 255, .16)';
    const bw = Math.max(1, w / 260);
    for (let x = 0; x < w; x += bw) {
      const idx = Math.floor((x / w) * n);
      const amp = this.peaks[idx] * (h * 0.46);
      c.fillRect(x, mid - amp, Math.max(1, bw - 0.6), amp * 2);
    }

    // partie lue
    c.save();
    c.beginPath();
    c.rect(0, 0, frac * w, h);
    c.clip();
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#ffb35c');
    grad.addColorStop(0.5, '#ff8a1e');
    grad.addColorStop(1, '#c25a00');
    c.fillStyle = grad;
    for (let x = 0; x < frac * w; x += bw) {
      const idx = Math.floor((x / w) * n);
      const amp = this.peaks[idx] * (h * 0.46);
      c.fillRect(x, mid - amp, Math.max(1, bw - 0.6), amp * 2);
    }
    c.restore();

    // loop
    if (this.loop.end > this.loop.start) {
      const x1 = (this.loop.start / this.duration) * w;
      const x2 = (this.loop.end / this.duration) * w;
      c.fillStyle = this.loop.active ? 'rgba(63, 228, 255, .16)' : 'rgba(255, 255, 255, .06)';
      c.fillRect(x1, 0, x2 - x1, h);
      c.strokeStyle = 'rgba(63, 228, 255, .5)';
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(x1, 0);
      c.lineTo(x1, h);
      c.moveTo(x2, 0);
      c.lineTo(x2, h);
      c.stroke();
    }

    // hot cues
    const letters = ['A', 'B', 'C', 'D'];
    this.hotCues.forEach((t, i) => {
      if (t == null) return;
      const x = (t / this.duration) * w;
      c.fillStyle = 'rgba(0,0,0,.55)';
      c.fillRect(x - 5, 0, 10, 9);
      c.fillStyle = '#ffb35c';
      c.font = '7px "Cascadia Mono", monospace';
      c.textAlign = 'center';
      c.fillText(letters[i], x, 7);
    });
  }

  drawLcd() {
    const c = this.lcdCtx;
    const cv = this.lcdCanvas;
    if (!c) return;
    const dpr = this._dpr;
    const w = cv.width / dpr;
    const h = cv.height / dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    if (this.liveMode) {
      this._drawLiveLcd(c, w, h);
      return;
    }

    if (!this.buffer || !this.peaks) {
      c.fillStyle = 'rgba(143, 246, 255, .35)';
      c.font = '9px "Cascadia Mono", monospace';
      c.textAlign = 'center';
      c.fillText('∅  NO TRACK', w / 2, h / 2 + 3);
      return;
    }

    const pos = this.position;
    const win = 9;
    const t0 = pos - win * 0.38;
    const t1 = t0 + win;
    const n = this.peaks.length;
    const mid = h / 2;

    // grille de temps
    if (this.bpm) {
      const beat = 60 / this.bpm;
      const first = Math.ceil(t0 / beat) * beat;
      for (let t = first; t < t1; t += beat) {
        const x = ((t - t0) / win) * w;
        const bar = Math.round(t / beat) % 4 === 0;
        c.fillStyle = bar ? 'rgba(143, 246, 255, .16)' : 'rgba(143, 246, 255, .06)';
        c.fillRect(x, 0, 1, h);
      }
    }

    // forme d'onde
    const bw = Math.max(1, w / 220);
    for (let x = 0; x < w; x += bw) {
      const t = t0 + (x / w) * win;
      if (t < 0 || t > this.duration) continue;
      const idx = Math.floor((t / this.duration) * n);
      const amp = this.peaks[idx] * (h * 0.42);
      c.fillStyle = t <= pos ? 'rgba(170, 252, 255, .95)' : 'rgba(143, 246, 255, .25)';
      c.fillRect(x, mid - amp, Math.max(1, bw - 0.8), amp * 2);
    }

    // tête de lecture
    const px = ((pos - t0) / win) * w;
    c.fillStyle = '#ffffff';
    c.fillRect(px - 0.5, 0, 1.4, h);
    c.fillStyle = 'rgba(255, 255, 255, .18)';
    c.fillRect(px - 6, 0, 12, h);
  }

  _drawLiveLcd(c, w, h) {
    const buf = this._liveBuf || (this._liveBuf = new Float32Array(this.analyser.fftSize));
    this.analyser.getFloatTimeDomainData(buf);
    const n = buf.length;
    const mid = h / 2;

    c.strokeStyle = 'rgba(143, 246, 255, .12)';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(0, mid);
    c.lineTo(w, mid);
    c.stroke();

    c.strokeStyle = 'rgba(170, 252, 255, .95)';
    c.lineWidth = 1.4;
    c.beginPath();
    for (let x = 0; x < w; x++) {
      const v = buf[Math.floor((x / w) * n)] || 0;
      const y = mid - clamp(v * 2.4, -1, 1) * h * 0.44;
      if (x === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();

    // niveau
    const barW = 3;
    c.fillStyle = 'rgba(143, 246, 255, .12)';
    c.fillRect(w - 10, 6, barW + 2, h - 12);
    c.fillStyle = 'rgba(255, 138, 30, .9)';
    const bh = (h - 14) * clamp(this.level, 0, 1);
    c.fillRect(w - 10, h - 7 - bh, barW + 2, bh);

    c.fillStyle = 'rgba(143, 246, 255, .55)';
    c.font = '8px "Cascadia Mono", monospace';
    c.textAlign = 'left';
    c.fillText('LIVE INPUT', 8, 12);
  }

  _drawLiveOverview(c, w, h) {
    const hist = this._liveHistory;
    const n = hist.length;
    const bw = w / n;
    const mid = h / 2;
    const grad = c.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#8ff6ff');
    grad.addColorStop(0.5, '#3fe4ff');
    grad.addColorStop(1, '#0f6f7e');
    c.fillStyle = grad;
    let peak = 0;
    for (let i = 0; i < n; i++) {
      const amp = hist[i] * h * 0.46;
      if (hist[i] > peak) peak = hist[i];
      c.fillRect(i * bw, mid - amp, Math.max(1, bw * 0.72), amp * 2);
    }
    c.fillStyle = 'rgba(143, 246, 255, .35)';
    c.font = '8px "Cascadia Mono", monospace';
    c.textAlign = 'right';
    c.fillText('LIVE · ' + String(this.liveLabel || '').toUpperCase(), w - 8, 11);
  }

  /* ------------------------- frame tick ----------------------- */

  tick(dt) {
    this._updateLevel(dt);

    if (this.liveMode) {
      this._tickLive();
      return;
    }

    if (!this.buffer) {
      this.el.bpm.textContent = '—';
      this.el.time.textContent = '0:00';
      this.el.remain.textContent = '-0:00';
      this.drawLcd();
      return;
    }

    // boucle
    if (this.loop.active && this.loop.end > this.loop.start) {
      if (this.position >= this.loop.end) this.seek(this.loop.start);
    }
    if (this.playing && this.position >= this.duration - 0.01) {
      this.pause();
      this._anchorPos = 0;
      this._setPlayUI();
    }

    const pos = this.position;
    const sec = Math.floor(pos);
    if (sec !== this._lastSecond) {
      this._lastSecond = sec;
      this.el.time.textContent = fmtTime(pos);
      this.el.remain.textContent = '-' + fmtTime(Math.max(0, this.duration - pos));
    }

    const bpmTxt = this.bpm ? (this.effectiveBpm).toFixed(1) : '—';
    if (bpmTxt !== this._lastBpmText) {
      this._lastBpmText = bpmTxt;
      this.el.bpm.textContent = bpmTxt;
    }

    const frac = clamp(pos / this.duration, 0, 1);
    this.el.progress.style.width = (frac * 100).toFixed(2) + '%';
    this.el.cursor.style.left = (frac * 100).toFixed(2) + '%';

    // rotation du plateau (33 tours 1/3 = 200°/s)
    const angle = (pos * (33.333 / 60)) * 360;
    this.el.platter.style.transform = `rotate(${(angle % 360).toFixed(2)}deg)`;

    if (this._frameCount === undefined) this._frameCount = 0;
    this._frameCount++;
    if (this._frameCount % 2 === 0) {
      this.drawLcd();
      this.drawOverview();
    }
  }

  _updateLevel(dt) {
    this.analyser.getFloatTimeDomainData(this._timeData);
    let sum = 0;
    for (let i = 0; i < this._timeData.length; i += 4) {
      const v = this._timeData[i];
      sum += v * v;
    }
    const rms = Math.sqrt(sum / (this._timeData.length / 4));
    const db = 20 * Math.log10(rms + 1e-6);
    const target = clamp((db + 46) / 46, 0, 1);
    this.level = Math.max(target, this.level * 0.86);
    if (this.level > this.peakHold) this.peakHold = this.level;
    else this.peakHold = Math.max(0, this.peakHold - dt * 0.55);
  }

  _tickLive() {
    this.el.bpm.textContent = '—';
    this.el.time.textContent = 'LIVE';
    this.el.remain.textContent = '∞';
    this.el.progress.style.width = (clamp(this.level, 0, 1) * 100).toFixed(1) + '%';
    this._liveHistory.push(this.level);
    while (this._liveHistory.length > 180) this._liveHistory.shift();
    this._frameCount = (this._frameCount || 0) + 1;
    if (this._frameCount % 2 === 0) {
      this.drawLcd();
      this.drawOverview();
    }
  }

  /* --------------------------- mixage ------------------------- */

  setChannelGain(v) {
    this.channel.gain.setTargetAtTime(clamp(v, 0, 1.2), this.ctx.currentTime, 0.01);
  }

  setCrossGain(v) {
    this.cross.gain.setTargetAtTime(clamp(v, 0, 1), this.ctx.currentTime, 0.01);
  }

  setTrim(v) {
    this.trim.gain.setTargetAtTime(clamp(v * 2, 0, 2), this.ctx.currentTime, 0.01);
  }

  setEq(band, val) {
    const db = (val - 0.5) * 48;
    const node = band === 'hi' ? this.eqHigh : band === 'mid' ? this.eqMid : this.eqLow;
    node.gain.setTargetAtTime(db, this.ctx.currentTime, 0.02);
  }

  setColor(val) {
    // -1 (passe-bas) … 0 (neutre) … +1 (passe-haut)
    const x = (val - 0.5) * 2;
    const now = this.ctx.currentTime;
    if (x <= 0) {
      const f = 20000 * Math.pow(0.012, -x);
      this.lp.frequency.setTargetAtTime(clamp(f, 20, 20000), now, 0.03);
      this.hp.frequency.setTargetAtTime(18, now, 0.03);
    } else {
      const f = 20 * Math.pow(650, x);
      this.hp.frequency.setTargetAtTime(clamp(f, 20, 12000), now, 0.03);
      this.lp.frequency.setTargetAtTime(20000, now, 0.03);
    }
  }

  toggleEcho() {
    this.echoOn = !this.echoOn;
    this.echoSend.gain.setTargetAtTime(this.echoOn ? 0.6 : 0, this.ctx.currentTime, 0.05);
    return this.echoOn;
  }

  togglePfl() {
    this.pflOn = !this.pflOn;
    this.pfl.gain.setTargetAtTime(this.pflOn ? 0.55 : 0, this.ctx.currentTime, 0.03);
    return this.pflOn;
  }

  setEchoTime(bpm, beats = 0.75) {
    if (!bpm) return;
    this.delay.delayTime.setTargetAtTime((60 / bpm) * beats, this.ctx.currentTime, 0.05);
  }
}
