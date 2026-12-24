import type { Issue, ModelDoc } from './doc.ts';
import { DocError } from './doc.ts';
import { TEAM } from './grid.ts';
import { mesh } from './mesh.ts';
import { buildModel, type Model } from './model.ts';
import { validateModel } from './validate.ts';

export interface PartFacts { name: string; voxels: number; triangles: number; /** Rest position in model voxels. */ min: number[]; max: number[] }
export interface Report { ok: boolean; name: string; voxels: number; triangles: number; /** Width, height, depth in blocks. */ blocks: number[]; clips: string[]; parts: PartFacts[]; issues: Issue[] }

/** Finds the mistakes a picture hides: loose voxels, parts that do not touch, models that hover, paint nobody used. */
export function checkModel(doc: ModelDoc): Report {
  const issues: Issue[] = validateModel(doc); const none: Report = { ok: false, name: doc?.name ?? '', voxels: 0, triangles: 0, blocks: [0, 0, 0], clips: [], parts: [], issues }; if (issues.length) return none;
  let m: Model; try { m = buildModel(doc); } catch (e) { if (e instanceof DocError) return { ...none, issues: e.issues }; throw e; }
  const warn = (code: string, path: string, message: string, fix: string) => issues.push({ level: 'warn', code, path, message, fix });
  const parts: PartFacts[] = []; let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; const used = new Set<string>();
  m.parts.forEach((p, i) => {
    const at = `parts[${i}]`, b = p.grid.bounds(); for (const t of p.grid.tags.values()) used.add(t);
    if (p.grid.lost) issues.push({ level: 'error', code: 'OUT_OF_REACH', path: at, message: `${p.grid.lost} voxels of "${p.name}" fall outside the 1024-voxel limit.`, fix: 'Move the shapes nearer the pivot, or use a larger unit.' });
    if (!b) { issues.push({ level: 'error', code: 'EMPTY_PART', path: at, message: `"${p.name}" has no voxels.`, fix: 'Add a shape, or remove the part.' }); return; }
    const min = b.min.map((v, k) => v + p.pivot[k]), max = b.max.map((v, k) => v + p.pivot[k]); lo = lo.map((v, k) => Math.min(v, min[k])); hi = hi.map((v, k) => Math.max(v, max[k]));
    parts.push({ name: p.name, voxels: p.grid.count, triangles: mesh(p.grid).count * 2, min, max });
    const bits = islands(p.grid); if (bits.length > 1) { const s = bits[1]; warn('LOOSE_VOXELS', at, `"${p.name}" is in ${bits.length} separate pieces; one of ${s.n} voxels sits at [${s.at}] (from the pivot).`, 'Join it with another shape, or give it its own part if that is meant.'); }
  });
  // A part should touch another: its box, grown by one voxel, must meet some cell of the rest of the model.
  if (m.parts.length > 1) m.parts.forEach((p, i) => {
    const world = (q: typeof p, x: number, y: number, z: number) => [Math.round(p.pivot[0] - q.pivot[0]) + x, Math.round(p.pivot[1] - q.pivot[1]) + y, Math.round(p.pivot[2] - q.pivot[2]) + z] as const; let touch = !p.grid.count;
    for (const k of p.grid.cells.keys()) { if (touch) break; const x = (k >> 20) - 512, y = ((k >> 10) & 1023) - 512, z = (k & 1023) - 512; for (const q of m.parts) { if (q === p) continue; const [a, b, c] = world(q, x, y, z); if (q.grid.has(a, b, c) || q.grid.has(a + 1, b, c) || q.grid.has(a - 1, b, c) || q.grid.has(a, b + 1, c) || q.grid.has(a, b - 1, c) || q.grid.has(a, b, c + 1) || q.grid.has(a, b, c - 1)) { touch = true; break; } } }
    if (!touch) warn('PART_GAP', `parts[${i}]`, `"${p.name}" does not touch any other part.`, `It spans ${parts.find((f) => f.name === p.name)?.min} to ${parts.find((f) => f.name === p.name)?.max}; move its pivot or make it reach.`);
  });
  if (parts.length && lo[1] !== 0 && !doc.rules?.floats) warn('NOT_GROUNDED', 'parts', `the lowest voxel is at y = ${lo[1]}, not 0.`, `Shift the pivots ${lo[1] > 0 ? 'down' : 'up'} by ${Math.abs(lo[1])}, or set rules.floats.`);
  for (const k of Object.keys(doc.paints ?? {})) if (!used.has(k)) warn('UNUSED_PAINT', `paints.${k}`, `"${k}" shows on no voxel.`, 'Remove it, or check for a shape that covers it.');
  const triangles = parts.reduce((a, p) => a + p.triangles, 0), cap = doc.rules?.tris; if (cap && triangles > cap) issues.push({ level: 'error', code: 'OVER_BUDGET', path: 'rules.tris', message: `${triangles} triangles, over the budget of ${cap}.`, fix: 'Flatten bumpy surfaces, hollow nothing (inside faces are already free), or raise the budget.' });
  return { ok: !issues.some((i) => i.level === 'error'), name: m.name, voxels: parts.reduce((a, p) => a + p.voxels, 0), triangles, blocks: parts.length ? hi.map((v, k) => +((v - lo[k]) * m.unit).toFixed(3)) : [0, 0, 0], clips: Object.keys(m.clips), parts, issues };
}
export const wearsTeam = (m: Model) => m.parts.some((p) => [...p.grid.cells.values()].some((c) => c & TEAM));

