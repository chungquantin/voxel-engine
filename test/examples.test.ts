import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { checkGame, checkModel, play, type ModelDoc } from '../src/index.ts';
import { loadDoc, toGlb } from '../src/node.ts';
import type { gameOf } from '../src/index.ts';
import { loadGame } from '../src/node.ts';
const game = (await loadGame('examples/lamplighter.game.json')) as ReturnType<typeof gameOf>;

test('every example model is clean', async () => { for (const f of readdirSync('examples/models')) { const r = checkModel((await loadDoc(`examples/models/${f}`)) as ModelDoc); assert.deepEqual(r.issues, [], f); } });
test('the example game keeps its promises', () => assert.deepEqual(checkGame(game, { seeds: 3, ticks: 1600 }).issues, []));
test('the same seed and orders play out the same, in one go or in pieces', () => {
  const orders = [{ do: 'go', x: 2, z: 1 }, { at: 40, do: 'go', x: -3, z: 0 }], a = play(game, { seed: 7, orders, ticks: 120 }), b = play(game, { seed: 7, orders: [orders[0]], ticks: 40 }), c = play(game, { from: b, orders: [orders[1]], ticks: 80 }); assert.equal(a.print, c.print); assert.notEqual(a.print, play(game, { seed: 8, orders, ticks: 120 }).print);
});
test('a simple player can win, and doing nothing loses', () => {
  let r = play(game, { seed: 1 }); while (!r.over) { const o = game.options!(r.state)[0]; r = play(game, { from: r, orders: o ? [o] : [], ticks: 5 }); } assert.equal(r.over, 'won'); assert.equal(play(game, { seed: 1, ticks: 9999 }).over, 'lost');
});
test('.glb opens in three.js with its parts, clips and size', async () => {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js'), THREE = await import('three'), d = (await loadDoc('examples/models/keeper.json')) as ModelDoc, b = toGlb(d), g = await new GLTFLoader().parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer, '');
  for (const p of d.parts) assert.ok(g.scene.getObjectByName(p.name), p.name); assert.deepEqual(g.animations.map((a) => a.name).sort(), checkModel(d).clips.sort());
  const box = new THREE.Box3().setFromObject(g.scene), size = box.getSize(new THREE.Vector3()).toArray(), want = checkModel(d).blocks; size.forEach((v, i) => assert.ok(Math.abs(v - want[i]) < 1e-3, `${size} vs ${want}`));
  // A posed limb lands where the engine itself puts it.
  const { buildModel, poseModel } = await import('../src/index.ts'), m = buildModel(d), mix = new THREE.AnimationMixer(g.scene); mix.clipAction(g.animations.find((a) => a.name === 'attack')!).play(); mix.setTime(0.5); g.scene.updateMatrixWorld(true);
  const i = m.parts.findIndex((p) => p.name === 'armR'), mine = poseModel(m, 'attack', 0.5)[i], theirs = g.scene.getObjectByName('armR')!.matrixWorld.elements; theirs.forEach((v, k) => assert.ok(Math.abs(v - mine[k]) < 1e-3, `${k}: ${v} vs ${mine[k]}`));
});
