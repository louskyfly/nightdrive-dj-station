/* Connexion Spotify (OAuth PKCE) + télécommande de lecture.
   Spotify ne donne pas accès au flux audio : pour mixer, on capture l'onglet. */

const AUTH = 'https://accounts.spotify.com';
const API = 'https://api.spotify.com/v1';
const SCOPES = [
  'user-read-private',
  'user-read-playback-state',
  'user-modify-playback-state',
  'user-read-currently-playing',
  'streaming',
  'playlist-read-private',
  'playlist-read-collaborative',
  'playlist-modify-private',
  'playlist-modify-public',
].join(' ');

const LS_CLIENT = 'nightdrive.spotify.client';
const LS_TOKENS = 'nightdrive.spotify.tokens';
const SS_VERIFIER = 'nightdrive.spotify.verifier';
const SS_STATE = 'nightdrive.spotify.state';

function randomString(len) {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-._~';
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return [...arr].map((n) => chars[n % chars.length]).join('');
}

async function s256(value) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return btoa(String.fromCharCode(...new Uint8Array(buf)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

const fmt = (ms) => {
  const s = Math.max(0, Math.floor((ms || 0) / 1000));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
};

export class Spotify {
  constructor({ notify, onCapture, onConnected } = {}) {
    this.notify = notify || (() => {});
    this.onCapture = onCapture;
    this.onConnected = onConnected;
    this.tokens = null;
    this.profile = null;
    this.player = null;
    this.clientId = '';
    this.error = '';
    this.panelOpen = false;
    this._poll = null;
    this._ticker = null;
    this._progress = { ms: 0, at: 0, playing: false, duration: 0 };
    this.forceSetup = false;

    this.el = {
      setup: document.getElementById('spSetup'),
      main: document.getElementById('spMain'),
      client: document.getElementById('spClient'),
      save: document.getElementById('spSave'),
      cancel: document.getElementById('spCancel'),
      editClient: document.getElementById('spEditClient'),
      redirect: document.getElementById('spRedirect'),
      copyRedirect: document.getElementById('spCopyRedirect'),
      connect: document.getElementById('spConnect'),
      disconnect: document.getElementById('spDisconnect'),
      status: document.getElementById('spStatus'),
      title: document.getElementById('spTitle'),
      artist: document.getElementById('spArtist'),
      art: document.getElementById('spArt'),
      device: document.getElementById('spDevice'),
      play: document.getElementById('spPlay'),
      prev: document.getElementById('spPrev'),
      next: document.getElementById('spNext'),
      refresh: document.getElementById('spRefresh'),
      progress: document.getElementById('spProgress'),
      time: document.getElementById('spTime'),
      error: document.getElementById('spError'),
      now: document.getElementById('spNow'),
      capture: document.getElementById('spCapture'),
    };

    this._bind();
  }

  /* ----------------------------- init ----------------------------- */

  async init() {
    this.clientId = localStorage.getItem(LS_CLIENT) || '';
    try {
      this.tokens = JSON.parse(localStorage.getItem(LS_TOKENS) || 'null');
    } catch {
      this.tokens = null;
    }
    if (this.el.redirect) this.el.redirect.textContent = this.redirectUri();
    if (this.el.client) this.el.client.value = this.clientId;
    this._renderSetup();

    const q = new URLSearchParams(location.search);
    if (q.get('error')) {
      this.error = q.get('error') === 'access_denied'
        ? 'Connexion Spotify annulée.'
        : 'Erreur Spotify : ' + q.get('error');
      this._cleanUrl();
      this._showError();
    }
    if (q.get('code')) {
      await this._handleCallback(q);
    }

    if (this.tokens?.access_token) {
      this._loadProfile().catch(() => {});
      this.ready = true;
    }
    this._updateUi();
  }

  redirectUri() {
    return location.origin + location.pathname;
  }

  _cleanUrl() {
    const url = new URL(location.href);
    ['code', 'state', 'error', 'error_description'].forEach((k) => url.searchParams.delete(k));
    const clean = url.pathname + (url.searchParams.toString() ? '?' + url.searchParams : '') + url.hash;
    history.replaceState({}, '', clean);
  }

  async _handleCallback(q) {
    const code = q.get('code');
    const state = q.get('state');
    const verifier = sessionStorage.getItem(SS_VERIFIER);
    const savedState = sessionStorage.getItem(SS_STATE);
    this._cleanUrl();
    if (!code) return;
    if (!verifier || !savedState || savedState !== state) {
      this.error = 'Session OAuth invalide — reclique sur Connecter Spotify.';
      this._showError();
      return;
    }
    try {
      const body = new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.redirectUri(),
        client_id: this.clientId,
        code_verifier: verifier,
      });
      const res = await fetch(AUTH + '/api/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error_description || json.error || 'Échange de token refusé');
      this._saveTokens(json);
      sessionStorage.removeItem(SS_VERIFIER);
      sessionStorage.removeItem(SS_STATE);
      this.notify('Spotify connecté', 'ok');
      await this._loadProfile();
      this.onConnected?.();
    } catch (err) {
      console.error(err);
      this.error = 'Connexion Spotify échouée : ' + err.message;
      this._showError();
    }
    this._updateUi();
  }

  _saveTokens(json) {
    this.tokens = {
      access_token: json.access_token,
      refresh_token: json.refresh_token || this.tokens?.refresh_token,
      expires_at: Date.now() + (json.expires_in || 3600) * 1000,
      scope: json.scope ?? this.tokens?.scope,
    };
    localStorage.setItem(LS_TOKENS, JSON.stringify(this.tokens));
  }

  async refreshToken() {
    if (!this.tokens?.refresh_token) throw new Error('Session expirée, reconnecte Spotify.');
    const body = new URLSearchParams({
      grant_type: 'refresh_token',
      refresh_token: this.tokens.refresh_token,
      client_id: this.clientId,
    });
    const res = await fetch(AUTH + '/api/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error_description || 'Session Spotify expirée');
    this._saveTokens(json);
  }

  async api(path, opts = {}) {
    if (!this.tokens) throw new Error('Spotify non connecté');
    if (Date.now() > this.tokens.expires_at - 60000) await this.refreshToken();
    const res = await fetch(API + path, {
      ...opts,
      headers: {
        Authorization: 'Bearer ' + this.tokens.access_token,
        'Content-Type': 'application/json',
        ...(opts.headers || {}),
      },
    });
    if (res.status === 204) return null;
    let data = null;
    try {
      data = await res.json();
    } catch {}
    if (!res.ok) {
      const err = new Error(data?.error?.message || 'Erreur Spotify ' + res.status);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  async _loadProfile() {
    try {
      this.profile = await this.api('/me');
      this._updateUi();
    } catch {}
  }

  /* ----------------------------- actions -------------------------- */

  async connect() {
    if (!this.clientId) {
      this._renderSetup();
      this.notify('Ajoute d\'abord ton Client ID Spotify', 'err');
      return;
    }
    try {
      const verifier = randomString(64);
      const state = randomString(16);
      sessionStorage.setItem(SS_VERIFIER, verifier);
      sessionStorage.setItem(SS_STATE, state);
      const challenge = await s256(verifier);
      const params = new URLSearchParams({
        response_type: 'code',
        client_id: this.clientId,
        scope: SCOPES,
        redirect_uri: this.redirectUri(),
        code_challenge_method: 'S256',
        code_challenge: challenge,
        state,
        show_dialog: 'true',
      });
      location.href = AUTH + '/authorize?' + params.toString();
    } catch (err) {
      this.error = 'Impossible de démarrer la connexion : ' + err.message;
      this._showError();
    }
  }

  disconnect() {
    this.onDisconnected?.();
    this.tokens = null;
    this.profile = null;
    this.player = null;
    localStorage.removeItem(LS_TOKENS);
    this._stopPolling();
    this._updateUi();
    this.notify('Spotify déconnecté', 'ok');
  }

  saveClient() {
    const value = (this.el.client?.value || '').trim();
    if (!/^[a-f0-9]{32}$/i.test(value)) {
      this.notify('Le Client ID Spotify fait 32 caractères hexadécimaux', 'err');
      return;
    }
    this.clientId = value;
    localStorage.setItem(LS_CLIENT, value);
    this.forceSetup = false;
    this.notify('Client ID enregistré', 'ok');
    this._renderSetup();
    this._updateUi();
  }

  async refresh() {
    if (!this.tokens) return;
    try {
      const p = await this.api('/me/player');
      this.player = p;
      this.error = '';
      if (p?.item) {
        this._progress = {
          ms: p.progress_ms || 0,
          at: Date.now(),
          playing: !!p.is_playing,
          duration: p.item.duration_ms || 0,
        };
      }
      this._renderPlayer();
    } catch (err) {
      this._handleError(err);
    }
    this._updateUi();
  }

  async toggle() {
    try {
      const p = this.player || (await this.api('/me/player'));
      if (!p) throw Object.assign(new Error('Aucun appareil Spotify actif. Ouvre Spotify et lance une piste.'), { status: 404 });
      await this.api('/me/player/' + (p.is_playing ? 'pause' : 'play'), { method: 'PUT' });
      setTimeout(() => this.refresh(), 350);
    } catch (err) {
      this._handleError(err);
    }
  }

  async next() {
    try {
      await this.api('/me/player/next', { method: 'POST' });
      setTimeout(() => this.refresh(), 450);
    } catch (err) {
      this._handleError(err);
    }
  }

  async previous() {
    try {
      await this.api('/me/player/previous', { method: 'POST' });
      setTimeout(() => this.refresh(), 450);
    } catch (err) {
      this._handleError(err);
    }
  }

  capture() {
    this.onCapture?.();
  }

  /* ------------------------------ UI ------------------------------ */

  _bind() {
    this.el.save?.addEventListener('click', () => this.saveClient());
    this.el.cancel?.addEventListener('click', () => {
      this.forceSetup = false;
      this._renderSetup();
    });
    this.el.editClient?.addEventListener('click', () => {
      this.forceSetup = true;
      this._renderSetup();
    });
    this.el.client?.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') this.saveClient();
    });
    this.el.copyRedirect?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(this.redirectUri());
        this.notify('URI copiée', 'ok');
      } catch {
        this.notify('Copie impossible', 'err');
      }
    });
    this.el.connect?.addEventListener('click', () => this.connect());
    this.el.disconnect?.addEventListener('click', () => this.disconnect());
    this.el.refresh?.addEventListener('click', () => this.refresh());
    this.el.play?.addEventListener('click', () => this.toggle());
    this.el.next?.addEventListener('click', () => this.next());
    this.el.prev?.addEventListener('click', () => this.previous());
    this.el.capture?.addEventListener('click', () => this.capture());
    this.el.art && (this.el.art.onerror = () => (this.el.art.style.visibility = 'hidden'));
  }

  setPanel(open) {
    this.panelOpen = open;
    if (open) {
      this._updateUi();
      this.refresh();
      this._startPolling();
      this._startTicker();
    } else {
      this._stopPolling();
      this._stopTicker();
    }
  }

  _startPolling() {
    this._stopPolling();
    this._poll = setInterval(() => {
      if (document.hidden) return;
      this.refresh();
    }, 6000);
  }

  _stopPolling() {
    clearInterval(this._poll);
    this._poll = null;
  }

  _startTicker() {
    this._stopTicker();
    this._ticker = setInterval(() => this._renderProgress(), 500);
  }

  _stopTicker() {
    clearInterval(this._ticker);
    this._ticker = null;
  }

  _renderSetup() {
    const showSetup = this.forceSetup || !this.clientId;
    this.el.setup?.classList.toggle('hidden', !showSetup);
    this.el.main?.classList.toggle('hidden', showSetup);
    this.el.cancel?.classList.toggle('hidden', !this.forceSetup);
    this.el.editClient?.classList.toggle('hidden', showSetup || !this.clientId);
    if (this.el.client && this.clientId) this.el.client.value = this.clientId;
  }

  _updateUi() {
    const connected = !!this.tokens?.access_token;
    this._renderSetup();
    this.el.connect?.classList.toggle('hidden', connected);
    this.el.disconnect?.classList.toggle('hidden', !connected);
    if (this.el.status) {
      if (connected) {
        const name = this.profile?.display_name || this.profile?.id || 'compte Spotify';
        const prod = this.profile?.product;
        const premium = prod ? (prod === 'premium' ? 'Premium' : 'Gratuit') : '';
        this.el.status.innerHTML = `<i class="sp-dot"></i> ${escapeHtml(name)}${premium ? ' · ' + premium : ''}`;
        this.el.status.classList.add('on');
      } else {
        this.el.status.textContent = 'Non connecté';
        this.el.status.classList.remove('on');
      }
    }
    const enable = connected;
    [this.el.prev, this.el.next, this.el.play, this.el.refresh].forEach((b) => {
      if (b) b.disabled = !enable;
    });
    if (this.el.now && !connected) {
      this.el.title.textContent = 'Spotify non connecté';
      this.el.artist.textContent = 'Connecte ton compte pour télécommander la lecture.';
      this.el.device.textContent = '';
      this.el.now.classList.remove('on');
    }
    if (connected) this._renderPlayer();
    this._renderProgress();
    this._showError();
  }

  _renderPlayer() {
    const p = this.player;
    if (!this.el.now) return;
    if (!p || !p.item) {
      this.el.now.classList.remove('on');
      this.el.title.textContent = 'Aucun appareil actif';
      this.el.artist.textContent = 'Ouvre Spotify (web ou app) et lance une piste, puis actualise.';
      this.el.device.textContent = '';
      if (this.el.art) this.el.art.style.visibility = 'hidden';
      return;
    }
    this.el.now.classList.add('on');
    const item = p.item;
    this.el.title.textContent = item.name || '—';
    this.el.artist.textContent = (item.artists || []).map((a) => a.name).join(', ');
    this.el.device.textContent = p.device ? (p.device.name || 'Appareil Spotify') : '';
    const art = item.album?.images?.[item.album.images.length - 1]?.url || item.album?.images?.[0]?.url;
    if (art && this.el.art) {
      this.el.art.src = art;
      this.el.art.style.visibility = 'visible';
    }
    if (this.el.time) this.el.time.textContent = fmt(item.duration_ms);
    if (this.el.play) this.el.play.textContent = p.is_playing ? '❚❚' : '▶';
    if (this.el.play) this.el.play.setAttribute('aria-label', p.is_playing ? 'Pause' : 'Lecture');
  }

  _renderProgress() {
    if (!this.el.progress) return;
    const pr = this._progress;
    if (!pr.duration) {
      this.el.progress.style.width = '0%';
      if (this.el.time) this.el.time.textContent = '0:00';
      return;
    }
    const extra = pr.playing ? Date.now() - pr.at : 0;
    const ms = Math.min(pr.duration, pr.ms + extra);
    this.el.progress.style.width = ((ms / pr.duration) * 100).toFixed(2) + '%';
    if (this.el.time) this.el.time.textContent = fmt(ms) + ' / ' + fmt(pr.duration);
  }

  _handleError(err) {
    if (err?.status === 403) {
      this.error = 'Lecture refusée : Spotify Premium est requis pour télécommander la lecture.';
    } else if (err?.status === 404) {
      this.error = 'Aucun appareil Spotify actif. Ouvre Spotify et lance une piste.';
    } else if (err?.status === 401) {
      this.error = 'Session Spotify expirée — reconnecte le compte.';
      this.tokens = null;
      localStorage.removeItem(LS_TOKENS);
      this._updateUi();
    } else {
      this.error = err?.message || 'Erreur Spotify';
    }
    this._showError();
  }

  _showError() {
    if (!this.el.error) return;
    this.el.error.textContent = this.error || '';
    this.el.error.classList.toggle('hidden', !this.error);
  }
}

function escapeHtml(str = '') {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
