/* Génère les sons originaux du soundboard (synthèse, aucun sample protégé). */
const fs = require('fs');
const path = require('path');

const SR = 44100;
const TAU = Math.PI * 2;
const OUT = path.join(__dirname, '..', 'public', 'assets', 'sounds');
fs.mkdirSync(OUT, { recursive: true });

const make = (sec) => new Float32Array(Math.ceil(sec * SR));

function add(out, i, v) {
  if (i >= 0 && i < out.length) out[i] += v;
}

function tone(out, o = {}) {
  const dur = o.dur ?? 1;
  const t0 = o.t0 ?? 0;
  const freq = o.freq ?? 220;
  const freqEnd = o.freqEnd ?? null;
  const type = o.type ?? 'sine';
  const gain = o.gain ?? 0.4;
  const attack = o.attack ?? 0.008;
  const release = o.release ?? 0.03;
  const decay = o.decay ?? 0;
  const vibrato = o.vibrato ?? 0;
  const vibRate = o.vibRate ?? 5;
  const start = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let f = freqEnd == null ? freq : freq * Math.pow(freqEnd / freq, t / dur);
    f *= 1 + vibrato * Math.sin(TAU * vibRate * t);
    phase += (TAU * f) / SR;
    const ph = phase % TAU;
    let s;
    if (type === 'saw') s = ph / Math.PI - 1;
    else if (type === 'square') s = ph < Math.PI ? 1 : -1;
    else if (type === 'triangle') s = 1 - 2 * Math.abs(ph / Math.PI - 1);
    else s = Math.sin(ph);
    let e = 1;
    if (t < attack) e = t / attack;
    if (t > dur - release) e = Math.min(e, Math.max(0, (dur - t) / release));
    if (decay) e *= Math.exp(-t * decay);
    add(out, start + i, s * gain * e);
  }
}

function noise(out, o = {}) {
  const dur = o.dur ?? 1;
  const t0 = o.t0 ?? 0;
  const gain = o.gain ?? 0.3;
  const cutoff = o.cutoff ?? 2000;
  const cutoffEnd = o.cutoffEnd ?? null;
  const q = o.q ?? 1;
  const mode = o.mode ?? 'band';
  const attack = o.attack ?? 0.004;
  const release = o.release ?? 0.04;
  const decay = o.decay ?? 0;
  const shape = o.shape ?? null;
  const start = Math.floor(t0 * SR);
  const n = Math.floor(dur * SR);
  let low = 0;
  let band = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    let c = cutoffEnd == null ? cutoff : cutoff * Math.pow(cutoffEnd / cutoff, t / dur);
    c = Math.max(30, Math.min(SR * 0.42, c));
    const f = 2 * Math.sin((Math.PI * c) / SR);
    const damp = 1 / Math.max(0.6, q);
    const x = Math.random() * 2 - 1;
    low += f * band;
    const high = x - low - damp * band;
    band += f * high;
    let s = mode === 'low' ? low : mode === 'high' ? high : band;
    let e = 1;
    if (t < attack) e = t / attack;
    if (t > dur - release) e = Math.min(e, Math.max(0, (dur - t) / release));
    if (decay) e *= Math.exp(-t * decay);
    if (shape) e *= shape(t / dur);
    add(out, start + i, s * gain * e);
  }
}

function kick(out, t0, gain = 0.9) {
  tone(out, { t0, dur: 0.7, freq: 140, freqEnd: 38, type: 'sine', gain, attack: 0.003, decay: 5.5, release: 0.1 });
  noise(out, { t0, dur: 0.03, gain: 0.25, cutoff: 1500, mode: 'high', decay: 30 });
}

function clapBurst(out, t0, gain = 0.2) {
  noise(out, { t0, dur: 0.14, gain, cutoff: 1600, q: 2.2, mode: 'band', attack: 0.001, decay: 24, release: 0.03 });
}

function echo(out, delay, gain) {
  const d = Math.floor(delay * SR);
  const copy = Float32Array.from(out);
  for (let i = 0; i < out.length; i++) {
    if (i + d < out.length) out[i + d] += copy[i] * gain;
  }
}

