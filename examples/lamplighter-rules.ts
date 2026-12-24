import { Rng, type Actor, type Game, type ModelDoc } from '../src/index.ts';

type At = [number, number];
interface State { rng: number; tick: number; keeper: { at: At; to: At | null; turn: number; embers: number; act: 'idle' | 'walk' | 'cast' | 'hurt'; since: number }; lamps: { at: At; lit: boolean }[]; embers: { at: At; back: number }[]; moths: { at: At; turn: number; rest: number }[]; lost: number; seed: number }
export type Cast = Record<'keeper' | 'lit' | 'dark' | 'pine' | 'rock' | 'moth' | 'island', ModelDoc>;
const RATE = 20, NIGHT = 75 * RATE, EDGE = 5.2, PACE = 2.1 / RATE, REACH = 0.9, CARRY = 3;
const EMBER: ModelDoc = { voxel: 1, kind: 'model', name: 'ember', rules: { floats: true }, paints: { hot: { ramp: ['#ff8a3a', '#ffc061', '#fff0b8'], glow: true } }, parts: [{ name: 'coal', pivot: [0, 5, 0], shapes: [{ shape: 'ball', at: [0, 0, 0], r: 2, paint: 'hot' }] }], clips: { idle: { length: 1.6, loop: true, tracks: { root: { move: [[0, [0, 0, 0]], [0.8, [0, 2, 0]], [1.6, [0, 0, 0]]] }, coal: { rot: [[0, [0, 0, 0], 'linear'], [1.6, [0, 90, 0]]] } } } } };
const gap = (a: At, b: At) => Math.hypot(a[0] - b[0], a[1] - b[1]), facing = (a: At, b: At) => (Math.atan2(b[0] - a[0], b[1] - a[1]) * 180) / Math.PI;
const toward = (a: At, b: At, d: number): At => { const g = gap(a, b); return g <= d ? [...b] : [a[0] + ((b[0] - a[0]) * d) / g, a[1] + ((b[1] - a[1]) * d) / g]; };
/** A free place on the island, away from what is already there. */
function free(r: Rng, taken: At[], room: number): At { for (let i = 0; ; i++) { const a = r.range(0, Math.PI * 2), d = Math.sqrt(r.next()) * EDGE, p: At = [+(Math.cos(a) * d).toFixed(2), +(Math.sin(a) * d).toFixed(2)]; if (i > 60 || taken.every((q) => gap(p, q) > room)) return p; } }

