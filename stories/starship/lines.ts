/** The lines as they are shown, as JSON, for a voice that can say English names itself: tools/voice/clone.py. */
import { learned } from '../../src/node.ts';
import { lines } from './script.ts';
console.log(JSON.stringify(lines.map((l) => ({ name: l.name, text: learned(l.text) }))));
