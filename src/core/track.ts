import type { Ease, Key, Track } from './doc.ts';
const EASE: Record<Ease, (t: number) => number> = { linear: (t) => t, smooth: (t) => t * t * (3 - 2 * t), in: (t) => t * t, out: (t) => 1 - (1 - t) ** 2, hold: () => 0 };
export const EASE_NAMES = Object.keys(EASE) as Ease[];

/** Value of a list of keys at a time. Numbers and vectors blend; text switches when its key is reached. */
export function sample<T>(keys: readonly Key<T>[], t: number, plain: Ease = 'smooth'): T {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t0, a, e] = keys[i - 1], [t1, b] = keys[i]; if (t >= t1) continue;
    if (typeof a === 'string') return a;
    const k = EASE[e ?? plain]((t - t0) / (t1 - t0));
    return (typeof a === 'number' ? a + ((b as number) - a) * k : (a as number[]).map((v, j) => v + ((b as number[])[j] - v) * k)) as T;
  }
  return keys[keys.length - 1][1];
}
export const isKeys = <T>(v: Track<T> | undefined): v is { keys: Key<T>[]; loop?: boolean } => typeof v === 'object' && v !== null && !Array.isArray(v) && 'keys' in v;
export function valueAt<T>(v: Track<T> | undefined, t: number, or: T, plain: Ease = 'smooth'): T {
  if (v === undefined) return or; if (!isKeys(v)) return v as T;
  const end = v.keys[v.keys.length - 1][0]; return sample(v.keys, v.loop && end > 0 ? t % end : t, plain);
}
/** When the current key began, so a clip that starts mid-scene starts from its first frame. */
export const since = <T>(v: Track<T> | undefined, t: number) => { let s = 0; if (isKeys(v)) for (const [k] of v.keys) if (k <= t) s = k; return t - s; };
