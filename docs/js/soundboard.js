/* Soundboard — pads de sons, pages, import local, audio temps réel.
   Tout est branché sur le master de la table de mixage existante. */

const LS_KEY = 'nightdrive.soundboard.v1';
const DB_NAME = 'nightdrive-soundboard';
const DB_STORE = 'blobs';
const SOUND_V = 3;

const CATEGORIES = [
  { id: 'transitions', label: 'Transitions', color: '#ff8a1e' },
  { id: 'loops', label: 'Boucles', color: '#3dff9a' },
  { id: 'fx', label: 'Effets', color: '#3fe4ff' },
  { id: 'jingles', label: 'Jingles', color: '#a78bfa' },
  { id: 'ambiances', label: 'Ambiances', color: '#3dff9a' },
  { id: 'percussions', label: 'Percussions', color: '#ffd166' },
  { id: 'crowd', label: 'Foule', color: '#ff6bd6' },
  { id: 'humour', label: 'Humour', color: '#ff4d5e' },
  { id: 'imported', label: 'Importés', color: '#5b8def' },
];

const ICONS = {
  bolt: '<path d="M13 2 4.5 13.5H11l-1 8.5L19.5 10H13l0-8Z"/>',
  wave: '<path d="M2.5 12c2-6 4-6 6 0s4 6 6 0 4-6 6 0"/>',
  star: '<path d="m12 3 2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8L6.7 19.6l1-6L3.3 9.4l6-.9L12 3Z"/>',
  disc: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.5"/>',
  horn: '<path d="M4 10v4l9 5V5L4 10Z"/><path d="M16 8a6 6 0 0 1 0 8"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
  clap: '<path d="M8 13V6a1.5 1.5 0 0 1 3 0v5"/><path d="M11 11V4a1.5 1.5 0 0 1 3 0v7"/><path d="M14 11V6a1.5 1.5 0 0 1 3 0v7"/><path d="M17 12v-2a1.5 1.5 0 0 1 3 0v4a7 7 0 0 1-7 7h-1a6 6 0 0 1-5-3l-2-3.5a1.6 1.6 0 0 1 2.6-1.8L8 16"/>',
  crowd: '<circle cx="9" cy="9" r="2.5"/><circle cx="16" cy="8" r="2"/><path d="M4 19c0-3 2.5-5 5.5-5s5.5 2 5.5 5"/><path d="M15 14c2.8 0 5 2 5 5"/>',
  bell: '<path d="M12 3a5 5 0 0 0-5 5v4l-2 3h14l-2-3V8a5 5 0 0 0-5-5Z"/><path d="M10 18a2 2 0 0 0 4 0"/>',
  up: '<path d="M12 20V4"/><path d="M5 11l7-7 7 7"/>',
  down: '<path d="M12 4v16"/><path d="M5 13l7 7 7-7"/>',
  burst: '<path d="M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.5 3.5M15.5 15.5 19 19M19 5l-3.5 3.5M8.5 15.5 5 19"/>',
  music: '<path d="M9 18V6l11-2v12"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>',
  cloud: '<path d="M6 17a4 4 0 0 1 .5-8A5.5 5.5 0 0 1 17 9.5 3.5 3.5 0 0 1 18 17H6Z"/>',
  loop: '<path d="M4 11a7 7 0 0 1 12-4l3 3"/><path d="M20 13a7 7 0 0 1-12 4l-3-3"/><path d="M19 4v6h-6M5 20v-6h6"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14c.9 1.8 2.2 2.7 3.5 2.7s2.6-.9 3.5-2.7"/><path d="M9.5 9.5h.01M14.5 9.5h.01"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
};

const COLORS = ['#ff8a1e', '#3fe4ff', '#3dff9a', '#ff4d5e', '#a78bfa', '#5b8def', '#ff6bd6', '#c6ff3d', '#ffd166', '#e9ecf1'];

const BUILTINS = [
  { id: 'riser', name: 'Riser 8 temps', file: 'riser.mp3', category: 'transitions', icon: 'up', color: '#ff8a1e', volume: 0.7, loop: false, duration: 4.13 },
  { id: 'downlifter', name: 'Downlifter', file: 'downlifter.mp3', category: 'transitions', icon: 'down', color: '#ff9a33', volume: 0.7, loop: false, duration: 4 },
  { id: 'impact', name: 'Impact', file: 'impact.mp3', category: 'transitions', icon: 'burst', color: '#ffb35c', volume: 0.8, loop: false, duration: 5 },
  { id: 'vinyl-stop', name: 'Vinyl stop', file: 'vinyl-stop.mp3', category: 'transitions', icon: 'disc', color: '#ff8a1e', volume: 0.75, loop: false, duration: 0.8 },
  { id: 'laser', name: 'Laser', file: 'laser.mp3', category: 'fx', icon: 'bolt', color: '#3fe4ff', volume: 0.65, loop: false, duration: 1.87 },
  { id: 'zap', name: 'Zap', file: 'zap.wav', category: 'fx', icon: 'bolt', color: '#6ff0ff', volume: 0.6, loop: false, duration: 0.43 },
  { id: 'siren', name: 'Sirène', file: 'siren.wav', category: 'fx', icon: 'wave', color: '#5b8def', volume: 0.6, loop: true, duration: 4 },
  { id: 'airhorn', name: 'Air horn', file: 'airhorn.mp3', category: 'fx', icon: 'horn', color: '#ffd166', volume: 0.7, loop: false, duration: 2.57 },
  { id: 'jingle-night', name: 'Jingle Nightdrive', file: 'jingle-night.wav', category: 'jingles', icon: 'star', color: '#a78bfa', volume: 0.7, loop: false, duration: 1.6 },
  { id: 'jingle-club', name: 'Jingle Club', file: 'jingle-club.wav', category: 'jingles', icon: 'music', color: '#c4b5fd', volume: 0.7, loop: false, duration: 1.8 },
  { id: 'stab', name: 'Stab orchestral', file: 'stab.mp3', category: 'jingles', icon: 'music', color: '#a78bfa', volume: 0.65, loop: false, duration: 2.5 },
  { id: 'club', name: 'Ambiance club', file: 'club.wav', category: 'ambiances', icon: 'disc', color: '#3dff9a', volume: 0.55, loop: true, duration: 12 },
  { id: 'rain', name: 'Pluie', file: 'rain.wav', category: 'ambiances', icon: 'cloud', color: '#5b8def', volume: 0.55, loop: true, duration: 12 },
  { id: 'street', name: 'Rue', file: 'street.wav', category: 'ambiances', icon: 'wave', color: '#3dff9a', volume: 0.55, loop: true, duration: 12 },
  { id: 'clap', name: 'Clap', file: 'clap.wav', category: 'percussions', icon: 'clap', color: '#ffd166', volume: 0.75, loop: false, duration: 0.76 },
  { id: 'snare-roll', name: 'Snare roll', file: 'snare-roll.wav', category: 'percussions', icon: 'clap', color: '#ffb35c', volume: 0.7, loop: false, duration: 2.5 },
  { id: 'tom', name: 'Tom', file: 'tom.wav', category: 'percussions', icon: 'disc', color: '#ff9a33', volume: 0.7, loop: false, duration: 0.72 },
  { id: 'cowbell', name: 'Cowbell', file: 'cowbell.wav', category: 'percussions', icon: 'bell', color: '#ffd166', volume: 0.65, loop: false, duration: 0.35 },
  { id: 'applause', name: 'Applaudissements', file: 'applause.mp3', category: 'crowd', icon: 'clap', color: '#ff6bd6', volume: 0.7, loop: false, duration: 8 },
  { id: 'cheer', name: 'Cri de joie', file: 'cheer.mp3', category: 'crowd', icon: 'crowd', color: '#ff8adf', volume: 0.7, loop: false, duration: 8 },
  { id: 'chant', name: 'Chant du public', file: 'chant.mp3', category: 'crowd', icon: 'crowd', color: '#ff6bd6', volume: 0.7, loop: false, duration: 7 },
  { id: 'trombone', name: 'Trombone triste', file: 'trombone.mp3', category: 'humour', icon: 'music', color: '#ff4d5e', volume: 0.7, loop: false, duration: 4.5 },
  { id: 'boing', name: 'Boing', file: 'boing.mp3', category: 'humour', icon: 'wave', color: '#ff9a33', volume: 0.65, loop: false, duration: 2.2 },
  { id: 'scratch', name: 'Scratch', file: 'scratch.mp3', category: 'humour', icon: 'wave', color: '#ff4d5e', volume: 0.7, loop: false, duration: 1.88 },
  { id: 'countdown', name: 'Countdown 3·2·1', file: 'countdown.mp3', category: 'transitions', icon: 'music', color: '#ffd166', volume: 0.7, loop: false, duration: 3.5 },
  { id: 'reverse-cymbal', name: 'Reverse cymbal', file: 'reverse-cymbal.mp3', category: 'transitions', icon: 'up', color: '#a78bfa', volume: 0.65, loop: false, duration: 2 },
  { id: 'sub-drop', name: 'Sub drop', file: 'sub-drop.mp3', category: 'transitions', icon: 'down', color: '#5b8def', volume: 0.75, loop: false, duration: 2.8 },
  { id: 'tape-stop', name: 'Tape stop', file: 'tape-stop.mp3', category: 'transitions', icon: 'disc', color: '#ff8a1e', volume: 0.7, loop: false, duration: 1 },
  { id: 'crash', name: 'Crash', file: 'crash.wav', category: 'percussions', icon: 'burst', color: '#ffd166', volume: 0.7, loop: false, duration: 2.4 },
  { id: 'snare-build', name: 'Snare build', file: 'snare-build.wav', category: 'percussions', icon: 'clap', color: '#ffb35c', volume: 0.7, loop: false, duration: 5 },
  { id: 'rewind', name: 'Rewind', file: 'rewind.mp3', category: 'fx', icon: 'loop', color: '#3fe4ff', volume: 0.7, loop: false, duration: 2.68 },
  { id: 'kick-loop', name: 'Kick 124', file: 'kick-loop-124.wav', category: 'loops', icon: 'disc', color: '#3dff9a', volume: 0.7, loop: true, bpm: 124, sync: true, duration: 1.94 },
  { id: 'hat-loop', name: 'Beat 124', file: 'hat-loop-124.wav', category: 'loops', icon: 'wave', color: '#c6ff3d', volume: 0.6, loop: true, bpm: 124, sync: true, duration: 7.74 },
  { id: 'perc-loop', name: 'Perc 124', file: 'perc-loop-124.wav', category: 'loops', icon: 'clap', color: '#ffd166', volume: 0.65, loop: true, bpm: 124, sync: true, duration: 7.74 },
];

