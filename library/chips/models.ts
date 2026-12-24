import type { Clip, Key, ModelDoc, Shape } from '../../src/index.ts';
import type { Vec3 } from '../../src/core/math.ts';
import { board, shop } from '../cafe/models.ts';
import { box, cut, disc, letters, lit, model, ramp, stamp, thing, tint, type Paints } from '../modern/kit.ts';

/** Memory chips told as a kitchen and three bakeries, and the giant customer who eats them. */
const O: Vec3 = [0, 0, 0], full: Vec3 = [1, 1, 1], still = (v: Vec3): Key<Vec3>[] => [[0, v]], sway = (n: number, a: Vec3, b: Vec3): Key<Vec3>[] => [[0, a], [n / 2, b], [n, a]];
const GOLD = { ramp: ['#d9a035', '#f2c04a', '#ffd873'] }, BOARDP: Paints = { pcb: { ramp: ramp('#2f8f63', 0.07), style: 'rough', grain: 3 }, chip: { ramp: ['#1e2029', '#272a35'] }, mark: '#8b90a3', gold: GOLD, spread: { ramp: ['#2b2e3c', '#363a4b', '#40455a'] }, p1: lit('#ff6fae'), p2: lit('#a77bff'), p3: lit('#55d6ff'), dust: { ramp: ['#a9a294', '#bdb6a7'], style: 'rough', grain: 2 }, tag: '#fff3d0', ink: '#3a3040' };
const stick = (more: Shape[]): Shape[] => [box(-31, 2, 0, 62, 14, 2, 'pcb'), box(-29, 0, 0, 58, 2, 2, 'gold'), ...Array.from({ length: 19 }, (_, i) => cut(-27 + i * 3, 0, 0, 1, 2, 2)), cut(3, 0, 0, 2, 4, 2), cut(-31, 7, 0, 1, 3, 2), cut(30, 7, 0, 1, 3, 2), ...more];
const chipsOn = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) => { const x = -29 + i * 7 + (i > 3 ? 3 : 0); return [box(x, 5, 2, 6, 9, 1, 'chip'), tint(x + 1, 12, 2, 2, 1, 1, 'mark')]; });
const sticks = [
  thing('ram-stick', 'A stick of memory, 62 wide: green board, 8 chips, gold feet.', BOARDP, stick(chipsOn)),
  thing('ram-fancy', 'A dear stick of memory with a metal jacket and colored light along the top.', BOARDP, stick([box(-30, 4, -1, 60, 13, 4, 'spread'), cut(-30, 14, -1, 5, 3, 4), cut(25, 14, -1, 5, 3, 4), box(-24, 17, 0, 16, 2, 2, 'p1'), box(-8, 17, 0, 16, 2, 2, 'p2'), box(8, 17, 0, 16, 2, 2, 'p3'), tint(-22, 6, 2, 12, 1, 1, 'mark'), tint(10, 6, 2, 12, 1, 1, 'mark')])),
  thing('ram-dusty', 'A stick that has stood on the shelf: dust on top, an old price tag.', BOARDP, stick([...chipsOn, box(-31, 16, 0, 62, 1, 2, 'dust'), box(12, 1, 3, 15, 10, 1, 'tag'), stamp([14, 8, 4], ['.##.##.##.', '..........', '.######...'], { '#': 'ink' })])),
];
const BAKE: Paints = { crust: { ramp: ['#b9772f', '#d0913f', '#dfa655'], style: 'rough', grain: 2 }, chip: '#242732', mark: '#8b90a3', gold: GOLD, sack: { ramp: ['#e6d8bd', '#f1e6cf', '#f8f0de'], style: 'rough', grain: 3 }, band: '#b98256', glow: lit('#55d6ff'), hot: lit('#a77bff') };
const bakes = [
  thing('ram-loaf', 'Everyday memory as a loaf: a crust with a chip on top.', BAKE, [box(-7, 0, -4, 14, 5, 9, 'crust', { round: true }), box(-4, 5, -2, 8, 2, 5, 'chip'), tint(-3, 6, -1, 2, 1, 1, 'mark'), ...[-3, -1, 1, 3].map((x) => box(x, 5, 3, 1, 1, 1, 'gold'))]),
  thing('ram-cake', 'Memory for AI as a tower cake: chips stacked eight high with light between.', BAKE, [box(-9, 0, -9, 18, 2, 18, 'gold'), ...Array.from({ length: 8 }, (_, i) => [box(-7, 2 + i * 3, -7, 14, 2, 14, 'chip'), box(-7, 4 + i * 3, -7, 14, 1, 14, i % 2 ? 'glow' : 'hot')]).flat(), box(-7, 26, -7, 14, 2, 14, 'chip')]),
  thing('flour-sack', 'A sack of flour: what the oven has to work with.', BAKE, [box(-6, 0, -4, 12, 14, 9, 'sack', { round: true }), box(-4, 14, -2, 8, 2, 5, 'sack'), tint(-6, 11, -4, 12, 1, 9, 'band'), stamp([-3, 8, 5], ['..#..#', '.#..#.', '######', '.#..#.'].map((r) => r), { '#': 'band' })]),
];

