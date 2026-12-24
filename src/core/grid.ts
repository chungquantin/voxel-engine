import type { Vec3 } from './math.ts';
/** A sparse block of cells. A cell is a 24-bit color plus flags; `tag` remembers which paint made it so tools can talk about it by name. */
export const TEAM = 1 << 24, GLOW = 1 << 25, FULL = 1 << 26, REACH = 512;
const K = (x: number, y: number, z: number) => ((x + REACH) << 20) | ((y + REACH) << 10) | (z + REACH);
const ok = (v: number) => v >= -REACH && v < REACH;

export class Grid {
  readonly cells = new Map<number, number>(); readonly tags = new Map<number, string>();
  /** Cells that fell outside the 1024-cube. Always a mistake. */
  lost = 0;
  set(x: number, y: number, z: number, c: number, tag = '') { if (!ok(x) || !ok(y) || !ok(z)) { this.lost++; return; } const k = K(x, y, z); this.cells.set(k, c | FULL); this.tags.set(k, tag); }
  get(x: number, y: number, z: number): number { return ok(x) && ok(y) && ok(z) ? this.cells.get(K(x, y, z)) ?? 0 : 0; }
  tag(x: number, y: number, z: number) { return this.tags.get(K(x, y, z)) ?? ''; }
  has(x: number, y: number, z: number) { return ok(x) && ok(y) && ok(z) && this.cells.has(K(x, y, z)); }
  cut(x: number, y: number, z: number) { if (ok(x) && ok(y) && ok(z)) { this.cells.delete(K(x, y, z)); this.tags.delete(K(x, y, z)); } }
  each(f: (x: number, y: number, z: number, c: number) => void) { for (const [k, c] of this.cells) f((k >> 20) - REACH, ((k >> 10) & 1023) - REACH, (k & 1023) - REACH, c); }
  get count() { return this.cells.size; }
  mirror() { const g = new Grid(); this.each((x, y, z, c) => g.set(-1 - x, y, z, c, this.tag(x, y, z))); return g; }
  /** Lowest cell and one past the highest. */
  bounds(): { min: Vec3; max: Vec3 } | null {
    if (!this.count) return null; const min: Vec3 = [REACH, REACH, REACH], max: Vec3 = [-REACH, -REACH, -REACH];
    this.each((x, y, z) => { min[0] = Math.min(min[0], x); min[1] = Math.min(min[1], y); min[2] = Math.min(min[2], z); max[0] = Math.max(max[0], x + 1); max[1] = Math.max(max[1], y + 1); max[2] = Math.max(max[2], z + 1); });
    return { min, max };
  }
}
