import { near } from '../core/validate.ts';

/**
 * The small language used inside game documents: `self.vars.embers < 3 && gap(self, player) < 2`. It can only read, it has no loops,
 * and it is parsed here rather than handed to JavaScript, so a game from a stranger is safe to run.
 */
export type Value = any;
export interface Scope { /** Reads self, other, it, player, game, value. */ get(name: string): Value; call(name: string, args: Node[], scope: Scope): Value }
export type Node = { k: 'lit'; v: Value } | { k: 'name'; v: string; at: number } | { k: 'dot'; of: Node; v: string; at: number } | { k: 'call'; v: string; args: Node[]; at: number } | { k: 'un'; op: string; a: Node } | { k: 'bin'; op: string; a: Node; b: Node } | { k: 'if'; c: Node; a: Node; b: Node };
export class ExprError extends Error { at: number; constructor(m: string, at: number) { super(m); this.at = at; } }

const LEVEL: Record<string, number> = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '<=': 4, '>': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6, '%': 6 };
const cache = new Map<string, Node>();
export function parse(src: string): Node {
  const old = cache.get(src); if (old) return old;
  const toks: { t: string; v: string; at: number }[] = [], re = /\s*(?:(\d+(?:\.\d+)?|\.\d+)|([A-Za-z_]\w*)|'([^']*)'|(\|\||&&|==|!=|<=|>=|[-+*/%<>!?:().,]))/y; let i = 0, p = 0, deep = 0;
  while (src.slice(i).trim()) { re.lastIndex = i; const m = re.exec(src); if (!m) throw new ExprError(`cannot read "${src.slice(i).trim().slice(0, 12)}" in "${src}"`, i); toks.push({ t: m[1] !== undefined ? 'num' : m[2] !== undefined ? 'id' : m[3] !== undefined ? 'str' : 'op', v: m[1] ?? m[2] ?? m[3] ?? m[4], at: i }); i = re.lastIndex; }
  const is = (v: string) => toks[p]?.t === 'op' && toks[p].v === v, want = (v: string) => { if (!is(v)) throw new ExprError(`expected "${v}" ${toks[p] ? `before "${toks[p].v}"` : 'at the end'} in "${src}"`, toks[p]?.at ?? src.length); p++; };
  const atom = (): Node => {
    const t = toks[p++]; if (!t) throw new ExprError(`"${src}" stops too early`, src.length); let n: Node;
    if (t.t === 'num') n = { k: 'lit', v: +t.v }; else if (t.t === 'str') n = { k: 'lit', v: t.v };
    else if (t.t === 'id') { if (t.v === 'true' || t.v === 'false') n = { k: 'lit', v: t.v === 'true' }; else if (t.v === 'null') n = { k: 'lit', v: null }; else if (is('(')) { p++; const args: Node[] = []; while (!is(')')) { args.push(whole()); if (!is(')')) want(','); } p++; n = { k: 'call', v: t.v, args, at: t.at }; } else n = { k: 'name', v: t.v, at: t.at }; }
    else if (t.v === '(') { n = whole(); want(')'); } else if (t.v === '-' || t.v === '!') return { k: 'un', op: t.v, a: atom() }; else throw new ExprError(`did not expect "${t.v}" in "${src}"`, t.at);
    while (is('.')) { p++; const f = toks[p++]; if (f?.t !== 'id') throw new ExprError(`expected a name after "." in "${src}"`, f?.at ?? src.length); n = { k: 'dot', of: n, v: f.v, at: f.at }; } return n;
  };
  const climb = (min: number): Node => { let a = atom(); for (; ;) { const t = toks[p], l = t?.t === 'op' ? LEVEL[t.v] ?? 0 : 0; if (!l || l < min) return a; p++; a = { k: 'bin', op: t.v, a, b: climb(l + 1) }; } };
  const whole = (): Node => { if (++deep > 200) throw new ExprError('is nested too deeply', 0); const c = climb(1); let r = c; if (is('?')) { p++; const a = whole(); want(':'); r = { k: 'if', c, a, b: whole() }; } deep--; return r; };
  const n = whole(); if (p < toks.length) throw new ExprError(`did not expect "${toks[p].v}" in "${src}"`, toks[p].at); if (cache.size > 5000) cache.clear(); cache.set(src, n); return n;
}
/** A missing thing reads as null, and null is never more or less than anything, so a rule about a gone creature simply does not fire. */
export function run(n: Node, s: Scope): Value {
  switch (n.k) {
    case 'lit': return n.v; case 'name': return s.get(n.v);
    case 'dot': { const o = run(n.of, s); return o !== null && typeof o === 'object' && Object.hasOwn(o, n.v) ? o[n.v] ?? null : null; }
    case 'call': return s.call(n.v, n.args, s); case 'un': { const a = run(n.a, s); return n.op === '!' ? !a : -a; } case 'if': return run(run(n.c, s) ? n.a : n.b, s);
    case 'bin': {
      if (n.op === '&&') return run(n.a, s) && run(n.b, s); if (n.op === '||') return run(n.a, s) || run(n.b, s); const a = run(n.a, s), b = run(n.b, s);
      if (n.op === '==') return same(a, b); if (n.op === '!=') return !same(a, b); if (n.op === '+' && (typeof a === 'string' || typeof b === 'string')) return `${a ?? ''}${b ?? ''}`;
      if ('<=>='.includes(n.op) && (a === null || b === null)) return false; switch (n.op) { case '<': return a < b; case '<=': return a <= b; case '>': return a > b; case '>=': return a >= b; case '+': return a + b; case '-': return a - b; case '*': return a * b; case '/': return b ? a / b : 0; default: return b ? a % b : 0; }
    }
  }
}
const same = (a: Value, b: Value) => a === b || (a !== null && b !== null && typeof a === 'object' && typeof b === 'object' && a.id !== undefined && a.id === b.id);
/** Words in {braces} are worked out; the rest is kept as written. */
export const fill = (text: string, ask: (e: string) => Value) => text.replace(/\{([^}]+)\}/g, (_, e) => { const v = ask(e); return typeof v === 'number' ? `${+v.toFixed(2)}` : String(v ?? ''); });