function lowpassBuffer(out, cutoff, q = 0.7) {
  let low = 0;
  let band = 0;
  const f = 2 * Math.sin((Math.PI * cutoff) / SR);
  for (let i = 0; i < out.length; i++) {
    const high = out[i] - low - (1 / q) * band;
    band += f * high;
    low += f * band;
    out[i] = low;
  }
}

function seamless(x, fadeSec) {
  const L = x.length - Math.floor(fadeSec * SR);
  if (L <= 0) return x;
  const f = Math.floor(fadeSec * SR);
  const out = new Float32Array(L);
  for (let i = 0; i < L; i++) out[i] = x[i];
  for (let i = 0; i < f; i++) {
    const w = i / f;
    out[i] = x[i] * w + x[L + i] * (1 - w);
  }
  return out;
}

function normalize(out, peak = 0.84) {
  let max = 0;
  for (let i = 0; i < out.length; i++) max = Math.max(max, Math.abs(out[i]));
  if (max > 0) {
    const s = peak / max;
    for (let i = 0; i < out.length; i++) out[i] *= s;
  }
  return out;
}

function writeWav(name, out) {
  const n = out.length;
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVE', 8);
  b.write('fmt ', 12);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36);
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) {
    const v = Math.max(-1, Math.min(1, out[i]));
    b.writeInt16LE(Math.round(v * 32767), 44 + i * 2);
  }
  fs.writeFileSync(path.join(OUT, name), b);
  return b.length;
}

const sounds = {};

/* ------------------------------ transitions ----------------------- */
{
  const x = make(4.3);
  noise(x, { dur: 4.0, gain: 0.5, cutoff: 320, cutoffEnd: 9000, q: 3, mode: 'band', attack: 0.4, release: 0.08, shape: (p) => p * p });
  tone(x, { dur: 4.0, freq: 110, freqEnd: 880, type: 'saw', gain: 0.07, attack: 3.4, release: 0.1 });
  sounds['riser.wav'] = normalize(x);
}
{
  const x = make(2.6);
  noise(x, { dur: 2.4, gain: 0.45, cutoff: 9000, cutoffEnd: 220, q: 2.2, attack: 0.01, release: 0.1, shape: (p) => Math.pow(1 - p, 1.4) });
  tone(x, { dur: 2.4, freq: 440, freqEnd: 55, type: 'saw', gain: 0.12, attack: 0.01, release: 0.15, shape: (p) => 1 - p });
  sounds['downlifter.wav'] = normalize(x);
}
{
  const x = make(1.4);
  kick(x, 0, 0.95);
  noise(x, { dur: 0.35, gain: 0.45, cutoff: 1800, cutoffEnd: 180, mode: 'low', decay: 10 });
  tone(x, { dur: 1.2, freq: 55, freqEnd: 32, type: 'sine', gain: 0.35, attack: 0.003, decay: 2.2 });
  sounds['impact.wav'] = normalize(x);
}
{
  const x = make(1.5);
  tone(x, { dur: 1.35, freq: 190, freqEnd: 18, type: 'saw', gain: 0.3, attack: 0.01, release: 0.2, vibrato: 0.03, vibRate: 7 });
  noise(x, { dur: 1.3, gain: 0.18, cutoff: 2500, cutoffEnd: 90, mode: 'band', attack: 0.005, release: 0.2, decay: 1.2 });
  sounds['vinyl-stop.wav'] = normalize(x);
}

