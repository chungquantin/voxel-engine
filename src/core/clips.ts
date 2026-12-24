import type { Clip, Key, ModelDoc, Rig } from './doc.ts';
import type { Vec3 } from './math.ts';
import { sample } from './track.ts';

type Tracks = Clip['tracks'];
/** Swings between two poses and back, ready to loop. */
const sway = (len: number, a: Vec3, b: Vec3): Key<Vec3>[] => [[0, a], [len / 2, b], [len, a]];
const O: Vec3 = [0, 0, 0];

/**
 * Ready-made motion. Name the parts body, head, armL, armR, legL, legR (biped), or body, head, tail, legFL, legFR, legBL, legBR
 * (quad), and these work with no keys written. Attacks wind up slowly and land fast, which is what makes a hit read.
 */
export const RIGS: Record<Rig, Record<string, Clip>> = {
  none: {},
  biped: {
    idle: { length: 2.4, loop: true, tracks: { body: { move: sway(2.4, O, [0, 0.25, 0]) }, head: { rot: [[0, [0, -6, 0]], [1.2, [2, 6, 0]], [2.4, [0, -6, 0]]] }, armL: { rot: sway(2.4, [0, 0, 3], [-3, 0, 5]) }, armR: { rot: sway(2.4, [0, 0, -3], [-3, 0, -5]) } } },
    walk: { length: 0.72, loop: true, tracks: { root: { move: [[0, O], [0.18, [0, 0.8, 0]], [0.36, O], [0.54, [0, 0.8, 0]], [0.72, O]] }, body: { rot: sway(0.72, [4, 4, 0], [4, -4, 0]) }, legL: { rot: sway(0.72, [38, 0, 0], [-38, 0, 0]) }, legR: { rot: sway(0.72, [-38, 0, 0], [38, 0, 0]) }, armL: { rot: sway(0.72, [-28, 0, 3], [28, 0, 3]) }, armR: { rot: sway(0.72, [28, 0, -3], [-28, 0, -3]) } } },
    attack: { length: 0.9, tracks: { body: { rot: [[0, O], [0.38, [-4, -20, 0], 'in'], [0.5, [10, 24, 0]], [0.9, O]] }, armR: { rot: [[0, [-20, 0, -4]], [0.38, [-165, -14, -8], 'in'], [0.5, [-28, 20, 4]], [0.64, [-24, 18, 4]], [0.9, [-20, 0, -4]]] }, armL: { rot: [[0, O], [0.38, [-40, 0, 6]], [0.5, [18, 0, 10]], [0.9, O]] }, legL: { rot: [[0, O], [0.5, [-22, 0, 0]], [0.9, O]] }, legR: { rot: [[0, O], [0.5, [18, 0, 0]], [0.9, O]] } } },
    cast: { length: 1.4, tracks: { armL: { rot: [[0, O], [0.6, [-150, 0, 14]], [1, [-150, 0, 14]], [1.4, O]] }, armR: { rot: [[0, O], [0.6, [-150, 0, -14]], [1, [-150, 0, -14]], [1.4, O]] }, head: { rot: [[0, O], [0.6, [-16, 0, 0]], [1, [-16, 0, 0]], [1.4, O]] } } },
    cheer: { length: 0.8, loop: true, tracks: { root: { move: [[0, O, 'out'], [0.25, [0, 4, 0], 'in'], [0.5, O], [0.8, O]] }, armL: { rot: sway(0.8, [-150, 0, 10], [-168, 0, 26]) }, armR: { rot: sway(0.8, [-150, 0, -10], [-168, 0, -26]) } } },
    hurt: { length: 0.35, tracks: { body: { rot: [[0, O, 'out'], [0.08, [-18, 0, 4]], [0.35, O]] }, head: { rot: [[0, O, 'out'], [0.08, [-14, 0, 0]], [0.35, O]] } } },
    fall: { length: 0.8, tracks: { root: { rot: [[0, O, 'in'], [0.6, [-88, 0, 0], 'out'], [0.68, [-84, 0, 0], 'in'], [0.8, [-88, 0, 0]]], move: [[0, O, 'in'], [0.6, [0, 3, 0]], [0.8, [0, 3, 0]]] }, armL: { rot: [[0, O], [0.6, [-30, 0, 50]]] }, armR: { rot: [[0, O], [0.6, [-30, 0, -50]]] } } },
  },
  quad: {
    idle: { length: 2.8, loop: true, tracks: { head: { rot: [[0, O], [1.4, [6, 10, 0]], [2.8, O]] }, tail: { rot: sway(2.8, [0, -14, 0], [0, 14, 0]) }, body: { move: sway(2.8, O, [0, 0.2, 0]) } } },
    walk: { length: 0.6, loop: true, tracks: { root: { move: [[0, O], [0.15, [0, 0.6, 0]], [0.3, O], [0.45, [0, 0.6, 0]], [0.6, O]] }, legFL: { rot: sway(0.6, [34, 0, 0], [-34, 0, 0]) }, legBR: { rot: sway(0.6, [34, 0, 0], [-34, 0, 0]) }, legFR: { rot: sway(0.6, [-34, 0, 0], [34, 0, 0]) }, legBL: { rot: sway(0.6, [-34, 0, 0], [34, 0, 0]) }, head: { rot: sway(0.6, [-2, 0, 0], [4, 0, 0]) }, tail: { rot: sway(0.6, [6, -10, 0], [6, 10, 0]) } } },
    eat: { length: 1.6, loop: true, tracks: { head: { rot: [[0, [42, 0, 0]], [0.4, [50, 0, 0]], [0.8, [42, 0, 0]], [1.2, [50, 0, 0]], [1.6, [42, 0, 0]]] } } },
sit: { length: 1, loop: true, tracks: { root: { rot: [[0, [-30, 0, 0]]], move: [[0, [0, -1.2, 0]]] }, legFL: { rot: [[0, [30, 0, 0]]] }, legFR: { rot: [[0, [30, 0, 0]]] }, legBL: { rot: [[0, [-58, 0, 0]]] }, legBR: { rot: [[0, [-58, 0, 0]]] }, head: { rot: [[0, [28, 0, 0]]] }, tail: { rot: [[0, [30, 0, 0]]] } } },
  },
  float: {
    idle: { length: 3, loop: true, tracks: { root: { move: sway(3, O, [0, 2.5, 0]) }, body: { rot: sway(3, [0, -5, 0], [0, 5, 0]) }, tail: { rot: sway(3, [-8, 0, 0], [8, 0, 0]) } } },
    walk: { length: 0.3, loop: true, tracks: { wingL: { rot: sway(0.3, [0, 0, -34], [0, 0, 30]) }, wingR: { rot: sway(0.3, [0, 0, 34], [0, 0, -30]) }, root: { move: sway(0.3, O, [0, 0.8, 0]) } } },
  },
};
/** A model's own clips win over the rig's. Tracks for parts it does not have are dropped. */
export function clipsOf(doc: ModelDoc): Record<string, Clip> {
  const names = new Set(['root', ...doc.parts.map((p) => p.name)]), out: Record<string, Clip> = {};
  for (const [k, c] of Object.entries(RIGS[doc.rig ?? 'none'] ?? {})) { const tracks: Tracks = {}; for (const [p, t] of Object.entries(c.tracks)) if (names.has(p)) tracks[p] = t; if (Object.keys(tracks).length) out[k] = { ...c, tracks }; }
  const rig = { ...out };
  for (const [k, c] of Object.entries(doc.clips ?? {})) { const from = c.like ? rig[c.like] : undefined; out[k] = from ? { ...from, ...c, tracks: { ...from.tracks, ...c.tracks } } : (c as Clip); }
  return out;
}
export interface Pose { rot: Vec3; move: Vec3; scale: Vec3 }
export function poseOf(clip: Clip | undefined, part: string, t: number): Pose {
  const k = clip?.tracks[part], u = !clip ? 0 : clip.loop ? ((t % clip.length) + clip.length) % clip.length : Math.min(t, clip.length);
  return { rot: k?.rot ? sample(k.rot, u) : [0, 0, 0], move: k?.move ? sample(k.move, u) : [0, 0, 0], scale: k?.scale ? sample(k.scale, u) : [1, 1, 1] };
}
