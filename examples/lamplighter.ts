/**
 * A small whole game: light every lamp on the island before the night runs out. Embers lie about; the keeper carries up to three.
 * Moths love a carried flame and steal it when they catch you. Shows the pattern: plain state, commands, fixed ticks, a view.
 */
import { readFileSync } from 'node:fs';
import type { ModelDoc } from '../src/index.ts';
import { lamplighter } from './lamplighter-rules.ts';
const load = (n: string): ModelDoc => JSON.parse(readFileSync(new URL(`./models/${n}.json`, import.meta.url), 'utf8'));
export default lamplighter({ keeper: load('keeper'), lit: load('lamppost'), dark: load('lamppost-dark'), pine: load('pine'), rock: load('rock'), moth: load('moth'), island: load('island') });
