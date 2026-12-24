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
npm run voxel -- play examples/lamplighter.ts --seed 3 --ticks 60 --orders '[{"do":"go","x":2,"z":1}]' --out out/turn.png
npm run dev      # the game, scenes and models live, on port 5195
npm test
```

`.mp4` needs ffmpeg, or a Mac with Xcode's command line tools. `.gif` and `.apng` need nothing.

**For agents:** `npm run voxel -- guide` prints everything needed to write documents. `.mcp.json` offers the same tools over MCP, and pictures come back as images.
The server stays inside its folder and runs `.ts` documents and games only with `--code`, which this repository's own config turns on.

**In a game:** `import { buildScene, frameAt } from 'voxel-engine'` and `import { SceneView } from 'voxel-engine/three'`. Models made by a game's own code come in through `fromParts`.

- [docs/DESIGN.md](docs/DESIGN.md): why it is built this way, and what comes next
- [docs/GUIDE.md](docs/GUIDE.md): how to write models, scenes and games