/** The robot. Its head is hinged at the back, so it opens to eat. */
const SHELL: Paints = { shell: { ramp: ['#c7d0e0', '#d6deeb', '#e4eaf4'], style: 'rough', grain: 6 }, joint: { ramp: ramp('#4a5270', 0.08) }, slot: { ramp: ['#1d2338', '#262d47'] }, on: lit('#55d6ff'), on2: lit('#7bf0c8'), face: { ramp: ['#151a2c', '#1c2238'] }, eye: lit('#8fe6ff'), mouth: '#7a2f4a', red: lit('#ff7aa8') };
const pose = (o: Record<string, Vec3>): Clip['tracks'] => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { rot: still(v) }]));
const blink: Key<Vec3>[] = [[0, full, 'hold'], [2.2, full], [2.28, [1, 0.1, 1]], [2.36, full], [3, full]], arms = { armL: [0, 0, 4] as Vec3, armR: [0, 0, -4] as Vec3 };
const robot = model('ai-robot', 'The giant customer: a robot built of server racks, 78 tall. Scale it up to 2 or 3. It opens its head to eat.', SHELL, [
  { name: 'body', shapes: [box(-20, 16, -12, 40, 36, 24, 'shell', { round: true }), box(-16, 20, 12, 32, 28, 1, 'joint'), ...Array.from({ length: 6 }, (_, i) => [box(-15, 21 + i * 4, 13, 30, 3, 1, 'slot'), ...Array.from({ length: 7 }, (_, j) => ((i * 3 + j * 5) % 4 ? [tint(-13 + j * 4, 22 + i * 4, 13, 2, 1, 1, (i + j) % 3 ? 'on' : 'on2')] : [])).flat()]).flat(), box(-13, 52, -9, 26, 1, 18, 'mouth'), box(-8, 13, -6, 16, 3, 12, 'joint')] },
  { name: 'head', pivot: [0, 53, -10], shapes: [box(-17, 0, -2, 34, 21, 24, 'shell', { round: true }), box(-14, 4, 22, 28, 14, 1, 'face'), box(-1, 21, 8, 2, 5, 2, 'joint'), box(-2, 26, 7, 4, 4, 4, 'red'), box(-20, 7, 5, 3, 8, 8, 'joint'), box(17, 7, 5, 3, 8, 8, 'joint')] },
  { name: 'eyeL', parent: 'head', pivot: [7, 65, 13], shapes: [box(-3, -3, 0, 5, 7, 1, 'eye')] }, { name: 'eyeR', parent: 'head', pivot: [-6, 65, 13], shapes: [box(-3, -3, 0, 5, 7, 1, 'eye')] },
  { name: 'armL', pivot: [20, 47, 0], shapes: [box(0, -26, -5, 9, 30, 10, 'shell', { round: true }), box(0, -32, -5, 9, 6, 10, 'joint')] }, { name: 'armR', pivot: [-20, 47, 0], shapes: [box(-9, -26, -5, 9, 30, 10, 'shell', { round: true }), box(-9, -32, -5, 9, 6, 10, 'joint')] },
  { name: 'legL', pivot: [10, 16, 0], shapes: [box(-6, -16, -7, 12, 16, 15, 'joint')] }, { name: 'legR', pivot: [-10, 16, 0], shapes: [box(-6, -16, -7, 12, 16, 15, 'joint')] },
], { rules: { tris: 60000, floats: true }, clips: {
  idle: { length: 3, loop: true, tracks: { ...pose(arms), head: { rot: sway(3, O, [0, 5, 0]) }, eyeL: { scale: blink }, eyeR: { scale: blink } } },
  walk: { length: 1.6, loop: true, tracks: { root: { move: [[0, O], [0.4, [0, 2, 0]], [0.8, O], [1.2, [0, 2, 0]], [1.6, O]] }, body: { rot: sway(1.6, [0, 0, -3], [0, 0, 3]) }, legL: { rot: sway(1.6, [-24, 0, 0], [24, 0, 0]) }, legR: { rot: sway(1.6, [24, 0, 0], [-24, 0, 0]) }, armL: { rot: sway(1.6, [16, 0, 4], [-16, 0, 4]) }, armR: { rot: sway(1.6, [-16, 0, -4], [16, 0, -4]) } } },
  'look-down': { length: 3, loop: true, tracks: { ...pose(arms), body: { rot: still([9, 0, 0]) }, head: { rot: sway(3, [6, -7, 0], [6, 7, 0]) }, eyeL: { scale: blink }, eyeR: { scale: blink } } },
  eat: { length: 0.9, loop: true, tracks: { ...pose({ armL: [-20, 0, 12], armR: [-20, 0, -12] }), head: { rot: sway(0.9, [-54, 0, 0], [-46, 0, 0]) } } },
  give: { length: 2, loop: true, tracks: { ...pose({ armL: [0, 0, 4], armR: [-78, 0, -4], body: [5, 0, 0] }), head: { rot: sway(2, [4, 0, 0], [6, 6, 0]) }, eyeL: { scale: blink }, eyeR: { scale: blink } } },
  sit: { length: 4, loop: true, tracks: { root: { move: still([0, -8, 0]) }, ...pose({ legL: [-86, 6, 0], legR: [-86, -6, 0], armL: [-24, 0, 4], armR: [-24, 0, -4] }), head: { rot: sway(4, O, [3, 6, 0]) }, eyeL: { scale: blink }, eyeR: { scale: blink } } },
  'sit-side': { length: 4, loop: true, tracks: { root: { move: still([0, -8, 0]) }, ...pose({ legL: [-86, 6, 0], legR: [-86, -6, 0], armL: [-24, 0, 4], armR: [-24, 0, -4] }), head: { rot: sway(4, [4, -34, 0], [6, -30, 0]) }, eyeL: { scale: blink }, eyeR: { scale: blink } } },
} });

