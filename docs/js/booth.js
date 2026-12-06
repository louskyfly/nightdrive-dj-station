/* Table de mixage — assemblage des decks, du mixer et de la bibliothèque */

import { Deck } from './deck.js';
import { clamp, analyzeBpm, makeDemoTrack, fmtSize } from './utils.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* -------------------------- contrôles UI -------------------------- */

function bindKnob(el, onChange, format) {
  let val = clamp(parseFloat(el.dataset.val ?? '0.5'), 0, 1);
  const out = el.querySelector('.knob-val');

  const render = () => {
    el.style.setProperty('--rot', (-135 + val * 270).toFixed(2) + 'deg');
    el.style.setProperty('--fill', val.toFixed(4));
    if (out && format) out.textContent = format(val);
    el.setAttribute('aria-valuenow', val.toFixed(2));
  };
  const set = (v, fire = true) => {
    val = clamp(v, 0, 1);
    el.dataset.val = String(val);
    render();
    if (fire) onChange(val);
  };

  let drag = null;
  el.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    el.setPointerCapture(ev.pointerId);
    drag = { y: ev.clientY, v: val, fine: ev.shiftKey };
    el.classList.add('active');
  });
  el.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const speed = (drag.fine || ev.shiftKey ? 620 : 170);
    set(drag.v + (drag.y - ev.clientY) / speed);
  });
  const end = () => {
    drag = null;
    el.classList.remove('active');
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    set(val - Math.sign(ev.deltaY) * 0.02);
  }, { passive: false });
  el.addEventListener('dblclick', () => set(0.5));
  el.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowUp' || ev.key === 'ArrowRight') {
      ev.preventDefault();
      set(val + 0.02);
    } else if (ev.key === 'ArrowDown' || ev.key === 'ArrowLeft') {
      ev.preventDefault();
      set(val - 0.02);
    } else if (ev.key === 'Home') {
      set(0);
    } else if (ev.key === 'End') {
      set(1);
    }
  });

  render();
  onChange(val);
  return { get: () => val, set: (v) => set(v) };
}

function bindFader(el, vertical, onChange) {
  let val = clamp(parseFloat(el.dataset.val ?? '0.8'), 0, 1);
  const render = () => {
    el.style.setProperty('--pct', (4 + val * 92).toFixed(2) + '%');
    el.setAttribute('aria-valuenow', val.toFixed(2));
  };
  const set = (v, fire = true) => {
    val = clamp(v, 0, 1);
    el.dataset.val = String(val);
    render();
    if (fire) onChange(val);
  };

  let drag = false;
  const fromEvent = (ev) => {
    const r = el.getBoundingClientRect();
    return vertical ? 1 - (ev.clientY - r.top) / r.height : (ev.clientX - r.left) / r.width;
  };
  el.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    drag = true;
    el.setPointerCapture(ev.pointerId);
    set(fromEvent(ev));
  });
  el.addEventListener('pointermove', (ev) => {
    if (drag) set(fromEvent(ev));
  });
  const end = () => (drag = false);
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    set(val - Math.sign(ev.deltaY) * 0.02);
  }, { passive: false });
  el.addEventListener('dblclick', () => set(0.8));
  el.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowUp' || ev.key === 'ArrowRight') {
      ev.preventDefault();
      set(val + 0.02);
    } else if (ev.key === 'ArrowDown' || ev.key === 'ArrowLeft') {
      ev.preventDefault();
      set(val - 0.02);
    }
  });

  render();
  onChange(val);
  return { get: () => val, set: (v) => set(v) };
}

/* ----------------------------- Booth ------------------------------ */

export class Booth {
  constructor({ notify }) {
    this.notify = notify || (() => {});
    this.root = $('#booth');
    this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    this._buildMaster();
    this._buildDecks();
    this._wireMixer();
    this._wireFiles();
    this._wireKeys();
    this._wireGlobalGestures();
    this._loop();
    this._loadLibrary();
  }