const BUILTIN_MAP = new Map(BUILTINS.map((s) => [s.id, s]));

const DEFAULT_PAGES = [
  { id: 'moment', name: 'Moment DJ', sounds: ['countdown', 'riser', 'impact', 'airhorn', 'clap', 'snare-roll', 'cheer', 'kick-loop'] },
  { id: 'transitions', name: 'Transitions', sounds: ['riser', 'downlifter', 'impact', 'sub-drop', 'reverse-cymbal', 'vinyl-stop', 'tape-stop', 'rewind'] },
  { id: 'boucles', name: 'Boucles', sounds: ['kick-loop', 'hat-loop', 'perc-loop'] },
  { id: 'ambiance', name: 'Ambiance', sounds: ['club', 'rain', 'street'] },
  { id: 'effets', name: 'Effets', sounds: ['laser', 'zap', 'siren', 'airhorn', 'boing', 'scratch', 'rewind'] },
  { id: 'jingles', name: 'Jingles', sounds: ['jingle-night', 'jingle-club', 'stab'] },
  { id: 'percussions', name: 'Percussions', sounds: ['clap', 'snare-roll', 'tom', 'cowbell', 'crash', 'snare-build'] },
  { id: 'foule', name: 'Foule', sounds: ['applause', 'cheer', 'chant'] },
  { id: 'humour', name: 'Humour', sounds: ['trombone', 'boing', 'scratch'] },
];

const OLD_MOMENT = ['airhorn', 'clap', 'cheer', 'laser', 'scratch', 'impact', 'riser', 'trombone'];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const uid = (p = 'id') => `${p}-${Math.random().toString(36).slice(2, 9)}`;

