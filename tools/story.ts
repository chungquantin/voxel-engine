/** One place for every step of a told film. node tools/story.ts, without anything after it, lists them. */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statfsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { booth, cuts, heard, learned, png, reel, settle, speak, validateFilm, type FilmDoc, type Told } from '../src/node.ts';

const root = resolve(import.meta.dirname, '..'), [what = '', name = '', ...rest] = process.argv.slice(2), dir = join(root, 'stories', name), out = join(root, 'out'), json = join(dir, 'film.json'), final = join(out, `${name}.mp4`);
const stop = (why: string): never => { console.error(why); process.exit(1); };
const run = (cmd: string, args: string[], input?: string) => { const r = spawnSync(cmd, args, { cwd: root, input, stdio: [input === undefined ? 'inherit' : 'pipe', 'inherit', 'inherit'] }); if (r.status) process.exit(r.status ?? 1); };
const script = async () => (await import(join(dir, 'script.ts'))) as { lines: Told[]; reader: 'clone' | 'takes' };
const film = async () => ((await import(join(dir, 'shots.ts'))) as { film: FilmDoc }).film;
/** The numbers in a text, however they are written: 19.000, 19,000 and 22/12 give 19000, 22 and 12. */
const numbers = (text: string) => new Set([...text.matchAll(/\d+(?:[.,/]\d+)*/g)].flatMap(([n]) => [...n.split('/').map((k) => k.replace(/[.,]/g, '')), ...n.split(/[.,/]/)]));
const whole = (text: string) => [...text.matchAll(/\d+(?:[.,/]\d+)*/g)].flatMap(([n]) => n.split('/').map((k) => k.replace(/[.,]/g, '')));

