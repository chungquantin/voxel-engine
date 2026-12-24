/** Writes film.json. Needs the voice: node stories/starship/narrate.ts, or your own recordings in voice/. */
import { writeFileSync } from 'node:fs';
import { film } from './shots.ts';
writeFileSync(`${import.meta.dirname}/film.json`, `${JSON.stringify(film)}\n`);
console.log(`${film.shots.length} shots, ${film.shots.reduce((n, s) => n + (s.length ?? 0), 0).toFixed(1)} seconds`);
