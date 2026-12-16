import catalogConfig from "../skills.json" with { type: "json" };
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
    if (method === 'resources/read') headers['Mcp-Name'] = params.uri;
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
  assert.match(started.instructions, /docs_search.*docs_fetch/);
  assert.match(started.instructions, /resources\/list.*resources\/read/);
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
    const guide = await rpc('tools/call', {
      name: 'docs_search', arguments: { query: 'GCScript quick start' },
    }, version);
    assert.match(guide.content[0].text, /\/docs\//);

    const doc = await rpc('tools/call', { name: 'docs_fetch', arguments: { url: source } }, version);
    assert.equal(doc.isError, undefined);
    assert.ok(doc.content[0].text.includes(script));
    assert.ok(doc.content[0].text.includes('Revision: ' + artifact.manifest.version));
  }
});

const [skillSource] = artifact.extras?.['skill-sources.json'] ?? [];

test('deployment builds include the official skill revision', {
  skip: process.env.GITHUB_ACTIONS !== 'true' && process.env.MCP_FETCH_SKILLS !== 'true',
}, () => {
  const sources = artifact.extras?.['skill-sources.json'] ?? [];
  assert.deepEqual(sources.map(source => source.repository), catalogConfig.map(item => 'https://github.com/' + item.repository));
  assert(sources.every(source => /^[a-f0-9]{40}$/.test(source.revision)));
});

test('the official skill and its Markdown references are available with provenance', {
  skip: !skillSource,
}, async () => {
  const [packaged] = artifact.skills.skills;
  const uri = 'skill://' + packaged.skillPath + '/SKILL.md';
  const status = await worker.fetch(new Request(endpoint));
  assert.equal(status.headers.get('X-GameChanger-Skill-Revision'), skillSource.revision);
  assert.match(status.headers.get('Access-Control-Expose-Headers'), /X-GameChanger-Skill-Revision/i);

  const catalog = await rpc('skills/list', {}, modern);
  const skill = catalog.skills.find(item => item.uri === uri);
  assert.ok(skill);
  assert.deepEqual(skill.resources.map(file => file.uri).sort(),
    packaged.files.map(file => 'skill://' + packaged.skillPath + '/' + file.path).sort());
  const resource = await rpc('resources/read', { uri }, modern);
  const entry = packaged.files.find(file => file.path === 'SKILL.md');
  assert.equal(resource.contents[0].text, entry.text);

  const fetched = await rpc('tools/call', { name: 'docs_fetch', arguments: { url: uri } }, legacy);
  assert.ok(fetched.content[0].text.includes(entry.text.trim()));
});

test('server identity includes GameChanger branding for legacy and modern clients', async () => {
  const initialized = await rpc('initialize', { protocolVersion: legacy, capabilities: {}, clientInfo });
  const legacyInfo = initialized.serverInfo;
  const discovered = await rpc('server/discover', {}, modern);
  const modernInfo = discovered._meta['io.modelcontextprotocol/serverInfo'];
  assert.equal(discovered.instructions, initialized.instructions);
  for (const info of [legacyInfo, modernInfo]) {
    assert.equal(info.name, 'gcscript-dsl-mcp');
    assert.equal(info.title, 'GCScript DSL MCP');
    assert.match(info.description, /GCScript DSL/);
    assert.match(info.websiteUrl, /gamechangerfinance\.github\.io/);
    assert.equal(info.icons[0].mimeType, 'image/svg+xml');
    assert.equal(new URL(info.icons[0].src).pathname, '/gamechanger.wallet/favicon.svg');
  }
});


test('Netlify and Vercel serve the same MCP snapshot and allow browser preflight', async () => {
  const { default: netlify, config } = await import('../../netlify/functions/mcp.mjs');
  const { default: vercel } = await import('../../api/mcp.mjs');
  assert.equal(config.path, '/mcp');
  assert.equal(config.rateLimit.windowLimit, 120);
  for (const [handle, url] of [
    [netlify, endpoint],
    [vercel.fetch, endpoint],
    [vercel.fetch, new URL('/api/mcp', endpoint)],
  ]) {
    const preflight = await handle(new Request(url, { method: 'OPTIONS' }));
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), '*');
    const response = await handle(new Request(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' },
      body: JSON.stringify({
        jsonrpc: '2.0', id: 1, method: 'initialize',
        params: { protocolVersion: legacy, capabilities: {}, clientInfo },
      }),
    }));
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('X-GameChanger-Revision'), artifact.manifest.version);
    assert.equal((await response.json()).result.serverInfo.title, 'GCScript DSL MCP');
  }
});


test('GET requests for SSE return 405 and retain open CORS', async () => {
  const streamed = await worker.fetch(new Request(endpoint, { headers: { accept: 'text/event-stream' } }));
  assert.equal(streamed.status, 405);
  assert.equal(streamed.headers.get('access-control-allow-origin'), '*');
  assert.equal((await worker.fetch(new Request(endpoint))).status, 200);
});

test('discovery keeps skill descriptions in the catalog and out of server instructions', {
  skip: !skillSource,
}, async () => {
  const { skills } = await rpc('skills/list', {}, modern);
  for (const [method, version] of [['initialize', undefined], ['server/discover', modern]]) {
    const result = await rpc(method, { protocolVersion: legacy, capabilities: {}, clientInfo }, version);
    for (const skill of skills) assert(!result.instructions.includes(skill.frontmatter.description));
  }
});
