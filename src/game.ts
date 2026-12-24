import { validateScene } from './core/validate.ts';
import { buildScene, frameAt, MOODS, type Scene } from './core/scene.ts';
import type { Issue, ModelDoc, SceneDoc } from './core/doc.ts';
import { hashText } from './core/rng.ts';

/**
 * A game is rules plus a view. The rules never touch graphics: state is plain JSON, time moves in fixed ticks, and the only way in is
 * `command`. A person clicking, a rival and an agent all play through the same door, so an agent can play, test and replay any game.
 */
export interface Command { do: string; [arg: string]: unknown }
export interface Game<S = any> {
  name: string;
  /** What the player is trying to do, and what each command takes. Shown to agents before they play. */
  about: string; commands: Record<string, string>;
  /** Ticks each second. */
  rate: number;
  start(seed: number): S;
  /** Do it and return null, or return why it cannot be done. Must not change the state when it refuses. */
  command(s: S, c: Command): string | null;
  step(s: S): void;
  /** The state as a scene. `t` is seconds of play. */
  view(s: S, t: number): SceneDoc;
  /** What matters now, in a few plain fields. */
  tell(s: S): Record<string, unknown>;
  /** Commands worth trying now. */
  options?(s: S): Command[];
  over?(s: S): string | null;
}
export interface Order extends Command { /** Tick to do it on; left out, it follows the one before. */ at?: number }
export interface Playthrough<S = any> { state: S; tick: number; over: string | null; log: { tick: number; command: Command; refused?: string }[]; /** Same seed and orders always give the same one. */ print: string }

/** Plays a script of orders from a seed. This is a test, a replay and an agent's turn, all in one. */
export function play<S>(g: Game<S>, o: { seed?: number; orders?: Order[]; ticks?: number; from?: { state: S; tick: number }; watch?: (s: S, tick: number) => void } = {}): Playthrough<S> {
  const s = o.from ? structuredClone(o.from.state) : g.start(o.seed ?? 1), log: Playthrough<S>['log'] = []; let tick = o.from?.tick ?? 0, i = 0, last = tick; const end = tick + (o.ticks ?? 0), orders = (o.orders ?? []).map((q) => ({ ...q, at: (last = q.at ?? last) }));
  const give = () => { while (i < orders.length && orders[i].at <= tick) { const { at: _at, ...c } = orders[i++], no = g.commands[c.do] ? g.command(s, c) : `There is no command "${c.do}". Commands: ${Object.keys(g.commands).join(', ')}.`; log.push({ tick, command: c, ...(no ? { refused: no } : {}) }); } };
  give(); while (tick < end && !g.over?.(s)) { g.step(s); tick++; o.watch?.(s, tick); give(); }
  return { state: s, tick, over: g.over?.(s) ?? null, log, print: hashText(JSON.stringify(s)).toString(16).padStart(8, '0') };
}
/** Draws a game's view quickly, frame after frame: models are compiled once. */
export function viewer<S>(g: Game<S>): (s: S, t: number) => { scene: Scene; frame: ReturnType<typeof frameAt> } {
  return (s, t) => { const scene = buildScene(g.view(s, t)); return { scene, frame: frameAt(scene, t) }; };
}
/** Looks for the ways a game breaks its promises: hidden randomness, state that cannot be saved, a refusal that still changes things. */
export function checkGame<S>(g: Game<S>, o: { seeds?: number; ticks?: number } = {}): { ok: boolean; issues: Issue[]; played: { seed: number; tick: number; over: string | null }[] } {
  const issues: Issue[] = [], played: { seed: number; tick: number; over: string | null }[] = [], err = (code: string, path: string, message: string, fix: string) => { if (!issues.some((i) => i.code === code && i.path === path)) issues.push({ level: 'error', code, path, message, fix }); };
  for (let seed = 1; seed <= (o.seeds ?? 5); seed++) {
    let n = seed; const run = () => { n = seed; const s = g.start(seed); let t = 0; for (; t < (o.ticks ?? 1200) && !g.over?.(s); t++) {
      if (t % 10 === 0) { const all = g.options?.(s) ?? []; n = Math.imul(n, 1103515245) + 12345; const c = all.length ? all[(n >>> 16) % all.length] : null, before = c ? JSON.stringify(s) : ''; if (c) { const no = g.command(s, c); if (no && JSON.stringify(s) !== before) err('REFUSED_BUT_CHANGED', `command.${c.do}`, `refused with "${no}" but still changed the state.`, 'Check everything before changing anything.'); if (no) err('BAD_OPTION', `options.${c.do}`, `offered ${JSON.stringify(c)}, then refused it: "${no}".`, 'Offer only what command would accept.'); } }
      g.step(s); if (t % 200 === 0) { if (JSON.stringify(JSON.parse(JSON.stringify(s))) !== JSON.stringify(structuredClone(s))) err('NOT_PLAIN', 'start', 'the state does not survive being saved as JSON.', 'Keep only plain objects, lists, numbers, text and true or false.'); const v = g.view(s, t / g.rate), bad = validateScene(v, v.models as Record<string, ModelDoc>, Object.keys(MOODS)); if (bad.length) issues.push(...bad.map((b) => ({ ...b, path: `view.${b.path}` })).filter((b) => !issues.some((i) => i.path === b.path && i.code === b.code))); }
    } return [JSON.stringify(s), t] as const; };
    const [a, t] = run(), [b] = run(); if (a !== b) err('NOT_REPEATABLE', 'step', `seed ${seed} played the same way twice and ended differently.`, 'Use Rng with its state kept in the game state. Never use Math.random, Date or performance.now in the rules.'); played.push({ seed, tick: t, over: g.over?.(JSON.parse(a)) ?? null });
  }
  return { ok: !issues.length, issues, played };
}
