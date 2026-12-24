import type { ModelDoc } from '../core/doc.ts';
import { boundsOf, buildScene, frameAt, sceneOf, type View } from '../core/scene.ts';
import { render, type Picture } from './render.ts';

// Letters 3 wide, 5 tall, each a 15-bit picture read left to right, top to bottom.
const FONT: Record<string, string> = { A: '757555', B: '656566', C: '744447', D: '655556', E: '746447', F: '746444', G: '745557', H: '557555', I: '722227', K: '556655', L: '444447', M: '577555', N: '655555', O: '755557', P: '757444', Q: '755573', R: '656555', S: '742117', T: '722222', U: '555557', V: '555552', W: '555775', X: '552255', Y: '557222', Z: '712447', J: '111157', '0': '755557', '1': '262227', '2': '717447', '3': '717117', '4': '557111', '5': '747117', '6': '747557', '7': '711222', '8': '757557', '9': '757117', '.': '000002', ':': '020020', '-': '007000', '/': '112244', '%': '512245', '+': '027200' };
export function write(p: Picture, x: number, y: number, text: string, size = 2, rgb = [255, 255, 255]) {
  for (const ch of text.toUpperCase()) { const g = FONT[ch]; if (g) [...g].forEach((row, r) => { for (let c = 0; c < 3; c++) if ((+row >> (2 - c)) & 1) for (let a = 0; a < size; a++) for (let b = 0; b < size; b++) dot(p, x + c * size + a, y + r * size + b, rgb); }); x += 4 * size; }
}
const dot = (p: Picture, x: number, y: number, c: number[]) => { if (x < 0 || y < 0 || x >= p.width || y >= p.height) return; const i = (y * p.width + x) * 4; p.data[i] = c[0]; p.data[i + 1] = c[1]; p.data[i + 2] = c[2]; p.data[i + 3] = 255; };
export function paste(to: Picture, p: Picture, x: number, y: number) { for (let r = 0; r < p.height; r++) to.data.set(p.data.subarray(r * p.width * 4, (r + 1) * p.width * 4), ((y + r) * to.width + x) * 4); }
export const blank = (width: number, height: number): Picture => ({ width, height, data: new Uint8Array(width * height * 4), seen: [] });

const SIDES: [string, number, number, number][] = [['front', 0, 0, 0], ['right', 90, 0, 0], ['back', 180, 0, 0], ['left', -90, 0, 0], ['top', 0, 89.9, 0], ['view', 36, 28, 24]];
/** Six views of a model at once: five flat ones that can be measured, one with depth. Each tick on the rulers is 4 voxels, long at 16. */
export function sheet(doc: ModelDoc, o: { size?: number; clip?: string; at?: number; team?: string } = {}): Picture {
  const n = o.size ?? 320, s = buildScene(sceneOf(doc, { clip: o.clip, team: o.team })), t = o.at ?? 0, f = frameAt(s, t), b = boundsOf(f.items)!, out = blank(n * 3, n * 2), mid = [0, 1, 2].map((k) => (b.min[k] + b.max[k]) / 2) as [number, number, number], half = Math.max(b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]) / 2 * 1.22, u = s.models.it.unit;
  SIDES.forEach(([name, turn, tilt, fov], i) => {
    const view: View = { target: mid, radius: fov ? s.still.radius : half, turn, tilt, fov }, p = render({ ...f, view }, { width: n, height: n, fine: 2, shadow: fov ? 1024 : 0 }), px = n / 2 / half;
    if (!fov) { // rulers in model voxels along the bottom and left
      const across = turn === 90 || turn === -90 ? 2 : 0, sign = turn === 180 || turn === 90 ? -1 : 1, down = name === 'top' ? 2 : 1;
      for (let v = -512; v <= 512; v += 4) {
        const x = Math.round(n / 2 + (v * u - mid[across]) * px * sign), y = Math.round(n / 2 + (v * u - mid[down]) * px * (down === 2 ? 1 : -1)), long = v % 16 === 0 ? 9 : 4, c = v === 0 ? [255, 220, 120] : [190, 196, 215];
        for (let k = 0; k < long; k++) { dot(p, x, n - 1 - k, c); dot(p, k, y, c); } if (v % 16 === 0) { if (x > 8 && x < n - 14) write(p, x + 2, n - 13, `${v}`, 1, c); if (y > 20 && y < n - 16) write(p, 11, y - 2, `${v}`, 1, c); }
      }
    }
    write(p, 8, 8, name); paste(out, p, (i % 3) * n, Math.floor(i / 3) * n);
  });
  return out;
}

export interface SpriteAtlas { image: string; cell: [number, number]; /** Pixel under the model's origin in each cell. */ anchor: [number, number]; blockPixels: number; frames: { clip: string; turn: number; frame: number; time: number; x: number; y: number }[]; fps: number }
/** A model turned into flat game art: one row per direction, one column per frame, see-through behind. */
export function sprites(doc: ModelDoc, o: { cell?: number; turns?: number; clip?: string; fps?: number; tilt?: number; team?: string } = {}): { picture: Picture; atlas: SpriteAtlas } {
  const n = o.cell ?? 128, turns = o.turns ?? 8, fps = o.fps ?? 10, tilt = o.tilt ?? 30, clip = o.clip ?? 'rest', s = buildScene(sceneOf(doc, { clip, team: o.team })), c = s.models.it.clips[clip], count = c ? Math.max(1, Math.round(c.length * fps)) : 1; let r = 0, lo = 1e9, hi = -1e9;
  if (clip !== 'rest' && !c) throw new Error(`${doc.name} has no clip called "${clip}". It has: ${Object.keys(s.models.it.clips).join(', ') || 'none'}.`);
  // One framing for every cell, so the character never jumps when the sheet is played.
  for (let k = 0; k < count; k++) { const b = boundsOf(frameAt(s, k / fps).items)!; for (const x of [b.min[0], b.max[0]]) for (const z of [b.min[2], b.max[2]]) r = Math.max(r, Math.hypot(x, z)); lo = Math.min(lo, b.min[1]); hi = Math.max(hi, b.max[1]); }
  const a = (tilt * Math.PI) / 180, half = Math.max(r, ((hi - lo) / 2) * Math.cos(a) + r * Math.sin(a)) * 1.06, out = blank(n * count, n * turns), mid: [number, number, number] = [0, (lo + hi) / 2, 0], frames: SpriteAtlas['frames'] = [];
  for (let d = 0; d < turns; d++) for (let k = 0; k < count; k++) { const turn = (d * 360) / turns, f = frameAt(s, k / fps); f.view = { target: mid, radius: half, turn: -turn, tilt, fov: 0 }; paste(out, render(f, { width: n, height: n, fine: 3, clear: true, shadow: 1024 }), k * n, d * n); frames.push({ clip, turn, frame: k, time: +(k / fps).toFixed(3), x: k * n, y: d * n }); }
  return { picture: out, atlas: { image: '', cell: [n, n], anchor: [n / 2, Math.round(n / 2 + (mid[1] * Math.cos(a) * n) / 2 / half)], blockPixels: +(n / 2 / half).toFixed(3), frames, fps } };
}
