import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { buildModel, buildScene, checkModel, DocError, frameAt, fromParts, mesh, poseModel, sceneOf, slice, type ModelDoc, type SceneDoc } from '../src/index.ts';
import { apng, fromVox, gif, loadDoc, png, render, settle, sprites, toVox } from '../src/node.ts';

const cube = (n: number, more: Partial<ModelDoc> = {}): ModelDoc => ({ voxel: 1, kind: 'model', name: 'cube', parts: [{ name: 'a', shapes: [{ shape: 'box', at: [0, 0, 0], size: [n, n, n], paint: '#ff0000' }] }], ...more });
const codes = (d: unknown) => checkModel(d as ModelDoc).issues.map((i) => i.code);

test('only outside faces are meshed', () => assert.equal(mesh(buildModel(cube(4)).parts[0].grid).count, 4 * 4 * 6));
test('every kind of mistake is named, placed and explained', () => {
  const bad = { voxel: 1, kind: 'model', name: 'x', rig: 'bipe', paints: { coat: '#zzz' }, parts: [{ name: 'a', shapes: [{ shape: 'bx', at: [0, 0, 0] }, { shape: 'box', at: [0, 0.5, 0], size: [1, 1, 1], paint: 'cot' }, { shape: 'box', at: [0, 0, 0], siz: [1, 1, 1], paint: 'coat' }] }, { name: 'b', parent: 'c', shapes: [] }] };
  const r = checkModel(bad as unknown as ModelDoc); assert.equal(r.ok, false); for (const c of ['UNKNOWN_RIG', 'BAD_COLOR', 'UNKNOWN_SHAPE', 'NOT_WHOLE', 'UNKNOWN_PAINT', 'UNKNOWN_FIELD', 'MISSING', 'UNKNOWN_PART']) assert.ok(r.issues.some((i) => i.code === c), c);
  assert.match(r.issues.find((i) => i.code === 'UNKNOWN_PAINT')!.fix!, /coat/); assert.equal(r.issues.find((i) => i.code === 'UNKNOWN_SHAPE')!.path, 'parts[0].shapes[0].shape');
});
test('nonsense never crashes the checker', () => { for (const d of [null, 3, [], {}, { voxel: 1, kind: 'model', name: 'x', parts: [null] }, { voxel: 1, kind: 'model', name: 'x', parts: [{ name: 'a', shapes: [null, {}, { shape: 'stamp' }, { shape: 'cells' }] }] }, { voxel: 1, kind: 'model', name: 'x', parts: [{ name: 'a', shapes: [] }], clips: { a: null } }]) assert.equal(checkModel(d as never).ok, false, JSON.stringify(d)); });
test('nonsense scenes are refused with reasons', () => { for (const d of [{}, { voxel: 1, kind: 'scene', name: 's', models: {}, actors: [null] }, { voxel: 1, kind: 'scene', name: 's', models: { a: cube(1) }, actors: [{ id: 'a', model: 'a', at: 'here', clip: 4, scatter: 3 }] }]) assert.throws(() => buildScene(d as never), DocError); });
test('structure problems a picture hides are found', () => {
  assert.ok(codes(cube(2, { parts: [{ name: 'a', shapes: [{ shape: 'box', at: [0, 0, 0], size: [2, 2, 2], paint: '#ffffff' }, { shape: 'box', at: [6, 0, 0], size: [1, 1, 1], paint: '#ffffff' }] }] })).includes('LOOSE_VOXELS'));
  assert.ok(codes(cube(2, { parts: [...cube(2).parts, { name: 'b', pivot: [0, 9, 0], shapes: cube(2).parts[0].shapes }] })).includes('PART_GAP')); assert.ok(codes(cube(2, { parts: [{ ...cube(2).parts[0], pivot: [0, 3, 0] }] })).includes('NOT_GROUNDED')); assert.ok(codes(cube(9, { rules: { tris: 10 } })).includes('OVER_BUDGET'));
});
test('a mirrored part is the exact reflection of the original', () => {
  const m = buildModel(cube(2, { parts: [{ name: 'l', pivot: [3, 0, 0], shapes: [{ shape: 'box', at: [0, 0, 0], size: [2, 1, 1], paint: '#ff0000' }] }, { name: 'r', mirrorOf: 'l' }] })), [l, r] = m.parts.map((p) => { const b = p.grid.bounds()!; return [p.pivot[0] + b.min[0], p.pivot[0] + b.max[0]]; }); assert.deepEqual(r, [-l[1], -l[0]]);
});
test('slices read back exact cells', () => assert.match(slice(cube(2), 'a', 'y', 0), /   0 aa\n   1 aa/));

