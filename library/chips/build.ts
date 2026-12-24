/** Writes every model as JSON. Run after changing a recipe: node library/chips/build.ts */
import { mkdirSync, writeFileSync } from 'node:fs';
import { checkModel } from '../../src/index.ts';
import { chips } from './models.ts';
mkdirSync(`${import.meta.dirname}/models`, { recursive: true }); let bad = 0;
for (const m of chips) { const r = checkModel(m); for (const i of r.issues) { bad++; console.log(`${m.name}: ${i.level} ${i.path} ${i.message} ${i.fix ?? ''}`); } writeFileSync(`${import.meta.dirname}/models/${m.name}.json`, `${JSON.stringify(m)}\n`); }
console.log(`${chips.length} models, ${bad} remarks`);
