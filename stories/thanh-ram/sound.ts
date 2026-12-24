import type { Cue, SoundDoc, Tune } from '../../src/node.ts';

/** A kitchen clock: two notes ticking against a walking bass. The giant brings a low stamp in threes under the same clock. In the rain only a piano is left of it, and the clock starts again, slower, for the question. Written for this film. */
type Note = Tune['tracks'][number]['notes'][number];
const hit = (shot: string, sound: string, at: number[], volume = 1, pan = 0): Cue[] => at.map((from) => ({ shot, sound, from, volume, pan }));
const bed = (shot: string, sound: string, from: number, to: number, volume: number, fade = 0.4): Cue => ({ shot, sound, from, to, volume, fade });
const OVEN = [['F2', 'C3', 'A4', 'C5', 'F5'], ['D2', 'A2', 'A4', 'D5', 'F5'], ['A#2', 'F2', 'A#4', 'D5', 'F5'], ['C2', 'G2', 'G4', 'C5', 'E5']], GIANT = [['D2', 'A2', 'A4', 'D5', 'F5'], ['A#2', 'F2', 'A#4', 'D5', 'F5'], ['G2', 'D2', 'G4', 'A#4', 'D5'], ['A2', 'E2', 'A4', 'C#5', 'E5']];
function clock(shot: string, seconds: number, power: number, chords = OVEN, bpm = 104, stamp = false): Tune {
  const beats = Math.floor((seconds * bpm) / 60), pluck: Note[] = [], bass: Note[] = [], kick: Note[] = [], tick: Note[] = [], pad: Note[] = [];
  for (let b = 0; b < beats; b++) {
    const c = chords[Math.floor(b / 4) % 4], k = b % 4;
    tick.push([b, 'C6', 0.1, 0.2 + power * 0.14], [b + 0.5, 'G5', 0.1, 0.14 + power * 0.1]);
    pluck.push([b, c[k % 2 ? 4 : 2], 0.3, 0.34 + power * 0.16], [b + 0.5, c[3], 0.25, 0.26 + power * 0.12]); if (k === 3) pluck.push([b + 0.75, c[4], 0.2, 0.26 + power * 0.1]);
    if (k === 0 || k === 2) bass.push([b, c[k ? 1 : 0], 0.9, 0.36 + power * 0.2]); if (k === 3) bass.push([b + 0.5, c[1], 0.4, 0.28 + power * 0.14]);
    if (stamp ? k !== 3 : power > 0.4 && k % 2 === 0) kick.push([b, 'C2', 0.4, 0.28 + power * 0.26]);
    if (k === 0) for (const n of c.slice(2, stamp ? 5 : 4)) pad.push([b, n, Math.min(4, beats - b), 0.14 + power * 0.14]);
  }
  return { shot, from: 0, bpm, volume: 0.6, stop: seconds, fade: 0.35, tracks: [{ voice: 'pluck', notes: pluck }, { voice: 'bass', notes: bass }, { voice: 'tick', notes: tick }, { voice: 'strings', volume: 0.55, notes: pad }, ...(kick.length ? [{ voice: 'kick', notes: kick }] : [])] };
}
const slow = (shot: string, from: number, notes: Note[], strings: Note[] = []): Tune => ({ shot, from, bpm: 63, volume: 0.8, tracks: [{ voice: 'piano', notes }, ...(strings.length ? [{ voice: 'strings', volume: 0.7, notes: strings }] : [])] });

