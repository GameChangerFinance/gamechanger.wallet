import { McpDocsServer } from 'docusaurus-plugin-mcp-server';
import { z } from 'zod';
import toolchain from './.generated/toolchain.json' with { type: 'json' };
import limits from './config.mjs';
import { authoringTools, checkStructure } from './authoring-tools.mjs';
import { bytes } from './schema-tools.mjs';
import artifact from './.generated/bundle.json' with { type: 'json' };
import { default as branding } from './server.json' with { type: 'json' };

const { title, description, websiteUrl, icons } = branding;
const displayInfo = { title, description, websiteUrl, icons };
const sources = artifact.extras?.['skill-sources.json'] ?? [];
const [skillSource] = sources;
const headers = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'Content-Type, Accept, Authorization, MCP-Protocol-Version, Mcp-Method, Mcp-Name, Mcp-Session-Id, Last-Event-ID',
  'access-control-expose-headers': [
    'MCP-Protocol-Version', 'Mcp-Session-Id', 'X-GameChanger-Revision', 'X-GameChanger-Snapshot',
    ...(skillSource ? ['X-GameChanger-Skill-Revision'] : []),
  ].join(', '),
  'x-content-type-options': 'nosniff',
};
const serverInstructions = [
  'Use this server to learn and work with GCScript DSL and its implementation in GameChanger Wallet for Cardano.',
  'GCScript expresses wallet operations (dapp/client "intents" over user wallets), ISL computes values inside scripts, and the Universal Dapp Connector (UDC) delivers requests to the wallet.',
  '',
  'Start with docs_search for a guide, function, or example, then use docs_fetch on the matching URL to read the full context. For implementation details, fetch the original .gcscript source when available.',
  'For authoring, validation, or UDC integrations, use resources/list to find the official GCScript DSL skill and resources/read to follow its task-specific references.',
  '',
  'Use the GameChanger documentation for integration workflows, the wallet API reference and schemas for function contracts, and examples for concrete usage. For UDC URLs and QR codes, follow URL Patterns and use the official GC library or CLI when generating QR images, URLs, and integration boilerplate/snippet code generation.',
  'Use docs_use_cases to find tools by task. For schema queries choose min for limited context or full for detailed definitions. Build and validate in memory. Each generation tool returns its requested artifact directly.',
  'Cite the guide, example, or skill reference that supports the answer. If a linked reference is outside the indexed snapshot, identify what the available sources establish and what still needs verification.',
].join('\n');
const versions = { gcVersion: toolchain.gcVersion, studioRevision: toolchain.studio.revision };
const snapshot = toolchain.snapshot;
const responseBudgets = new WeakMap();
const cheapAuthoring = new Set(['gcscript_schema_search', 'gcscript_schema_get', 'gcscript_capabilities']);

function chargeResponse(callback, result) {
  const budget = responseBudgets.get(callback);
  if (budget) {
    const size = bytes(JSON.stringify(result));
    if (size > budget.remaining) throw Error('The batch exceeds its response budget. Retry this operation separately.');
    budget.remaining -= size;
  }
  return result;
}

