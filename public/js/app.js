/* Point d'entrée — onglets, notifications, modales */

import { Booth } from './booth.js';
import { Wall, closeModal } from './wall.js';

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

function switchTab(name) {
  const isBooth = name === 'booth';
  $('#view-booth').classList.toggle('hidden', !isBooth);
  $('#view-wall').classList.toggle('hidden', isBooth);
  $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.tab === name)));
  if (!isBooth) {
    window.__wall?.onShow();
  } else {
    window.__booth?.closeLibrary();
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
switchTab(lastTab === 'wall' ? 'wall' : 'booth');

if (location.protocol === 'file:') {
  toast('Lancez start.bat : le serveur local est nécessaire', 'err');
}

// premier geste : réveil de l'audio
document.addEventListener('pointerdown', () => {
  if (booth.ctx.state === 'suspended') booth.ctx.resume();
}, { once: true });

console.log('%c NIGHTDRIVE ', 'background:#ff8a1e;color:#111;font-weight:bold;padding:2px 6px;border-radius:3px', 'prêt.');
