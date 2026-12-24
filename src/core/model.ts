import { DocError, type Clip, type ModelDoc, type Shape } from './doc.ts';
import { clipsOf, poseOf } from './clips.ts';
import { intHex } from './color.ts';
import { FULL, GLOW, Grid, TEAM } from './grid.ts';
import { compose, mul, type Mat4, type Vec3 } from './math.ts';
import { mixer, type Mix } from './paint.ts';
import { draw } from './shapes.ts';
import { validateModel } from './validate.ts';

export interface Part { name: string; grid: Grid; pivot: Vec3; /** Index of the parent, or -1. */ parent: number }
export interface Model { name: string; unit: number; parts: Part[]; /** Parents before children. */ order: number[]; clips: Record<string, Clip>; doc: ModelDoc }
const cache = new WeakMap<ModelDoc, Model>();

/** Document to voxels. Throws a DocError listing everything wrong at once. */
export function buildModel(doc: ModelDoc): Model {
  const old = cache.get(doc); if (old) return old;
  const bad = validateModel(doc); if (bad.length) throw new DocError(bad);
  const mixes = new Map<string, Mix>(), mix = (p: string) => { let m = mixes.get(p); if (!m) mixes.set(p, (m = mixer(doc.paints?.[p] ?? p))); return m; };
  const names = doc.parts.map((p) => p.name), grids = new Map<string, Grid>();
  for (const p of doc.parts) if (!p.mirrorOf) { const g = new Grid(); for (const s of p.shapes!) draw(g, s, mix); grids.set(p.name, g); }
  const parts = doc.parts.map((p): Part => {
    const from = p.mirrorOf ? doc.parts[names.indexOf(p.mirrorOf)] : p, v = p.pivot ?? from.pivot ?? [0, 0, 0], parent = p.parent ?? from.parent;
    return { name: p.name, grid: p.mirrorOf ? grids.get(p.mirrorOf)!.mirror() : grids.get(p.name)!, pivot: p.mirrorOf && !p.pivot ? [-v[0], v[1], v[2]] : [...v], parent: parent ? names.indexOf(parent) : -1 };
  });
  const depth = (i: number): number => (parts[i].parent < 0 ? 0 : 1 + depth(parts[i].parent));
  const m: Model = { name: doc.name, unit: doc.unit ?? 1 / 16, parts, order: parts.map((_, i) => i).sort((a, b) => depth(a) - depth(b)), clips: clipsOf(doc), doc };
  cache.set(doc, m); return m;
}

/** Where every part is, from part voxels to blocks. */
export function poseModel(m: Model, clip: string | undefined, t: number, root?: Mat4): Mat4[] {
  const c = clip ? m.clips[clip] : undefined, r = poseOf(c, 'root', t), u = m.unit, out: Mat4[] = [];
  let base = mul(compose([0, 0, 0], [0, 0, 0], [u, u, u]), compose(r.move, r.rot, r.scale)); if (root) base = mul(root, base);
  for (const i of m.order) { const p = m.parts[i], q = poseOf(c, p.name, t), o = p.parent < 0 ? [0, 0, 0] : m.parts[p.parent].pivot; out[i] = mul(p.parent < 0 ? base : out[p.parent], compose(p.pivot.map((v, k) => v - o[k] + q.move[k]), q.rot, q.scale)); }
  return out;
}

/** Any voxel source with parts on pivots, such as a model made by a game's own code, turned into a document. */
export interface Loose { name: string; pivot: Vec3; parent?: string; each: (put: (x: number, y: number, z: number, hex: string, glow?: boolean, team?: boolean) => void) => void }
export function fromParts(name: string, parts: Loose[], more: Partial<ModelDoc> = {}): ModelDoc {
  return { voxel: 1, kind: 'model', name, ...more, parts: parts.map((p) => { const g = new Grid(); p.each((x, y, z, hex, glow, team) => g.set(x, y, z, parseInt(hex.slice(1), 16) | (glow ? GLOW : 0) | (team ? TEAM : 0))); return { name: p.name, pivot: p.pivot, ...(p.parent ? { parent: p.parent } : {}), shapes: [packCells(g)] }; }) };
}
export function packCells(g: Grid): Shape {
  const colors: string[] = [], glows: number[] = [], teams: number[] = [], runs: number[] = [], index = new Map<number, number>(), cells: number[][] = [];
  g.each((x, y, z, c) => { const k = c & ~FULL; let i = index.get(k); if (i === undefined) { index.set(k, (i = colors.length)); colors.push(intHex(k)); if (k & GLOW) glows.push(i); if (k & TEAM) teams.push(i); } cells.push([y, z, x, i]); });
  cells.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  for (const [y, z, x, c] of cells) { const e = runs.length - 5; if (e >= 0 && runs[e + 1] === y && runs[e + 2] === z && runs[e + 4] === c && runs[e] + runs[e + 3] === x) runs[e + 3]++; else runs.push(x, y, z, 1, c); }
  return { shape: 'cells', colors, runs, ...(glows.length ? { glows } : {}), ...(teams.length ? { teams } : {}) };
}
