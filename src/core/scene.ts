import { DocError, type Actor, type ModelDoc, type Mood, type SceneDoc } from './doc.ts';
import { linear, type Rgb } from './color.ts';
import { GLOW } from './grid.ts';
import { LINEAR } from './color.ts';
import { apply, compose, mul, type Mat4, type Vec3 } from './math.ts';
import { buildModel, poseModel, type Model } from './model.ts';
import { Rng } from './rng.ts';
import { isKeys, since, valueAt } from './track.ts';
import { validateScene } from './validate.ts';

export const MOODS: Record<string, Mood> = {
  studio: { sun: '#fff1dc', power: 2.6, from: [-38, 52], sky: '#c9d8f2', earth: '#8a7668', fill: 0.95, back: ['#454b63', '#2b2f42'], lamps: 0.7 },
  day: { sun: '#fff0cf', power: 3.0, from: [-42, 50], sky: '#a9d0f5', earth: '#8f8262', fill: 0.95, back: ['#8ec5ea', '#d9ecef'], lamps: 0.25 },
  dawn: { sun: '#ffb48a', power: 2.5, from: [-64, 20], sky: '#a9b4e6', earth: '#8d6a66', fill: 0.85, back: ['#7f8fc9', '#ffc9a3'], lamps: 0.8 },
  dusk: { sun: '#ff9a62', power: 2.0, from: [58, 17], sky: '#7a78c4', earth: '#5e4358', fill: 0.72, back: ['#39336b', '#f08a63'], lamps: 1.5 },
  night: { sun: '#8fa9ff', power: 0.75, from: [40, 48], sky: '#4b5ba6', earth: '#2b2740', fill: 0.42, back: ['#0f1430', '#29305e'], lamps: 2.2 },
};

/** A light made by glowing voxels. */
export interface Lamp { at: Vec3; rgb: Rgb; power: number; /** Lights nothing outside this box. */ room?: number[] }
export interface Item { actor: string; model: Model; parts: Mat4[]; team: Rgb }
export interface View { target: Vec3; radius: number; turn: number; tilt: number; fov: number; blur?: number }
export interface Frame { items: Item[]; lamps: Lamp[]; view: View; mood: Mood }
export interface Scene { doc: SceneDoc; models: Record<string, Model>; placed: Actor[]; mood: Mood; length: number; fps: number; size: [number, number]; still: View }

/** Checks everything, settles random placement, and works out a camera when the document leaves it out. */
export function buildScene(doc: SceneDoc, docs: Record<string, ModelDoc> = doc.models as Record<string, ModelDoc>): Scene {
  const bad = validateScene(doc, docs, Object.keys(MOODS)); if (bad.length) throw new DocError(bad);
  const models = Object.fromEntries(Object.entries(docs).map(([k, d]) => { try { return [k, buildModel(d)]; } catch (e) { if (e instanceof DocError) throw new DocError(e.issues.map((i) => ({ ...i, path: `models.${k}: ${i.path}` }))); throw e; } }));
  // Random copies keep clear of the full width of what is placed by hand, everywhere it walks, and of each other.
  const placed: Actor[] = [], spots: [x: number, z: number, wide: number][] = [], wide = (a: Actor) => { const b = boundsOf([{ actor: '', model: models[a.model], parts: poseModel(models[a.model], undefined, 0), team: [1, 1, 1] }]); return b ? (Math.max(b.max[0] - b.min[0], b.max[2] - b.min[2]) / 2) : 0; };
  for (const a of doc.actors) if (!a.scatter && !a.hold && !doc.actors.some((b) => b.on === a.id) && !(!a.on && valueAt(a.at, 0, [0, 0, 0] as Vec3)[1] > 1)) {
    const w = wide(a) * valueAt(a.scale, 0, 1), at = a.at, k = isKeys(at) ? at.keys : [[0, at ?? [0, 0, 0]] as [number, Vec3]];
    k.forEach(([, p], i) => { const q = k[i + 1]?.[1] ?? p, n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[2] - p[2]) / 0.5)); for (let j = 0; j < n; j++) spots.push([p[0] + ((q[0] - p[0]) * j) / n, p[2] + ((q[2] - p[2]) * j) / n, w]); });
  }
  for (const a of doc.actors) {
    if (!a.scatter) { placed.push(a); continue; }
    const s = a.scatter, r = new Rng(s.seed ?? a.id), [x0, z0, x1, z1] = s.area, ground = doc.actors.find((b) => b.id === a.on), w = wide(a); let n = 0;
    for (let tries = 0; n < s.count && tries < s.count * 40; tries++) {
      const x = r.range(x0, x1), z = r.range(z0, z1), turn = r.int(0, 3) * 90, size = r.range(...(s.size ?? [0.9, 1.15]));
      if (spots.some(([u, v, o]) => Math.hypot(u - x, v - z) < o + w * size + (s.clear ?? 0.1)) || (ground && topOf(models[ground.model], ground, x, z) === null)) continue;
      spots.push([x, z, w * size]); placed.push({ ...a, scatter: undefined, id: `${a.id}#${n++}`, at: [x, 0, z], turn, scale: size });
    }
  }
  const size = doc.size ?? [960, 540], scene: Scene = { doc, models, placed, mood: moodOf(doc.mood), length: doc.length ?? 0, fps: doc.fps ?? 24, size, still: null as never };
  scene.still = frameAll(scene); return scene;
}
export function moodOf(m: SceneDoc['mood']): Mood { if (typeof m === 'string') return MOODS[m]; const { base = 'studio', ...rest } = m ?? {}; return { ...MOODS[base], ...rest }; }

