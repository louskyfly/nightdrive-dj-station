# Nightdrive — DJ Station

Application locale (un seul fichier à lancer) avec trois modules :

1. **Table de mixage** — deux decks CDJ + mixer, réellement fonctionnels (audio Web Audio API).
2. **Mur d'images** — découpe une image sur plusieurs appareils (iPad / téléphones / écrans) connectés au même Wi-Fi.
3. **Soundboard** — pads de sons, bruitages, jingles et ambiances, listes de raccourcis intégrées à la table, import de fichiers.

![Table de mixage](media/booth.jpg)
![Mur d'images](media/wall.jpg)

> Démo en ligne (GitHub Pages) : **https://louskyfly.github.io/nightdrive-dj-station/**
> La table de mixage et l'éditeur du mur fonctionnent directement, y compris la capture audio
> d'un onglet (Chrome / Edge). La diffusion vers d'autres appareils (QR + synchro en direct) a
> besoin du serveur local : clonez le dépôt et lancez `start.bat`.
> Pour Spotify en ligne, ajoutez l'URL Pages dans les *Redirect URIs* de votre app Spotify.

---

## Lancer

Double-cliquez sur **`start.bat`**.

Le navigateur s'ouvre sur `http://localhost:3100`. La fenêtre noire (console) doit rester ouverte : c'est le serveur.
Pour arrêter, fermez la fenêtre ou faites `Ctrl + C`.

> En ligne de commande : `npm start` (ou `node server.js --open`).

> Node.js est requis (https://nodejs.org). Aucune dépendance à installer.

---

## Apprendre à mixer

Bouton **Tuto** en haut à droite : un guide complet en 9 chapitres (démarrer, anatomie du mixer,
préparer un morceau, tempo et phrases, transitions, effets, exercices, erreurs fréquentes, lexique).

Le bouton **Guide interactif** surligne les commandes dans l'application et avance quand vous faites
l'action : charger deux morceaux, lancer, synchroniser, couper les basses, amener le crossfader…
Parfait pour un premier mix guidé pas à pas.

---

## 1. Table de mixage

### Charger de la musique

- Bouton **CHARGER** sur un deck → choisir un fichier.
- **Glisser-déposer** un fichier audio directement sur le deck A ou B.
- Bouton **Bibliothèque** (en haut) → pistes présentes dans le dossier **`music/`**.
  Déposez-y vos MP3 / WAV / FLAC / M4A, puis « Rescanner ».
- Bouton **DÉMO** (au centre du mixer) : génère deux morceaux de house synthétisés, sans fichier.

Formats décodés par le navigateur : MP3, WAV, M4A/AAC, OGG, FLAC (selon navigateur).

### Contrôles

| Élément | Effet |
|---|---|
| **Jog** | Glisser = gratter (scratch) / déplacer la tête de lecture |
| **Play / Cue** | Lecture-pause, point de repère |
| **Tempo** (fader vertical) | Vitesse ±6 / ±10 / ±16 / WIDE % |
| **− / +** sous le tempo | Pitch bend temporaire (comme sur un CDJ) |
| **SYNC** | Aligne la vitesse sur l'autre deck |
| **MASTER** | Deck de référence |
| **IN / OUT / 4 BEAT / RELOOP** | Boucles manuelles et automatiques |
| **Pads HOT CUE A-D** | Appui court : poser / sauter sur un repère |
| **Pads LOOP 1/2, 1, 2, 4** | Boucle de N temps |
| **Waveform** | Cliquer / glisser pour se déplacer dans le morceau |
| **TRIM** | Gain d'entrée du canal |
| **HI / MID / LOW** | Égaliseur 3 bandes (±24 dB) |
| **COLOR** | Filtre : à gauche passe-bas, à droite passe-haut |
| **ECHO** | Delay synchronisé sur le tempo (division choisie dans BEAT FX) |
| **PFL** | Écoute du canal hors crossfader (retour direct) |
| **Faders de canal** | Niveau de chaque deck |
| **CROSSFADER** | SMOOTH (égaliseur de puissance) ou SHARP (coupure franche) |
| **MASTER** | Volume général |
| **FILTER** (master) | Filtre passe-bas / passe-haut sur la sortie master |
| **PHONES** | Visuel (le routage casque n'est pas exposé par le navigateur) |

Raccourcis : `Espace` = play/pause deck A · `Entrée` = cue deck A · `Maj + ↑` = play/pause deck B.

Le BPM est détecté automatiquement à partir de l'audio (analyse d'onsets). Le key affiché est indicatif/décoratif.

### Mixer le son de l'ordinateur (navigateur, Spotify desktop…)

Bouton **Sources** (en haut) → onglet **Entrée live**.

1. Choisis le **Deck A ou B** qui doit accueillir le son.
2. **Choisir un onglet / écran** : dans la fenêtre de partage, sélectionne l'onglet qui joue la musique
   et coche **« Partager l'audio de l'onglet »**.
   Pour une application (Spotify desktop, lecteur…), choisis **Écran entier** + **« Partager le son du système »**.
3. Le deck passe en **LIVE** : le son traverse le TRIM, l'EQ, le filtre, le fader et le crossfader.
   Les contrôles de piste (jog, tempo, pads) sont désactivés, le VU et l'oscilloscope restent actifs.
4. **Arrêter** coupe la capture et rend le deck normal.

**Important** : ne capture pas le son du système si Nightdrive joue sur les mêmes enceintes, sinon le son
capturé repart en boucle. La capture d'un **onglet** (Spotify Web, YouTube, Deezer…) est la plus sûre.
La capture audio exige une page en `localhost` ou en HTTPS (Chrome / Edge). Un **micro** est aussi disponible.

### Spotify

Bouton **Sources** → onglet **Spotify**.

1. Crée une application sur https://developer.spotify.com/dashboard (**Create app**).
2. Dans *Redirect URIs*, ajoute exactement l'URL affichée (ex. `http://localhost:3100/`).
   Sur la démo GitHub Pages, ajoute `https://louskyfly.github.io/nightdrive-dj-station/`.
3. Dans *Users*, ajoute ton compte Spotify, puis copie le **Client ID** dans l'app.
4. **Connecter Spotify** → autorise l'accès. L'app affiche le morceau en cours, l'appareil actif et permet
   lecture/pause, précédent, suivant.

Le contrôle de lecture nécessite **Spotify Premium** (limite de l'API Spotify). L'app ne reçoit pas le flux
audio : pour **mixer** la musique Spotify, utilise la capture d'onglet / du système ci-dessus — c'est le bouton
« Capturer l'audio Spotify ».

---

## 2. Mur d'images (multi-appareils)

> Au premier lancement, un visuel de démonstration et trois appareils (iPad, téléphone, écran)
> sont déjà en place pour montrer le principe. Le bouton **Visuel de démo** les recharge à tout moment.

1. **Image source** : glissez une image (JPG/PNG/WEBP/GIF) ou cliquez « Choisir un fichier ».
2. **Appareils** : ajoutez des iPad, téléphones ou écrans.
3. **Placement** : glissez les tuiles sur la scène, redimensionnez avec la poignée en bas à droite.
   Les boutons **Rangée / Grille / Colonne / Mosaïque** recalculent automatiquement une disposition propre,
   en respectant le format réel de chaque appareil (iPad 4:3, téléphone 9:19.5, écran 16:9).
4. **Diffusion** :
   - bouton **QR** d'un appareil → scanner avec l'appareil (même Wi-Fi). L'écran s'ouvre en plein écran et suit
     les modifications en direct.
   - **↗** ouvre l'écran dans un nouvel onglet de cette machine.
   - **Ouvrir les aperçus** ouvre toutes les fenêtres (autoriser les pop-ups).
   - **Plein écran** montre la composition complète (mur entier) — utile pour vérifier avant de brancher.
5. **Découpe / Dupliquée** : découpe l'image par appareil, ou affiche l'image entière sur chacun.

Sur un iPad/iPhone : ouvrez le lien, puis *Partager → Sur l'écran d'accueil* pour un affichage plein écran,
et *Réglages → Affichage → Verrouillage auto → Jamais* pour que l'écran reste allumé
(l'API Wake Lock est demandée quand elle est disponible).

Le serveur doit tourner sur une machine du même réseau. L'adresse LAN est indiquée dans la console
(`http://192.168.x.x:3100`). Un pare-feu Windows peut demander d'autoriser Node.js : acceptez pour les réseaux privés.

La scène est sauvegardée dans le navigateur et diffusée aux écrans via le serveur.

---

## 3. Soundboard

Onglet **Soundboard** (le troisième, icône de pads).

### Pads et listes

- Grille de grands pads tactiles : nom, couleur, icône, volume, boucle, synchronisation BPM.
- **9 listes** fournies : Moment DJ, Transitions, Boucles, Ambiance, Effets, Jingles, Percussions, Foule, Humour.
- **Listes** pour ajouter, renommer, supprimer et réordonner les listes.
- **Éditer** pour ouvrir un pad : nom, couleur, icône, volume, liste, position, boucle,
  SYNC BPM, changer ou importer le son, supprimer.
- En mode édition, les flèches ‹ › déplacent un pad dans la liste.
- Tout est sauvegardé automatiquement (configuration dans le navigateur, fichiers importés en IndexedDB).

### Raccourcis intégrés à la table

Sous les deux decks et le mixer, la barre **LISTES** fait partie de la table : tout tient dans
l'écran, sans chevauchement ni défilement sur un écran de bureau ou un iPad paysage.

- Les **listes** défilent d'un clic : Moment DJ, Transitions, Boucles…
- **+** crée une nouvelle liste, **⋯** ouvre la gestion (renommer, ordre, supprimer).
- Les 8 premiers pads de la liste active restent affichés ; chaque pad porte son numéro et les
  touches **`1`–`8`** le déclenchent.
- L'icône livre ouvre la librairie ; le volume et **Stop All** sont juste à côté.

### Librairie libre de droit

Bouton **Librairie** en haut du soundboard (ou icône livre dans la barre LISTES) :
recherche, filtres par catégorie, préécoute ▶, puis **Ajouter** pour poser le son sur la liste active.
Tous les sons fournis sont **libres de droit** : enregistrements réels sous **licence CC0 1.0**
(Freesound), plus les jingles originaux Nightdrive. Aucun sample commercial.
Crédits détaillés (auteur + lien Freesound) : [`public/assets/sounds/CREDITS.md`](public/assets/sounds/CREDITS.md).

34 sons fournis :

- **Transitions** : riser, downlifter, impact, countdown, reverse cymbal, sub drop, vinyl stop, tape stop
- **Boucles** : kick, beat EDM et percussions à 124 BPM — elles suivent le BPM du deck maître
  en direct, et se lancent sur le prochain temps avec **Sur le temps**.
- **Effets** : laser, zap, sirène, air horn, rewind
- **Jingles** : deux jingles, stab
- **Ambiances** : club, pluie, rue (bouclables)
- **Percussions** : clap, snare roll, tom, cowbell, crash, snare build
- **Foule** : applaudissements, cri de joie, chant
- **Humour** : trombone triste, boing, scratch

Préécoute (▶ sur un pad ou dans la librairie), lecture en boucle (∞), plusieurs sons simultanément.
Pour les boucles, **SYNC BPM** (dans l'éditeur) cale la vitesse sur le deck maître, et les
boucles déjà lancées suivent les changements de tempo. Le bouton **Sur le temps** (soundboard)
déclenche les boucles synchronisées au prochain temps du deck, pour un départ propre en mix.

### Importer ses sons

**Librairie → Importer un son** (ou **Importer** dans l'éditeur d'un pad).
MP3, WAV, M4A, OGG selon le navigateur ; 25 Mo max. Les fichiers restent sur l'appareil
(IndexedDB) et sont rechargés au prochain lancement. Le nom, la couleur, l'icône, le volume et
la liste se règlent dans l'éditeur ; « Changer » remplace le son d'un pad.

### Mixer les sons avec la musique

Le bus du soundboard est branché sur le **master** de la table : les sons sont mixés avec les
decks sans couper ni interrompre la musique. Le limiteur protège la sortie.

- **STOP ALL** coupe tous les pads, au choix net ou en fondu.
- **VOL** règle le volume général du soundboard (chaque pad a aussi son propre volume).
- Les 8 pads de la barre LISTES se déclenchent au clic ou avec les touches `1`–`8`.

> L'audio web démarre après un geste (un clic sur un pad suffit). Les sons importés sont liés
> au navigateur et à l'adresse de l'application.

---

## Structure

```
table de mixage/
├─ start.bat          lancement Windows
├─ server.js          serveur local (fichiers + synchro SSE)
├─ music/             vos fichiers audio
├─ data/              images importées
├─ tools/             générateurs (logo, sons du soundboard)
├─ public/
│  ├─ assets/brand/   logo, favicon, icônes d'application
│  ├─ assets/sounds/  sons libres de droit du soundboard + CREDITS.md
│  ├─ index.html      table de mixage + mur + soundboard
│  ├─ screen.html     écran récepteur (un par appareil)
│  ├─ css/
│  └─ js/             audio, decks, mixer, mur, soundboard, rendu
```

## Notes techniques

- Audio : Web Audio API, décodage local, aucun envoi sur le réseau. Latence réglée sur `interactive`.
- Les fichiers audio ne quittent jamais la machine.
- Le mur diffuse via le serveur local (SSE + images servies en HTTP), sans service externe.
- Testé pour Chrome / Edge / Safari récents.