/* -------------------------------- effets -------------------------- */
{
  const x = make(0.55);
  tone(x, { dur: 0.45, freq: 2400, freqEnd: 130, type: 'sine', gain: 0.5, attack: 0.002, decay: 4 });
  noise(x, { dur: 0.08, gain: 0.12, cutoff: 3000, mode: 'high', decay: 30 });
  sounds['laser.wav'] = normalize(x);
}
{
  const x = make(0.4);
  tone(x, { dur: 0.3, freq: 1400, freqEnd: 70, type: 'square', gain: 0.25, attack: 0.001, decay: 7 });
  noise(x, { dur: 0.2, gain: 0.22, cutoff: 2200, mode: 'high', decay: 20 });
  sounds['zap.wav'] = normalize(x);
}
{
  const x = make(2.4);
  tone(x, { dur: 2.0, freq: 620, type: 'sine', gain: 0.22, attack: 0.02, release: 0.06, vibrato: 0.16, vibRate: 1.1 });
  tone(x, { dur: 2.0, freq: 930, type: 'triangle', gain: 0.07, attack: 0.02, release: 0.06, vibrato: 0.16, vibRate: 1.1 });
  sounds['siren.wav'] = normalize(seamless(x, 0.25));
}
{
  const x = make(1.4);
  for (const [f, g] of [[440, 0.12], [554, 0.09], [659, 0.07], [880, 0.03]]) {
    tone(x, { dur: 1.2, freq: f, type: 'saw', gain: g, attack: 0.02, release: 0.16, vibrato: 0.012, vibRate: 6 });
  }
  sounds['airhorn.wav'] = normalize(x);
}

/* -------------------------------- jingles ------------------------- */
{
  const x = make(1.6);
  const notes = [440, 523.25, 659.25, 880];
  notes.forEach((f, i) => {
    tone(x, { t0: i * 0.13, dur: 0.45, freq: f, type: 'triangle', gain: 0.28, attack: 0.008, decay: 4, release: 0.05 });
    tone(x, { t0: i * 0.13, dur: 0.4, freq: f * 2, type: 'sine', gain: 0.08, attack: 0.006, decay: 6 });
  });
  echo(x, 0.19, 0.22);
  sounds['jingle-night.wav'] = normalize(x);
}
{
  const x = make(1.8);
  const notes = [349.23, 440, 523.25, 698.46];
  notes.forEach((f, i) => {
    tone(x, { t0: i * 0.18, dur: 0.4, freq: f, type: 'saw', gain: 0.1, attack: 0.006, decay: 5, release: 0.04 });
    tone(x, { t0: i * 0.18, dur: 0.4, freq: f / 2, type: 'triangle', gain: 0.12, attack: 0.006, decay: 5 });
  });
  clapBurst(x, 0.72, 0.22);
  sounds['jingle-club.wav'] = normalize(x);
}
{
  const x = make(1.0);
  for (const [f, g] of [[220, 0.11], [261.63, 0.1], [329.63, 0.1], [440, 0.08]]) {
    tone(x, { dur: 0.75, freq: f, type: 'saw', gain: g, attack: 0.005, decay: 4.5, release: 0.05 });
  }
  lowpassBuffer(x, 2400, 0.8);
  sounds['stab.wav'] = normalize(x);
}

/* ------------------------------- ambiances ------------------------ */
{
  const x = make(6.5);
  noise(x, { dur: 6.5, gain: 0.22, cutoff: 380, mode: 'low', attack: 0.3, release: 0.3 });
  tone(x, { dur: 6.5, freq: 52, type: 'sine', gain: 0.05, attack: 0.5, release: 0.5 });
  tone(x, { dur: 6.5, freq: 78, type: 'sine', gain: 0.025, attack: 0.5, release: 0.5 });
  noise(x, { dur: 6.5, gain: 0.06, cutoff: 650, q: 1.2, mode: 'band', attack: 0.5, release: 0.5 });
  noise(x, { dur: 6.5, gain: 0.035, cutoff: 1400, q: 1.4, mode: 'band', attack: 0.5, release: 0.5 });
  sounds['club.wav'] = normalize(seamless(x, 0.5));
}
{
  const x = make(6.5);
  noise(x, { dur: 6.5, gain: 0.12, cutoff: 4500, mode: 'high', attack: 0.2, release: 0.3 });
  for (let i = 0; i < 42; i++) {
    const t = Math.random() * 6.2;
    tone(x, { t0: t, dur: 0.06 + Math.random() * 0.08, freq: 1400 + Math.random() * 2200, freqEnd: 700, type: 'sine', gain: 0.03, attack: 0.002, decay: 30 });
  }
  sounds['rain.wav'] = normalize(seamless(x, 0.5));
}
{
  const x = make(6.5);
  noise(x, { dur: 6.5, gain: 0.16, cutoff: 260, mode: 'low', attack: 0.3, release: 0.3 });
  tone(x, { dur: 6.5, freq: 44, type: 'sine', gain: 0.06, attack: 0.5, release: 0.5 });
  for (let i = 0; i < 5; i++) {
    const t = 0.5 + Math.random() * 5;
    noise(x, { t0: t, dur: 0.7, gain: 0.06, cutoff: 500, cutoffEnd: 1800, q: 1.4, mode: 'band', attack: 0.2, release: 0.2, shape: (p) => Math.sin(Math.PI * p) });
  }
  sounds['street.wav'] = normalize(seamless(x, 0.5));
}

