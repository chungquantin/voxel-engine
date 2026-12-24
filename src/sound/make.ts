import { Rng } from '../core/rng.ts';

/** Every sound is made from sums and seeded noise, so nothing is recorded, nothing is borrowed, and the same film always sounds the same. */
export const RATE = 48000; const TAU = Math.PI * 2;
export type Stereo = [Float32Array, Float32Array];
export const silence = (seconds: number): Stereo => { const n = Math.max(1, Math.ceil(seconds * RATE)); return [new Float32Array(n), new Float32Array(n)]; };
/** Second-order filter: low, high or band. */
export function filter(a: Float32Array, kind: 'low' | 'high' | 'band', hz: number, q = 0.707): Float32Array {
  const w = (TAU * Math.min(hz, RATE * 0.45)) / RATE, al = Math.sin(w) / 2 / q, c = Math.cos(w), a0 = 1 + al, b = kind === 'low' ? [(1 - c) / 2, 1 - c, (1 - c) / 2] : kind === 'high' ? [(1 + c) / 2, -1 - c, (1 + c) / 2] : [al, 0, -al], b0 = b[0] / a0, b1 = b[1] / a0, b2 = b[2] / a0, a1 = (-2 * c) / a0, a2 = (1 - al) / a0; let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < a.length; i++) { const x = a[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; a[i] = y; } return a;
}
const noise = (n: number, r: Rng) => { const a = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = r.next() * 2 - 1; return a; };
/** Adds a decaying tone at a time. `slide` is the pitch it ends on, as a factor. */
function tone(s: Stereo, t: number, hz: number, long: number, vol: number, pan = 0, slide = 1, rise = 0.002) {
  const from = Math.round(t * RATE), n = Math.min(Math.round(long * 5 * RATE), s[0].length - from), l = vol * Math.sqrt((1 - pan) / 2), r = vol * Math.sqrt((1 + pan) / 2); let p = 0; for (let i = 0; i < n; i++) { const u = i / RATE, e = Math.exp(-u / long) * Math.min(1, u / rise); p += (TAU * hz * (slide === 1 ? 1 : 1 + (slide - 1) * (1 - Math.exp(-u / long)))) / RATE; const v = Math.sin(p) * e; if (from + i < 0) continue; s[0][from + i] += v * l; s[1][from + i] += v * r; }
}
/** Adds a burst of noise through a filter. */
function puff(s: Stereo, t: number, long: number, vol: number, kind: 'low' | 'high' | 'band', hz: number, q: number, r: Rng, pan = 0, rise = 0.001) {
  const from = Math.round(t * RATE), a = noise(Math.min(Math.round(long * 6 * RATE), Math.max(0, s[0].length - from)), r); for (let i = 0; i < a.length; i++) a[i] *= Math.exp(-i / RATE / long) * Math.min(1, i / RATE / rise); filter(a, kind, hz, q); const l = vol * Math.sqrt((1 - pan) / 2), g = vol * Math.sqrt((1 + pan) / 2); for (let i = 0; i < a.length; i++) { s[0][from + i] += a[i] * l; s[1][from + i] += a[i] * g; }
}
const bed = (s: number, r: Rng, make: (a: Float32Array) => void): Stereo => { const n = Math.ceil(s * RATE), k = (): Float32Array => { const a = noise(n, r); make(a); return a; }; return [k(), k()]; };
const add = (a: Stereo, b: Stereo, g: number) => { for (const c of [0, 1]) for (let i = 0; i < a[c].length; i++) a[c][i] += b[c][i] * g; return a; };