const PH: Paints = { case: { ramp: ramp('#3c4560', 0.08) }, glass: lit('#5b93b4'), off: { ramp: ['#20242f', '#282d3a'] }, a: lit('#ffb36b'), b: lit('#7bd89a'), c: lit('#ff8fae'), white: '#f4f6ff', crack: '#f4f8ff', wall: { ramp: ramp('#e2b076', 0.06), style: 'plank', grain: 6 }, floor: { ramp: ramp('#9a6a44', 0.06) }, bar: '#2b3148', no: lit('#ff5f5f'), yes: lit('#58d68a') };
const small = (name: string, note: string, on: boolean) => thing(name, note, PH, [box(-5, 0, 0, 10, 18, 2, 'case'), box(-4, 2, 2, 8, 14, 1, on ? 'glass' : 'off'), ...(on ? [[-3, 12, 'a'], [0, 12, 'b'], [-3, 9, 'c'], [0, 9, 'a']].map(([x, y, p]) => tint(x as number, y as number, 2, 2, 2, 1, p as string)) : [stamp([-3, 13, 3], ['....#.', '...#..', '.##...', '...#..', '....#.'], { '#': 'crack' })])]);
const phones = [small('phone-cheap', 'A plain cheap phone, 18 tall, its screen on.', true), small('phone-gone', 'The same phone, dark and cracked.', false),
  thing('phone-call', 'A cracked phone as big as a person, with a small lit room behind the glass. Stand someone in it at [0, 0.62, -0.5] in its own space.', PH, [box(-19, 0, -18, 38, 64, 21, 'case', { round: true }), cut(-15, 9, -16, 30, 48, 19), box(-15, 9, -16, 30, 48, 1, 'wall'), box(-15, 9, -15, 30, 1, 17, 'floor'), tint(-19, 3, 2, 38, 3, 1, 'bar'), box(-9, 2, 3, 6, 5, 1, 'no'), box(3, 2, 3, 6, 5, 1, 'yes'), stamp([4, 57, 2], ['#..........', '.#.....#...', '..##..#....', '....##.....', '.....#.....', '....#.##...', '...#....##.', '..#.......#'], { '#': 'crack' })], { rules: { floats: true, tris: 30000 } })];

