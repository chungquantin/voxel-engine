import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** A told line. Write a word as `SpaceX{xờ pây ích}` to show the first and say the second. */
export interface Told { name: string; text: string }
export interface Word { text: string; from: number; to: number; /** A pause follows. */ stop: boolean }
export interface Spoken { name: string; file: string; seconds: number; words: Word[] }

/** One channel of a .wav, as numbers from -1 to 1. Reads 16, 24 and 32 bit and mixes channels down. */
export function readWav(path: string): { rate: number; data: Float32Array } {
  let b: Buffer; try { b = readFileSync(path); } catch { throw new Error(`There is no recording at ${path}. Make a draft with speak(), or record it.`); } const v = new DataView(b.buffer, b.byteOffset, b.length); if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') throw new Error(`${path} is not a .wav file. Save the recording as WAV.`);
  let at = 12, kind = 1, ch = 1, rate = 44100, bits = 16; while (at + 8 <= b.length) {
    const id = b.toString('latin1', at, at + 4), size = v.getUint32(at + 4, true), p = at + 8;
    if (id === 'fmt ') { kind = v.getUint16(p, true); ch = v.getUint16(p + 2, true); rate = v.getUint32(p + 4, true); bits = v.getUint16(p + 14, true); if (kind === 0xfffe) kind = v.getUint16(p + 24, true); }
    if (id === 'data') { const w = bits / 8, n = Math.floor(Math.min(size, b.length - p) / w / ch), data = new Float32Array(n), one = kind === 3 ? (i: number) => v.getFloat32(i, true) : w === 2 ? (i: number) => v.getInt16(i, true) / 32768 : w === 3 ? (i: number) => ((v.getInt8(i + 2) << 16) | v.getUint16(i, true)) / 8388608 : w === 4 ? (i: number) => v.getInt32(i, true) / 2147483648 : null; if (!one) throw new Error(`${path} has ${bits} bits a sample. Use 16, 24 or 32.`);
      for (let i = 0; i < n; i++) { let s = 0; for (let c = 0; c < ch; c++) s += one(p + (i * ch + c) * w); data[i] = s / ch; } return { rate, data }; }
    at = p + size + (size & 1);
  } throw new Error(`${path} holds no sound.`);
}

