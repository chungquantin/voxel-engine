# voxel-engine

A voxel engine an agent can use as easily as a person. One document format goes in; models, pictures, clips, sprite sheets, 3D files and playable games come out.

![A keeper and a fox outside a lit hut at dusk](docs/walk-home.png)

That picture is `examples/walk-home.json`, drawn by the processor alone. No browser and no graphics card.

```bash
npm install
npm run voxel -- look examples/models/keeper.json --out out/keeper.png
npm run voxel -- shot examples/walk-home.json --at 7.9 --out out/still.png
npm run voxel -- clip examples/walk-home.json --out out/walk-home.mp4
npm run voxel -- sprite examples/models/keeper.json --clip walk --out out/keeper-sprites.png
npm run voxel -- export examples/models/keeper.json --out out/keeper.glb
npm run voxel -- play examples/lamplighter.game.json --seed 3 --ticks 60 --orders '[{"do":"go","x":2,"z":1}]' --out out/turn.png
npm run voxel -- playtest examples/hearthwatch.game.json
npm run dev      # the games, scenes and models live, on port 5195
npm test
```

`.mp4` needs ffmpeg, or a Mac with Xcode's command line tools. `.gif` and `.apng` need nothing.

![Night creatures closing on the great fire](docs/hearthwatch.png)

*Hearthwatch*, above, is a whole game in one JSON file: prefabs, rules, creature minds and two levels, with no code.

**For agents:** `npm run voxel -- guide` prints everything needed to write documents. `.mcp.json` offers the same tools over MCP, and pictures come back as images.
The server stays inside its folder and runs `.ts` files only with `--code` (a `.json` game holds no code), which this repository's own config turns on.

**In a game:** `import { buildScene, frameAt } from 'voxel-engine'` and `import { SceneView } from 'voxel-engine/three'`. Models made by a game's own code come in through `fromParts`.

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the game engine, next to Unity and Unreal
- [docs/DESIGN.md](docs/DESIGN.md): why it is built this way, and what comes next
- [docs/GUIDE.md](docs/GUIDE.md): how to write models, scenes and games
