/** Everything that runs anywhere: no files, no browser, no graphics card. */
export * from './core/doc.ts';
export { buildModel, poseModel, fromParts, packCells, type Loose, type Model, type Part } from './core/model.ts';
export { buildScene, frameAt, sceneOf, topOf, boundsOf, MOODS, type Frame, type Item, type Lamp, type Scene, type View } from './core/scene.ts';
export { checkModel, slice, wearsTeam, type Report } from './core/check.ts';
export { validateModel, validateScene, near } from './core/validate.ts';
export { Grid, TEAM, GLOW } from './core/grid.ts';
export { mesh, triangles, type Quads } from './core/mesh.ts';
export { RIGS, clipsOf } from './core/clips.ts';
export { Rng, hash4, noise2 } from './core/rng.ts';
export { play, viewer, checkGame, type Game, type Command, type Order, type Playthrough } from './game.ts';
export { gameOf, Engine, type Mod, type Thing, type World } from './engine/world.ts';
export { validateGame, COMPONENTS, ACTS, EVENTS, type GameDoc } from './engine/project.ts';
export { playtest, why, botPlay, reference, withChange } from './engine/study.ts';
export type { Caption, FilmDoc, ShotDoc } from './film.ts';