type Maker = { about: string; /** Seconds, for a sound that plays once. Beds last as long as the cue does. */ long?: number; make: (seconds: number, r: Rng) => Stereo };
export const SOUNDS: Record<string, Maker> = {
  rain: { about: 'Rain on a street, with drops close by.', make: (s, r) => { const a = bed(s, r, (x) => { filter(x, 'high', 700); filter(x, 'low', 7500); for (let i = 0; i < x.length; i++) x[i] *= 0.17; }); add(a, bed(s, r, (x) => { filter(x, 'low', 420); filter(x, 'high', 90); }), 0.22); for (let t = 0; t < s; t += r.range(0.004, 0.06)) tone(a, t, r.range(1400, 5200), r.range(0.002, 0.007), r.range(0.02, 0.11), r.range(-0.9, 0.9), 0.8, 0.0005); return a; } },
  'rain-far': { about: 'The same rain heard from indoors.', make: (s, r) => { const a = bed(s, r, (x) => { filter(x, 'low', 700); filter(x, 'high', 110); for (let i = 0; i < x.length; i++) x[i] *= 0.45; }); for (let t = 0.1; t < s; t += r.range(0.15, 0.7)) tone(a, t, r.range(500, 1100), 0.012, r.range(0.02, 0.07), r.range(-0.8, 0.8), 0.85); return a; } },
  city: { about: 'A far-off city at night.', make: (s, r) => { const a = bed(s, r, (x) => { filter(x, 'low', 180); filter(x, 'low', 260); }); for (const c of a) for (let i = 0; i < c.length; i++) c[i] *= 1.1 + 0.4 * Math.sin((i / RATE) * 0.7); return a; } },
  bike: { about: 'A small motorbike running.', make: (s, r) => { const a = silence(s), n = a[0].length, rough = filter(noise(n, r), 'low', 900); let p = 0; for (let i = 0; i < n; i++) { const u = i / RATE, hz = 74 + 9 * Math.sin(u * 0.9) + 3 * Math.sin(u * 5.3); p += hz / RATE; const f = p % 1, thump = Math.exp(-f * 7) * Math.sin(TAU * f * 2.2), v = thump * 0.6 + Math.sin(TAU * p * 2) * 0.14 + Math.sin(TAU * p * 3.02) * 0.08 + rough[i] * Math.exp(-f * 5) * 0.9; a[0][i] = v; a[1][i] = v; } for (const c of a) { filter(c, 'low', 1100); filter(c, 'high', 55); } return add(a, bed(s, r, (x) => filter(x, 'band', 1900, 0.6)), 0.1); } },
  sizzle: { about: 'A hot pan and a pot at a food stall.', make: (s, r) => { const a = bed(s, r, (x) => { filter(x, 'high', 3200); let g = 1; for (let i = 0; i < x.length; i++) { if (i % 900 === 0) g = r.range(0.4, 1); x[i] *= 0.12 * g; } }); for (let t = 0; t < s; t += r.range(0.01, 0.12)) puff(a, t, 0.003, r.range(0.05, 0.3), 'high', 4000, 0.7, r, r.range(-0.4, 0.4)); return a; } },
  crickets: { about: 'Crickets in the country at night.', make: (s, r) => { const a = silence(s); for (let k = 0; k < 6; k++) { const hz = r.range(4000, 5300), pan = r.range(-0.95, 0.95), v = r.range(0.06, 0.17), gap = r.range(0.55, 1.1); for (let t = r.range(0, gap); t < s; t += gap * r.range(0.95, 1.08)) for (let j = 0; j < 3; j++) tone(a, t + j * 0.045, hz, 0.012, v, pan, 1, 0.006); } return a; } },
  frogs: { about: 'Frogs in the paddies.', make: (s, r) => { const a = silence(s); for (let k = 0; k < 4; k++) { const hz = r.range(210, 520), pan = r.range(-0.9, 0.9), v = r.range(0.1, 0.24); for (let t = r.range(0.1, 1.2); t < s; t += r.range(0.8, 2.2)) for (let j = 0; j < 7; j++) { tone(a, t + j * 0.028, hz * (1 + j * 0.02), 0.009, v * Math.sin(((j + 1) / 8) * Math.PI), pan, 1, 0.004); tone(a, t + j * 0.028, hz * 2.7, 0.007, v * 0.4, pan, 1, 0.004); } } return a; } },
  hum: { about: 'A tube light humming.', make: (s) => { const a = silence(s); for (let i = 0; i < a[0].length; i++) { const u = i / RATE; a[0][i] = a[1][i] = 0.05 * Math.sin(TAU * 100 * u) + 0.03 * Math.sin(TAU * 200 * u) + 0.012 * Math.sin(TAU * 400 * u) + 0.006 * Math.sin(TAU * 1200 * u); } return a; } },
  thunder: { about: 'Thunder, far away.', long: 5, make: (s, r) => { const a = bed(s, r, (x) => { filter(x, 'low', 95); filter(x, 'low', 140); for (let i = 0; i < x.length; i++) { const u = i / RATE; x[i] *= 5 * Math.min(1, u / 0.5) * Math.exp(-u / 1.3) * (0.7 + 0.3 * Math.sin(u * 9) * Math.sin(u * 3.7)); } }); return a; } },
  message: { about: 'A message arriving: two soft notes.', long: 1.2, make: (s) => { const a = silence(s); for (const [t, hz, v] of [[0, 1174.7, 0.3], [0.11, 1568, 0.34]]) { tone(a, t, hz, 0.12, v, -0.15); tone(a, t, hz * 2, 0.06, v * 0.3, 0.15); tone(a, t, hz * 3.01, 0.03, v * 0.12, 0); } return a; } },
  send: { about: 'A message leaving: a small rising pop.', long: 0.5, make: (s, r) => { const a = silence(s); tone(a, 0, 420, 0.045, 0.5, 0.1, 2.4, 0.004); puff(a, 0, 0.05, 0.25, 'band', 2600, 0.9, r, 0.2, 0.03); return a; } },
  tap: { about: 'A finger on a phone.', long: 0.12, make: (s, r) => { const a = silence(s); puff(a, 0, 0.004, 0.8, 'band', 1900, 1.2, r); tone(a, 0, 240, 0.012, 0.25); return a; } },
  step: { about: 'A shoe on a concrete stair.', long: 0.3, make: (s, r) => { const a = silence(s), k = r.range(0.85, 1.15); tone(a, 0, 95 * k, 0.03, 0.55, 0, 0.7); puff(a, 0, 0.018, 0.7, 'band', 750 * k, 0.8, r); puff(a, 0.035, 0.012, 0.22, 'high', 3000, 0.7, r); return a; } },
  splash: { about: 'A tire through a puddle.', long: 1, make: (s, r) => { const a = silence(s); puff(a, 0, 0.14, 0.7, 'band', 1500, 0.5, r, -0.2, 0.04); puff(a, 0.06, 0.2, 0.35, 'high', 3500, 0.7, r, 0.3, 0.05); return a; } },
  clink: { about: 'Chopsticks on a bowl.', long: 0.5, make: (s, r) => { const a = silence(s), k = r.range(0.92, 1.1); for (const [m, v] of [[1, 0.2], [2.32, 0.13], [4.25, 0.07]]) tone(a, 0, 1750 * k * m, 0.05 / m + 0.015, v, r.range(-0.3, 0.3)); puff(a, 0, 0.003, 0.3, 'high', 3000, 0.7, r); return a; } },
  switch: { about: 'A wall switch, and a tube light catching.', long: 1.1, make: (s, r) => { const a = silence(s); puff(a, 0, 0.004, 1, 'band', 2400, 1, r); tone(a, 0, 320, 0.01, 0.4); puff(a, 0.045, 0.003, 0.6, 'band', 1700, 1, r); for (const t of [0.12, 0.2, 0.33]) tone(a, t, 3100, 0.02, 0.07, 0.2); return a; } },
  breath: { about: 'Someone out of breath, or holding back tears.', long: 1.4, make: (s, r) => { const a = silence(s); puff(a, 0, 0.16, 0.42, 'band', 1500, 0.9, r, 0, 0.18); puff(a, 0.55, 0.22, 0.3, 'band', 850, 0.9, r, 0, 0.16); return a; } },
};

