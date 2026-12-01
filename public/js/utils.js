/* Utilitaires partagés — DJ Station */

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const lerp = (a, b, t) => a + (b - a) * t;

export function uid(prefix = 'id') {
  return prefix + '-' + Math.random().toString(36).slice(2, 9);
}

export function debounce(fn, ms = 120) {
  let t = 0;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export function fmtTime(sec, showTenths = false) {
  if (!isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const base = m + ':' + String(s).padStart(2, '0');
  if (!showTenths) return base;
  return base + '.' + Math.floor((sec % 1) * 10);
}

export function fmtSize(bytes) {
  if (!bytes) return '0 Ko';
  const units = ['o', 'Ko', 'Mo', 'Go'];
  let i = 0;
  let n = bytes;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return (n >= 10 ? Math.round(n) : n.toFixed(1)) + ' ' + units[i];
}

export function fitRect(iw, ih, W, H, mode = 'cover') {
  if (!iw || !ih) return { x: 0, y: 0, w: W, h: H };
  const s = mode === 'contain' ? Math.min(W / iw, H / ih) : Math.max(W / iw, H / ih);
  const w = iw * s;
  const h = ih * s;
  return { x: (W - w) / 2, y: (H - h) / 2, w, h };
}

export const DEVICE_TYPES = {
  ipad: { label: 'iPad', w: 1024, h: 768, aspect: 1024 / 768, icon: 'ipad' },
  phone: { label: 'Téléphone', w: 1179, h: 2556, aspect: 1179 / 2556, icon: 'phone' },
  screen: { label: 'Écran', w: 1920, h: 1080, aspect: 1920 / 1080, icon: 'screen' },
};

export function deviceAspect(dev) {
  return DEVICE_TYPES[dev.type]?.aspect || 16 / 9;
}

/* ------------------------------------------------------------------ */
/* Waveform                                                            */
/* ------------------------------------------------------------------ */

export function computePeaks(buffer, buckets = 2400) {
  const chans = [];
  for (let c = 0; c < Math.min(2, buffer.numberOfChannels); c++) chans.push(buffer.getChannelData(c));
  const len = chans[0].length;
  const step = Math.max(1, Math.floor(len / buckets));
  const peaks = new Float32Array(buckets);
  let max = 0;
  for (let i = 0; i < buckets; i++) {
    const start = i * step;
    const end = Math.min(len, start + step);
    let m = 0;
    for (let j = start; j < end; j += 3) {
      for (const c of chans) {
        const v = c[j] < 0 ? -c[j] : c[j];
        if (v > m) m = v;
      }
    }
    peaks[i] = m;
    if (m > max) max = m;
  }
  if (max > 0) {
    const inv = 1 / max;
    for (let i = 0; i < buckets; i++) peaks[i] = Math.pow(peaks[i] * inv, 0.72);
  }
  return peaks;
}

/* ------------------------------------------------------------------ */
/* Analyse de tempo (autocorrélation d'onsets)                         */
/* ------------------------------------------------------------------ */

export function analyzeBpm(buffer) {
  try {
    const sr = buffer.sampleRate;
    const data = buffer.getChannelData(0);
    const maxSamples = Math.min(data.length, Math.floor(sr * 75));
    const block = 512;
    const n = Math.floor(maxSamples / block);
    if (n < 256) return 0;

    const env = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      const off = i * block;
      for (let j = 0; j < block; j += 2) {
        const v = data[off + j];
        sum += v * v;
      }
      env[i] = Math.sqrt(sum / (block / 2));
    }

    const onset = new Float32Array(n);
    const smooth = 3;
    for (let i = 1; i < n; i++) {
      const prev = env[i - 1];
      const d = env[i] - prev;
      onset[i] = d > 0 ? d : 0;
    }
    // lissage
    for (let pass = 0; pass < smooth; pass++) {
      for (let i = n - 2; i > 0; i--) onset[i] = (onset[i] + onset[i - 1]) * 0.5;
    }

    const fps = sr / block;
    let best = { bpm: 0, score: -1, lag: 0 };
    for (let lag = Math.round(0.30 * fps); lag <= Math.round(1.10 * fps); lag++) {
      let s = 0;
      let count = 0;
      for (let i = lag; i < n; i += 2) {
        s += onset[i] * onset[i - lag];
        count++;
      }
      if (!count) continue;
      s /= count;
      let bpm = (60 * fps) / lag;
      while (bpm < 82) bpm *= 2;
      while (bpm > 175) bpm /= 2;
      // préférence pour la zone 92–150
      const pref = bpm >= 92 && bpm <= 150 ? 1.08 : 1;
      const score = s * pref;
      if (score > best.score) best = { bpm, score, lag };
    }

    if (!best.bpm) return 0;
    // affinage : on retomber sur le tempo de base
    let bpm = best.bpm;
    while (bpm > 175) bpm /= 2;
    while (bpm < 82) bpm *= 2;
    return Math.round(bpm * 10) / 10;
  } catch {
    return 0;
  }
}

/* ------------------------------------------------------------------ */
/* Pistes de démonstration (synthèse hors-ligne)                       */
/* ------------------------------------------------------------------ */

function noiseBuffer(ctx, seconds) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const d = buffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return buffer;
}