/* ------------------------------ percussions ----------------------- */
{
  const x = make(0.7);
  [0, 0.011, 0.023, 0.04].forEach((t, i) => clapBurst(x, t, 0.24 - i * 0.02));
  clapBurst(x, 0.06, 0.12);
  sounds['clap.wav'] = normalize(x);
}
{
  const x = make(1.6);
  for (let i = 0; i < 14; i++) {
    const t = 1.35 * (1 - Math.pow(1 - i / 14, 1.8));
    noise(x, { t0: t, dur: 0.1, gain: 0.12 + i * 0.008, cutoff: 1800, q: 2, mode: 'band', decay: 22, attack: 0.001 });
  }
  clapBurst(x, 1.38, 0.24);
  sounds['snare-roll.wav'] = normalize(x);
}
{
  const x = make(0.6);
  tone(x, { dur: 0.5, freq: 190, freqEnd: 92, type: 'sine', gain: 0.5, attack: 0.003, decay: 5 });
  noise(x, { dur: 0.12, gain: 0.14, cutoff: 700, mode: 'low', decay: 18 });
  sounds['tom.wav'] = normalize(x);
}
{
  const x = make(0.6);
  for (const [f, g] of [[540, 0.12], [800, 0.08], [1180, 0.04]]) {
    tone(x, { dur: 0.5, freq: f, type: 'square', gain: g, attack: 0.002, decay: 6, release: 0.03 });
  }
  noise(x, { dur: 0.2, gain: 0.05, cutoff: 2400, q: 2, mode: 'band', decay: 16 });
  sounds['cowbell.wav'] = normalize(x);
}

/* -------------------------------- foule --------------------------- */
{
  const x = make(3.8);
  noise(x, { dur: 3.8, gain: 0.06, cutoff: 1400, q: 0.9, mode: 'band', attack: 0.4, release: 0.5, shape: (p) => Math.sin(Math.PI * p) });
  for (let i = 0; i < 190; i++) {
    const t = Math.random() * 3.4;
    const c = 1200 + Math.random() * 2200;
    noise(x, { t0: t, dur: 0.03 + Math.random() * 0.05, gain: 0.018 + Math.random() * 0.02, cutoff: c, q: 2.2, mode: 'band', attack: 0.001, decay: 40 });
  }
  sounds['applause.wav'] = normalize(x);
}
{
  const x = make(3.4);
  noise(x, { dur: 3.4, gain: 0.2, cutoff: 900, q: 0.8, mode: 'band', attack: 0.6, release: 0.7, shape: (p) => Math.sin(Math.PI * Math.min(1, p * 1.1)) });
  noise(x, { dur: 3.4, gain: 0.1, cutoff: 2200, q: 1.4, mode: 'band', attack: 0.8, release: 0.6 });
  for (let i = 0; i < 8; i++) {
    const t = 0.4 + Math.random() * 2.2;
    tone(x, { t0: t, dur: 0.35, freq: 420 + Math.random() * 300, freqEnd: 900 + Math.random() * 300, type: 'sine', gain: 0.03, attack: 0.04, release: 0.1 });
  }
  sounds['cheer.wav'] = normalize(x);
}
{
  const x = make(3.4);
  noise(x, { dur: 3.4, gain: 0.16, cutoff: 1000, q: 1, mode: 'band', attack: 0.3, release: 0.4, shape: (p) => 0.5 + 0.5 * Math.sin(TAU * 1.8 * p * 3.4) });
  for (let i = 0; i < 6; i++) {
    const t = 0.2 + i * 0.55;
    noise(x, { t0: t, dur: 0.18, gain: 0.12, cutoff: 700, q: 1.6, mode: 'band', attack: 0.005, decay: 8 });
  }
  sounds['chant.wav'] = normalize(x);
}

