import { crc32, deflateSync } from 'node:zlib';
interface Image { width: number; height: number; data: Uint8Array }
const chunk = (type: string, body: Uint8Array) => { const b = Buffer.alloc(body.length + 12); b.writeUInt32BE(body.length, 0); b.write(type, 4, 'latin1'); b.set(body, 8); b.writeUInt32BE(crc32(b.subarray(4, body.length + 8)), body.length + 8); return b; };
const SIGN = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
function rows(p: Image) { // each row stored as the difference from the one above, which suits flat voxel faces
  const w = p.width * 4, raw = Buffer.alloc((w + 1) * p.height);
  for (let y = 0; y < p.height; y++) { const o = y * (w + 1), i = y * w; raw[o] = y ? 2 : 0; for (let x = 0; x < w; x++) raw[o + 1 + x] = p.data[i + x] - (y ? p.data[i + x - w] : 0); }
  return deflateSync(raw, { level: 6 });
}
const head = (p: Image) => { const h = Buffer.alloc(13); h.writeUInt32BE(p.width, 0); h.writeUInt32BE(p.height, 4); h[8] = 8; h[9] = 6; return chunk('IHDR', h); };
export const png = (p: Image): Buffer => Buffer.concat([SIGN, head(p), chunk('IDAT', rows(p)), chunk('IEND', new Uint8Array())]);
/** Animated PNG: full color and see-through, plays in every browser. */
export function apng(frames: Image[], fps: number): Buffer {
  const out: Uint8Array[] = [SIGN, head(frames[0])], ac = Buffer.alloc(8); ac.writeUInt32BE(frames.length, 0); out.push(chunk('acTL', ac)); let n = 0;
  frames.forEach((f, i) => { const c = Buffer.alloc(26); c.writeUInt32BE(n++, 0); c.writeUInt32BE(f.width, 4); c.writeUInt32BE(f.height, 8); c.writeUInt16BE(100, 20); c.writeUInt16BE(Math.round(fps * 100), 22); out.push(chunk('fcTL', c)); const d = rows(f); if (!i) out.push(chunk('IDAT', d)); else { const b = Buffer.alloc(d.length + 4); b.writeUInt32BE(n++, 0); b.set(d, 4); out.push(chunk('fdAT', b)); } });
  out.push(chunk('IEND', new Uint8Array())); return Buffer.concat(out);
}
