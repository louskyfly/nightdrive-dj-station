/* Bibliothèque Spotify dans la station : playlists, lecture, création.
   Lecture : lecteur intégré « Nightdrive DJ » (Web Playback SDK) quand le navigateur
   le permet, sinon l'appareil choisi (appli Spotify de l'iPad, ordinateur…). */

const LS_DEVICE = 'nightdrive.spotify.device';
const SDK_URL = 'https://sdk.scdn.co/spotify-player.js';
const NEEDED = ['playlist-read-private', 'playlist-modify-private', 'playlist-modify-public'];

const esc = (s = '') =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const fmt = (ms) => {
  const s = Math.max(0, Math.floor((ms || 0) / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};
const cover = (images, small = true) => {
  if (!images || !images.length) return '';
  return (small ? images[images.length - 1] : images[0])?.url || images[0]?.url || '';
};
/* Formats avant / après février 2026 (tracks → items, track → item). */
const plTotal = (pl) => pl?.items?.total ?? pl?.tracks?.total ?? 0;
const entryTrack = (e) => e?.item || e?.track || null;

export class SpotifyLibrary {
  constructor(spotify, { notify } = {}) {
    this.sp = spotify;
    this.notify = notify || (() => {});
    this.playlists = [];
    this.current = null;
    this.tracks = [];
    this.devices = [];
    this.deviceId = localStorage.getItem(LS_DEVICE) || '';
    this.sdkDevice = '';
    this.sdkPlayer = null;
    this.sdkState = 'idle'; // idle | loading | ready | unsupported
    this.view = 'lists';
    this.loaded = false;
    this._searchTimer = null;

    const $ = (id) => document.getElementById(id);
    this.el = {
      root: $('spLib'),
      scopeWarn: $('spScopeWarn'),
      reauth: $('spReauth'),
      tabs: $('spLibTabs'),
      device: $('spDeviceSel'),
      devRefresh: $('spDevRefresh'),
      sdkInfo: $('spSdkInfo'),
      lists: $('spViewLists'),
      filter: $('spFilter'),
      grid: $('spPlaylists'),
      detail: $('spViewDetail'),
      back: $('spBack'),
      head: $('spPlHead'),
      trackList: $('spTracks'),
      addBox: $('spAddBox'),
      search: $('spSearch'),
      results: $('spResults'),
      create: $('spViewCreate'),
      newName: $('spNewName'),
      newDesc: $('spNewDesc'),
      newPublic: $('spNewPublic'),
      createBtn: $('spCreateBtn'),
    };
    this._bind();
  }

  /* ------------------------------ état ------------------------------ */

  get connected() {
    return !!this.sp.tokens?.access_token;
  }

  missingScopes() {
    const granted = this.sp.tokens?.scope;
    if (granted == null) return NEEDED; // ancienne connexion, avant l'ajout des playlists
    const set = new Set(String(granted).split(/\s+/));
    return NEEDED.filter((s) => !set.has(s));
  }

  async show() {
    if (!this.el.root) return;
    const on = this.connected;
    this.el.root.classList.toggle('hidden', !on);
    if (!on) return;
    const missing = this.missingScopes();
    this.el.scopeWarn?.classList.toggle('hidden', !missing.length);
    this._initSdk();
    this.refreshDevices();
    if (!this.loaded) await this.loadPlaylists();
  }

  hideAll() {
    this.el.root?.classList.add('hidden');
  }

  /* ---------------------------- playlists --------------------------- */

  async loadPlaylists() {
    this.el.grid.innerHTML = '<div class="sp-empty">Chargement des playlists…</div>';
    try {
      const all = [];
      let url = '/me/playlists?limit=50';
      for (let i = 0; i < 8 && url; i++) {
        const page = await this.sp.api(url);
        all.push(...(page?.items || []).filter(Boolean));
        url = page?.next ? page.next.replace('https://api.spotify.com/v1', '') : null;
      }
      this.playlists = all;
      this.loaded = true;
      this.renderPlaylists();
    } catch (err) {
      const re = err?.status === 403 || err?.status === 401;
      this.el.grid.innerHTML = `<div class="sp-empty err">${esc(this._msg(err))}${
        re ? '<br><button class="btn primary" type="button" data-reauth="1" style="margin-top:10px">Reconnecter Spotify</button>' : ''
      }</div>`;
    }
  }

  reconnect() {
    // repart de zéro pour que Spotify redemande toutes les autorisations
    localStorage.removeItem('nightdrive.spotify.tokens');
    this.sp.tokens = null;
    this.loaded = false;
    this.sp.connect();
  }

  isMine(pl) {
    const me = this.sp.profile?.id;
    return !!pl && (pl.collaborative || (me && pl.owner?.id === me));
  }

  renderPlaylists() {
    const q = (this.el.filter?.value || '').trim().toLowerCase();
    const list = this.playlists.filter((p) => !q || (p.name || '').toLowerCase().includes(q));
    if (!list.length) {
      this.el.grid.innerHTML = `<div class="sp-empty">${
        this.playlists.length ? 'Aucune playlist ne correspond.' : 'Aucune playlist sur ce compte. Crée la première avec « Créer ».'
      }</div>`;
      return;
    }
    this.el.grid.innerHTML = list
      .map((p) => {
        const img = cover(p.images, false);
        return `<div class="sp-pl" data-id="${esc(p.id)}">
          <button class="sp-pl-open" type="button" data-open="${esc(p.id)}" title="Ouvrir">
            <span class="sp-pl-art">${img ? `<img src="${esc(img)}" alt="" loading="lazy">` : '<i>♪</i>'}</span>
            <b>${esc(p.name || 'Sans titre')}</b>
            <small>${plTotal(p)} titres${this.isMine(p) ? '' : ' · ' + esc(p.owner?.display_name || 'Spotify')}</small>
          </button>
          <button class="sp-pl-play" type="button" data-play="${esc(p.uri)}" aria-label="Lancer ${esc(p.name)}">▶</button>
        </div>`;
      })
      .join('');
  }

  async openPlaylist(id) {
    const pl = this.playlists.find((p) => p.id === id) || { id };
    this.current = pl;
    this.tracks = [];
    this._setView('detail');
    this._renderHead();
    this.el.trackList.innerHTML = '<div class="sp-empty">Chargement des titres…</div>';
    this.el.addBox.classList.toggle('hidden', !this.isMine(pl));
    this.el.results.innerHTML = '';
    if (this.el.search) this.el.search.value = '';
    if (!this.isMine(pl)) {
      this.el.trackList.innerHTML =
        '<div class="sp-empty">Spotify ne donne la liste des titres que pour tes propres playlists. Tu peux quand même la lancer en entier avec ▶.</div>';
      return;
    }
    await this.loadTracks();
  }

  async loadTracks() {
    const pl = this.current;
    if (!pl) return;
    try {
      const out = [];
      let url = `/playlists/${pl.id}/items?limit=50&additional_types=track`;
      for (let i = 0; i < 20 && url; i++) {
        let page;
        try {
          page = await this.sp.api(url);
        } catch (err) {
          // anciennes applications : route /tracks
          if (i === 0 && (err.status === 404 || err.status === 400)) {
            url = `/playlists/${pl.id}/tracks?limit=50`;
            page = await this.sp.api(url);
          } else throw err;
        }
        out.push(...(page?.items || []).map(entryTrack).filter((t) => t && t.uri));
        url = page?.next ? page.next.replace('https://api.spotify.com/v1', '') : null;
      }
      this.tracks = out;
      this._renderTracks();
    } catch (err) {
      this.el.trackList.innerHTML = `<div class="sp-empty err">${esc(this._msg(err))}</div>`;
    }
  }

  _renderHead() {
    const pl = this.current;
    const img = cover(pl.images, false);
    const n = this.tracks.length || plTotal(pl);
    this.el.head.innerHTML = `
      <span class="sp-pl-art big">${img ? `<img src="${esc(img)}" alt="">` : '<i>♪</i>'}</span>
      <div class="sp-head-txt">
        <small>PLAYLIST${this.isMine(pl) ? '' : ' · ' + esc(pl.owner?.display_name || '')}</small>
        <b>${esc(pl.name || 'Sans titre')}</b>
        <span>${n} titres</span>
        <div class="sp-head-btns">
          <button class="btn primary" type="button" data-play="${esc(pl.uri)}">▶ Lancer la playlist</button>
          <button class="btn ghost" type="button" data-shuffle="${esc(pl.uri)}">🔀 Aléatoire</button>
        </div>
      </div>`;
  }

  _renderTracks() {
    this._renderHead();
    if (!this.tracks.length) {
      this.el.trackList.innerHTML =
        '<div class="sp-empty">Playlist vide. Cherche des titres juste en dessous pour la remplir.</div>';
      return;
    }
    const mine = this.isMine(this.current);
    this.el.trackList.innerHTML = this.tracks
      .map(
        (t, i) => `<div class="sp-tr" data-i="${i}">
        <button class="sp-tr-play" type="button" data-track="${i}" aria-label="Lancer">${i + 1}</button>
        <img src="${esc(cover(t.album?.images))}" alt="" loading="lazy">
        <div class="sp-tr-txt"><b>${esc(t.name)}</b><span>${esc((t.artists || []).map((a) => a.name).join(', '))}</span></div>
        <small>${fmt(t.duration_ms)}</small>
        <button class="btn icon tiny" type="button" data-queue="${esc(t.uri)}" title="Ajouter à la file d'attente">＋</button>
        ${mine ? `<button class="btn icon tiny" type="button" data-remove="${i}" title="Retirer de la playlist">×</button>` : ''}
      </div>`
      )
      .join('');
  }

  /* ------------------------------ création -------------------------- */

  async createPlaylist() {
    const name = (this.el.newName?.value || '').trim();
    if (!name) {
      this.notify('Donne un nom à la playlist', 'err');
      this.el.newName?.focus();
      return;
    }
    this.el.createBtn.disabled = true;
    try {
      const pl = await this.sp.api('/me/playlists', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description: (this.el.newDesc?.value || '').trim() || 'Créée avec Nightdrive DJ Station',
          public: !!this.el.newPublic?.checked,
        }),
      });
      this.playlists.unshift(pl);
      this.el.newName.value = '';
      this.el.newDesc.value = '';
      this.notify('Playlist « ' + name + ' » créée', 'ok');
      this.renderPlaylists();
      await this.openPlaylist(pl.id);
      this.el.search?.focus();
    } catch (err) {
      this.notify(this._msg(err), 'err');
    } finally {
      this.el.createBtn.disabled = false;
    }
  }

  async search(q) {
    q = q.trim();
    if (q.length < 2) {
      this.el.results.innerHTML = '';
      return;
    }
    this.el.results.innerHTML = '<div class="sp-empty">Recherche…</div>';
    try {
      const res = await this.sp.api('/search?type=track&limit=10&q=' + encodeURIComponent(q));
      const items = res?.tracks?.items || [];
      this._results = items;
      this.el.results.innerHTML = items.length
        ? items
            .map(
              (t, i) => `<div class="sp-tr">
            <img src="${esc(cover(t.album?.images))}" alt="" loading="lazy">
            <div class="sp-tr-txt"><b>${esc(t.name)}</b><span>${esc((t.artists || []).map((a) => a.name).join(', '))}</span></div>
            <small>${fmt(t.duration_ms)}</small>
            <button class="btn tiny" type="button" data-add="${i}">＋ Ajouter</button>
          </div>`
            )
            .join('')
        : '<div class="sp-empty">Aucun résultat.</div>';
    } catch (err) {
      this.el.results.innerHTML = `<div class="sp-empty err">${esc(this._msg(err))}</div>`;
    }
  }

  async addTrack(t, btn) {
    if (!this.current || !t) return;
    if (btn) btn.disabled = true;
    try {
      await this.sp.api(`/playlists/${this.current.id}/items`, {
        method: 'POST',
        body: JSON.stringify({ uris: [t.uri] }),
      });
      this.tracks.push(t);
      this._bump(this.current, 1);
      this._renderTracks();
      if (btn) btn.textContent = '✓ Ajouté';
    } catch (err) {
      if (btn) btn.disabled = false;
      this.notify(this._msg(err), 'err');
    }
  }

  async removeTrack(i) {
    const t = this.tracks[i];
    if (!t || !this.current) return;
    try {
      await this.sp.api(`/playlists/${this.current.id}/items`, {
        method: 'DELETE',
        body: JSON.stringify({ items: [{ uri: t.uri }], tracks: [{ uri: t.uri }] }),
      });
      this.tracks = this.tracks.filter((x) => x.uri !== t.uri);
      this._bump(this.current, -1);
      this._renderTracks();
    } catch (err) {
      this.notify(this._msg(err), 'err');
    }
  }

  _bump(pl, d) {
    if (pl.items && typeof pl.items.total === 'number') pl.items.total += d;
    else if (pl.tracks && typeof pl.tracks.total === 'number') pl.tracks.total += d;
    this.renderPlaylists();
  }

  /* ------------------------------ lecture --------------------------- */

  async refreshDevices() {
    try {
      const res = await this.sp.api('/me/player/devices');
      this.devices = res?.devices || [];
    } catch {
      this.devices = [];
    }
    this._renderDevices();
  }

  _renderDevices() {
    const sel = this.el.device;
    if (!sel) return;
    const list = [...this.devices];
    if (this.sdkDevice && !list.some((d) => d.id === this.sdkDevice)) {
      list.unshift({ id: this.sdkDevice, name: 'Nightdrive DJ (ici)', type: 'Computer' });
    }
    if (!list.length) {
      sel.innerHTML = '<option value="">Aucun appareil — ouvre l\'appli Spotify</option>';
      return;
    }
    const pick = this._pickDevice(list);
    sel.innerHTML = list
      .map((d) => {
        const label = d.id === this.sdkDevice ? '🎧 Nightdrive DJ (ici)' : (d.type === 'Smartphone' ? '📱 ' : d.type === 'Tablet' ? '📱 ' : '💻 ') + d.name;
        return `<option value="${esc(d.id)}" ${d.id === pick ? 'selected' : ''}>${esc(label)}${d.is_active ? ' · actif' : ''}</option>`;
      })
      .join('');
  }

  _pickDevice(list = this.devices) {
    if (this.deviceId && list.some((d) => d.id === this.deviceId)) return this.deviceId;
    if (this.sdkDevice) return this.sdkDevice;
    return (list.find((d) => d.is_active) || list[0])?.id || '';
  }

  async _target() {
    let id = this.el.device?.value || this._pickDevice();
    if (!id) {
      await this.refreshDevices();
      id = this.el.device?.value || this._pickDevice();
    }
    if (!id) {
      throw Object.assign(
        new Error('Aucun appareil Spotify trouvé. Ouvre l\'appli Spotify sur cet appareil (ou lance un titre), puis ↻.'),
        { status: 404 }
      );
    }
    return id;
  }

  async play(body, { shuffle = false } = {}) {
    try {
      this.sdkPlayer?.activateElement?.();
    } catch {}
    try {
      const dev = await this._target();
      const go = () =>
        this.sp.api('/me/player/play?device_id=' + encodeURIComponent(dev), {
          method: 'PUT',
          body: JSON.stringify(body),
        });
      try {
        await go();
      } catch (err) {
        if (err.status !== 404) throw err;
        // appareil endormi : on lui transfère d'abord la lecture
        await this.sp.api('/me/player', { method: 'PUT', body: JSON.stringify({ device_ids: [dev], play: false }) });
        await new Promise((r) => setTimeout(r, 600));
        await go();
      }
      if (shuffle !== null) {
        this.sp
          .api(`/me/player/shuffle?state=${shuffle}&device_id=${encodeURIComponent(dev)}`, { method: 'PUT' })
          .catch(() => {});
      }
      setTimeout(() => this.sp.refresh(), 700);
      setTimeout(() => this.sp.refresh(), 2200);
    } catch (err) {
      this.notify(this._msg(err), 'err');
      this.sp.error = this._msg(err);
      this.sp._showError();
    }
  }

  playPlaylist(uri, shuffle = false) {
    return this.play({ context_uri: uri }, { shuffle });
  }

  playTrack(i) {
    const t = this.tracks[i];
    if (!t) return;
    if (this.current?.uri) return this.play({ context_uri: this.current.uri, offset: { uri: t.uri } }, { shuffle: false });
    return this.play({ uris: [t.uri] });
  }

  async queue(uri) {
    try {
      const dev = await this._target();
      await this.sp.api(`/me/player/queue?uri=${encodeURIComponent(uri)}&device_id=${encodeURIComponent(dev)}`, {
        method: 'POST',
      });
      this.notify('Ajouté à la file d\'attente', 'ok');
    } catch (err) {
      this.notify(this._msg(err), 'err');
    }
  }

  /* Lecteur intégré : la musique sort de la station elle-même. */
  _initSdk() {
    if (this.sdkState !== 'idle' || !this.connected) return;
    const granted = this.sp.tokens?.scope;
    if (granted != null && !String(granted).split(/\s+/).includes('streaming')) return;
    this.sdkState = 'loading';
    this._sdkInfo('Démarrage du lecteur intégré…');
    window.onSpotifyWebPlaybackSDKReady = () => {
      try {
        const player = new window.Spotify.Player({
          name: 'Nightdrive DJ',
          volume: 0.8,
          getOAuthToken: async (cb) => {
            try {
              if (Date.now() > this.sp.tokens.expires_at - 60000) await this.sp.refreshToken();
            } catch {}
            cb(this.sp.tokens?.access_token);
          },
        });
        player.addListener('ready', ({ device_id }) => {
          this.sdkDevice = device_id;
          this.sdkState = 'ready';
          this._sdkInfo('🎧 Lecteur intégré prêt : la musique peut sortir directement de la station.');
          this.refreshDevices();
        });
        player.addListener('not_ready', () => {
          this.sdkDevice = '';
          this._renderDevices();
        });
        const fail = (msg) => {
          this.sdkState = 'unsupported';
          this.sdkDevice = '';
          this._sdkInfo(msg);
          this._renderDevices();
        };
        player.addListener('initialization_error', () =>
          fail('Lecteur intégré indisponible sur ce navigateur (iPad/iPhone) : la musique part sur l\'appareil choisi, par ex. ton appli Spotify.')
        );
        player.addListener('authentication_error', () => fail('Lecteur intégré : reconnecte Spotify.'));
        player.addListener('account_error', () => fail('Lecteur intégré : un compte Premium est nécessaire.'));
        player.addListener('playback_error', ({ message }) => this.notify('Lecture : ' + message, 'err'));
        player.connect().then((ok) => {
          if (!ok) fail('Lecteur intégré indisponible ici : la musique part sur l\'appareil choisi.');
        });
        this.sdkPlayer = player;
      } catch {
        this.sdkState = 'unsupported';
        this._sdkInfo('Lecteur intégré indisponible ici : la musique part sur l\'appareil choisi.');
      }
    };
    const s = document.createElement('script');
    s.src = SDK_URL;
    s.async = true;
    s.onerror = () => {
      this.sdkState = 'unsupported';
      this._sdkInfo('Lecteur intégré indisponible : la musique part sur l\'appareil choisi.');
    };
    document.head.appendChild(s);
    setTimeout(() => {
      if (this.sdkState === 'loading') {
        this.sdkState = 'unsupported';
        this._sdkInfo('Lecteur intégré indisponible sur ce navigateur : la musique part sur l\'appareil choisi.');
      }
    }, 12000);
  }

  _sdkInfo(text) {
    if (this.el.sdkInfo) this.el.sdkInfo.textContent = text;
  }

  /* -------------------------------- UI ------------------------------ */

  _setView(v) {
    this.view = v;
    this.el.lists.classList.toggle('hidden', v !== 'lists');
    this.el.detail.classList.toggle('hidden', v !== 'detail');
    this.el.create.classList.toggle('hidden', v !== 'create');
    this.el.tabs?.querySelectorAll('button').forEach((b) =>
      b.setAttribute('aria-pressed', String(b.dataset.spView === (v === 'detail' ? 'lists' : v)))
    );
  }

  _msg(err) {
    if (err?.status === 403) {
      return this.missingScopes().length
        ? 'Spotify n\'a pas encore autorisé l\'accès à tes playlists. Appuie sur « Reconnecter Spotify » et accepte.'
        : 'Spotify refuse cette action (compte Premium requis, ou compte non ajouté dans « Users » de ton app Spotify).';
    }
    if (err?.status === 404) return err.message.includes('Aucun') ? err.message : 'Appareil introuvable : ouvre l\'appli Spotify sur l\'appareil choisi, puis ↻.';
    if (err?.status === 401) return 'Session Spotify expirée : reconnecte le compte.';
    if (err?.status === 429) return 'Trop de requêtes Spotify, réessaie dans quelques secondes.';
    return err?.message || 'Erreur Spotify';
  }

  _bind() {
    const e = this.el;
    e.reauth?.addEventListener('click', () => this.reconnect());
    e.tabs?.querySelectorAll('button').forEach((b) =>
      b.addEventListener('click', () => {
        this._setView(b.dataset.spView);
        if (b.dataset.spView === 'create') e.newName?.focus();
      })
    );
    e.filter?.addEventListener('input', () => this.renderPlaylists());
    e.back?.addEventListener('click', () => this._setView('lists'));
    e.device?.addEventListener('change', () => {
      this.deviceId = e.device.value;
      localStorage.setItem(LS_DEVICE, this.deviceId);
    });
    e.devRefresh?.addEventListener('click', () => {
      this.refreshDevices();
      this.loadPlaylists();
    });
    e.createBtn?.addEventListener('click', () => this.createPlaylist());
    e.newName?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') this.createPlaylist();
    });
    e.search?.addEventListener('input', () => {
      clearTimeout(this._searchTimer);
      this._searchTimer = setTimeout(() => this.search(e.search.value), 350);
    });

    e.root?.addEventListener('click', (ev) => {
      const t = ev.target.closest('button');
      if (!t || !e.root.contains(t)) return;
      const d = t.dataset;
      if (d.reauth) this.reconnect();
      else if (d.open) this.openPlaylist(d.open);
      else if (d.play) this.playPlaylist(d.play, false);
      else if (d.shuffle) this.playPlaylist(d.shuffle, true);
      else if (d.track != null) this.playTrack(+d.track);
      else if (d.queue) this.queue(d.queue);
      else if (d.remove != null) this.removeTrack(+d.remove);
      else if (d.add != null) this.addTrack(this._results?.[+d.add], t);
    });
  }
}