/* -------------------------------- humour -------------------------- */
{
  const x = make(2.8);
  const seq = [[233, 220, 0.55], [220, 208, 0.5], [208, 196, 0.5], [196, 185, 0.9]];
  let t = 0;
  for (const [f, fe, d] of seq) {
    tone(x, { t0: t, dur: d, freq: f, freqEnd: fe, type: 'saw', gain: 0.18, attack: 0.03, release: 0.08, vibrato: 0.02, vibRate: 5.5 });
    tone(x, { t0: t, dur: d, freq: f / 2, type: 'saw', gain: 0.05, attack: 0.03, release: 0.08 });
    t += d - 0.02;
  }
  lowpassBuffer(x, 1500, 0.9);
  sounds['trombone.wav'] = normalize(x);
}
{
  const x = make(1.0);
  tone(x, { dur: 0.9, freq: 320, freqEnd: 90, type: 'sine', gain: 0.4, attack: 0.005, decay: 2.2, vibrato: 0.12, vibRate: 13 });
  tone(x, { dur: 0.9, freq: 640, freqEnd: 180, type: 'triangle', gain: 0.12, attack: 0.005, decay: 3, vibrato: 0.1, vibRate: 11 });
  sounds['boing.wav'] = normalize(x);
}
{
  const x = make(1.0);
  for (let i = 0; i < 7; i++) {
    const t = i * 0.12;
    const up = i % 2 === 0;
    noise(x, { t0: t, dur: 0.11, gain: 0.2, cutoff: up ? 900 : 2600, cutoffEnd: up ? 3000 : 600, q: 2, mode: 'band', attack: 0.002, decay: 18 });
  }
  sounds['scratch.wav'] = normalize(x);
}

