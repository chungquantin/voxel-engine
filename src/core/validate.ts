import { STYLE_NAMES } from './paint.ts';
import { isHex } from './color.ts';
import { RIGS, clipsOf } from './clips.ts';
import { EASE_NAMES, isKeys } from './track.ts';
import type { Issue, ModelDoc, SceneDoc } from './doc.ts';

type Any = Record<string, any>;
/** What each shape needs and may have, so a typing mistake is caught by name instead of drawing something odd. */
export const SHAPES: Record<string, { need: string[]; may: string[] }> = {
  box: { need: ['at', 'size', 'paint'], may: ['round', 'cap'] }, disc: { need: ['at', 'r', 'paint'], may: ['r2', 'h', 'hole', 'axis'] }, ball: { need: ['at', 'r', 'paint'], may: [] },
  line: { need: ['from', 'to', 'paint'], may: ['thick'] }, stamp: { need: ['at', 'rows', 'key'], may: ['face', 'deep'] }, terrain: { need: ['at', 'size', 'base', 'paint'], may: ['hills', 'wave', 'seed', 'top', 'island'] }, cells: { need: ['colors', 'runs'], may: ['glows', 'teams'] },
};
const COMMON = ['shape', 'paint', 'mode', 'mirror'];
const VEC = new Set(['at', 'size', 'from', 'to']), WHOLE = new Set(['r', 'r2', 'hole', 'wave']);

function far(a: string, b: string) { const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const o = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = o; } } return d[b.length]; }
/** "Did you mean" for names, or the list when nothing is close. */
export function near(name: unknown, names: Iterable<string>): string {
  const all = [...names]; if (!all.length) return 'There are none.';
  const best = all.map((n) => [far(String(name).toLowerCase(), n.toLowerCase()), n] as const).sort((a, b) => a[0] - b[0])[0];
  return best[0] <= Math.max(2, best[1].length / 3) ? `Did you mean "${best[1]}"?` : `Use one of: ${all.slice(0, 24).join(', ')}.`;
}

class Notes {
  list: Issue[] = [];
  err(path: string, code: string, message: string, fix?: string) { this.list.push({ level: 'error', code, path, message, ...(fix ? { fix } : {}) }); }
  num(v: unknown, path: string, whole = false) { if (typeof v !== 'number' || !Number.isFinite(v)) { this.err(path, 'NOT_A_NUMBER', `needs a number, got ${JSON.stringify(v)}.`); return false; } if (whole && !Number.isInteger(v)) { this.err(path, 'NOT_WHOLE', `needs a whole number of voxels, got ${v}.`); return false; } return true; }
  vec(v: unknown, path: string, n = 3, whole = false) { if (!Array.isArray(v) || v.length !== n) return this.err(path, 'NOT_A_VECTOR', `needs ${n} numbers in a list, got ${JSON.stringify(v)}.`); v.forEach((x, i) => this.num(x, `${path}[${i}]`, whole)); }
  known(o: Any, names: string[], path: string) { if (!o || typeof o !== 'object' || Array.isArray(o)) return this.err(path, 'NOT_AN_OBJECT', `needs named fields, got ${JSON.stringify(o)}.`); for (const k of Object.keys(o)) if (!names.includes(k)) this.err(`${path}.${k}`, 'UNKNOWN_FIELD', `"${k}" is not a field here.`, near(k, names)); }
  keys(v: any, path: string, one: (x: any, p: string) => void) {
    if (!Array.isArray(v) || !v.length) return this.err(path, 'BAD_KEYS', 'needs at least one [time, value] key.');
    let last = -Infinity; v.forEach((k, i) => { const p = `${path}[${i}]`; if (!Array.isArray(k) || k.length < 2) return this.err(p, 'BAD_KEYS', 'a key is [time, value] or [time, value, ease].'); if (this.num(k[0], `${p}[0]`)) { if (k[0] < last) this.err(p, 'KEY_ORDER', `time ${k[0]} comes after ${last}; keys must go forward.`); last = k[0]; } one(k[1], `${p}[1]`); if (k[2] !== undefined && !EASE_NAMES.includes(k[2])) this.err(`${p}[2]`, 'UNKNOWN_EASE', `no ease called "${k[2]}".`, near(k[2], EASE_NAMES)); });
  }
  track(v: any, path: string, one: (x: any, p: string) => void) { if (v === undefined) return; if (isKeys(v)) this.keys(v.keys, `${path}.keys`, one); else one(v, path); }
}

