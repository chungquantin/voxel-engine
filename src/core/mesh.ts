import { LINEAR } from './color.ts';
import { GLOW, TEAM, type Grid } from './grid.ts';

/** Outward normals: +x -x +y -y +z -z. The last number keeps the six sides apart even in flat light. */
export const FACES = [[1, 0, 0, 0.9], [-1, 0, 0, 0.9], [0, 1, 0, 1], [0, -1, 0, 0.7], [0, 0, 1, 0.97], [0, 0, -1, 0.84]] as const;
const CORNERS = [
  [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]],
  [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]],
];
/** Light left in a corner touched by 3, 2, 1 or 0 neighbors. */
export const SHADE = [0.5, 0.68, 0.86, 1];

/** Outside faces only, four corners each, in voxels. Every output (pictures, glTF, three.js) reads this one mesh. */
export interface Quads { count: number; corner: Int16Array; face: Uint8Array; rgb: Float32Array; ao: Uint8Array; /** 1 team, 2 glow. */ fx: Uint8Array }
const cache = new WeakMap<Grid, Quads>();
export function mesh(g: Grid): Quads {
  const old = cache.get(g); if (old) return old;
  const corner: number[] = [], face: number[] = [], rgb: number[] = [], ao: number[] = [], fx: number[] = [];
  g.each((x, y, z, c) => {
    for (let f = 0; f < 6; f++) {
      const [nx, ny, nz] = FACES[f]; if (g.has(x + nx, y + ny, z + nz)) continue;
      const X = x + nx, Y = y + ny, Z = z + nz;
      for (const k of CORNERS[f]) {
        const dx = k[0] ? 1 : -1, dy = k[1] ? 1 : -1, dz = k[2] ? 1 : -1;
        const a = nx ? g.has(X, Y + dy, Z) : g.has(X + dx, Y, Z), b = nz ? g.has(X, Y + dy, Z) : g.has(X, Y, Z + dz);
        const d = nx ? g.has(X, Y + dy, Z + dz) : ny ? g.has(X + dx, Y, Z + dz) : g.has(X + dx, Y + dy, Z);
        corner.push(x + k[0], y + k[1], z + k[2]); ao.push(a && b ? 0 : 3 - (+a + +b + +d));
      }
      face.push(f); rgb.push(LINEAR[(c >> 16) & 255], LINEAR[(c >> 8) & 255], LINEAR[c & 255]); fx.push((c & TEAM ? 1 : 0) | (c & GLOW ? 2 : 0));
    }
  });
  const q: Quads = { count: face.length, corner: Int16Array.from(corner), face: Uint8Array.from(face), rgb: Float32Array.from(rgb), ao: Uint8Array.from(ao), fx: Uint8Array.from(fx) };
  cache.set(g, q); return q;
}
/** Two triangles per face, split along the brighter diagonal so the corner shading does not crease. */
export function triangles(q: Quads, keep: (i: number) => boolean = () => true): number[] {
  const idx: number[] = [];
  for (let i = 0; i < q.count; i++) { if (!keep(i)) continue; const b = i * 4, a = q.ao; if (a[b] + a[b + 2] >= a[b + 1] + a[b + 3]) idx.push(b, b + 1, b + 2, b, b + 2, b + 3); else idx.push(b + 1, b + 2, b + 3, b + 1, b + 3, b); }
  return idx;
}
