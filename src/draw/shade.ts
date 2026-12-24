import type { Lamp } from '../core/scene.ts';

/** What stands in a lamp's way, seen from the lamp in six square pictures, one for each side. */
export interface Shade { at: number[]; maps: Float32Array[]; size: number }
const SIDES: [ahead: number, sign: number, u: number, v: number][] = [[0, 1, 2, 1], [0, -1, 2, 1], [1, 1, 0, 2], [1, -1, 0, 2], [2, 1, 0, 1], [2, -1, 0, 1]], NEAR = 0.04, REACH = 6;
type Fill = (P: Float64Array, id: number, W: number, H: number, near: Float32Array, who: Int32Array | null) => void;
export function shadeOf(l: Lamp, s: { n: number; p: Float32Array; nrm: Float32Array; glow: Uint8Array }, fill: Fill, size = 224): Shade {
  const maps = SIDES.map(() => new Float32Array(size * size)), P = new Float64Array(12), h = size / 2, at = l.at;
  for (let i = 0; i < s.n; i++) {
    if (s.glow[i]) continue; const b = i * 12, a = i * 3, dx = s.p[b] - at[0], dy = s.p[b + 1] - at[1], dz = s.p[b + 2] - at[2]; if (dx * dx + dy * dy + dz * dz > REACH * REACH || s.nrm[a] * dx + s.nrm[a + 1] * dy + s.nrm[a + 2] * dz >= 0) continue;
    const m = [Math.abs(dx), Math.abs(dy), Math.abs(dz)], far = Math.max(...m);
    for (let f = 0; f < 6; f++) { const [w, sign, u, v] = SIDES[f]; if (m[w] < far * 0.55 - 0.2 || [dx, dy, dz][w] * sign < -0.1) continue; let bad = false; for (let c = 0; c < 4; c++) { const q = b + c * 3, d = (s.p[q + w] - at[w]) * sign; if (d < NEAR) { bad = true; break; } P[c * 3] = h + ((s.p[q + u] - at[u]) / d) * h; P[c * 3 + 1] = h + ((s.p[q + v] - at[v]) / d) * h; P[c * 3 + 2] = 1 / d; } if (!bad) fill(P, i, size, size, maps[f], null); }
  }
  return { at, maps, size };
}
/** How much of the lamp reaches a point, 0 to 1, with a soft rim. */
export function reaches(s: Shade, x: number, y: number, z: number): number {
  const dx = x - s.at[0], dy = y - s.at[1], dz = z - s.at[2], ax = Math.abs(dx), ay = Math.abs(dy), az = Math.abs(dz), f = ax >= ay && ax >= az ? (dx > 0 ? 0 : 1) : ay >= az ? (dy > 0 ? 2 : 3) : dz > 0 ? 4 : 5, d = Math.max(ax, ay, az), u = f < 2 ? dz : dx, v = f === 2 || f === 3 ? dz : dy, h = s.size / 2, U = h + (u / d) * h - 0.5, V = h + (v / d) * h - 0.5, ui = Math.floor(U), vi = Math.floor(V), fu = U - ui, fv = V - vi, m = s.maps[f], lim = 1 / Math.max(0.02, d - 0.06 - d * 0.03), n = s.size; let r = 0;
  for (let b = -1; b <= 2; b++) for (let a = -1; a <= 2; a++) { const X = ui + a < 0 ? 0 : ui + a >= n ? n - 1 : ui + a, Y = vi + b < 0 ? 0 : vi + b >= n ? n - 1 : vi + b; if (m[Y * n + X] <= lim) r += (a === -1 ? 1 - fu : a === 2 ? fu : 1) * (b === -1 ? 1 - fv : b === 2 ? fv : 1); }
  return r / 9;
}
/** Light a lamp leaves in misty air between two points: how much the eye gathers along the way. */
export function mist(ex: number, ey: number, ez: number, vx: number, vy: number, vz: number, len: number, l: Lamp): number {
  let t0 = 0, t1 = len; const q = l.room, e = [ex, ey, ez], v = [vx, vy, vz]; if (q) for (let i = 0; i < 3; i++) { if (Math.abs(v[i]) < 1e-6) { if (e[i] < q[i] || e[i] > q[i + 3]) return 0; continue; } const a = (q[i] - e[i]) / v[i], b = (q[i + 3] - e[i]) / v[i]; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } if (t1 <= t0) return 0;
  const wx = l.at[0] - ex, wy = l.at[1] - ey, wz = l.at[2] - ez, m = wx * vx + wy * vy + wz * vz, D = Math.sqrt(Math.max(0.03, wx * wx + wy * wy + wz * wz - m * m)); if (D > 5) return 0; const k = 1 - D / 5; return ((Math.atan((t1 - m) / D) - Math.atan((t0 - m) / D)) / D) * k * k;
}