  _buildMaster() {
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.56;
    this.limiter = ctx.createDynamicsCompressor();
    this.limiter.threshold.value = -2;
    this.limiter.knee.value = 0;
    this.limiter.ratio.value = 20;
    this.limiter.attack.value = 0.002;
    this.limiter.release.value = 0.15;

    this.splitter = ctx.createChannelSplitter(2);
    this.analyserL = ctx.createAnalyser();
    this.analyserR = ctx.createAnalyser();
    for (const a of [this.analyserL, this.analyserR]) {
      a.fftSize = 512;
      a.smoothingTimeConstant = 0.1;
    }
    this._bufL = new Float32Array(this.analyserL.fftSize);
    this._bufR = new Float32Array(this.analyserR.fftSize);
    const silent = ctx.createGain();
    silent.gain.value = 0;

    this.masterLp = ctx.createBiquadFilter();
    this.masterLp.type = 'lowpass';
    this.masterLp.frequency.value = 20000;
    this.masterHp = ctx.createBiquadFilter();
    this.masterHp.type = 'highpass';
    this.masterHp.frequency.value = 18;

    this.master.connect(this.masterLp);
    this.masterLp.connect(this.masterHp);
    this.masterHp.connect(this.limiter);
    this.limiter.connect(ctx.destination);
    this.limiter.connect(this.splitter);
    this.splitter.connect(this.analyserL, 0);
    this.splitter.connect(this.analyserR, 1);
    this.analyserL.connect(silent);
    this.analyserR.connect(silent);
    silent.connect(ctx.destination);

    this.masterLvl = 0.7;
    this.masterLvlSm = 0;
    this.crossCurve = 'smooth';
    this.crossVal = 0.5;
  }

  _buildDecks() {
    const tpl = $('#deckTemplate');
    this.decks = {};
    for (const slot of $$('.deck-slot', this.root)) {
      const id = slot.dataset.deck;
      slot.innerHTML = '';
      const node = tpl.content.firstElementChild.cloneNode(true);
      node.dataset.deck = id;
      node.classList.add('deck-' + id.toLowerCase());
      slot.appendChild(node);
      const deck = new Deck({
        id,
        ctx: this.ctx,
        master: this.master,
        root: node,
        notify: this.notify,
      });
      deck.el.letter.textContent = id;
      deck.onLoaded = () => {};
      deck.el.play.setAttribute('title', `Lecture / pause (deck ${id})`);
      this.decks[id] = deck;
    }

    const a = this.decks.A;
    const b = this.decks.B;
    a.cuePoint = 0;
    b.cuePoint = 0;
    a.onSync = () => a.syncTo(b);
    b.onSync = () => b.syncTo(a);
    a.onMaster = () => this._setMasterDeck('A');
    b.onMaster = () => this._setMasterDeck('B');
    this._setMasterDeck('A');

    // apparence des faders tempo
    for (const d of [a, b]) {
      d.setRange(6);
      d.setPitch(0);
      d.el.tempoFader.style.setProperty('--pct', '50%');
    }
  }

  _setMasterDeck(id) {
    for (const [k, d] of Object.entries(this.decks)) d.setMasterFlag(k === id);
    this.masterDeck = id;
  }

