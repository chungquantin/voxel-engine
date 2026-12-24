import { clipsOf } from '../core/clips.ts';
import type { Actor, ModelDoc, SceneDoc } from '../core/doc.ts';
import { DocError } from '../core/doc.ts';
import { Rng } from '../core/rng.ts';
import type { Command, Game } from '../game.ts';
import { way, type Post } from './path.ts';
import { fill, parse, run, type Node, type Scope, type Value } from './expr.ts';
import { ACTS, COMPONENTS, merge, resolve, validateGame, type Act, type Component, type GameDoc, type Placing } from './project.ts';

/** One living thing: an id, tags, and plain components. */
export interface Thing { id: string; prefab: string; tags: string[]; [component: string]: any }
export interface Pending { tick: number; do: Act[]; self: string | null; other: string | null; why: string }
/** Everything a running game knows, as JSON. Save it, compare it, edit it, or carry on from it. */
export interface World { tick: number; rng: number; next: number; level: string; begun: number; things: Thing[]; vars: Record<string, any>; later: Pending[]; fired: number[]; said: { tick: number; text: string }[]; over: { how: 'won' | 'lost'; text: string } | null; go: string | null }
export interface Happening { on: string; self: Thing | null; other: Thing | null; value?: number; why: string }
/** What the engine tells anyone listening while it runs. Listening never changes the game. */
export interface Watch { wrote?(w: { tick: number; id: string; path: string; from: unknown; to: unknown; why: string }): void; event?(e: { tick: number; on: string; self: string | null; other: string | null; why: string }): void; rule?(name: string, tick: number): void }
/** Extra parts written in code: new components, new actions, and systems that run every tick. */
export interface Mod { components?: Record<string, Component>; actions?: Record<string, { about: string; main: string; may?: Record<string, string>; run(a: Act, c: Ctx, e: Engine): void }>; systems?: { name: string; run(w: World, e: Engine): void }[] }
export interface Ctx { self: Thing | null; other: Thing | null; it?: Thing; value?: number; why: string }
const DEEP = 400, gap = (a: Thing, b: Thing) => Math.hypot(a.place.x - b.place.x, a.place.z - b.place.z), facing = (a: Thing, x: number, z: number) => (Math.atan2(x - a.place.x, z - a.place.z) * 180) / Math.PI, r3 = (v: number) => Math.round(v * 1e6) / 1e6;

