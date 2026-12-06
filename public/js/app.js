/* Point d'entrée — onglets, notifications, modales */

import { Booth } from './booth.js?v=20261206d';
import { Wall, closeModal } from './wall.js';
import { LiveInput } from './live.js';
import { Spotify } from './spotify.js?v=20261206d';
import { SpotifyLibrary } from './spotify-lib.js?v=20261206d';
import { Tuto } from './tuto.js';
import { Soundboard } from './soundboard.js';
import { OnlineMusic } from './online-music.js?v=20261206d';
import { AutoMix } from './automix.js?v=20261206d';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ----------------------------- toasts ----------------------------- */

const toastBox = $('#toasts');
export function toast(message, kind = '') {
  if (!toastBox) return;
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = message;
  toastBox.appendChild(el);
  if (toastBox.children.length > 4) toastBox.firstElementChild.remove();
  setTimeout(() => {
    el.classList.add('out');
    setTimeout(() => el.remove(), 260);
  }, 3400);
}

/* ------------------------------ onglets --------------------------- */

const VIEWS = { booth: '#view-booth', wall: '#view-wall', sb: '#view-sb' };

function switchTab(name) {
  if (!VIEWS[name]) name = 'booth';
  Object.entries(VIEWS).forEach(([key, sel]) => {
    $(sel)?.classList.toggle('hidden', key !== name);
  });
  $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
  if (name === 'booth') {
    window.__booth?.closeLibrary();
    window.__sb?.syncQuick?.();
  } else if (name === 'wall') {
    window.__wall?.onShow();
  } else if (name === 'sb') {
    window.__sb?.onShow();
  }
  try {
    localStorage.setItem('nightdrive.tab', name);
  } catch {}
}

$$('.tab').forEach((tab) => {
  tab.addEventListener('click', () => switchTab(tab.dataset.tab));
});

/* ------------------------------ boot ------------------------------ */

const booth = new Booth({ notify: toast });
const wall = new Wall({ notify: toast });
window.__booth = booth;
window.__wall = wall;

/* -------------------------- sources / live ------------------------ */

new OnlineMusic({ booth, notify: toast });
window.__automix = new AutoMix({ booth, notify: toast });
const live = new LiveInput({ booth, notify: toast });
live.onStarted = () => closeSources();
const spotify = new Spotify({
  notify: toast,
  onCapture: () => {
    openSources('live');
    live.capture('display');
  },
  onConnected: () => openSources('spotify'),
});
const spLib = new SpotifyLibrary(spotify, { notify: toast });
spotify.onDisconnected = () => {
  spLib.loaded = false;
  spLib.hideAll();
};
window.__spLib = spLib;

const tuto = new Tuto({ booth, notify: toast, onBooth: () => switchTab('booth') });
window.__tuto = tuto;

const soundboard = new Soundboard({ booth, notify: toast });
window.__sb = soundboard;

$('#btnTuto').addEventListener('click', () => {
  booth.closeLibrary();
  tuto.open();
});
$('#helpTuto')?.addEventListener('click', () => {
  closeModal('#helpModal');
  tuto.open();
});

function setSourcesTab(tab) {
  const isLive = tab !== 'spotify';
  $$('#srcTabs button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.srcTab === tab)));
  $$('[data-src-panel]').forEach((p) => p.classList.toggle('hidden', p.dataset.srcPanel !== tab));
  spotify.setPanel(!isLive);
  $('#sourcesModal .sources-card')?.classList.toggle('wide', !isLive);
  if (isLive) live.open();
  else spLib.show();
}

function openSources(tab = 'live') {
  const modal = $('#sourcesModal');
  modal.classList.remove('hidden');
  modal.setAttribute('aria-hidden', 'false');
  setSourcesTab(tab);
}

function closeSources() {
  closeModal('#sourcesModal');
  spotify.setPanel(false);
}

$$('#srcTabs button').forEach((btn) => {
  btn.addEventListener('click', () => setSourcesTab(btn.dataset.srcTab));
});
$('#btnSources').addEventListener('click', () => openSources('live'));

new MutationObserver(() => {
  if ($('#sourcesModal').classList.contains('hidden')) spotify.setPanel(false);
}).observe($('#sourcesModal'), { attributes: true, attributeFilter: ['class'] });

spotify.init();

/* ------------------------------ boot ------------------------------ */

$('#btnLibrary').addEventListener('click', () => booth.toggleLibrary());
$('#btnCloseLib').addEventListener('click', () => booth.closeLibrary());
$('#btnRescan').addEventListener('click', () => booth._loadLibrary());

$('#btnHelp').addEventListener('click', () => $('#helpModal').classList.remove('hidden'));

$$('.modal').forEach((modal) => {
  modal.addEventListener('pointerdown', (ev) => {
    if (ev.target === modal) closeModal(modal);
  });
  modal.querySelectorAll('[data-close]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(modal));
  });
});

window.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  $$('.modal').forEach((m) => {
    if (!m.classList.contains('hidden')) closeModal(m);
  });
  booth.closeLibrary();
});

/* --------------------------- démarrage ---------------------------- */

let lastTab = 'booth';
try {
  lastTab = localStorage.getItem('nightdrive.tab') || 'booth';
} catch {}
switchTab(['booth', 'wall', 'sb'].includes(lastTab) ? lastTab : 'booth');

if (location.protocol === 'file:') {
  toast('Lancez start.bat : le serveur local est nécessaire', 'err');
}

// premier geste : réveil de l'audio
document.addEventListener('pointerdown', () => {
  if (booth.ctx.state === 'suspended') booth.ctx.resume();
}, { once: true });

console.log('%c NIGHTDRIVE ', 'background:#ff8a1e;color:#111;font-weight:bold;padding:2px 6px;border-radius:3px', 'prêt.');
