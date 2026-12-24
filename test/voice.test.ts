import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildScene, checkModel, frameAt, type SceneDoc } from '../src/index.ts';
import { groups, loudness, mix, readWav, timing, validateFilm, wav, type FilmDoc } from '../src/node.ts';
import { Rng } from '../src/core/rng.ts';
import { booth, takeIssue, trim } from '../src/sound/booth.ts';
import { learned, said } from '../src/sound/voice.ts';
import { space } from '../library/space/models.ts';
import { cafe } from '../library/cafe/models.ts';
import { chips } from '../library/chips/models.ts';

const RATE = 48000;
/** Tone where someone speaks, nothing where they pause. */
const talk = (parts: [from: number, to: number][], seconds: number) => { const a = new Float32Array(seconds * RATE); for (const [f, t] of parts) for (let i = f * RATE; i < t * RATE; i++) a[Math.round(i)] = 0.4 * Math.sin((i / RATE) * 1400); return a; };

test('words are timed between the pauses, and respelled words take the time they need', () => {
  const w = timing('Một hai ba, SpaceX{xờ pây ích} bay.', { rate: RATE, data: talk([[0.1, 1], [1.4, 2.6]], 3) });
  assert.deepEqual(w.map((x) => x.text), ['Một', 'hai', 'ba,', 'SpaceX', 'bay.']); assert.ok(Math.abs(w[2].to - 1) < 0.03); assert.ok(Math.abs(w[3].from - 1.4) < 0.03); assert.ok(Math.abs(w[3].to - w[3].from - 0.9) < 0.05); assert.ok(w[2].stop && w[4].stop && !w[0].stop);
});
test('a pause that is not at a comma does not move the words after it', () => { const w = timing('một hai ba bốn, năm sáu', { rate: RATE, data: talk([[0, 0.5], [0.6, 1.2], [1.7, 2.3]], 2.4) }); assert.ok(Math.abs(w[4].from - 1.7) < 0.03); });
test('a phrase takes a pause that fits its pace, not just the nearest one', () => { const w = timing('một hai ba bốn năm sáu, bảy, tám chín mười một hai ba', { rate: RATE, data: talk([[0, 1.2], [1.3, 1.5], [1.9, 3.1]], 3.2) }), by = (t: string) => w.find((x) => x.text === t)!; assert.ok(Math.abs(by('bảy,').from - 1.3) < 0.03); assert.ok(Math.abs(by('tám').from - 1.9) < 0.03); });
test('groups keep every word, in order, and never pass a pause unless both sides are short', () => { const w = 'Tầng dưới quay về sau sáu phút rưỡi. Một động cơ không chịu nổ lại.'.split(' ').map((text, i) => ({ text, from: i, to: i + 1, stop: /[.,]$/.test(text) })), g = groups(w); assert.deepEqual(g.flat(), w); assert.ok(g.every((x) => x.length > 1)); });
test('the music steps back under a voice', () => {
  const dir = mkdtempSync(join(tmpdir(), 'voice-')), file = join(dir, 'a.wav'), quiet = talk([[1, 2]], 2); writeFileSync(file, wav([quiet, quiet])); assert.equal(readWav(file).rate, RATE);
  const scene = { voxel: 1, kind: 'scene', name: 's', models: {}, actors: [], length: 6 } as SceneDoc, film: FilmDoc = { voxel: 1, kind: 'film', name: 'f', shots: [{ name: 'a', scene }], sound: { loudness: -Infinity, voice: [{ shot: 'a', from: 2, file }], cues: [{ shot: 'a', to: 6, sound: 'rain', fade: 0.01 }] } }, s = mix(film).sound;
  assert.ok(loudness(s, 2.4, 2.95) < loudness(s, 0.2, 1.4) - 5, 'rain is lower while the recording runs'); assert.ok(loudness(s, 3, 4) > loudness(s, 2.4, 2.95) + 3);
});
test('a missing recording is named', () => assert.throws(() => readWav('/nowhere/line.wav'), /no recording at \/nowhere\/line\.wav/));
for (const [kind, m] of [...space.map((m) => ['space', m] as const), ...cafe.map((m) => ['cafe', m] as const), ...chips.map((m) => ['chips', m] as const)]) test(`${kind} model ${m.name} is sound and its file matches`, () => { assert.deepEqual(checkModel(m).issues.filter((i) => i.level === 'error'), []); assert.deepEqual(JSON.parse(readFileSync(`library/${kind}/models/${m.name}.json`, 'utf8')), JSON.parse(JSON.stringify(m))); });
for (const n of ['starship', 'tra-sua', 'thanh-ram']) test(`every shot of ${n} builds`, () => { const d = JSON.parse(readFileSync(`stories/${n}/film.json`, 'utf8')) as FilmDoc; assert.deepEqual(validateFilm(d), []); for (const s of d.shots) assert.ok(frameAt(buildScene(s.scene as SceneDoc), (s.length ?? 1) / 2).items.length); });
for (const n of ['starship', 'tra-sua', 'thanh-ram']) test(`${n} matches its recipe`, { skip: !existsSync(`stories/${n}/voice/clone`) && 'no recordings here' }, async () => { const { film } = await import(`../stories/${n}/shots.ts`); assert.deepEqual(JSON.parse(readFileSync(`stories/${n}/film.json`, 'utf8')), JSON.parse(JSON.stringify(film))); });
test('a take is trimmed to the speech in it, in a room that is never quite silent', () => {
  const r = new Rng('room'), raw = talk([[1, 2]], 3.5).map((v) => v + (r.range(-1, 1)) * 0.003), out = trim({ rate: RATE, data: raw }); assert.ok(out.length / RATE > 0.95 && out.length / RATE < 1.3, `${out.length / RATE}`);
  assert.equal(takeIssue({ rate: RATE, data: raw }), null); assert.equal(takeIssue({ rate: RATE, data: new Float32Array(RATE) }), 'quiet'); assert.equal(takeIssue({ rate: RATE, data: new Float32Array(100) }), 'short'); assert.equal(takeIssue({ rate: RATE, data: new Float32Array(RATE).fill(1) }), 'loud');
});
test('the recording page saves a take under its line, keeps a good one when a bad one comes, and answers this computer only', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'booth-')), port = 5198, s = booth([{ name: 'a', text: 'Tàu SpaceX{xờ pây ích}.' }], dir, port), at = `http://localhost:${port}`; await new Promise((ok) => s.once('listening', ok));
  try {
    const post = (name: string, data: Float32Array, more = {}) => fetch(`${at}/take/${name}`, { method: 'POST', headers: { 'x-rate': '44100', ...more }, body: data.buffer as ArrayBuffer });
    assert.deepEqual(await (await fetch(`${at}/lines`)).json(), [{ name: 'a', text: 'Tàu SpaceX.', done: false }]);
    const tone = Float32Array.from({ length: 88200 }, (_, i) => (i > 22050 && i < 66150 ? 0.4 * Math.sin(i / 20) : 0)); const saved = await (await post('a', tone)).json() as { seconds: number }; assert.ok(Math.abs(saved.seconds - 1.1) < 0.12, `${saved.seconds}`); assert.ok(Math.abs(readWav(join(dir, 'a.wav')).data.length / RATE - saved.seconds) < 0.001);
    const before = readFileSync(join(dir, 'a.wav')); assert.equal((await (await post('a', new Float32Array(88200))).json() as { issue: string }).issue, 'quiet'); assert.deepEqual(readFileSync(join(dir, 'a.wav')), before);
    assert.equal((await post('../x', tone)).status, 404); assert.equal((await post('a', tone, { origin: 'http://evil.example' })).status, 403);
  } finally { s.close(); s.closeAllConnections(); }
});
test('a word can be spelled one way for the draft and another for a learned voice', () => { assert.equal(said('SpaceX{xờ pây ích|spây ích}, ngày 3{ba}.'), 'xờ pây ích, ngày ba.'); assert.equal(learned('SpaceX{xờ pây ích|spây ích}, ngày 3{ba}.'), 'spây ích, ngày 3.'); });
