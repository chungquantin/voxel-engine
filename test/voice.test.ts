import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildScene, checkModel, frameAt, type SceneDoc } from '../src/index.ts';
import { groups, loudness, mix, readWav, timing, validateFilm, wav, type FilmDoc } from '../src/node.ts';
import { space } from '../library/space/models.ts';

const RATE = 48000;
/** Tone where someone speaks, nothing where they pause. */
const talk = (parts: [from: number, to: number][], seconds: number) => { const a = new Float32Array(seconds * RATE); for (const [f, t] of parts) for (let i = f * RATE; i < t * RATE; i++) a[Math.round(i)] = 0.4 * Math.sin((i / RATE) * 1400); return a; };

test('words are timed between the pauses, and respelled words take the time they need', () => {
  const w = timing('Một hai ba, SpaceX{xờ pây ích} bay.', { rate: RATE, data: talk([[0.1, 1], [1.4, 2.6]], 3) });
  assert.deepEqual(w.map((x) => x.text), ['Một', 'hai', 'ba,', 'SpaceX', 'bay.']); assert.ok(Math.abs(w[2].to - 1) < 0.03); assert.ok(Math.abs(w[3].from - 1.4) < 0.03); assert.ok(Math.abs(w[3].to - w[3].from - 0.9) < 0.05); assert.ok(w[2].stop && w[4].stop && !w[0].stop);
});
test('a pause that is not at a comma does not move the words after it', () => { const w = timing('một hai ba bốn, năm sáu', { rate: RATE, data: talk([[0, 0.5], [0.6, 1.2], [1.7, 2.3]], 2.4) }); assert.ok(Math.abs(w[4].from - 1.7) < 0.03); });
test('groups keep every word, in order, and never pass a pause unless both sides are short', () => { const w = 'Tầng dưới quay về sau sáu phút rưỡi. Một động cơ không chịu nổ lại.'.split(' ').map((text, i) => ({ text, from: i, to: i + 1, stop: /[.,]$/.test(text) })), g = groups(w); assert.deepEqual(g.flat(), w); assert.ok(g.every((x) => x.length > 1)); });
test('the music steps back under a voice', () => {
  const dir = mkdtempSync(join(tmpdir(), 'voice-')), file = join(dir, 'a.wav'), quiet = talk([[1, 2]], 2); writeFileSync(file, wav([quiet, quiet])); assert.equal(readWav(file).rate, RATE);
  const scene = { voxel: 1, kind: 'scene', name: 's', models: {}, actors: [], length: 6 } as SceneDoc, film: FilmDoc = { voxel: 1, kind: 'film', name: 'f', shots: [{ name: 'a', scene }], sound: { loudness: -Infinity, voice: [{ shot: 'a', from: 2, file }], cues: [{ shot: 'a', to: 6, sound: 'rain', fade: 0.01 }] } }, s = mix(film).sound;
  assert.ok(loudness(s, 2.4, 2.95) < loudness(s, 0.2, 1.4) - 5, 'rain is lower while the recording runs'); assert.ok(loudness(s, 3, 4) > loudness(s, 2.4, 2.95) + 3);
});
test('a missing recording is named', () => assert.throws(() => readWav('/nowhere/line.wav'), /no recording at \/nowhere\/line\.wav/));
for (const m of space) test(`space model ${m.name} is sound and its file matches`, () => { assert.deepEqual(checkModel(m).issues.filter((i) => i.level === 'error'), []); assert.deepEqual(JSON.parse(readFileSync(`library/space/models/${m.name}.json`, 'utf8')), JSON.parse(JSON.stringify(m))); });
test('every shot of the Starship film builds', () => { const d = JSON.parse(readFileSync('stories/starship/film.json', 'utf8')) as FilmDoc; assert.deepEqual(validateFilm(d), []); for (const s of d.shots) assert.ok(frameAt(buildScene(s.scene as SceneDoc), (s.length ?? 1) / 2).items.length); });
test('the Starship film matches its recipe', { skip: !existsSync('stories/starship/voice/chup.wav') && 'no recordings here' }, async () => { const { film } = await import('../stories/starship/shots.ts'); assert.deepEqual(JSON.parse(readFileSync('stories/starship/film.json', 'utf8')), JSON.parse(JSON.stringify(film))); });