export const NAMES: Record<string, string> = { self: 'the one it is about', other: 'the other one in the event', it: 'the one being looked at inside each, count, nearest', player: 'the first living thing tagged player', game: 'game.time, game.level, game.vars', value: 'the number an event carries' };
export const CALLS: Record<string, [string, number, number]> = {
  count: ["count('tag', test?): how many living things have a tag; the test may use `it`", 1, 2], nearest: ["nearest('tag', test?): the closest one to self", 1, 2], gap: ['gap(a, b): blocks between two things', 2, 2], has: ["has(a, 'tag')", 2, 2],
  rand: ['rand(a, b): a random number', 2, 2], chance: ['chance(p): true that often', 1, 1], min: ['min(a, b)', 2, 2], max: ['max(a, b)', 2, 2], floor: ['floor(a)', 1, 1], round: ['round(a)', 1, 1], abs: ['abs(a)', 1, 1],
};
/** Finds wrong names before the game runs. `fields` answers whether a path on a thing exists, or how to fix it. */
export function lint(src: unknown, fields: (path: string[], root: string) => string | null, extra: string[] = []): string[] {
  if (typeof src !== 'string') return typeof src === 'number' || typeof src === 'boolean' || src === null ? [] : [`needs an expression, got ${JSON.stringify(src)}.`]; const out: string[] = []; let tree: Node; try { tree = parse(src); } catch (e) { return [`${(e as Error).message}.`]; }
  const names = [...Object.keys(NAMES), ...extra], walk = (n: Node, path: string[] = []): void => {
    if (n.k === 'name') { if (!names.includes(n.v)) out.push(`does not know "${n.v}" in "${src}". ${near(n.v, names)} Text goes in 'quotes'.`); else { const bad = path.length ? fields(path, n.v) : null; if (bad) out.push(`${bad} In "${src}".`); } }
    else if (n.k === 'dot') walk(n.of, [n.v, ...path]); else if (n.k === 'call') { const c = CALLS[n.v]; if (!c) out.push(`has no function "${n.v}". ${near(n.v, Object.keys(CALLS))}`); else if (n.args.length < c[1] || n.args.length > c[2]) out.push(`${n.v} is used as ${c[0]}.`); if (n.v === 'nearest' && path.length) { const bad = fields(path, 'it'); if (bad) out.push(bad); } n.args.forEach((a) => walk(a)); }
    else if (n.k === 'un') walk(n.a); else if (n.k === 'bin') { walk(n.a); walk(n.b); } else if (n.k === 'if') { walk(n.c); walk(n.a); walk(n.b); }
  }; walk(tree); return out;
}