const scale = model('balance', 'A pair of scales. Hold things on the parts panL and panR at [0, -17, 0]. Clip sway keeps it level and alive.', { brass: GOLD, wood: { ramp: ramp('#5b4636', 0.08) }, line: '#e8d6a8' }, [
  { name: 'body', shapes: [disc(O, 13, 3, 'wood'), disc([0, 3, 0], 9, 2, 'brass'), box(-1, 5, -1, 3, 38, 3, 'brass'), box(-2, 43, -2, 5, 5, 5, 'brass')] },
  { name: 'beam', pivot: [0, 44, 0], shapes: [box(-22, 0, -1, 45, 2, 3, 'brass')] },
  ...([['panL', -20], ['panR', 21]] as const).map(([name, x]) => ({ name, pivot: [x, 44, 0] as Vec3, shapes: [box(-14, -18, 0, 1, 18, 1, 'line'), box(13, -18, 0, 1, 18, 1, 'line'), box(-14, 0, 0, 28, 1, 1, 'line'), disc([0, -20, 0], 15, 2, 'brass'), disc([0, -18, 0], 15, 1, 'brass', { hole: 13.5 })] })),
], { rules: { floats: true }, clips: { sway: { length: 3, loop: true, tracks: { beam: { rot: sway(3, [0, 0, -1.6], [0, 0, 1.6]) }, panL: { move: sway(3, [0, 1, 0], [0, -1, 0]) }, panR: { move: sway(3, [0, -1, 0], [0, 1, 0]) } } } } });
const bill = model('long-bill', 'A receipt that rolls out along the floor, 100 long. Clip unroll.', { paper: { ramp: ['#f6f1e4', '#fffaf0'] }, ink: '#8b8494', red: '#d9564f' }, [
  { name: 'body', shapes: [box(-10, 0, 0, 20, 1, 100, 'paper'), ...Array.from({ length: 17 }, (_, i) => [tint(-7, 0, 6 + i * 5, 8, 1, 1, 'ink'), tint(4, 0, 6 + i * 5, 4, 1, 1, 'ink')]).flat(), tint(-8, 0, 92, 16, 1, 3, 'red')] },
  { name: 'roll', pivot: [0, 0, 0], shapes: [{ shape: 'disc', at: [-10, 5, 0], r: 5, h: 20, axis: 'x', paint: 'paper' } as Shape] },
], { rules: { floats: true }, clips: { idle: { length: 1, tracks: { body: { scale: still([1, 1, 0.02]) } } }, unroll: { length: 1.6, tracks: { body: { scale: [[0, [1, 1, 0.02], 'out'], [1.6, full]] }, roll: { move: [[0, O, 'out'], [1.6, [0, 0, 100]]], scale: [[0, full], [1.6, [1, 0.5, 0.5]]] } } } } });