  _wireMixer() {
    const mixer = $('#mixer');
    const strips = $$('.strip', mixer);
    this.knobRefs = {};

    strips.forEach((strip) => {
      const ch = strip.dataset.ch;
      const deck = this.decks[ch];

      const applyKnob = (el, cb, format) => {
        const k = bindKnob(el, cb, format);
        this.knobRefs[`${ch}.${el.dataset.knob}`] = k;
      };

      applyKnob($('[data-knob="trim"]', strip), (v) => deck.setTrim(v), (v) => {
        const db = (v - 0.5) * 24;
        return (db >= 0 ? '+' : '') + db.toFixed(0) + ' dB';
      });
      applyKnob($('[data-knob="hi"]', strip), (v) => deck.setEq('hi', v), (v) => {
        const db = Math.round((v - 0.5) * 48);
        return (db > 0 ? '+' : '') + db;
      });
      applyKnob($('[data-knob="mid"]', strip), (v) => deck.setEq('mid', v), (v) => {
        const db = Math.round((v - 0.5) * 48);
        return (db > 0 ? '+' : '') + db;
      });
      applyKnob($('[data-knob="low"]', strip), (v) => deck.setEq('low', v), (v) => {
        const db = Math.round((v - 0.5) * 48);
        return (db > 0 ? '+' : '') + db;
      });
      applyKnob($('[data-knob="color"]', strip), (v) => deck.setColor(v), (v) => {
        const x = Math.round((v - 0.5) * 200);
        return x === 0 ? 'OFF' : (x > 0 ? '+' : '') + x + '%';
      });

      const fx = $('.btn.fx', strip);
      fx.addEventListener('click', () => {
        const on = deck.toggleEcho();
        fx.classList.toggle('on', on);
        deck.setEchoTime(deck.effectiveBpm || deck.bpm || 124, this.echoBeats || 0.75);
      });

      const pfl = $(`[data-pfl="${ch}"]`, mixer);
      pfl?.addEventListener('click', () => {
        const on = deck.togglePfl();
        pfl.classList.toggle('on', on);
      });

      const fader = $('[data-fader]', strip);
      bindFader(fader, true, (v) => {
        deck.faderVal = v;
        deck.setChannelGain(v * v);
      });
      deck.faderVal = parseFloat(fader.dataset.val);

      deck.setColor(0.5);
    });

    // master
    const masterKnob = $('[data-knob="master"]', mixer);
    this.masterKnob = bindKnob(masterKnob, (v) => {
      this.masterLvl = v;
      this.master.gain.setTargetAtTime(v * v, this.ctx.currentTime, 0.02);
    }, (v) => {
      const db = 20 * Math.log10(Math.max(0.0001, v * v));
      return db < -59 ? '-∞' : db.toFixed(1);
    });

    const phones = $('[data-knob="phones"]', mixer);
    bindKnob(phones, () => {}, (v) => (v * 10).toFixed(1));

    const masterFilter = $('[data-knob="masterFilter"]', mixer);
    this.masterFilterKnob = bindKnob(masterFilter, (v) => this.setMasterFilter(v), (v) => {
      const x = Math.round((v - 0.5) * 200);
      return x === 0 ? 'OFF' : (x > 0 ? 'HP ' : 'LP ') + Math.abs(x) + '%';
    });

    const MIX_STEPS = [1, 2, 4, 8, 12, 16, 24, 32, 48, 64];
    const mixEl = $('[data-knob="mixLen"]', mixer);
    if (mixEl) {
      const saved = parseFloat(localStorage.getItem('nightdrive.mixlen'));
      if (!Number.isNaN(saved)) mixEl.dataset.val = String(saved);
      const stepOf = (v) => MIX_STEPS[Math.round(clamp(v, 0, 1) * (MIX_STEPS.length - 1))];
      this.mixSteps = MIX_STEPS;
      this.mixKnob = bindKnob(mixEl, (v) => {
        this.mixBeats = stepOf(v);
        localStorage.setItem('nightdrive.mixlen', String(v));
        this.onMixLen?.(this.mixBeats);
      }, (v) => { const b = stepOf(v); return b === 1 ? 'CUT' : b + ' T'; });
    } else this.mixBeats = 16;

    this.crossFader = bindFader($('[data-fader="cross"]', mixer), false, (v) => {
      this.crossVal = v;
      this._applyCross();
    });
    this.crossVal = parseFloat($('[data-fader="cross"]', mixer).dataset.val);

    $$('[data-curve]', mixer).forEach((btn) => {
      btn.addEventListener('click', () => {
        this.crossCurve = btn.dataset.curve;
        $$('[data-curve]', mixer).forEach((b) => b.classList.toggle('on', b === btn));
        this._applyCross();
      });
      btn.classList.toggle('on', btn.dataset.curve === 'smooth');
    });

    const demo = $('#btnDemo');
    demo.addEventListener('click', () => this.generateDemos());
    $('#btnStopAll').addEventListener('click', () => {
      this.decks.A.pause();
      this.decks.B.pause();
    });

    this.echoBeats = 0.75;
    $$('.beat-btn', mixer).forEach((btn) => {
      btn.addEventListener('click', () => {
        this.echoBeats = parseFloat(btn.dataset.beat);
        $$('.beat-btn', mixer).forEach((b) => b.classList.toggle('on', b === btn));
        for (const d of Object.values(this.decks)) {
          d.setEchoTime(d.effectiveBpm || d.bpm || 124, this.echoBeats);
        }
      });
    });

    this._applyCross();
  }

  _applyCross() {
    const x = this.crossVal;
    let ga;
    let gb;
    if (this.crossCurve === 'sharp') {
      ga = clamp(1 - 1.35 * x, 0, 1);
      gb = clamp(1.35 * x - 0.35, 0, 1);
    } else {
      const ang = (x * Math.PI) / 2;
      ga = Math.cos(ang);
      gb = Math.sin(ang);
    }
    this.decks.A.setCrossGain(ga);
    this.decks.B.setCrossGain(gb);
  }

  setMasterFilter(val) {
    const x = (val - 0.5) * 2;
    const now = this.ctx.currentTime;
    if (x <= 0) {
      this.masterLp.frequency.setTargetAtTime(clamp(20000 * Math.pow(0.012, -x), 20, 20000), now, 0.03);
      this.masterHp.frequency.setTargetAtTime(18, now, 0.03);
    } else {
      this.masterHp.frequency.setTargetAtTime(clamp(20 * Math.pow(650, x), 20, 12000), now, 0.03);
      this.masterLp.frequency.setTargetAtTime(20000, now, 0.03);
    }
  }