const scene = async () => (await settle(await loadDoc('examples/walk-home.json'), 'examples/walk-home.json')) as SceneDoc;
test('any frame stands alone: order does not matter and nothing is random', async () => {
  const d = await scene(), a = buildScene(d), b = buildScene(structuredClone(d)), flat = (s: typeof a, t: number) => JSON.stringify(frameAt(s, t).items.map((i) => i.parts.map((p) => [...p]))); const x = flat(a, 3); flat(a, 7); assert.equal(flat(a, 3), x); assert.equal(flat(b, 3), x);
  const o = { width: 160, height: 90, fine: 1 }; assert.deepEqual(render(frameAt(a, 2), o).data, render(frameAt(b, 2), o).data);
});
test('someone walking a path faces ahead, and keeps facing that way after stopping', () => {
  const s = buildScene({ voxel: 1, kind: 'scene', name: 's', models: { a: cube(2) }, actors: [{ id: 'a', model: 'a', turn: 'path', at: { keys: [[1, [0, 0, 0]], [2, [5, 0, 0]], [3, [5, 0, 1]]] } }] }), face = (t: number) => { const m = frameAt(s, t).items[0].parts[0]; return Math.round((Math.atan2(m[8], m[10]) * 180) / Math.PI); };
  assert.deepEqual([0, 1.5, 2.5, 3, 4, 20].map(face), [90, 90, 0, 0, 0, 0]);
});
test('scattered copies stay out of the way and on the ground', async () => { const s = buildScene(await scene()), hut = s.placed.find((a) => a.id === 'hut')!.at as number[], pines = s.placed.filter((a) => a.id.startsWith('pine#')); assert.ok(pines.length > 5); for (const p of pines) { const [x, , z] = p.at as number[]; assert.ok(Math.hypot(x - hut[0], z - hut[2]) > 1.7, p.id); } });
test('a scene names what is wrong with it', async () => {
  const d = await scene(); d.actors[2].clip = 'wlak'; d.actors[3].on = 'grund'; d.mood = 'dusky'; assert.throws(() => buildScene(d), (e: DocError) => { assert.deepEqual(e.issues.map((i) => [i.path, i.fix]).sort(), [['actors[2].clip', 'Did you mean "walk"?'], ['actors[3].on', 'Did you mean "ground"?'], ['mood', 'Did you mean "dusk"?']]); return true; });
});
test('the renderer sees the right side of things', () => {
  // Red front, blue right (+x), green top.
  const d = cube(4, { parts: [{ name: 'a', shapes: [{ shape: 'box', at: [-2, 0, -2], size: [4, 4, 4], paint: '#808080' }, { shape: 'box', at: [-2, 0, 1], size: [4, 4, 1], paint: '#ff0000' }, { shape: 'box', at: [1, 0, -2], size: [1, 4, 3], paint: '#0000ff' }] }] }), s = buildScene(sceneOf(d));
  const mid = (turn: number) => { const f = frameAt(s, 0); f.view = { ...f.view, turn, tilt: 0, fov: 0 }; const p = render(f, { width: 32, height: 32, shadow: 0 }), i = (16 * 32 + 16) * 4; return [...p.data.subarray(i, i + 3)]; };
  const front = mid(0), right = mid(90); assert.ok(front[0] > front[2] * 3, `front ${front}`); assert.ok(right[2] > right[0] * 3, `right ${right}`);
});
test('things in front hide things behind, and the report says so', () => {
  const d: SceneDoc = { voxel: 1, kind: 'scene', name: 's', models: { big: cube(16), small: cube(4) }, actors: [{ id: 'big', model: 'big', at: [-0.5, 0, 0] }, { id: 'small', model: 'small', at: [-0.1, 0.2, -2] }], camera: { target: [0, 0.5, 0], radius: 1.5, turn: 0, tilt: 0 } }, p = render(frameAt(buildScene(d), 0), { width: 64, height: 64 }); assert.ok(p.seen[0].share > 0.1); assert.equal(p.seen[1].share, 0);
});
test('children follow their parents', () => {
  const d = cube(2, { parts: [{ name: 'a', shapes: cube(2).parts[0].shapes }, { name: 'b', parent: 'a', pivot: [0, 16, 0], shapes: cube(2).parts[0].shapes }], clips: { tip: { length: 1, tracks: { a: { rot: [[0, [0, 0, 0]], [1, [0, 0, -90]]] } } } } }), m = buildModel(d), at = poseModel(m, 'tip', 1)[1]; assert.ok(Math.abs(at[12] - 1) < 1e-9 && Math.abs(at[13]) < 1e-9, `${at[12]}, ${at[13]}`);
});

