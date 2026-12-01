/* Tutoriel — guide de la table de mixage + visite guidée interactive */

const CHAPTERS = [
  {
    id: 'start',
    title: 'Démarrer en 2 minutes',
    short: 'Démarrer',
    body: `
      <p class="lead">Objectif : enchaîner deux morceaux sans que la couture s'entende. Tout se joue avec
      deux decks (A et B) et le mixer au centre.</p>

      <ol class="tuto-steps">
        <li><b>Charge deux morceaux.</b> Le bouton <kbd>DÉMO</kbd> génère deux house tracks prêtes à l'emploi.
        Sinon : <kbd>CHARGER</kbd>, glisser-déposer un fichier, ou <kbd>Bibliothèque</kbd> (dossier <code>music/</code>).</li>
        <li><b>Règle les niveaux.</b> Faders de canal vers 80 %, TRIM au centre, MASTER vers −6 dB.
        Les VU doivent rester dans le vert / jaune, jamais rouges en continu.</li>
        <li><b>Lance le deck A</b> avec <kbd>PLAY</kbd>. C'est le morceau que le public entend.</li>
        <li><b>Prépare le deck B.</b> Charge un morceau, clique <kbd>SYNC</kbd> sur B pour aligner le tempo,
        puis lance B.</li>
        <li><b>Fais la transition.</b> Baisse les <b>LOW</b> de B, amène le crossfader vers B, puis remets
        les basses de B et baisse celles de A.</li>
      </ol>

      <div class="tuto-note">
        <b>La règle d'or :</b> les niveaux d'abord, les effets ensuite. Un kick qui sature ne se rattrape
        pas avec l'EQ.
      </div>

      <button class="btn primary" data-action="guide">Lancer le guide interactif →</button>
      <p class="tuto-hint">Le guide surligne les commandes et avance quand tu fais l'action.</p>
    `,
  },
  {
    id: 'anatomy',
    title: 'Anatomie d\'une table de mixage',
    short: 'Les contrôles',
    body: `
      <p class="lead">Une table de mixage reçoit plusieurs sources, ajuste leur niveau et leur timbre,
      puis envoie la somme vers la sonorisation. Elle permet aussi d'écouter une source au casque avant
      de la diffuser.</p>

      <div class="signal">
        <span>Morceau</span><i>→</i><span>TRIM</span><i>→</i><span>EQ / FILTRE</span><i>→</i>
        <span>FADER</span><i>→</i><span>CROSSFADER</span><i>→</i><span>MASTER</span><i>→</i><span>Enceintes</span>
      </div>

      <h3>Les commandes essentielles</h3>
      <div class="tuto-table">
        <table>
          <thead><tr><th>Commande</th><th>À quoi elle sert</th><th>Réglage de départ</th></tr></thead>
          <tbody>
            <tr><td><b>TRIM</b> (gain)</td><td>Règle le niveau qui entre dans le canal. C'est le réglage le plus important.</td><td>Mètre du canal autour de 0 dB</td></tr>
            <tr><td><b>HI / MID / LOW</b></td><td>Égaliseur 3 bandes. Sert à faire de la place à l'autre morceau, pas à « améliorer » le son.</td><td>Au centre (0 dB)</td></tr>
            <tr><td><b>COLOR</b> (filtre)</td><td>Passe-bas à gauche, passe-haut à droite. Effet de transition, pas correctif.</td><td>Au centre (OFF)</td></tr>
            <tr><td><b>ECHO</b></td><td>Delay synchronisé sur le tempo. Sert à sortir un morceau en douceur.</td><td>Éteint</td></tr>
            <tr><td><b>PFL</b></td><td>Écoute du canal indépendamment du crossfader (casque sur une vraie table).</td><td>Éteint</td></tr>
            <tr><td><b>Fader de canal</b></td><td>Niveau du morceau dans le mix.</td><td>80 %, jamais à fond en permanence</td></tr>
            <tr><td><b>CROSSFADER</b></td><td>Balance A ↔ B. Au centre, les deux canaux passent.</td><td>Centre</td></tr>
            <tr><td><b>MASTER</b></td><td>Volume envoyé aux enceintes.</td><td>Assez bas pour garder de la marge</td></tr>
          </tbody>
        </table>
      </div>

      <h3>Les VU-mètres</h3>
      <p>Le vert est confortable, le jaune annonce la limite, le rouge sature. Un bon mix vit dans le vert
      avec des pointes dans le jaune. Si le rouge s'allume en continu, baisse le TRIM ou le fader — pas le master.</p>

      <div class="tuto-warn">
        <b>Piège classique :</b> monter le master pour compenser un canal trop faible. Tu ajoutes du bruit
        et tu perds toute marge pour la suite du set.
      </div>
    `,
  },
  {
    id: 'prepare',
    title: 'Préparer un morceau',
    short: 'Préparer',
    body: `
      <p class="lead">Un bon mix commence avant le play : niveau, point de départ, tempo et repères.</p>

      <h3>1. Régler le gain</h3>
      <p>Lance le morceau, regarde son mètre de canal, puis ajuste le <b>TRIM</b> pour viser 0 dB
      (pointe à +3 dB maximum). Fais-le pour chaque morceau : deux fichiers n'ont jamais le même niveau.</p>

      <h3>2. Placer un point de départ</h3>
      <p>Sur un CDJ, on place un <b>cue</b> sur le premier kick ou sur le début d'une phrase.
      Ici : navigue dans la waveform jusqu'au bon endroit, puis <kbd>CUE</kbd> mémorise le point.
      Les pads <b>HOT CUE</b> servent aux repères suivants (drop, break…).</p>

      <h3>3. Vérifier le tempo et la tonalité</h3>
      <p>Le BPM s'affiche sur l'écran du deck. Le <b>SYNC</b> aligne la vitesse sur l'autre deck ;
      le bouton <b>MASTER</b> désigne la référence. Deux morceaux dans des tonalités proches (le « key »)
      sonnent mieux ensemble.</p>

      <h3>4. Garder de la marge</h3>
      <p>Un master à −6 dB laisse de la place pour les kicks, les effets et les transitions.
      Si tu es déjà dans le rouge au repos, tu n'as plus nulle part où aller.</p>

      <div class="tuto-note">
        <b>À faire à chaque morceau :</b> TRIM → cue → tempo. Trois gestes, dix secondes, et la moitié du
        travail est faite.
      </div>
    `,
  },
  {
    id: 'beatmatch',
    title: 'Battre le tempo',
    short: 'Tempo & phrases',
    body: `
      <p class="lead">Deux morceaux qui jouent ensemble doivent avoir le même tempo <em>et</em> être
      alignés sur la même mesure. Le tempo, c'est le BPM ; l'alignement, c'est la phrase.</p>

      <h3>Le vocabulaire rythmique</h3>
      <ul class="tuto-list">
        <li><b>Beat</b> : un temps (le kick).</li>
        <li><b>Barre / mesure</b> : 4 temps.</li>
        <li><b>Phrase</b> : 8 ou 16 mesures, souvent 32 temps. C'est l'unité des changements
        (arrivée d'une nappe, d'un break, d'un drop).</li>
      </ul>
      <p>On lance une transition au début d'une phrase : le « 1 ». C'est ce qui donne l'impression
      que les morceaux ont été faits pour se rencontrer.</p>

      <h3>Le SYNC</h3>
      <p><kbd>SYNC</kbd> ajuste la vitesse du deck sur l'autre. C'est rapide et efficace, mais il faut
      quand même caler le départ sur le « 1 » : le SYNC ne replace pas le morceau au bon endroit.</p>

      <h3>À la main</h3>
      <ol class="tuto-steps">
        <li>Écoute le morceau A et compte « 1, 2, 3, 4 ».</li>
        <li>Lance B au début d'une mesure, au casque, et écoute les deux kicks ensemble.</li>
        <li>Trop rapide ? Baisse le fader de tempo du deck B. Trop lent ? Monte-le.</li>
        <li>Pour un petit ajustement sans bouger la vitesse : <kbd>−</kbd> / <kbd>+</kbd> sous le tempo
        (pitch bend).</li>
        <li>Quand ça ne « double » plus, ramène B dans le mix.</li>
      </ol>

      <div class="tuto-note">
        <b>Exercice :</b> mixe deux morceaux sans SYNC, uniquement au tempo et au pitch bend.
        C'est le geste qui fait la différence en club.
      </div>
    `,
  },
  {
    id: 'transitions',
    title: 'Les transitions',
    short: 'Transitions',
    body: `
      <p class="lead">Une transition, c'est faire entrer B pendant que A sort. Quatre recettes suffisent
      pour 90 % des situations.</p>

      <div class="tuto-recipe">
        <h4>1. Le fondu EQ — 16 mesures</h4>
        <ol class="tuto-steps">
          <li>B est calé, Basses de B coupées (<b>LOW</b> à fond à gauche).</li>
          <li>Lance B sur le « 1 », fader de B à 80 %.</li>
          <li>Amène doucement le crossfader vers B sur 8 mesures.</li>
          <li>Échange les basses : remets celles de B, coupe celles de A.</li>
          <li>Baisse le fader de A, puis coupe A.</li>
        </ol>
      </div>

      <div class="tuto-recipe">
        <h4>2. La coupe sèche — sur le « 1 »</h4>
        <ol class="tuto-steps">
          <li>B est prêt, calé, fader ouvert, basses coupées.</li>
          <li>Compte la phrase de A… 3, 2, 1.</li>
          <li>Au « 1 », bascule le crossfader d'un coup et remets les basses de B.</li>
        </ol>
      </div>

      <div class="tuto-recipe">
        <h4>3. L'echo out</h4>
        <ol class="tuto-steps">
          <li>Sur la fin de phrase de A, active <b>ECHO</b> sur le canal A.</li>
          <li>Baisse le fader de A : le delay continue seul.</li>
          <li>Lance B sur le « 1 » suivant et coupe l'echo.</li>
        </ol>
      </div>

      <div class="tuto-recipe">
        <h4>4. La boucle</h4>
        <ol class="tuto-steps">
          <li>Pose une boucle de 4 temps sur A (<kbd>4 BEAT</kbd>) juste avant un break.</li>
          <li>Lance B et fais ta transition pendant que A tourne en boucle.</li>
          <li>Relâche la boucle (<kbd>RELOOP</kbd>) ou coupe A.</li>
        </ol>
      </div>

      <div class="tuto-warn">
        <b>Le public entend les basses avant tout.</b> Deux kicks qui jouent en même temps, c'est le
        brouillard garanti : une seule piste doit avoir ses basses à la fois.
      </div>
    `,
  },
  {
    id: 'fx',
    title: 'Effets & énergie',
    short: 'Effets',
    body: `
      <p class="lead">Les effets ne sauvent pas un mauvais mix ; ils soulignent un bon moment.</p>

      <h3>L'EQ comme outil d'arrangement</h3>
      <ul class="tuto-list">
        <li><b>Couper les LOW</b> : la base de toute transition.</li>
        <li><b>Baisser les HI</b> : adoucit un morceau qui siffle ou masque une voix.</li>
        <li><b>MID</b> : la zone des voix et des nappes, à utiliser avec parcimonie.</li>
      </ul>

      <h3>Le filtre COLOR</h3>
      <p>Un passage passe-bas donne l'impression d'entrer dans le morceau ; un passe-haut le fait
      décoller ou sortir. Utilise-le sur 4 à 8 temps, pas en permanence.</p>

      <h3>L'ECHO</h3>
      <p>Parfait pour finir une phrase, sortir un morceau ou remplir un silence. Choisis la division
      (<b>BEAT FX</b> : 1/4, 1/2, 3/4, 1) et coupe-le avant que ça ne devienne une bouillie.</p>

      <h3>Boucles et hot cues</h3>
      <p>Une boucle de 4 temps permet de préparer l'entrée suivante ou de rallonger un passage.
      Les hot cues servent à sauter directement sur un drop ou à revenir sur un point précis.</p>

      <div class="tuto-note">
        <b>Moins d'effets = plus d'impact.</b> Un seul effet bien placé sur le « 1 » fait plus d'effet
        que trois effets en même temps.
      </div>
    `,
  },
  {
    id: 'drills',
    title: 'Exercices',
    short: 'Exercices',
    body: `
      <p class="lead">La théorie ne suffit pas. Voici quatre séances courtes, à faire dans l'ordre.</p>

      <div class="tuto-recipe">
        <h4>1. Deux morceaux, cinq transitions — 15 min</h4>
        <p>Charge deux morceaux, enchaîne A → B → A → B → A. À chaque passage : basses coupées,
        crossfader, échange des basses. Objectif : zéro trou, zéro double kick.</p>
      </div>

      <div class="tuto-recipe">
        <h4>2. Sans SYNC — 15 min</h4>
        <p>Désactive le SYNC et cale les morceaux à l'oreille avec le fader de tempo et le pitch bend.
        Compte les phrases à voix haute. C'est difficile au début, puis ça devient un réflexe.</p>
      </div>

      <div class="tuto-recipe">
        <h4>3. Coupe sur le « 1 » — 10 min</h4>
        <p>Dix transitions sèches, uniquement sur le premier temps d'une phrase. Si tu hésites, tu
        attends la phrase suivante. La précision avant la vitesse.</p>
      </div>

      <div class="tuto-recipe">
        <h4>4. Sortie en echo — 5 min</h4>
        <p>Cinq fins de morceau : active ECHO, baisse le fader, laisse le delay, lance le suivant.
        Objectif : une sortie propre, sans silence brutal.</p>
      </div>

      <div class="tuto-note">
        <b>Routine :</b> 20 minutes par jour valent mieux que trois heures une fois par mois.
        Enregistre-toi de temps en temps : c'est le meilleur professeur.
      </div>
    `,
  },
  {
    id: 'mistakes',
    title: 'Les erreurs fréquentes',
    short: 'Erreurs',
    body: `
      <p class="lead">Les mêmes erreurs reviennent chez presque tous les débutants. Les corriger
      transforme immédiatement un mix.</p>

      <div class="tuto-table">
        <table>
          <thead><tr><th>Erreur</th><th>Pourquoi c'est un problème</th><th>La correction</th></tr></thead>
          <tbody>
            <tr><td>Tout dans le rouge</td><td>Le son sature et fatigue l'oreille.</td><td>Baisser les TRIM, garder le master vers −6 dB.</td></tr>
            <tr><td>Monter l'EQ au lieu de couper</td><td>On empile les fréquences et on perd la clarté.</td><td>Couper chez l'un ce qu'on veut entendre chez l'autre.</td></tr>
            <tr><td>Mixer avec les deux faders à fond</td><td>Deux morceaux au maximum, c'est le double de volume.</td><td>Un seul canal fort à la fois.</td></tr>
            <tr><td>Pas de phrase</td><td>La transition tombe au milieu d'une mesure.</td><td>Compter 8/16 mesures et lancer sur le « 1 ».</td></tr>
            <tr><td>Trop d'effets</td><td>Le public ne sait plus où est le tempo.</td><td>Un effet, un moment, puis on le coupe.</td></tr>
            <tr><td>Casque trop fort</td><td>L'oreille se fatigue et on mixe faux.</td><td>Baisser le casque, faire des pauses.</td></tr>
            <tr><td>Changer de morceau trop vite</td><td>On ne laisse pas le morceau respirer.</td><td>Laisser au moins 32 temps entre deux actions.</td></tr>
          </tbody>
        </table>
      </div>
    `,
  },
  {
    id: 'glossary',
    title: 'Lexique',
    short: 'Lexique',
    body: `
      <dl class="tuto-lex">
        <dt>BPM</dt><dd>Battements par minute. 120–130 pour la house, 140+ pour la techno.</dd>
        <dt>Beat / temps</dt><dd>Unité de base, le kick. 4 temps = 1 mesure.</dd>
        <dt>Phrase</dt><dd>Groupe de 8 ou 16 mesures. L'unité naturelle des transitions.</dd>
        <dt>Cue</dt><dd>Point de départ mémorisé. Le bouton CUE place ou rappelle ce point.</dd>
        <dt>Hot cue</dt><dd>Repère supplémentaire (drop, break, vocal) déclenché par un pad.</dd>
        <dt>Trim / gain</dt><dd>Niveau d'entrée du canal, avant l'EQ et le fader.</dd>
        <dt>PFL</dt><dd>Pre-Fader Listen : écouter le canal avant le fader (casque).</dd>
        <dt>Headroom</dt><dd>Marge avant la saturation. On la garde en ne montant pas tout à fond.</dd>
        <dt>Clipping</dt><dd>Saturation numérique : le son « casse ». Le rouge sur les VU.</dd>
        <dt>EQ</dt><dd>Égaliseur : HI, MID, LOW. Sert à faire de la place.</dd>
        <dt>Crossfader</dt><dd>Balance entre le canal A et le canal B.</dd>
        <dt>Loop</dt><dd>Boucle de quelques temps pour rallonger un passage.</dd>
        <dt>Drop</dt><dd>Moment fort où la basse et le rythme reviennent.</dd>
        <dt>Breakdown</dt><dd>Passage sans kick, souvent avant un drop.</dd>
        <dt>Sync</dt><dd>Alignement automatique du tempo sur l'autre deck.</dd>
        <dt>Pitch bend</dt><dd>Petit ajustement temporaire de vitesse pour recaler deux morceaux.</dd>
      </dl>
    `,
  },
];