/** Runs one game document. Holds nothing about play itself: that is all in World, so one engine can run many worlds. */
export class Engine {
  readonly doc: GameDoc; readonly rate: number; readonly kit: Record<string, Component>; readonly acts: Record<string, { about: string; main: string; may?: Record<string, string> }>; watch: Watch = {};
  private mods: Mod[]; private queue: Happening[] = []; private made = new Map<string, any>();
  constructor(doc: GameDoc, mods: Mod[] = []) {
    this.mods = mods; this.kit = Object.assign({}, COMPONENTS, ...mods.map((m) => m.components ?? {})); this.acts = Object.assign({}, ACTS, ...mods.map((m) => m.actions ?? {}));
    const bad = validateGame(doc, this.kit, this.acts); if (bad.length) throw new DocError(bad); this.doc = doc; this.rate = doc.rate ?? 20;
  }
  // ---- asking ------------------------------------------------------------------------------------------------------------
  alive(w: World, tag?: string): Thing[] { return w.things.filter((t) => (tag === 'dead' || !t.tags.includes('dead')) && (!tag || t.tags.includes(tag) || t.prefab === tag)); }
  find(w: World, id: string | null | undefined): Thing | null { return (id && w.things.find((t) => t.id === id)) || null; }
  ask(w: World, e: string | number | boolean | null, c: Partial<Ctx>): Value {
    if (typeof e !== 'string') return e; const eng = this;
    const scope = (it: Thing | null): Scope => ({
      get: (n) => (n === 'self' ? c.self : n === 'other' ? c.other : n === 'it' ? it : n === 'player' ? eng.alive(w, 'player')[0] : n === 'value' ? c.value : n === 'game' ? { time: (w.tick - w.begun) / eng.rate, level: w.level, vars: w.vars } : null) ?? null,
      call: (n, a, s) => {
        const v = (i: number) => run(a[i] as Node, s); switch (n) {
          case 'count': return eng.alive(w, v(0)).filter((t) => !a[1] || run(a[1], scope(t))).length; case 'nearest': { const me = c.self ?? eng.alive(w, 'player')[0]; let best: Thing | null = null, d = Infinity; for (const t of eng.alive(w, v(0))) { if (t === me || (a[1] && !run(a[1], scope(t)))) continue; const g = me ? gap(me, t) : 0; if (g < d) { d = g; best = t; } } return best; }
          case 'gap': { const x = v(0), y = v(1); return x?.place && y?.place ? gap(x, y) : null; } case 'has': return !!v(0)?.tags?.includes(v(1)); case 'rand': { const lo = v(0), hi = v(1); return lo + (hi - lo) * this.dice(w, (r) => r.next()); } case 'chance': { const p = v(0); return this.dice(w, (r) => r.next()) < p; }
          case 'min': return Math.min(v(0), v(1)); case 'max': return Math.max(v(0), v(1)); case 'floor': return Math.floor(v(0)); case 'round': return Math.round(v(0)); case 'abs': return Math.abs(v(0)); default: return null;
        }
      },
    }); return run(parse(e), scope(c.it ?? null));
  }
  text(w: World, t: string, c: Partial<Ctx> = {}) { return fill(t, (e) => this.ask(w, e, c)); }
  dice<T>(w: World, f: (r: Rng) => T): T { const r = new Rng(0); r.s = w.rng; const v = f(r); w.rng = r.s; return v; }