function artifactResult(name, result, delivery) {
  const { output, mimeType, ...details } = result;
  if (typeof output !== 'string') return;
  const data = /^data:([a-z0-9.+-]+\/[a-z0-9.+-]+);base64,/i.exec(output);
  const isQr = name === 'gcscript_encode_qr' || name === 'gcscript_encodings_qr_encoder';
  const isSnippet = name.startsWith('gcscript_snippet_');
  const isZip = name === 'gcscript_virtual_filesystem_to_zip';
  const isTar = name === 'gcscript_virtual_filesystem_to_tar_gz';
  const recognized = isQr || isSnippet || isZip || isTar;
  if (!recognized) return;
  const outputBytes = bytes(output);
  if (outputBytes > limits.outputBytes) throw Error('The output exceeds the tool response size limit.');
  const type = data?.[1] ?? mimeType ?? 'text/plain';
  const filename = isQr ? (type === 'image/png' ? 'gcscript.png' : 'gcscript.svg')
    : isZip ? 'project.zip' : isTar ? 'project.tar.gz'
      : name === 'gcscript_snippet_express' ? 'server.mjs' : 'index.html';
  const info = { ...versions, ...details, mimeType: type, filename };
  if (delivery === 'base64') {
    let outputBase64 = data ? output.slice(data[0].length) : '';
    if (!data) {
      const encoded = new TextEncoder().encode(output);
      // Use a multiple of three so only the final chunk needs padding.
      for (let offset = 0; offset < encoded.length; offset += 24_576) {
        outputBase64 += btoa(String.fromCharCode(...encoded.subarray(offset, offset + 24_576)));
      }
    }
    if (outputBase64.length > limits.outputBytes) throw Error('The output exceeds the tool response size limit.');
    return {
      content: [{ type: 'text', text: outputBase64 }],
      structuredContent: { ...info, encoding: 'base64', output: outputBase64 },
    };
  }
  if (type === 'image/png' && data && delivery !== 'file') {
    return { content: [{ type: 'image', mimeType: type, data: output.slice(data[0].length) }], structuredContent: info };
  }
  if (delivery === 'inline' || (delivery !== 'file' && (!data || outputBytes <= limits.inlineArtifactBytes))) {
    if (!isSnippet) return;
    return { content: [{ type: 'text', text: output }], structuredContent: { ...info, output } };
  }
  const resourceType = isSnippet ? 'text/plain' : type === 'image/svg+xml' ? 'application/octet-stream' : type;
  const resource = {
    uri: 'gcscript-artifact://inline/' + filename, mimeType: resourceType,
    ...(data ? { blob: output.slice(data[0].length) } : { text: output }),
  };
  return { content: [{ type: 'resource', resource }], structuredContent: info };
}

class GameChangerMcpServer extends McpDocsServer {
  constructor(execute) {
    super({ artifacts: artifact, instructions: serverInstructions });
    this.authoring = authoringTools(toolchain, execute);
  }

  registerTools(server, skills, waitUntil) {
    super.registerTools(server, skills, waitUntil);
    for (const [name, tool] of this.authoring) {
      server.registerTool(name, {
        description: tool.description,
        inputSchema: z.strictObject(tool.inputSchema),
        annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
      }, async args => {
        try {
          checkStructure(args);
          const { delivery, ...input } = args;
          const result = await tool.handler(input);
          if (name === 'docs_use_cases') return chargeResponse(waitUntil, {
            content: [{ type: 'text', text: result.markdown }],
            structuredContent: { source: result.source },
          });
          const attachment = artifactResult(name, result, delivery);
          if (attachment) return chargeResponse(waitUntil, attachment);
          const content = { ...versions, ...result };
          const text = JSON.stringify(content);
          if (bytes(text) > limits.outputBytes) throw Error('The output exceeds the tool response size limit.');
          return chargeResponse(waitUntil, { content: [{ type: 'text', text }], structuredContent: content });
        } catch (error) {
          return { isError: true, content: [{ type: 'text', text: String(error?.message ?? 'Tool execution failed.').slice(0, 400) }] };
        }
      });
    }
  }
}

const servers = new WeakMap();
const defaultServer = new GameChangerMcpServer(() => { throw Error('The authoring runtime is unavailable on this deployment.'); });

function getServer(env) {
  const loader = env?.GC_LOADER;
  const dependency = loader ?? env?.GC_RUNNER;
  if (!dependency) return defaultServer;
  if (!servers.has(dependency)) {
    servers.set(dependency, new GameChangerMcpServer(loader ? job => runIsolated(loader, job) : dependency));
  }
  return servers.get(dependency);
}

async function runIsolated(loader, job) {
  const modules = Object.fromEntries(Object.entries(toolchain.modules).map(([name, js]) => [name, { js }]));
  if (toolchain.qrWasm && (job.operation === 'encode.qr' || job.operation === 'encodings.qr.encoder')) {
    modules['qr.wasm'] = { wasm: Uint8Array.from(atob(toolchain.qrWasm), char => char.charCodeAt(0)).buffer };
  }
  const isolate = loader.load({
    compatibilityDate: '2026-11-15',
    mainModule: 'gc-worker.mjs',
    modules,
    globalOutbound: null,
  });
  const response = await isolate.getEntrypoint().fetch(new Request('https://gc.internal/execute', {
    method: 'POST', body: JSON.stringify(job),
    signal: AbortSignal.timeout(limits.executionMs),
  }));
  const result = await response.json();
  if (!response.ok) throw Error(result.error);
  return result;
}

async function readBody(request) {
  if (!request.body || Number(request.headers.get('content-length')) > limits.requestBytes) return null;
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limits.requestBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const body = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      body.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return body;
  } finally {
    reader.releaseLock();
  }
}

