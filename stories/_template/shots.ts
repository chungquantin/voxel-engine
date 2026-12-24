import { library } from '../../library/modern/build.ts';
import { drift, keys, one, story, type Mood } from '../kit.ts';
import { lines, reader } from './script.ts';
import { score } from './sound.ts';

/** Replace every shot. Lengths follow the voice, so time things with when() and L, never with fixed seconds near the end. */
const { len, when, add, small, film: cut } = story({ dir: import.meta.dirname, lines, reader, models: library, rest: { ket: 1.4 } });
const NIGHT: Mood = { base: 'night', fill: 0.62, haze: 0.35, lamps: 1.3, back: ['#141b3e', '#3e4478'] };
/** A street with houses behind it and road on both sides, so no camera sees past the edge. The pavement is 0.5 blocks high. */
const street = [...[-16, 0, 16].flatMap((x) => [one(`road${x}`, 'street', [x, 0, 0]), one(`far${x}`, 'street', [x, 0, 6], { turn: 180 })]), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => one(`house${i}`, `shophouse-${'abcde'[(i + 5) % 5]}`, [i * 3.45, 0.5, -1.9])), one('lamp', 'street-lamp', [-2.2, 0.5, 1.6]), one('lamp2', 'street-lamp', [4.6, 0.5, 1.6])];

add('mo', 'Straight in on a face.', NIGHT, [...street, one('nam', 'nam', [0, 0.5, 1], { clip: 'look-up', turn: 10 })], { target: [0, 2.0, 1], radius: drift(1.25, 0.95, len.mo), turn: drift(-20, 4, len.mo), tilt: 5, fov: 30 });
{ const L = len['giai-thich'], T = when('giai-thich', 'Như'); add('giai-thich', 'He turns and walks to the bike as the comparison is made.', NIGHT, [...street, one('bike', 'motorbike', [1.5, 0.5, 1], { turn: 90 }), one('nam', 'nam', keys<[number, number, number]>([0, [-1.2, 0.5, 1], 'hold'], [T, [-1.2, 0.5, 1], 'linear'], [L, [0, 0.5, 1]]), { turn: keys<number>([0, 10, 'hold'], [T - 0.2, 10], [T, 90]), clip: keys<string>([0, 'idle', 'hold'], [T, 'walk', 'hold']) })], { target: drift<[number, number, number]>([-0.2, 1.8, 1], [0.5, 1.7, 1], L), radius: drift(2.3, 2.0, L), turn: drift(26, 10, L), tilt: 12, fov: 32 }); small('giai-thich', 'Hình minh họa'); }
add('ket', 'Low, looking up; he smiles at the question.', NIGHT, [...street, one('nam', 'nam', [0, 0.5, 1], { clip: keys<string>([0, 'idle', 'hold'], [when('ket', 'Còn'), 'smile', 'hold']), turn: 6 })], { target: [0, 2.0, 1], radius: drift(1.9, 1.05, len.ket), turn: drift(24, 6, len.ket), tilt: -3, fov: 32 }, { fadeOut: 0.8 });

export const film = cut('_template', 'What this film is about. Written by shots.ts.', score(len, { walk: when('giai-thich', 'Như') }));