/** Instruments: one note into the mix. `vel` 0 to 1. */
export const VOICES: Record<string, { about: string; tail: number; play: (s: Stereo, t: number, hz: number, long: number, vel: number, r: Rng) => void }> = {
  piano: { about: 'A soft felt piano.', tail: 3, play(s, t, hz, long, vel, r) {
    const from = Math.round(t * RATE), pan = Math.max(-0.5, Math.min(0.5, Math.log2(hz / 330) * 0.22)), ring = 2.6 * (220 / hz) ** 0.45, n = Math.min(s[0].length - from, Math.round((long + 1.6) * RATE));
    for (let h = 1; h <= 9 && hz * h < 9000; h++) { const f = hz * h * Math.sqrt(1 + 0.0004 * h * h), v = (vel * 0.3 * Math.exp(-(h - 1) * (1.05 - vel * 0.45))) / Math.sqrt(h), d = ring / (1 + (h - 1) * 0.55), ph = r.next() * TAU, l = v * Math.sqrt((1 - pan) / 2), g = v * Math.sqrt((1 + pan) / 2), w = TAU / RATE; for (let i = 0; i < n; i++) { const u = i / RATE, e = Math.min(1, u / 0.006) * (0.75 * Math.exp(-u / d) + 0.25 * Math.exp(-u / d / 2.6)) * (u > long ? Math.exp(-(u - long) / 0.35) : 1), x = Math.sin(ph + w * f * i) * e, y = Math.sin(ph + 0.4 + w * f * 1.0006 * i) * e; s[0][from + i] += x * l; s[1][from + i] += y * g; } }
    puff(s, t, 0.012, vel * 0.05, 'low', 500, 0.7, r, pan, 0.002); } },
  strings: { about: 'Slow strings, far back.', tail: 2, play(s, t, hz, long, vel, r) {
    const from = Math.round(t * RATE), n = Math.min(s[0].length - from, Math.round((long + 1.2) * RATE)); for (let k = 0; k < 4; k++) { const f = hz * (1 + (k - 1.5) * 0.0022), c = k % 2, ph = r.next(), wob = r.range(4.2, 5.4); let p = ph; for (let i = 0; i < n; i++) { const u = i / RATE, e = Math.min(1, u / 0.9) ** 1.5 * (u > long ? Math.max(0, 1 - (u - long) / 1.2) ** 2 : 1); p += (f * (1 + 0.0018 * Math.sin(TAU * wob * u))) / RATE; const q = TAU * p; s[c][from + i] += vel * 0.075 * e * (Math.sin(q) + 0.42 * Math.sin(2 * q) + 0.2 * Math.sin(3 * q) + 0.1 * Math.sin(4 * q) + 0.05 * Math.sin(5 * q)); } } } },
  bass: { about: 'A round low note.', tail: 1, play(s, t, hz, long, vel) { const from = Math.round(t * RATE), n = Math.min(s[0].length - from, Math.round((long + 0.6) * RATE)); for (let i = 0; i < n; i++) { const u = i / RATE, e = Math.min(1, u / 0.03) * Math.exp(-u / 3.5) * (u > long ? Math.max(0, 1 - (u - long) / 0.6) : 1), v = vel * 0.26 * e * (Math.sin(TAU * hz * u) + 0.25 * Math.sin(TAU * hz * 2 * u)); s[0][from + i] += v; s[1][from + i] += v; } } },
};
const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** 'A4' is 440. Sharps '#', flats 'b'. Null when it is not a note. */
export function pitch(n: string): number | null { const m = /^([A-G])([#b]?)(-?\d)$/.exec(n); return m ? 440 * 2 ** ((STEPS[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12 - 69) / 12) : null; }

/** A room around a sound: eight echoes that feed each other's tails. */
export function reverb(s: Stereo, seconds: number): Stereo {
  const out: Stereo = [new Float32Array(s[0].length), new Float32Array(s[0].length)]; [0, 1].forEach((c) => { const o = out[c], x = s[c]; for (const ms of [29.7, 37.1, 41.1, 43.7, 50.3, 56.9]) { const d = Math.round(((ms + c * 0.9) * RATE) / 1000), b = new Float32Array(d), g = 10 ** ((-3 * d) / RATE / seconds); let k = 0, lp = 0; for (let i = 0; i < x.length; i++) { const v = b[k]; lp += (v - lp) * 0.45; b[k] = x[i] + lp * g; o[i] += v / 6; if (++k === d) k = 0; } }
    for (const ms of [5, 1.7]) { const d = Math.round((ms * RATE) / 1000), b = new Float32Array(d); let k = 0; for (let i = 0; i < o.length; i++) { const v = b[k], y = v - 0.7 * o[i]; b[k] = o[i] + 0.7 * y; o[i] = y; if (++k === d) k = 0; } } filter(o, 'high', 160); }); return out;
}