/* --------------------- outils DJ supplémentaires ------------------ */
{
  const x = make(3.5);
  [0, 0.62, 1.24].forEach((t) => {
    tone(x, { t0: t, dur: 0.14, freq: 880, type: 'sine', gain: 0.32, attack: 0.004, decay: 20 });
    tone(x, { t0: t, dur: 0.11, freq: 1760, type: 'sine', gain: 0.07, attack: 0.004, decay: 24 });
  });
  tone(x, { t0: 1.95, dur: 0.38, freq: 1320, type: 'sine', gain: 0.42, attack: 0.005, decay: 6 });
  tone(x, { t0: 1.95, dur: 0.38, freq: 660, type: 'triangle', gain: 0.1, attack: 0.005, decay: 7 });
  sounds['countdown.wav'] = normalize(x);
}
{
  const x = make(2.9);
  noise(x, { dur: 2.5, gain: 0.4, cutoff: 3000, cutoffEnd: 11000, q: 1.3, mode: 'band', attack: 1.6, release: 0.02, shape: (p) => p * p });
  noise(x, { t0: 2.45, dur: 0.38, gain: 0.35, cutoff: 7000, mode: 'high', attack: 0.001, decay: 9 });
  sounds['reverse-cymbal.wav'] = normalize(x);
}
{
  const x = make(3.4);
  noise(x, { dur: 3.2, gain: 0.42, cutoff: 5200, mode: 'high', attack: 0.002, decay: 1.25 });
  noise(x, { dur: 2.4, gain: 0.18, cutoff: 9000, cutoffEnd: 4200, q: 2, mode: 'band', attack: 0.002, decay: 1.7 });
  sounds['crash.wav'] = normalize(x);
}
{
  const x = make(4.3);
  let t = 0;
  for (let i = 0; i < 28; i++) {
    const p = i / 28;
    t += 0.24 * (1 - Math.pow(p, 0.7)) + 0.045;
    clapBurst(x, Math.min(t, 3.7), 0.04 + p * 0.15);
  }
  clapBurst(x, 3.9, 0.24);
  noise(x, { t0: 3.75, dur: 0.4, gain: 0.1, cutoff: 4200, mode: 'high', decay: 7 });
  sounds['snare-build.wav'] = normalize(x);
}
{
  const x = make(2.5);
  tone(x, { dur: 1.9, freq: 92, freqEnd: 26, type: 'sine', gain: 0.75, attack: 0.005, decay: 1.5, release: 0.25 });
  noise(x, { dur: 0.2, gain: 0.2, cutoff: 180, mode: 'low', decay: 12 });
  tone(x, { t0: 0.02, dur: 0.4, freq: 60, type: 'sine', gain: 0.2, attack: 0.002, decay: 4 });
  sounds['sub-drop.wav'] = normalize(x);
}
{
  const x = make(1.9);
  tone(x, { dur: 1.6, freq: 240, freqEnd: 12, type: 'saw', gain: 0.24, attack: 0.005, release: 0.2, vibrato: 0.04, vibRate: 9 });
  noise(x, { dur: 1.4, gain: 0.12, cutoff: 2500, cutoffEnd: 100, mode: 'band', decay: 1.2 });
  lowpassBuffer(x, 2200, 0.8);
  sounds['tape-stop.wav'] = normalize(x);
}
{
  const x = make(1.5);
  noise(x, { dur: 1.25, gain: 0.32, cutoff: 600, cutoffEnd: 9000, q: 1.5, mode: 'band', attack: 0.01, release: 0.05, shape: (p) => p });
  tone(x, { dur: 1.25, freq: 120, freqEnd: 1200, type: 'saw', gain: 0.1, attack: 0.01, release: 0.05 });
  for (let i = 0; i < 6; i++) {
    noise(x, { t0: i * 0.16, dur: 0.08, gain: 0.14, cutoff: 1000 + i * 650, q: 2, mode: 'band', attack: 0.002, decay: 14 });
  }
  sounds['rewind.wav'] = normalize(x);
}
{
  const bpm = 124;
  const beat = 60 / bpm;
  const x = make(8 * beat);
  for (let b = 0; b < 8; b++) kick(x, b * beat, 0.9);
  sounds['kick-loop-124.wav'] = normalize(x, 0.9);
}
{
  const bpm = 124;
  const beat = 60 / bpm;
  const x = make(8 * beat);
  for (let i = 0; i < 32; i++) {
    const t = (i * beat) / 4;
    noise(x, { t0: t, dur: 0.035, gain: i % 4 === 0 ? 0.1 : 0.05, cutoff: 9000, mode: 'high', attack: 0.001, decay: 60 });
  }
  for (let i = 0; i < 15; i++) {
    const t = (i * beat) / 2 + beat / 4;
    noise(x, { t0: t, dur: 0.18, gain: 0.045, cutoff: 7000, mode: 'high', attack: 0.002, decay: 14 });
  }
  sounds['hat-loop-124.wav'] = normalize(x, 0.75);
}
{
  const bpm = 124;
  const beat = 60 / bpm;
  const x = make(8 * beat);
  for (let b = 0; b < 8; b++) {
    if (b % 4 === 1 || b % 4 === 3) clapBurst(x, b * beat, 0.16);
  }
  for (let i = 0; i < 32; i++) {
    if (i % 2 === 0) noise(x, { t0: (i * beat) / 4, dur: 0.03, gain: 0.04, cutoff: 8000, mode: 'high', decay: 50 });
  }
  sounds['perc-loop-124.wav'] = normalize(x, 0.8);
}

/* ------------------------------- écriture ------------------------- */
let total = 0;
const list = [];
for (const [name, data] of Object.entries(sounds)) {
  const size = writeWav(name, data);
  total += size;
  list.push({ name, seconds: +(data.length / SR).toFixed(2), ko: Math.round(size / 1024) });
}
console.table(list);
console.log('Total :', (total / 1024 / 1024).toFixed(2), 'Mo');
