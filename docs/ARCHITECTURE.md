# The engine, next to Unity and Unreal

Both engines assume a person at an editor: panels to fill in, a viewport to look at, a debugger to pause. An agent has none of that. It writes text, runs a command and reads the answer.
So the question for each idea was: what job does it do, and what does that job look like when the user reads and writes text?

## What was taken, and what changed

| Job | Unity | Unreal | Here |
|---|---|---|---|
| Things in the world | GameObject holding components | Actor holding components | A *thing*: an id, tags and plain components. No code inside, as in Unity's entity system |
| Reusable things | Prefabs, and variants that override a base | Blueprint classes | `prefabs` with `extends`, and `with` for one placed copy |
| Behavior | Scripts, or systems over components | Components, Blueprints | Built-in systems, plus `rules`: on an event, when something becomes true, or every so often |
| Update order | Fixed and per-frame steps; order between scripts must be set by hand | Tick groups | One fixed tick with one written order (below) |
| Rules of play | Your own manager object | GameMode | The game document itself: `rules`, `levels`, win and lose |
| Who is in control | Input and scripts | A Controller possesses a Pawn | `command()` is the only door. A person, an agent and a test bot use the same one |
| Abilities | Your own | Gameplay Ability System | `commands`: `needs` (each with the reason for a refusal), then actions over time |
| Enemy minds | Animator or packages | Behavior and state trees | `brains`: small state machines |
| Finding the way | NavMesh | NavMesh | A grid search round fixed bodies, built into `move` |
| Editor knows the fields | Inspector | Reflection feeds the editor | One table, `COMPONENTS`, checks documents, fills defaults and prints `reference` |
| Looking inside | Inspector while playing | Details panel, Gameplay Debugger | `inspect` |
| Testing play | Play mode tests | Automation tests | `playtest` |

## What an agent gets that an editor does not give

- **`why`.** Every change goes through one function that is told its cause. `why --thing keeper --path health.now` answers "brute-52 struck at tick 1214". It works because a game replays exactly.
- **`--set`.** Try `{"prefabs.gloam.strike.every": 2.4}` without editing a file. `playtest --set` plays both versions and shows them side by side.
- **Mistakes found before running.** A misspelled field deep inside a condition is reported with its path and the likely fix. `check` also knows tags nothing has and events nothing raises.
- **Games are data.** The expression language can only read, and has no loops, so a game document from a stranger can run without the `--code` switch.

These paid for themselves while the examples were being made. `why` showed one command lighting two lamps at the same tick (`each` was choosing and changing in one pass).
`playtest` showed a bot that never finished, stuck between two trees, which is why there is now a path finder; and it turned *hearthwatch* from unwinnable to winnable in two comparisons.

## The order of a tick

1. Things put off with `after` that are now due
2. Lifetimes and spawners
3. Brains choose a state
4. Legs walk, then bodies make room, then the edge holds
5. Systems from mods
6. Touch and strikes
7. Rules answering events, and the events those raise, until quiet (more than 400 in a tick stops the game and names the rules)
8. Rules with `when` and `every`
9. Clips are picked, and a level change happens

## When data is not enough

A module can add components, actions and systems, and they are checked and documented like the built-in ones:

```ts
export default gameOf(doc, [{ components: { fuel: { about: 'Burns down.', fields: { left: { kind: 'number', or: 10, about: 'seconds' } } } },
  systems: [{ name: 'burn', run: (w) => { for (const t of w.things) if (t.fuel) t.fuel.left -= 0.05; } }] }]);
```

A `Game` written entirely by hand still works, since `gameOf` only returns one.

## Left out on purpose, or not yet

- **No visual editor.** The browser player is for playing and looking.
- **No physics engine.** Bodies are circles on flat ground: no height, jumping, projectiles that arc, or stairs.
- **No networking**, though repeatable ticks and a single command door are what lockstep play needs.
- **No sound, particles or menus.** The HUD is lines of text.
- **Finding the nearest thing looks at everything.** Fine for a hundred walkers, not for thousands.

Checked against the official manuals: Unity's pages on GameObjects, prefabs, prefab variants, execution order and Entities concepts; Unreal's on the Gameplay Framework, Gameplay Ability System, Reflection System and Actor Ticking.
The rows on Animator, state trees, NavMesh, Gameplay Debugger and the two test tools are from general knowledge.
