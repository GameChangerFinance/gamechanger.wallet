import { createWebRequestHandler } from 'docusaurus-plugin-mcp-server/adapters';
import artifact from './.generated/bundle.json' with { type: 'json' };
import { default as branding } from './server.json' with { type: 'json' };

const { title, description, websiteUrl, icons } = branding;
const displayInfo = { title, description, websiteUrl, icons };
const sources = artifact.extras?.['skill-sources.json'] ?? [];
const [skillSource] = sources;
const MAX_REQUEST_BYTES = 64 * 1024;
const headers = { 'access-control-allow-origin': '*' };
const serverInstructions = [
  'Use this server to learn and work with GCScript DSL and its implementation in GameChanger Wallet for Cardano.',
  'GCScript expresses wallet operations (dapp/client "intents" over user wallets), ISL computes values inside scripts, and the Universal Dapp Connector (UDC) delivers requests to the wallet.',
  '',
  'Start with docs_search for a guide, function, or example, then use docs_fetch on the matching URL to read the full context. For implementation details, fetch the original .gcscript source when available.',
  'For authoring, validation, or UDC integrations, use resources/list to find the official GCScript DSL skill and resources/read to follow its task-specific references.',
  '',
  'Use the GameChanger documentation for integration workflows, the wallet API reference and schemas for function contracts, and examples for concrete usage. For UDC URLs and QR codes, follow URL Patterns and use the official GC library or CLI when generating QR images, URLs, and integration boilerplate/snippet code generation.',
  'Cite the guide, example, or skill reference that supports the answer. If a linked reference is outside the indexed snapshot, identify what the available sources establish and what still needs verification.',
].join('\n');
const handle = createWebRequestHandler({ artifacts: artifact, corsOrigin: '*', instructions: serverInstructions });

async function readBody(request) {
  if (!request.body || Number(request.headers.get('content-length')) > MAX_REQUEST_BYTES) return null;
  const reader = request.body.getReader();
  const bytes = new Uint8Array(MAX_REQUEST_BYTES);
  let offset = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return bytes.slice(0, offset);
      if (offset + value.length > bytes.length) {
        await reader.cancel();
        return null;
      }
      bytes.set(value, offset);
      offset += value.length;
    }
  } finally {
    reader.releaseLock();
  }
}

export default {
  async fetch(request, env, context) {
    const pathname = new URL(request.url).pathname;
    if (pathname !== '/mcp') return new Response('MCP endpoint: /mcp', { status: 404, headers });
    if (request.method === 'OPTIONS') return handle(request, env, context);
    if (request.method === 'GET' && request.headers.get('accept')?.includes('text/event-stream')) {
      return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST, OPTIONS' } });
    }
    if (env?.MCP_RATE_LIMIT) {
      const key = request.headers.get('CF-Connecting-IP') ?? 'unknown-client';
      const { success } = await env.MCP_RATE_LIMIT.limit({ key });
      if (!success) return new Response('Too many requests', { status: 429, headers });
    }
    let method;
    if (request.method === 'POST') {
      const body = await readBody(request);
      if (!body) return new Response('Request body unavailable or too large', { status: 413, headers });
      try { method = JSON.parse(new TextDecoder().decode(body))?.method; }
      catch { /* The MCP transport reports malformed JSON. */ }
      request = new Request(request, { body });
    }
    const result = await handle(request, env, context);
    let response = new Response(result.body, result);
    const identityResponse = request.method === 'GET' || method === 'initialize' || method === 'server/discover';
    if (identityResponse && result.ok && result.headers.get('content-type')?.includes('application/json')) {
      const payload = await response.json();
      const modernIdentity = payload.result?._meta?.['io.modelcontextprotocol/serverInfo'];
      const legacyIdentity = payload.result?.serverInfo;
      if (modernIdentity) Object.assign(modernIdentity, displayInfo);
      if (legacyIdentity) Object.assign(legacyIdentity, displayInfo);
      if (payload.result && (method === 'initialize' || method === 'server/discover')) {
        // Upstream appends skill descriptions here. Keep them in the skill catalog only.
        payload.result.instructions = serverInstructions;
      }
      if (request.method === 'GET') Object.assign(payload, displayInfo);
      const responseHeaders = new Headers(result.headers);
      responseHeaders.delete('Content-Length');
      response = Response.json(payload, { status: result.status, headers: responseHeaders });
    }
    response.headers.set('X-GameChanger-Revision', artifact.manifest.version);
    if (skillSource) response.headers.set('X-GameChanger-Skill-Revision', skillSource.revision);
    response.headers.set('Access-Control-Expose-Headers', [
      response.headers.get('Access-Control-Expose-Headers'),
      'X-GameChanger-Revision',
      ...(skillSource ? ['X-GameChanger-Skill-Revision'] : []),
    ].filter(Boolean).join(', '));
    return response;
  },
};
