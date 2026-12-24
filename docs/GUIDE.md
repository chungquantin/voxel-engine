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
- **Film light.** `mood` can be `{ "base": "night", ... }` with `shade` (lamps cast shadows), `wet` (lamps mirrored in the ground), `haze` (air that catches light), each 0 to 1, and `expose` (1 is normal). The camera's `blur`, 0 to 1, softens what is nearer or farther than `target`; use it for faces. These four and `rooms` show in pictures and films, not in the browser.

## Films

A film is shots cut together, with words on top:

```json
{ "voxel": 1, "kind": "film", "name": "home", "size": [1080, 1920], "fps": 24,
  "shots": [{ "name": "rain", "scene": "rain.json", "length": 4, "fadeIn": 0.5 }, { "name": "door", "scene": "door.json", "from": 1, "length": 3 }],
  "captions": [{ "shot": "rain", "from": 0.5, "to": 3.5, "text": "Con ăn cơm chưa?", "style": "left" }] }
```

- `scene` is a path or a whole scene. `from` starts part way in. Shots have their own place, light and camera.
- Caption `style`: `line` (default), `left` and `right` (message bubbles), `title`. `at` is the height of its middle, 0 top to 1 bottom. Any language works; drawing words needs a Mac.
- Look first: `film home.json --sheet all.png` puts the middle of every shot in one picture; `--at 0.1` and `--at 0.9` show how each starts and ends. `--shots rain,door` picks some. Then `film home.json --out home.mp4`.
- **Sound** goes in the film's `sound`, and is made by the engine, so nothing needs a license. `sounds` lists what there is.

```json
{ "loudness": -16,
  "cues": [{ "shot": "rain", "to": 7, "sound": "rain", "volume": 0.5 }, { "shot": "rain", "from": 0.5, "sound": "message" }],
  "music": [{ "shot": "rain", "from": 2, "bpm": 75, "tracks": [{ "voice": "piano", "notes": [[0, "B2", 2, 0.4], [0.5, "F#3", 2], [2, "F#5", 2, 0.6]] }] }] }
```

  A cue plays once at `from`, or, for a bed such as rain, until `to`, which may run on into later shots. A note is `[beat, note, beats, loudness 0 to 1]`. `stop` fades a tune away early; silence is worth using.
- Changed only the sound? `film home.json --over home.mp4 --out new.mp4` keeps the pictures and takes seconds. `--out home.wav` writes the sound alone. The result says how loud each shot is, which is how to balance it without ears.
- `stories/don-cuoi/shots.ts` is a full example: 19 shots, 11 of them inside one building.
- `rooms: [[x0, y0, z0, x1, y1, z1], ...]` in blocks: a lamp inside such a box lights only what is inside it. Without it, light passes through walls and floors. Pictures and clips only, not the browser.
- Moods: `studio day dawn dusk night`, or `{ "base": "dusk", "lamps": 2 }`.
- After `shot`, read `seen` and `hidden`: they say how much of the picture each actor fills, where it is, and who cannot be seen.

### A film told by a voice

1. Write the lines, one per shot, as `{ name, text }`. `SpaceX{xờ pây ích}` shows the first and says the second.
2. `speak(lines, dir)` reads them with the Mac's own voice, as a draft. Apple allows that voice for personal use only, so record a person before publishing for a business. `booth(lines, dir)` opens a page for that: it shows each line, records it, trims it and saves it under the right name. `heard(lines, dir, draft)` uses each real take as it arrives and the draft for the rest.
3. `heard(lines, dir)` gives the length of each recording and the time of every word. Set shot lengths and the key moments from those, and a new recording recuts the film by itself.
4. Put the recordings in `sound.voice` (`{ shot, from, file }`). Music and effects are turned down under them; `under` says how far.
5. Captions with style `told` and a `mark` light up the word being said; `groups(words)` splits a line into readable pieces. Style `note` is small print, for a source.

The quick way is `node tools/story.ts new NAME`: it copies a small working story, and the same command drafts, reads in your learned voice, checks, draws, renders and changes the sound. `stories/kit.ts` holds the shared parts.

`stories/starship/` is a full example, with its sources written down. Run `narrate.ts` there once before `build.ts`, and `record.ts` to record; `tools/voice/README.md` reads new lines in the recorded voice; recordings are not in the repository. The rocket and tower are in `library/space/README.md`.

For stories set today there is a ready library of people, rooms and street things: `library/modern/README.md`.

## A game

A game is one document: `"kind": "game"`. Start from `examples/hearthwatch.game.json` or `examples/lamplighter.game.json`. `reference` lists every component, event, action and function.

```json
{ "voxel": 1, "kind": "game", "name": "gather", "about": "Pick up 3 embers in 30 seconds.",
  "models": { "keeper": "./models/keeper.json", "ember": "./models/ember.json", "island": "./models/island.json" },
  "prefabs": {
    "keeper": { "tags": ["player"], "look": { "model": "keeper" }, "body": { "radius": 0.3 }, "move": { "speed": 2 }, "touch": { "tag": "ember", "radius": 0.6 }, "vars": { "got": 0 } },
    "ember": { "tags": ["ember"], "look": { "model": "ember" } } },
  "rules": [
    { "on": "touch", "self": "player", "other": "ember", "do": [ { "set": { "self.vars.got": "self.vars.got + 1" } }, { "remove": "other" } ] },
    { "when": "player.vars.got == 3", "do": [ { "win": "All gathered." } ] },
    { "when": "game.time > 30", "do": [ { "lose": "Too slow." } ] } ],
  "hints": [ { "do": "go", "to": "ember" } ], "hud": ["{player.vars.got} of 3"], "input": { "click": "go" },
  "levels": { "one": { "ground": { "model": "island" }, "bounds": 5, "place": [ { "prefab": "keeper", "at": [0, 0] }, { "prefab": "ember", "count": 3, "clear": 1 } ] } } }
```

- **Prefabs** are tags plus components. `extends` starts from another. Your own numbers go in `vars`. Things tagged `keep` follow the player to the next level.
- **Rules** start with one of `on` (an event), `when` (once, on becoming true) or `every` (seconds). In them, `self` and `other` are the two in the event and `it` is the one being looked at.
- **Expressions** are strings, so a word inside one needs its own quotes: `"self.brain.state == 'hunt'"`. A thing that is gone reads as null, and no comparison with null is true.
- **Commands** are what a player can do besides `go` and `stop`. Give each `needs` a reason; whoever plays will read it.
- **Hints**, best first, say what is worth doing. `options` and the stand-in players use them, so write them: without hints, `playtest` cannot tell you anything.

Work in this loop:

1. `check` finds wrong names and plays five short random games.
2. `play --seed 3 --ticks 60 --orders '[{"do":"go","x":2,"z":1}]' --out out/turn.png`: play it and look at it.
3. `inspect --ticks 200 --pick keeper`: every value on a thing. `why --thing keeper --path health.now --bot hints --ticks 900`: how it got that way.
4. `playtest`: win rates for a stand-in that follows hints, one that acts at random and one that does nothing. Aim for the first to win often, the second seldom, the last never.
5. `playtest --set '{"prefabs.gloam.move.speed": 1.2}'`: compare a change before writing it down.

When data is not enough, a `.ts` module can export `gameOf(doc, [mod])`; see `docs/ARCHITECTURE.md`. Rules in code must keep state in plain JSON and use no clock and no `Math.random`.

## Taste

Read the silhouette first: `look` at 320 pixels should already say what it is. Big head, short legs. Three to five tones per paint, close together. One bright accent. Put glow where the eye should go. Break flat boxes with `round`, a hem, a belt, a brim.
