/** Makes a draft of the voice with the Mac's own reader: node stories/starship/narrate.ts [rate]. Skip this and put your own recordings in voice/, one .wav per line of script.ts, then run build.ts. */
import { speak } from '../../src/node.ts';
import { lines } from './script.ts';
console.log(`read by ${speak(lines, `${import.meta.dirname}/voice`, { rate: Number(process.argv[2] ?? 0.54) })}`);
