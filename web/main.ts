import { buildScene, clipsOf, frameAt, sceneOf, viewer, type ModelDoc, type Scene, type SceneDoc } from '../src/index.ts';
import { SceneView } from '../src/three.ts';
import { lamplighter, type Cast } from '../examples/lamplighter-rules.ts';

/** Plays the example game, and shows every example model and scene, from the same documents the tools read. */
const models = Object.fromEntries(Object.entries(import.meta.glob('../examples/models/*.json', { eager: true, import: 'default' })).map(([k, v]) => [k.split('/').pop()!.replace('.json', ''), v as ModelDoc]));
const scenes = Object.fromEntries(Object.entries(import.meta.glob('../examples/*.json', { eager: true, import: 'default' })).map(([k, v]) => { const d = v as SceneDoc; return [d.name ?? k, { ...d, models: Object.fromEntries(Object.entries(d.models).map(([n, m]) => [n, typeof m === 'string' ? models[m.split('/').pop()!.replace('.json', '')] : m])) } as SceneDoc]; }));
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T, what = $<HTMLSelectElement>('what'), clip = $<HTMLSelectElement>('clip'), say = $('say'), again = $<HTMLButtonElement>('again');
const cast: Cast = { keeper: models.keeper, lit: models.lamppost, dark: models['lamppost-dark'], pine: models.pine, rock: models.rock, moth: models.moth, island: models.island };
const game = lamplighter(cast), view = viewer(game), stage = new SceneView($('stage')); let state = game.start(1), seed = 1, ticks = 0, over: string | null = null, still: Scene | null = null, spin = 0, held = new Set<string>();
for (const [label, names] of [['Play', ['lamplighter']], ['Scenes', Object.keys(scenes)], ['Models', Object.keys(models)]] as const) { const g = document.createElement('optgroup'); g.label = label; for (const n of names) g.append(new Option(n, `${label}/${n}`)); what.append(g); }

function choose() {
  const [kind, name] = what.value.split('/'); again.hidden = kind !== 'Play'; clip.hidden = kind !== 'Models'; still = null; clip.replaceChildren();
  if (kind === 'Models') { for (const c of ['rest', ...Object.keys(clipsOf(models[name]))]) clip.append(new Option(c)); clip.value = 'idle'; if (!clip.value) clip.value = 'rest'; pose(); say.textContent = models[name].note ?? ''; }
  if (kind === 'Scenes') { still = buildScene(scenes[name]); say.textContent = scenes[name].note ?? ''; } if (kind === 'Play') begin(seed); history.replaceState(null, '', `#${what.value}`);
}
const pose = () => { still = buildScene(sceneOf(models[what.value.split('/')[1]], { clip: clip.value })); };
function begin(n: number) { seed = n; state = game.start(n); ticks = 0; over = null; }
what.onchange = () => { choose(); what.blur(); }; clip.onchange = pose; again.onclick = () => { begin(seed + 1); again.blur(); };
addEventListener('keydown', (e) => { if (e.target instanceof HTMLSelectElement) return; held.add(e.key.toLowerCase()); if (e.key === ' ') { e.preventDefault(); game.command(state, { do: 'light' }); } }); addEventListener('keyup', (e) => held.delete(e.key.toLowerCase())); addEventListener('blur', () => held.clear());
$('stage').addEventListener('pointerdown', (e) => { if (what.value.startsWith('Play')) { const p = stage.pick(e.clientX, e.clientY, 0.4); if (p) go(p[0], p[1]); } });
const go = (x: number, z: number) => { const r = Math.hypot(x, z), k = r > 5.15 ? 5.15 / r : 1; game.command(state, { do: 'go', x: x * k, z: z * k }); };
/** Arrows and WASD, turned to match the camera. */
function keys() { const r = +(held.has('d') || held.has('arrowright')) - +(held.has('a') || held.has('arrowleft')), u = +(held.has('w') || held.has('arrowup')) - +(held.has('s') || held.has('arrowdown')); if (!r && !u) return; const a = (32 * Math.PI) / 180, x = r * Math.cos(a) - u * Math.sin(a), z = -r * Math.sin(a) - u * Math.cos(a); go(state.keeper.at[0] + x * 0.5, state.keeper.at[1] + z * 0.5); }

let last = performance.now(), owed = 0; const step = 1 / game.rate;
stage.renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, (now - last) / 1000); last = now; spin += dt;
  if (still) { const f = frameAt(still, still.length ? spin % still.length : spin); if (what.value.startsWith('Models')) f.view.turn += spin * 24; stage.show(f); return; }
  owed += dt; while (owed >= step && !over) { keys(); game.step(state); if (++ticks % 4 === 0) game.command(state, { do: 'light' }); owed -= step; over = game.over!(state); if (over) break; } if (over) owed = 0;
  // Clips run on real time between ticks, so motion stays smooth even though the rules move 20 times a second.
  stage.show(view(state, ticks * step + owed).frame);
  const t = game.tell(state) as { secondsLeft: number; unlit: unknown[]; keeper: { embers: number } }; say.textContent = over === 'won' ? 'Every lamp is lit. The island sleeps safely.' : over ? 'The night ran out. Try again with New game.' : `${t.unlit.length} lamps to light, ${t.keeper.embers} embers in hand, ${t.secondsLeft} seconds of night left. Click the ground or use the arrow keys. Embers light a lamp when you stand beside it.`;
});
const from = decodeURIComponent(location.hash.slice(1)); if ([...what.options].some((o) => o.value === from)) what.value = from; choose();
Object.assign(window, { voxel: { game, get state() { return state; }, stage } });
