import type { Clip, Key, ModelDoc, Paint, PartDoc, Shape } from '../../src/index.ts';
import type { Vec3 } from '../../src/core/math.ts';

/** Short ways to write shapes, and one body every person shares. Clothes, hair and things in hand are layers on top. */
export type Paints = Record<string, Paint | string>;
export const box = (x: number, y: number, z: number, w: number, h: number, d: number, paint?: string, more: object = {}): Shape => ({ shape: 'box', at: [x, y, z], size: [w, h, d], ...(paint ? { paint } : {}), ...more }) as Shape;
export const cut = (x: number, y: number, z: number, w: number, h: number, d: number) => box(x, y, z, w, h, d, undefined, { mode: 'cut' });
export const tint = (x: number, y: number, z: number, w: number, h: number, d: number, paint: string, more: object = {}) => box(x, y, z, w, h, d, paint, { mode: 'tint', ...more });
export const stamp = (at: Vec3, rows: string[], key: Record<string, string>, more: object = {}): Shape => ({ shape: 'stamp', at, rows, key: Object.fromEntries(Object.entries(key).filter(([k]) => rows.some((r) => r.includes(k)))), ...more }) as Shape;
export const disc = (at: Vec3, r: number, h: number, paint: string, more: object = {}): Shape => ({ shape: 'disc', at, r, h, paint, ...more }) as Shape;

const ch = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
/** One color to steps around it: k below 1 darkens, above 1 lightens. */
export const tone = (h: string, k: number) => `#${[0, 1, 2].map((i) => Math.max(0, Math.min(255, Math.round(k <= 1 ? ch(h, i) * k : ch(h, i) + (255 - ch(h, i)) * (k - 1)))).toString(16).padStart(2, '0')).join('')}`;
export const ramp = (h: string, by = 0.1): string[] => [tone(h, 1 - by), h, h, tone(h, 1 + by)];
export const cloth = (h: string, style: Paint['style'] = 'rough'): Paint => ({ ramp: ramp(h, 0.08), style, grain: 3 });
export const lit = (...r: string[]): Paint => ({ ramp: r, glow: true });

