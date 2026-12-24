/** Writes every model as JSON. Run after changing a recipe: node library/modern/build.ts */
import { mkdirSync, writeFileSync } from 'node:fs';
import { checkModel, type ModelDoc } from '../../src/index.ts';
import { people } from './people.ts';
import { places } from './places.ts';
import { things } from './things.ts';

export const library: ModelDoc[] = [...people, ...things, ...places];
if (process.argv[1] === import.meta.filename) {
  mkdirSync(`${import.meta.dirname}/models`, { recursive: true }); let bad = 0;
  for (const m of library) { const r = checkModel(m); for (const i of r.issues) { bad++; console.log(`${m.name}: ${i.level} ${i.path} ${i.message} ${i.fix ?? ''}`); } writeFileSync(`${import.meta.dirname}/models/${m.name}.json`, `${JSON.stringify(m)}\n`); }
  console.log(`${library.length} models, ${bad} remarks`);
}