  // ---- changing: every change goes through here, so a watcher can say who did it --------------------------------------------
  write(w: World, t: Thing | null, path: string, v: unknown, why: string) {
    const [a, b] = path.split('.'), o = t ? (t[a] ??= {}) : w.vars, k = t ? b : a, from = o[k]; if (typeof v === 'number') v = Number.isFinite(v) ? r3(v) : 0; if (from === v) return; o[k] = v; this.watch.wrote?.({ tick: w.tick, id: t?.id ?? 'game', path: t ? path : `vars.${path}`, from: from ?? null, to: v, why });
  }
  emit(w: World, on: string, self: Thing | null, other: Thing | null, why: string, value?: number) { this.queue.push({ on, self, other, value, why: `${why} > ${on}` }); this.watch.event?.({ tick: w.tick, on, self: self?.id ?? null, other: other?.id ?? null, why }); }
  private blueprint(name: string) { let b = this.made.get(name); if (!b) this.made.set(name, (b = resolve(this.doc, name))); return b; }
  make(w: World, prefab: string, at: [number, number], why: string, o: { id?: string; turn?: number; with?: object; scale?: number } = {}): Thing {
    const src = o.with ? merge(this.blueprint(prefab), o.with) : this.blueprint(prefab), t: Thing = { id: o.id ?? `${prefab}-${w.next++}`, prefab, tags: [...new Set<string>([...(this.blueprint(prefab).tags ?? []), ...(src.tags ?? [])])] };
    for (const c of ['place', ...Object.keys(src).filter((k) => k !== 'place')]) { const spec = this.kit[c]; if (!spec) continue; t[c] = { ...Object.fromEntries(Object.entries(spec.fields).map(([k, f]) => [k, structuredClone(f.or)])), ...structuredClone(src[c] ?? {}) }; }
    Object.assign(t.place, { x: r3(at[0]), z: r3(at[1]), px: r3(at[0]), pz: r3(at[1]), ...(o.turn !== undefined ? { turn: o.turn } : {}) }); if (t.look) { if (o.scale) { t.look.scale = r3(t.look.scale * o.scale); if (t.body) t.body.radius = r3(t.body.radius * o.scale); } t.look.since = w.tick; } if (t.move) { t.move.hx = t.place.x; t.move.hz = t.place.z; } if (t.health) t.health.now ??= t.health.max; if (t.life) t.life.end = w.tick + Math.round(t.life.seconds * this.rate); if (t.spawner) t.spawner.next = w.tick + Math.round(t.spawner.first * this.rate);
    w.things.push(t); if (t.brain) this.enter(w, t, t.brain.state ?? this.doc.brains![t.brain.use].start, why, true); this.emit(w, 'made', t, null, why); return t;
  }
  remove(w: World, t: Thing, why: string) { w.things = w.things.filter((x) => x !== t); this.watch.wrote?.({ tick: w.tick, id: t.id, path: 'exists', from: true, to: false, why }); }
  hurt(w: World, t: Thing | null, by: number, from: Thing | null, why: string) {
    if (!t?.health || t.tags.includes('dead') || !(by > 0)) return; this.write(w, t, 'health.now', Math.max(0, t.health.now - by), why); this.emit(w, 'hurt', t, from, why, by); if (t.look && t.health.now > 0) this.act(w, t, 'hurt', 0.35, false);
    if (t.health.now <= 0) { t.tags.push('dead'); if (t.move) t.move.to = null; if (t.look) this.act(w, t, 'fall', 60, false); this.emit(w, 'died', t, from, why); w.later.push({ tick: w.tick + Math.round(1.1 * this.rate), do: [{ remove: 'self' }], self: t.id, other: null, why: 'dead' }); }
  }
  private act(w: World, t: Thing, clip: string, seconds: number, hold: boolean) { if (!t.look) return; t.look.act = { clip, until: w.tick + Math.round(seconds * this.rate) }; t.look.since = w.tick; if (hold && t.move) t.move.held = Math.max(t.move.held, w.tick + Math.round(seconds * this.rate)); }
  private enter(w: World, t: Thing, state: string, why: string, first = false) { this.write(w, t, 'brain.state', state, why); t.brain.since = w.tick; if (t.move && !first) t.move.to = null; const s = this.doc.brains![t.brain.use].states[state]; if (!first) this.emit(w, 'state', t, null, why); if (s?.enter) this.do(w, s.enter, { self: t, other: null, why: `${why} > ${t.brain.use}.${state}` }); }
  /** A free spot: "random" anywhere, "edge" near the rim, or beside a thing. */
  spot(w: World, at: unknown, c: Ctx, clear = 0.4, radius = 0.3): [number, number] | null {
    if (Array.isArray(at)) return [at[0], at[1]]; const R = this.doc.levels[w.level].bounds;
    if (at === 'random' || at === 'edge') return this.dice(w, (r) => { let best: [number, number] = [0, 0], room = -Infinity; for (let i = 0; i < 60; i++) { const a = r.range(0, Math.PI * 2), d = at === 'edge' ? R * 0.94 : Math.sqrt(r.next()) * (R - radius), p: [number, number] = [r3(Math.cos(a) * d), r3(Math.sin(a) * d)]; let g = Infinity; for (const t of this.alive(w)) g = Math.min(g, Math.hypot(t.place.x - p[0], t.place.z - p[1]) - (t.body?.radius ?? 0) - radius); if (g > room) { room = g; best = p; } if (g >= clear) return p; } return best; });
    const v = this.ask(w, at as string, c); return v?.place ? [v.place.x, v.place.z] : v && Number.isFinite(v.x) && Number.isFinite(v.z) ? [v.x, v.z] : null;
  }

