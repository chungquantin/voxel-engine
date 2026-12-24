import type { Cue, SoundDoc, Tune } from '../../src/node.ts';

/** The sound of "Đơn cuối". Rain covers the city; it stops dead at the word MẸ, and the country has only frogs. The tune is written for this film. */
type Note = Tune['tracks'][number]['notes'][number];
const hit = (shot: string, sound: string, at: number[], volume = 1, pan = 0): Cue[] => at.map((from) => ({ shot, sound, from, volume, pan }));
/** A chord spread out, one note each half beat. */
const roll = (beat: number, notes: string, loud = 0.34, half = 0.5): Note[] => notes.split(' ').map((n, i): Note => [beat + i * half, n, 2.4, loud - (i % 2) * 0.05]), hold = (beat: number, long: number, notes: string, loud: number): Note[] => notes.split(' ').map((n): Note => [beat, n, long, loud]);
const line = (from: number, notes: [number, string, number, number?][]): Note[] => notes.map(([b, n, l, v]): Note => [from + b, n, l, v ?? 0.6]);

const cues: Cue[] = [
  { shot: 'tin-nhan', to: 24.6, sound: 'rain', volume: 0.6, fade: 1 }, { shot: 'tin-nhan', to: 47.2, sound: 'city', volume: 0.5, fade: 1.2 }, ...hit('tin-nhan', 'thunder', [0.1], 0.5, -0.3), ...hit('tin-nhan', 'message', [0.9], 0.75), ...hit('tin-nhan', 'tap', [1.7, 1.86, 2.08, 2.24, 2.42], 0.35), ...hit('tin-nhan', 'send', [2.7], 0.6),
  { shot: 'quan-com', to: 7.4, sound: 'sizzle', volume: 0.5, pan: -0.3 }, ...hit('quan-com', 'clink', [0.9, 2.2, 3.5], 0.3, 0.3), ...hit('hai-cha-con', 'clink', [0.5, 1.15, 2.1, 2.7], 0.5, 0.1),
  { shot: 'chay-xe', to: 5.0, sound: 'bike', volume: 0.27, fade: 0.5 }, ...hit('chay-xe', 'splash', [0.7, 3.3], 0.5), ...hit('chay-xe', 'message', [1.3], 0.6),
  ...hit('duoi-toa-nha', 'thunder', [0.2], 0.55, 0.3),
  { shot: 'thang-may', to: 18.6, sound: 'rain-far', volume: 0.5, fade: 0.5 }, ...hit('thang-may', 'breath', [0.7], 0.3, -0.3), { shot: 'gia-dinh', to: 3, sound: 'hum', volume: 0.5 }, ...hit('gia-dinh', 'tap', [0.4, 0.62, 1.1, 1.5, 1.66, 2.2, 2.5], 0.22),
  ...hit('leo-thang', 'step', [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], 0.7, -0.2), ...hit('leo-thang', 'breath', [3.95], 0.3), { shot: 'hai-cai-bat', to: 4.4, sound: 'hum', volume: 0.35 }, ...hit('hai-cai-bat', 'clink', [1.4], 0.45, 0.2),
  ...hit('phong-toi', 'tap', [0.5], 0.4), ...hit('phong-toi', 'breath', [2.05], 0.45),
  ...hit('nguoi-dat', 'message', [1.6], 0.7),
  { shot: 'nha-que', to: 16, sound: 'crickets', volume: 0.8, fade: 1 }, { shot: 'nha-que', to: 4.4, sound: 'frogs', volume: 0.8, fade: 0.6 }, { shot: 'me-hoc', to: 9, sound: 'frogs', volume: 0.3, fade: 0.6 }, ...hit('me-hoc', 'tap', [0.8, 1.9, 3.4, 4.5], 0.5),
  { shot: 'bat-den', to: 9, sound: 'rain-far', volume: 0.3, fade: 0.8 }, ...hit('bat-den', 'switch', [1.06], 0.7, -0.2), { shot: 'bat-den', from: 1.2, to: 9, sound: 'hum', volume: 0.35 },
  ...hit('an-com', 'clink', [0.6, 2.0], 0.4, 0.2), ...hit('an-com', 'send', [1.2], 0.6), ...hit('an-com', 'breath', [3.7], 0.35),
  { shot: 'me-cuoi', to: 4, sound: 'crickets', volume: 0.55, fade: 0.4 }, ...hit('me-cuoi', 'message', [0.15], 0.6), { shot: 'ket', to: 6, sound: 'rain-far', volume: 0.35, fade: 0.8 }, { shot: 'ket', to: 6, sound: 'city', volume: 0.45, fade: 0.8 },
];

/** Alone: few notes, wide gaps. */
const alone: Tune = { shot: 'tin-nhan', from: 3.6, bpm: 75, volume: 0.85, tracks: [
  { voice: 'piano', notes: [...roll(0, 'B2 F#3 D4 F#4'), ...line(0, [[2, 'F#5', 2, 0.5]]), ...roll(4, 'G2 D3 B3 D4'), ...line(4, [[2, 'E5', 0.9, 0.45], [3, 'D5', 2, 0.5]]), ...roll(8, 'D3 A3 D4 F#4'), ...line(8, [[2, 'A4', 2, 0.45]]), ...roll(12, 'A2 E3 A3 C#4'), ...line(12, [[2, 'B4', 0.9, 0.42], [3, 'C#5', 1, 0.45]]),
    ...roll(16, 'B2 F#3 B3 D4', 0.38), ...line(16, [[1.5, 'D5', 0.5, 0.5], [2, 'F#5', 2, 0.55]]), ...roll(20, 'G2 D3 G3 B3', 0.38), ...line(20, [[1.5, 'F#5', 0.5, 0.5], [2, 'E5', 1, 0.52], [3, 'D5', 2, 0.5]]), [24, 'E2', 4, 0.36], [24, 'B3', 3, 0.3]] },
  { voice: 'strings', volume: 0.5, notes: [...hold(16, 4, 'B2 F#3', 0.5), ...hold(20, 5, 'G2 D3', 0.5)] }] };
