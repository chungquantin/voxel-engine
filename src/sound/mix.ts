import type { FilmDoc } from '../film.ts';
import { cuts } from '../film.ts';
import { Rng } from '../core/rng.ts';
import { readWav } from './voice.ts';
import { RATE, SOUNDS, VOICES, filter, pitch, reverb, silence, type Stereo } from './make.ts';

/** One sound in a film. A bed (rain, crickets) needs `to`; the others play once at `from`. */
export interface Cue { shot: string; /** Seconds within the shot. A bed's `to` may run on into later shots. */ from?: number; to?: number; sound: string; /** 1 is normal. */ volume?: number; /** -1 left to 1 right. */ pan?: number; /** Seconds a bed takes to come in and go out, 0.4 unless given. */ fade?: number }
/** A piece of music that starts at a shot. Notes are [beat, note, beats, loudness 0 to 1]. */
export interface Tune { shot: string; from?: number; /** Seconds from its start where it is faded away; it rings out by itself unless given. */ stop?: number; fade?: number; bpm: number; volume?: number; tracks: { voice: string; volume?: number; notes: [beat: number, note: string, beats: number, loud?: number][] }[] }
/** A recording of someone telling the story, .wav, beside the film. */
export interface Line { shot: string; from?: number; file: string; volume?: number }
export interface SoundDoc { /** Told lines. Everything else is turned down under them. */ voice?: Line[]; /** What is left of the rest while someone speaks, 0 to 1; 0.42 unless given. */ under?: number; cues?: Cue[]; music?: Tune[]; /** How loud the whole film is, LUFS; -16 suits phones. */ loudness?: number }

