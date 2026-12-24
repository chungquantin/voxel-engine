import type { Shape } from './doc.ts';
import { hexInt } from './color.ts';
import { GLOW, TEAM, type Grid } from './grid.ts';
import { noise2 } from './rng.ts';
import type { Mix } from './paint.ts';

type Visit = (x: number, y: number, z: number, /** Overrides the shape's paint. */ paint?: string, color?: number) => void;

/** Calls back once for each cell a shape covers. Add, cut and tint all work on this, so every shape can do all three. */
export function trace(s: Shape, visit: Visit): void {
  switch (s.shape) {
    case 'box': {
      const [x, y, z] = s.at, [w, h, d] = s.size;
      for (let b = 0; b < h; b++) for (let c = 0; c < d; c++) for (let a = 0; a < w; a++) {
        const ex = a === 0 || a === w - 1, ez = c === 0 || c === d - 1;
        if (((s.round || s.cap) && ex && ez) || (s.cap && b === h - 1 && (ex || ez))) continue;
        visit(x + a, y + b, z + c);
      }
      return;
    }
    // Round things are centred on the line between cells -1 and 0, so they mirror cleanly.
    case 'disc': {
      const h = s.h ?? 1, r2 = s.r2 ?? s.r;
      for (let i = 0; i < h; i++) {
        const r = s.r + ((r2 - s.r) * i) / Math.max(1, h - 1), n = Math.ceil(r);
        for (let c = -n; c < n; c++) for (let a = -n; a < n; a++) {
          const q = Math.hypot(a + 0.5, c + 0.5); if (q > r || q < (s.hole ?? 0)) continue;
          if (s.axis === 'x') visit(s.at[0] + i, s.at[1] + a, s.at[2] + c); else if (s.axis === 'z') visit(s.at[0] + a, s.at[1] + c, s.at[2] + i); else visit(s.at[0] + a, s.at[1] + i, s.at[2] + c);
        }
      }
      return;
    }
    case 'ball': {
      const [rx, ry, rz] = typeof s.r === 'number' ? [s.r, s.r, s.r] : s.r, n = [rx, ry, rz].map(Math.ceil);
      for (let b = -n[1]; b < n[1]; b++) for (let c = -n[2]; c < n[2]; c++) for (let a = -n[0]; a < n[0]; a++)
        if (((a + 0.5) / rx) ** 2 + ((b + 0.5) / ry) ** 2 + ((c + 0.5) / rz) ** 2 <= 1) visit(s.at[0] + a, s.at[1] + b, s.at[2] + c);
      return;
    }
    case 'line': {
      const d = s.to.map((v, k) => v - s.from[k]), n = Math.max(1, Math.ceil(Math.hypot(...d) * 1.3)), t = s.thick ?? 1;
      for (let i = 0; i <= n; i++) { const p = s.from.map((v, k) => Math.round(v + (d[k] * i) / n)); for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) for (let c = 0; c < t; c++) visit(p[0] + a, p[1] + b, p[2] + c); }
      return;
    }
    case 'stamp': {
      const [x, y, z] = s.at, f = s.face ?? 'front';
      s.rows.forEach((row, v) => [...row].forEach((ch, u) => {
        if (ch === '.' || ch === ' ') return; const p = s.key[ch];
        for (let k = 0; k < (s.deep ?? 1); k++)
          if (f === 'front') visit(x + u, y - v, z - k, p); else if (f === 'back') visit(x - u, y - v, z + k, p); else if (f === 'right') visit(x - k, y - v, z - u, p); else if (f === 'left') visit(x + k, y - v, z + u, p); else visit(x + u, y - k, z + v, p);
      }));
      return;
    }
    case 'terrain': {
      const [w, d] = s.size, hills = s.hills ?? 0, wave = s.wave ?? 12, seed = s.seed ?? 1;
      for (let c = 0; c < d; c++) for (let a = 0; a < w; a++) {
        const edge = Math.hypot((a + 0.5) / w - 0.5, (c + 0.5) / d - 0.5) * 2 + (noise2(a / 5, c / 5, seed + 7) - 0.5) * 0.16; if (s.island && edge > 0.96) continue;
        const n = noise2(a / wave, c / wave, seed) * 0.7 + noise2((a * 2.3) / wave, (c * 2.3) / wave, seed + 1) * 0.3;
        const top = s.base + Math.round(n * hills), low = s.island ? Math.round(top * Math.max(0, edge - 0.25) ** 2 * 0.9) : 0;
        for (let b = low; b < top; b++) visit(s.at[0] + a, s.at[1] + b, s.at[2] + c, b === top - 1 ? s.top : undefined);
      }
      return;
    }
    case 'cells': {
      const cs = s.colors.map((c, i) => hexInt(c) | (s.glows?.includes(i) ? GLOW : 0) | (s.teams?.includes(i) ? TEAM : 0));
      for (let i = 0; i < s.runs.length; i += 5) for (let k = 0; k < s.runs[i + 3]; k++) visit(s.runs[i] + k, s.runs[i + 1], s.runs[i + 2], undefined, cs[s.runs[i + 4]]);
    }
  }
}

export function draw(g: Grid, s: Shape, mix: (paint: string) => Mix): void {
  const mode = s.mode ?? 'add';
  const put: Visit = (x, y, z, paint, color) => {
    if (mode === 'cut') return g.cut(x, y, z); if (mode === 'tint' && !g.has(x, y, z)) return;
    const name = paint ?? s.paint ?? ''; g.set(x, y, z, color ?? mix(name)(x, y, z), color === undefined ? name : '');
  };
  trace(s, (x, y, z, p, c) => { put(x, y, z, p, c); if (s.mirror) put(-1 - x, y, z, p, c); });
}
