import { linear } from '../core/color.ts';
import type { ModelDoc } from '../core/doc.ts';
import { poseOf } from '../core/clips.ts';
import { quaternion } from '../core/math.ts';
import { FACES, mesh, SHADE, triangles } from '../core/mesh.ts';
import { buildModel } from '../core/model.ts';

/** glTF with one node per part and every clip as an animation. Opens in Blender, Unity, Godot, Unreal and three.js. */
export function toGlb(doc: ModelDoc, o: { team?: string; fps?: number } = {}): Buffer {
  const m = buildModel(doc), team = linear(o.team ?? '#d9574a'), fps = o.fps ?? 30, blobs: Buffer[] = []; let at = 0;
  const views: object[] = [], accessors: object[] = [], meshes: object[] = [];
  const push = (a: Float32Array | Uint32Array, type: string, more: object = {}, target?: number) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength); views.push({ buffer: 0, byteOffset: at, byteLength: b.length, ...(target ? { target } : {}) }); blobs.push(b); at += b.length; accessors.push({ bufferView: views.length - 1, componentType: a instanceof Float32Array ? 5126 : 5125, count: a.length / ({ SCALAR: 1, VEC3: 3, VEC4: 4 } as Record<string, number>)[type], type, ...more }); return accessors.length - 1; };
  const nodes: any[] = [{ name: doc.name, children: [1] }, { name: 'root', scale: [m.unit, m.unit, m.unit], children: [] }];
  m.parts.forEach((p, i) => {
    const node: any = { name: p.name }, base = p.parent < 0 ? [0, 0, 0] : m.parts[p.parent].pivot; node.translation = p.pivot.map((v, k) => v - base[k]); nodes[i + 2] = node; const q = mesh(p.grid); if (!q.count) return;
    const pos = Float32Array.from(q.corner), nor = new Float32Array(q.count * 12), col = new Float32Array(q.count * 12), b = p.grid.bounds()!;
    for (let f = 0; f < q.count; f++) for (let c = 0; c < 4; c++) { const e = (f * 4 + c) * 3, glow = q.fx[f] & 2, l = glow ? 1 : SHADE[q.ao[f * 4 + c]]; for (let k = 0; k < 3; k++) { nor[e + k] = FACES[q.face[f]][k]; col[e + k] = q.rgb[f * 3 + k] * (q.fx[f] & 1 ? team[k] : 1) * l; } }
    const attributes = { POSITION: push(pos, 'VEC3', { min: b.min, max: b.max }, 34962), NORMAL: push(nor, 'VEC3', {}, 34962), COLOR_0: push(col, 'VEC3', {}, 34962) }, primitives = [0, 2].map((g) => ({ g, idx: triangles(q, (f) => (q.fx[f] & 2) === g) })).filter((x) => x.idx.length).map((x) => ({ attributes, indices: push(Uint32Array.from(x.idx), 'SCALAR', {}, 34963), material: x.g ? 1 : 0 }));
    node.mesh = meshes.length; meshes.push({ name: p.name, primitives });
  });
  m.parts.forEach((p, i) => { const up = p.parent < 0 ? nodes[1] : nodes[p.parent + 2]; (up.children ??= []).push(i + 2); });
  const animations = Object.entries(m.clips).map(([name, c]) => {
    const n = Math.max(2, Math.ceil(c.length * fps) + 1), times = Float32Array.from({ length: n }, (_, i) => (i * c.length) / (n - 1)), input = push(times, 'SCALAR', { min: [0], max: [c.length] }), samplers: object[] = [], channels: object[] = [], still = { ...c, loop: false };
    for (const [part, t] of Object.entries(c.tracks)) { const i = m.parts.findIndex((p) => p.name === part), node = part === 'root' ? 1 : i + 2, rest = part === 'root' ? [0, 0, 0] : nodes[node].translation, unit = part === 'root' ? m.unit : 1, poses = [...times].map((x) => poseOf(still, part, x));
      const add = (path: string, type: string, v: number[]) => { samplers.push({ input, output: push(Float32Array.from(v), type), interpolation: 'LINEAR' }); channels.push({ sampler: samplers.length - 1, target: { node, path } }); };
      if (t.rot) { let last = [0, 0, 0, 1]; add('rotation', 'VEC4', poses.flatMap((x) => { let q: number[] = quaternion(x.rot); if (q.reduce((a, v, k) => a + v * last[k], 0) < 0) q = q.map((v) => -v); return (last = q); })); }
      if (t.move) add('translation', 'VEC3', poses.flatMap((x) => x.move.map((v, k) => rest[k] + v * unit))); if (t.scale) add('scale', 'VEC3', poses.flatMap((x) => x.scale.map((v) => v * unit))); }
    return { name, samplers, channels };
  }).filter((a) => a.channels.length);
  const json = { asset: { version: '2.0', generator: 'voxel-engine' }, scene: 0, scenes: [{ nodes: [0] }], nodes, meshes, accessors, bufferViews: views, buffers: [{ byteLength: at }], materials: [{ name: 'voxels', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 0.86 } }, { name: 'glow', pbrMetallicRoughness: { metallicFactor: 0, roughnessFactor: 1 }, extensions: { KHR_materials_unlit: {} } }], extensionsUsed: ['KHR_materials_unlit'], ...(animations.length ? { animations } : {}) };
  let j = Buffer.from(JSON.stringify(json)); j = Buffer.concat([j, Buffer.alloc((4 - (j.length % 4)) % 4, 32)]); const bin = Buffer.concat(blobs), h = Buffer.alloc(20), k = Buffer.alloc(8);
  h.write('glTF', 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + j.length + bin.length, 8); h.writeUInt32LE(j.length, 12); h.write('JSON', 16); k.writeUInt32LE(bin.length, 0); k.write('BIN\0', 4); return Buffer.concat([h, j, k, bin]);
}