const tops = new WeakMap<Model, Map<number, number>>();
/** Height of a still model at a place in the scene, or null past its edge. Turned ground is read as if it were not turned. */
export function topOf(m: Model, a: Actor, x: number, z: number): number | null {
  let t = tops.get(m); if (!t) { tops.set(m, (t = new Map())); for (const p of m.parts) p.grid.each((a, b, c) => { const X = a + p.pivot[0], Z = c + p.pivot[2], k = (X + 2048) * 4096 + Z + 2048; t!.set(k, Math.max(t!.get(k) ?? -1e9, b + 1 + p.pivot[1])); }); }
  const at = valueAt(a.at, 0, [0, 0, 0] as Vec3), s = valueAt(a.scale, 0, 1) * m.unit, y = t.get((Math.floor((x - at[0]) / s) + 2048) * 4096 + Math.floor((z - at[2]) / s) + 2048);
  return y === undefined ? null : at[1] + y * s;
}
const spot = (s: Scene, a: Actor, t: number): Vec3 => {
  const p = [...valueAt(a.at, t, [0, 0, 0] as Vec3, 'linear')] as Vec3, g = a.on ? s.placed.find((b) => b.id === a.on) : undefined;
  // Averages a few steps around the feet, so walking over blocky ground glides instead of popping.
  if (g) { const h: number[] = [], m = s.models[g.model], moving = typeof a.at === 'object' && !Array.isArray(a.at); for (const [u, v] of moving ? [[0, 0], [0.15, 0], [-0.15, 0], [0, 0.15], [0, -0.15]] : [[0, 0]]) { const y = topOf(m, g, p[0] + u, p[2] + v); if (y !== null) h.push(y); } if (h.length) p[1] += h.reduce((q, y) => q + y, 0) / h.length; }
  return p;
};
function heading(s: Scene, a: Actor, t: number): number {
  if (a.turn !== 'path') return valueAt(a.turn, t, 0);
  if (!isKeys(a.at)) return 0; const deg = (p: Vec3, q: Vec3) => (Math.hypot(q[0] - p[0], q[2] - p[2]) > 1e-3 ? (Math.atan2(q[0] - p[0], q[2] - p[2]) * 180) / Math.PI : null), w = 0.12, O: Vec3 = [0, 0, 0];
  const now = deg(valueAt(a.at, Math.max(0, t - w), O, 'linear'), valueAt(a.at, t + w, O, 'linear')); if (now !== null) return now;
  // Standing still: keep facing the way of the last step taken, or of the first one to come.
  const k = a.at.keys; let first: number | null = null, last: number | null = null; for (let i = 1; i < k.length; i++) { const h = deg(k[i - 1][1], k[i][1]); if (h === null) continue; first ??= h; if (k[i][0] <= t + w) last = h; } if (last ?? first) return (last ?? first)!;
  return 0;
}

const glows = new WeakMap<Model, { part: number; at: Vec3; rgb: Rgb; power: number }[]>();
/** One lamp per part with glowing cells, in the middle of them. */
function lampsOf(m: Model) {
  let l = glows.get(m); if (l) return l; l = [];
  m.parts.forEach((p, part) => { let n = 0; const at: Vec3 = [0, 0, 0], rgb: Rgb = [0, 0, 0]; p.grid.each((x, y, z, c) => { if (!(c & GLOW)) return; n++; at[0] += x + 0.5; at[1] += y + 0.5; at[2] += z + 0.5; rgb[0] += LINEAR[(c >> 16) & 255]; rgb[1] += LINEAR[(c >> 8) & 255]; rgb[2] += LINEAR[c & 255]; }); if (n) l!.push({ part, at: at.map((v) => v / n) as Vec3, rgb: rgb.map((v) => v / n) as Rgb, power: Math.min(2.2, Math.sqrt(n) * 0.3) * (m.unit * 16) }); });
  glows.set(m, l); return l;
}