  _wireFiles() {
    const fileA = $('#fileA');
    const fileB = $('#fileB');
    fileA.addEventListener('change', () => {
      if (fileA.files[0]) this.loadFileTo('A', fileA.files[0]);
      fileA.value = '';
    });
    fileB.addEventListener('change', () => {
      if (fileB.files[0]) this.loadFileTo('B', fileB.files[0]);
      fileB.value = '';
    });

    for (const [id, deck] of Object.entries(this.decks)) {
      const loadBtn = deck.root.querySelector('.js-load');
      loadBtn?.addEventListener('click', () => (id === 'A' ? fileA : fileB).click());
    }

    // glisser-déposer
    const overlay = $('#dropOverlay');
    let dragDepth = 0;
    const isAudio = (ev) => [...(ev.dataTransfer?.items || [])].some((it) => it.kind === 'file');
    window.addEventListener('dragenter', (ev) => {
      if (!isAudio(ev)) return;
      dragDepth++;
      if ($('#view-booth').classList.contains('hidden')) return;
      overlay.classList.add('on');
    });
    window.addEventListener('dragleave', (ev) => {
      if (!isAudio(ev)) return;
      dragDepth = Math.max(0, dragDepth - 1);
      if (dragDepth === 0) overlay.classList.remove('on');
    });
    window.addEventListener('dragover', (ev) => {
      if (isAudio(ev)) ev.preventDefault();
    });
    window.addEventListener('drop', (ev) => {
      dragDepth = 0;
      overlay.classList.remove('on');
      if ($('#view-booth').classList.contains('hidden')) return;
      const files = [...(ev.dataTransfer?.files || [])];
      if (!files.length) return;
      ev.preventDefault();
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const deckEl = el?.closest?.('.deck');
      const id = deckEl?.dataset.deck || 'A';
      const deck = this.decks[id];
      const file = files.find((f) => f.type.startsWith('audio/') || /\.(mp3|wav|m4a|aac|ogg|flac|opus)$/i.test(f.name));
      if (!file) {
        this.notify('Fichier audio non reconnu', 'err');
        return;
      }
      this.loadFileTo(id, file);
    });
  }

  _wireKeys() {
    window.addEventListener('keydown', (ev) => {
      const tag = ev.target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if ($('#view-booth').classList.contains('hidden')) return;
      if (ev.code === 'Space') {
        ev.preventDefault();
        this.decks.A.toggle();
      } else if (ev.code === 'Enter') {
        ev.preventDefault();
        this.decks.A.cue();
      } else if (ev.code === 'ArrowUp' && ev.shiftKey) {
        ev.preventDefault();
        this.decks.B.toggle();
      }
    });
  }

  _wireGlobalGestures() {
    const resume = () => {
      if (this.ctx.state === 'suspended') this.ctx.resume();
    };
    window.addEventListener('pointerdown', resume, { passive: true });
    window.addEventListener('keydown', resume, { passive: true });
  }

  async loadFileTo(id, file) {
    const deck = this.decks[id];
    await deck.loadFile(file);
    if (!deck.bpm) {
      setTimeout(() => {
        const bpm = analyzeBpm(deck.buffer);
        if (bpm) {
          deck.bpm = bpm;
          this.notify(`Tempo détecté · ${bpm.toFixed(1)} BPM`, 'ok');
        }
      }, 60);
    }
  }

  async loadUrlTo(id, url, name) {
    const deck = this.decks[id];
    try {
      this.notify(`Chargement · ${name}`);
      const res = await fetch(url);
      const arr = await res.arrayBuffer();
      const buffer = await this.ctx.decodeAudioData(arr);
      await deck.loadBuffer(buffer, {
        name: name.replace(/\.[^.]+$/, ''),
        artist: 'BIBLIOTHÈQUE',
      });
      const bpm = analyzeBpm(buffer);
      if (bpm) deck.bpm = bpm;
      this.notify(`Deck ${id} · ${name}`, 'ok');
    } catch {
      this.notify('Impossible de lire ce fichier', 'err');
    }
  }

  async generateDemos() {
    if (this._demoBusy) return;
    this._demoBusy = true;
    const btn = $('#btnDemo');
    btn.disabled = true;
    btn.textContent = '…';
    this.notify('Génération des pistes de démo…');
    try {
      const a = await makeDemoTrack(this.ctx.sampleRate, 0);
      await this.decks.A.loadBuffer(a.buffer, { name: a.name, artist: a.artist, bpm: a.bpm, key: a.key });
      this.notify('Démo A prête', 'ok');
      const b = await makeDemoTrack(this.ctx.sampleRate, 1);
      await this.decks.B.loadBuffer(b.buffer, { name: b.name, artist: b.artist, bpm: b.bpm, key: b.key });
      this.notify('Démo B prête', 'ok');
      this.decks.A.play();
    } catch (err) {
      console.error(err);
      this.notify('Échec de la génération', 'err');
    } finally {
      this._demoBusy = false;
      btn.disabled = false;
      btn.textContent = 'DÉMO';
    }
  }