export const lamplighter = (cast: Cast): Game<State> => ({
  name: 'lamplighter', rate: RATE,
  about: `Light all 5 lamps before the night ends (${NIGHT / RATE} seconds). Walk over embers to pick them up, up to ${CARRY}. Each lamp takes one. A moth that reaches you steals one, then rests.`,
  commands: { go: 'Walk to x, z in blocks. The island is a circle of radius 5.2 around 0, 0.', light: 'Light the unlit lamp within 0.9 blocks. Takes one ember.', stop: 'Stand still.' },
  start(seed) {
    const r = new Rng(seed), taken: At[] = [[0, 0]], place = (n: number, room: number) => Array.from({ length: n }, () => { const p = free(r, taken, room); taken.push(p); return p; });
    const lamps = place(5, 2.4).map((at) => ({ at, lit: false })), embers = place(4, 1.4).map((at) => ({ at, back: 0 })), moths = place(2, 2.5).map((at) => ({ at, turn: 0, rest: 5 * RATE }));
    return { rng: r.s, tick: 0, keeper: { at: [0, 0], to: null, turn: 0, embers: 1, act: 'idle', since: 0 }, lamps, embers, moths, lost: 0, seed };
  },
  command(s, c) {
    const k = s.keeper;
    if (c.do === 'go') { const x = Number(c.x), z = Number(c.z); if (!Number.isFinite(x) || !Number.isFinite(z)) return 'go needs numbers x and z.'; if (Math.hypot(x, z) > EDGE) return `${x}, ${z} is off the island; stay within ${EDGE} blocks of the middle.`; k.to = [x, z]; return null; }
    if (c.do === 'stop') { k.to = null; return null; }
    const lamp = s.lamps.find((l) => !l.lit && gap(l.at, k.at) <= REACH); if (!lamp) return 'No unlit lamp is within reach.'; if (!k.embers) return 'You carry no ember.';
    k.embers--; lamp.lit = true; k.to = null; k.turn = facing(k.at, lamp.at); k.act = 'cast'; k.since = s.tick; return null;
  },
  step(s) {
    s.tick++; const k = s.keeper, r = new Rng(0); r.s = s.rng; const busy = (k.act === 'cast' && s.tick - k.since < 20) || (k.act === 'hurt' && s.tick - k.since < 8);
    if (!busy) { const act = k.to ? 'walk' : 'idle'; if (k.act !== act) { k.act = act; k.since = s.tick; } if (k.to) { k.turn = gap(k.at, k.to) > 0.01 ? facing(k.at, k.to) : k.turn; k.at = toward(k.at, k.to, PACE); if (gap(k.at, k.to) < 0.01) k.to = null; } }
    for (const e of s.embers) { if (e.back) { if (--e.back === 0) e.at = free(r, [k.at, ...s.lamps.map((l) => l.at), ...s.embers.filter((o) => o !== e).map((o) => o.at)], 1.4); } else if (k.embers < CARRY && gap(e.at, k.at) < 0.55) { k.embers++; e.back = 6 * RATE; } }
    for (const m of s.moths) {
      if (m.rest) { m.rest--; continue; } if (!k.embers) continue; m.turn = facing(m.at, k.at); m.at = toward(m.at, k.at, PACE * 0.55);
      if (gap(m.at, k.at) < 0.45) { k.embers--; s.lost++; m.rest = 7 * RATE; k.act = 'hurt'; k.since = s.tick; m.at = free(r, [k.at], 4); }
    }
    s.rng = r.s;
  },
  over: (s) => (s.lamps.every((l) => l.lit) ? 'won' : s.tick >= NIGHT ? 'lost' : null),
  tell: (s) => ({ secondsLeft: Math.ceil((NIGHT - s.tick) / RATE), keeper: { at: s.keeper.at.map((v) => +v.toFixed(2)), embers: s.keeper.embers, walking: !!s.keeper.to }, unlit: s.lamps.filter((l) => !l.lit).map((l) => l.at), embers: s.embers.filter((e) => !e.back).map((e) => e.at), moths: s.moths.map((m) => ({ at: m.at.map((v) => +v.toFixed(2)), resting: m.rest > 0 })), stolen: s.lost }),
  options(s) { const k = s.keeper, near = s.lamps.some((l) => !l.lit && gap(l.at, k.at) <= REACH) && k.embers > 0, go = (p: At) => ({ do: 'go', x: p[0], z: p[1] }); return near ? [{ do: 'light' }] : [...(k.embers < CARRY ? s.embers.filter((e) => !e.back).map((e) => go(e.at)) : []), ...(k.embers ? s.lamps.filter((l) => !l.lit).map((l) => go(l.at)) : [])]; },
  view(s, t) {
    const k = s.keeper, start = (tick: number) => t - (s.tick - tick) / RATE, on = 'ground';
    const actors: Actor[] = [{ id: 'ground', model: 'island' }, { id: 'keeper', model: 'keeper', on, at: [k.at[0], 0, k.at[1]], turn: k.turn, team: '#d9574a', clip: { keys: [[start(k.since), k.act]] } },
      ...s.lamps.map((l, i): Actor => ({ id: `lamp-${i + 1}`, model: l.lit ? 'lit' : 'dark', on, at: [l.at[0], 0, l.at[1]] })),
      ...s.embers.flatMap((e, i): Actor[] => (e.back ? [] : [{ id: `ember-${i + 1}`, model: 'ember', on, at: [e.at[0], 0, e.at[1]] }])),
      ...s.moths.map((m, i): Actor => ({ id: `moth-${i + 1}`, model: 'moth', on, at: [m.at[0], 1.3, m.at[1]], turn: m.turn, clip: 'walk', scale: 0.8 })),
      ...Array.from({ length: k.embers }, (_, i): Actor => ({ id: `held-${i + 1}`, model: 'ember', at: [k.at[0] + Math.cos(t * 2.4 + i * 2.1) * 0.6, 1.9, k.at[1] + Math.sin(t * 2.4 + i * 2.1) * 0.6], scale: 0.6 })),
      { id: 'pines', model: 'pine', on, scatter: { count: 14, area: [-6.2, -6.2, 6.2, 6.2], seed: s.seed, clear: 0.2, size: [0.8, 1.2] } }];
    const all = s.lamps.filter((l) => l.lit).length / s.lamps.length;
    return { voxel: 1, kind: 'scene', name: 'lamplighter', models: { ...cast, ember: EMBER }, actors, mood: { base: 'night', fill: 0.5 + all * 0.35 }, camera: { target: [k.at[0] * 0.5, 0.9, k.at[1] * 0.5], radius: 4.6, turn: 32, tilt: 38 }, size: [960, 540] };
  },
});
