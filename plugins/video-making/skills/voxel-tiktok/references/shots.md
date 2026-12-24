# Shots and sound

Read `docs/GUIDE.md` for models, scenes and films, and `stories/starship/shots.ts` for a whole film of worked examples. What exists already: `library/modern/README.md` (people, street, rooms, country) and `library/space/README.md` (rockets, fire, smoke) and `library/cafe/README.md` (shop, price slices, phone) and `library/chips/README.md` (AI robot, scales, coins, boards, shelves, bakeries). Merge libraries with `models: [...library, ...space, ...cafe, ...chips]`. When the top of the picture holds a sign or windows, put small print under the captions: `small(shot, text, 0.3, 0.775)`. Make new models in `library/` so later episodes have them, and look at each with `node src/cli.ts look`.

## `stories/kit.ts`

- `story({ dir, lines, reader, models, rest })` gives `len` (seconds of each shot), `when(shot, word)` (when a word is said), `add(...)`, `small(...)` (small print on top) and `film(...)`. `rest` leaves quiet after a line; give the biggest moments 1 to 2 seconds.
- `one`, `drift` and `keys` make actors, slow moves and timed moves.
- Tie the event in the picture to the word that names it: `const T = when('chup', 'chụp')`. Never type a time near the end of a shot; the next reading will be a different length.

## Framing for a phone

- One subject per shot, filling a third to half of the height. The user has said it before: scenery must never compete with who or what matters. Darken, blur or simplify what is behind.
- Captions sit at 0.72 of the height and small print at 0.115. Keep faces and hands between 0.2 and 0.65, and nothing important at the right edge or the bottom fifth, where the app draws its buttons.
- `radius` is the camera's framing size in blocks: about 1 for a face, 2 for a person and a thing, 4 and up for a building.
- Never let the camera see past the edge of the ground. Put houses, hills, sea or sky behind, and ground in front.
- `raise(camera, 0.22)` from `kit.ts` aims lower, which lifts the subject clear of the captions. The picture is only about 1.1 `radius` wide, so two things side by side need a small gap or a bigger `radius`.
- A low camera far away can end up under the ground: add more `street` or floor toward the viewer and keep `tilt` above about -5 in wide shots.
- Pavement in `street` is 0.5 blocks high; people stand at `y` 0.5 there.

## Keeping it alive

- Change something from shot to shot: distance, height, side, time of day. Alternate wide and close, and go below or above at least twice.
- Every camera drifts a little. Big moves belong to big moments.
- Use light to tell the story: warm for people, cold for cost, dusk for the great moment.
- People react: `look-up`, `startle`, `smile`, `slump`. Bring the everyday comparison to life with Nam and his motorbike.
- Things that touch must touch. Check hands, feet and anything held in `strip`.

## Sound

`node src/cli.ts sounds` lists effects and instruments. All are made by the engine, so nothing needs a license.

- An effect on the moment something lands, exactly at the same `when` as the picture. Two or three beds (wind, city, rain) under scenes.
- Music carries the shape: a light pulse for the explaining, thin piano for the cost, building again for the event, and **silence just before the greatest moment**.
- The voice is added and music turned down under it by itself. After `render`, read the loudness of each shot: they should be within a few dB of each other, near -16 LUFS overall.
- Write a new tune for each episode. Other people's songs are never used.