  // ---- doing -------------------------------------------------------------------------------------------------------------
  do(w: World, list: Act[], c: Ctx): void {
    for (const a of list) {
      const thing = (e: unknown): Thing | null => { const v = this.ask(w, e as string, c); return v?.id && v.place ? v : null; }, num = (e: any, or: number) => { const v = e === undefined ? or : Number(this.ask(w, e, c)); return Number.isFinite(v) ? v : or; }, why = c.why;
      const extra = this.mods.flatMap((m) => Object.entries(m.actions ?? {})).find(([k]) => k in a); if (extra) { extra[1].run(a, c, this); continue; }
      if ('set' in a) for (const [k, e] of Object.entries(a.set)) { const [who, comp, field] = k.split('.'), v = this.ask(w, e as string, c); if (who === 'game') this.write(w, null, field, v, why); else { const t = thing(who); if (t) this.write(w, t, `${comp}.${field}`, v?.place ? v.id : v, why); } }
      else if ('damage' in a) this.hurt(w, thing(a.damage), num(a.by, 1), c.self === thing(a.damage) ? c.other : c.self, why);
      else if ('heal' in a) { const t = thing(a.heal); if (t?.health && !t.tags.includes('dead')) this.write(w, t, 'health.now', Math.min(t.health.max, t.health.now + num(a.by, 1)), why); }
      else if ('spawn' in a) { const p = this.spot(w, a.at ?? 'self', c, a.clear); if (p) this.make(w, a.spawn, p, why, { with: a.with }); }
      else if ('remove' in a) { const t = thing(a.remove); if (t) this.remove(w, t, why); }
      else if ('jump' in a) { const t = thing(a.jump), p = t && this.spot(w, a.to, c, a.clear); if (t && p) { this.write(w, t, 'place.x', p[0], why); this.write(w, t, 'place.z', p[1], why); t.place.px = t.place.x; t.place.pz = t.place.z; if (t.move) t.move.to = null; } }
      else if ('go' in a) { const t = thing(a.go), p = t && this.spot(w, a.to, c, a.clear); if (t?.move && p) this.write(w, t, 'move.to', { x: p[0], z: p[1] }, why); }
      else if ('stop' in a) { const t = thing(a.stop); if (t?.move) this.write(w, t, 'move.to', null, why); }
      else if ('face' in a) { const t = thing(a.face), o = thing(a.to); if (t && o && gap(t, o) > 0.01) this.write(w, t, 'place.turn', facing(t, o.place.x, o.place.z), why); }
      else if ('push' in a) { const t = thing(a.push), o = thing(a.from); if (t && o && !t.body?.fixed) { const g = gap(t, o) || 1, d = num(a.by, 0.5); this.write(w, t, 'place.x', t.place.x + ((t.place.x - o.place.x) / g) * d, why); this.write(w, t, 'place.z', t.place.z + ((t.place.z - o.place.z) / g) * d, why); } }
      else if ('play' in a) { const t = thing(a.play); if (t) this.act(w, t, a.clip, num(a.for, 0.6), !!(a.hold !== undefined && this.ask(w, a.hold, c))); }
      else if ('state' in a) { const t = thing(a.state); if (t?.brain && this.doc.brains![t.brain.use].states[a.to]) this.enter(w, t, a.to, why); }
      else if ('emit' in a) this.emit(w, a.emit, a.self === undefined ? c.self : thing(a.self), a.other === undefined ? c.other : thing(a.other), why, a.value === undefined ? undefined : num(a.value, 0));
      else if ('after' in a) w.later.push({ tick: w.tick + Math.max(1, Math.round(num(a.after, 0) * this.rate)), do: a.do, self: c.self?.id ?? null, other: c.other?.id ?? null, why });
      else if ('each' in a) { for (const it of this.alive(w, a.each).filter((t) => a.if === undefined || this.ask(w, a.if, { ...c, it: t }))) this.do(w, a.do, { ...c, it }); } // chosen first, then changed, so one change cannot let the next in
      else if ('if' in a) { if (this.ask(w, a.if, c)) this.do(w, a.do, c); else if (a.else) this.do(w, a.else, c); }
      else if ('say' in a) { w.said.push({ tick: w.tick, text: this.text(w, a.say, c) }); if (w.said.length > 20) w.said.shift(); }
      else if ('level' in a) w.go = a.level; else if ('win' in a) w.over ??= { how: 'won', text: this.text(w, a.win, c) }; else if ('lose' in a) w.over ??= { how: 'lost', text: this.text(w, a.lose, c) };
    }
  }
  /** Answers events with rules, and the events those raise, until it is quiet. */
  settle(w: World) {
    let n = 0; const fits = (t: Thing | null, want?: string) => !want || (!!t && (t.tags.includes(want) || t.prefab === want));
    while (this.queue.length) { if (++n > DEEP) { const e = this.queue[0]; this.queue = []; throw new Error(`More than ${DEEP} events in one tick; rules are setting each other off. The last was "${e.on}" from ${e.why.split(' > ').slice(-6).join(' > ')}.`); } const e = this.queue.shift()!; (this.doc.rules ?? []).forEach((r, i) => { if (r.on !== e.on || !fits(e.self, r.self) || !fits(e.other, r.other)) return; const c: Ctx = { self: e.self, other: e.other, value: e.value, why: `${e.why} > rules[${i}]` }; if (r.if !== undefined && !this.ask(w, r.if, c)) return; this.watch.rule?.(`rules[${i}]`, w.tick); this.do(w, r.do, c); }); }
  }

