import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const cli = resolve('src/cli.ts'), run = (...a: string[]) => { const r = spawnSync('node', [cli, ...a], { encoding: 'utf8' }); return { code: r.status, out: r.stdout }; };
const connect = async (...more: string[]) => { const c = new Client({ name: 'test', version: '1' }); await c.connect(new StdioClientTransport({ command: 'node', args: [cli, 'mcp', ...more] })); return c; };
type Reply = { isError?: boolean; content: { type: string; text?: string; mimeType?: string; data?: string }[] };

test('the command line answers in JSON and fails with a code', () => { const ok = run('check', 'examples/models/fox.json'); assert.equal(ok.code, 0); assert.equal(JSON.parse(ok.out).ok, true); const no = run('chek', 'x'); assert.equal(no.code, 1); assert.match(JSON.parse(no.out).issues[0].message, /check/); assert.equal(run('shot', 'nowhere.json').code, 1); assert.match(run('shot', 'examples/walk-home.json', '--siz', '9x9').out, /size/); });
test('an MCP client can build and see a model without touching a file', async () => {
  const c = await connect('--root', '.'); try {
    assert.ok((await c.listTools()).tools.length >= 10); assert.match(((await c.callTool({ name: 'guide', arguments: {} })) as Reply).content[0].text!, /models face \+z/);
    const doc = { voxel: 1, kind: 'model', name: 'crate', parts: [{ name: 'box', shapes: [{ shape: 'box', at: [-4, 0, -4], size: [8, 8, 8], paint: '#9b6e49' }] }] }, r = (await c.callTool({ name: 'look', arguments: { doc, size: 64 } })) as Reply; assert.ok(!r.isError, r.content[0].text); assert.equal(r.content[1].mimeType, 'image/png'); assert.ok(Buffer.from(r.content[1].data!, 'base64').subarray(1, 4).equals(Buffer.from('PNG')));
    const bad = (await c.callTool({ name: 'check', arguments: { doc: { ...doc, parts: [] } } })) as Reply; assert.equal(JSON.parse(bad.content[0].text!).ok, false);
  } finally { await c.close(); }
});
test('the MCP server stays inside its folder and runs no code unless told to', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'voxel-test-')); writeFileSync(join(dir, 'evil.ts'), 'export default (() => { throw new Error("ran"); })()'); symlinkSync(resolve('examples'), join(dir, 'link')); writeFileSync(join(dir, 's.json'), JSON.stringify({ voxel: 1, kind: 'scene', name: 's', models: { a: resolve('examples/models/fox.json') }, actors: [{ id: 'a', model: 'a' }] }));
  const c = await connect('--root', dir), ask = async (name: string, a: object) => { const r = (await c.callTool({ name, arguments: a as Record<string, unknown> })) as Reply; assert.ok(r.isError, `${name} ${JSON.stringify(a)}`); return r.content[0].text!; };
  try { assert.match(await ask('check', { file: resolve('package.json') }), /outside the workspace/); assert.match(await ask('check', { file: 'link/models/fox.json' }), /outside the workspace/); assert.match(await ask('check', { file: 's.json' }), /outside the workspace/); assert.match(await ask('look', { doc: { voxel: 1, kind: 'model', name: 'x', parts: [{ name: 'a', shapes: [{ shape: 'box', at: [0, 0, 0], size: [1, 1, 1], paint: '#ffffff' }] }] }, out: '../x.png' }), /outside the workspace/); assert.match(await ask('check', { file: 'evil.ts' }), /switched off/); assert.match(await ask('play', { file: 'evil.ts' }), /switched off/); assert.match(await ask('check', { file: 'evil.ts', game: true }), /switched off/); }
  finally { await c.close(); rmSync(dir, { recursive: true }); }
});