async function check(): Promise<{ wrong: string[]; draft: string[] }> {
  const { lines, reader } = await script(), voice = join(dir, 'voice'), mine = reader === 'clone' ? join(voice, 'clone') : voice, wrong: string[] = [], draft: string[] = [], sources = existsSync(join(dir, 'SOURCES.md')) ? numbers(readFileSync(join(dir, 'SOURCES.md'), 'utf8')) : new Set<string>();
  let sum = 0; for (const l of lines) {
    const own = existsSync(join(mine, `${l.name}.wav`)), any = own || existsSync(join(voice, 'draft', `${l.name}.wav`)); if (!any) { wrong.push(`${l.name}: no reading. Run draft or clone.`); continue; } if (!own) draft.push(l.name);
    const [h] = heard([l], mine, join(voice, 'draft')), pace = h.words.length / h.seconds; sum += h.seconds; console.log(`${l.name.padEnd(14)} ${own ? reader : 'DRAFT'}  ${h.seconds.toFixed(1)}s  ${pace.toFixed(1)} words/s`); if (pace > 6 || pace < 1.5) wrong.push(`${l.name}: ${pace.toFixed(1)} words a second is odd. Listen for words left out or added.`);
    const lost = whole(l.text.replace(/\{[^}]*\}/g, '')).filter((n) => !sources.has(n)); if (lost.length) wrong.push(`${l.name}: ${lost.join(', ')} is not in SOURCES.md`);
  }
  if (!wrong.some((w) => w.includes('no reading'))) { const f = await film(); for (const m of validateFilm(f)) wrong.push(typeof m === 'string' ? m : JSON.stringify(m)); const total = f.shots.reduce((n, s) => n + (s.length ?? 0), 0); console.log(`${f.shots.length} shots, ${total.toFixed(1)}s, of which ${sum.toFixed(1)}s is spoken`); }
  if (draft.length) console.log(`Still in the draft voice: ${draft.join(', ')}`); for (const w of wrong) console.log(`! ${w}`); return { wrong, draft };
}
/** Ten moments of each shot in a row: the only way to see movement without playing the film. */
async function strip(names: string[]) {
  const d = (await settle(JSON.parse(readFileSync(json, 'utf8')), json)) as never as FilmDoc, c = cuts(d), pick = names.length ? names : c.map((s) => s.name), N = 10, w = 200, h = 356, all = new Uint8Array(w * N * h * pick.length * 4);
  const times = pick.flatMap((n) => { const s = c.find((q) => q.name === n) ?? stop(`There is no shot called ${n}`); return Array.from({ length: N }, (_, i) => s.from + (s.length * (i + 0.5)) / N); }); let i = 0;
  for await (const p of reel(d, times, { width: w, height: h, fine: 2 })) { for (let y = 0; y < h; y++) all.set(p.data.subarray(y * w * 4, (y + 1) * w * 4), ((Math.floor(i / N) * h + y) * w * N + (i % N) * w) * 4); i++; }
  writeFileSync(join(out, `${name}-strip.png`), png({ width: w * N, height: h * pick.length, data: all })); console.log(`out/${name}-strip.png: ${pick.join(', ')}, top to bottom`);
}
/** Eight moments read back out of the finished file, and what the file says about itself. */
function frames(file: string) {
  const tmp = mkdtempSync(join(tmpdir(), 'voxel-')); try {
    writeFileSync(join(tmp, 'a.swift'), `import AVFoundation
import AppKit
let v = CommandLine.arguments, a = AVURLAsset(url: URL(fileURLWithPath: v[1])), g = AVAssetImageGenerator(asset: a), long = a.duration.seconds
g.requestedTimeToleranceBefore = .zero; g.requestedTimeToleranceAfter = .zero; g.maximumSize = CGSize(width: 360, height: 640)
print(String(format: "%.1f seconds", long), a.tracks.map { "\\($0.mediaType.rawValue) \\(Int($0.naturalSize.width))x\\(Int($0.naturalSize.height)) \\(String(format: "%.1f", $0.timeRange.duration.seconds))s" })
if a.tracks(withMediaType: .audio).isEmpty { print("! no sound in this file"); exit(4) }
let im = NSImage(size: NSSize(width: 1440, height: 1280)); im.lockFocus()
for i in 0..<8 { let c = try g.copyCGImage(at: CMTime(seconds: long * (Double(i) + 0.5) / 8, preferredTimescale: 600), actualTime: nil); NSImage(cgImage: c, size: .zero).draw(in: NSRect(x: (i % 4) * 360, y: (1 - i / 4) * 640, width: 360, height: 640)) }
im.unlockFocus(); try NSBitmapImageRep(data: im.tiffRepresentation!)!.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: v[2]))
`); run('xcrun', ['swift', '-suppress-warnings', join(tmp, 'a.swift'), file, join(out, `${name}-frames.png`)]); console.log(`out/${name}-frames.png`);
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

const STEPS: Record<string, [string, () => unknown]> = {
  new: ['Start a story: copies stories/_template', () => { if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) stop('Use a short name such as tra-sua: small letters, digits and hyphens.'); if (existsSync(dir)) stop(`stories/${name} is already there.`); cpSync(join(root, 'stories/_template'), dir, { recursive: true, filter: (p) => !/film\.json$|\/voice(\/|$)/.test(p) }); const f = join(dir, 'shots.ts'); writeFileSync(f, readFileSync(f, 'utf8').replaceAll('_template', name)); console.log(`stories/${name}: write SOURCES.md and script.ts first, then shots.ts and sound.ts`); }],
  draft: ['Read every line with the Mac\'s own voice, for timing only', async () => console.log(`read by ${speak((await script()).lines, join(dir, 'voice/draft'), { rate: Number(rest[0] ?? 0.54) })}`)],
  clone: ['Read lines in the learned voice, voices/me.npz. Name lines to read only those', async () => { const py = join(root, 'out/voice-clone/.venv/bin/python'), me = join(root, 'voices/me.npz'); for (const p of [py, me]) if (!existsSync(p)) stop(`${p} is missing. See tools/voice/README.md.`); const { lines } = await script(); for (const n of rest) if (!lines.some((l) => l.name === n)) stop(`There is no line called ${n}`); run(py, [join(root, 'tools/voice/clone.py'), 'read', me, join(dir, 'voice/clone'), ...rest], JSON.stringify(lines.map((l) => ({ name: l.name, text: learned(l.text) })))); }],
  record: ['Open a page for recording the lines at http://localhost:5196', async () => { booth((await script()).lines, join(dir, 'voice')); console.log('Recording page: http://localhost:5196'); }],
  check: ['Every line read, every number sourced, the film valid', async () => { if ((await check()).wrong.length) process.exitCode = 1; }],
  build: ['Write film.json', async () => { const f = await film(); writeFileSync(json, `${JSON.stringify(f)}\n`); console.log(`${f.shots.length} shots, ${f.shots.reduce((n, s) => n + (s.length ?? 0), 0).toFixed(1)} seconds`); }],
  sheet: ['The middle of every shot in one picture', () => run('node', ['src/cli.ts', 'film', json, '--sheet', join(out, `${name}-sheet.png`), ...rest])],
  strip: ['Ten moments of each named shot, to see movement', () => strip(rest)],
  render: ['The full film to out/NAME.mp4. Refuses the draft voice unless --draft is given', async () => { const { wrong, draft } = await check(); if (wrong.length) stop('Put these right first.'); if (draft.length && !rest.includes('--draft')) stop('The Mac\'s voice is for personal use only. Run clone, or give --draft for a look.'); const s = statfsSync(root), free = (s.bavail * s.bsize) / 1e9; if (free < 3) stop(`Only ${free.toFixed(1)} GB free. A film needs about 3 while it is made.`); await STEPS.build[1](); run('node', ['src/cli.ts', 'film', json, '--out', final]); frames(final); }],
  sound: ['Change only the sound of out/NAME.mp4', async () => { await STEPS.build[1](); const next = join(out, `${name}-next.mp4`); run('node', ['src/cli.ts', 'film', json, '--over', final, '--out', next]); renameSync(next, final); frames(final); }],
  frames: ['Look inside a finished file', () => frames(rest[0] ? resolve(rest[0]) : final)],
};
if (!STEPS[what] || !name) { console.log('node tools/story.ts STEP NAME\n'); for (const [k, [about]] of Object.entries(STEPS)) console.log(`  ${k.padEnd(8)} ${about}`); process.exit(what ? 1 : 0); }
if (what !== 'new' && !existsSync(join(dir, 'script.ts'))) stop(`There is no told story at stories/${name}. Start one with: node tools/story.ts new ${name}`);
mkdirSync(out, { recursive: true }); await STEPS[what][1]();
