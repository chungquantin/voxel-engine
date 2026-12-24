import assert from 'node:assert/strict'; import { spawnSync } from 'node:child_process'; import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'; import { join, resolve } from 'node:path'; import { after, before, test } from 'node:test';
import { wav } from '../src/sound/mix.ts';

const root = resolve(import.meta.dirname, '..'), name = `test-${process.pid}`, dir = join(root, 'stories', name), go = (...a: string[]) => { const r = spawnSync('node', ['tools/story.ts', ...a], { cwd: root, encoding: 'utf8' }); return { ok: r.status === 0, text: r.stdout + r.stderr }; };
const say = (folder: string, line: string, seconds: number) => { mkdirSync(join(dir, folder), { recursive: true }); const a = Float32Array.from({ length: seconds * 48000 }, (_, i) => 0.3 * Math.sin(i / 20)); writeFileSync(join(dir, folder, `${line}.wav`), wav([a, a])); };
before(() => { assert.ok(go('new', name).ok); }); after(() => rmSync(dir, { recursive: true, force: true }));

test('a new story asks for a voice, then builds from the template', () => {
  assert.match(go('check', name).text, /no reading/); for (const [l, s] of [['mo', 2], ['giai-thich', 4], ['ket', 3]] as const) say('voice/draft', l, s);
  const c = go('check', name); assert.ok(c.ok, c.text); assert.match(c.text, /draft voice: mo, giai-thich, ket/);
  assert.ok(go('build', name).ok); const f = JSON.parse(readFileSync(join(dir, 'film.json'), 'utf8')); assert.equal(f.name, name); assert.equal(f.shots.length, 3); assert.equal(f.sound.voice.length, 3);
});
test('a film in the draft voice is not rendered by accident', () => { const r = go('render', name); assert.ok(!r.ok); assert.match(r.text, /personal use/); assert.ok(!existsSync(join(root, 'out', `${name}.mp4`))); });
test('a reading in the learned voice is used and recuts the film', () => { say('voice/clone', 'mo', 3); const r = go('check', name); assert.match(r.text, /mo +clone +3\.0s/); assert.match(r.text, /draft voice: giai-thich, ket/); });
test('a number that is not in the sources is caught', () => {
  const f = join(dir, 'script.ts'), s = readFileSync(f, 'utf8'); writeFileSync(f, s.replace('chuyện lạ nhất.', 'gần 19.000{mười chín nghìn} viên.')); assert.match(go('check', name).text, /19000 is not in SOURCES/);
  writeFileSync(join(dir, 'SOURCES.md'), 'nearly 19,000 tiles'); assert.ok(go('check', name).ok); writeFileSync(f, s);
});
test('a bad or taken name is refused', () => { assert.ok(!go('new', '../x').ok); assert.ok(!go('new', name).ok); assert.ok(!go('check', 'nobody').ok); });