/** Up the stairs: one note asks again and again. Cut off when he sees whose door it is. */
const stairs: Tune = { shot: 'thang-may', bpm: 75, volume: 0.85, stop: 16.3, fade: 0.25, tracks: [
  { voice: 'strings', volume: 0.8, notes: [...hold(0, 5, 'E3 B3', 0.45), ...hold(5, 5, 'F#3 C#4', 0.5), ...hold(10, 6, 'G2 D3 B3', 0.55), ...hold(16, 6, 'A2 E3 C#4', 0.7)] },
  { voice: 'piano', notes: [...Array.from({ length: 10 }, (_, i): Note => [i * 1, i % 4 === 3 ? 'E4' : 'B3', 1, 0.28 + i * 0.012]), ...line(10, [[2, 'D5', 1.5, 0.45], [3.5, 'B4', 0.5, 0.4], [4, 'G4', 2, 0.42]]), ...Array.from({ length: 5 }, (_, i): Note => [16 + i, 'C#4', 1, 0.36 + i * 0.03])] }] };
/** The order: nearly nothing. */
const mother: Tune = { shot: 'nguoi-dat', from: 0.35, bpm: 75, volume: 0.85, tracks: [{ voice: 'piano', notes: [[0, 'D3', 4, 0.42], [0, 'A4', 4, 0.42], [2.2, 'G2', 3, 0.35], [2.2, 'B4', 2, 0.45], [3.2, 'D5', 2, 0.5]] }] };
/** Home: the tune in full. It opens out when he eats and rests on the last picture. */
const home: Tune = { shot: 'nha-que', bpm: 75, volume: 0.56, tracks: [
  { voice: 'piano', notes: [
    ...['G2 D3 B3 D4 G4 D4 B3 D3', 'A2 E3 A3 C#4 E4 C#4 A3 E3', 'F#2 C#3 A3 C#4 F#4 C#4 A3 C#3', 'B2 F#3 B3 D4 F#4 D4 B3 F#3', 'G2 D3 B3 D4 A2 E3 A3 C#4', 'D3 A3 D4 F#4 A4 F#4 D4 A3', 'C#3 A3 C#4 E4 A4 E4 C#4 A3', 'B2 F#3 D4 F#4 G2 D3 B3 D4', 'G2 D3 G3 B3 A2 E3 A3 C#4'].flatMap((n, i) => roll(i * 4, n, i < 5 ? 0.32 : 0.4)), ...roll(36, 'D2 A2 D3 F#3 A3 D4', 0.36, 0.25),
    ...line(0, [[0, 'B4', 1.5], [1.5, 'D5', 0.5], [2, 'F#5', 2]]), ...line(4, [[0, 'E5', 1.5], [1.5, 'D5', 0.5], [2, 'E5', 2]]), ...line(8, [[0, 'A4', 1], [1, 'C#5', 1], [2, 'E5', 2]]), ...line(12, [[0, 'D5', 3], [3, 'C#5', 0.5], [3.5, 'D5', 0.5]]), ...line(16, [[0, 'B4', 1.5], [1.5, 'D5', 0.5], [2, 'E5', 2]]),
    ...line(20, [[0, 'F#5', 1.5, 0.75], [1.5, 'A5', 0.5, 0.7], [2, 'A5', 2, 0.78]]), ...line(24, [[0, 'E5', 1.5, 0.72], [1.5, 'F#5', 0.5, 0.66], [2, 'E5', 2, 0.72]]), ...line(28, [[0, 'D5', 1.5, 0.7], [1.5, 'E5', 0.5, 0.65], [2, 'F#5', 2, 0.72]]), ...line(32, [[0, 'B5', 2, 0.72], [2, 'A5', 1, 0.62], [3, 'F#5', 1, 0.55]]), [36, 'D5', 4, 0.5], [36.75, 'F#5', 4, 0.4]] },
  { voice: 'strings', notes: [...hold(8, 4, 'F#3 A3', 0.35), ...hold(12, 4, 'F#3 B3', 0.4), ...hold(16, 4, 'G3 B3', 0.45), ...hold(20, 4, 'D3 F#3 A3 D4', 0.62), ...hold(24, 4, 'C#3 E3 A3 E4', 0.62), ...hold(28, 2, 'B2 F#3 D4', 0.6), ...hold(30, 2, 'G2 D3 B3', 0.6), ...hold(32, 4, 'G2 D3 B3 G4', 0.62), ...hold(36, 4, 'D3 A3 F#4', 0.5)] },
  { voice: 'bass', volume: 0.8, notes: [[20, 'D2', 4, 0.6], [24, 'C#2', 4, 0.6], [28, 'B1', 2, 0.6], [30, 'G1', 2, 0.6], [32, 'G1', 2, 0.6], [34, 'A1', 2, 0.6], [36, 'D2', 4, 0.55]] }] };

export const sound: SoundDoc = { cues, music: [alone, stairs, mother, home], loudness: -16 };
