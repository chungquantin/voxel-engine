import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { Issue, SceneDoc } from './core/doc.ts';
import type { Options, Picture } from './draw/render.ts';
import { soundIssues, type SoundDoc } from './sound/mix.ts';
import { letter, type Lettering } from './out/text.ts';

/** Several shots cut together. Each shot is a scene of its own, so it can have its own place, light and camera. */
export interface FilmDoc { voxel: 1; kind: 'film'; name: string; note?: string; size?: [number, number]; fps?: number; shots: ShotDoc[]; captions?: Caption[]; sound?: SoundDoc }
export interface ShotDoc { name: string; scene: SceneDoc | string; /** Seconds into the scene to start. */ from?: number; /** Seconds; the scene's own length unless given. */ length?: number; /** Seconds of coming out of, and going into, black. */ fadeIn?: number; fadeOut?: number }
/** Words on the picture. Give the shot it belongs to and seconds within that shot; it may run on into the next ones. */
export interface Caption { shot: string; from?: number; to: number; text: string; /** line: spoken over the picture. left, right: messages. title: large. told: follows a voice, one word lit. note: small print, such as a source. */ style?: 'line' | 'left' | 'right' | 'title' | 'told' | 'note'; /** told: the word being said, counted from 0. */ mark?: number; /** Height of its middle, 0 top to 1 bottom. */ at?: number }

export const lengthOf = (s: ShotDoc) => s.length ?? (typeof s.scene === 'string' ? 3 : s.scene.length ?? 3);
export function validateFilm(d: FilmDoc): Issue[] {
  const out: Issue[] = [], err = (path: string, code: string, message: string) => { out.push({ level: 'error', code, path, message }); }; if (!Array.isArray(d.shots) || !d.shots.length) { err('shots', 'MISSING', 'needs a list of shots.'); return out; } const names = d.shots.map((s) => s.name);
  d.shots.forEach((s, i) => { if (!s.name || names.indexOf(s.name) !== i) err(`shots[${i}].name`, 'BAD_NAME', 'needs a name no other shot has.'); if (!s.scene) err(`shots[${i}].scene`, 'MISSING', 'needs a scene or a path to one.'); if (!(lengthOf(s) > 0)) err(`shots[${i}].length`, 'BAD_LENGTH', 'must be above 0 seconds.'); });
  (d.captions ?? []).forEach((c, i) => { const p = `captions[${i}]`; if (!names.includes(c.shot)) err(`${p}.shot`, 'UNKNOWN_SHOT', `no shot called "${c.shot}". Use one of: ${names.join(', ')}.`); if (!c.text) err(`${p}.text`, 'MISSING', 'needs text.'); if (!(c.to > (c.from ?? 0))) err(`${p}.to`, 'BAD_TIME', 'must be after from.'); if (c.style && !['line', 'left', 'right', 'title', 'told', 'note'].includes(c.style)) err(`${p}.style`, 'UNKNOWN_STYLE', 'use line, left, right, title, told or note.'); }); if (d.sound) soundIssues(d.sound, names, err); return out;
}
export interface Cut { shot: number; name: string; from: number; length: number }
export function cuts(d: FilmDoc): Cut[] { let t = 0; return d.shots.map((s, shot) => { const c = { shot, name: s.name, from: t, length: lengthOf(s) }; t += c.length; return c; }); }

/** Pictures at the given times of a film, in order, made on many cores but holding only a few at once. */
export async function* reel(d: FilmDoc, times: number[], o: Options & { captions?: boolean }): AsyncGenerator<Picture> {
  const list = cuts(d), words = o.captions === false ? [] : d.captions ?? [], art: Lettering[] = letter(words, o.width, o.height), spans = words.map((c) => { const s = list.find((q) => q.name === c.shot)!; return [s.from + (c.from ?? 0), s.from + c.to]; });
  const jobs = times.map((t) => { const c = list.findLast((q) => t >= q.from - 1e-6) ?? list[0]; return { shot: c.shot, t: (d.shots[c.shot].from ?? 0) + t - c.from }; }), file = new URL(import.meta.url.endsWith('.ts') ? './worker.ts' : './worker.js', import.meta.url), n = Math.min(8, Math.max(1, availableParallelism() - 3), times.length);
  const pool: Worker[] = [], got = new Map<number, Picture>(); let next = 0, sent = 0, wake = () => {}, failed: Error | null = null; const idle: Worker[] = [], feed = () => { while (idle.length && next < jobs.length && next < sent + n * 4) { const w = idle.pop()!, i = next++; w.postMessage({ i, ...jobs[i] }); } };
  try {
    for (let k = 0; k < n; k++) { const w = new Worker(file, { workerData: { docs: d.shots.map((s) => s.scene), options: { ...o, captions: undefined } } }); pool.push(w); idle.push(w); w.on('message', ({ i, p }: { i: number; p: Picture }) => { got.set(i, p); idle.push(w); feed(); wake(); }); w.on('error', (e) => { failed = e as Error; wake(); }); }
    feed();
    for (; sent < jobs.length; ) {
      while (!got.has(sent)) { if (failed) throw failed; await new Promise<void>((r) => (wake = r)); } const p = got.get(sent)!, t = times[sent], c = list[jobs[sent].shot], s = d.shots[c.shot], at = t - c.from; got.delete(sent); sent++; feed();
      const dim = Math.min(1, s.fadeIn ? at / s.fadeIn : 1, s.fadeOut ? (c.length - at) / s.fadeOut : 1); if (dim < 1) { const k = Math.max(0, dim); for (let i = 0; i < p.data.length; i += 4) { p.data[i] *= k; p.data[i + 1] *= k; p.data[i + 2] *= k; } }
      spans.forEach(([a, b], i) => { if (t >= a && t < b) lay(p, art[i], words[i].style === 'told' ? 1 : Math.min(1, (t - a) / 0.2, (b - t) / 0.2)); }); yield p;
    }
  } finally { for (const w of pool) void w.terminate(); }
}
function lay(p: Picture, a: Lettering, k: number) {
  for (let y = Math.max(0, -a.y); y < a.height && y + a.y < p.height; y++) for (let x = Math.max(0, -a.x); x < a.width && x + a.x < p.width; x++) { const i = (y * a.width + x) * 4, m = (a.data[i + 3] / 255) * k; if (!m) continue; const j = ((y + a.y) * p.width + x + a.x) * 4; for (let c = 0; c < 3; c++) p.data[j + c] += (a.data[i + c] - p.data[j + c]) * m; }
}