  // ---- the tick ----------------------------------------------------------------------------------------------------------
  begin(seed: number): World { const w: World = { tick: 0, rng: new Rng(seed).s, next: 1, level: this.doc.start ?? Object.keys(this.doc.levels)[0], begun: 0, things: [], vars: structuredClone(this.doc.vars ?? {}), later: [], fired: [], said: [], over: null, go: null }; this.queue = []; this.load(w, w.level); return w; }
  private load(w: World, name: string) {
    const keep = w.things.filter((t) => t.tags.includes('keep') && !t.tags.includes('dead')), l = this.doc.levels[name]; w.level = name; w.begun = w.tick; w.things = keep; w.later = []; w.fired = []; w.go = null; const fixed = (p: Placing) => Array.isArray(p.at);
    for (const p of [...l.place.filter(fixed), ...l.place.filter((q) => !fixed(q))]) for (let i = 0; i < (p.count ?? 1); i++) { const b = this.blueprint(p.prefab); if ((b.tags ?? []).includes('keep') && keep.some((t) => t.prefab === p.prefab)) { const t = keep.find((q) => q.prefab === p.prefab)!; if (Array.isArray(p.at)) Object.assign(t.place, { x: p.at[0], z: p.at[1], px: p.at[0], pz: p.at[1] }); continue; }
      const scale = p.vary ? this.dice(w, (r) => r.range(...p.vary!)) : undefined, at = this.spot(w, p.at ?? 'random', { self: null, other: null, why: '' }, p.clear, ((b.body as any)?.radius ?? 0.3) * (scale ?? 1))!; this.make(w, p.prefab, at, `level ${name}`, { id: p.id && !p.count ? p.id : undefined, turn: p.turn ?? (p.vary ? this.dice(w, (r) => r.int(0, 3)) * 90 : undefined), with: p.with, scale }); }
    this.emit(w, 'start', null, null, `level ${name}`); this.settle(w);
  }
  step(w: World) {
    if (w.over) return; w.tick++; const T = w.tick, R = this.rate, live = this.alive(w), sec = (s: number) => Math.max(1, Math.round(s * R)); for (const t of w.things) { t.place.px = t.place.x; t.place.pz = t.place.z; }
    const due = w.later.filter((l) => l.tick <= T); if (due.length) { w.later = w.later.filter((l) => l.tick > T); for (const l of due) { const self = this.find(w, l.self), other = this.find(w, l.other); if (l.self && !self) continue; if (self?.tags.includes('dead') && l.why !== 'dead') continue; this.do(w, l.do, { self, other, why: `${l.why} > later` }); } }
    for (const t of live) { if (t.life && T >= t.life.end) this.remove(w, t, 'life'); if (t.spawner && T >= t.spawner.next) { t.spawner.next = T + sec(t.spawner.every); if (this.alive(w, t.spawner.prefab).filter((x) => x.prefab === t.spawner.prefab).length < t.spawner.max) this.make(w, t.spawner.prefab, [t.place.x, t.place.z], `${t.id} spawner`); } }
    // Brains choose, legs walk, bodies make room.
    for (const t of live) { if (!t.brain || t.tags.includes('dead')) continue; const b = this.doc.brains![t.brain.use], c: Ctx = { self: t, other: null, why: `${t.id} brain` }, s = b.states[t.brain.state], go = s.next?.find((n) => (n.after === undefined || T - t.brain.since >= sec(n.after)) && (n.if === undefined || this.ask(w, n.if, c))); if (go) { this.enter(w, t, go.to, `${t.id} brain`); continue; } if (s.chase !== undefined) { const o = this.ask(w, s.chase, c); t.move.to = o?.place ? { x: o.place.x, z: o.place.z } : null; } else if (s.roam && !t.move.to && T >= t.move.held) { const p = this.dice(w, (r) => [t.move.hx + r.range(-1, 1) * s.roam!, t.move.hz + r.range(-1, 1) * s.roam!, r.range(0.5, 2)]); t.move.to = { x: r3(p[0]), z: r3(p[1]) }; t.move.held = T + sec(p[2]); } }
    const edge = this.doc.levels[w.level].bounds;
    const posts = live.filter((t) => t.body?.solid && t.body.fixed);
    for (const t of live) {
      const m = t.move; if (!m || t.tags.includes('dead')) continue; if (!m.to) { m.way = null; continue; } if (T < m.held) continue; const s = m.speed / R;
      if (t.body?.solid && (!m.way || T >= m.plan || Math.hypot(m.way.x - t.place.x, m.way.z - t.place.z) <= s)) { m.plan = T + 8; const p = way(t.place, m.to, posts.filter((o) => o !== t).map((o): Post => ({ x: o.place.x, z: o.place.z, r: o.body.radius + t.body.radius })), edge); m.way = { x: r3(p.x), z: r3(p.z) }; }
      const go = t.body?.solid ? m.way! : m.to, dx = go.x - t.place.x, dz = go.z - t.place.z, d = Math.hypot(dx, dz); if (d > 0.01) t.place.turn = r3((Math.atan2(dx, dz) * 180) / Math.PI); t.place.x += d <= s ? dx : (dx / d) * s; t.place.z += d <= s ? dz : (dz / d) * s;
      if (Math.hypot(m.to.x - t.place.x, m.to.z - t.place.z) < 0.01) { m.to = m.way = null; this.emit(w, 'arrived', t, null, `${t.id} walk`); }
    }
    const solid = live.filter((t) => t.body?.solid && !t.tags.includes('dead')); for (const t of solid) { if (t.body.fixed) continue; for (const o of solid) { if (o === t || (!o.body.fixed && o.id < t.id)) continue; const need = t.body.radius + o.body.radius, dx = t.place.x - o.place.x, dz = t.place.z - o.place.z, d = Math.hypot(dx, dz) || 0.001; if (d >= need) continue; const k = (need - d) / d, share = o.body.fixed ? 1 : 0.5; t.place.x += (dx * k - dz * k * 0.6) * share; t.place.z += (dz * k + dx * k * 0.6) * share; if (!o.body.fixed) { o.place.x -= dx * k * share; o.place.z -= dz * k * share; } else if (t.move?.to && Math.hypot(t.move.to.x - o.place.x, t.move.to.z - o.place.z) < o.body.radius + 0.15) { t.move.to = null; this.emit(w, 'arrived', t, o, `${t.id} walk`); } } }
    for (const t of live) { if (!t.move && t.body?.fixed !== false) continue; const d = Math.hypot(t.place.x, t.place.z); if (d > edge) { t.place.x *= edge / d; t.place.z *= edge / d; if (t.move?.to && Math.hypot(t.move.to.x, t.move.to.z) > edge) t.move.to = null; } t.place.x = r3(t.place.x); t.place.z = r3(t.place.z); }
    for (const m of this.mods) for (const s of m.systems ?? []) s.run(w, this);
    for (const t of live) {
      if (t.tags.includes('dead') || !w.things.includes(t)) continue;
      if (t.touch) { const now = this.alive(w, t.touch.tag).filter((o) => o !== t && gap(t, o) < t.touch.radius).map((o) => o.id), was: string[] = t.touch.feels; t.touch.feels = now; for (const id of now) if (!was.includes(id)) this.emit(w, 'touch', t, this.find(w, id), `${t.id} touch`); for (const id of was) if (!now.includes(id)) this.emit(w, 'leave', t, this.find(w, id), `${t.id} touch`); }
      if (t.strike && T >= t.strike.next && T >= (t.move?.held ?? 0)) { const k = t.strike, o = this.alive(w, k.tag).filter((x) => x !== t && gap(t, x) < k.range + (x.body?.radius ?? 0)).sort((a, b) => gap(t, a) - gap(t, b))[0]; if (o) { k.next = T + sec(k.every); t.place.turn = r3(facing(t, o.place.x, o.place.z)); this.act(w, t, 'attack', Math.min(0.9, k.every), true); w.later.push({ tick: T + sec(k.wind), do: [{ if: `gap(self, other) < ${k.range + (o.body?.radius ?? 0) + 0.15}`, do: [{ damage: 'other', by: k.damage }] }], self: t.id, other: o.id, why: `${t.id} strike` }); } }
    }
    this.settle(w); (this.doc.rules ?? []).forEach((r, i) => { const name = `rules[${i}]`, go = (self: Thing | null) => { const c: Ctx = { self, other: null, why: name }; if (r.if !== undefined && !this.ask(w, r.if, c)) return; this.watch.rule?.(name, T); this.do(w, r.do, c); }; if (r.when !== undefined) { if (!w.fired.includes(i) && this.ask(w, r.when, { self: null, other: null })) { w.fired.push(i); go(null); } } else if (r.every !== undefined && (T - w.begun) % sec(r.every) === 0) { if (r.self) for (const t of this.alive(w, r.self)) go(t); else go(null); } }); this.settle(w);
    for (const t of w.things) if (t.look) { const l = t.look; if (l.act && T >= l.act.until) l.act = null; const walks = t.move && Math.hypot(t.place.x - t.place.px, t.place.z - t.place.pz) > 0.002, clip = l.act?.clip ?? l.clip ?? (walks ? 'walk' : 'idle'); if (clip !== l.shown) { l.shown = clip; if (!l.act) l.since = T; } }
    if (w.go && !w.over) this.load(w, w.go);
  }
  command(w: World, c: Command): string | null {
    if (w.over) return 'The game is over.'; const p = this.alive(w, 'player')[0]; if (!p) return 'The player is gone.'; const why = `command ${c.do}`;
    if (c.do === 'stop') { if (p.move) this.write(w, p, 'move.to', null, why); return null; }
    if (c.do === 'go') { if (!p.move) return 'The player cannot walk.'; const x = Number(c.x), z = Number(c.z), R = this.doc.levels[w.level].bounds; if (c.x === undefined || c.z === undefined || !Number.isFinite(x) || !Number.isFinite(z)) return 'go needs numbers x and z.'; if (Math.hypot(x, z) > R) return `${x}, ${z} is out of bounds; stay within ${R} blocks of the middle.`; this.write(w, p, 'move.to', { x, z }, why); return null; }
    const d = this.doc.commands![c.do], ctx: Ctx = { self: p, other: null, why }, dice = w.rng; for (const n of d.needs ?? []) if (!this.ask(w, n.if, ctx)) { w.rng = dice; return this.text(w, n.else, ctx); } this.do(w, d.do, ctx); this.settle(w); return null;
  }
  /** Things worth doing now, from hints. */
  options(w: World): Command[] {
    const p = this.alive(w, 'player')[0], out: Command[] = [], dice = w.rng; if (!p || w.over) return out; const c: Ctx = { self: p, other: null, why: '' }, R = this.doc.levels[w.level].bounds;
    for (const h of this.doc.hints ?? []) { if (h.do === 'go') { for (const t of this.alive(w, h.to).filter((t) => t !== p && Math.hypot(t.place.x, t.place.z) <= R && (h.if === undefined || this.ask(w, h.if, { ...c, it: t }))).sort((a, b) => gap(p, a) - gap(p, b))) out.push({ do: 'go', x: +t.place.x.toFixed(2), z: +t.place.z.toFixed(2) }); } else if ((h.if === undefined || this.ask(w, h.if, c)) && (this.doc.commands?.[h.do]?.needs ?? []).every((n) => this.ask(w, n.if, c))) out.push({ do: h.do }); } w.rng = dice; return out;
  }
  /** The world as a scene. Between ticks, walkers are drawn part way, so they glide. */
  view(w: World, t: number): SceneDoc {
    const d = this.doc, l = d.levels[w.level], part = Math.max(0, Math.min(1, t * this.rate - w.tick)), p = this.alive(w, 'player')[0], on = l.ground ? 'ground' : undefined, start = (tick: number) => tick / this.rate, xz = (q: Thing) => [q.place.px + (q.place.x - q.place.px) * (part || 1), q.place.pz + (q.place.z - q.place.pz) * (part || 1)];
    const actors: Actor[] = l.ground ? [{ id: 'ground', model: l.ground.model, ...(l.ground.scale ? { scale: l.ground.scale } : {}) }] : [];
    for (const q of w.things) { if (!q.look) continue; const [x, z] = xz(q), known = this.clips(q.look.model), clip = known.includes(q.look.shown) ? q.look.shown : known.includes('idle') ? 'idle' : 'rest'; actors.push({ id: q.id, model: q.look.model, at: [x, q.look.lift, z], turn: q.place.turn, scale: q.look.scale, clip: { keys: [[start(q.look.since), clip]] }, ...(q.look.team ? { team: q.look.team } : {}), ...(on ? { on } : {}) }); }
    const { lead = 0.5, ...cam } = d.camera ?? {}, c = p ? xz(p) : [0, 0]; if (!actors.length) actors.push({ id: 'nothing', model: Object.keys(d.models)[0] });
    return { voxel: 1, kind: 'scene', name: d.name, models: d.models, actors, mood: d.mood ?? 'day', size: d.size ?? [960, 540], camera: { turn: 32, tilt: 38, radius: Math.min(5, l.bounds * 0.95), target: [c[0] * lead, 0.9, c[1] * lead], ...cam } };
  }
  private clipNames = new Map<string, string[]>(); private clips(m: string) { let c = this.clipNames.get(m); if (!c) this.clipNames.set(m, (c = Object.keys(clipsOf(this.doc.models[m] as ModelDoc)))); return c; }
}
/** Wraps a game document as a Game, so every tool that plays, checks, films or shows games works on it. */
export function gameOf(doc: GameDoc, mods: Mod[] = []): Game<World> & { engine: Engine } {
  const e = new Engine(doc, mods);
  return { engine: e, name: doc.name, about: doc.about, rate: e.rate, commands: { go: 'Walk to x, z in blocks.', stop: 'Stand still.', ...Object.fromEntries(Object.entries(doc.commands ?? {}).map(([k, c]) => [k, c.about])) }, start: (seed) => e.begin(seed), command: (w, c) => e.command(w, c), step: (w) => e.step(w), view: (w, t) => e.view(w, t), over: (w) => (w.over ? w.over.how : null), options: (w) => e.options(w),
    tell(w) { const by: Record<string, unknown[]> = {}; for (const t of e.alive(w)) (by[t.prefab] ??= []).push({ at: [+t.place.x.toFixed(2), +t.place.z.toFixed(2)], ...(t.health ? { health: t.health.now } : {}), ...(t.brain ? { state: t.brain.state } : {}), ...(t.vars ? t.vars : {}) }); return { seconds: +(w.tick / e.rate).toFixed(1), level: w.level, ...(Object.keys(w.vars).length ? { vars: w.vars } : {}), hud: (doc.hud ?? []).map((h) => e.text(w, h)), said: w.said.slice(-3).map((s) => s.text), ...(w.over ? { over: w.over } : {}), things: Object.fromEntries(Object.entries(by).map(([k, l]) => [k, l.length > 8 ? { count: l.length, first: l.slice(0, 3) } : l])) }; } };
}