  async _loadLibrary() {
    this.libBody = $('#libBody');
    const pathEl = $('#libPath');
    try {
      const res = await fetch('/api/music');
      const data = await res.json();
      pathEl.textContent = 'music/ · ' + data.tracks.length + ' piste' + (data.tracks.length > 1 ? 's' : '');
      this.libBody.innerHTML = '';
      if (!data.tracks.length) {
        this.libBody.innerHTML = `<div class="lib-empty">
          Aucun fichier dans le dossier <code>music/</code>.<br>
          Déposez-y vos MP3, WAV, FLAC… puis cliquez sur « Rescanner ».
        </div>`;
        return;
      }
      for (const t of data.tracks) {
        const item = document.createElement('div');
        item.className = 'lib-item';
        item.innerHTML = `
          <div class="li-icon"><svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg></div>
          <div class="li-txt"><b></b><small></small></div>
          <div class="li-load">
            <button class="btn tiny" data-load="A">A</button>
            <button class="btn tiny" data-load="B">B</button>
          </div>`;
        item.querySelector('b').textContent = t.label;
        item.querySelector('small').textContent = fmtSize(t.size);
        item.querySelectorAll('[data-load]').forEach((btn) => {
          btn.addEventListener('click', (ev) => {
            ev.stopPropagation();
            this.loadUrlTo(btn.dataset.load, t.url, t.name);
            this.closeLibrary();
          });
        });
        item.addEventListener('dblclick', () => {
          this.loadUrlTo('A', t.url, t.name);
          this.closeLibrary();
        });
        this.libBody.appendChild(item);
      }
    } catch {
      pathEl.textContent = 'music/ · serveur hors ligne';
      this.libBody.innerHTML = `<div class="lib-empty">
        Le serveur n'est pas accessible. Lancez <code>start.bat</code> pour lire les fichiers
        du dossier <code>music/</code>, ou glissez directement vos fichiers sur un deck.
      </div>`;
    }
  }

  openLibrary() {
    $('#library').classList.add('open');
    this._loadLibrary();
  }

  closeLibrary() {
    $('#library').classList.remove('open');
  }

  toggleLibrary() {
    const lib = $('#library');
    if (lib.classList.contains('open')) this.closeLibrary();
    else this.openLibrary();
  }

  /* --------------------------- rendu --------------------------- */

  _loop() {
    let last = performance.now();
    const frame = (t) => {
      const dt = Math.min(0.1, (t - last) / 1000);
      last = t;
      for (const d of Object.values(this.decks)) d.tick(dt);
      this._updateMeters();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }

  _levelOf(analyser, buf) {
    analyser.getFloatTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i += 2) sum += buf[i] * buf[i];
    const rms = Math.sqrt(sum / (buf.length / 2));
    const db = 20 * Math.log10(rms + 1e-6);
    return clamp((db + 44) / 44, 0, 1);
  }

  _updateMeters() {
    const a = this.decks.A;
    const b = this.decks.B;

    const setChMeter = (ch, val) => {
      const strip = $(`.strip[data-ch="${ch}"]`, $('#mixer'));
      if (!strip) return;
      strip.querySelectorAll('.m-l, .m-r').forEach((el) => el.style.setProperty('--v', Math.min(1, val).toFixed(3)));
    };
    setChMeter('A', Math.pow(a.level, 1.2));
    setChMeter('B', Math.pow(b.level, 1.2));

    const l = this._levelOf(this.analyserL, this._bufL);
    const r = this._levelOf(this.analyserR, this._bufR);
    this.masterLvlSm = Math.max(l, (this.masterLvlSm || 0) * 0.9);
    this.masterRvlSm = Math.max(r, (this.masterRvlSm || 0) * 0.9);
    $('#masterL').style.height = (this.masterLvlSm * 100).toFixed(1) + '%';
    $('#masterR').style.height = (this.masterRvlSm * 100).toFixed(1) + '%';

    const mini = $$('.top-meter i');
    if (mini.length === 2) {
      mini[0].style.setProperty('--v', this.masterLvlSm.toFixed(3));
      mini[1].style.setProperty('--v', this.masterRvlSm.toFixed(3));
    }
    const led = $('#limitLed');
    if (led) led.classList.toggle('on', this.masterLvlSm > 0.9);
  }
}