/** Documents come from anyone, so a shape nobody thought of becomes an issue too, never a crash. */
function guard(path: string, f: (n: Notes) => Issue[]): Issue[] { const n = new Notes(); try { return f(n); } catch (e) { n.err(path, 'MALFORMED', `cannot be read: ${(e as Error).message}.`, 'Compare it with the examples in the guide.'); return n.list; } }
export const validateModel = (d: ModelDoc, at = ''): Issue[] => guard(at, (n) => model(n, d, at));
export const validateScene = (d: SceneDoc, models: Record<string, ModelDoc>, moods: string[]): Issue[] => guard('scene', (n) => sceneIssues(n, d, models, moods));
function model(n: Notes, d: ModelDoc, at: string): Issue[] {
  const p = (s: string) => (at ? `${at}.${s}` : s), x = d as Any;
  if (!x || typeof x !== 'object') { n.err(at, 'NOT_A_MODEL', 'is not a model document.'); return n.list; }
  if (x.voxel !== 1) n.err(p('voxel'), 'VERSION', `needs "voxel": 1, got ${JSON.stringify(x.voxel)}.`); if (x.kind !== 'model') n.err(p('kind'), 'KIND', `needs "kind": "model", got ${JSON.stringify(x.kind)}.`);
  if (typeof x.name !== 'string' || !x.name) n.err(p('name'), 'NO_NAME', 'needs a name.');
  n.known(x, ['voxel', 'kind', 'name', 'note', 'unit', 'paints', 'parts', 'rig', 'clips', 'rules'], at || 'model'); if (x.unit !== undefined && n.num(x.unit, p('unit')) && x.unit <= 0) n.err(p('unit'), 'BAD_UNIT', 'must be above 0.');
  if (x.rig !== undefined && !(x.rig in RIGS)) n.err(p('rig'), 'UNKNOWN_RIG', `no rig called "${x.rig}".`, near(x.rig, Object.keys(RIGS)));
  for (const [k, v] of Object.entries((x.paints ?? {}) as Any)) {
    const q = p(`paints.${k}`); if (typeof v === 'string') { if (!isHex(v)) n.err(q, 'BAD_COLOR', `"${v}" is not a #rrggbb color.`); continue; }
    n.known(v, ['ramp', 'style', 'seed', 'grain', 'glow', 'team'], q); if (!v.ramp?.length && !v.team) n.err(`${q}.ramp`, 'NO_RAMP', 'needs at least one color.'); v.ramp?.forEach?.((c: unknown, i: number) => { if (!isHex(c)) n.err(`${q}.ramp[${i}]`, 'BAD_COLOR', `${JSON.stringify(c)} is not a #rrggbb color.`); });
    if (v.style !== undefined && !STYLE_NAMES.includes(v.style)) n.err(`${q}.style`, 'UNKNOWN_STYLE', `no style called "${v.style}".`, near(v.style, STYLE_NAMES));
  }
  const paints = Object.keys(x.paints ?? {}), paint = (v: unknown, q: string) => { if (!isHex(v) && !paints.includes(v as string)) n.err(q, 'UNKNOWN_PAINT', `no paint called ${JSON.stringify(v)}.`, near(v, paints)); };
  if (!Array.isArray(x.parts) || !x.parts.length) { n.err(p('parts'), 'NO_PARTS', 'needs at least one part.'); return n.list; }
  const names: string[] = x.parts.map((q: Any) => q?.name);
  x.parts.forEach((part: Any, i: number) => {
    const q = p(`parts[${i}]`); if (!part || typeof part.name !== 'string' || !part.name) return n.err(`${q}.name`, 'NO_NAME', 'a part needs a name.');
    n.known(part, ['name', 'pivot', 'parent', 'shapes', 'mirrorOf'], q); if (part.name === 'root') n.err(`${q}.name`, 'RESERVED', '"root" means the whole model; pick another name.');
    if (names.indexOf(part.name) !== i) n.err(`${q}.name`, 'SAME_NAME', `two parts are called "${part.name}".`); if (part.pivot !== undefined) n.vec(part.pivot, `${q}.pivot`);
    if (part.parent !== undefined) { if (!names.includes(part.parent)) n.err(`${q}.parent`, 'UNKNOWN_PART', `no part called "${part.parent}".`, near(part.parent, names)); else { let c: string | undefined = part.name, k = 0; while (c && k++ <= names.length) c = x.parts[names.indexOf(c)]?.parent; if (c) n.err(`${q}.parent`, 'LOOP', `"${part.name}" ends up as its own parent.`); } }
    if (part.mirrorOf !== undefined) { const o = x.parts[names.indexOf(part.mirrorOf)]; if (!o) n.err(`${q}.mirrorOf`, 'UNKNOWN_PART', `no part called "${part.mirrorOf}".`, near(part.mirrorOf, names)); else if (o.mirrorOf) n.err(`${q}.mirrorOf`, 'MIRROR_OF_MIRROR', `"${part.mirrorOf}" is itself a mirror. Point at the original.`); return; }
    if (!Array.isArray(part.shapes)) return n.err(`${q}.shapes`, 'NO_SHAPES', 'needs a list of shapes, or mirrorOf.');
    part.shapes.forEach((s: Any, j: number) => {
      const r = `${q}.shapes[${j}]`, spec = SHAPES[s?.shape]; if (!spec) return n.err(`${r}.shape`, 'UNKNOWN_SHAPE', `no shape called ${JSON.stringify(s?.shape)}.`, near(s?.shape, Object.keys(SHAPES)));
      n.known(s, [...COMMON, ...spec.need, ...spec.may], r); if (s.mode !== undefined && !['add', 'cut', 'tint'].includes(s.mode)) n.err(`${r}.mode`, 'UNKNOWN_MODE', `no mode called "${s.mode}".`, near(s.mode, ['add', 'cut', 'tint']));
      for (const k of spec.need) if (s[k] === undefined && !(k === 'paint' && s.mode === 'cut')) n.err(`${r}.${k}`, 'MISSING', `a ${s.shape} needs "${k}".`);
      for (const k of VEC) if (s[k] !== undefined) n.vec(s[k], `${r}.${k}`, s.shape === 'terrain' && k === 'size' ? 2 : 3, true); for (const k of WHOLE) if (typeof s[k] !== 'object' && s[k] !== undefined) n.num(s[k], `${r}.${k}`); for (const k of ['h', 'thick', 'base', 'hills', 'deep']) if (s[k] !== undefined) n.num(s[k], `${r}.${k}`, true); if (Array.isArray(s.r)) n.vec(s.r, `${r}.r`);
      if (s.paint !== undefined && s.mode !== 'cut') paint(s.paint, `${r}.paint`); if (s.top !== undefined) paint(s.top, `${r}.top`);
      if (s.shape === 'stamp' && Array.isArray(s.rows) && s.key) { const used = new Set(s.rows.join('')); for (const ch of used) if (ch !== '.' && ch !== ' ' && !(ch in s.key)) n.err(`${r}.key`, 'UNKNOWN_LETTER', `rows use "${ch}" but key does not say what it is.`); for (const [ch, v] of Object.entries(s.key)) paint(v, `${r}.key.${ch}`); }
      if (s.shape === 'cells') { s.colors?.forEach?.((c: unknown, k: number) => { if (!isHex(c)) n.err(`${r}.colors[${k}]`, 'BAD_COLOR', `${JSON.stringify(c)} is not a #rrggbb color.`); }); if (!Array.isArray(s.runs) || s.runs.length % 5) n.err(`${r}.runs`, 'BAD_RUNS', 'needs five numbers per run: x, y, z, length, color.'); }
    });
  });
  for (const [k, c] of Object.entries((x.clips ?? {}) as Any)) {
    const q = p(`clips.${k}`), rig = Object.keys(RIGS[x.rig as keyof typeof RIGS] ?? {}); n.known(c, ['length', 'loop', 'like', 'tracks'], q); if (c.like !== undefined && !rig.includes(c.like)) n.err(`${q}.like`, 'UNKNOWN_CLIP', `the rig has no clip called "${c.like}".`, near(c.like, rig));
    if (!(c.like !== undefined && c.length === undefined) && !(n.num(c?.length, `${q}.length`) && c.length > 0)) { if (c?.length <= 0) n.err(`${q}.length`, 'BAD_LENGTH', 'must be above 0.'); continue; }
    for (const [part, t] of Object.entries((c.tracks ?? {}) as Any)) { if (part !== 'root' && !names.includes(part)) n.err(`${q}.tracks.${part}`, 'UNKNOWN_PART', `no part called "${part}".`, near(part, names)); n.known(t, ['rot', 'move', 'scale'], `${q}.tracks.${part}`); for (const ch of ['rot', 'move', 'scale']) if (t[ch] !== undefined) n.keys(t[ch], `${q}.tracks.${part}.${ch}`, (v, r) => n.vec(v, r)); }
  }
  return n.list;
}

