import type { Cue, SoundDoc, Tune } from '../../src/node.ts';

/** Sound and score. The pulse starts with the question, drops out at the cost, builds to the launch and stops while the tower reaches out. Written for this film. */
type Note = Tune['tracks'][number]['notes'][number];
const hit = (shot: string, sound: string, at: number[], volume = 1, pan = 0): Cue[] => at.map((from) => ({ shot, sound, from, volume, pan }));
const bed = (shot: string, sound: string, from: number, to: number, volume: number, fade = 0.4): Cue => ({ shot, sound, from, to, volume, fade });
const BPM = 104, BEAT = 60 / BPM, CHORDS = [['A2', 'A3', 'C4', 'E4', 'A4'], ['F2', 'A3', 'C4', 'F4', 'A4'], ['C2', 'G3', 'C4', 'E4', 'G4'], ['G2', 'G3', 'B3', 'D4', 'G4']];
/** `bars` of four beats: plucks always, drums and bass by strength. */
function pulse(shot: string, seconds: number, power: number, from = 0): Tune {
  const beats = Math.floor(seconds / BEAT), pluck: Note[] = [], bass: Note[] = [], kick: Note[] = [], tick: Note[] = [], pad: Note[] = [];
  for (let b = 0; b < beats; b++) { const c = CHORDS[Math.floor(b / 8) % 4]; for (const [h, k] of [[0, [1, 3, 2, 4][b % 4]], [0.5, [3, 2, 4, 3][b % 4]]] as const) pluck.push([b + h, c[k], 0.5, 0.42 + power * 0.18 - h * 0.12]); if (b % 2 === 0) bass.push([b, c[0], 1.8, 0.35 + power * 0.25]); if (power > 0.4 && b % 2 === 0) kick.push([b, 'C2', 0.5, 0.3 + power * 0.3]); if (power > 0.2) tick.push([b + 0.5, 'C5', 0.2, 0.3 + power * 0.2]); if (b % 8 === 0) for (const n of c.slice(1, 4)) pad.push([b, n, Math.min(8, beats - b), 0.22 + power * 0.2]); }
  return { shot, from, bpm: BPM, volume: 0.62, stop: seconds, fade: 0.5, tracks: [{ voice: 'pluck', notes: pluck }, { voice: 'bass', notes: bass }, { voice: 'strings', volume: 0.7, notes: pad }, ...(kick.length ? [{ voice: 'kick', notes: kick }] : []), ...(tick.length ? [{ voice: 'tick', notes: tick }] : [])] };
}
const slow = (shot: string, from: number, notes: Note[], strings: Note[] = []): Tune => ({ shot, from, bpm: 66, volume: 0.8, tracks: [{ voice: 'piano', notes }, ...(strings.length ? [{ voice: 'strings', volume: 0.7, notes: strings }] : [])] });