function esc(str = '') {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function iconSVG(name) {
  const path = ICONS[name] || ICONS.music;
  return `<svg viewBox="0 0 24 24" aria-hidden="true">${path}</svg>`;
}

const PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
const STOP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor"/></svg>';

function defaultState() {
  const pages = DEFAULT_PAGES.map((p) => ({ id: p.id, name: p.name }));
  const pads = [];
  for (const page of DEFAULT_PAGES) {
    page.sounds.forEach((sid, order) => {
      const sound = BUILTIN_MAP.get(sid);
      if (!sound) return;
      pads.push({
        id: `pad-${page.id}-${order}`,
        pageId: page.id,
        soundId: sound.id,
        name: sound.name,
        color: sound.color,
        icon: sound.icon,
        volume: sound.volume,
        loop: !!sound.loop,
        sync: !!sound.sync,
        order,
      });
    });
  }
  return {
    version: 3,
    pages,
    pads,
    imported: [],
    settings: { master: 0.85, fade: true, quantize: true, quickBar: true, activePage: 'moment' },
  };
}

export class Soundboard {
  constructor({ booth, notify }) {
    this.booth = booth;
    this.notify = notify || (() => {});
    this.ctx = booth.ctx;
    this.state = this._loadState();
    this.sounds = new Map();
    for (const s of BUILTINS) {
      this.sounds.set(s.id, { ...s, source: 'builtin', url: 'assets/sounds/' + s.file + '?v=' + SOUND_V });
    }
    for (const s of this.state.imported || []) {
      this.sounds.set(s.id, { ...s, source: 'local' });
    }

    this.buffers = new Map();
    this.pending = new Map();
    this.failed = new Set();
    this.memoryBlobs = new Map();
    this.voices = new Set();
    this.previewVoice = null;
    this.previewTimer = 0;
    this.editMode = false;
    this.editingPad = null;
    this.libraryMode = 'add';
    this.libraryTarget = null;
    this.libraryFilter = 'all';
    this.librarySearch = '';
    this.importTargetPadId = null;
    this._preloading = false;
    this._preloaded = false;
    this._savedTimer = 0;
    this._syncTimer = setInterval(() => this._syncLoopRates(), 250);

    this.bus = this.ctx.createGain();
    this.bus.gain.value = this.state.settings.master;
    this.bus.connect(this.booth.master);

    this._cache();
    this._bind();
    this._initDb();
    this._renderAll();
    if (this._migrated) setTimeout(() => this.save(true), 40);
    if (this.state.settings.quickBar) {
      setTimeout(() => this.preload(), 1200);
    }
  }

  /* ----------------------------- état ----------------------------- */

  _loadState() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.pages) && Array.isArray(parsed.pads) && parsed.pages.length) {
          parsed.imported = Array.isArray(parsed.imported) ? parsed.imported : [];
          parsed.settings = { ...defaultState().settings, ...(parsed.settings || {}) };
          parsed.settings.quickBar = true;
          if (!parsed.pages.some((p) => p.id === parsed.settings.activePage)) {
            parsed.settings.activePage = parsed.pages[0].id;
          }

          // migration v1 → v2 : raccourcis visibles, page Boucles, Moment DJ actualisé
          const version = Number(parsed.version || 1);
          if (version < 2) {
            parsed.settings.quickBar = true;

            if (!parsed.pages.some((p) => p.id === 'boucles')) {
              const page = DEFAULT_PAGES.find((p) => p.id === 'boucles');
              if (page) {
                const at = parsed.pages.findIndex((p) => p.id === 'transitions');
                const pageObj = { id: page.id, name: page.name };
                if (at >= 0) parsed.pages.splice(at + 1, 0, pageObj);
                else parsed.pages.push(pageObj);
                let order = parsed.pads.filter((p) => p.pageId === 'boucles').length;
                for (const sid of page.sounds) {
                  const s = BUILTIN_MAP.get(sid);
                  if (!s) continue;
                  parsed.pads.push({
                    id: `pad-boucles-${order}`,
                    pageId: 'boucles',
                    soundId: s.id,
                    name: s.name,
                    color: s.color,
                    icon: s.icon,
                    volume: s.volume,
                    loop: !!s.loop,
                    sync: !!s.sync,
                    order,
                  });
                  order++;
                }
              }
            }

            const moment = parsed.pads
              .filter((p) => p.pageId === 'moment')
              .sort((a, b) => a.order - b.order);
            const untouched = moment.length === OLD_MOMENT.length && moment.every((p, i) => {
              const s = BUILTIN_MAP.get(p.soundId);
              return p.soundId === OLD_MOMENT[i] && s && p.name === s.name && p.color === s.color
                && Math.abs((p.volume ?? 0.8) - s.volume) < 0.001;
            });
            if (untouched) {
              const page = DEFAULT_PAGES.find((p) => p.id === 'moment');
              parsed.pads = parsed.pads.filter((p) => p.pageId !== 'moment');
              page.sounds.forEach((sid, order) => {
                const s = BUILTIN_MAP.get(sid);
                if (!s) return;
                parsed.pads.push({
                  id: `pad-moment-${order}`,
                  pageId: 'moment',
                  soundId: s.id,
                  name: s.name,
                  color: s.color,
                  icon: s.icon,
                  volume: s.volume,
                  loop: !!s.loop,
                  sync: !!s.sync,
                  order,
                });
              });
            }

            parsed.version = 2;
            this._migrated = true;
          }

          // migration v2 → v3 : noms des boucles réelles
          if (version < 3) {
            const loopNames = {
              'kick-loop': ['Kick loop 124', 'Kick 124'],
              'hat-loop': ['Hat loop 124', 'Beat 124'],
              'perc-loop': ['Perc loop 124', 'Perc 124'],
            };
            for (const pad of parsed.pads) {
              const names = loopNames[pad.soundId];
              if (names && pad.name === names[0]) pad.name = names[1];
            }
            if (typeof parsed.settings.quantize !== 'boolean') parsed.settings.quantize = true;
            parsed.version = 3;
            this._migrated = true;
          }
          return parsed;
        }
      }
    } catch {}
    return defaultState();
  }

  save(immediate = false) {
    clearTimeout(this._savedTimer);
    const write = () => {
      try {
        localStorage.setItem(LS_KEY, JSON.stringify({
          version: 3,
          pages: this.state.pages,
          pads: this.state.pads,
          imported: this.state.imported,
          settings: this.state.settings,
        }));
        this._flashSaved();
      } catch {}
    };
    if (immediate) write();
    else this._savedTimer = setTimeout(write, 160);
  }

  _flashSaved() {
    const el = this.el.status;
    if (!el) return;
    el.textContent = 'Sauvegardé';
    el.classList.add('on');
    clearTimeout(this._statusTimer);
    this._statusTimer = setTimeout(() => {
      el.classList.remove('on');
      this.updateStatus();
    }, 1000);
  }

  /* ----------------------------- DOM ------------------------------ */

  _cache() {
    this.el = {
      view: $('#view-sb'),
      pages: $('#sbPages'),
      grid: $('#sbGrid'),
      edit: $('#sbEdit'),
      addPad: $('#sbAddPad'),
      libraryBtn: $('#sbLibraryBtn'),
      pagesBtn: $('#sbPagesBtn'),
      stopAll: $('#sbStopAll'),
      master: $('#sbMaster'),
      masterVal: $('#sbMasterVal'),
      fade: $('#sbFade'),
      quantize: $('#sbQuantize'),
      quickToggle: $('#sbQuickToggle'),
      status: $('#sbStatus'),
      hint: $('#sbHint'),

      quickBar: $('#sbQuickBar'),
      quickPads: $('#sbQuickPads'),
      quickPages: $('#sbQuickPages'),
      quickNew: $('#sbQuickNew'),
      quickManage: $('#sbQuickManage'),
      quickNewForm: $('#sbQuickNewForm'),
      quickNewName: $('#sbQuickNewName'),
      quickPill: $('#sbQuickPill'),
      quickPage: $('#sbQuickPage'),
      quickVol: $('#sbQuickVol'),
      quickStop: $('#sbQuickStop'),
      quickClose: $('#sbQuickClose'),
      quickLibrary: $('#sbQuickLibrary'),

      padModal: $('#sbPadModal'),
      padTitle: $('#sbPadTitle'),
      padName: $('#sbPadName'),
      padSoundName: $('#sbPadSoundName'),
      padSoundBtn: $('#sbPadSoundBtn'),
      padImportBtn: $('#sbPadImportBtn'),
      padPage: $('#sbPadPage'),
      padVol: $('#sbPadVol'),
      padVolVal: $('#sbPadVolVal'),
      padLoop: $('#sbPadLoop'),
      padSync: $('#sbPadSync'),
      syncField: $('#sbSyncField'),
      padLeft: $('#sbPadLeft'),
      padRight: $('#sbPadRight'),
      padColors: $('#sbPadColors'),
      padColor: $('#sbPadColor'),
      padIcons: $('#sbPadIcons'),
      padPreview: $('#sbPadPreview'),
      padDelete: $('#sbPadDelete'),
      editPreview: $('#sbEditPreview'),

      libModal: $('#sbLibModal'),
      libTitle: $('#sbLibTitle'),
      libSub: $('#sbLibSub'),
      libSearch: $('#sbLibSearch'),
      libFilters: $('#sbLibFilters'),
      libList: $('#sbLibList'),
      importBtn: $('#sbImportBtn'),
      fileInput: $('#sbFileInput'),

      pagesModal: $('#sbPagesModal'),
      pagesList: $('#sbPagesList'),
      newPageName: $('#sbNewPageName'),
      newPageBtn: $('#sbNewPageBtn'),
    };
  }

  _bind() {
    const e = this.el;

    e.edit?.addEventListener('click', () => {
      this.editMode = !this.editMode;
      e.edit.setAttribute('aria-pressed', String(this.editMode));
      e.edit.classList.toggle('primary', this.editMode);
      this._renderGrid();
      this._syncControls();
    });

    e.addPad?.addEventListener('click', () => this.openLibrary('add'));
    e.libraryBtn?.addEventListener('click', () => this.openLibrary('add'));
    e.pagesBtn?.addEventListener('click', () => this.openPages());
    e.stopAll?.addEventListener('click', () => this.stopAll());

    e.master?.addEventListener('input', () => this.setMaster(Number(e.master.value) / 100));
    e.quickVol?.addEventListener('input', () => this.setMaster(Number(e.quickVol.value) / 100));

    e.fade?.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.state.settings.fade = btn.dataset.fade === '1';
        this._syncControls();
        this.save();
      });
    });

    e.quantize?.addEventListener('click', () => {
      this.state.settings.quantize = !(this.state.settings.quantize !== false);
      this._syncControls();
      this.save();
      this.notify(
        this.state.settings.quantize ? 'Boucles lancées sur le prochain temps' : 'Lancement immédiat',
        'ok'
      );
    });

    e.quickToggle?.addEventListener('click', () => {
      this.state.settings.quickBar = !this.state.settings.quickBar;
      this.save();
      this._updateQuickVisibility();
      if (this.state.settings.quickBar) this.preload();
    });
    e.quickPill?.addEventListener('click', () => {
      this.state.settings.quickBar = true;
      this.save();
      this._updateQuickVisibility();
      this.preload();
    });
    e.quickClose?.addEventListener('click', () => {
      this.state.settings.quickBar = false;
      this.save();
      this._updateQuickVisibility();
    });
    e.quickStop?.addEventListener('click', () => this.stopAll());
    e.quickLibrary?.addEventListener('click', () => this.openLibrary('add'));

    e.quickPages?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-list]');
      if (btn) this.setPage(btn.dataset.list);
    });
    e.quickPages?.addEventListener('dblclick', (ev) => {
      const btn = ev.target.closest('[data-list]');
      if (btn) this.renamePage(btn.dataset.list);
    });
    e.quickNew?.addEventListener('click', () => this.createList());
    e.quickNewForm?.addEventListener('submit', (ev) => {
      ev.preventDefault();
      this.submitNewList();
    });
    e.quickNewName?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        this.closeNewList();
      }
    });
    e.quickManage?.addEventListener('click', () => this.openPages());

    e.pages?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-page]');
      if (!btn) return;
      this.setPage(btn.dataset.page);
    });

    e.grid?.addEventListener('click', (ev) => this._onGridClick(ev));
    e.quickPads?.addEventListener('click', (ev) => {
      const padEl = ev.target.closest('[data-sb-pad]');
      if (!padEl) return;
      const pad = this.padById(padEl.dataset.sbPad);
      if (pad) this._pressPad(pad);
    });

    e.padModal?.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', () => this.closeEditor()));
    e.padName?.addEventListener('input', () => {
      if (!this.editingPad) return;
      this.editingPad.name = e.padName.value.slice(0, 40);
      if (e.padTitle) e.padTitle.textContent = this.editingPad.name || 'Pad';
      this._renderGrid();
      this._renderEditorPreview();
      this.save();
    });
    e.padVol?.addEventListener('input', () => {
      if (!this.editingPad) return;
      this.editingPad.volume = Number(e.padVol.value) / 100;
      if (e.padVolVal) e.padVolVal.textContent = e.padVol.value + '%';
      const now = this.ctx.currentTime;
      for (const voice of this.voices) {
        if (voice.padId === this.editingPad.id) voice.gain.gain.setTargetAtTime(this.editingPad.volume, now, 0.03);
      }
      this._renderGrid();
      this._renderEditorPreview();
      this.save();
    });
    e.padLoop?.addEventListener('click', () => {
      if (!this.editingPad) return;
      if (this.isPadActive(this.editingPad.id)) this.stopPad(this.editingPad.id);
      this.editingPad.loop = !this.editingPad.loop;
      this._renderGrid();
      this._renderEditorPreview();
      this._syncEditor();
      this.save();
    });
    e.padSync?.addEventListener('click', () => {
      if (!this.editingPad) return;
      this.editingPad.sync = !this.editingPad.sync;
      this.el.padSync.setAttribute('aria-pressed', String(!!this.editingPad.sync));
      this._renderGrid();
      this._renderQuick();
      this._renderEditorPreview();
      this.save();
    });
    e.padColors?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-color]');
      if (!btn || !this.editingPad) return;
      this.editingPad.color = btn.dataset.color;
      this._renderEditorColors();
      this._renderGrid();
      this._renderEditorPreview();
      this.save();
    });
    e.padColor?.addEventListener('input', () => {
      if (!this.editingPad) return;
      this.editingPad.color = e.padColor.value;
      this._renderEditorColors();
      this._renderGrid();
      this._renderEditorPreview();
      this.save();
    });
    e.padIcons?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-icon]');
      if (!btn || !this.editingPad) return;
      this.editingPad.icon = btn.dataset.icon;
      this._renderEditorIcons();
      this._renderGrid();
      this._renderEditorPreview();
      this.save();
    });
    e.padPage?.addEventListener('change', () => {
      if (!this.editingPad) return;
      this.movePadToPage(this.editingPad, e.padPage.value);
      this._renderEditor();
      this._renderAll();
    });
    e.padLeft?.addEventListener('click', () => this.movePad(this.editingPad, -1));
    e.padRight?.addEventListener('click', () => this.movePad(this.editingPad, 1));
    e.padPreview?.addEventListener('click', () => {
      if (this.editingPad) this.triggerPad(this.editingPad, { preview: true });
    });
    e.padSoundBtn?.addEventListener('click', () => {
      if (this.editingPad) this.openLibrary('replace', this.editingPad.id);
    });
    e.padImportBtn?.addEventListener('click', () => {
      if (!this.editingPad) return;
      this.importTargetPadId = this.editingPad.id;
      e.fileInput?.click();
    });
    e.padDelete?.addEventListener('click', () => {
      if (this.editingPad) this.deletePad(this.editingPad);
    });

    e.importBtn?.addEventListener('click', () => {
      this.importTargetPadId = this.libraryMode === 'replace' ? this.libraryTarget?.id || null : null;
      e.fileInput?.click();
    });
    e.fileInput?.addEventListener('change', () => this._handleFiles());

    e.libFilters?.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-filter]');
      if (!btn) return;
      this.libraryFilter = btn.dataset.filter;
      this._renderLibrary();
    });
    e.libSearch?.addEventListener('input', () => {
      this.librarySearch = e.libSearch.value || '';
      this._renderLibrary();
    });
    e.libList?.addEventListener('click', (ev) => this._onLibraryClick(ev));

    e.newPageBtn?.addEventListener('click', () => this.addPage(e.newPageName?.value || ''));
    e.newPageName?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') this.addPage(e.newPageName.value);
    });
    e.pagesList?.addEventListener('click', (ev) => this._onPagesEditorClick(ev));
    e.pagesList?.addEventListener('input', (ev) => {
      const input = ev.target.closest('[data-page-name]');
      if (!input) return;
      const page = this.state.pages.find((p) => p.id === input.dataset.pageName);
      if (!page) return;
      page.name = input.value.slice(0, 30);
      this._renderPages();
      this._renderQuick();
      this.save();
    });

    const libObserver = new MutationObserver(() => {
      if (e.libModal?.classList.contains('hidden')) this._stopLibraryPreview();
    });
    if (e.libModal) libObserver.observe(e.libModal, { attributes: true, attributeFilter: ['class'] });

    window.addEventListener('keydown', (ev) => {
      if ($('#view-booth')?.classList.contains('hidden')) return;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target?.tagName)) return;
      if (/^[1-8]$/.test(ev.key)) {
        const pad = this._padsOfPage(this._activePageId())[Number(ev.key) - 1];
        if (pad) {
          ev.preventDefault();
          this._pressPad(pad);
        }
      }
    });
  }

  /* --------------------------- rendu ------------------------------ */

  _renderAll() {
    this._renderPages();
    this._renderGrid();
    this._renderQuick();
    this._syncControls();
    this.updateStatus();
  }

  _renderPages() {
    if (!this.el.pages) return;
    this.el.pages.innerHTML = this.state.pages.map((p) => {
      const count = this.state.pads.filter((pad) => pad.pageId === p.id).length;
      return `<button class="sb-page${p.id === this.state.settings.activePage ? ' active' : ''}" data-page="${p.id}">
        <span>${esc(p.name)}</span><i>${count}</i></button>`;
    }).join('');
    this._renderQuickPages();
  }

  _renderQuickPages() {
    if (!this.el.quickPages) return;
    const active = this._activePageId();
    this.el.quickPages.innerHTML = this.state.pages.map((p) =>
      `<button class="sb-list-tab${p.id === active ? ' active' : ''}" data-list="${p.id}" type="button" title="Double-clic pour renommer">${esc(p.name)}</button>`
    ).join('');
    const activeEl = this.el.quickPages.querySelector('.active');
    if (activeEl && this.el.quickPages.scrollWidth > this.el.quickPages.clientWidth) {
      this.el.quickPages.scrollLeft = Math.max(0, activeEl.offsetLeft - 8);
    }
  }

  _renderGrid() {
    if (!this.el.grid) return;
    const pageId = this._activePageId();
    const pads = this._padsOfPage(pageId);
    let html = pads.map((pad) => this._padHTML(pad, false)).join('');
    if (this.editMode || !pads.length) {
      html += `<button class="sb-add" data-sb-add="1" type="button">
        <span>+</span><b>Ajouter un son</b><small>Bibliothèque ou import</small></button>`;
    }
    if (!pads.length && !this.editMode) {
      html += `<div class="sb-empty-note">Cette page est vide. Touche « Ajouter un son » ou le bouton + Pad.</div>`;
    }
    this.el.grid.innerHTML = html;
    this._refreshAllActive();
  }

  _padHTML(pad, quick, key = 0) {
    const sound = this.sounds.get(pad.soundId);
    const active = this.isPadActive(pad.id);
    const missing = !sound || this.failed.has(pad.soundId);
    const loading = !!sound && !missing && !this.buffers.has(pad.soundId);
    const cat = sound ? this._categoryLabel(sound) : 'Indisponible';
    if (quick) {
      return `<div class="sb-qpad${active ? ' active' : ''}${missing ? ' missing' : ''}" data-sb-pad="${pad.id}" style="--c:${pad.color}">
        <span class="sb-qpad-ico">${iconSVG(pad.icon)}</span>
        <span class="sb-qpad-txt"><b>${esc(pad.name)}</b><small>${cat}</small></span>
        <span class="sb-qpad-eq"><i></i><i></i><i></i></span>
        ${key ? `<span class="sb-qkey">${key}</span>` : ''}
      </div>`;
    }
    return `<div class="sb-pad${active ? ' active' : ''}${this.editMode ? ' edit' : ''}${missing ? ' missing' : ''}${loading ? ' loading' : ''}" data-sb-pad="${pad.id}" style="--c:${pad.color}" role="button" tabindex="0" aria-label="${esc(pad.name)}">
      <span class="sb-pad-strip"></span>
      <span class="sb-pad-top">
        <span class="sb-pad-ico">${iconSVG(pad.icon)}</span>
        <span class="sb-pad-flags">${pad.loop ? '<i class="sb-loop">∞</i>' : ''}${pad.loop && pad.sync && sound?.bpm ? '<i class="sb-sync">SYNC</i>' : ''}${loading ? '<i class="sb-ld"></i>' : ''}</span>
        <button class="sb-pad-act" data-act="act" type="button" aria-label="${active ? 'Arrêter' : 'Préécouter'}">${active ? STOP_ICON : PLAY_ICON}</button>
      </span>
      <span class="sb-pad-name">${esc(pad.name)}</span>
      <span class="sb-pad-meta">${cat}</span>
      <span class="sb-pad-eq"><i></i><i></i><i></i></span>
      ${this.editMode ? `<span class="sb-pad-moves"><button data-move="-1" type="button" aria-label="Reculer">‹</button><button data-move="1" type="button" aria-label="Avancer">›</button></span>` : ''}
    </div>`;
  }

  _renderQuick() {
    if (!this.el.quickPads) return;
    const pageId = this._activePageId();
    const page = this.state.pages.find((p) => p.id === pageId);
    if (this.el.quickPage) this.el.quickPage.textContent = page ? page.name : '—';
    const pads = this._padsOfPage(pageId).slice(0, 8);
    this.el.quickPads.innerHTML = pads.length
      ? pads.map((p, i) => this._padHTML(p, true, i + 1)).join('')
      : '<span class="sb-quick-empty">Aucun pad sur cette page</span>';
    this._refreshAllActive();
  }

  _syncControls() {
    const st = this.state.settings;
    if (this.el.master) this.el.master.value = Math.round(st.master * 100);
    if (this.el.masterVal) this.el.masterVal.textContent = Math.round(st.master * 100) + '%';
    if (this.el.quickVol) this.el.quickVol.value = Math.round(st.master * 100);
    this.el.fade?.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.fade === '1') === st.fade)));
    if (this.el.quantize) {
      const on = st.quantize !== false;
      this.el.quantize.setAttribute('aria-pressed', String(on));
      this.el.quantize.classList.toggle('primary', on);
      this.el.quantize.classList.toggle('ghost', !on);
    }
    if (this.el.quickToggle) this.el.quickToggle.setAttribute('aria-pressed', String(st.quickBar));
    if (this.el.edit) {
      this.el.edit.setAttribute('aria-pressed', String(this.editMode));
      this.el.edit.classList.toggle('primary', this.editMode);
    }
    if (this.el.hint) {
      this.el.hint.textContent = this.editMode
        ? 'Mode édition : touche un pad pour le régler · ‹ › pour le déplacer.'
        : 'Touche un pad pour jouer · ▶ préécoute · STOP ALL pour tout couper.';
    }
    this._updateQuickVisibility();
  }

  _updateQuickVisibility() {
    const on = !!this.state.settings.quickBar;
    this.el.quickBar?.classList.toggle('hidden', !on);
    if (this.el.quickToggle) this.el.quickToggle.setAttribute('aria-pressed', String(on));
    if (on) this._renderQuick();
  }

  _activePageId() {
    const st = this.state.settings;
    if (!this.state.pages.some((p) => p.id === st.activePage)) {
      st.activePage = this.state.pages[0]?.id;
    }
    return st.activePage;
  }

  _padsOfPage(pageId) {
    return this.state.pads
      .filter((p) => p.pageId === pageId)
      .sort((a, b) => a.order - b.order);
  }

  padById(id) {
    return this.state.pads.find((p) => p.id === id);
  }

  _categoryLabel(sound) {
    if (!sound) return 'Indisponible';
    const cat = CATEGORIES.find((c) => c.id === sound.category);
    return cat ? cat.label : 'Son';
  }

  setPage(id) {
    if (!this.state.pages.some((p) => p.id === id)) return;
    this.closeNewList();
    this.state.settings.activePage = id;
    this.save();
    this._renderPages();
    this._renderGrid();
    this._renderQuick();
  }

  /* ---------------------------- interactions ---------------------- */

  _onGridClick(ev) {
    const add = ev.target.closest('[data-sb-add]');
    if (add) {
      this.openLibrary('add');
      return;
    }
    const padEl = ev.target.closest('[data-sb-pad]');
    if (!padEl) return;
    const pad = this.padById(padEl.dataset.sbPad);
    if (!pad) return;

    const act = ev.target.closest('[data-act]');
    if (act) {
      ev.stopPropagation();
      if (this.isPadActive(pad.id)) this.stopPad(pad.id);
      else this.triggerPad(pad, { preview: true });
      return;
    }
    const move = ev.target.closest('[data-move]');
    if (move) {
      ev.stopPropagation();
      this.movePad(pad, Number(move.dataset.move));
      return;
    }
    if (this.editMode) this.openEditor(pad.id);
    else this._pressPad(pad);
  }

  _pressPad(pad) {
    if (pad.loop && this.isPadActive(pad.id)) {
      this.stopPad(pad.id);
      return;
    }
    this.triggerPad(pad);
  }

  /* ----------------------------- audio ---------------------------- */

  _referenceDeck() {
    const order = [this.booth.masterDeck, 'A', 'B'].filter(Boolean);
    for (const id of order) {
      const deck = this.booth.decks[id];
      if (deck && deck.buffer && deck.bpm) return deck;
    }
    return null;
  }

  _referenceBpm(fallback = 124) {
    const deck = this._referenceDeck();
    return deck ? (deck.effectiveBpm || deck.bpm || fallback) : fallback;
  }

  _syncLoopRates() {
    if (!this.voices.size) return;
    const deck = this._referenceDeck();
    if (!deck) return;
    const ref = deck.effectiveBpm || deck.bpm;
    if (!ref) return;
    const now = this.ctx.currentTime;
    for (const voice of this.voices) {
      if (!voice.sync || !voice.soundBpm) continue;
      const rate = clamp(ref / voice.soundBpm, 0.5, 2);
      if (Math.abs(voice.src.playbackRate.value - rate) > 0.001) {
        voice.src.playbackRate.setTargetAtTime(rate, now, 0.04);
      }
    }
  }

  async triggerPad(pad, { preview = false } = {}) {
    if (!pad) return;
    const sound = this.sounds.get(pad.soundId);
    if (!sound) {
      this.notify('Son indisponible pour ce pad', 'err');
      return;
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {}
    }
    let buffer;
    try {
      buffer = await this.ensureBuffer(sound);
    } catch {
      this.notify('Impossible de charger ce son', 'err');
      return;
    }
    if (!buffer) return;

    if (!preview && pad.loop && this.isPadActive(pad.id)) {
      this.stopPad(pad.id);
      return;
    }

    const quantize = !preview && this.state.settings.quantize !== false && pad.loop && pad.sync;
    let when = this.ctx.currentTime;
    if (quantize) {
      const deck = this._referenceDeck();
      if (deck && deck.playing) {
        const bpm = deck.effectiveBpm || deck.bpm;
        if (bpm > 0) {
          const beat = 60 / bpm;
          const phase = ((deck.position % beat) + beat) % beat;
          let delay = beat - phase;
          if (delay < 0.05) delay = 0;
          when += delay;
        }
      }
    }

    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = preview ? false : !!pad.loop;
    if (pad.sync && sound.bpm) {
      src.playbackRate.value = clamp(this._referenceBpm(sound.bpm) / sound.bpm, 0.5, 2);
    }
    const gain = this.ctx.createGain();
    gain.gain.value = clamp((pad.volume ?? 0.7) * (preview ? 0.9 : 1), 0, 1.2);
    src.connect(gain);
    gain.connect(this.bus);

    const voice = {
      src,
      gain,
      padId: pad.id,
      soundId: pad.soundId,
      startedAt: when,
      duration: buffer.duration,
      soundBpm: sound.bpm || 0,
      sync: !preview && !!pad.sync && !!sound.bpm,
      preview,
      stopping: false,
    };
    src.onended = () => {
      this.voices.delete(voice);
      this.refreshPad(pad.id);
      this.updateStatus();
    };
    this.voices.add(voice);
    src.start(when);
    this.refreshPad(pad.id);
    this.updateStatus();

    if (preview) {
      setTimeout(() => {
        if (this.voices.has(voice)) this.stopVoice(voice);
      }, Math.min(8000, (buffer.duration + 0.2) * 1000));
    }
  }

  stopVoice(voice) {
    if (!voice || voice.stopping) return;
    voice.stopping = true;
    const now = this.ctx.currentTime;
    try {
      if (this.state.settings.fade) {
        voice.gain.gain.cancelScheduledValues(now);
        voice.gain.gain.setValueAtTime(voice.gain.gain.value, now);
        voice.gain.gain.linearRampToValueAtTime(0.0001, now + 0.26);
        voice.src.stop(now + 0.28);
      } else {
        voice.src.stop(now + 0.01);
      }
    } catch {}
  }

  stopPad(padId) {
    for (const voice of [...this.voices]) {
      if (voice.padId === padId) this.stopVoice(voice);
    }
  }

  stopAll() {
    for (const voice of [...this.voices]) this.stopVoice(voice);
    if (this.el.stopAll) {
      this.el.stopAll.classList.add('hit');
      setTimeout(() => this.el.stopAll.classList.remove('hit'), 200);
    }
    this.updateStatus();
  }

  isPadActive(padId) {
    for (const v of this.voices) if (v.padId === padId) return true;
    return false;
  }

  refreshPad(padId) {
    const active = this.isPadActive(padId);
    $$(`[data-sb-pad="${padId}"]`).forEach((el) => {
      el.classList.toggle('active', active);
      const btn = el.querySelector('[data-act]');
      if (btn) btn.innerHTML = active ? STOP_ICON : PLAY_ICON;
    });
    this.updateStatus();
  }

  _refreshAllActive() {
    const ids = new Set([...this.voices].map((v) => v.padId).filter(Boolean));
    $$('[data-sb-pad]').forEach((el) => {
      const id = el.dataset.sbPad;
      const active = ids.has(id);
      el.classList.toggle('active', active);
      const btn = el.querySelector('[data-act]');
      if (btn) btn.innerHTML = active ? STOP_ICON : PLAY_ICON;
    });
  }

  updateStatus() {
    if (!this.el.status) return;
    if (this.el.status.classList.contains('on')) return;
    const n = [...this.voices].filter((v) => !v.preview).length;
    this.el.status.textContent = n ? `${n} son${n > 1 ? 's' : ''} en lecture` : 'Sauvegarde automatique';
  }

  setMaster(value) {
    const v = clamp(value, 0, 1);
    this.state.settings.master = v;
    this.bus.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02);
    if (this.el.master) this.el.master.value = Math.round(v * 100);
    if (this.el.masterVal) this.el.masterVal.textContent = Math.round(v * 100) + '%';
    if (this.el.quickVol) this.el.quickVol.value = Math.round(v * 100);
    this.save();
  }

  async ensureBuffer(sound) {
    if (!sound) throw new Error('sound');
    if (this.buffers.has(sound.id)) return this.buffers.get(sound.id);
    if (this.failed.has(sound.id)) throw new Error('failed');
    if (this.pending.has(sound.id)) return this.pending.get(sound.id);

    const promise = (async () => {
      let blob;
      if (sound.source === 'builtin') {
        const res = await fetch(sound.url);
        if (!res.ok) throw new Error('http');
        blob = await res.blob();
      } else {
        blob = this.memoryBlobs.get(sound.id);
        if (!blob) blob = await this.idbGet(sound.id);
        if (!blob) throw new Error('missing');
      }
      const arr = await blob.arrayBuffer();
      const buffer = await this.ctx.decodeAudioData(arr);
      this.buffers.set(sound.id, buffer);
      this.failed.delete(sound.id);
      return buffer;
    })();

    this.pending.set(sound.id, promise);
    try {
      return await promise;
    } catch (err) {
      this.failed.add(sound.id);
      this._refreshPadsForSound(sound.id);
      throw err;
    } finally {
      this.pending.delete(sound.id);
    }
  }

  _refreshPadsForSound(soundId) {
    $$('[data-sb-pad]').forEach((el) => {
      const pad = this.padById(el.dataset.sbPad);
      if (!pad || pad.soundId !== soundId) return;
      const sound = this.sounds.get(soundId);
      el.classList.toggle('loading', !!sound && !this.failed.has(soundId) && !this.buffers.has(soundId));
      el.classList.toggle('missing', !sound || this.failed.has(soundId));
    });
  }

  async preload() {
    if (this._preloading || this._preloaded) return;
    this._preloading = true;
    const list = [...this.sounds.values()];
    let index = 0;
    const worker = async () => {
      while (index < list.length) {
        const sound = list[index++];
        try {
          await this.ensureBuffer(sound);
        } catch {}
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    this._preloading = false;
    this._preloaded = true;
    this._renderGrid();
    this._renderQuick();
  }

  /* ---------------------------- import ---------------------------- */

  async importFile(file, targetPadId = null) {
    if (!file) return null;
    const ok = (file.type && file.type.startsWith('audio/')) || /\.(mp3|wav|m4a|aac|ogg|oga|flac|opus)$/i.test(file.name || '');
    if (!ok) {
      this.notify('Fichier audio non reconnu', 'err');
      return null;
    }
    if (file.size > 25 * 1024 * 1024) {
      this.notify('Fichier trop lourd (25 Mo max)', 'err');
      return null;
    }

    const id = uid('u');
    let buffer;
    try {
      const arr = await file.arrayBuffer();
      buffer = await this.ctx.decodeAudioData(arr);
    } catch {
      this.notify('Format audio non pris en charge par ce navigateur', 'err');
      return null;
    }

    const name = (file.name || 'Son importé').replace(/\.[^.]+$/, '').slice(0, 40);
    const meta = {
      id,
      name,
      category: 'imported',
      icon: 'music',
      color: '#5b8def',
      volume: 0.8,
      loop: false,
      duration: buffer.duration,
      source: 'local',
      blobId: id,
      mime: file.type || 'audio/wav',
      size: file.size,
    };

    try {
      await this.idbPut(id, file);
    } catch {
      this.memoryBlobs.set(id, file);
      this.notify('Stockage local indisponible : ce son ne survivra pas à la fermeture', 'err');
    }

    this.sounds.set(id, meta);
    this.buffers.set(id, buffer);
    this.state.imported.push(meta);

    let pad = null;
    if (targetPadId) {
      pad = this.padById(targetPadId);
      if (pad) {
        this.stopPad(pad.id);
        pad.soundId = id;
        pad.name = meta.name;
        pad.icon = meta.icon;
        pad.color = meta.color;
        pad.volume = meta.volume;
        pad.loop = false;
        pad.sync = false;
      }
    } else {
      pad = this.addPad(id, null, true);
    }

    this.save(true);
    this._renderAll();
    if (this.editingPad) this._renderEditor();
    this.notify(`Son importé · ${name}`, 'ok');
    return pad;
  }

  async _handleFiles() {
    const input = this.el.fileInput;
    if (!input || !input.files?.length) return;
    const files = [...input.files];
    input.value = '';
    const target = this.importTargetPadId;
    this.importTargetPadId = null;
    if (this.el.libModal) this.el.libModal.classList.add('hidden');
    let lastPad = null;
    for (let i = 0; i < files.length; i++) {
      const pad = await this.importFile(files[i], i === 0 ? target : null);
      if (pad) lastPad = pad;
    }
    if (target) this._renderEditor();
    else if (lastPad) this.openEditor(lastPad.id);
  }

  _deleteImportedSound(id) {
    const used = this.state.pads.filter((p) => p.soundId === id);
    if (used.length) {
      this.notify(`Ce son est utilisé par ${used.length} pad(s)`, 'err');
      return;
    }
    const meta = this.state.imported.find((s) => s.id === id);
    if (!meta) return;
    if (!confirm(`Supprimer définitivement « ${meta.name} » ?`)) return;
    this.state.imported = this.state.imported.filter((s) => s.id !== id);
    this.sounds.delete(id);
    this.buffers.delete(id);
    this.failed.delete(id);
    this.idbDelete(id).catch(() => {});
    this.save(true);
    this._renderLibrary();
    this.notify('Son supprimé', 'ok');
  }

  /* ---------------------------- éditeur --------------------------- */

  openEditor(padId) {
    const pad = this.padById(padId);
    if (!pad) return;
    this.editingPad = pad;
    if (this.el.padTitle) this.el.padTitle.textContent = pad.name || 'Pad';
    this.el.padModal?.classList.remove('hidden');
    this._renderEditor();
  }

  closeEditor() {
    this.el.padModal?.classList.add('hidden');
    this.editingPad = null;
  }

  _renderEditor() {
    const pad = this.editingPad;
    if (!pad || !this.el.padName) return;
    const sound = this.sounds.get(pad.soundId);
    this.el.padTitle.textContent = pad.name || 'Pad';
    this.el.padName.value = pad.name;
    if (this.el.padSoundName) this.el.padSoundName.textContent = sound ? sound.name : 'Indisponible';
    if (this.el.padVol) this.el.padVol.value = Math.round((pad.volume ?? 0.8) * 100);
    if (this.el.padVolVal) this.el.padVolVal.textContent = Math.round((pad.volume ?? 0.8) * 100) + '%';
    this.el.padPage.innerHTML = this.state.pages
      .map((p) => `<option value="${p.id}"${p.id === pad.pageId ? ' selected' : ''}>${esc(p.name)}</option>`)
      .join('');
    const hasBpm = !!sound?.bpm;
    this.el.syncField?.classList.toggle('hidden', !hasBpm);
    if (this.el.padSync) {
      this.el.padSync.disabled = !hasBpm;
      this.el.padSync.setAttribute('aria-pressed', String(!!pad.sync));
    }
    this._renderEditorColors();
    this._renderEditorIcons();
    this._syncEditor();
    this._renderEditorPreview();
  }

  _syncEditor() {
    if (!this.editingPad || !this.el.padLoop) return;
    this.el.padLoop.setAttribute('aria-pressed', String(!!this.editingPad.loop));
    const pads = this._padsOfPage(this.editingPad.pageId);
    const idx = pads.findIndex((p) => p.id === this.editingPad.id);
    this.el.padLeft.disabled = idx <= 0;
    this.el.padRight.disabled = idx < 0 || idx >= pads.length - 1;
  }

  _renderEditorColors() {
    const pad = this.editingPad;
    if (!pad || !this.el.padColors) return;
    this.el.padColors.innerHTML = COLORS.map((c) =>
      `<button type="button" class="sb-color${c.toLowerCase() === pad.color.toLowerCase() ? ' on' : ''}" data-color="${c}" style="--c:${c}" aria-label="${c}"></button>`
    ).join('');
    if (this.el.padColor) this.el.padColor.value = pad.color;
  }

  _renderEditorIcons() {
    const pad = this.editingPad;
    if (!pad || !this.el.padIcons) return;
    this.el.padIcons.innerHTML = Object.keys(ICONS).map((name) =>
      `<button type="button" class="sb-ico${name === pad.icon ? ' on' : ''}" data-icon="${name}" aria-label="${name}">${iconSVG(name)}</button>`
    ).join('');
  }

  _renderEditorPreview() {
    const pad = this.editingPad;
    if (!pad || !this.el.editPreview) return;
    this.el.editPreview.innerHTML = this._padHTML(pad, false).replace('class="sb-pad', 'class="sb-pad preview');
    this.el.editPreview.onclick = () => this.triggerPad(pad, { preview: true });
  }

  movePad(pad, dir) {
    if (!pad) return;
    const list = this._padsOfPage(pad.pageId);
    const idx = list.findIndex((p) => p.id === pad.id);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= list.length) return;
    [list[idx].order, list[target].order] = [list[target].order, list[idx].order];
    this.save();
    this._renderGrid();
    this._renderQuick();
    this._syncEditor();
  }

  movePadToPage(pad, pageId) {
    if (!pad || !this.state.pages.some((p) => p.id === pageId)) return;
    pad.pageId = pageId;
    const list = this._padsOfPage(pageId);
    pad.order = list.length ? Math.max(...list.map((p) => p.order)) + 1 : 0;
    this.save();
    this._renderPages();
    this._renderGrid();
    this._renderQuick();
    if (this.el.padPage) this.el.padPage.value = pageId;
  }

  deletePad(pad) {
    if (!pad) return;
    if (!confirm(`Supprimer le pad « ${pad.name} » ?`)) return;
    this.state.pads = this.state.pads.filter((p) => p.id !== pad.id);
    this.stopPad(pad.id);
    this.save(true);
    this.closeEditor();
    this._renderAll();
    this.notify('Pad supprimé', 'ok');
  }

  addPad(soundId, pageId = null, silent = false) {
    const sound = this.sounds.get(soundId);
    if (!sound) return null;
    const pid = pageId || this._activePageId();
    const list = this._padsOfPage(pid);
    const pad = {
      id: uid('pad'),
      pageId: pid,
      soundId,
      name: sound.name,
      color: sound.color,
      icon: sound.icon,
      volume: sound.volume ?? 0.8,
      loop: !!sound.loop,
      sync: !!sound.sync,
      order: list.length ? Math.max(...list.map((p) => p.order)) + 1 : 0,
    };
    this.state.pads.push(pad);
    this.save();
    this._renderAll();
    if (!silent) this.notify(`Pad ajouté · ${pad.name}`, 'ok');
    return pad;
  }

  addPadFromSound(sound) {
    if (!sound) return;
    this.addPad(sound.id);
    this.closeLibrary();
  }

  replacePadSound(pad, sound) {
    if (!pad || !sound) return;
    this.stopPad(pad.id);
    pad.soundId = sound.id;
    pad.name = sound.name;
    pad.icon = sound.icon;
    pad.color = sound.color;
    pad.volume = sound.volume ?? 0.8;
    pad.loop = !!sound.loop;
    pad.sync = !!sound.sync;
    this.save();
    this._renderAll();
    if (this.editingPad?.id === pad.id) this._renderEditor();
    this.closeLibrary();
    this.notify('Son remplacé', 'ok');
  }

  /* -------------------------- bibliothèque ------------------------ */

  openLibrary(mode = 'add', padId = null) {
    this.libraryMode = mode;
    this.libraryTarget = padId ? this.padById(padId) : null;
    this.libraryFilter = 'all';
    this.librarySearch = '';
    if (this.el.libSearch) this.el.libSearch.value = '';
    if (this.el.libTitle) {
      this.el.libTitle.textContent = mode === 'replace' ? 'Changer le son' : 'Librairie libre de droit';
    }
    this.el.libModal?.classList.remove('hidden');
    this._renderFilters();
    this._renderLibrary();
    this.preload();
  }

  closeLibrary() {
    this.el.libModal?.classList.add('hidden');
    this.libraryMode = 'add';
    this.libraryTarget = null;
  }

  _renderFilters() {
    if (!this.el.libFilters) return;
    const cats = [{ id: 'all', label: 'Tout' }, ...CATEGORIES];
    this.el.libFilters.innerHTML = cats.map((c) =>
      `<button class="${this.libraryFilter === c.id ? 'on' : ''}" data-filter="${c.id}" type="button">${c.label}</button>`
    ).join('');
  }

  _renderLibrary() {
    if (!this.el.libList) return;
    this._renderFilters();
    const f = this.libraryFilter;
    const norm = (v) => String(v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const q = norm(this.librarySearch || '').trim();
    const list = [...this.sounds.values()]
      .filter((s) => f === 'all' || s.category === f)
      .filter((s) => !q || norm(s.name).includes(q) || norm(this._categoryLabel(s)).includes(q))
      .sort((a, b) => {
        if (a.source !== b.source) return a.source === 'local' ? -1 : 1;
        return String(a.name).localeCompare(String(b.name), 'fr');
      });

    this.el.libList.innerHTML = list.map((s) => {
      const dur = s.duration ? `${Math.round(s.duration * 10) / 10}s` : '';
      return `<div class="sb-lib-row" data-sound="${s.id}">
        <span class="sb-lib-ico" style="--c:${s.color}">${iconSVG(s.icon)}</span>
        <span class="sb-lib-txt"><b>${esc(s.name)}</b><small>${this._categoryLabel(s)}${dur ? ' · ' + dur : ''}${s.source === 'local' ? ' · importé' : ''}</small></span>
        <button class="btn tiny" data-preview="${s.id}" type="button">▶</button>
        <button class="btn tiny${this.libraryMode === 'replace' ? ' primary' : ''}" data-use="${s.id}" type="button">${this.libraryMode === 'replace' ? 'Utiliser' : 'Ajouter'}</button>
        ${s.source === 'local' ? `<button class="btn tiny danger" data-del="${s.id}" type="button" title="Supprimer le son">×</button>` : ''}
      </div>`;
    }).join('') || '<div class="sb-lib-empty">Aucun son dans cette catégorie.</div>';
  }

  _onLibraryClick(ev) {
    const preview = ev.target.closest('[data-preview]');
    if (preview) {
      const sound = this.sounds.get(preview.dataset.preview);
      if (sound) this._previewSound(sound, preview);
      return;
    }
    const use = ev.target.closest('[data-use]');
    if (use) {
      const sound = this.sounds.get(use.dataset.use);
      if (!sound) return;
      if (this.libraryMode === 'replace' && this.libraryTarget) {
        this.replacePadSound(this.libraryTarget, sound);
      } else {
        this.addPadFromSound(sound);
      }
      return;
    }
    const del = ev.target.closest('[data-del]');
    if (del) this._deleteImportedSound(del.dataset.del);
  }

  async _previewSound(sound, btn) {
    this._stopLibraryPreview();
    try {
      const buffer = await this.ensureBuffer(sound);
      if (!buffer) return;
      if (this.ctx.state === 'suspended') await this.ctx.resume();
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      const gain = this.ctx.createGain();
      gain.gain.value = 0.65;
      src.connect(gain);
      gain.connect(this.bus);
      const voice = { src, gain, padId: null, preview: true, stopping: false, duration: buffer.duration };
      this.previewVoice = voice;
      src.onended = () => {
        if (this.previewVoice === voice) this.previewVoice = null;
        btn?.classList.remove('playing');
        this._renderQuick();
      };
      btn?.classList.add('playing');
      src.start();
      this.previewTimer = setTimeout(() => {
        if (this.previewVoice === voice) {
          try { src.stop(); } catch {}
          this.previewVoice = null;
        }
        btn?.classList.remove('playing');
      }, Math.min(9000, (buffer.duration + 0.2) * 1000));
    } catch {
      this.notify('Impossible de préécouter ce son', 'err');
    }
  }

  _stopLibraryPreview() {
    clearTimeout(this.previewTimer);
    if (this.previewVoice) {
      try {
        this.previewVoice.gain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.previewVoice.gain.gain.setValueAtTime(this.previewVoice.gain.gain.value, this.ctx.currentTime);
        this.previewVoice.gain.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 0.05);
        this.previewVoice.src.stop(this.ctx.currentTime + 0.06);
      } catch {}
      this.previewVoice = null;
    }
    $$('.sb-lib-row .playing').forEach((b) => b.classList.remove('playing'));
  }

  /* ----------------------------- pages ---------------------------- */

  openPages() {
    this.el.pagesModal?.classList.remove('hidden');
    this._renderPagesEditor();
  }

  _renderPagesEditor() {
    if (!this.el.pagesList) return;
    this.el.pagesList.innerHTML = this.state.pages.map((p, i) => {
      const count = this.state.pads.filter((pad) => pad.pageId === p.id).length;
      return `<div class="sb-page-row" data-page-row="${p.id}">
        <input class="sb-input" data-page-name="${p.id}" value="${esc(p.name)}" maxlength="30" aria-label="Nom de la page">
        <span class="sb-page-count">${count} pad${count > 1 ? 's' : ''}</span>
        <button class="btn tiny" data-up="${p.id}" ${i === 0 ? 'disabled' : ''} type="button">↑</button>
        <button class="btn tiny" data-down="${p.id}" ${i === this.state.pages.length - 1 ? 'disabled' : ''} type="button">↓</button>
        <button class="btn tiny danger" data-del="${p.id}" type="button" ${this.state.pages.length <= 1 ? 'disabled' : ''}>×</button>
      </div>`;
    }).join('');
  }

  _onPagesEditorClick(ev) {
    const up = ev.target.closest('[data-up]');
    const down = ev.target.closest('[data-down]');
    const del = ev.target.closest('[data-del]');
    if (up || down) {
      const id = (up || down).dataset[up ? 'up' : 'down'];
      const idx = this.state.pages.findIndex((p) => p.id === id);
      const target = idx + (up ? -1 : 1);
      if (idx < 0 || target < 0 || target >= this.state.pages.length) return;
      [this.state.pages[idx], this.state.pages[target]] = [this.state.pages[target], this.state.pages[idx]];
      this.save();
      this._renderPages();
      this._renderPagesEditor();
      this._renderQuick();
      return;
    }
    if (del) {
      this.deletePage(del.dataset.del);
    }
  }

  addPage(name) {
    const clean = (name || '').trim() || 'Nouvelle liste';
    const page = { id: uid('page'), name: clean.slice(0, 30) };
    this.state.pages.push(page);
    this.state.settings.activePage = page.id;
    if (this.el.newPageName) this.el.newPageName.value = '';
    this.save();
    this._renderPages();
    this._renderGrid();
    this._renderQuick();
    this._renderPagesEditor();
    this.notify('Liste ajoutée', 'ok');
  }

  createList() {
    let n = this.state.pages.length + 1;
    const used = new Set(this.state.pages.map((p) => p.name));
    while (used.has(`Liste ${n}`)) n++;
    const def = `Liste ${n}`;
    if (!this.el.quickNewForm || !this.el.quickNewName) {
      this.addPage(def);
      return;
    }
    this.el.quickNewForm.classList.remove('hidden');
    this.el.quickNewName.value = '';
    this.el.quickNewName.placeholder = def;
    this.el.quickNewName.focus();
  }

  submitNewList() {
    if (!this.el.quickNewName) return;
    const name = (this.el.quickNewName.value || '').trim();
    if (!name) {
      this.el.quickNewName.focus();
      return;
    }
    this.addPage(name);
    this.closeNewList();
    this.notify('Liste ajoutée · double-clic sur son nom pour la renommer', 'ok');
  }

  closeNewList() {
    this.el.quickNewForm?.classList.add('hidden');
    if (this.el.quickNewName) this.el.quickNewName.value = '';
  }

  renamePage(id) {
    const page = this.state.pages.find((p) => p.id === id);
    if (!page) return;
    let name;
    try {
      name = window.prompt('Renommer la liste', page.name);
    } catch {
      return;
    }
    if (name === null) return;
    const clean = name.trim().slice(0, 30);
    if (!clean) return;
    page.name = clean;
    this.save();
    this._renderPages();
    this._renderGrid();
    this._renderQuick();
    this._renderPagesEditor();
  }

  deletePage(id) {
    if (this.state.pages.length <= 1) {
      this.notify('Gardez au moins une liste', 'err');
      return;
    }
    const page = this.state.pages.find((p) => p.id === id);
    if (!page) return;
    const count = this.state.pads.filter((p) => p.pageId === id).length;
    if (!confirm(`Supprimer la liste « ${page.name} »${count ? ` et ses ${count} pad(s)` : ''} ?`)) return;
    for (const pad of this.state.pads.filter((p) => p.pageId === id)) this.stopPad(pad.id);
    this.state.pages = this.state.pages.filter((p) => p.id !== id);
    this.state.pads = this.state.pads.filter((p) => p.pageId !== id);
    if (this.state.settings.activePage === id) this.state.settings.activePage = this.state.pages[0].id;
    this.save(true);
    this._renderAll();
    this._renderPagesEditor();
    this.notify('Liste supprimée', 'ok');
  }

  /* ------------------------------ divers -------------------------- */

  onShow() {
    this._renderAll();
    this.preload();
  }

  syncQuick() {
    this._updateQuickVisibility();
    this._renderQuick();
  }

  /* ------------------------------ IDB ----------------------------- */

  _initDb() {
    try {
      this.dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, 1);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains(DB_STORE)) req.result.createObjectStore(DB_STORE);
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      }).catch(() => null);
    } catch {
      this.dbPromise = Promise.resolve(null);
    }
  }

  async idbPut(id, blob) {
    const db = await this.dbPromise;
    if (!db) throw new Error('idb');
    return new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).put(blob, id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async idbGet(id) {
    const db = await this.dbPromise;
    if (!db) return null;
    return new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, 'readonly');
      const req = tx.objectStore(DB_STORE).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  }

  async idbDelete(id) {
    const db = await this.dbPromise;
    if (!db) return;
    return new Promise((resolve) => {
      const tx = db.transaction(DB_STORE, 'readwrite');
      tx.objectStore(DB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  }
}
