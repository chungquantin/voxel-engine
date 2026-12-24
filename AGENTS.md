# Working in this repository

- To **make** voxel things, read `docs/GUIDE.md`. To **change the engine**, read `docs/DESIGN.md`.
- Run `npm run typecheck` and `npm test` after a change. Node runs the `.ts` files directly, so use only syntax that can be erased (no enums, no parameter properties) and `.ts` in import paths.
- `src/core`, `src/engine` and `src/game.ts` must not import Node or three.js. Nothing there may use `Math.random` or a clock.
- A new shape goes in `doc.ts`, `shapes.ts`, `SHAPES` in `validate.ts`, and the guide. A new tool goes in `tools.ts` only.
- After changing anything visible, draw it with `look` or `shot` and look at the picture. Put output in `out/`, which git ignores.
- A new component, event or action goes in the tables in `src/engine/project.ts` and its effect in `world.ts`; checking and `reference` follow from the tables. Change a thing only through `write`, so `why` can see it.
- A told film goes through `node tools/story.ts`. Its whole method is in `plugins/video-making/skills/voxel-tiktok/SKILL.md`; keep the two in step.
