import type { ModelDoc, Shape } from '../core/doc.ts';
import { Grid } from '../core/grid.ts';
import { buildModel, packCells } from '../core/model.ts';

/** MagicaVoxel file of the model at rest, all parts joined. Its z is up and holds 255 colors, so close colors are merged when there are more. */
export function toVox(doc: ModelDoc): Buffer {
  const m = buildModel(doc), all = new Grid(); for (const p of m.parts) p.grid.each((x, y, z, c) => all.set(x + Math.round(p.pivot[0]), y + Math.round(p.pivot[1]), z + Math.round(p.pivot[2]), c & 0xffffff));
  const b = all.bounds(); if (!b) throw new Error('Nothing to export: the model has no voxels.'); const w = b.max[0] - b.min[0], h = b.max[1] - b.min[1], d = b.max[2] - b.min[2]; if (Math.max(w, h, d) > 256) throw new Error(`${doc.name} is ${w}x${h}x${d} voxels; .vox holds at most 256 each way.`);
  let drop = 0, colors = new Map<number, number>(); const near = (c: number) => { const f = (v: number) => Math.min(255, ((v >> drop) << drop) + (drop ? 1 << (drop - 1) : 0)); return (f((c >> 16) & 255) << 16) | (f((c >> 8) & 255) << 8) | f(c & 255); };
  for (; ; drop++) { colors = new Map(); all.each((_x, _y, _z, c) => { const k = near(c & 0xffffff); if (!colors.has(k)) colors.set(k, colors.size + 1); }); if (colors.size <= 255) break; }
  const size = Buffer.alloc(12); size.writeInt32LE(w, 0); size.writeInt32LE(d, 4); size.writeInt32LE(h, 8); const xyzi = Buffer.alloc(4 + all.count * 4); xyzi.writeInt32LE(all.count, 0); let o = 4;
  all.each((x, y, z, c) => { xyzi[o++] = x - b.min[0]; xyzi[o++] = b.max[2] - 1 - z; xyzi[o++] = y - b.min[1]; xyzi[o++] = colors.get(near(c & 0xffffff))!; });
  const rgba = Buffer.alloc(1024); for (const [c, i] of colors) { rgba.writeUInt32BE(((c << 8) | 255) >>> 0, (i - 1) * 4); }
  const chunk = (id: string, body: Buffer, kids = 0) => { const q = Buffer.alloc(12); q.write(id, 0, 'latin1'); q.writeInt32LE(body.length, 4); q.writeInt32LE(kids, 8); return Buffer.concat([q, body]); }, kids = Buffer.concat([chunk('SIZE', size), chunk('XYZI', xyzi), chunk('RGBA', rgba)]), ver = Buffer.alloc(8); ver.write('VOX ', 0, 'latin1'); ver.writeInt32LE(150, 4);
  return Buffer.concat([ver, chunk('MAIN', Buffer.alloc(0), kids.length), kids]);
}
/** Reads the first model of a .vox file into one part, standing on the ground and centred. */
export function fromVox(buf: Buffer, name: string): { doc: ModelDoc; models: number } {
  if (buf.toString('latin1', 0, 4) !== 'VOX ') throw new Error('This is not a .vox file.'); let i = 20, models = 0, size = [0, 0, 0], cells: Buffer | null = null, pal: Buffer | null = null;
  while (i + 12 <= buf.length) { const id = buf.toString('latin1', i, i + 4), n = buf.readInt32LE(i + 4), body = buf.subarray(i + 12, i + 12 + n); if (id === 'SIZE' && !models) size = [0, 4, 8].map((k) => body.readInt32LE(k)); if (id === 'XYZI' && !models++) cells = body; if (id === 'RGBA') pal = body; i += 12 + n; }
  if (!cells) throw new Error('This .vox file holds no model.'); if (!pal) throw new Error('This .vox file uses the built-in palette. Save it again from MagicaVoxel so that its colors are stored.');
  const g = new Grid(); for (let k = 4; k + 3 < cells.length; k += 4) { const c = (cells[k + 3] - 1) * 4; g.set(cells[k] - (size[0] >> 1), cells[k + 2], size[1] - 1 - cells[k + 1] - (size[1] >> 1), (pal[c] << 16) | (pal[c + 1] << 8) | pal[c + 2]); }
  return { doc: { voxel: 1, kind: 'model', name, parts: [{ name: 'body', shapes: [packCells(g) as Shape] }] }, models };
}
