/** Writes every model as JSON. Run after changing a recipe: node library/space/build.ts */
import { mkdirSync, writeFileSync } from 'node:fs';
import { checkModel } from '../../src/index.ts';
import { space } from './models.ts';
mkdirSync(`${import.meta.dirname}/models`, { recursive: true }); let bad = 0;
for (const m of space) { const r = checkModel(m); for (const i of r.issues) { bad++; console.log(`${m.name}: ${i.level} ${i.path} ${i.message} ${i.fix ?? ''}`); } writeFileSync(`${import.meta.dirname}/models/${m.name}.json`, `${JSON.stringify(m)}\n`); }
console.log(`${space.length} models, ${bad} remarks`);
