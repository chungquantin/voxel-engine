import { parentPort, workerData } from 'node:worker_threads';
import { buildScene, frameAt, type Scene } from './core/scene.ts';
import { render } from './draw/render.ts';
// One scene, or the shots of a film: each is built when first asked for. Models they share are built once.
const { options } = workerData, docs = workerData.docs ?? [workerData.doc], built = new Map<number, Scene>();
parentPort!.on('message', ({ i, t, shot = 0 }: { i: number; t: number; shot?: number }) => {
  let s = built.get(shot); if (!s) built.set(shot, (s = buildScene(docs[shot])));
  const p = render(frameAt(s, t), options); parentPort!.postMessage({ i, p }, [p.data.buffer as ArrayBuffer]);
});