/** Pieces joined by a face or an edge, largest first. */
function islands(g: import('./grid.ts').Grid) {
  const left = new Set(g.cells.keys()), out: { n: number; at: number[] }[] = [], steps: number[] = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (Math.abs(x) + Math.abs(y) + Math.abs(z) === 1 || Math.abs(x) + Math.abs(y) + Math.abs(z) === 2) steps.push(x * (1 << 20) + y * 1024 + z);
  for (const k of left) { const todo = [k]; left.delete(k); let n = 0; while (todo.length) { const c = todo.pop()!; n++; for (const s of steps) if (left.delete(c + s)) todo.push(c + s); } out.push({ n, at: [(k >> 20) - 512, ((k >> 10) & 1023) - 512, (k & 1023) - 512] }); }
  return out.sort((a, b) => b.n - a.n);
}

/** One flat cut through a part as text, so an agent can read exact cells. Letters stand for paints. */
export function slice(doc: ModelDoc, part: string, axis: 'x' | 'y' | 'z', at: number): string {
  const p = buildModel(doc).parts.find((q) => q.name === part); if (!p) throw new Error(`No part called "${part}". Parts: ${doc.parts.map((q) => q.name).join(', ')}.`);
  const b = p.grid.bounds(); if (!b) return '(empty)'; const legend = new Map<string, string>(), LET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  const look = (x: number, y: number, z: number) => { if (!p.grid.has(x, y, z)) return '.'; const n = p.grid.tag(x, y, z) || '(raw)'; if (!legend.has(n)) legend.set(n, LET[legend.size] ?? '?'); return legend.get(n)!; };
  const [u, v] = axis === 'y' ? [0, 2] : axis === 'z' ? [0, 1] : [2, 1], rows: string[] = [];
  for (let j = 0; j < b.max[v] - b.min[v]; j++) { const V = axis === 'y' ? b.min[2] + j : b.max[1] - 1 - j; let r = `${String(V).padStart(4)} `; for (let i = b.min[u]; i < b.max[u]; i++) r += axis === 'y' ? look(i, at, V) : axis === 'z' ? look(i, V, at) : look(at, V, i); rows.push(r); }
  return [`${part}, ${axis} = ${at}. Across: ${'xyz'[u]} from ${b.min[u]} to ${b.max[u] - 1}. Down: ${axis === 'y' ? 'z (front at the bottom)' : 'y (top first)'}.`, ...rows, ...[...legend].map(([n, l]) => `${l} = ${n}`)].join('\n');
}
