/** Opens the recording page at http://localhost:5196. Takes go to voice/, and the film uses them in place of the draft. */
import { booth } from '../../src/node.ts';
import { lines } from './script.ts';
booth(lines, `${import.meta.dirname}/voice`); console.log('Recording page: http://localhost:5196');