/** `length` gives each shot's seconds, `at` the moments picture and sound share. */
export function score(length: Record<string, number>, at: Record<string, number>): Pick<SoundDoc, 'cues' | 'music'> {
  const sum = (...n: string[]) => n.reduce((s, k) => s + length[k], 0), row = (from: number, n: number, gap: number) => Array.from({ length: n }, (_, i) => from + i * gap);
  return { cues: [
    bed('mo', 'hum', 0, at.bike, 0.2), ...hit('mo', 'whoosh', [at.bike - 0.05], 0.7), ...hit('mo', 'clank', [at.bike + 0.32], 0.9), ...hit('mo', 'coin', [at.bike + 0.5], 0.5),
    ...hit('chu-tiem', 'tap', [1, 2, 3, 4].map((i) => at.five - at.step * 4 + i * at.step + 0.05), 0.8), ...hit('chu-tiem', 'coin', [at.five + 0.1, at.five + 0.2], 0.9), ...hit('chu-tiem', 'breath', [at.same + 0.4], 0.3),
    bed('bep', 'sizzle', 0, length.bep, 0.3), ...hit('bep', 'whoosh', [at.wide], 0.6), ...hit('bep', 'tap', [at.wide + 0.5, at.wide + 0.65], 0.7), ...hit('bep', 'clink', row(at.many + 0.3, 4, 0.16), 0.6),
    bed('ba-lo', 'city', 0, length['ba-lo'], 0.35), ...hit('ba-lo', 'whoosh', [at.a - 0.4, at.b - 0.2, at.c - 0.25], 0.35), ...hit('ba-lo', 'clink', [at.a + 0.1, at.b + 0.25, at.c + 0.2], 0.6),
    bed('khach', 'wind', 0, length.khach, 0.35), ...hit('khach', 'boom', row(0.05, 4, 0.8).filter((t) => t < at.name - 0.3), 0.6), ...hit('khach', 'boom', [at.name + 0.15], 1),
    bed('ngon', 'hum', 0, length.ngon, 0.4), ...hit('ngon', 'clank', [at.pour - 0.1], 0.5), ...hit('ngon', 'tap', row(at.pour + 0.7, 60, 0.13).filter((t) => t < length.ngon - 0.2), 0.32), ...hit('ngon', 'whoosh', [at.pour + 0.1], 0.6),
    ...hit('bot', 'tap', [at.plain + 0.35, at.sacks + 0.3, at.sacks + 0.52, at.sacks + 0.74], 0.9), ...hit('bot', 'whoosh', [at.plain], 0.4),
    ...hit('chon', 'whoosh', [at.pay - 0.25], 0.5), ...hit('chon', 'tap', [at.pay], 1), ...hit('chon', 'coin', [at.pay + 0.05, at.pay + 0.15], 0.8), ...hit('chon', 'clink', [at.ask + 0.5], 0.3),
    bed('dong-quay', 'city', 0, length['dong-quay'], 0.25), ...hit('dong-quay', 'step', row(0.1, 12, 0.3).filter((t) => t < at.shut - 0.25), 0.35), ...hit('dong-quay', 'clank', [at.shut], 1), ...hit('dong-quay', 'switch', [at.shut + 0.15], 0.7), ...hit('dong-quay', 'breath', [at.shut + 1.2], 0.35),
    ...hit('lai', 'clink', Array.from({ length: 10 }, (_, i) => 0.63 + (i * (at.ten - 0.1)) / 10), 0.4), ...hit('lai', 'coin', row(at.coins + 0.42, 8, 0.1), 0.55),
    ...hit('hoa-don', 'whoosh', [at.roll], 0.6), ...hit('hoa-don', 'tap', row(at.roll + 0.1, 8, 0.16), 0.22), ...hit('hoa-don', 'message', [at.you + 0.4], 0.4), ...hit('hoa-don', 'tap', [at.up + 0.2], 1), ...hit('hoa-don', 'coin', [at.up + 0.25], 0.7),
    bed('may-re', 'hum', 0, at.dim, 0.35), ...hit('may-re', 'switch', row(at.dim, 16, 0.085), 0.5),
    bed('nam', 'rain', 0, length.nam, 0.5, 0.3), ...hit('nam', 'message', [at.mom - 0.2], 0.5),
    bed('khoan', 'city', 0, length.khoan, 0.35), ...hit('khoan', 'whoosh', [at.fall - 0.05], 0.6), ...hit('khoan', 'tap', [at.fall + 0.22], 1),
    bed('ke-hang', 'hum', 0, length['ke-hang'], 0.3), ...hit('ke-hang', 'breath', [at.old + 0.5], 0.3),
    bed('cho', 'crickets', 0, length.cho, 0.25), ...hit('cho', 'whoosh', [at.y27, at.late], 0.45), ...hit('cho', 'tap', [at.y27 + 0.2, at.late + 0.2], 0.8), bed('ket', 'city', 0, length.ket, 0.25), bed('ket', 'crickets', 0, length.ket, 0.15),
  ], music: [
    clock('mo', sum('mo', 'chu-tiem', 'bep', 'ba-lo') - 0.15, 0.45),
    clock('ngon', sum('ngon', 'bot', 'chon', 'dong-quay') - length['dong-quay'] + at.shut - 0.05, 0.75, GIANT, 104, true),
    clock('lai', sum('lai', 'hoa-don') + at.dim, 0.6, GIANT, 104, true),
    slow('nam', 0.2, [[0, 'D3', 4, 0.4], [0.5, 'A4', 2, 0.4], [1.5, 'F4', 2, 0.38], [2.5, 'A#2', 4, 0.38], [3, 'D5', 2, 0.42], [4, 'C5', 2, 0.4], [5, 'F3', 3, 0.38], [5, 'A4', 3, 0.42]], [[2.5, 'A#3', 2.5, 0.3], [2.5, 'D4', 2.5, 0.3], [5, 'F3', 2.5, 0.32], [5, 'C4', 2.5, 0.3]]),
    clock('khoan', sum('khoan', 'ke-hang') - 0.1, 0.4),
    slow('cho', 0.2, [[0, 'D3', 5, 0.38], [1, 'F4', 2, 0.38], [2.5, 'E4', 2, 0.36], [4, 'D4', 3, 0.38]]),
    clock('ket', at.last - 0.3, 0.15, OVEN, 84), slow('ket', at.last + 0.1, [[0, 'F2', 6, 0.46], [0, 'C4', 6, 0.4], [0.5, 'A4', 6, 0.46], [1, 'C5', 6, 0.42], [2, 'F5', 5, 0.4]], [[0, 'F3', 6, 0.42], [0, 'A3', 6, 0.36], [0, 'C4', 6, 0.36]]),
  ] };
}