const DEMOS = [
  {
    name: 'Neon Basement — Nightdrive Edit',
    bpm: 124,
    key: '8A',
    chords: [
      [110.0, 130.81, 164.81, 196.0],
      [87.31, 110.0, 130.81, 164.81],
      [130.81, 164.81, 196.0, 246.94],
      [98.0, 123.47, 146.83, 174.61],
    ],
  },
  {
    name: 'Afterhours Drive — Nightdrive Edit',
    bpm: 126,
    key: '11A',
    chords: [
      [92.5, 110.0, 138.59, 164.81],
      [73.42, 92.5, 110.0, 146.83],
      [110.0, 138.59, 164.81, 220.0],
      [82.41, 103.83, 123.47, 164.81],
    ],
  },
];

export async function makeDemoTrack(sampleRate, variant = 0) {
  const cfg = DEMOS[variant % DEMOS.length];
  const bpm = cfg.bpm;
  const beat = 60 / bpm;
  const bars = 16;
  const dur = bars * 4 * beat + 3;
  const ctx = new OfflineAudioContext(2, Math.ceil(sampleRate * dur), sampleRate);

  const out = ctx.createGain();
  out.gain.value = 0.82;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -14;
  comp.knee.value = 14;
  comp.ratio.value = 4;
  comp.attack.value = 0.004;
  comp.release.value = 0.16;
  out.connect(comp);
  comp.connect(ctx.destination);

  const noise = noiseBuffer(ctx, 1.2);

  const kick = (t, level = 1) => {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t);
    o.frequency.exponentialRampToValueAtTime(44, t + 0.12);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.95 * level, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 0.32);

    const c = ctx.createBufferSource();
    c.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1400;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.16 * level, t);
    cg.gain.exponentialRampToValueAtTime(0.0001, t + 0.025);
    c.connect(hp);
    hp.connect(cg);
    cg.connect(out);
    c.start(t, Math.random() * 0.5, 0.04);
  };

  const hat = (t, level = 0.11, open = false) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 8200;
    const g = ctx.createGain();
    const len = open ? 0.22 : 0.045;
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(hp);
    hp.connect(g);
    g.connect(out);
    s.start(t, Math.random() * 0.6, len + 0.02);
  };

  const clap = (t, level = 0.32) => {
    for (let k = 0; k < 2; k++) {
      const s = ctx.createBufferSource();
      s.buffer = noise;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1500 + k * 500;
      bp.Q.value = 1.1;
      const g = ctx.createGain();
      const at = t + k * 0.012;
      g.gain.setValueAtTime(level * (k ? 0.75 : 1), at);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.11);
      s.connect(bp);
      bp.connect(g);
      g.connect(out);
      s.start(at, Math.random() * 0.5, 0.14);
    }
  };

  const bass = (t, freq, len = 0.2, level = 0.3) => {
    const o = ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = freq;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.Q.value = 5;
    f.frequency.setValueAtTime(760, t);
    f.frequency.exponentialRampToValueAtTime(170, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(f);
    f.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + len + 0.02);
  };

  const pad = (t, chord, len) => {
    const g = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(700, t);
    filter.frequency.linearRampToValueAtTime(1500, t + len * 0.55);
    filter.frequency.linearRampToValueAtTime(800, t + len);
    filter.Q.value = 0.9;

    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.075, t + 0.2);
    for (let b = 1; b < 4; b++) {
      const bt = t + b * beat;
      g.gain.setValueAtTime(0.075, bt);
      g.gain.linearRampToValueAtTime(0.03, bt + 0.07);
      g.gain.linearRampToValueAtTime(0.075, bt + 0.34);
    }
    g.gain.setValueAtTime(0.075, t + len - 0.12);
    g.gain.linearRampToValueAtTime(0.0001, t + len);
    g.connect(filter);
    filter.connect(out);

    for (const freq of chord) {
      for (const det of [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = 'sawtooth';
        o.frequency.value = freq;
        o.detune.value = det;
        const og = ctx.createGain();
        og.gain.value = 0.32;
        o.connect(og);
        og.connect(g);
        o.start(t);
        o.stop(t + len + 0.05);
      }
    }
  };

  const stab = (t, chord, level = 0.1) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(level, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 2400;
    g.connect(f);
    f.connect(out);
    for (const freq of chord.slice(1)) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = freq * 2;
      const og = ctx.createGain();
      og.gain.value = 0.18;
      o.connect(og);
      og.connect(g);
      o.start(t);
      o.stop(t + 0.34);
    }
  };

  // --- arrangement -------------------------------------------------
  for (let bar = 0; bar < bars; bar++) {
    const t0 = bar * 4 * beat;
    const chord = cfg.chords[bar % cfg.chords.length];
    const intro = bar < 2;
    const breakdown = bar >= 8 && bar < 10;

    pad(t0, chord, 4 * beat);

    for (let b = 0; b < 4; b++) {
      const t = t0 + b * beat;
      if (!breakdown) kick(t, b === 0 ? 1 : 0.92);
      if (!intro) hat(t + beat * 0.5, 0.13, true);
      if (b === 1 || b === 3) clap(t, breakdown ? 0.14 : 0.3);

      if (!breakdown) {
        bass(t + beat * 0.5, chord[0] / 2, beat * 0.42, 0.34);
        bass(t + beat * 0.75, chord[0] / 2, beat * 0.18, 0.2);
      }
    }

    for (let s = 0; s < 8; s++) {
      hat(t0 + s * beat * 0.5, s % 2 ? 0.055 : 0.085, false);
    }

    if (bar >= 4) {
      for (let s = 0; s < 4; s++) {
        stab(t0 + s * beat + beat * 0.5, chord, 0.07);
      }
    }
    if (!intro && !breakdown) {
      for (let six = 0; six < 4; six++) {
        const t = t0 + six * beat * 0.25;
        const freq = chord[(six + bar) % chord.length] * 4;
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = freq;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.035, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
        o.connect(g);
        g.connect(out);
        o.start(t);
        o.stop(t + 0.16);
      }
    }
  }

  // fin : dernier kick + cymbale
  const endT = bars * 4 * beat;
  kick(endT, 1);
  hat(endT, 0.1, true);

  const buffer = await ctx.startRendering();
  return { buffer, bpm, key: cfg.key, name: cfg.name, artist: 'NIGHTDRIVE' };
}
