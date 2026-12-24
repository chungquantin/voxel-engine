#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { near } from './core/validate.ts';
import { problem, TOOLS } from './tools.ts';

/** voxel <tool> [file] [--name value]. Prints one JSON object; the exit code is 1 when something is wrong. */
const [name, ...rest] = process.argv.slice(2);
if (name === 'mcp') { const { serve } = await import('./mcp.ts'), i = rest.indexOf('--root'); await serve({ root: i >= 0 ? rest[i + 1] : process.cwd(), code: rest.includes('--code'), fence: true }); }
else if (!name || name === 'help' || name === '--help') {
  console.log('voxel <tool> [file] [--option value]\n'); for (const [k, t] of Object.entries(TOOLS)) { console.log(`  ${k.padEnd(8)} ${t.about}`); const o = Object.entries(t.args).filter(([n]) => n !== 'file' && n !== 'doc'); if (o.length) console.log(`           ${o.map(([n]) => `--${n}`).join(' ')}`); } console.log('  mcp      Serve these tools over MCP on standard input and output.\n           --root folder  --code (allow documents and games written as code)');
} else {
  try {
    const tool = TOOLS[name]; if (!tool) throw new Error(`There is no tool called "${name}". ${near(name, Object.keys(TOOLS))}`);
    const a: Record<string, unknown> = {};
    for (let i = 0; i < rest.length; i++) {
      if (!rest[i].startsWith('--')) { if (a.file) throw new Error(`Only one file at a time; "${rest[i]}" is extra.`); a.file = rest[i]; continue; }
      const k = rest[i].slice(2), spec = tool.args[k]; if (!spec) throw new Error(`${name} has no option --${k}. ${near(k, Object.keys(tool.args))}`);
      if (spec[0] === 'boolean') { a[k] = true; continue; } const v = rest[++i]; if (v === undefined) throw new Error(`--${k} needs a value.`);
      if (spec[0] === 'number') { if (!Number.isFinite(Number(v)) || v === '') throw new Error(`--${k} needs a number, got "${v}".`); a[k] = Number(v); } else a[k] = spec[0] === 'json' ? JSON.parse(v.startsWith('@') ? readFileSync(v.slice(1), 'utf8') : v) : v;
    }
    for (const k of tool.need) if (a[k] === undefined) throw new Error(`${name} needs ${k === 'file' ? 'a file' : `--${k}`}.`);
    const r = await tool.run(a, { root: process.cwd(), code: true, fence: false }); console.log(r.text ?? JSON.stringify(r.data, null, 1)); if (r.data.ok === false) process.exitCode = 1;
  } catch (e) { console.log(JSON.stringify(problem(e), null, 1)); process.exitCode = 1; }
}
