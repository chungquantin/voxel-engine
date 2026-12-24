import { parentPort, workerData } from 'node:worker_threads';
import { buildScene, frameAt } from './core/scene.ts';
import { render } from './draw/render.ts';
const { doc, options } = workerData, scene = buildScene(doc);
parentPort!.on('message', ({ i, t }: { i: number; t: number }) => { const p = render(frameAt(scene, t), options); parentPort!.postMessage({ i, p }, [p.data.buffer as ArrayBuffer]); });
