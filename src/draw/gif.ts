interface Image { width: number; height: number; data: Uint8Array }
/** Animated GIF with one palette for the whole clip, so colors do not shimmer between frames. */
export function gif(frames: Image[], fps: number): Buffer {
  const { width: w, height: h } = frames[0], count = new Uint32Array(32768), step = Math.max(1, Math.floor(frames.length / 12)), key = (d: Uint8Array, i: number) => ((d[i] >> 3) << 10) | ((d[i + 1] >> 3) << 5) | (d[i + 2] >> 3);
  for (let f = 0; f < frames.length; f += step) { const d = frames[f].data; for (let i = 0; i < d.length; i += 4) count[key(d, i)]++; }
  type Box = { c: number[]; n: number }; const chan = (c: number, k: number) => (c >> (10 - k * 5)) & 31, all: number[] = []; count.forEach((n, c) => { if (n) all.push(c); });
  const total = (c: number[]) => c.reduce((a, v) => a + count[v], 0), wide = (b: Box) => { let best = 0, at = 0; for (let k = 0; k < 3; k++) { let lo = 31, hi = 0; for (const c of b.c) { const v = chan(c, k); if (v < lo) lo = v; if (v > hi) hi = v; } if (hi - lo > best) { best = hi - lo; at = k; } } return [best, at]; };
  const boxes: Box[] = [{ c: all, n: total(all) }];
  while (boxes.length < 256) { let pick = -1, top = 0, axis = 0; boxes.forEach((b, i) => { const [s, k] = wide(b), v = s * s * Math.sqrt(b.n); if (b.c.length > 1 && v > top) { top = v; pick = i; axis = k; } }); if (pick < 0) break; const b = boxes[pick]; b.c.sort((p, q) => chan(p, axis) - chan(q, axis)); let s = 0, cut = 0; while (cut < b.c.length - 1 && s < b.n / 2) s += count[b.c[cut++]]; const a = b.c.slice(0, cut), z = b.c.slice(cut); boxes.splice(pick, 1, { c: a, n: total(a) }, { c: z, n: total(z) }); }
  const table = Buffer.alloc(768); boxes.forEach((b, i) => { for (let k = 0; k < 3; k++) table[i * 3 + k] = Math.min(255, Math.round((b.c.reduce((a, c) => a + chan(c, k) * count[c], 0) / Math.max(1, b.n)) * (255 / 31))); });
  const map = new Int16Array(32768).fill(-1); boxes.forEach((b, i) => b.c.forEach((c) => (map[c] = i)));
  const find = (c: number) => { if (map[c] >= 0) return map[c]; let best = 1e9, at = 0; for (let i = 0; i < boxes.length; i++) { let d = 0; for (let k = 0; k < 3; k++) d += ((chan(c, k) * 255) / 31 - table[i * 3 + k]) ** 2; if (d < best) { best = d; at = i; } } return (map[c] = at); };
  const out: Uint8Array[] = [], u16 = (v: number) => [v & 255, v >> 8]; out.push(Buffer.from('GIF89a'), Uint8Array.from([...u16(w), ...u16(h), 0xf7, 0, 0]), table, Buffer.from([0x21, 0xff, 11, ...Buffer.from('NETSCAPE2.0'), 3, 1, 0, 0, 0]));
  let clock = 0, shown = 0;
  for (const f of frames) { clock += 100 / fps; const wait = Math.max(2, Math.round(clock - shown)); shown += wait; const idx = new Uint8Array(w * h); for (let i = 0; i < idx.length; i++) idx[i] = find(key(f.data, i * 4)); out.push(Uint8Array.from([0x21, 0xf9, 4, 4, ...u16(wait), 0, 0, 0x2c, 0, 0, 0, 0, ...u16(w), ...u16(h), 0, 8]), squeeze(idx), Uint8Array.of(0)); }
  out.push(Uint8Array.of(0x3b)); return Buffer.concat(out);
}
/** LZW, cut into blocks of up to 255 bytes. */
function squeeze(px: Uint8Array): Buffer {
  const bytes: number[] = [], CLEAR = 256, END = 257; let bits = 0, held = 0, size = 9, next = 258; const dict = new Map<number, number>();
  const put = (c: number) => { held |= c << bits; bits += size; while (bits >= 8) { bytes.push(held & 255); held >>>= 8; bits -= 8; } };
  put(CLEAR); let cur = px[0];
  for (let i = 1; i < px.length; i++) { const k = (cur << 8) | px[i], f = dict.get(k); if (f !== undefined) { cur = f; continue; } put(cur); if (next < 4096) { dict.set(k, next); if (next++ === 1 << size) size++; } else { put(CLEAR); dict.clear(); size = 9; next = 258; } cur = px[i]; }
  put(cur); put(END); if (bits) bytes.push(held & 255);
  const out = Buffer.alloc(bytes.length + Math.ceil(bytes.length / 255)); let o = 0; for (let i = 0; i < bytes.length; i += 255) { const n = Math.min(255, bytes.length - i); out[o++] = n; for (let j = 0; j < n; j++) out[o++] = bytes[i + j]; } return out;
}
