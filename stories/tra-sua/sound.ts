import type { Cue, SoundDoc, Tune } from '../../src/node.ts';

/** A light bounce while the cup is shared out, one coin for each slice. The app brings a colder pulse, the rain takes the music away, and the bounce comes back at the end as the question is asked. Written for this film. */
type Note = Tune['tracks'][number]['notes'][number];
const hit = (shot: string, sound: string, at: number[], volume = 1, pan = 0): Cue[] => at.map((from) => ({ shot, sound, from, volume, pan }));
const bed = (shot: string, sound: string, from: number, to: number, volume: number, fade = 0.4): Cue => ({ shot, sound, from, to, volume, fade });
const WARM = [['C2', 'E4', 'G4', 'C5', 'D5'], ['A2', 'E4', 'A4', 'C5', 'E5'], ['F2', 'F4', 'A4', 'C5', 'D5'], ['G2', 'D4', 'G4', 'B4', 'D5']], COOL = [['D2', 'D4', 'F4', 'A4', 'E5'], ['A#2', 'D4', 'F4', 'A#4', 'D5'], ['G2', 'D4', 'G4', 'A#4', 'D5'], ['A2', 'C#4', 'E4', 'A4', 'E5']];
/** Plucks that skip, a bass on one and three, and a soft tick between. */
function bounce(shot: string, seconds: number, power: number, chords = WARM, bpm = 112, from = 0): Tune {
  const beats = Math.floor((seconds * bpm) / 60), pluck: Note[] = [], bass: Note[] = [], kick: Note[] = [], tick: Note[] = [], pad: Note[] = [];
  for (let b = 0; b < beats; b++) { const c = chords[Math.floor(b / 4) % 4]; pluck.push([b, c[[1, 3, 2, 4][b % 4]], 0.4, 0.42 + power * 0.14]); if (b % 4 !== 3) pluck.push([b + 0.66, c[[2, 4, 3, 1][b % 4]], 0.3, 0.28 + power * 0.12]); if (b % 2 === 0) bass.push([b, c[0], 1.2, 0.34 + power * 0.2]); if (power > 0.4 && b % 2 === 0) kick.push([b, 'C2', 0.4, 0.26 + power * 0.26]); if (power > 0.3) tick.push([b + 0.5, 'C5', 0.2, 0.22 + power * 0.16]); if (b % 4 === 0) for (const n of c.slice(1, 4)) pad.push([b, n, Math.min(4, beats - b), 0.14 + power * 0.14]); }
  return { shot, from, bpm, volume: 0.6, stop: seconds, fade: 0.4, tracks: [{ voice: 'pluck', notes: pluck }, { voice: 'bass', notes: bass }, { voice: 'strings', volume: 0.55, notes: pad }, ...(kick.length ? [{ voice: 'kick', notes: kick }] : []), ...(tick.length ? [{ voice: 'tick', notes: tick }] : [])] };
}
const slow = (shot: string, from: number, notes: Note[], strings: Note[] = []): Tune => ({ shot, from, bpm: 66, volume: 0.8, tracks: [{ voice: 'piano', notes }, ...(strings.length ? [{ voice: 'strings', volume: 0.7, notes: strings }] : [])] });

