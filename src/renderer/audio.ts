import type { SlideId } from "../schema.js";

/* Deterministic soundtrack for the exported reel. Pure TypeScript, no deps: 44.1 kHz 16-bit stereo PCM WAV.
   The browser player (player.ts) plays the same score live through Web Audio. */

export const SAMPLE_RATE = 44100;
export const BPM = 108;
/** Shared with player.ts: transition length and the score both sides follow. */
export const TRANSITION_SEC = 0.36;
/** Dm9 → G13 → Cmaj9 → Am7, one bar each. Voicings in Hz, bass root first. */
export const CHORDS: number[][] = [
  [73.42, 174.61, 220.0, 261.63, 329.63], // Dm9: D2 | F3 A3 C4 E4
  [98.0, 174.61, 246.94, 329.63, 440.0], // G13: G2 | F3 B3 E4 A4
  [65.41, 164.81, 246.94, 293.66, 392.0], // Cmaj9: C2 | E3 B3 D4 G4
  [55.0, 196.0, 261.63, 329.63, 392.0], // Am7: A1 | G3 C4 E4 G4
];
export const SHIMMER = [523.25, 659.26, 783.99, 987.77, 1174.66]; // C5 E5 G5 B5 D6
/** Count-up ticks follow the on-screen ease-out: dense first, settling. Hero counts start at 0.2s and run 1.2s. */
export const tickTimes = (start: number) => Array.from({ length: 12 }, (_, k) => start + 1.2 * (1 - Math.cbrt(1 - (k + 1) / 13)));
export const countStart = (id: SlideId) => (id === "share" ? 0.5 : 0.2);

const TABLE = 4096;
const SIN = new Float32Array(TABLE + 1);
for (let i = 0; i <= TABLE; i++) SIN[i] = Math.sin((i / TABLE) * Math.PI * 2);
const sin = (phase: number) => { const x = (phase - Math.floor(phase)) * TABLE; const i = x | 0; return SIN[i]! + (SIN[i + 1]! - SIN[i]!) * (x - i); };

/** Mulberry32: the same noise every render. */
function rng(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 * 2 - 1; };
}