export default {
  async fetch(request, env, context) {
    const pathname = new URL(request.url).pathname;
    if (pathname !== '/mcp') return new Response('MCP endpoint: /mcp', { status: 404, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method === 'GET' && request.headers.get('accept')?.includes('text/event-stream')) {
      return new Response(null, { status: 405, headers: { ...headers, Allow: 'POST, OPTIONS' } });
    }
    if (env?.MCP_RATE_LIMIT) {
      const key = request.headers.get('CF-Connecting-IP') ?? 'unknown-client';
      const { success } = await env.MCP_RATE_LIMIT.limit({ key });
      if (!success) return new Response('Too many requests', { status: 429, headers });
    }
    let method;
    let message;
    if (request.method === 'POST') {
      const body = await readBody(request);
      if (!body) return new Response('Request body unavailable or too large', { status: 413, headers });
      try { message = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body)); }
      catch {
        return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Expected valid UTF-8 JSON.' } }, { status: 400, headers });
      }
      try { checkStructure(message); } catch {
        return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request structure.' } }, { status: 400, headers });
      }
      const calls = (Array.isArray(message) ? message : [message]).filter(call => {
        const name = call?.params?.name;
        return call?.method === 'tools/call' && typeof name === 'string' && /^(?:gcscript_|ide_)/.test(name);
      });
      if (calls.length > limits.authoringBatchCalls) {
        return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Too many authoring operations in a batch. Send smaller batches or individual requests.' } }, { status: 400, headers });
      }
      method = message?.method;
      if (env?.GC_AUTHORING_RATE_LIMIT) {
        const key = request.headers.get('CF-Connecting-IP') ?? 'unknown-client';
        for (const call of calls.filter(call => !cheapAuthoring.has(call.params.name))) {
          const { success } = await env.GC_AUTHORING_RATE_LIMIT.limit({ key });
          if (!success) return Response.json({ jsonrpc: '2.0', id: Array.isArray(message) ? null : message?.id ?? null, error: { code: -32000, message: 'Authoring rate limit exceeded. Retry shortly.' } },
            { status: 429, headers: { ...headers, 'retry-after': '60' } });
        }
      }
    }
    const server = getServer(env);
    let response;
    if (request.method === 'GET') {
      await server.initialize();
      response = Response.json(await server.getStatus());
    } else if (request.method === 'POST') {
      const waitUntil = promise => context?.waitUntil?.(promise);
      responseBudgets.set(waitUntil, { remaining: limits.responseBytes });
      // The plugin's public adapter reparses the request with the SDK's default
      // body limit. Dispatch accepts the body already validated above.
      const result = await server.dispatch(request, { parsedBody: message }, waitUntil);
      response = new Response(result.body, result);
    } else {
      return new Response('Use POST for MCP requests, GET for status.', { status: 405, headers });
    }
    for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
    const identityResponse = request.method === 'GET' || method === 'initialize' || method === 'server/discover';
    if (identityResponse && response.ok && response.headers.get('content-type')?.includes('application/json')) {
      const payload = await response.json();
      const modernIdentity = payload.result?._meta?.['io.modelcontextprotocol/serverInfo'];
      const legacyIdentity = payload.result?.serverInfo;
      if (modernIdentity) Object.assign(modernIdentity, displayInfo);
      if (legacyIdentity) Object.assign(legacyIdentity, displayInfo);
      if (payload.result && (method === 'initialize' || method === 'server/discover')) {
        // Upstream appends skill descriptions here. Keep them in the skill catalog only.
        payload.result.instructions = serverInstructions;
      }
      if (request.method === 'GET') Object.assign(payload, displayInfo, {
        version: branding.version, documentationRevision: artifact.manifest.version, ...versions, snapshot,
        authoringRuntime: env?.GC_LOADER ? 'cloudflare-dynamic-worker' : env?.GC_RUNNER ? 'isolated-runner' : 'unconfigured',
      });
      const responseHeaders = new Headers(response.headers);
      responseHeaders.delete('Content-Length');
      response = Response.json(payload, { status: response.status, headers: responseHeaders });
    }
    response.headers.set('X-GameChanger-Revision', artifact.manifest.version);
    if (snapshot) response.headers.set('X-GameChanger-Snapshot', snapshot.hash);
    if (skillSource) response.headers.set('X-GameChanger-Skill-Revision', skillSource.revision);
    return response;
  },
};
