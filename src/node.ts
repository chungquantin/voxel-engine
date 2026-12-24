import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';
import { buildScene, frameAt } from './core/scene.ts';
import type { SceneDoc } from './core/doc.ts';
import { render, type Options, type Picture } from './draw/render.ts';

/** Everything that writes files or needs Node. */
export { render, project, type Options, type Picture, type Seen } from './draw/render.ts';
export { sheet, sprites, type SpriteAtlas } from './draw/sheet.ts';
export { apng, png } from './draw/png.ts';
export { gif } from './draw/gif.ts';
export { cuts, reel, validateFilm, type Caption, type FilmDoc, type ShotDoc } from './film.ts';
export { mix, loudness, wav, type Cue, type Line, type SoundDoc, type Tune } from './sound/mix.ts';
export { groups, heard, learned, readWav, speak, timing, type Spoken, type Told, type Word } from './sound/voice.ts';
export { SOUNDS, VOICES } from './sound/make.ts';
export { booth } from './sound/booth.ts';
export { mux } from './out/mux.ts';
export { mp4 } from './out/mp4.ts';
export { toGlb } from './out/glb.ts';
export { fromVox, toVox } from './out/vox.ts';
export { loadDoc, loadGame, settle } from './load.ts';

export const shot = (doc: SceneDoc, t: number, o: Options): Picture => render(frameAt(buildScene(doc), t), o);
/** Every frame between two times. Frames do not depend on each other, so they are shared out over the machine's cores. */
export async function film(doc: SceneDoc, times: number[], options: Options, workers = Math.min(8, Math.max(1, availableParallelism() - 2), Math.ceil(times.length / 6))): Promise<Picture[]> {
  if (workers <= 1) { const s = buildScene(doc); return times.map((t) => render(frameAt(s, t), options)); }
  const out: Picture[] = [], file = new URL(import.meta.url.endsWith('.ts') ? './worker.ts' : './worker.js', import.meta.url), pool: Worker[] = []; let next = 0;
  try {
    await Promise.all(Array.from({ length: workers }, () => new Promise<void>((yes, no) => { const w = new Worker(file, { workerData: { doc, options } }); pool.push(w); const more = () => { if (next < times.length) { const i = next++; w.postMessage({ i, t: times[i] }); } else yes(); }; w.on('message', ({ i, p }: { i: number; p: Picture }) => { out[i] = p; more(); }); w.on('error', no); w.on('exit', (c) => { if (c) no(new Error(`A drawing worker stopped with code ${c}.`)); }); more(); })));
  } finally { for (const w of pool) { w.removeAllListeners('exit'); void w.terminate(); } }
  return out;
}
