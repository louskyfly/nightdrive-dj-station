/* Entrée audio live : capture d'un onglet, du son système ou d'un micro */

export class LiveInput {
  constructor({ booth, notify }) {
    this.booth = booth;
    this.notify = notify || (() => {});
    this.deckId = 'A';
    this.active = null;

    this.deckButtons = [...document.querySelectorAll('[data-live-deck]')];
    this.captureBtn = document.getElementById('liveCapture');
    this.micBtn = document.getElementById('liveMic');
    this.stopBtn = document.getElementById('liveStop');
    this.statusEl = document.getElementById('liveStatus');

    this._wire();
    this._hookDecks();
    this._update();
  }

  _wire() {
    this.deckButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this.active) return;
        this.deckId = btn.dataset.liveDeck;
        this.deckButtons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      });
    });

    this.captureBtn?.addEventListener('click', () => this.capture('display'));
    this.micBtn?.addEventListener('click', () => this.capture('mic'));
    this.stopBtn?.addEventListener('click', () => {
      this.stop();
      this.notify('Entrée live arrêtée', 'ok');
    });
  }

  _hookDecks() {
    for (const deck of Object.values(this.booth.decks)) {
      deck.onLiveChange = (type) => {
        if (type === 'stop' && this.active?.deckId === deck.id) {
          this.active = null;
          this._update();
        }
      };
    }
  }

  async capture(kind) {
    if (this.active) this.stop();

    if (!window.isSecureContext) {
      this.notify('La capture audio nécessite localhost ou HTTPS', 'err');
      return;
    }
    if (!navigator.mediaDevices) {
      this.notify('Ce navigateur ne permet pas la capture audio', 'err');
      return;
    }

    let stream;
    try {
      if (kind === 'mic') {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
          },
        });
      } else {
        if (!navigator.mediaDevices.getDisplayMedia) {
          this.notify('Capture d\'onglet non supportée — utilise Chrome ou Edge', 'err');
          return;
        }
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { frameRate: 1 },
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: false,
            channelCount: 2,
          },
          selfBrowserSurface: 'exclude',
          systemAudio: 'include',
          surfaceSwitching: 'include',
        });
        if (!stream.getAudioTracks().length) {
          stream.getTracks().forEach((t) => t.stop());
          this.notify('Aucun son partagé. Recommence en cochant « Partager l\'audio ».', 'err');
          return;
        }
        // la vidéo ne sert pas : on la neutralise pour économiser la machine
        stream.getVideoTracks().forEach((t) => (t.enabled = false));
      }
    } catch (err) {
      if (err?.name === 'NotAllowedError') {
        this.notify('Capture annulée', 'ok');
      } else if (err?.name === 'NotSupportedError') {
        this.notify('Capture non supportée par ce navigateur — essaie Chrome ou Edge', 'err');
      } else {
        console.error(err);
        this.notify('Impossible de démarrer la capture', 'err');
      }
      return;
    }

    const track = stream.getAudioTracks()[0];
    const label = kind === 'mic'
      ? 'Micro'
      : (track?.label && !/audio/i.test(track.label) ? track.label : 'Onglet / système');
    const deck = this.booth.decks[this.deckId];
    await deck.startLive(stream, label);
    this.active = { deckId: this.deckId, stream, label };
    this._update();

    this.notify(`Entrée live sur le deck ${this.deckId} · ${label}`, 'ok');
    if (kind !== 'mic' && /system|syst[eè]me/i.test(track?.label || '')) {
      setTimeout(() => {
        this.notify('Son du système : coupe le master ou utilise un onglet pour éviter la boucle', 'err');
      }, 1400);
    }
    this.onStarted?.();
  }

  stop() {
    if (!this.active) return;
    const deck = this.booth.decks[this.active.deckId];
    deck.releaseLive();
    this.active = null;
    this._update();
  }

  _update() {
    const active = this.active;
    if (this.statusEl) {
      if (active) {
        this.statusEl.innerHTML = `Deck <b>${active.deckId}</b> · ${escapeHtml(active.label)} <span class="live-dot"></span>`;
        this.statusEl.classList.add('on');
      } else {
        this.statusEl.textContent = 'Aucune entrée active';
        this.statusEl.classList.remove('on');
      }
    }
    if (this.stopBtn) this.stopBtn.disabled = !active;
    this.deckButtons.forEach((b) => {
      b.disabled = !!active;
      b.setAttribute('aria-pressed', String(b.dataset.liveDeck === this.deckId));
    });
    document.querySelectorAll('.deck').forEach((el) => {
      el.classList.toggle('live-target', !!active && el.dataset.deck === active.deckId);
    });
  }

  open() {
    this._update();
  }
}

function escapeHtml(str = '') {
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
