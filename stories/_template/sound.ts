import type { Cue, SoundDoc } from '../../src/node.ts';

/** `length` gives each shot's seconds, `at` the moments picture and sound share. The voice is added by itself; everything here is turned down under it. */
export function score(length: Record<string, number>, at: Record<string, number>): Pick<SoundDoc, 'cues' | 'music'> {
  const bed = (shot: string, sound: string, from: number, to: number, volume: number, fade = 0.4): Cue => ({ shot, sound, from, to, volume, fade });
  const all = Object.values(length).reduce((a, b) => a + b, 0);
  return {
    cues: [bed('mo', 'city', 0, all, 0.4), { shot: 'mo', sound: 'whoosh', from: 0, volume: 0.4 }, { shot: 'giai-thich', sound: 'step', from: at.walk, volume: 0.5 }],
    music: [{ shot: 'ket', from: 0.1, bpm: 66, volume: 0.7, tracks: [{ voice: 'piano', notes: [[0, 'A2', 4, 0.4], [0, 'E3', 4, 0.35], [1, 'C4', 3, 0.4], [2, 'E4', 3, 0.4]] }] }],
  };
}