const FONT: Record<string, string[]> = {
  '0': ['###', '#.#', '#.#', '#.#', '###'], '1': ['.#.', '##.', '.#.', '.#.', '###'], '2': ['##.', '..#', '.#.', '#..', '###'], '3': ['##.', '..#', '.#.', '..#', '##.'], '4': ['#.#', '#.#', '###', '..#', '..#'], '5': ['###', '#..', '##.', '..#', '##.'],
  '6': ['###', '#..', '###', '#.#', '###'], '7': ['###', '..#', '.#.', '.#.', '.#.'], '8': ['###', '#.#', '###', '#.#', '###'], '9': ['###', '#.#', '###', '..#', '###'], K: ['#.#', '#.#', '##.', '#.#', '#.#'], R: ['##.', '#.#', '##.', '#.#', '#.#'], S: ['###', '#..', '###', '..#', '###'], U: ['#.#', '#.#', '#.#', '#.#', '###'], '%': ['#.#', '..#', '.#.', '#..', '#.#'], ',': ['.', '.', '.', '#', '#'], '-': ['..', '..', '##', '..', '..'],
  H: ['#.#', '#.#', '###', '#.#', '#.#'], O: ['###', '#.#', '#.#', '#.#', '###'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], G: ['.##', '#..', '#.#', '#.#', '.##'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], E: ['###', '#..', '##.', '#..', '###'], A: ['###', '#.#', '###', '#.#', '#.#'], C: ['###', '#..', '#..', '#..', '###'], F: ['###', '#..', '##.', '#..', '#..'], P: ['###', '#.#', '###', '#..', '#..'], T: ['###', '.#.', '.#.', '.#.', '.#.'], X: ['#.#', '#.#', '.#.', '#.#', '#.#'], I: ['###', '.#.', '.#.', '.#.', '###'], '+': ['...', '.#.', '###', '.#.', '...'], ' ': ['.', '.', '.', '.', '.'],
};
/** Pixel letters. `hook` and `dot` put a Vietnamese tone mark over or under a letter: { 1: 'hook' } marks the second one; 'horn hook' gives both; also grave, tilde, hat and dot. */
export function letters(text: string, marks: Record<number, string> = {}): string[] {
  const glyphs = [...text].map((c, i) => { const has = (k: string) => (marks[i] ?? '').includes(k), g = has('horn') ? FONT[c].map((r, y) => r + (y ? '.' : '#')) : FONT[c], w = g[0].length, no = '.'.repeat(w), mid = (s: string, n = 1) => s.padStart((w + n) >> 1, '.').padEnd(w, '.'); return [...(has('hook') ? [mid('##', 2), mid('.#', 2), no] : has('grave') ? [mid('#.', 2), mid('.#', 2), no] : has('tilde') ? [mid('.#.#', 4), mid('#.#.', 4), no] : has('hat') ? [no, mid('#'), mid('#.#', 3)] : [no, no, no]), ...g, no, has('dot') ? mid('#') : no]; });
  const rows = glyphs[0].map((_, y) => glyphs.map((g) => g[y]).join('.')); while (rows.length && !rows[0].includes('#')) rows.shift(); while (!rows.at(-1)!.includes('#')) rows.pop(); return rows;
}
/** Keeps only the paints some shape uses, so shared sets of paints cost nothing. */
export const used = (paints: Paints, parts: PartDoc[]): Paints => { const seen = new Set(parts.flatMap((p) => (p.shapes ?? []).flatMap((s) => [s.paint, ...(s.shape === 'stamp' ? s.rows.flatMap((r) => [...r].map((c) => s.key[c])) : [])]))); return Object.fromEntries(Object.entries(paints).filter(([k]) => seen.has(k))); };
export const model = (name: string, note: string, paints: Paints, parts: PartDoc[], more: Partial<ModelDoc> = {}): ModelDoc => ({ voxel: 1, kind: 'model', name, note, paints: used(paints, parts), parts, ...more });
export const thing = (name: string, note: string, paints: Paints, shapes: Shape[], more: Partial<ModelDoc> = {}) => model(name, note, paints, [{ name: 'body', shapes }], more);

