/* Musique en ligne : Audius (titres complets) + extraits 30 s (iTunes) chargés dans les decks */

import { analyzeBpm } from './utils.js';

const $ = (s, r = document) => r.querySelector(s);
const APP = 'nightdrive';
const AUDIUS = 'https://api.audius.co/v1';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmtDur = (s) => { s = Math.round(s || 0); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

const GENRES = ['Electronic', 'House', 'Techno', 'Deep House', 'Hip-Hop/Rap', 'Dubstep', 'Drum & Bass', 'Trance', 'Pop', 'Moombahton'];
const HITS = ['David Guetta', 'Daft Punk', 'Avicii', 'Calvin Harris', 'Martin Garrix', 'Bob Sinclar', 'Aya Nakamura', 'Gims', 'Dua Lipa', 'The Weeknd'];

export class OnlineMusic {
  constructor({ booth, notify }) {
    this.booth = booth;
    this.notify = notify || (() => {});
    this.mode = localStorage.getItem('nightdrive.libmode') || 'audius';
    this.genre = 'Electronic';
    this._seq = 0;
    this._build();
    this.setMode(this.mode);
  }

  _build() {
    const drawer = $('#library');
    const head = drawer.querySelector('.lib-head');
    const bar = document.createElement('div');
    bar.className = 'om-bar';
    bar.innerHTML = `
      <div class="om-tabs">
        <button data-mode="audius">Titres complets <small>Audius</small></button>
        <button data-mode="hits">Vrais tubes <small>extraits 30 s</small></button>
        <button data-mode="files">Mes fichiers</button>
      </div>
      <form class="om-search">
        <input type="search" placeholder="Artiste, titre, remix…" autocomplete="off" enterkeyhint="search">
        <button class="btn tiny" type="submit">Chercher</button>
      </form>
      <div class="om-chips"></div>`;
    head.after(bar);
    this.bar = bar;
    this.input = bar.querySelector('input');
    this.chips = bar.querySelector('.om-chips');
    this.filesBody = $('#libBody');
    this.body = document.createElement('div');
    this.body.className = 'lib-body om-body';
    this.filesBody.after(this.body);

    bar.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => this.setMode(b.dataset.mode)));
    bar.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.input.blur();
      this.search(this.input.value.trim());
    });
  }

  setMode(mode) {
    this.mode = mode;
    localStorage.setItem('nightdrive.libmode', mode);
    this.bar.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    const files = mode === 'files';
    this.filesBody.hidden = files ? false : true;
    this.filesBody.style.display = files ? '' : 'none';
    this.body.style.display = files ? 'none' : '';
    this.bar.querySelector('form').style.display = files ? 'none' : '';
    $('#libPath').style.display = files ? '' : 'none';
    $('#btnRescan').style.display = files ? '' : 'none';
    this.input.value = '';
    if (mode === 'audius') {
      this.input.placeholder = 'Artiste, titre, remix… (titres complets)';
      this._chips(GENRES, (g) => { this.genre = g; this.trending(g); }, this.genre);
      this.trending(this.genre);
    } else if (mode === 'hits') {
      this.input.placeholder = 'Artiste ou titre (vrais morceaux, 30 s)';
      this._chips(HITS, (a) => { this.input.value = a; this.search(a); });
      this._empty('Cherche un artiste ou un titre : les vrais morceaux, en extraits de 30 secondes, à charger dans les decks.');
    } else {
      this.chips.innerHTML = '';
    }
  }

  _chips(list, onPick, active) {
    this.chips.innerHTML = '';
    for (const v of list) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = v;
      if (v === active) b.classList.add('on');
      b.addEventListener('click', () => {
        this.chips.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
        onPick(v);
      });
      this.chips.appendChild(b);
    }
  }

  _empty(msg) { this.body.innerHTML = `<div class="lib-empty">${esc(msg)}</div>`; }

  async trending(genre) {
    const seq = ++this._seq;
    this._empty('Chargement des tendances ' + genre + '…');
    try {
      const r = await fetch(`${AUDIUS}/tracks/trending?app_name=${APP}&time=week&limit=40&genre=${encodeURIComponent(genre)}`);
      const d = await r.json();
      if (seq === this._seq) this._renderAudius(d.data || [], 'Tendances ' + genre);
    } catch { if (seq === this._seq) this._empty('Audius ne répond pas. Réessaie dans un instant.'); }
  }

  async search(q) {
    if (!q) return;
    const seq = ++this._seq;
    this.chips.querySelectorAll('button').forEach((x) => x.classList.toggle('on', x.textContent === q));
    this._empty('Recherche « ' + q + ' »…');
    try {
      if (this.mode === 'audius') {
        const r = await fetch(`${AUDIUS}/tracks/search?app_name=${APP}&limit=40&query=${encodeURIComponent(q)}`);
        const d = await r.json();
        if (seq === this._seq) this._renderAudius(d.data || [], '« ' + q + ' »');
      } else {
        const r = await fetch(`https://itunes.apple.com/search?media=music&entity=song&limit=40&country=FR&term=${encodeURIComponent(q)}`);
        const d = await r.json();
        if (seq === this._seq) this._renderHits((d.results || []).filter((t) => t.previewUrl));
      }
    } catch { if (seq === this._seq) this._empty('La recherche a échoué. Vérifie la connexion et réessaie.'); }
  }

  _renderAudius(list, label) {
    list = list.filter((t) => t.is_streamable !== false && !t.is_stream_gated);
    if (!list.length) return this._empty('Aucun titre trouvé pour ' + label + '.');
    this.body.innerHTML = '';
    for (const t of list) {
      this._item({
        art: t.artwork?.['150x150'],
        title: t.title,
        sub: [t.user?.name, fmtDur(t.duration), t.bpm ? Math.round(t.bpm) + ' BPM' : '', t.genre].filter(Boolean).join(' · '),
        queue: { title: t.title, artist: (t.user?.name || 'AUDIUS').toUpperCase(), url: `${AUDIUS}/tracks/${t.id}/stream?app_name=${APP}`, bpm: t.bpm && t.bpm > 60 && t.bpm < 200 ? t.bpm : 0, art: t.artwork?.['150x150'], src: 'audius' },
        load: (id) => this.loadTo(id, {
          url: `${AUDIUS}/tracks/${t.id}/stream?app_name=${APP}`,
          name: t.title,
          artist: (t.user?.name || 'AUDIUS').toUpperCase(),
          bpm: t.bpm && t.bpm > 60 && t.bpm < 200 ? t.bpm : 0,
        }),
      });
    }
  }

  _renderHits(list) {
    if (!list.length) return this._empty('Aucun extrait trouvé.');
    this.body.innerHTML = '';
    for (const t of list) {
      this._item({
        art: t.artworkUrl100 || t.artworkUrl60,
        title: t.trackName,
        sub: [t.artistName, 'extrait 30 s', t.primaryGenreName].filter(Boolean).join(' · '),
        queue: { title: t.trackName, artist: (t.artistName || '').toUpperCase(), url: t.previewUrl, art: t.artworkUrl100, src: 'extrait' },
        load: (id) => this.loadTo(id, {
          url: t.previewUrl,
          name: t.trackName,
          artist: (t.artistName || '').toUpperCase() + ' · EXTRAIT',
        }),
      });
    }
  }

  _item({ art, title, sub, load, queue }) {
    const el = document.createElement('div');
    el.className = 'lib-item om-item';
    el.innerHTML = `
      <div class="li-icon om-art">${art ? `<img src="${esc(art)}" alt="" loading="lazy">` : ''}</div>
      <div class="li-txt"><b>${esc(title)}</b><small>${esc(sub)}</small></div>
      <div class="li-load">
        <button class="btn tiny om-q" title="Ajouter à la file Auto Mix">＋</button>
        <button class="btn tiny" data-load="A">A</button>
        <button class="btn tiny" data-load="B">B</button>
      </div>`;
    el.querySelector('.om-q').addEventListener('click', (ev) => {
      ev.stopPropagation();
      if (!window.__automix) return;
      window.__automix.add(queue);
      ev.currentTarget.classList.add('done');
      ev.currentTarget.textContent = '✓';
    });
    el.querySelector('img')?.addEventListener('error', (e) => e.target.remove());
    el.querySelectorAll('[data-load]').forEach((b) => b.addEventListener('click', (ev) => {
      ev.stopPropagation();
      load(b.dataset.load);
      this.booth.closeLibrary();
    }));
    el.addEventListener('dblclick', () => { load('A'); this.booth.closeLibrary(); });
    this.body.appendChild(el);
  }

  async loadTo(id, { url, name, artist, bpm }) {
    const booth = this.booth;
    const deck = booth.decks[id];
    const titleEl = deck.el?.title;
    if (booth.ctx.state === 'suspended') booth.ctx.resume();
    if (titleEl) { titleEl.textContent = 'CHARGEMENT · ' + String(name).toUpperCase(); titleEl.classList.add('loading'); }
    this.notify(`Chargement · ${name}`);
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const arr = await res.arrayBuffer();
      const buffer = await booth.ctx.decodeAudioData(arr);
      titleEl?.classList.remove('loading');
      await deck.loadBuffer(buffer, { name, artist, bpm });
      if (!deck.bpm) {
        setTimeout(() => { const b = analyzeBpm(buffer); if (b) deck.bpm = b; }, 60);
      }
      this.notify(`Deck ${id} · ${name}`, 'ok');
    } catch (err) {
      console.error(err);
      titleEl?.classList.remove('loading');
      if (titleEl) titleEl.textContent = 'ERREUR DE CHARGEMENT';
      this.notify('Impossible de charger ce titre, essaie-en un autre', 'err');
    }
  }
}
