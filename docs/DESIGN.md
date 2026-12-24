# Design

## Where it comes from

Two earlier games, a dungeon crawler and a real-time strategy game, were built separately and arrived at the same core.

| Both had | Kept here as |
|---|---|
| Models made in code from colored cells, parts on pivots, facing +z | `ModelDoc`, with the same axes and part names |
| Stepped palettes and patterns, seeded noise per voxel, no gradients | `paints` with styles |
| Corner shading baked into the mesh, a constant shade per side | `core/mesh.ts`, read by every output |
| Motion worked out from a few part names | `rig` and its ready-made clips |
| Team color and glow as flags on a cell | `team` and `glow` paints |
| Everything repeatable from a seed | Nothing in the engine calls `Math.random` |

| Each had something the other lacked | Now |
|---|---|
| Strategy game: rules with no graphics, fixed ticks, one `command()` door | The `Game` contract |
| Strategy game: tests that every model is whole, grounded and in budget | `check` |
| Strategy game: one draw per part for a whole army | `Batch` in `three.ts` |
| Dungeon crawler: glowing cells that light the room | Lamps found from `glow` cells |

What neither had, and what costs an agent most:

1. **Seeing needed a browser.** Start a server, open a page, take a screenshot.
2. **Models were trapped in code.** No clip, sprite sheet or Blender file without writing a program.
3. **Animation was one large function.** A new gesture meant editing `if` branches in the renderer.

## The one idea

> **A scene at a time is a pure function.** `frameAt(scene, t)` returns everything in view, and remembers nothing.

```
model.json ─┐                              ┌─ picture        t fixed
model.ts  ──┼─► scene ─► frameAt(scene, t) ┼─ clip           t runs, frames shared over cores
game state ─┘                              ├─ sprite sheet   t and direction run
                                           └─ game           a new scene from the state each tick
```

A picture is a scene at one moment, a clip is a scene over time, and a game is rules that return a scene. So there is one format to learn, one mesh, one set of clips, and
improvements reach every output. Frames can be made in any order, which is why filming runs in parallel and why a test can compare frame 73 alone.

## What agent-first means here

- **Documents, not calls.** JSON can be written in one go, diffed, patched and reviewed. Code can still produce documents when shapes are procedural.
- **A tight loop.** Write, `check`, `look`, fix. Each takes about a second and needs no server.
- **Errors that teach.** Every problem has a code, a path, a reason and usually the fix ("Did you mean ..."), all of them at once rather than the first.
- **Facts beside pictures.** `shot` says what share of the image each actor fills, where, and who is hidden. `slice` prints exact cells. Rulers make `look` measurable.
- **No arithmetic traps.** `on` finds ground height, `scatter` keeps clear, `turn: "path"` faces ahead, `mirror` reflects, and the camera frames itself.
- **Playable without a screen.** `play` takes orders, lets ticks pass, and returns state, options, refusals and a picture. The same call is a test and a replay.
- **One list of tools.** `src/tools.ts` defines them; the command line and MCP are thin covers, so they cannot drift apart.
- **Safe by default.** The MCP server is fenced to one folder, links included, and runs no code unless started with `--code`.

## Layers

| | Runs | What |
|---|---|---|
| `src/core` | anywhere | documents, validation, voxels, mesh, clips, scenes, checks |
| `src/game.ts` | anywhere | the game contract, playing, replaying, testing promises |
| `src/engine` | anywhere | games as documents: components, rules, brains, the tick, `why` and `playtest`. See [ARCHITECTURE.md](ARCHITECTURE.md) |
| `src/draw` | Node | the still renderer, sheets, sprites, PNG, APNG, GIF |
| `src/out` | Node | glTF, MagicaVoxel, MP4 |
| `src/three.ts` | browser | full-speed view of the same frames |
| `src/tools.ts` | Node | what an agent can do, behind `cli.ts` and `mcp.ts` |

## Choices worth knowing

- **A renderer on the processor.** Slower than a graphics card, but the same everywhere, with nothing to install, and it can report what it drew. 720p takes about 0.2 s a frame per core on an M4 Pro.
- **Two renderers.** The browser one is close, not identical: its light falls off a little differently and it has no bloom. Geometry, poses and camera are shared.
- **Voxels are sparse maps.** Easy to edit and good to a few hundred thousand cells. Endless Minecraft-style worlds need chunks.
- **`view` rebuilds a scene every frame.** Fine at the example's size. Hundreds of moving units need the placement of still things kept between frames.

## Next, in order

1. **Move one game over.** Convert its library with `fromParts`, write its creatures as prefabs, then draw through `SceneView`. That will show what the engine is missing better than any plan.
2. **Particles and weather** as functions of time and seed, so they stay repeatable.
3. **Sound**: cues on clips and scenes, mixed into `.mp4`. Both games already make music in code.
4. **Words off the Mac**: film captions are drawn with the Mac's fonts; other systems need their own way.
5. **Chunks and simpler distant models**, for large worlds.
6. **A picture test**: compare against a stored image and say which actor changed.
