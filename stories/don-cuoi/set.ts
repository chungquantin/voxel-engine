import type { Actor, SceneDoc } from '../../src/index.ts';
import { library } from '../../library/modern/build.ts';

/** The building of "Đơn cuối": five floors, one lamp off. Shots add people in motion and a camera. */
export const GROUND = 0.5, LEVEL = 3.5, BACK = -1.6, STAIR_X = -2.5, ROOM_X = 1.75;
/** A place in a room, in voxels from the middle of its floor. Floor 1 is the ground floor. */
export const inRoom = (floor: number, x: number, y: number, z: number): [number, number, number] => [ROOM_X + x / 16, GROUND + (floor - 1) * LEVEL + (4 + y) / 16, BACK + z / 16];
export const onLanding = (floor: number, x: number, y: number, z: number): [number, number, number] => [STAIR_X + x / 16, GROUND + (floor - 1) * LEVEL + (4 + y) / 16, BACK + z / 16];

const WALLS = ['#e8c98f', '#e6b4c4', '#a9c4a4', '#a9bfd6', '#d9a98a'];
/** `lit5`: when the lamp on the fifth floor comes on. */
export function building(lit5 = Infinity): Actor[] {
  const a: Actor[] = [{ id: 'street', model: 'street' }], put = (id: string, floor: number, model: string, x: number, y: number, z: number, more: Partial<Actor> = {}) => a.push({ id: `${id}-${floor}`, model, at: inRoom(floor, x, y, z), ...more });
  for (let f = 1; f <= 5; f++) {
    a.push({ id: `room-${f}`, model: 'room', at: [ROOM_X, GROUND + (f - 1) * LEVEL, BACK], team: WALLS[f - 1] }, { id: `stairs-${f}`, model: f === 1 ? 'stairs-ground' : 'stairs', at: [STAIR_X, GROUND + (f - 1) * LEVEL, BACK], team: '#d8dccb' }, { id: `plate-${f}`, model: `plate-${f}01`, at: onLanding(f, 20, f === 1 ? 36 : 30, -16) });
    if (f < 5) put('lamp', f, 'tube-light', 0, 49, 2); else { put('dark', f, 'tube-light-off', 0, 49, 2, { during: [0, lit5] }); if (lit5 < 1e6) put('lamp', f, 'tube-light', 0, 49, 2, { during: [lit5, 1e6] }); }
  }
  a.push({ id: 'lift', model: 'elevator', at: onLanding(1, 8, 0, -16) }, { id: 'roof', model: 'roof', at: [0, GROUND + 5 * LEVEL, BACK] }, { id: 'tank', model: 'water-tank', at: [2.8, GROUND + 5 * LEVEL + 0.25, BACK - 0.2] }, { id: 'washing', model: 'clothesline', at: [-0.4, GROUND + 5 * LEVEL + 0.25, BACK + 0.2] });
  // 1: a family, one table, three phones
  put('kitchen', 1, 'kitchenette', -20, 0, -9); put('fridge', 1, 'fridge', 15, 0, -10); put('tv', 1, 'tv', 31, 0, -8, { turn: -55 }); put('stool', 1, 'chair', 2.5, 0, -9, { team: '#e9776a' }); put('tray', 1, 'meal-tray', 2, 0, 5); put('fan', 1, 'fan', 34, 0, 11, { turn: -60, team: '#58a6d8' });
  // 2: a room that is bright only where the camera looks
  put('bed', 2, 'bed', -13, 0, -8, { team: '#c98ad0' }); put('ring', 2, 'ring-light', 22, 0, 10, { turn: -115 }); put('chair', 2, 'chair', 4, 0, 6, { turn: 42, team: '#f2a7c3' }); put('wardrobe', 2, 'wardrobe', 25, 0, -10); put('plant', 2, 'plant', -32, 0, 10);
  // 3: two bowls
  put('altar', 3, 'altar', -18, 26, -16); put('table', 3, 'dining-table', 2, 0, 5); put('hisbowl', 3, 'bowl', -5, 12, 6); put('herbowl', 3, 'bowl', 9, 12, 6); put('seat', 3, 'chair', -16, 0, 5, { turn: 48, team: '#5f8f7a' }); put('empty', 3, 'chair', 20, 0, 5, { turn: -90, team: '#5f8f7a' }); put('books', 3, 'bookshelf', -20, 0, -11); put('plant', 3, 'plant', 33, 0, -8); put('fan', 3, 'fan', 33, 0, 9, { turn: -60, team: '#8a9a6a' });
  // 4: still working
  put('desk', 4, 'desk', 6, 0, 6); put('laptop', 4, 'laptop', 10, 13, 5, { turn: 62 }); put('chair', 4, 'chair', -14, 0, 6, { turn: 90, team: '#4a5468' }); put('bed', 4, 'floor-mat', -16, 0, -8, { team: '#6d7fa0' }); put('books', 4, 'bookshelf', 26, 0, -11);
  // 5: nobody home
  put('mat', 5, 'floor-mat', 14, 0, -7, { team: '#e08a5a' }); put('wardrobe', 5, 'wardrobe', -14, 0, -10); put('table', 5, 'dining-table', 0, 0, 7); put('seat', 5, 'chair', -17, 0, 7, { turn: 90, team: '#d9574a' }); put('fan', 5, 'fan', 32, 0, 5, { turn: -50, team: '#e3b04b' });
  a.push({ id: 'lamp-post', model: 'street-lamp', at: [-5.4, GROUND, 0.7] }, { id: 'tree', model: 'street-tree', at: [5.1, GROUND, 0.3] }, { id: 'ac-2', model: 'ac-unit', at: [4.27, 5.2, -2.1], turn: 90 }, { id: 'ac-4', model: 'ac-unit', at: [4.27, 12.4, -2.1], turn: 90 },
    { id: 'city-a', model: 'tower-a', at: [-6.4, 0, -9] }, { id: 'city-b', model: 'tower-b', at: [6.6, 0, -8] }, { id: 'city-c', model: 'tower-c', at: [1, 0, -12], scale: 1.6 });
  return a;
}
export const neighbors = (): Actor[] => [
  { id: 'dad', model: 'dad', at: inRoom(1, -14, 0, 5), turn: 70, clip: 'floor-phone' }, { id: 'mom', model: 'mom', at: inRoom(1, 18, 0, 5), turn: -60, clip: 'floor-phone' }, { id: 'kid', model: 'kid', at: inRoom(1, 2.5, 1.5, -9), turn: 5, clip: 'sit-phone' },
  { id: 'streamer', model: 'streamer', at: inRoom(2, 4, 0, 6), turn: 42, clip: 'show' }, { id: 'grandpa', model: 'grandpa', at: inRoom(3, -16, 0, 5), turn: 48, clip: 'sit' }, { id: 'office', model: 'office', at: inRoom(4, -13, 0, 6), turn: 90, clip: 'desk-sleep' },
];
export const NIGHT = { base: 'night', fill: 0.62, lamps: 1.35, back: ['#141a3a', '#4a4478'] as [string, string] };
/** Each room and each floor of the stairwell keeps its own light. The front stays open, so light spills a little onto the edge. */
export const ROOMS = [1, 2, 3, 4, 5].flatMap((f): NonNullable<SceneDoc['rooms']> => { const y = GROUND + (f - 1) * LEVEL + 0.2; return [[ROOM_X - 2.45, y, BACK - 1.1, ROOM_X + 2.45, y + LEVEL - 0.15, BACK + 1.13]]; });
/** Fills in just the models a scene uses, by file name, so the finished scene is small and readable. */
export function scene(name: string, note: string, actors: Actor[], more: Partial<SceneDoc>): SceneDoc {
  const names = [...new Set(actors.map((x) => x.model))].sort(); for (const n of names) if (!library.some((m) => m.name === n)) throw new Error(`No model ${n} in library/modern`);
  return { voxel: 1, kind: 'scene', name, note, models: Object.fromEntries(names.map((n) => [n, `../../library/modern/models/${n}.json`])), mood: NIGHT, size: [1080, 1920], fps: 30, rooms: ROOMS, actors, ...more };
}