const TOUR = [
  {
    target: '#btnDemo',
    text: 'Bienvenue ! On va faire ton premier mix. Clique sur DÉMO : deux morceaux sont générés et chargés sur A et B. (Tu peux aussi charger tes propres fichiers.)',
    cond: (booth) => !!booth.decks.A.buffer && !!booth.decks.B.buffer,
  },
  {
    target: '.deck[data-deck="A"] .js-play',
    text: 'Le deck A est prêt. Appuie sur PLAY : c\'est le morceau que le public entend.',
    cond: (booth) => booth.decks.A.playing,
  },
  {
    target: '.deck[data-deck="B"] .js-sync',
    text: 'Sur le deck B, clique SYNC pour aligner sa vitesse sur celle du deck A.',
    cond: (booth) => Math.abs(booth.decks.B.pitchPercent) > 0.2,
  },
  {
    target: '.deck[data-deck="B"] .js-play',
    text: 'Lance le deck B. Les deux morceaux tournent maintenant au même tempo, mais seul A est entendu si le crossfader est à gauche.',
    cond: (booth) => booth.decks.B.playing,
  },
  {
    target: '.strip[data-ch="B"] [data-knob="low"]',
    text: 'Coupe les basses du deck B : glisse le bouton LOW vers le bas jusqu\'à OFF environ. Sinon, deux kicks vont se superposer.',
    cond: (booth) => (booth.knobRefs['B.low']?.get() ?? 0.5) < 0.35,
  },
  {
    target: '.hfader[data-fader="cross"]',
    text: 'Amène doucement le crossfader vers B. Le morceau B entre, sans ses basses pour l\'instant.',
    cond: (booth) => booth.crossVal > 0.78,
  },
  {
    target: '.strip[data-ch="B"] [data-knob="low"]',
    text: 'Remets les LOW de B au centre : la basse de B prend le relais.',
    cond: (booth) => (booth.knobRefs['B.low']?.get() ?? 0.5) > 0.45,
  },
  {
    target: '.strip[data-ch="A"] [data-knob="low"]',
    text: 'Et coupe les LOW de A : les basses passent officiellement de A à B. C\'est ça, une transition EQ.',
    cond: (booth) => (booth.knobRefs['A.low']?.get() ?? 0.5) < 0.35,
  },
  {
    target: '#btnTuto',
    text: 'Bravo, ton premier mix est fait ! Ouvre le tuto pour apprendre les autres transitions, le beatmatch à la main et les exercices.',
    cond: null,
    last: true,
  },
];

