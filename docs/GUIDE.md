# Making things with voxel-engine

You write documents; the engine turns them into models, pictures, clips, sprite sheets, 3D files and games. Work in a loop:
**write → `check` → `look` → fix.** `check` finds what a picture hides (loose voxels, gaps, paint nobody uses). `look` shows six views with rulers.

Every tool answers with JSON. Problems come as `{level, code, path, message, fix}`: `path` is where in the document, `fix` is what to do.

## Space

- x is right, y is up, and **models face +z**. In a model, numbers are whole voxels. In a scene, they are blocks; one block is 16 voxels.
- `at` is the lowest corner of a box. Round shapes are centred on the line between cells -1 and 0, so a body 8 wide runs from -4 to 3.
- A part's shapes are measured from its `pivot`, the point it turns around. The pivot itself is in model space.
- The lowest voxel of a standing model must be at y = 0.

## A model

```json
{ "voxel": 1, "kind": "model", "name": "post", "rig": "none",
  "paints": { "wood": { "ramp": ["#4a2f22", "#5e3d2a", "#734c33"], "style": "stave" }, "flame": { "ramp": ["#ffb347", "#fff0c0"], "glow": true }, "cloth": { "team": true } },
  "parts": [
    { "name": "pole", "shapes": [ { "shape": "box", "at": [-1, 0, -1], "size": [2, 20, 2], "paint": "wood" } ] },
    { "name": "light", "pivot": [0, 20, 0], "shapes": [ { "shape": "ball", "at": [0, 2, 0], "r": 2, "paint": "flame" } ] } ] }
```

| Shape | Needs | May have |
|---|---|---|
| `box` | `at`, `size` | `round` (upright edges off), `cap` (top edges off too) |
| `disc` | `at` (center, bottom), `r` | `h`, `r2` (top radius, for cones), `hole`, `axis` |
| `ball` | `at` (center), `r` or `[rx, ry, rz]` | |
| `line` | `from`, `to` | `thick` |
| `stamp` | `at` (top left cell seen from that side), `rows`, `key` | `face` (front, back, left, right, top), `deep` |
| `terrain` | `at`, `size` `[w, d]`, `base` | `hills`, `wave`, `seed`, `top`, `island` |

Every shape also takes `paint` (a paint name or `#rrggbb`), `mode` (`add`, `cut`, or `tint` to repaint only what exists) and `mirror` (do it on the other side of x = 0 too).
A whole part can be `{ "name": "armR", "mirrorOf": "armL" }`. Later shapes cover earlier ones.

Paint styles: `flat plain rough plank stave brick shingle thatch tile`. `ramp` runs dark to light. `glow` paints also light what is near them. `team` paints take the owner's color.

**Motion for free.** Set `rig` and use the usual part names:
- `biped`: body, head, armL, armR, legL, legR → idle, walk, attack, cast, cheer, hurt, fall
- `quad`: body, head, tail, legFL, legFR, legBL, legBR → idle, walk, eat, sit
- `float`: body, wingL, wingR, tail → idle, walk (fly)

Give head and arms `"parent": "body"`. L is +x. Your own clip: `"wave": { "length": 1, "loop": true, "tracks": { "armR": { "rot": [[0, [0,0,0]], [0.5, [-150,0,0]], [1, [0,0,0]]] } } }`.
`rot` is degrees, `move` is voxels, `scale` is a factor; track `root` moves the whole model. Raising an arm forward is a **negative** x turn.
`"walk": { "like": "walk", "tracks": { ... } }` keeps the ready-made clip and replaces only the tracks you write.

## A scene

```json
{ "voxel": 1, "kind": "scene", "name": "camp", "mood": "dusk", "length": 4, "size": [1280, 720],
  "models": { "keeper": "./models/keeper.json", "island": "./models/island.json" },
  "actors": [
    { "id": "ground", "model": "island" },
    { "id": "keeper", "model": "keeper", "on": "ground", "team": "#d9574a", "turn": "path",
      "at": { "keys": [[0, [-2, 0, 1]], [3, [1, 0, 1]]] }, "clip": { "keys": [[0, "walk"], [3, "idle"]] } } ] }
```

- Any of `at`, `turn`, `scale`, `clip` and the camera's `target`, `radius`, `turn`, `tilt` is a value or `{ "keys": [[time, value, ease?], ...] }`. Ease: `linear smooth in out hold`.
- `on` stands an actor on another, so you never work out ground height. `turn: "path"` faces the way it walks. `hold: { "actor", "part" }` puts it in a hand.
- `scatter: { "count", "area": [x0, z0, x1, z1], "seed", "clear", "size" }` places copies clear of the others and of where they walk.
- `during: [from, to]` limits when an actor exists. Leave `camera` out and it frames the actors by itself.
- Moods: `studio day dawn dusk night`, or `{ "base": "dusk", "lamps": 2 }`.
- After `shot`, read `seen` and `hidden`: they say how much of the picture each actor fills, where it is, and who cannot be seen.

## A game

A module whose default export is a `Game` (see `examples/lamplighter-rules.ts`): `start(seed)`, `command(state, c)`, `step(state)`, `view(state, t)`, `tell(state)`, `options(state)`, `over(state)`.

- State is plain JSON. Randomness comes from `Rng`, with its number kept in the state. No clocks and no `Math.random` in the rules.
- `command` returns null, or a sentence saying why not, and then changes nothing.
- `view` returns a scene. Keep model documents as constants so they are compiled once.
- `check game.ts --game` plays it with random legal commands and tests all of this. `play` is how you play it: give `orders` and `ticks`, read `now` and `options`, look at the picture, go on with `--save`.

## Taste

Read the silhouette first: `look` at 320 pixels should already say what it is. Big head, short legs. Three to five tones per paint, close together. One bright accent. Put glow where the eye should go. Break flat boxes with `round`, a hem, a belt, a brim.