const KIT: Paints = { wood: { ramp: ramp('#b98150', 0.07), style: 'plank', grain: 6 }, top: { ramp: ramp('#f0e6d6', 0.04) }, iron: { ramp: ramp('#4c5468', 0.08) }, soup: '#d9713f', white: { ramp: ramp('#f4f1ea', 0.04) }, green: { ramp: ramp('#5fae5b', 0.12) }, fish: { ramp: ramp('#e39a4b', 0.1) }, rice: '#fffdf4', red: '#d9564f', gold: GOLD, dark: '#2c2833' };
const kitchen = [
  thing('counter', 'One length of kitchen counter, 20 wide and 15 high. Set them side by side.', KIT, [box(-10, 0, -8, 20, 13, 15, 'wood'), box(-10, 13, -9, 20, 2, 18, 'top'), box(-2, 8, 7, 4, 1, 1, 'iron')]),
  thing('dish-soup', 'A pot of soup.', KIT, [disc(O, 7, 7, 'iron'), disc([0, 6, 0], 6, 1, 'soup'), box(-10, 4, -1, 3, 2, 3, 'iron', { mirror: true }), box(-2, 7, 1, 2, 1, 2, 'green'), box(2, 7, -3, 2, 1, 2, 'green')]),
  thing('dish-fish', 'A fried fish on a plate.', KIT, [disc(O, 8, 1, 'white'), box(-5, 1, -2, 9, 3, 4, 'fish', { round: true }), box(4, 1, -2, 2, 3, 1, 'fish'), box(4, 1, 1, 2, 3, 1, 'fish'), box(-3, 1, 3, 3, 1, 2, 'green')]),
  thing('dish-greens', 'A plate piled with greens.', KIT, [disc(O, 7, 1, 'white'), disc([0, 1, 0], 5, 2, 'green'), disc([0, 3, 0], 3, 2, 'green'), box(1, 5, 0, 2, 1, 2, 'red')]),
  thing('strongbox', 'An open box for money, 30 wide.', KIT, [box(-15, 0, -9, 30, 16, 18, 'iron'), cut(-12, 3, -6, 24, 13, 12), tint(-15, 13, -9, 30, 3, 18, 'gold'), box(-3, 6, 9, 6, 6, 1, 'gold')]),
  thing('coin', 'A gold coin on its edge, 14 across.', KIT, [{ shape: 'disc', at: [0, 7, 0], r: 7, h: 2, axis: 'z', paint: 'gold' } as Shape, box(-1, 4, 2, 2, 6, 1, 'gold')], { rules: { floats: true } }),
  thing('small-change', 'Three small notes: what an ordinary customer has.', KIT, [box(-6, 0, -3, 12, 1, 6, 'green'), box(-5, 1, -2, 12, 1, 6, 'green'), disc([8, 0, 3], 2, 1, 'gold')], { rules: { floats: true } }),
  thing('shelf', 'A wall of three shelves, 104 wide and 78 high.', KIT, [box(-52, 0, -10, 104, 78, 1, 'dark'), ...[0, 25, 50, 75].map((y) => box(-52, y, -9, 104, 3, 12, 'wood')), box(-52, 0, -9, 3, 78, 12, 'wood'), box(49, 0, -9, 3, 78, 12, 'wood')]),
];
const named = (name: string, text: string, color: string): ModelDoc => ({ ...board(text, color), name, note: `Board: ${text}.` });
const boards = [1, 2, 3, 4, 5].map((n) => named(`board-x${n}`, `X${n}`, ['#5bab7c', '#a8a84a', '#d9a03a', '#d97a3f', '#d9483f'][n - 1])).concat([named('board-up', '+16%', '#d9564f'), named('board-down', '-17%', '#3f9f78'), named('board-cheap', '5TR', '#4f86c6'), named('board-2026', '2026', '#5b6a9c'), named('board-2027', '2027', '#6f5b9c'), named('board-2028', '2028', '#4f8f9c')]);
const RAM = letters('RAM'), COLORS: [string, string][] = [['a', '#5287cf'], ['b', '#e0824a'], ['c', '#8d6cc4']];
export const chips: ModelDoc[] = [...sticks, ...bakes, robot, ...phones, scale, bill, ...kitchen, ...boards, ...COLORS.map(([k, c]) => shop(`ram-shop-${k}`, 'A bakery that bakes memory.', c, RAM, true)), shop('ram-shop-off', 'The orange bakery with its shutter down.', '#e0824a', RAM, false)];