type Rot = Key<Vec3>[]; const O: Vec3 = [0, 0, 0], still = (v: Vec3): Rot => [[0, v]], sway = (n: number, a: Vec3, b: Vec3): Rot => [[0, a], [n / 2, b], [n, a]];
const seat = (y: number) => ({ root: { move: still([0, y, 0]) }, legL: { rot: still([-86, 6, 0]) }, legR: { rot: still([-86, -6, 0]) } });
/** Everyday motion. Seats are 6 voxels high; `floor-*` sits on the ground. Everyone knows all of it. */
export const EVERYDAY: Record<string, Clip> = (() => {
  const phone = { head: { rot: sway(3, [22, 0, 0], [26, 4, 0]) }, armR: { rot: sway(3, [-60, 0, 14], [-63, 0, 14]) }, armL: { rot: still([-18, 0, 4]) } };
  const eat = { head: { rot: [[0, [14, 0, 0]], [0.5, [24, 0, 0]], [0.9, [8, 0, 0]], [1.8, [14, 0, 0]]] as Rot }, armL: { rot: still([-66, 0, -16]) }, armR: { rot: [[0, [-52, 0, 16]], [0.5, [-48, 0, 16]], [0.9, [-92, 0, 20]], [1.2, [-92, 0, 20]], [1.8, [-52, 0, 16]]] as Rot } };
  return {
    phone: { length: 3, loop: true, tracks: phone }, sit: { length: 3, loop: true, tracks: { ...seat(2), head: { rot: sway(3, O, [4, 5, 0]) }, armL: { rot: still([-34, 0, 2]) }, armR: { rot: still([-34, 0, -2]) } } }, 'sit-phone': { length: 3, loop: true, tracks: { ...seat(2), ...phone } }, 'floor-sit': { length: 3, loop: true, tracks: { ...seat(-4), head: { rot: sway(3, O, [6, 4, 0]) }, armL: { rot: still([-34, 0, 2]) }, armR: { rot: still([-34, 0, -2]) } } }, 'floor-phone': { length: 3, loop: true, tracks: { ...seat(-4), ...phone } },
    eat: { length: 1.8, loop: true, tracks: { ...seat(2), ...eat } }, 'floor-eat': { length: 1.8, loop: true, tracks: { ...seat(-4), ...eat } },
    ride: { length: 0.5, loop: true, tracks: { root: { move: sway(0.5, O, [0, 0.3, 0]) }, body: { rot: still([6, 0, 0]) }, legL: { rot: still([-62, 14, 0]) }, legR: { rot: still([-62, -14, 0]) }, armL: { rot: still([-62, 0, 2]) }, armR: { rot: still([-62, 0, -2]) } } },
    climb: { length: 1, loop: true, tracks: { root: { move: sway(1, O, [0, 0.8, 0]) }, body: { rot: sway(1, [12, 3, 0], [16, -3, 0]) }, head: { rot: sway(1, [8, 0, 0], [14, 0, 0]) }, legL: { rot: sway(1, [22, 0, 0], [-58, 0, 0]) }, legR: { rot: sway(1, [-58, 0, 0], [22, 0, 0]) }, armL: { rot: sway(1, [-24, 0, 3], [18, 0, 3]) }, armR: { rot: sway(1, [18, 0, -3], [-24, 0, -3]) } } },
    pant: { length: 1.1, loop: true, tracks: { body: { rot: sway(1.1, [15, 0, 0], [20, 0, 0]) }, head: { rot: sway(1.1, [6, 0, 0], [-4, 0, 0]) }, armL: { rot: still([-32, 0, 2]) }, armR: { rot: still([-32, 0, -2]) } } },
    show: { length: 1.6, loop: true, tracks: { ...seat(2), body: { rot: sway(1.6, [0, 0, -3], [0, 0, 3]) }, head: { rot: sway(1.6, [-4, 0, 7], [-4, 0, -7]) }, armR: { rot: sway(1.6, [-150, 0, -10], [-150, 0, -34]) }, armL: { rot: still([-40, 0, 4]) } } }, slump: { length: 4, loop: true, tracks: { ...seat(2), body: { rot: sway(4, [16, 0, 0], [19, 0, 0]) }, head: { rot: sway(4, [32, 0, 0], [36, 0, 0]) }, armL: { rot: still([-30, 0, 2]) }, armR: { rot: still([-30, 0, -2]) } } },
    type: { length: 0.4, loop: true, tracks: { ...seat(2), head: { rot: still([12, 0, 0]) }, armL: { rot: sway(0.4, [-62, 0, 0], [-68, 0, 0]) }, armR: { rot: sway(0.4, [-68, 0, 0], [-62, 0, 0]) } } }, 'desk-sleep': { length: 3.6, loop: true, tracks: { ...seat(2), body: { rot: sway(3.6, [34, 0, 0], [36, 0, 0]) }, head: { rot: still([26, 14, 10]) }, armL: { rot: still([-112, 0, -14]) }, armR: { rot: still([-112, 0, 14]) } } },
    learn: { length: 2.6, loop: true, tracks: { ...seat(2), body: { rot: still([7, 0, 0]) }, head: { rot: sway(2.6, [22, 6, 0], [27, 2, 3]) }, armR: { rot: still([-62, 0, 20]) }, armL: { rot: [[0, [-50, 0, -30]], [0.5, [-62, 0, -40]], [0.8, [-50, 0, -30]], [1.6, [-50, 0, -30]], [1.9, [-64, 0, -36]], [2.2, [-50, 0, -30]], [2.6, [-50, 0, -30]]] } } }, 'sit-look': { length: 4, loop: true, tracks: { ...seat(2), head: { rot: sway(4, [6, 0, 0], [10, 0, 0]) }, armL: { rot: still([-34, 0, 2]) }, armR: { rot: still([-34, 0, -2]) } } },
    'sit-cry': { length: 3.2, loop: true, tracks: { ...seat(2), body: { rot: sway(3.2, [9, 0, 0], [13, 0, 0]) }, head: { rot: [[0, [20, 0, 0]], [0.5, [25, 0, 0]], [0.9, [21, 0, 0]], [1.3, [26, 0, 0]], [1.8, [21, 0, 0]], [3.2, [20, 0, 0]]] }, armL: { rot: still([-58, 0, -14]) }, armR: { rot: still([-58, 0, 14]) } } }, 'eat-cry': { length: 2.6, loop: true, tracks: { ...seat(2), head: { rot: [[0, [18, 0, 0]], [0.7, [26, 0, 0]], [1.2, [12, 0, 0]], [2.6, [18, 0, 0]]] }, armL: { rot: still([-66, 0, -16]) }, armR: { rot: [[0, [-52, 0, 16]], [0.7, [-48, 0, 16]], [1.2, [-90, 0, 20]], [1.7, [-90, 0, 20]], [2.6, [-52, 0, 16]]] } } }, 'sit-smile': { length: 3, loop: true, tracks: { ...seat(2), head: { rot: sway(3, [4, 0, 2], [8, 0, -2]) }, armL: { rot: still([-34, 0, 2]) }, armR: { rot: still([-34, 0, -2]) } } }, 'look-up': { length: 3, loop: true, tracks: { head: { rot: sway(3, [-24, 0, 0], [-27, 0, 0]) }, body: { rot: still([-5, 0, 0]) } } }, hungry: { length: 2.4, loop: true, tracks: { body: { rot: sway(2.4, [8, 0, 0], [12, 0, 0]) }, head: { rot: sway(2.4, [12, 0, 0], [16, 0, 0]) }, armL: { rot: still([-38, 0, -34]) }, armR: { rot: still([-30, 0, 30]) } } },
    startle: { length: 0.7, tracks: { root: { move: [[0, O, 'out'], [0.14, [0, 1.6, 0], 'in'], [0.3, O]] }, body: { rot: [[0, O, 'out'], [0.14, [-10, 0, 0]], [0.7, [-3, 0, 0]]] }, head: { rot: [[0, O, 'out'], [0.14, [-12, 0, 0]], [0.7, O]] }, armL: { rot: [[0, O], [0.14, [-30, 0, 24]], [0.7, [-6, 0, 8]]] }, armR: { rot: [[0, O], [0.14, [-30, 0, -24]], [0.7, [-6, 0, -8]]] } } }, 'switch-on': { length: 0.8, tracks: { armR: { rot: [[0, O], [0.3, [-112, 0, -6]], [0.5, [-104, 0, -6]], [0.8, O]] } } },
  };
})();

