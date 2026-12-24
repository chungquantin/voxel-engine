import { relative } from 'node:path';
import type { Actor, Key, SceneDoc, ModelDoc } from '../src/core/doc.ts';
import { groups, heard, type Caption, type FilmDoc, type ShotDoc, type SoundDoc, type Told } from '../src/node.ts';

/** What every told story shares: shot lengths and key moments that follow the voice, and words that light up as they are said. */
export type Mood = Exclude<SceneDoc['mood'], string | undefined>; export type Camera = NonNullable<SceneDoc['camera']>;
/** One thing in a shot. */
export const one = (id: string, model: string, at: Actor['at'], more: Partial<Actor> = {}): Actor => ({ id, model, at, ...more });
/** From one value to another over a time. A camera that never quite stops keeps a still picture alive. */
export const drift = <T>(a: T, b: T, long: number) => ({ keys: [[0, a], [long, b]] as Key<T>[] });
/** Keys at spoken moments. A faster or slower reader moves the words, so a key never comes before the one ahead of it. */
export const keys = <T>(...list: Key<T>[]) => { let last = -1; return { keys: list.map(([t, v, e]): Key<T> => { last = Math.max(0, t, last + 0.02); return e ? [last, v, e] : [last, v]; }) }; };

/** Aims lower by `k` of the framing, which lifts the subject clear of the captions. */
export const raise = (camera: Camera, k = 0.22): Camera => {
  type P = [number, number, number]; const r = camera.radius!, size = (t: number): number => { if (typeof r === 'number') return r; const i = r.keys.findIndex(([x]) => x > t); if (i < 0) return r.keys.at(-1)![1]; if (!i) return r.keys[0][1]; const [a, u] = r.keys[i - 1], [b, v] = r.keys[i]; return u + ((v - u) * (t - a)) / (b - a); };
  const list: Key<P>[] = Array.isArray(camera.target) ? [0, ...(typeof r === 'number' ? [] : r.keys.map(([t]) => t).filter((t) => t > 0))].map((t) => [t, camera.target as P]) : (camera.target as { keys: Key<P>[] }).keys;
  return { ...camera, target: { keys: list.map(([t, [x, y, z], ...e]) => [t, [x, y - k * size(t), z], ...e] as Key<P>) } };
};

export interface Setup { /** import.meta.dirname */ dir: string; lines: Told[]; reader: 'clone' | 'takes'; models: ModelDoc[]; /** Quiet after a line, in seconds, where the picture needs it. */ rest?: Record<string, number> }
export function story({ dir, lines, reader, models, rest = {} }: Setup) {
  const LEAD = 0.15, voice = `${dir}/voice`, said = heard(lines, reader === 'clone' ? `${voice}/clone` : voice, `${voice}/draft`), all = new Map(models.map((m) => [m.name, m]));
  const len: Record<string, number> = Object.fromEntries(said.map((s) => [s.name, Math.ceil((s.seconds + LEAD + (rest[s.name] ?? 0.22)) * 24) / 24]));
  const shots: ShotDoc[] = [], notes: Caption[] = [];
  return {
    /** Seconds of each shot. */ len,
    /** When a word is said, in seconds of its shot. */
    when(shot: string, word: string): number { const w = said.find((s) => s.name === shot)?.words.find((x) => x.text.startsWith(word)); if (!w) throw new Error(`"${word}" is not said in ${shot}`); return w.from + LEAD; },
    add(name: string, note: string, mood: Mood, actors: Actor[], camera: Camera, cut: Partial<ShotDoc> = {}, more: Partial<SceneDoc> = {}) {
      if (!len[name]) throw new Error(`There is no line called ${name} in script.ts`);
      const used = Object.fromEntries([...new Set(actors.map((a) => a.model))].map((m) => { if (!all.has(m)) throw new Error(`There is no model called ${m}`); return [m, all.get(m)!]; }));
      shots.push({ name, length: len[name], scene: { voxel: 1, kind: 'scene', name, note, models: used, actors, mood, camera, length: len[name], ...more }, ...cut });
    },
    /** Small print: a source, or "Hình minh họa". `at` 0.775 puts it under the captions, for shots with signs or windows at the top. */
    small(shot: string, text: string, from = 0.3, at = 0.115) { notes.push({ shot, from, to: len[shot] - 0.1, text, style: 'note', at }); },
    film(name: string, note: string, sound: Pick<SoundDoc, 'cues' | 'music'>): FilmDoc {
      const left = lines.filter((l) => !shots.some((s) => s.name === l.name)); if (left.length) throw new Error(`No shot yet for: ${left.map((l) => l.name).join(', ')}`);
      const told = said.flatMap((s) => { const list = groups(s.words); return list.flatMap((g, i) => g.map((w, k): Caption => ({ shot: s.name, from: +(w.from + LEAD).toFixed(3), to: +((k < g.length - 1 ? g[k + 1].from : Math.min(w.to + 0.25, list[i + 1]?.[0].from ?? w.to + 0.25)) + LEAD).toFixed(3), text: g.map((x) => x.text).join(' '), style: 'told', mark: k, at: 0.72 }))); });
      return { voxel: 1, kind: 'film', name, note, size: [1080, 1920], fps: 24, shots, captions: [...told, ...notes], sound: { under: 0.4, voice: said.map((s) => ({ shot: s.name, from: LEAD, file: relative(dir, s.file) })), ...sound } };
    },
  };
}