/** `length` gives each shot's seconds, `at` the moment inside it that the picture and the sound share. */
export function score(length: Record<string, number>, at: Record<string, number>, file: Record<string, string>): SoundDoc {
  const sum = (...n: string[]) => n.reduce((s, k) => s + length[k], 0);
  return { under: 0.4, voice: Object.keys(length).map((shot) => ({ shot, from: 0.15, file: file[shot] })), cues: [
    bed('chup', 'wind', 0, at.chup, 0.7, 0.2), bed('chup', 'rocket', 0, at.chup, 0.85, 0.3), ...hit('chup', 'clank', [at.chup], 1), bed('tron-ven', 'wind', 0, length['tron-ven'], 0.3, 0.6),
    bed('vut-xe', 'bike', 0, at.bike, 0.3), ...hit('vut-xe', 'whoosh', [at.bike], 0.5), ...hit('vut-xe', 'splash', [at.bike + 0.72], 1), ...hit('cao', 'whoosh', [0], 0.4),
    ...hit('dong-co', 'boom', [0.7, 1.3, 1.9], 0.35), bed('dong-co', 'rocket', 0.7, length['dong-co'] + 0.2, 0.7, 0.3), bed('raptor', 'rocket', 0, length.raptor, 0.28, 0.4),
    ...hit('thep', 'coin', Array.from({ length: 6 }, (_, i) => at.carbon + 0.25 + i * 0.18), 0.5), ...hit('thep', 'coin', [at.steel], 0.9), ...hit('chan', 'whoosh', [at.legs], 0.6), ...hit('chan', 'clank', [at.legs + 0.75], 0.35), ...hit('hoi', 'tap', [at.idea], 0.8), ...hit('hoi', 'message', [at.idea], 0.4),
    ...hit('bay-thu', 'boom', [at.bang, at.bang + 0.22, at.again, at.again + 0.2, at.again + 0.4], 0.75), bed('tien', 'city', 0, length.tien, 0.3), ...hit('tien', 'step', Array.from({ length: 15 }, (_, i) => 0.15 + i * 0.1), 0.35), bed('tai-nan', 'wind', 0, length['tai-nan'], 0.16, 0.8),
    ...hit('phong', 'boom', [0.1], 0.6), bed('phong', 'rocket', 0, length.phong + 0.5, 1.15, 0.3), bed('tang-duoi', 'wind', 0, at.booster, 0.4), bed('tang-duoi', 'rocket', 1.6, at.booster, 0.7, 0.5), ...hit('tang-duoi', 'clank', [at.booster], 1),
    ...hit('ve-tinh', 'whoosh', [0.5, 1.1, 1.7, 2.3], 0.25), bed('lua', 'wind', 0, length.lua, 0.8), bed('lua', 'rocket', 0, length.lua, 0.4), bed('dua-tay', 'wind', 0, at.ship, 0.3), bed('dua-tay', 'rocket', 0, at.ship, 0.6, 0.5), ...hit('dua-tay', 'clank', [at.ship], 1.15), bed('ket', 'city', 0, length.ket, 0.4, 1),
  ], music: [
    pulse('tron-ven', sum('tron-ven', 'vut-xe', 'cao', 'dong-co', 'raptor'), 0.35), pulse('cach-lam', sum('cach-lam', 'thep', 'chan', 'hoi', 'cai-nhau', 'bay-thu'), 0.6),
    slow('tien', 0.1, [[0, 'A2', 3, 0.4], [0, 'E3', 3, 0.3], [1, 'C4', 2, 0.35], [2.5, 'F2', 4, 0.4], [3, 'A3', 3, 0.35], [4, 'C4', 3, 0.35], [6, 'E4', 1, 0.4], [7, 'D4', 1, 0.36], [8, 'E3', 4, 0.4], [8, 'B3', 4, 0.35]], [[2.5, 'F3', 5, 0.35], [2.5, 'C4', 5, 0.3], [8, 'E3', 3, 0.4], [8, 'G#3', 3, 0.35]]),
    pulse('phong', sum('phong', 'tang-duoi', 've-tinh', 'lua'), 1), slow('dua-tay', at.ship + 0.1, [[0, 'A2', 6, 0.5], [0, 'E3', 6, 0.4], [0, 'A3', 6, 0.45], [0.5, 'C#4', 6, 0.45], [1, 'E4', 6, 0.45]], [[0, 'A2', 6, 0.5], [0, 'E3', 6, 0.45], [0, 'C#4', 6, 0.4]]),
    slow('ket', 0, [[0, 'F2', 4, 0.4], [0.5, 'C3', 3, 0.3], [1, 'A3', 3, 0.35], [2, 'C4', 2, 0.4], [3, 'E4', 1, 0.42], [4, 'C2', 4, 0.4], [4.5, 'G2', 3, 0.3], [5, 'E3', 3, 0.32], [6, 'G4', 2, 0.42], [8, 'A2', 4, 0.4], [8.5, 'E3', 3, 0.3], [9, 'C4', 3, 0.36], [10, 'E4', 4, 0.42]], [[0, 'F3', 4, 0.3], [4, 'C3', 4, 0.3], [8, 'A2', 5, 0.32]]),
  ] };
}
