# Rockets and space

28 models for stories about launches: a two-stage rocket at half a meter to a voxel, the tower that catches it, a launch site, an engine you can see through, the Earth, satellites, fire and smoke, and props for explaining cost and weight. `models.ts` holds the recipes; run `node library/space/build.ts` after a change.

| To do this | Use |
|---|---|
| Stand the whole rocket up | `rocket-booster`, and `rocket-ship` held to its `body` at `[0, 144, 0]` |
| Catch something | `catch-tower`, clip `close`, then `held`. Put the rocket 34 voxels in front: booster base at 4.5 blocks, ship base at 7.25 |
| Fire | `plume` held to a `body` at `[0, 1, 0]`; scale it for more or less thrust |
| Come back from orbit | `rocket-ship` clip `belly`, with `plasma` held to its `body` |
| Light the engines | `engine-bay` clip `ignite`: 3, then 10, then 20 |
| Explain an engine | `raptor` clip `run`: blue oxygen, orange methane |
| Blow something up | `blast` clip `burst`, with `during` |

`stories/starship/shots.ts` uses all of them. Shapes are simplified and carry no company marks.
