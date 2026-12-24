import { buildScene, clipsOf, DocError, frameAt, gameOf, sceneOf, viewer, type GameDoc, type ModelDoc, type Scene, type SceneDoc, type World } from '../src/index.ts';
import { SceneView } from '../src/three.ts';

/** Plays any game document in examples, and shows every model and scene, from the same files the tools read. */
const files = <T>(m: Record<string, unknown>) => Object.entries(m).map(([k, v]) => [k.split('/').pop()!.replace(/(\.game)?\.json$/, ''), v as T] as const);
const models = Object.fromEntries(files<ModelDoc>(import.meta.glob('../examples/models/*.json', { eager: true, import: 'default' })));
const settle = <T extends { models: Record<string, ModelDoc | string> }>(d: T): T => ({ ...d, models: Object.fromEntries(Object.entries(d.models).map(([n, m]) => [n, typeof m === 'string' ? models[m.split('/').pop()!.replace('.json', '')] : m])) });
const docs = files<SceneDoc | GameDoc>(import.meta.glob('../examples/*.json', { eager: true, import: 'default' })), games = Object.fromEntries(docs.filter(([, d]) => d.kind === 'game').map(([k, d]) => [k, settle(d as GameDoc)])), scenes = Object.fromEntries(docs.filter(([, d]) => d.kind === 'scene').map(([k, d]) => [k, settle(d as SceneDoc)]));
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, what = $<HTMLSelectElement>('what'), clip = $<HTMLSelectElement>('clip'), say = $('say'), again = $<HTMLButtonElement>('again'), hud = $('hud'), keysBar = $('keys');
const stage = new SceneView($('stage')); let game: ReturnType<typeof gameOf> | null = null, view: ReturnType<typeof viewer<World>> | null = null, state: World, seed = 1, still: Scene | null = null, spin = 0, note = '', noteUntil = 0; const held = new Set<string>();
for (const [label, names] of [['Play', Object.keys(games)], ['Scenes', Object.keys(scenes)], ['Models', Object.keys(models)]] as const) { const g = document.createElement('optgroup'); g.label = label; for (const n of names) g.append(new Option(n, `${label}/${n}`)); what.append(g); }

function choose() {
  const [kind, name] = what.value.split('/'); again.hidden = kind !== 'Play'; clip.hidden = kind !== 'Models'; still = null; game = null; clip.replaceChildren(); hud.replaceChildren(); keysBar.replaceChildren(); say.textContent = '';
  try {
    if (kind === 'Models') { for (const c of ['rest', ...Object.keys(clipsOf(models[name]))]) clip.append(new Option(c)); clip.value = 'idle'; if (!clip.value) clip.value = 'rest'; pose(); say.textContent = models[name].note ?? ''; }
    if (kind === 'Scenes') { still = buildScene(scenes[name]); say.textContent = scenes[name].note ?? ''; }
    if (kind === 'Play') { game = gameOf(games[name]); view = viewer(game); for (const [k, c] of Object.entries(games[name].input ?? {})) if (k !== 'click') { const b = document.createElement('button'); b.textContent = `${c} (${k === ' ' ? 'space' : k})`; b.title = game.commands[c]; b.onclick = () => { order(c); b.blur(); }; keysBar.append(b); } begin(seed); }
  } catch (e) { game = null; say.textContent = e instanceof DocError ? e.message : String(e); } history.replaceState(null, '', `#${what.value}`);
}
const pose = () => { still = buildScene(sceneOf(models[what.value.split('/')[1]], { clip: clip.value })); };
function begin(n: number) { seed = n; owed = 0; state = game!.start(n); tellUser(game!.about, 9); }
const tellUser = (t: string, seconds: number) => { note = t; noteUntil = performance.now() + seconds * 1000; }, order = (c: string, more = {}) => { const no = game!.command(state, { do: c, ...more }); if (no) tellUser(no, 2.5); };
what.onchange = () => { choose(); what.blur(); }; clip.onchange = pose; again.onclick = () => { begin(seed + 1); again.blur(); };
addEventListener('keydown', (e) => { if (e.target instanceof HTMLSelectElement || e.repeat) return; const k = e.key.toLowerCase(); held.add(k); const c = game?.engine.doc.input?.[k]; if (c) { e.preventDefault(); order(c); } }); addEventListener('keyup', (e) => held.delete(e.key.toLowerCase())); addEventListener('blur', () => held.clear());
$('stage').addEventListener('pointerdown', (e) => { if (game?.engine.doc.input?.click === 'go') { const p = stage.pick(e.clientX, e.clientY, 0.4); if (p) go(p[0], p[1]); } });
const go = (x: number, z: number) => { const r = Math.hypot(x, z), R = game!.engine.doc.levels[state.level].bounds * 0.995, k = r > R ? R / r : 1; order('go', { x: x * k, z: z * k }); };
/** Arrows and WASD, turned to match the camera. */
function steer() { const on = (...k: string[]) => +k.some((q) => held.has(q)), r = on('d', 'arrowright') - on('a', 'arrowleft'), u = on('w', 'arrowup') - on('s', 'arrowdown'); if (!r && !u) return; const p = game!.engine.alive(state, 'player')[0]; if (!p) return; const a = (32 * Math.PI) / 180, x = r * Math.cos(a) - u * Math.sin(a), z = -r * Math.sin(a) - u * Math.cos(a); go(p.place.x + x * 0.6, p.place.z + z * 0.6); }

let last = performance.now(), owed = 0, heard = 0;
stage.renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; spin += dt;
  if (still) { const f = frameAt(still, still.length ? spin % still.length : spin); if (what.value.startsWith('Models')) f.view.turn += spin * 24; stage.show(f); return; } if (!game || !view) return;
  const step = 1 / game.rate; owed += dt; while (owed >= step && !state.over) { steer(); game.step(state); owed -= step; } if (state.over) owed = 0;
  stage.show(view(state, state.tick * step + owed).frame); const s = state.said.at(-1); if (s && s.tick !== heard) tellUser(s.text, 4); heard = s?.tick ?? 0;
  const lines = (game.engine.doc.hud ?? []).map((h) => game!.engine.text(state, h)); if (hud.dataset.t !== lines.join()) { hud.dataset.t = lines.join(); hud.replaceChildren(...lines.map((l) => { const d = document.createElement('div'); d.textContent = l; return d; })); } const t = state.over ? `${state.over.text} Press New game to play again.` : now < noteUntil ? note : ''; if (say.textContent !== t) say.textContent = t;
});
const from = decodeURIComponent(location.hash.slice(1)); if ([...what.options].some((o) => o.value === from)) what.value = from; choose();
Object.assign(window, { voxel: { get game() { return game; }, get state() { return state; }, stage } });