export interface Person {
  name: string; note: string; skin?: string; hair?: string; cut?: 'short' | 'long' | 'bun' | 'fringe' | 'thin' | 'bob'; top: Paint; trousers: string; shoes?: string; /** Bare forearms. */ short?: boolean; /** Bare shins. */ shorts?: boolean; height?: number;
  brows?: string; glasses?: boolean; /** Something on the head hides hair and brows. */ covered?: boolean; blush?: boolean; tired?: boolean; mustache?: boolean;
  paints?: Paints; body?: Shape[]; head?: Shape[]; arm?: Shape[]; parts?: PartDoc[];
  /** Parts that appear only in some clips: a phone, a bowl. */
  only?: Record<string, string[]>;
}
/** 24 voxels tall: legs 6, body 8, a head 10 wide so the face reads on a phone. */
export function person(p: Person): ModelDoc {
  const hair = p.hair ?? '#2a2024', k = p.cut ?? 'short', paints: Paints = { skin: { ramp: ramp(p.skin ?? '#e0ad82', 0.06) }, hair: { ramp: ramp(hair, 0.14), style: 'rough', grain: 2 }, top: p.top, trousers: cloth(p.trousers), shoes: { ramp: ramp(p.shoes ?? '#33343f') }, eye: '#211c28', white: '#f6f2ec', brow: p.brows ?? tone(hair, 0.8), mouth: tone(p.skin ?? '#e0ad82', 0.6), lash: tone(p.skin ?? '#e0ad82', 0.5), tear: { ramp: ['#bfe3ff'], glow: false }, blush: tone(p.skin ?? '#e0ad82', 0.86), ...p.paints };
  if (p.blush) paints.blush = '#ec9488'; if (p.glasses) paints.rim = '#a98543';
  const side = k === 'long' ? 0 : k === 'bob' ? 1 : k === 'bun' ? 4 : k === 'thin' ? 4 : 5, back = k === 'long' || k === 'bob' ? 0 : k === 'thin' ? 3 : 2;
  const head: Shape[] = [box(-5, 0, -5, 10, 9, 10, 'skin', { round: true }), ...(p.covered ? [] : k === 'thin' ? [tint(-5, back, -5, 10, 4, 2, 'hair'), tint(-5, side, -5, 1, 3, 7, 'hair', { mirror: true })] : [tint(-5, 7, -5, 10, 2, 10, 'hair'), tint(-5, back, -5, 10, 9, 2, 'hair'), tint(-5, side, -5, 1, 9, 7, 'hair', { mirror: true }), box(-4, 9, -5, 8, 1, 8, 'hair', { round: true })]),
    ...(k === 'long' ? [box(-5, -6, -6, 10, 14, 2, 'hair', { round: true }), box(-6, -3, -5, 1, 10, 6, 'hair', { mirror: true })] : []), ...(k === 'bob' ? [box(-6, 0, -5, 1, 8, 7, 'hair', { mirror: true }), box(-5, 0, -6, 10, 8, 1, 'hair')] : []), ...(k === 'bun' ? [box(-2, 6, -8, 4, 4, 3, 'hair', { round: true })] : []), ...(k === 'fringe' || k === 'long' || k === 'bob' ? [tint(-5, 6, 4, 10, 1, 1, 'hair'), tint(-5, 5, 4, 2, 1, 1, 'hair')] : p.covered || k === 'thin' ? [] : [tint(-5, 6, 4, 3, 1, 1, 'hair')]),
    stamp([-5, 5, 4], [p.covered ? '..........' : '..bb..bb..', p.tired ? '..nn..nn..' : '..we..ew..', '..we..ew..', '.c......c.', p.mustache ? '...hhhh...' : '....mm....'], { b: 'brow', n: 'blush', w: 'white', e: 'eye', c: 'blush', m: 'mouth', h: 'hair' }), box(-1, 2, 5, 2, 1, 1, 'skin'),
    ...(p.glasses ? [stamp([-4, 4, 5], ['r..rr..r', 'r..rr..r', '.rr..rr.'], { r: 'rim' }), box(-6, 4, 0, 1, 1, 6, 'rim', { mirror: true })] : []), ...(p.head ?? [])];
  const parts: PartDoc[] = [
    { name: 'body', pivot: [0, 6, 0], shapes: [box(-4, 0, -2, 8, 8, 4, 'top'), tint(-4, 0, -2, 8, 1, 4, 'trousers'), tint(-1, 7, 1, 2, 1, 1, 'skin'), ...(p.body ?? [])] },
    { name: 'head', pivot: [0, 14, 0], parent: 'body', shapes: head },
    { name: 'armL', pivot: [4, 13, 0], parent: 'body', shapes: [box(0, -7, -2, 3, 8, 4, 'top'), tint(0, -7, -2, 3, p.short ? 5 : 2, 4, 'skin'), ...(p.arm ?? [])] }, { name: 'armR', mirrorOf: 'armL' },
    { name: 'legL', pivot: [2, 6, 0], shapes: [box(-2, -6, -2, 4, 6, 4, 'trousers'), ...(p.shorts ? [tint(-2, -6, -2, 4, 3, 4, 'skin')] : []), tint(-2, -6, -2, 4, 1, 4, 'shoes'), box(-2, -6, 2, 4, 1, 1, 'shoes')] }, { name: 'legR', mirrorOf: 'legL' },
    { name: 'lidL', pivot: [2, 17, 5], parent: 'head', shapes: [box(-1, 0, 0, 2, 2, 1, 'skin'), tint(-1, 0, 0, 2, 1, 1, 'lash')] }, { name: 'lidR', mirrorOf: 'lidL' }, { name: 'smile', pivot: [0, 15, 5], parent: 'head', shapes: [stamp([-3, 1, 0], ['mssssm', 'smmmms'], { m: 'mouth', s: 'skin' })] }, { name: 'tear', pivot: [3, 16, 5], parent: 'head', shapes: [box(-1, -1, 0, 1, 2, 1, 'tear')] }, ...(p.parts ?? [])];
  const names = parts.map((q) => q.name), clips: Record<string, Clip | (Partial<Clip> & { like: string })> = Object.fromEntries(Object.entries(EVERYDAY).map(([n, c]) => [n, { ...c, tracks: { ...c.tracks } }]));
  for (const n of ['idle', 'walk', 'cheer']) clips[n] = { like: n, tracks: {} }; clips.smile = { like: 'idle', tracks: {} };
  for (const [part, shown] of Object.entries(p.only ?? {})) { if (!names.includes(part)) throw new Error(`${p.name} has no ${part}`); for (const [n, c] of Object.entries(clips)) if (!shown.includes(n)) (c.tracks as Clip['tracks'])[part] = { scale: still([0.01, 0.01, 0.01]) }; }
  // Faces live on thin sheets in front of the head: eyelids that blink, a smile, a tear that runs.
  for (const [n, c] of Object.entries(clips)) { const T = c.tracks as Clip['tracks'], len = c.length ?? 2.4, thin: Vec3 = [1, 1, 0.12], gone: Vec3 = [0.01, 0.01, 0.01], shut = ['desk-sleep', 'eat-cry'].includes(n);
    T.lidL = T.lidR = { scale: shut ? still(thin) : len < 1.5 ? still(gone) : [[0, gone, 'hold'], [len * 0.62, thin, 'hold'], [len * 0.62 + 0.13, gone]] }; T.smile = { scale: still(n === 'sit-smile' || n === 'show' || n === 'smile' ? thin : gone) }; T.tear = n.endsWith('-cry') ? { scale: still([0.8, 1, 0.3]), move: [[0, [0, 0, 0]], [len * 0.9, [0, -3, 0], 'hold'], [len, [0, 0, 0]]] } : { scale: still(gone) }; }
  return { voxel: 1, kind: 'model', name: p.name, note: p.note, ...(p.height ? { unit: p.height / 16 } : {}), rig: 'biped', paints: used(paints, parts), parts, clips, rules: { tris: 9000 } };
}
/** Held upright when the arm is raised; the lit side faces the holder. */
export const PHONE: PartDoc = { name: 'phone', pivot: [-5.5, 6, 0], parent: 'armR', shapes: [box(-2, -1, 1, 4, 1, 6, 'case'), tint(-2, -1, 5, 1, 1, 1, 'lens'), box(-1, 0, 2, 2, 1, 4, 'screen')] };
export const BOWL: PartDoc = { name: 'bowl', pivot: [5.5, 6, 0], parent: 'armL', shapes: [box(-2, -2, 1, 4, 4, 2, 'china'), box(-3, -3, 3, 6, 6, 1, 'china', { round: true }), box(-2, -2, 4, 4, 4, 1, 'rice')] };
export const STICKS: PartDoc = { name: 'sticks', pivot: [-5.5, 6, 0], parent: 'armR', shapes: [box(-1, -6, 0, 1, 6, 1, 'bamboo'), box(0, -6, 1, 1, 6, 1, 'bamboo')] };
export const HELD: Paints = { case: '#5b6f9c', lens: '#1c1d26', screen: lit('#a9dcff', '#dff3ff'), china: { ramp: ['#d9e2ec', '#f4f7fa'] }, rice: '#fffdf4', bamboo: '#c99a5b' };
export const PHONE_CLIPS = ['phone', 'sit-phone', 'floor-phone', 'learn'], EAT_CLIPS = ['eat', 'floor-eat', 'eat-cry'];