export const ACTOR_FIELDS = ['id', 'model', 'at', 'turn', 'scale', 'team', 'clip', 'speed', 'on', 'hold', 'during', 'scatter'];
/** `models` are the loaded ones, by the names the scene uses. */
function sceneIssues(n: Notes, d: SceneDoc, models: Record<string, ModelDoc>, moods: string[]): Issue[] {
  const x = d as Any;
  if (x.voxel !== 1) n.err('voxel', 'VERSION', `needs "voxel": 1, got ${JSON.stringify(x.voxel)}.`); n.known(x, ['voxel', 'kind', 'name', 'note', 'models', 'actors', 'camera', 'mood', 'size', 'length', 'fps', 'rooms'], 'scene'); if (x.rooms !== undefined) { if (!Array.isArray(x.rooms)) n.err('rooms', 'NOT_A_LIST', 'needs a list of boxes [x0, y0, z0, x1, y1, z1].'); else x.rooms.forEach((r: any, i: number) => { if (!Array.isArray(r) || r.length !== 6 || !r.every(Number.isFinite) || r[3] <= r[0] || r[4] <= r[1] || r[5] <= r[2]) n.err(`rooms[${i}]`, 'BAD_ROOM', 'needs [x0, y0, z0, x1, y1, z1] in blocks, the low corner first.'); }); }
  if (typeof x.name !== 'string' || !x.name) n.err('name', 'NO_NAME', 'needs a name.'); if (!Array.isArray(x.actors) || !x.actors.length) { n.err('actors', 'NO_ACTORS', 'needs at least one actor.'); return n.list; }
  if (x.mood && typeof x.mood === 'object') { n.known(x.mood, ['base', 'sun', 'power', 'from', 'sky', 'earth', 'fill', 'back', 'lamps', 'fog', 'shade', 'wet', 'haze', 'expose'], 'mood'); for (const k of ['shade', 'wet', 'haze'] as const) { const v = x.mood[k]; if (v !== undefined && !(v >= 0 && v <= 1)) n.err(`mood.${k}`, 'OUT_OF_RANGE', 'must be from 0 to 1.'); } }
  const mood = typeof x.mood === 'string' ? x.mood : x.mood?.base; if (mood !== undefined && !moods.includes(mood)) n.err('mood', 'UNKNOWN_MOOD', `no mood called "${mood}".`, near(mood, moods));
  if (x.size !== undefined) n.vec(x.size, 'size', 2, true); if (x.length !== undefined && n.num(x.length, 'length') && x.length <= 0) n.err('length', 'BAD_LENGTH', 'must be above 0 seconds.');
  const ids: string[] = x.actors.map((a: Any) => a?.id), three = (v: any, p: string) => n.vec(v, p), one = (v: any, p: string) => { n.num(v, p); };
  x.actors.forEach((a: Any, i: number) => {
    const q = `actors[${i}]`; n.known(a, ACTOR_FIELDS, q); if (typeof a.id !== 'string' || !a.id) n.err(`${q}.id`, 'NO_NAME', 'an actor needs an id.'); else if (ids.indexOf(a.id) !== i) n.err(`${q}.id`, 'SAME_NAME', `two actors are called "${a.id}".`);
    const m = models[a.model]; if (!m) { n.err(`${q}.model`, 'UNKNOWN_MODEL', `no model called ${JSON.stringify(a.model)}.`, near(a.model, Object.keys(models))); }
    n.track(a.at, `${q}.at`, three); if (a.turn !== 'path') n.track(a.turn, `${q}.turn`, one); n.track(a.scale, `${q}.scale`, one); if (a.team !== undefined && !isHex(a.team)) n.err(`${q}.team`, 'BAD_COLOR', `"${a.team}" is not a #rrggbb color.`);
    if (m) { const clips = Object.keys(clipsOf(m)); n.track(a.clip, `${q}.clip`, (v, p) => { if (v !== 'rest' && !clips.includes(v)) n.err(p, 'UNKNOWN_CLIP', `${a.model} has no clip called "${v}".`, near(v, ['rest', ...clips])); }); }
    if (a.on !== undefined && !ids.includes(a.on)) n.err(`${q}.on`, 'UNKNOWN_ACTOR', `no actor called "${a.on}".`, near(a.on, ids)); if (a.on !== undefined && (a.on === a.id || x.actors[ids.indexOf(a.on)]?.on)) n.err(`${q}.on`, 'BAD_GROUND', 'must be an actor that does not stand on something itself.');
    if (a.hold) { const j = ids.indexOf(a.hold.actor), o = models[x.actors[j]?.model]; if (j < 0) n.err(`${q}.hold.actor`, 'UNKNOWN_ACTOR', `no actor called "${a.hold.actor}".`, near(a.hold.actor, ids)); else if (j >= i) n.err(`${q}.hold.actor`, 'HOLD_ORDER', `list "${a.hold.actor}" before "${a.id}".`); if (o && !o.parts.some((p) => p.name === a.hold.part)) n.err(`${q}.hold.part`, 'UNKNOWN_PART', `${a.hold.actor} has no part called "${a.hold.part}".`, near(a.hold.part, o.parts.map((p) => p.name))); }
    if (a.scatter) { n.num(a.scatter.count, `${q}.scatter.count`, true); n.vec(a.scatter.area, `${q}.scatter.area`, 4); }
  });
  if (x.camera) { n.known(x.camera, ['target', 'radius', 'turn', 'tilt', 'fov', 'follow', 'blur'], 'camera'); n.track(x.camera.target, 'camera.target', three); for (const k of ['radius', 'turn', 'tilt', 'blur']) n.track(x.camera[k], `camera.${k}`, one); if (x.camera.follow !== undefined && !ids.includes(x.camera.follow)) n.err('camera.follow', 'UNKNOWN_ACTOR', `no actor called "${x.camera.follow}".`, near(x.camera.follow, ids)); }
  return n.list;
}