test('png holds exactly the pixels it was given', () => {
  const p = { width: 5, height: 3, data: Uint8Array.from({ length: 60 }, (_, i) => (i * 37) & 255) }, b = png(p); let i = 8, body: Uint8Array = new Uint8Array(); while (i < b.length) { const n = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8); if (t === 'IDAT') body = b.subarray(i + 8, i + 8 + n); i += n + 12; }
  const raw = inflateSync(body), back = new Uint8Array(60); for (let y = 0; y < 3; y++) for (let x = 0; x < 20; x++) back[y * 20 + x] = raw[y * 21 + 1 + x] + (y ? back[(y - 1) * 20 + x] : 0); assert.deepEqual(back, p.data); assert.equal(apng([p, p], 10).toString('latin1').match(/fcTL/g)!.length, 2);
});
test('gif unpacks to the colors that went in', () => {
  // A small reader, so the packing is tested against the format and not against itself.
  const cols = [[0, 0, 0], [255, 0, 0], [0, 255, 0], [255, 255, 255]], w = 90, h = 70, pic = (s: number) => ({ width: w, height: h, data: Uint8Array.from({ length: w * h * 4 }, (_, i) => { const p = i >> 2; return i % 4 === 3 ? 255 : cols[(Math.imul(p + s, 2654435761) >>> 13) & 3][i % 4]; }) }), b = gif([pic(0), pic(5)], 10); let i = 13 + 768, frame = 0;
  while (b[i] !== 0x3b) {
    if (b[i] === 0x21) { i += 2; while (b[i]) i += b[i] + 1; i++; continue; } assert.equal(b[i], 0x2c); i += 10; const min = b[i++], bytes: number[] = []; while (b[i]) { bytes.push(...b.subarray(i + 1, i + 1 + b[i])); i += b[i] + 1; } i++;
    const out: number[] = []; let size = min + 1, dict: number[][] = [], prev: number[] | null = null, pos = 0; const reset = () => { dict = Array.from({ length: 258 }, (_, k) => [k]); size = 9; prev = null; }; reset();
    for (; ;) { let c = 0; for (let k = 0; k < size; k++, pos++) c |= ((bytes[pos >> 3] >> (pos & 7)) & 1) << k; if (c === 256) { reset(); continue; } if (c === 257) break; const e: number[] = c < dict.length ? dict[c] : [...prev!, prev![0]]; out.push(...e); if (prev && dict.length < 4096) dict.push([...(prev as number[]), e[0]]); if (dict.length === 1 << size && size < 12) size++; prev = e; }
    assert.equal(out.length, w * h); const src = pic(frame ? 5 : 0).data; for (let p = 0; p < out.length; p++) for (let k = 0; k < 3; k++) assert.ok(Math.abs(b[13 + out[p] * 3 + k] - src[p * 4 + k]) < 9); frame++;
  }
  assert.equal(frame, 2);
});
test('.vox keeps shape and color there and back', () => { const d = cube(3, { parts: [{ name: 'a', shapes: [{ shape: 'box', at: [-1, 0, -1], size: [2, 3, 2], paint: '#12ab9f' }, { shape: 'box', at: [0, 3, 0], size: [1, 1, 1], paint: '#ff8800' }] }] }), back = buildModel(fromVox(toVox(d), 'x').doc).parts[0].grid, was = buildModel(d).parts[0].grid; assert.equal(back.count, was.count); was.each((x, y, z, c) => assert.equal(back.get(x, y, z), c, `${x},${y},${z}`)); });
test('models made by other code come in whole', () => { const d = fromParts('odd', [{ name: 'a', pivot: [0, 0, 0], each: (put) => { put(0, 0, 0, '#ff0000'); put(1, 0, 0, '#ff0000'); put(0, 1, 0, '#00ff00', true); } }]); assert.equal(checkModel(d).voxels, 3); assert.equal(checkModel(d).ok, true); });
test('sprite cells are see-through and never cut the model off', async () => {
  const { picture: p, atlas } = sprites((await loadDoc('examples/models/keeper.json')) as ModelDoc, { cell: 48, turns: 4, clip: 'walk', fps: 6 }); assert.equal(p.height, 192); assert.equal(atlas.frames.length, 4 * (p.width / 48)); let solid = 0;
  for (let y = 0; y < p.height; y++) for (let x = 0; x < p.width; x++) { const a = p.data[(y * p.width + x) * 4 + 3]; if (a) solid++; if (x % 48 === 0 || y % 48 === 0 || x % 48 === 47 || y % 48 === 47) assert.equal(a, 0, `${x},${y}`); } assert.ok(solid > 500);
});
