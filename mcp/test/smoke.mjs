import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import worker from '../index.mjs';
import artifact from '../.generated/bundle.json' with { type: 'json' };

const endpoint = 'https://mcp-fixture.test/mcp';
const clientInfo = { name: 'gcscript-mcp-test', version: '1' };
const legacy = '2025-11-25';
const modern = '2026-07-28';

async function rpc(method, params, version) {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  if (version) headers['MCP-Protocol-Version'] = version;
  if (version === modern) {
    headers['Mcp-Method'] = method;
    if (params.name) headers['Mcp-Name'] = params.name;
    params = {
      ...params,
      _meta: {
        'io.modelcontextprotocol/protocolVersion': version,
        'io.modelcontextprotocol/clientInfo': clientInfo,
        'io.modelcontextprotocol/clientCapabilities': {},
      },
    };
  }
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method, params });
  const response = await worker.fetch(new Request(endpoint, { method: 'POST', headers, body }));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('X-GameChanger-Revision'), artifact.manifest.version);
  const message = await response.json();
  assert.equal(message.error, undefined);
  return message.result;
}

test('the browser preflight enables CORS for the public MCP endpoint', async () => {
  const response = await worker.fetch(new Request(endpoint, {
    method: 'OPTIONS',
    headers: { Origin: 'https://client.example', 'Access-Control-Request-Method': 'POST' },
  }));
  assert.equal(response.status, 204);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
  assert.match(response.headers.get('Access-Control-Allow-Headers'), /mcp-protocol-version/i);
  const missing = await worker.fetch(new Request('https://mcp-fixture.test/original/'));
  assert.equal(missing.status, 404);
});

test('the request guard returns a CORS-readable 429 before calling the MCP handler', async () => {
  const response = await worker.fetch(new Request(endpoint, { method: 'POST', body: '{}' }), {
    MCP_RATE_LIMIT: { limit: async () => ({ success: false }) },
  });
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
});

test('rejects large bodies without depending on Content-Length', async () => {
  const response = await worker.fetch(new Request(endpoint, {
    method: 'POST', body: 'x'.repeat(65537),
  }));
  assert.equal(response.status, 413);
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
});

test('legacy and modern clients can search and fetch an original example', async () => {
  const started = await rpc('initialize', { protocolVersion: legacy, capabilities: {}, clientInfo });
  assert.equal(started.protocolVersion, legacy);
  assert.match(started.instructions, /untrusted reference data/);
  assert.match(started.instructions, /sign, or submit/);
  const example = 'NFT Minting Demo.gcscript';
  const source = Object.keys(artifact.docs).find(url => url.endsWith('/' + encodeURIComponent(example)));
  assert.ok(source);
  const script = await readFile(new URL('../../examples/' + encodeURIComponent(example), import.meta.url), 'utf8');
  for (const version of [legacy, modern]) {
    const toolList = await rpc('tools/list', {}, version);
    assert.deepEqual(toolList.tools.map(tool => tool.name), ['docs_search', 'docs_fetch']);
    assert(toolList.tools.every(tool => tool.annotations.readOnlyHint));
    const results = await rpc('tools/call', { name: 'docs_search', arguments: { query: 'NFT minting' } }, version);
    assert.match(results.content[0].text, /NFT Minting Demo/i);
    const doc = await rpc('tools/call', { name: 'docs_fetch', arguments: { url: source } }, version);
    assert.equal(doc.isError, undefined);
    assert.ok(doc.content[0].text.includes(script));
    assert.ok(doc.content[0].text.includes('Revision: ' + artifact.manifest.version));
  }
});