/** The heart of the engine: everything in the scene at one moment. Nothing is remembered between calls, so any frame can be made on its own, in any order. */
export function frameAt(s: Scene, t: number): Frame {
  const items: Item[] = [], lamps: Lamp[] = [], by = new Map<string, Item>();
  for (const a of s.placed) {
    if (a.during && (t < a.during[0] || t >= a.during[1])) continue;
    const m = s.models[a.model], k = valueAt(a.scale, t, 1), clip = valueAt<string>(a.clip, t, m.clips.idle ? 'idle' : 'rest'), turn = heading(s, a, t); let root: Mat4;
    if (a.hold) { const h = by.get(a.hold.actor); if (!h) continue; const i = h.model.parts.findIndex((p) => p.name === a.hold!.part), f = 1 / h.model.unit; root = mul(h.parts[i], compose(valueAt(a.at, t, [0, 0, 0] as Vec3), [0, turn, 0], [k * f, k * f, k * f])); }
    else root = compose(spot(s, a, t), [0, turn, 0], [k, k, k]);
    // Copies start out of step with each other.
    const parts = poseModel(m, clip, since(a.clip, t) * (a.speed ?? 1) + (a.id.includes('#') ? new Rng(a.id).next() * 3 : 0), root), it: Item = { actor: a.id, model: m, parts, team: linear(a.team ?? '#d9574a') };
    items.push(it); by.set(a.id, it); for (const l of lampsOf(m)) { const at = apply(parts[l.part], ...l.at), room = s.doc.rooms?.find((r) => at.every((v, i) => v >= r[i] && v <= r[i + 3])); lamps.push({ at, rgb: l.rgb, power: l.power * k, ...(room ? { room } : {}) }); }
  }
  const c = s.doc.camera ?? {}, v = s.still, view: View = { target: [...valueAt(c.target, t, v.target)] as Vec3, radius: valueAt(c.radius, t, v.radius), turn: valueAt(c.turn, t, v.turn), tilt: valueAt(c.tilt, t, v.tilt), fov: v.fov, ...(c.blur !== undefined ? { blur: valueAt(c.blur, t, 0) } : {}) };
  if (c.follow) { const a = s.placed.find((b) => b.id === c.follow); if (a) { const p = spot(s, a, t); view.target = [p[0], p[1] + (c.target ? view.target[1] : 0.8), p[2]]; } }
  return { items, lamps, view, mood: s.mood };
}

/** Corners of everything at a moment, in blocks. */
export function boundsOf(items: Item[]): { min: Vec3; max: Vec3 } | null {
  const min: Vec3 = [1e9, 1e9, 1e9], max: Vec3 = [-1e9, -1e9, -1e9]; let any = false;
  for (const it of items) it.model.parts.forEach((p, i) => { const b = p.grid.bounds(); if (!b) return; any = true; for (let k = 0; k < 8; k++) { const q = apply(it.parts[i], k & 1 ? b.max[0] : b.min[0], k & 2 ? b.max[1] : b.min[1], k & 4 ? b.max[2] : b.min[2]); for (let j = 0; j < 3; j++) { min[j] = Math.min(min[j], q[j]); max[j] = Math.max(max[j], q[j]); } } });
  return any ? { min, max } : null;
}
function frameAll(s: Scene): View {
  const v: View = { target: [0, 0.8, 0], radius: 2, turn: 36, tilt: 28, fov: s.doc.camera?.fov ?? 24 }, grounds = new Set(s.placed.map((a) => a.on)); s.still = v; const c = s.doc.camera; if (c?.target !== undefined && c.radius !== undefined) return v;
  const all = frameAt(s, 0).items, main = all.filter((i) => !grounds.has(i.actor) && !i.actor.includes('#')), b = boundsOf(main.length ? main : all);
  if (b) { v.target = [0, 1, 2].map((k) => (b.min[k] + b.max[k]) / 2) as Vec3; v.radius = Math.max(0.3, Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]) / 2) * 1.12; }
  return v;
}
/** A model on its own, as a scene. */
export function sceneOf(doc: ModelDoc, more: Partial<SceneDoc> & { clip?: string; team?: string; turn?: number } = {}): SceneDoc {
  const { clip, team, turn, ...rest } = more; return { voxel: 1, kind: 'scene', name: doc.name, models: { it: doc }, actors: [{ id: doc.name, model: 'it', clip: clip ?? 'rest', ...(team ? { team } : {}), ...(turn ? { turn } : {}) }], ...rest };
}
