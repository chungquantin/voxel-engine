import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { problem, TOOLS, type Env } from './tools.ts';

/** The same tools, for any MCP client. Pictures come back as images the agent can see. */
export async function serve(env: Env) {
  const s = new Server({ name: 'voxel-engine', version: '0.1.0' }, { capabilities: { tools: {} }, instructions: 'Build voxel models, pictures, clips and games. Call guide first. Work in small steps: write a document, check it, look at it, fix it.' });
  const json = { string: { type: 'string' }, number: { type: 'number' }, boolean: { type: 'boolean' }, json: { type: ['object', 'array'] } } as const;
  s.setRequestHandler(ListToolsRequestSchema, () => ({ tools: Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.about, inputSchema: { type: 'object' as const, properties: Object.fromEntries(Object.entries(t.args).map(([k, [type, description]]) => [k, { ...json[type], description }])), required: t.need } })) }));
  s.setRequestHandler(CallToolRequestSchema, async (r) => {
    const t = TOOLS[r.params.name]; if (!t) return { isError: true, content: [{ type: 'text', text: `There is no tool called ${r.params.name}.` }] };
    try { const o = await t.run(r.params.arguments ?? {}, env); return { content: [{ type: 'text', text: o.text ?? JSON.stringify(o.data) }, ...(o.picture ? [{ type: 'image', data: o.picture.toString('base64'), mimeType: 'image/png' }] : [])] }; }
    catch (e) { return { isError: true, content: [{ type: 'text', text: JSON.stringify(problem(e)) }] }; }
  });
  await s.connect(new StdioServerTransport());
}