const parts = (text: string) => [...text.matchAll(/([^\s{]+)(?:\{([^}]*)\}(\S*))?/g)].map(([, show, say, after]) => ({ text: show + (after ?? ''), say: (say ?? show).split('|')[0] + (after ?? ''), learned: (say?.split('|')[1] ?? show) + (after ?? '') }));
/** What the voice reads. */
export const said = (text: string) => parts(text).map((w) => w.say).join(' ');
/** What a learned voice reads: it knows English names, so it gets the shown word unless a second spelling is given, `SpaceX{xờ pây ích|space ích}`. */
export const learned = (text: string) => parts(text).map((w) => w.learned).join(' ');
/** When each word is heard. Pauses in the recording are matched to the commas and full stops; between them words share the time by syllables. */
export function timing(text: string, s: { rate: number; data: Float32Array }): Word[] {
  const list = parts(text), hop = Math.round(s.rate * 0.01), loud: number[] = []; for (let i = 0; i + hop <= s.data.length; i += hop) { let e = 0; for (let j = i; j < i + hop; j++) e += s.data[j] ** 2; loud.push(Math.sqrt(e / hop)); }
  // A real room is never silent: pauses are what stays near its quietest tenth.
  const top = Math.max(...loud), room = [...loud].sort((p, q) => p - q)[Math.floor(loud.length * 0.1)] ?? 0, floor = Math.max(top * 0.03, Math.min(room * 2.2, top * 0.09)), on = loud.map((v) => v > floor), a = Math.max(0, on.indexOf(true)), z = on.lastIndexOf(true) + 1, gaps: [number, number][] = []; for (let i = a; i < z; i++) if (!on[i]) { let j = i; while (!on[j]) j++; if (j - i >= 7) gaps.push([i, j]); i = j; }
  const syl = (w: string) => Math.max(1, w.split(/[\s-]+/).filter(Boolean).length), stops = list.map((w, i) => i < list.length - 1 && /[,.:;?!…]["”]?$/.test(w.text)), n = stops.filter(Boolean).length, total = list.reduce((k, w) => k + syl(w.say), 0);
  // Which pause belongs to which stop: each stretch between them should be spoken at about the pace of the whole line, and long pauses should not go unused.
  const count = [0]; let k = 0; list.forEach((w, i) => { k += syl(w.say); if (stops[i]) count.push(k); }); count.push(total); const marks = [[a, a], ...gaps, [z, z]], g = marks.length, talk = z - a - gaps.reduce((m, [p, q]) => m + q - p, 0), pace = total / Math.max(1, talk);
  const cost = Array.from({ length: n + 2 }, () => new Float64Array(g).fill(Infinity)), from: [number, number][][] = cost.map(() => []); cost[0][0] = 0;
  for (let i = 1; i <= n + 1; i++) for (let j = 1; j < g; j++) { if ((i === n + 1) !== (j === g - 1)) continue; const own = Math.min(0.5, (marks[j][1] - marks[j][0]) * 0.012);
    let quiet = 0; for (let f = j - 1; f >= 0; f--) { const long = marks[j][0] - marks[f][1] - quiet; for (let e = 0; e < i; e++) { if (cost[e][f] === Infinity) continue; const words = count[i] - count[e], c = cost[e][f] + (Math.abs(Math.log((Math.max(1, long) * pace) / words)) * Math.sqrt(words)) / 2 + (i - e - 1) * 0.3 - own; if (c < cost[i][j]) { cost[i][j] = c; from[i][j] = [e, f]; } } if (f) quiet += marks[f][1] - marks[f][0]; } }
  const best: ([number, number] | null)[] = Array.from({ length: n }, () => null); for (let at: [number, number] | undefined = from[n + 1][g - 1]; at && at[0] > 0; at = from[at[0]][at[1]]) best[at[0] - 1] = marks[at[1]] as [number, number];
  const out: Word[] = []; let run: typeof list = [], start = a, s0 = 0; const flush = (end: number) => { const sum = run.reduce((m, w) => m + syl(w.say), 0); let t = start; for (const w of run) { const d = ((end - start) * syl(w.say)) / sum; out.push({ text: w.text, from: t / 100, to: (t + d) / 100, stop: false }); t += d; } run = []; };
  list.forEach((w, i) => { run.push(w); if (stops[i]) { const g = best[s0++]; if (g) { flush(g[0]); start = g[1]; } } }); flush(z); out.forEach((w, i) => { w.stop = stops[i] || i === out.length - 1; }); return out;
}

const SWIFT = `import AVFoundation
let a = CommandLine.arguments, items = try JSONSerialization.jsonObject(with: Data(contentsOf: URL(fileURLWithPath: a[1]))) as! [[String: String]], dir = a[2], lang = a[4]
guard let voice = AVSpeechSynthesisVoice.speechVoices().filter({ $0.language.hasPrefix(lang) }).max(by: { $0.quality.rawValue < $1.quality.rawValue }) else { print("none"); exit(3) }
let s = AVSpeechSynthesizer()
for it in items {
  let u = AVSpeechUtterance(string: it["say"]!); u.voice = voice; u.rate = Float(a[3])!; var file: AVAudioFile?, done = false
  s.write(u) { b in guard let p = b as? AVAudioPCMBuffer else { return }; if p.frameLength == 0 { file = nil; done = true; return }
    if file == nil { file = try! AVAudioFile(forWriting: URL(fileURLWithPath: "\\(dir)/\\(it["name"]!).wav"), settings: [AVFormatIDKey: kAudioFormatLinearPCM, AVSampleRateKey: p.format.sampleRate, AVNumberOfChannelsKey: 1, AVLinearPCMBitDepthKey: 16, AVLinearPCMIsFloatKey: false], commonFormat: p.format.commonFormat, interleaved: p.format.isInterleaved) }
    try! file!.write(from: p) }
  let end = Date().addingTimeInterval(40); while !done && Date() < end { RunLoop.main.run(until: Date().addingTimeInterval(0.02)) }
}
print(voice.name)
`;
/** Reads lines aloud with the Mac's own voice, one .wav each. A draft: record a person over it for the real thing, with the same file names. */
export function speak(list: Told[], dir: string, o: { language?: string; rate?: number } = {}): string {
  if (process.platform !== 'darwin') throw new Error('Reading lines aloud needs a Mac. Record them instead, one .wav per line.');
  mkdirSync(dir, { recursive: true }); const tmp = mkdtempSync(join(tmpdir(), 'voxel-')); try {
    writeFileSync(join(tmp, 'a.swift'), SWIFT); writeFileSync(join(tmp, 'a.json'), JSON.stringify(list.map((l) => ({ name: l.name, say: said(l.text) }))));
    const r = spawnSync('xcrun', ['swift', join(tmp, 'a.swift'), join(tmp, 'a.json'), dir, `${o.rate ?? 0.52}`, o.language ?? 'vi'], { encoding: 'utf8' }); if (r.status === 3) throw new Error(`This Mac has no voice for "${o.language ?? 'vi'}". Add one in System Settings, Accessibility, Spoken Content.`); if (r.status) throw new Error(`Could not read the lines aloud: ${r.stderr.slice(-400)}`); return r.stdout.trim().split('\n').at(-1)!;
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}
/** Lines and the recordings of them, with the time of every word. A line without a recording takes the one in `draft`. */
export const heard = (list: Told[], dir: string, draft?: string): Spoken[] => list.map((l) => { const mine = join(dir, `${l.name}.wav`), file = draft && !existsSync(mine) ? join(draft, `${l.name}.wav`) : mine, w = readWav(file); return { name: l.name, file, seconds: w.data.length / w.rate, words: timing(l.text, w) }; });
/** Words in groups short enough to read at a glance: about `most` letters, broken at pauses, and never one short word left alone. */
export function groups(words: Word[], most = 20): Word[][] {
  const out: Word[][] = [], size = (g: Word[]) => g.reduce((n, w) => n + w.text.length + 1, -1); let run: Word[] = [];
  const flush = () => { let left = run; for (let n = Math.ceil(size(run) / most); n > 1; n--) { const want = size(left) / n; let k = 1; while (k < left.length - n + 1 && Math.abs(size(left.slice(0, k + 1)) - want) <= Math.abs(size(left.slice(0, k)) - want)) k++; out.push(left.slice(0, k)); left = left.slice(k); } if (left.length) out.push(left); run = []; };
  for (const w of words) { run.push(w); if (w.stop) flush(); } flush();
  // "Một:" or "Ba:" reads better with what follows it.
  for (let i = 0; i < out.length - 1; i++) if (size(out[i]) + size(out[i + 1]) + 1 <= most * 0.8) out.splice(i, 2, [...out[i], ...out[i + 1]]); return out;
}