export class Tuto {
  constructor({ booth, notify, onBooth }) {
    this.booth = booth;
    this.notify = notify || (() => {});
    this.onBooth = onBooth || (() => {});
    this.chapter = 'start';
    this.tour = null;
    this.tourIndex = 0;
    this._timer = null;
    this._positionRaf = 0;

    this.el = {
      overlay: document.getElementById('tuto'),
      nav: document.getElementById('tutoNav'),
      content: document.getElementById('tutoContent'),
      guide: document.getElementById('tutoGuide'),
      close: document.getElementById('tutoClose'),
      close2: document.getElementById('tutoClose2'),
      tour: document.getElementById('tour'),
      spot: document.getElementById('tourSpot'),
      bubble: document.getElementById('tourBubble'),
      step: document.getElementById('tourStep'),
      text: document.getElementById('tourText'),
      next: document.getElementById('tourNext'),
      quit: document.getElementById('tourQuit'),
    };

    this._renderNav();
    this._wire();
    this._renderChapter('start');
  }

  _renderNav() {
    if (!this.el.nav) return;
    this.el.nav.innerHTML = CHAPTERS.map((c, i) => `
      <button class="tuto-nav-btn" type="button" data-chapter="${c.id}">
        <span>${String(i + 1).padStart(2, '0')}</span>${c.short}
      </button>`).join('');
    this.el.nav.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-chapter]');
      if (!btn) return;
      this._renderChapter(btn.dataset.chapter);
    });
  }

  _renderChapter(id) {
    const chapter = CHAPTERS.find((c) => c.id === id) || CHAPTERS[0];
    this.chapter = chapter.id;
    const index = CHAPTERS.indexOf(chapter) + 1;
    if (this.el.content) {
      this.el.content.innerHTML =
        `<div class="tuto-kicker">CHAPITRE ${String(index).padStart(2, '0')}</div>` +
        `<h2>${chapter.title}</h2>` +
        chapter.body;
    }
    this.el.nav?.querySelectorAll('[data-chapter]').forEach((b) => {
      b.classList.toggle('active', b.dataset.chapter === chapter.id);
    });
    this.el.content?.scrollTo({ top: 0 });
  }

  _wire() {
    this.el.close?.addEventListener('click', () => this.close());
    this.el.close2?.addEventListener('click', () => this.close());
    this.el.guide?.addEventListener('click', () => this.startGuide());
    this.el.quit?.addEventListener('click', () => this.stopGuide());
    this.el.next?.addEventListener('click', () => this._next(true));
    this.el.content?.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-action="guide"]')) this.startGuide();
    });
    window.addEventListener('resize', () => this._placeSpot());
    window.addEventListener('scroll', () => this._placeSpot(), true);
    window.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      if (this.tour) {
        this.stopGuide();
      } else if (!this.el.overlay?.classList.contains('hidden')) {
        this.close();
      }
    });
  }

  open(chapter = this.chapter) {
    if (this.tour) this.stopGuide();
    this.el.overlay?.classList.remove('hidden');
    this.el.overlay?.setAttribute('aria-hidden', 'false');
    this._renderChapter(chapter);
  }

  close() {
    this.el.overlay?.classList.add('hidden');
    this.el.overlay?.setAttribute('aria-hidden', 'true');
  }

  /* ------------------------- guide interactif ---------------------- */

  startGuide() {
    this.close();
    this.onBooth();
    this.tour = true;
    this.tourIndex = 0;
    this.el.tour?.classList.remove('hidden');
    setTimeout(() => this._showStep(), 350);
  }

  stopGuide() {
    this.tour = false;
    clearInterval(this._timer);
    this._timer = null;
    document.querySelectorAll('.tuto-target').forEach((el) => el.classList.remove('tuto-target'));
    this.el.tour?.classList.add('hidden');
    this._clearTarget();
  }

  _showStep() {
    if (!this.tour) return;
    clearInterval(this._timer);
    const step = TOUR[this.tourIndex];
    if (!step) {
      this._finish();
      return;
    }
    const target = document.querySelector(step.target);
    if (!target) {
      this._next(true);
      return;
    }

    document.querySelectorAll('.tuto-target').forEach((el) => el.classList.remove('tuto-target'));
    document.querySelectorAll('.tuto-dim-target').forEach((el) => el.classList.remove('tuto-dim-target'));
    target.classList.add('tuto-target');
    target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });

    if (this.el.step) this.el.step.textContent = `Étape ${this.tourIndex + 1} / ${TOUR.length}`;
    if (this.el.text) this.el.text.textContent = step.text;
    if (this.el.next) this.el.next.textContent = step.last ? 'Terminer' : 'Suivant';
    this.el.tour?.classList.remove('hidden');
    this.el.bubble?.classList.remove('check');

    setTimeout(() => this._placeSpot(), 300);
    const started = Date.now();
    this._timer = setInterval(() => {
      if (!this.tour) return;
      if (!step.cond || Date.now() - started < 1100) return;
      let ok = false;
      try {
        ok = step.cond(this.booth);
      } catch {
        ok = false;
      }
      if (ok) {
        this.el.bubble?.classList.add('check');
        clearInterval(this._timer);
        setTimeout(() => this._next(), 650);
      }
    }, 320);
  }

  _next(manual = false) {
    if (!this.tour) return;
    clearInterval(this._timer);
    this._timer = null;
    this.tourIndex++;
    if (this.tourIndex >= TOUR.length) {
      this._finish();
      return;
    }
    this._showStep();
  }

  _finish() {
    this.stopGuide();
    this.notify('Premier mix terminé — ouvre le tuto pour la suite', 'ok');
    this.open('transitions');
  }

  _placeSpot() {
    if (!this.tour) return;
    const target = document.querySelector('.tuto-target');
    if (!target) return;
    const r = target.getBoundingClientRect();
    const pad = 6;
    const spot = this.el.spot;
    const bubble = this.el.bubble;
    if (!spot || !bubble) return;
    spot.style.left = Math.round(r.left - pad) + 'px';
    spot.style.top = Math.round(r.top - pad) + 'px';
    spot.style.width = Math.round(r.width + pad * 2) + 'px';
    spot.style.height = Math.round(r.height + pad * 2) + 'px';

    const bw = Math.min(330, window.innerWidth - 24);
    bubble.style.width = bw + 'px';
    const bh = bubble.offsetHeight || 150;
    let left = r.left + r.width / 2 - bw / 2;
    left = Math.max(12, Math.min(window.innerWidth - bw - 12, left));
    let top = r.bottom + 14;
    if (top + bh > window.innerHeight - 12) top = r.top - bh - 14;
    if (top < 12) top = Math.min(window.innerHeight - bh - 12, r.bottom + 14);
    bubble.style.left = Math.round(left) + 'px';
    bubble.style.top = Math.round(top) + 'px';
  }

  _clearTarget() {
    if (this.el.spot) {
      this.el.spot.style.width = '0px';
      this.el.spot.style.height = '0px';
    }
  }
}