/** The whole film's sound, in stereo, brought to one loudness. */
export function mix(d: FilmDoc): { sound: Stereo; loudness: number; peak: number } {
  const list = cuts(d), total = list.reduce((n, c) => n + c.length, 0), out = silence(total), len = out[0].length, start = (shot: string) => list.find((c) => c.name === shot)!.from, doc = d.sound ?? {};
  (doc.cues ?? []).forEach((c, k) => {
    const m = SOUNDS[c.sound], t = start(c.shot) + (c.from ?? 0), long = m.long ?? Math.min(total, start(c.shot) + (c.to ?? 0)) - t, s = m.make(long, new Rng(`${c.sound}${k}`)), at = Math.round(t * RATE), n = Math.min(s[0].length, len - at), g = c.volume ?? 1, pan = c.pan ?? 0, fade = m.long ? 0.01 : Math.max(0.005, Math.min(c.fade ?? 0.4, long / 2));
    for (const ch of [0, 1]) { const side = g * (ch ? Math.min(1, 1 + pan) : Math.min(1, 1 - pan)); for (let i = 0; i < n; i++) { const u = i / RATE, e = m.long ? Math.min(1, (n - i) / RATE / fade) : Math.min(1, u / fade, (n - i) / RATE / fade); out[ch][at + i] += s[ch][i] * side * e; } }
  });
  for (const tune of doc.music ?? []) {
    const t0 = start(tune.shot) + (tune.from ?? 0), beat = 60 / tune.bpm, dry = silence(total), r = new Rng(tune.shot); for (const tr of tune.tracks) for (const [b, n, beats, loud] of tr.notes) { const t = t0 + b * beat + r.range(0, 0.012); if (t < total) VOICES[tr.voice].play(dry, t, pitch(n)!, beats * beat, (loud ?? 0.6) * (tr.volume ?? 1), r); }
    const wet = reverb(dry, 2.4), g = tune.volume ?? 1, stop = tune.stop === undefined ? Infinity : t0 + tune.stop, fade = tune.fade ?? 0.6; for (const ch of [0, 1]) for (let i = 0; i < len; i++) { const e = Math.max(0, Math.min(1, 1 - (i / RATE - stop) / fade)); if (e) out[ch][i] += (dry[ch][i] + wet[ch][i] * 0.5) * g * e; }
  }
  if (doc.voice?.length) {
    const talk = new Float32Array(len), low = doc.under ?? 0.42, busy = new Uint8Array(len);
    for (const l of doc.voice) { const w = readWav(l.file), at = Math.round((start(l.shot) + (l.from ?? 0)) * RATE), n = Math.min(len - at, Math.floor((w.data.length / w.rate) * RATE)), one = new Float32Array(Math.max(0, n)); for (let i = 0; i < n; i++) { const u = (i / RATE) * w.rate, k = Math.floor(u), f = u - k; one[i] = w.data[k] * (1 - f) + (w.data[k + 1] ?? 0) * f; }
      const g = 10 ** ((-19 - loudness([one, one])) / 20) * (l.volume ?? 1); for (let i = 0; i < n; i++) { talk[at + i] += one[i] * (Number.isFinite(g) ? g : 1); busy[at + i] = 1; } }
    // Down before the first word, back up after the last.
    let e = 1; const ease = 1 - Math.exp(-1 / (0.16 * RATE)), early = Math.round(0.2 * RATE); for (let i = 0; i < len; i++) { e += ((busy[Math.min(len - 1, i + early)] || busy[i] ? low : 1) - e) * ease; for (const c of [0, 1]) out[c][i] = out[c][i] * e + talk[i]; }
  }
  list.forEach((c) => { const s = d.shots[c.shot]; if (c.shot === list.length - 1 && s.fadeOut) { const a = Math.round((c.from + c.length - s.fadeOut) * RATE); for (const ch of out) for (let i = a; i < len; i++) ch[i] *= Math.cos((((i - a) / (len - a)) * Math.PI) / 2); } });
  // Loud moments are pressed down, not cut off, so nothing crackles.
  const want = doc.loudness ?? -16, top = 0.84; for (let pass = 0; pass < 3; pass++) { const now = loudness(out); if (!Number.isFinite(now) || !Number.isFinite(want) || Math.abs(now - want) < 0.1) break; const g = 10 ** ((want - now) / 20); press(out, g, top); }
  let peak = 0; for (const ch of out) for (const v of ch) peak = Math.max(peak, Math.abs(v)); return { sound: out, loudness: loudness(out), peak: 20 * Math.log10(peak || 1e-9) };
}
/** Raises everything by `g` and turns it down just before each peak that would pass `top`. */
function press(s: Stereo, g: number, top: number) {
  const n = s[0].length, ahead = Math.round(0.004 * RATE), need = new Float32Array(n); for (let i = 0; i < n; i++) { s[0][i] *= g; s[1][i] *= g; need[i] = Math.min(1, top / Math.max(1e-9, Math.abs(s[0][i]), Math.abs(s[1][i]))); }
  const back = 1 - Math.exp(-1 / (0.12 * RATE)); let e = 1; for (let i = 0; i < n; i++) { e = Math.min(need[i], e + (1 - e) * back); need[i] = e; } e = 1; for (let i = n - 1; i >= 0; i--) { e = Math.min(need[i], e + 1 / ahead); need[i] = e; } for (let i = 0; i < n; i++) { s[0][i] *= need[i]; s[1][i] *= need[i]; }
}
/** Loudness as broadcasters measure it (ITU-R BS.1770), in LUFS, of a stretch of sound. */
export function loudness(s: Stereo, from = 0, to = s[0].length / RATE): number {
  const parts = s.map((c) => { const x = c.slice(Math.round(from * RATE), Math.round(to * RATE)); for (const [b0, b1, b2, a1, a2] of [[1.53512485958697, -2.69169618940638, 1.19839281085285, -1.69065929318241, 0.73248077421585], [1, -2, 1, -1.99004745483398, 0.99007225036621]]) { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = x[i], y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; } } return x; }), size = Math.round(0.4 * RATE), hop = size / 4, p: number[] = [];
  for (let i = 0; i + size <= parts[0].length; i += hop) { let e = 0; for (const x of parts) for (let j = i; j < i + size; j++) e += x[j] * x[j]; p.push(e / size); } const db = (v: number) => -0.691 + 10 * Math.log10(v), mean = (a: number[]) => a.reduce((n, v) => n + v, 0) / a.length, loud = p.filter((v) => db(v) > -70); if (!loud.length) return -Infinity; const gate = db(mean(loud)) - 10; return db(mean(loud.filter((v) => db(v) > gate)));
}
export function wav(s: Stereo): Uint8Array {
  const n = s[0].length, b = new DataView(new ArrayBuffer(44 + n * 4)), text = (at: number, t: string) => { for (let i = 0; i < t.length; i++) b.setUint8(at + i, t.charCodeAt(i)); }; text(0, 'RIFF'); b.setUint32(4, 36 + n * 4, true); text(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 2, true); b.setUint32(24, RATE, true); b.setUint32(28, RATE * 4, true); b.setUint16(32, 4, true); b.setUint16(34, 16, true); text(36, 'data'); b.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) for (const c of [0, 1]) b.setInt16(44 + i * 4 + c * 2, Math.round(Math.max(-1, Math.min(1, s[c][i])) * 32767), true); return new Uint8Array(b.buffer);
}
export { filter };
/** Mistakes in a film's sound, said where they are. */
export function soundIssues(d: SoundDoc, shots: string[], err: (path: string, code: string, message: string) => void) {
  const shot = (p: string, s: string) => { if (!shots.includes(s)) err(`${p}.shot`, 'UNKNOWN_SHOT', `no shot called "${s}". Use one of: ${shots.join(', ')}.`); };
  (d.voice ?? []).forEach((l, i) => { const p = `sound.voice[${i}]`; shot(p, l.shot); if (!l.file) err(`${p}.file`, 'MISSING', 'needs a .wav file.'); });
  (d.cues ?? []).forEach((c, i) => { const p = `sound.cues[${i}]`, m = Object.hasOwn(SOUNDS, c.sound) ? SOUNDS[c.sound] : null; shot(p, c.shot); if (!m) err(`${p}.sound`, 'UNKNOWN_SOUND', `no sound called "${c.sound}". Use one of: ${Object.keys(SOUNDS).join(', ')}.`); else if (!m.long && !((c.to ?? 0) > (c.from ?? 0))) err(`${p}.to`, 'BAD_TIME', `"${c.sound}" goes on until told to stop: give a to after from.`); });
  (d.music ?? []).forEach((t, i) => { const p = `sound.music[${i}]`; shot(p, t.shot); if (!(t.bpm > 0)) err(`${p}.bpm`, 'BAD_TEMPO', 'must be above 0.'); t.tracks.forEach((r, j) => { if (!Object.hasOwn(VOICES, r.voice)) err(`${p}.tracks[${j}].voice`, 'UNKNOWN_VOICE', `use one of: ${Object.keys(VOICES).join(', ')}.`); r.notes.forEach(([b, n, l], k) => { if (pitch(n) === null) err(`${p}.tracks[${j}].notes[${k}]`, 'BAD_NOTE', `"${n}" is not a note. Write them like C4, F#5 or Bb3.`); else if (!(b >= 0 && l > 0)) err(`${p}.tracks[${j}].notes[${k}]`, 'BAD_TIME', 'needs a beat from 0 and a length above 0.'); }); }); });
}
