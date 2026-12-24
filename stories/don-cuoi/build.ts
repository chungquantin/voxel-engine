/** Writes the scenes of episode one. Run after a change: node stories/don-cuoi/build.ts */
import { writeFileSync } from 'node:fs';
import type { Actor } from '../../src/index.ts';
import { CLIMB } from '../../library/modern/things.ts';
import { film } from './shots.ts';
import { BACK, GROUND, LEVEL, STAIR_X, building, neighbors, onLanding, scene } from './set.ts';

const nam = (more: Partial<Actor>): Actor => ({ id: 'nam', model: 'nam', ...more }), parked: Actor = { id: 'bike', model: 'motorbike', at: [-5, GROUND, -0.1], turn: 90, team: '#2f7f86' };
/** Up one floor in `long` seconds, starting at `t0`: along the front flight, across, and back along the rear one. */
function climb(floor: number, t0: number, long: number): Pick<Actor, 'at' | 'turn' | 'clip'> {
  const p = CLIMB.map(([x, y, z]): [number, number, number] => [STAIR_X + x, GROUND + (floor - 1) * LEVEL + y, BACK + z]), far = p.map((q, i) => (i ? Math.hypot(...q.map((v, k) => v - p[i - 1][k])) : 0)), sum = far.reduce((a, b) => a + b); let d = 0; const when = far.map((f) => t0 + ((d += f) / sum) * long);
  return { at: { keys: p.map((q, i) => [when[i], q, 'linear']) }, turn: { keys: [[t0, -58], [when[3], -58], [when[4], 58]] }, clip: { keys: [[0, 'climb'], [t0 + long, 'pant']] } };
}
const scenes = {
  'whole-building': scene('whole-building', 'The cover: every window lit but one. Nam looks up from the street.', [...building(), ...neighbors(), parked, nam({ at: [-3.6, GROUND, 0.6], turn: 40, clip: 'phone' })], { length: 3, camera: { target: [-0.3, 9.9, BACK], radius: 6.3, turn: 0, tilt: 3, fov: 16 } }),
  'floor-three': scene('floor-three', 'Nam stops on the third landing and sees the second bowl.', [...building(), ...neighbors(), nam({ at: onLanding(3, 17, 0, 6), turn: 50, clip: 'pant' })], { length: 3, camera: { target: [0.1, GROUND + 2 * 3.5 + 1.7, BACK], radius: 3.9, turn: -10, tilt: 5, fov: 22 } }),
  'climb-test': scene('climb-test', 'Checks the stairs: from floor two to three, then out of breath.', [...building(), ...neighbors(), nam(climb(2, 0, 5))], { length: 6.5, fps: 24, size: [540, 960], camera: { target: { keys: [[0, [-0.8, GROUND + LEVEL + 1.4, BACK]], [5, [-0.8, GROUND + 2 * LEVEL + 1.4, BACK]]] }, radius: 3.9, turn: -10, tilt: 5, fov: 22 } }),
};
for (const [n, s] of Object.entries(scenes)) writeFileSync(`${import.meta.dirname}/${n}.json`, `${JSON.stringify(s, null, 1)}\n`);
writeFileSync(`${import.meta.dirname}/film.json`, `${JSON.stringify(film)}\n`);
