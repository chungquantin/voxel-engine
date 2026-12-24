import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { buildScene, checkModel, frameAt, type SceneDoc } from '../src/index.ts';
import { loadDoc, settle } from '../src/node.ts';
import { render } from '../src/draw/render.ts';
import { library } from '../library/modern/build.ts';

const dir = 'library/modern/models';
test('every model in the modern library is whole, and its file matches its recipe', () => { assert.deepEqual(readdirSync(dir).sort(), library.map((m) => `${m.name}.json`).sort()); for (const m of library) { assert.deepEqual(checkModel(m).issues, [], m.name); assert.equal(readFileSync(`${dir}/${m.name}.json`, 'utf8'), `${JSON.stringify(m)}\n`, `${m.name}: run npm run library`); } });
test('a lamp in a room lights only that room', () => {
  const cube = { voxel: 1, kind: 'model', name: 'c', parts: [{ name: 'a', shapes: [{ shape: 'box', at: [-8, 0, -8], size: [16, 4, 16], paint: '#ffffff' }] }] }, bulb = { voxel: 1, kind: 'model', name: 'b', paints: { l: { ramp: ['#ffffff'], glow: true } }, parts: [{ name: 'a', shapes: [{ shape: 'box', at: [-1, 0, -1], size: [2, 2, 2], paint: 'l' }] }] };
  const doc = (rooms?: SceneDoc['rooms']) => ({ voxel: 1, kind: 'scene', name: 's', models: { cube, bulb }, mood: { base: 'night', fill: 0, power: 0, lamps: 2 }, size: [120, 120], camera: { target: [0, 0, 0], radius: 3, tilt: 60, turn: 0 }, actors: [{ id: 'in', model: 'cube', at: [-1, 0, 0] }, { id: 'out', model: 'cube', at: [1, 0, 0] }, { id: 'lamp', model: 'bulb', at: [-0.7, 0.8, 0] }], ...(rooms ? { rooms } : {}) }) as unknown as SceneDoc;
  const lamp = (d: SceneDoc) => frameAt(buildScene(d), 0).lamps[0], room: [number, number, number, number, number, number] = [-2, -1, -2, 0, 2, 2]; assert.equal(lamp(doc()).room, undefined); assert.deepEqual(lamp(doc([room])).room, room);
  const at = (d: SceneDoc, side: number) => { const r: any = render(frameAt(buildScene(d), 0), { width: 120, height: 120, fine: 1 }), px = r.data; let sum = 0; for (let y = 50; y < 70; y++) for (let x = 60 + side * 20 - 5; x < 60 + side * 20 + 5; x++) sum += px[(y * 120 + x) * 4]; return sum / 200; };
  assert.ok(at(doc(), 1) > at(doc([room]), 1) + 10, `${at(doc(), 1)} ${at(doc([room]), 1)}`); assert.ok(Math.abs(at(doc(), -1) - at(doc([room]), -1)) < 1);
});
for (const n of readdirSync('stories/don-cuoi').filter((f) => f.endsWith('.json') && f !== 'film.json')) test(`story scene ${n} builds`, async () => { const f = `stories/don-cuoi/${n}`, s = (await settle(await loadDoc(f), f)) as SceneDoc; assert.ok(frameAt(buildScene(s), 0.5).items.length > 60); });