/** `length` gives each shot's seconds, `at` the moments picture and sound share. */
export function score(length: Record<string, number>, at: Record<string, number>): Pick<SoundDoc, 'cues' | 'music'> {
  const sum = (...n: string[]) => n.reduce((s, k) => s + length[k], 0), steps = (shot: string, from: number, n: number, volume = 0.35) => hit(shot, 'step', Array.from({ length: n }, (_, i) => from + i * 0.3), volume);
  return { cues: [
    bed('mo', 'city', 0, length.mo, 0.35), ...hit('mo', 'whoosh', [at.swap - 0.1], 0.5), ...hit('mo', 'whoosh', [at.fly, at.fly + 0.12], 0.8), ...hit('mo', 'coin', [at.land, at.land + 0.1], 1), ...hit('mo', 'tap', [at.land], 1),
    ...hit('chia', 'whoosh', [at.split], 0.5), ...hit('chia', 'coin', [0, 1, 2, 3, 4, 5, 6].map((i) => at.split + 0.08 + i * 0.08), 0.35),
    ...hit('banh-mi', 'tap', [0, 1, 2, 3].map((i) => at.bread + 0.4 + i * 0.3), 0.7), ...hit('banh-mi', 'breath', [at.crumb + 0.5], 0.4),
    ...hit('nguyen-lieu', 'splash', [at.pour, at.milk], 0.5), ...hit('nguyen-lieu', 'clink', [at.pearl + 0.3, at.pearl + 0.45, at.pearl + 0.6, at.ice + 0.35, at.ice + 0.5, at.ice + 0.62], 0.5), ...hit('nguyen-lieu', 'coin', [at.goods + 0.3], 0.9),
    ...hit('ly', 'tap', [at.cupIn + 0.25, at.lidIn + 0.05], 1), ...hit('ly', 'coin', [at.two + 0.3], 0.8),
    bed('mat-bang', 'city', 0, length['mat-bang'], 0.35), ...steps('mat-bang', at.rent + 0.4, 5), ...hit('mat-bang', 'coin', [at.rent + 0.2], 1), ...hit('mat-bang', 'tap', [at.rent + 0.53], 0.8),
    ...hit('nguoi-pha', 'clink', Array.from({ length: 6 }, (_, i) => 0.4 + i * 0.6), 0.3), ...hit('nguoi-pha', 'coin', [at.staff + 0.4], 0.9),
    bed('dien', 'hum', 0, length.dien, 0.35), ...hit('dien', 'splash', [at.spill], 0.9), ...hit('dien', 'coin', [at.power + 0.2], 0.9), ...hit('dien', 'tap', [at.power + 0.53], 0.7),
    ...steps('thue', 0.9, 4, 0.3), ...hit('thue', 'coin', [at.tax + 0.2], 0.8), ...hit('thue', 'tap', [at.tax + 0.53], 0.7), bed('con-lai', 'city', 0, length['con-lai'], 0.4), ...hit('con-lai', 'coin', [at.left], 0.9),
    ...hit('app', 'message', [0.05], 0.6), ...hit('app', 'tap', [at.tap], 1), ...hit('app', 'send', [at.tap + 0.1], 0.8),
    ...hit('hoa-hong', 'whoosh', [at.fee, at.fee + 0.22], 0.8), ...hit('hoa-hong', 'send', [at.fee + 0.45], 0.7), ...hit('hoa-hong', 'tap', [at.fee + 0.8], 1),
    ...hit('khuyen-mai', 'tap', Array.from({ length: 11 }, (_, i) => 1.5 + i * 0.27).filter((t) => t < length['khuyen-mai']), 0.35), ...hit('khuyen-mai', 'whoosh', [at.more], 0.8), ...hit('khuyen-mai', 'tap', [at.more + 0.7], 0.9),
    bed('lo', 'rain', 0, length.lo, 0.5, 0.3), ...hit('lo', 'switch', [at.off], 0.7), ...hit('lo', 'breath', [at.off + 1.2], 0.35),
    ...hit('tang-gia', 'whoosh', [at.up], 0.6), ...hit('tang-gia', 'coin', [at.up + 0.45, at.up + 0.55], 0.9),
    bed('gia-re', 'city', 0, length['gia-re'], 0.45), ...hit('gia-re', 'coin', [at.thin, at.thin + 0.3], 0.6), bed('gia-re', 'bike', 0.2, 2.4, 0.2),
    bed('dong-cua', 'crickets', 0, length['dong-cua'], 0.2), ...hit('dong-cua', 'switch', [0, 1, 2, 3, 4].map((i) => at.shut + i * at.step), 0.8),
    bed('khoan', 'city', 0, length.khoan, 0.35), ...steps('khoan', at.busy, 5, 0.3), ...hit('ket', 'whoosh', [at.ask - 0.2], 0.4),
  ], music: [
    bounce('mo', at.fly - 0.05, 0.2), bounce('chia', sum('chia', 'banh-mi', 'nguyen-lieu', 'ly', 'mat-bang', 'nguoi-pha', 'dien', 'thue'), 0.5),
    slow('con-lai', 0.05, [[0, 'C3', 4, 0.42], [0, 'G3', 4, 0.36], [1, 'E4', 3, 0.42], [2, 'D4', 2, 0.36], [3, 'C4', 3, 0.42]], [[0, 'C3', 4, 0.35], [0, 'E3', 4, 0.3]]),
    bounce('app', sum('app', 'hoa-hong', 'khuyen-mai'), 0.75, COOL, 108),
    slow('lo', 0.3, [[0, 'D3', 5, 0.4], [1, 'F4', 2, 0.4], [2.5, 'E4', 2, 0.36], [4, 'D4', 3, 0.4]]),
    bounce('tang-gia', sum('tang-gia', 'gia-re') + at.shut, 0.6, COOL, 108),
    bounce('khoan', length.khoan + at.ask - 0.35, 0.35), slow('ket', at.ask + 0.1, [[0, 'C3', 6, 0.46], [0, 'G3', 6, 0.4], [0.5, 'E4', 6, 0.46], [1, 'G4', 6, 0.42], [2, 'C5', 5, 0.4]], [[0, 'C3', 6, 0.42], [0, 'E3', 6, 0.36], [0, 'G3', 6, 0.36]]),
  ] };
}
