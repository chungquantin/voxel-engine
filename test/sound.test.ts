import test from 'node:test';
import assert from 'node:assert/strict';
import { SOUNDS, VOICES, loudness, mix, validateFilm, wav, type FilmDoc, type SoundDoc } from '../src/node.ts';
import { RATE, pitch } from '../src/sound/make.ts';
import { Rng } from '../src/index.ts';

const film = (sound: SoundDoc): FilmDoc => ({ voxel: 1, kind: 'film', name: 'f', shots: [{ name: 'a', scene: 'a.json', length: 1 }, { name: 'b', scene: 'b.json', length: 2 }], sound });
const power = (a: Float32Array, from: number, to: number) => { let s = 0; for (let i = Math.round(from * RATE); i < to * RATE; i++) s += a[i] ** 2; return s; };
test('every sound and voice makes something, cleanly', () => { for (const [k, s] of Object.entries(SOUNDS)) { const a = s.make(s.long ?? 1, new Rng(k)); let top = 0; for (const c of a) for (const v of c) { if (!Number.isFinite(v)) assert.fail(`${k} broke`); top = Math.max(top, Math.abs(v)); } assert.ok(top > 0.01 && top < 4, `${k} ${top}`); } for (const [k, v] of Object.entries(VOICES)) { const a: [Float32Array, Float32Array] = [new Float32Array(RATE), new Float32Array(RATE)]; v.play(a, 0, 220, 0.5, 0.6, new Rng(k)); assert.ok(power(a[0], 0, 1) > 1 && Number.isFinite(power(a[0], 0, 1)), k); } });
test('notes have their right pitch', () => { assert.equal(pitch('A4'), 440); assert.ok(Math.abs(pitch('C4')! - 261.626) < 0.01); assert.equal(pitch('F#5'), pitch('Gb5')); assert.equal(pitch('H2'), null); });
test('a sound starts with its shot, the mix hits its loudness, never clips, and repeats exactly', () => {
  const d = film({ loudness: -18, cues: [{ shot: 'b', from: 0.5, sound: 'message' }], music: [{ shot: 'b', from: 0.5, bpm: 60, tracks: [{ voice: 'piano', notes: [[0, 'C4', 1]] }] }] }), m = mix(d); assert.equal(m.sound[0].length, 3 * RATE); assert.equal(power(m.sound[0], 0, 1.49), 0); assert.ok(power(m.sound[0], 1.5, 1.7) > 0); assert.ok(Math.abs(m.loudness + 18) < 0.6, `${m.loudness}`); assert.ok(m.peak <= -1.4, `${m.peak}`); assert.ok(Buffer.from(wav(m.sound)).equals(Buffer.from(wav(mix(d).sound)))); assert.equal(wav(m.sound).length, 44 + 3 * RATE * 4);
});
test('loudness agrees with the standard', () => { const t = [0, 1].map(() => Float32Array.from({ length: 3 * RATE }, (_, i) => 0.1 * Math.sin((2 * Math.PI * 997 * i) / RATE))) as [Float32Array, Float32Array]; assert.ok(Math.abs(loudness(t) + 20) < 0.1, `${loudness(t)}`); });
test('mistakes in sound are named', () => { const p = validateFilm(film({ cues: [{ shot: 'x', sound: 'message' }, { shot: 'a', sound: 'rian' }, { shot: 'a', sound: 'rain' }], music: [{ shot: 'a', bpm: 0, tracks: [{ voice: 'tuba', notes: [[0, 'H9', 1]] }] }] })).map((i) => i.path); assert.deepEqual(p, ['sound.cues[0].shot', 'sound.cues[1].sound', 'sound.cues[2].to', 'sound.music[0].bpm', 'sound.music[0].tracks[0].voice', 'sound.music[0].tracks[0].notes[0]']); });
