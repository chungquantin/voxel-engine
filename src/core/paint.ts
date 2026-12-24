import type { Paint, Style } from './doc.ts';
import { hexInt, isHex } from './color.ts';
import { GLOW, TEAM } from './grid.ts';
import { hash4 as h } from './rng.ts';

export type Mix = (x: number, y: number, z: number) => number;
const at = (r: number[], t: number) => r[Math.max(0, Math.min(r.length - 1, Math.floor(t * r.length)))];
const mod = (a: number, n: number) => ((a % n) + n) % n;
/** Stepped patterns, never gradients: this is what keeps voxels looking hand-placed. */
const STYLES: Record<Style, (r: number[], s: number, n: number) => Mix> = {
  flat: (r) => () => r[r.length >> 1],
  plain: (r, s) => (x, y, z) => (h(x, y, z, s) < 0.14 ? r[0] : h(x, y, z, s + 3) < 0.12 ? r[r.length - 1] : r[r.length >> 1]),
  rough: (r, s, n) => (x, y, z) => at(r, h(Math.floor(x / n), Math.floor(y / n), Math.floor(z / n), s) * 0.65 + h(x, y, z, s + 9) * 0.35),
  plank: (r, s, n) => (x, y, z) => (mod(y, n) === 0 ? r[0] : at(r, 0.3 + h(Math.floor(y / n), s) * 0.5 + (h(x + z, y, s) - 0.5) * 0.3)),
  stave: (r, s, n) => (x, y, z) => (mod(x + z, n) === 0 ? r[0] : at(r, 0.3 + h(Math.floor((x + z) / n), s) * 0.5 + (h(x + z * 7, y >> 1, s) - 0.5) * 0.3)),
  brick: (r, s, n) => (x, y, z) => { const row = Math.floor(y / n), len = n * 2 - 1, u = x + z + (row & 1 ? len >> 1 : 0); return mod(y, n) === 0 || mod(u, len) === 0 ? r[0] : at(r, 0.25 + h(row, Math.floor(u / len), s) * 0.5 + h(x, y, z, s) * 0.25); },
  shingle: (r, s) => (x, y, z) => { const row = Math.floor(y / 2); return at(r, (y & 1 ? 0.45 : 0.12) + h(row, Math.floor((x + z + (row & 1 ? 2 : 0)) / 4), s) * 0.42); },
  thatch: (r, s) => (x, y, z) => at(r, (mod(y, 5) === 0 ? 0 : 0.28) + h(x, z, s) * 0.42 + h(x, y, z, s) * 0.28),
  tile: (r, s, n) => (x, _y, z) => (mod(x, n) === 0 || mod(z, n) === 0 ? r[0] : at(r, 0.35 + h(Math.floor(x / n), Math.floor(z / n), s) * 0.6)),
};
export const STYLE_NAMES = Object.keys(STYLES) as Style[];

/** A color, or a full paint, to a function giving each cell its color. */
export function mixer(p: Paint | string): Mix {
  if (typeof p === 'string') { const c = isHex(p) ? hexInt(p) : 0xff00ff; return () => c; }
  const flags = (p.glow ? GLOW : 0) | (p.team ? TEAM : 0), ramp = (p.ramp ?? (p.team ? ['#d6d6d6', '#f2f2f2', '#ffffff'] : ['#ff00ff'])).map(hexInt);
  const f = STYLES[p.style ?? (ramp.length > 1 ? 'plain' : 'flat')](ramp, p.seed ?? 1, Math.max(2, Math.round(p.grain ?? (p.style === 'rough' ? 3 : 4))));
  return (x, y, z) => f(x, y, z) | flags;
}
