import { readFileSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { DocError, type Doc, type ModelDoc, type SceneDoc } from './core/doc.ts';
import type { Game } from './game.ts';
import { withChange } from './engine/study.ts';
import { gameOf } from './engine/world.ts';

const fail = (path: string, code: string, message: string, fix?: string): never => { throw new DocError([{ level: 'error', path, code, message, fix }]); };
/** Reads a document from .json, or from a .ts/.js file whose default export is a document or a function of a seed. Code only runs when `code` allows it. */
export async function loadDoc(path: string, o: { seed?: number; code?: boolean } = {}): Promise<Doc> {
  if (/\.[mc]?[jt]s$/.test(path)) {
    if (!o.code) return fail(path, 'CODE_NOT_ALLOWED', 'this file is code, and running code is switched off here.', 'Use a .json document, or start the server with --code.');
    const m = (await import(pathToFileURL(resolve(path)).href)).default; return typeof m === 'function' ? m(o.seed ?? 1) : m;
  }
  let text = ''; try { text = readFileSync(path, 'utf8'); } catch { return fail(path, 'NO_FILE', 'cannot read this file.', 'Check the path.'); }
  try { return JSON.parse(text); } catch (e) { return fail(path, 'BAD_JSON', (e as Error).message); }
}
/** Puts the documents a scene names by path into the scene itself, so it can be sent anywhere. */
export async function settle(doc: Doc, from: string, o: { seed?: number; code?: boolean; allow?: (path: string) => string; once?: Map<string, Doc> } = {}): Promise<Doc> {
  if (doc?.kind === 'film') { const once = o.once ?? new Map<string, Doc>(), shots = []; for (const s of doc.shots ?? []) { let at = from, d: Doc = s.scene as SceneDoc; if (typeof s.scene === 'string') { at = resolve(dirname(resolve(from)), s.scene); if (o.allow) at = o.allow(at); d = await loadDoc(at, o); } if (d?.kind !== 'scene') fail(`shots.${s.name}`, 'NOT_A_SCENE', 'needs a scene.'); shots.push({ ...s, scene: (await settle(d, at, { ...o, once })) as SceneDoc }); } const voice = doc.sound?.voice?.map((l) => { const p = resolve(dirname(resolve(from)), l.file ?? ''); return { ...l, file: o.allow ? o.allow(p) : p }; }); return { ...doc, shots, ...(voice ? { sound: { ...doc.sound, voice } } : {}) }; }
  if (doc?.kind !== 'scene' && doc?.kind !== 'game') return doc; const models: SceneDoc['models'] = {};
  for (const [k, v] of Object.entries(doc.models ?? {})) { if (typeof v !== 'string') { models[k] = v; continue; } const p = resolve(dirname(resolve(from)), v); const m = o.once?.get(p) ?? await loadDoc(o.allow ? o.allow(p) : p, o); o.once?.set(p, m); if (m.kind !== 'model') fail(`models.${k}`, 'NOT_A_MODEL', `${v} is a ${(m as Doc)?.kind ?? 'thing without a kind'}, not a model.`); models[k] = m as ModelDoc; }
  return { ...doc, models };
}
/** A game is a .json document, which holds no code, or a module that exports one with extra parts, or a Game written by hand. */
export async function loadGame(path: string, o: { code?: boolean; allow?: (path: string) => string; set?: Record<string, unknown> } = { code: true }): Promise<Game> {
  if (extname(path) === '.json') { const d = await settle(await loadDoc(path, o), path, o); if (d?.kind !== 'game') return fail(path, 'NOT_A_GAME', `is a ${(d as Doc)?.kind ?? 'document without a kind'}, not a game.`); return gameOf(o.set ? withChange(d, o.set) : d); }
  if (!o.code) return fail(path, 'CODE_NOT_ALLOWED', 'this game is code, and running code is switched off here.', 'Write it as a .json game, or start the server with --code.'); const g = (await import(pathToFileURL(resolve(path)).href)).default;
  if (!g?.step || !g?.command) return fail(path, 'NOT_A_GAME', 'the default export is not a game.', 'Export default gameOf(document, [mods]), or an object with start, command, step, view and tell.'); return g;
}