export function synthesizeReel(slides: SlideId[], slideSec: number, totalSec = slides.length * slideSec + 0.6): { left: Float32Array; right: Float32Array } {
  const sr = SAMPLE_RATE, n = Math.ceil(totalSec * sr);
  const L = new Float32Array(n), R = new Float32Array(n);
  const beat = 60 / BPM, bar = beat * 4;
  const noise = rng(0x5eed);
  const add = (i: number, v: number, pan: number) => { if (i >= 0 && i < n) { L[i]! += v * (1 - pan) ; R[i]! += v * (1 + pan); } };

  // Rhodes-ish pad: fundamental + soft 2nd partial + faint bell, tremolo panned across the stereo field.
  for (let b = 0; b * bar < totalSec; b++) {
    const chord = CHORDS[b % CHORDS.length]!, t0 = b * bar, s0 = Math.floor(t0 * sr), len = Math.ceil((bar + 0.6) * sr);
    for (let v = 1; v < chord.length; v++) {
      const f = chord[v]!, pan = (v / (chord.length - 1) - 0.5) * 0.6, strike = v * 0.012; // gentle strum
      const off = s0 + Math.floor(strike * sr);
      // Exponential envelopes as per-sample multipliers: same curves as exp(-t/τ), a fraction of the cost.
      const d1 = Math.exp(-1 / (1.6 * sr)), d2 = Math.exp(-1 / (0.35 * sr)), d3 = Math.exp(-1 / (0.08 * sr));
      let e1 = 1, e2 = 1, e3 = 1;
      for (let k = 0; k < len; k++) {
        const t = k / sr, a = k < 0.015 * sr ? t / 0.015 : 1;
        const env = a * e1 * (t > bar ? Math.max(0, 1 - (t - bar) / 0.6) : 1);
        const trem = sin(t * 4.2 + v * 0.25);
        const s = (sin(f * t) + 0.28 * sin(2 * f * t) * e2 + (e3 > 1e-4 ? 0.06 * sin(7.02 * f * t) * e3 : 0)) * env * (1 + 0.12 * trem) * 0.055;
        add(off + k, s, pan + 0.15 * trem);
        e1 *= d1; e2 *= d2; e3 *= d3;
      }
    }
    // Sub-bass pulse on every beat, soft kick on 1 and 3, filtered hat on the off-beats.
    for (let q = 0; q < 4; q++) {
      const bs = Math.floor((t0 + q * beat) * sr), root = chord[0]!;
      for (let k = 0; k < beat * sr; k++) { const t = k / sr; add(bs + k, sin(root * t) * Math.min(1, t / 0.01) * Math.exp(-t / 0.32) * 0.2, 0); }
      if (q % 2 === 0) {
        let ph = 0;
        for (let k = 0; k < 0.28 * sr; k++) { const t = k / sr; ph += (45 + 75 * Math.exp(-t / 0.035)) / sr; add(bs + k, sin(ph) * Math.exp(-t / 0.11) * 0.32, 0); }
      }
      const hs = Math.floor((t0 + (q + 0.5) * beat) * sr); let hp = 0, prev = 0;
      for (let k = 0; k < 0.045 * sr; k++) { const x = noise(); hp = x - prev; prev = x; add(hs + k, hp * Math.exp(-k / sr / 0.012) * 0.018, q % 2 ? 0.25 : -0.25); }
    }
  }

  // Whoosh (band-passed noise sweeping up, panning L→R) into every cut, then a tight snap on the cut.
  for (let i = 1; i < slides.length; i++) {
    const cut = i * slideSec; if (cut >= totalSec) break;
    const ws = Math.floor((cut - TRANSITION_SEC) * sr), wl = Math.floor((TRANSITION_SEC + 0.08) * sr);
    let lp = 0, bp = 0;
    for (let k = 0; k < wl; k++) {
      const p = k / wl, fc = 400 + 5200 * p * p, g = 2 * Math.sin(Math.PI * fc / sr);
      const x = noise(); const hi = x - lp - 0.7 * bp; bp += g * hi; lp += g * bp;
      const env = Math.pow(Math.sin(Math.PI * Math.min(1, p * 1.15)), 2);
      add(ws + k, bp * env * 0.22, -0.6 + 1.2 * p);
    }
    const cs = Math.floor(cut * sr); let prev = 0;
    for (let k = 0; k < 0.06 * sr; k++) {
      const t = k / sr, x = noise(), hi = x - prev; prev = x;
      add(cs + k, (hi * Math.exp(-t / 0.006) * 0.35 + sin(1650 * t) * Math.exp(-t / 0.009) * 0.22 + sin(180 * t) * Math.exp(-t / 0.03) * 0.25), 0);
    }
  }

  // Count-up ticks and the reveal shimmer.
  slides.forEach((id, i) => {
    // Slides after the first start their content clock TR early, while sweeping in (player.ts showAt).
    const s = i * slideSec - (i > 0 ? TRANSITION_SEC : 0);
    if (id === "archetype" || id === "share") {
      const ss = Math.floor((i * slideSec + 0.05) * sr), len = Math.floor(2.6 * sr);
      SHIMMER.forEach((f, v) => {
        const pan = (v / (SHIMMER.length - 1) - 0.5) * 0.8, d = v * 0.045;
        for (let k = 0; k < len; k++) { const t = k / sr - d; if (t < 0) continue; add(ss + k, (sin(f * t) + 0.3 * sin(2 * f * t)) * Math.min(1, t / 0.08) * Math.exp(-t / 1.1) * 0.05, pan); }
      });
    }
    if (id !== "archetype") for (const tt of tickTimes(countStart(id))) {
      if (tt > slideSec - TRANSITION_SEC) break;
      if (i > 0 && tt < TRANSITION_SEC) continue; // swallowed by the cut snap
      const ts = Math.floor((s + tt) * sr);
      for (let k = 0; k < 0.02 * sr; k++) { const t = k / sr; add(ts + k, sin(3100 * t) * Math.exp(-t / 0.0035) * 0.07, 0.15); }
    }
  });

  // Gentle one-pole low-pass for warmth, fades, loudness normalise, then a soft knee so peaks never clip.
  const a = 1 - Math.exp(-2 * Math.PI * 9000 / sr);
  let yl = 0, yr = 0, sq = 0;
  for (let i = 0; i < n; i++) { yl += a * (L[i]! - yl); yr += a * (R[i]! - yr); L[i] = yl; R[i] = yr; sq += yl * yl + yr * yr; }
  const gain = 0.15 / Math.max(1e-6, Math.sqrt(sq / (2 * n))); // ≈ -16 dBFS RMS before the knee
  // Ceiling ≈ -3 dBFS so inter-sample peaks after AAC/Opus stay under 0 dBTP.
  const knee = (x: number) => { const m = Math.abs(x); return m < 0.55 ? x : Math.sign(x) * (0.55 + 0.12 * Math.tanh((m - 0.55) / 0.12)); };
  for (let i = 0; i < n; i++) {
    const t = i / sr, f = Math.min(1, t / 0.4, (totalSec - t) / 0.8);
    L[i] = knee(L[i]! * gain * Math.max(0, f)); R[i] = knee(R[i]! * gain * Math.max(0, f));
  }
  return { left: L, right: R };
}

export function encodeWav(left: Float32Array, right: Float32Array, sampleRate = SAMPLE_RATE): Buffer {
  const n = left.length, buf = Buffer.alloc(44 + n * 4);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write("WAVE", 8);
  buf.write("fmt ", 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sampleRate, 24); buf.writeUInt32LE(sampleRate * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 4, 40);
  const pcm = new Int16Array(n * 2); // Int16Array is little-endian on every platform Node ships for
  for (let i = 0; i < n; i++) {
    pcm[i * 2] = Math.round(Math.max(-1, Math.min(1, left[i]!)) * 32767);
    pcm[i * 2 + 1] = Math.round(Math.max(-1, Math.min(1, right[i]!)) * 32767);
  }
  Buffer.from(pcm.buffer).copy(buf, 44);
  return buf;
}

export function synthesizeReelWav(slides: SlideId[], slideSec: number, totalSec?: number): Buffer {
  const { left, right } = synthesizeReel(slides, slideSec, totalSec);
  return encodeWav(left, right);
}
