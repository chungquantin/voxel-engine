/** Makes a draft of the voice with the Mac's own reader: node stories/starship/narrate.ts [rate]. Your own takes, made with record.ts, are used in its place line by line. */
import { speak } from '../../src/node.ts';
import { lines } from './script.ts';
console.log(`read by ${speak(lines, `${import.meta.dirname}/voice/draft`, { rate: Number(process.argv[2] ?? 0.54) })}`);
