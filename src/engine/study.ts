import { play, type Order } from '../game.ts';
import type { GameDoc } from './project.ts';
import { ACTS, COMPONENTS, EVENTS } from './project.ts';
import { CALLS, NAMES } from './expr.ts';
import { gameOf, type Mod, type Thing } from './world.ts';

export type Bot = 'hints' | 'random' | 'idle';
/** Lets a stand-in play: `hints` takes the first hint each time, `random` any of them, `idle` nothing. */
export function botPlay(g: ReturnType<typeof gameOf>, seed: number, bot: Bot, ticks: number) {
  const w = g.start(seed); let n = seed, commands = 0; for (let t = 0; t < ticks && !w.over; t++) { if (bot !== 'idle' && t % 5 === 0) { const o = g.options!(w); n = (Math.imul(n, 1103515245) + 12345) | 0; const c = bot === 'hints' ? o[0] : o[(n >>> 16) % Math.max(1, o.length)]; if (c) { g.command(w, c); commands++; } } g.step(w); } return { w, commands };
}
/** Plays many games and says how they went: how often each stand-in wins, how long it takes, and which rules never did anything. */
export function playtest(doc: GameDoc, o: { games?: number; seconds?: number; mods?: Mod[] } = {}) {
  const g = gameOf(doc, o.mods), rules: Record<string, number> = Object.fromEntries((doc.rules ?? []).map((_, i) => [`rules[${i}]`, 0])), events: Record<string, number> = {}, states = new Set<string>(), n = o.games ?? 20, ticks = (o.seconds ?? 300) * g.rate, bots: Record<string, unknown> = {}, began = performance.now(); let steps = 0;
  g.engine.watch = { rule: (r) => { rules[r]++; }, event: (e) => { events[e.on] = (events[e.on] ?? 0) + 1; }, wrote: (w) => { if (w.path === 'brain.state') states.add(`${w.id.replace(/-\d+$/, '')}.${w.to}`); } };
  for (const bot of ['hints', 'random', 'idle'] as Bot[]) { const runs = Array.from({ length: n }, (_, i) => { const r = botPlay(g, i + 1, bot, ticks); steps += r.w.tick; return { over: r.w.over?.how ?? 'unfinished', seconds: r.w.tick / g.rate, text: r.w.over?.text }; }), times = runs.map((r) => r.seconds).sort((a, b) => a - b), ends: Record<string, number> = {}; for (const r of runs) if (r.text) ends[r.text] = (ends[r.text] ?? 0) + 1; bots[bot] = { won: runs.filter((r) => r.over === 'won').length, lost: runs.filter((r) => r.over === 'lost').length, unfinished: runs.filter((r) => r.over === 'unfinished').length, medianSeconds: times[times.length >> 1], endings: ends }; }
  const b = bots as Record<Bot, { won: number; unfinished: number }>, notes: string[] = []; if (b.idle.won) notes.push(`Doing nothing wins ${b.idle.won} of ${n} games.`); if (!b.hints.won) notes.push('Following the hints never wins. Either the game is too hard or the hints are wrong.'); else if (b.hints.won === n && b.random.won === n) notes.push('Even random play always wins. It may be too easy.'); for (const [k, v] of Object.entries(rules)) if (!v) notes.push(`${k} never fired${doc.rules![+k.slice(6, -1)].note ? ` (${doc.rules![+k.slice(6, -1)].note})` : ''}.`); if (b.hints.unfinished || b.idle.unfinished) notes.push('Some games never end. Give every game a way to lose, such as time running out.');
  return { games: n, bots, rules, events, notes, ticksPerSecond: Math.round((steps / (performance.now() - began)) * 1000) };
}
/** Why is it like this? Plays the same orders again and keeps every change to one thing, each with the chain of causes behind it. */
export function why(doc: GameDoc, o: { thing: string; path?: string; seed?: number; orders?: Order[]; ticks: number; bot?: Bot; mods?: Mod[] }) {
  const g = gameOf(doc, o.mods), all: { tick: number; id: string; path: string; from: unknown; to: unknown; why: string }[] = []; g.engine.watch = { wrote: (w) => { if ((w.id === o.thing || w.id.replace(/-\d+$/, '') === o.thing) && (!o.path || w.path === o.path || w.path.startsWith(`${o.path}.`))) all.push(structuredClone(w)); } };
  const state = o.bot ? botPlay(g, o.seed ?? 1, o.bot, o.ticks).w : play(g, { seed: o.seed, orders: o.orders, ticks: o.ticks }).state, now = state.things.filter((t) => t.id === o.thing || t.prefab === o.thing); return { changes: all.length, last: all.slice(-30), now: o.thing === 'game' ? state.vars : now.length > 6 ? now.slice(0, 6) : now, ids: now.length || o.thing === 'game' ? undefined : [...new Set(state.things.map((t) => t.id))].slice(0, 40) };
}
export const inspect = (things: Thing[], pick?: string) => (pick ? things : things.map((t) => ({ id: t.id, tags: t.tags, has: Object.keys(t).filter((k) => !['id', 'prefab', 'tags'].includes(k)) })));
/** Changes one value deep in a document: "prefabs.moth.move.speed" to 2. Used to try an idea without editing the file. */
export function withChange(doc: GameDoc, changes: Record<string, unknown>): GameDoc { const d = structuredClone(doc) as any; for (const [path, v] of Object.entries(changes)) { const keys = path.replace(/\[(\d+)\]/g, '.$1').split('.'); if (keys.some((k) => ['__proto__', 'constructor', 'prototype'].includes(k))) throw new Error(`${path} cannot be changed.`); let o = d; for (const k of keys.slice(0, -1)) { if (o[k] === undefined || o[k] === null || typeof o[k] !== 'object') throw new Error(`${path}: there is no "${k}" here. It has: ${Object.keys(o).slice(0, 20).join(', ')}.`); o = o[k]; } if (typeof o !== 'object') throw new Error(`${path} does not lead anywhere.`); o[keys[keys.length - 1]] = v; } return d; }
/** The engine describing itself, written from the same tables that check documents, so it is never out of date. */
export function reference(): string {
  const t = (a: string, b: string) => `- \`${a}\`: ${b}`; return ['# Reference', '', '## Components', ...Object.entries(COMPONENTS).flatMap(([k, c]) => ['', `**${k}**: ${c.about}`, ...Object.entries(c.fields).filter(([, f]) => !f.own).map(([n, f]) => `  - \`${n}\` (${f.kind}, ${JSON.stringify(f.or)})${f.about ? `: ${f.about}` : ''}`)]), '', '## Events', ...Object.entries(EVENTS).map(([k, v]) => t(k, v)), '', '## Actions', ...Object.entries(ACTS).map(([k, a]) => t(k, `${a.about}${a.may ? `. Beside it: ${Object.keys(a.may).join(', ')}` : ''}`)), '', '## Expressions', '', 'Names:', ...Object.entries(NAMES).map(([k, v]) => t(k, v)), '', 'Functions:', ...Object.values(CALLS).map((c) => `- ${c[0]}`), '', 'Operators: `+ - * / % == != < <= > >= && || ! ?:`'].join('\n');
}
