import catalogConfig from "../skills.json" with { type: "json" };
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import worker from '../index.mjs';
import limits from '../config.mjs';
import gc from '@gamechanger-finance/gc';
import { executeGc } from '../gc-operation.mjs';
import artifact from '../.generated/bundle.json' with { type: 'json' };
import { loadSchemas } from '../toolchain-build.mjs';

const runNode = job => executeGc(job, gc);
const endpoint = 'https://mcp-fixture.test/mcp';
const clientInfo = { name: 'gcscript-mcp-test', version: '1' };
const legacy = '2025-11-25';
const modern = '2026-07-28';

test('an HTML response from the schema host falls back to the verified pair', async () => {
  const calls = [];
  const schemas = await loadSchemas({ local: '', mode: 'live', async request(url, options) {
    calls.push(url);
    assert.equal(options.headers.Accept, 'application/json');
    if (url.endsWith('.min')) return new Response('<!DOCTYPE html>', {
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
    });
    return new Response('{"api.json":{},"lang.json":{}}', { headers: { 'Content-Type': 'application/json' } });
  } });
  assert.equal(calls.length, 2);
  assert.equal(schemas.min.source, 'bundled');
  assert.equal(schemas.full.source, 'bundled');
  assert.ok(schemas.min.documents['api.json']);
  assert.ok(schemas.full.documents['lang.json']);
});

test('Cloudflare builds can verify the bundled pair without downloading schemas', async () => {
  const schemas = await loadSchemas({ local: '', mode: 'bundled', request() {
    assert.fail('Bundled mode must not contact the schema host.');
  } });
  for (const schema of Object.values(schemas)) {
    assert.equal(schema.source, 'bundled');
    assert.match(schema.revision, /^[a-f0-9]{64}$/);
  }
});

async function rpc(method, params, version, env) {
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
  const response = await worker.fetch(new Request(endpoint, { method: 'POST', headers, body }), env);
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
    method: 'POST', body: 'x'.repeat(limits.requestBytes + 1),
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
    assert.deepEqual(toolList.tools.slice(0, 2).map(tool => tool.name), ['docs_search', 'docs_fetch']);
    assert(toolList.tools.some(tool => tool.name === 'gcscript_build_file'));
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

test('the standard runtime reuses validators safely across concurrent calls', async () => {
  const validate = (variant, run) => rpc('tools/call', {
    name: 'gcscript_validate_file',
    arguments: { variant, input: JSON.stringify({ type: 'script', run }) },
  }, legacy);
  const valid = { address: { type: 'getCurrentAddress' } };
  const requests = ['min', 'full'].flatMap(variant => [
    validate(variant, valid), validate(variant, {}),
  ]);
  const results = await Promise.all(requests);
  assert.deepEqual(results.map(result => result.structuredContent?.report.isValid), [true, false, true, false]);
});

test('the standard runtime decodes its own gzip UDC URLs', async () => {
  const tool = (name, args) => rpc('tools/call', { name, arguments: args }, legacy);
  const script = { type: 'script', run: { address: { type: 'getCurrentAddress' } } };
  const encoded = await tool('gcscript_encode_url', { input: JSON.stringify(script), encoding: 'gzip' });
  const decoded = await tool('gcscript_decode_url', { input: encoded.structuredContent.output });
  assert.deepEqual(decoded.structuredContent?.output, script, JSON.stringify(decoded));
});

test('authoring resolves min and full fragments and uses GC lib for build and Studio links', async () => {
  const env = { GC_RUNNER: runNode };
  const tool = (name, args, version = legacy) => rpc('tools/call', { name, arguments: args }, version, env);
  for (const variant of ['min', 'full']) {
    const found = await tool('gcscript_schema_search', { query: 'submitTxs', variant }, modern);
    assert.equal(found.structuredContent.variant, variant);
    assert(found.structuredContent.hits.some(hit => hit.document === 'submitTxs.json'));
    const node = await tool('gcscript_schema_get', { document: 'submitTxs.json', pointer: '/title', variant });
    assert.equal(typeof node.structuredContent.schema, 'string');
  }
  const input = '{ // Keep this comment in Studio\n "type": "script", "run": {"address":{"type":"getCurrentAddress"}},\n}';
  const built = await tool('gcscript_build_file', { input, fileUri: 'app:///src/main.gcscript' });
  assert.deepEqual(built.structuredContent?.output, { type: 'script', run: { address: { type: 'getCurrentAddress' } } }, JSON.stringify(built));
  const validation = await tool('gcscript_validate_file', { input: JSON.stringify(built.structuredContent.output) }, modern);
  assert.equal(validation.structuredContent?.report.isValid, true, JSON.stringify(validation));
  const multi = JSON.stringify({
    type: 'script',
    run: { resource: { type: '$importAsData', as: 'object', from: { greeting: 'app:///lib/cfg.json' } } },
  });
  const url = await tool('gcscript_encode_url', {
    input: multi, network: 'preprod', files: { 'lib/cfg.json': { text: '{"message":"hello"}' } },
  });
  assert.equal(new URL(url.structuredContent?.output).searchParams.get('networkTag'), 'preprod');
  const unpacked = await tool('gcscript_decode_url', { input: url.structuredContent.output });
  assert.deepEqual(unpacked.structuredContent?.output.run.resource.value.greeting, { message: 'hello' });
  const qr = await tool('gcscript_encode_qr', { input: JSON.stringify(built.structuredContent.output) });
  assert.equal(qr.content[0].type, 'image', JSON.stringify(qr));
  const snippet = await tool('gcscript_snippet_html_zero', { input: JSON.stringify(built.structuredContent.output) });
  assert.match(snippet.structuredContent?.output, /<html/i);
  const project = await tool('ide_open_project', {
    active: 'src/main.gcscript',
    files: { 'src/main.gcscript': { text: input }, 'lib/note.txt': { text: 'hello' } },
  });
  const encoded = new URL(project.structuredContent?.url).searchParams.get('source');
  const decoded = await tool('gcscript_encodings_msg_decoder', { input: encoded });
  assert.equal(decoded.structuredContent?.output.files['src/main.gcscript'].text, input);
  assert.equal(decoded.structuredContent?.output.files['lib/note.txt'].text, 'hello');
  const externalImport = await tool('gcscript_build_file', {
    input: multi.replace('app:///lib/cfg.json', 'https://example.invalid/cfg.json'),
  });
  assert.equal(externalImport.isError, true);
  assert.match(externalImport.content[0].text, /Illegal protocol/);
  for (const fileUri of ['file:///etc/passwd', 'app:///../escape', 'app:///a/%2e%2e/b']) {
    const rejected = await tool('gcscript_build_file', { input, fileUri });
    assert.equal(rejected.isError, true);
  }
});

test('archive helpers round trip virtual files with bounded expansion', async () => {
  const tool = (name, args) => rpc('tools/call', { name, arguments: args }, legacy);
  for (const format of ['zip', 'tar_gz']) {
    const archive = await tool('gcscript_virtual_filesystem_to_' + format, { files: { 'sub/test.txt': { text: 'Hello' } } });
    const result = await tool('gcscript_' + format + '_to_virtual_filesystem', { input: archive.structuredContent?.output });
    assert.deepEqual(result.structuredContent?.files, { 'sub/test.txt': { text: 'SGVsbG8=', encoding: 'base64' } }, JSON.stringify(result));
  }
  const original = 'a'.repeat(limits.fileBytes);
  const archive = await tool('gcscript_virtual_filesystem_to_tar_gz', { files: { 'max.txt': { text: original } } });
  const restored = await tool('gcscript_tar_gz_to_virtual_filesystem', { input: archive.structuredContent?.output });
  assert.equal(Buffer.from(restored.structuredContent.files['max.txt'].text, 'base64').toString(), original);
});

test('HTML outputs escape script-breaking source and reject raw template overrides and path-based QR assets', async () => {
  const env = { GC_RUNNER: runNode };
  const tool = (name, args) => rpc('tools/call', { name, arguments: args }, legacy, env);
  const marker = '</script><span id="test-marker">';
  const input = JSON.stringify({ type: 'script', title: marker, run: { address: { type: 'getCurrentAddress' } } });
  for (const format of ['html', 'html_zero', 'react']) {
    const snippet = await tool('gcscript_snippet_' + format, { input, snippetArgs: { title: marker } });
    const source = snippet.structuredContent?.output;
    assert.equal(typeof source, 'string', JSON.stringify(snippet));
    assert(!source.includes(marker));
    assert(source.includes('\\u003c/script'));
    assert(source.includes('&lt;/script&gt;'));
  }
  const remoteStyle = await tool('gcscript_encode_qr', { input, styles: '{"logo":"file:///fixture.png"}' });
  assert.equal(remoteStyle.isError, true);
  const rawOverride = await tool('gcscript_snippet_html', { input, snippetArgs: { defaultIntents: 'not an allowed override' } });
  assert.equal(rawOverride.isError, true);
});

test('authoring also observes the separate compute quota without blocking schema search', async () => {
  const body = name => JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call',
    params: { name, arguments: name === 'gcscript_schema_search' ? { query: 'submitTxs' } : {} } });
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  const env = { GC_AUTHORING_RATE_LIMIT: { limit: async () => ({ success: false }) } };
  const restricted = await worker.fetch(new Request(endpoint, { method: 'POST', headers, body: body('gcscript_encode_qr') }), env);
  assert.equal(restricted.status, 429);
  assert.equal(restricted.headers.get('Access-Control-Allow-Origin'), '*');
  const indexed = await worker.fetch(new Request(endpoint, { method: 'POST', headers, body: body('gcscript_schema_search') }), env);
  assert.equal(indexed.status, 200);
  assert.equal((await indexed.json()).result.structuredContent.variant, 'min');
});

test('legacy batches charge individual authoring calls and pre-parsed bodies retain the project allowance', async () => {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  const call = (id, name, args) => ({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } });
  let charges = 0;
  const batch = [call(1, 'gcscript_download_schema', {}), call(2, 'gcscript_download_schema', {})];
  const response = await worker.fetch(new Request(endpoint, { method: 'POST', headers, body: JSON.stringify(batch) }), {
    GC_AUTHORING_RATE_LIMIT: { limit: async () => ({ success: ++charges < 2 }) },
  });
  assert.equal(response.status, 429);
  assert.equal(charges, 2);

  const large = call(3, 'gcscript_build_file', {
    input: '{"type":"script","run":{"step":{"type":"getCurrentAddress"}}}',
    files: { 'notes.txt': { text: 'a'.repeat(limits.fileBytes) }, 'extra.txt': { text: 'b'.repeat(64) } },
  });
  for (const version of [legacy, modern]) {
    const result = await rpc(large.method, large.params, version, { GC_RUNNER: runNode });
    assert.equal(result.structuredContent?.output.run.step.type, 'getCurrentAddress', JSON.stringify(result));
  }
});

test('authoring preserves diagnostics, resolves strict JSON directives and bounds schema fragments', async () => {
  const tool = (name, args) => rpc('tools/call', { name, arguments: args }, legacy, { GC_RUNNER: runNode });
  const diagnostic = await tool('gcscript_validate_file', { input: '{\n "type": }' });
  assert.equal(diagnostic.structuredContent?.report.isValid, false, JSON.stringify(diagnostic));
  assert.equal(diagnostic.structuredContent.report.errors[0].location.line, 2);

  const unresolved = await tool('gcscript_encode_url', { input: JSON.stringify({
    type: 'script', run: { data: { type: '$importAsData', from: { module: 'app:///missing.json' }, as: 'object' } },
  }) });
  assert.equal(unresolved.isError, true);
  assert.match(unresolved.content[0].text, /missing\.json/);

  const definition = await tool('gcscript_get_schema_def_of', { definitionKey: 'buildTx', variant: 'full' });
  assert.equal(definition.structuredContent?.definition.schemaFile, 'buildTx.json', JSON.stringify(definition));
  assert.equal(Object.hasOwn(definition.structuredContent.definition, 'schema'), false);
});

test('GC URL and QR transports preserve custom placeholders and query parameters', async () => {
  const tool = (name, args) => rpc('tools/call', { name, arguments: args }, legacy, { GC_RUNNER: runNode });
  const payload = { message: 'hola' };
  const input = JSON.stringify(payload);
  const urlPattern = 'https://example.test/request/{intent}?mode=demo';
  const encoded = await tool('gcscript_encodings_url_encoder', {
    input, urlPattern, msgPlaceholder: 'intent', queryParams: { keep: 'yes' },
  });
  const url = encoded.structuredContent?.output;
  assert.equal(new URL(url).searchParams.get('keep'), 'yes');
  const decoded = await tool('gcscript_encodings_url_decoder', {
    input: url, urlPattern: urlPattern + '&keep=yes', msgPlaceholder: 'intent',
  });
  assert.deepEqual(decoded.structuredContent?.output, payload, JSON.stringify(decoded));
  const qr = await tool('gcscript_encodings_qr_encoder', {
    input, urlPattern, msgPlaceholder: 'intent', qrCodeStyle: { width: '320', height: '320' },
  });
  assert.equal(qr.content[0].type, 'image', JSON.stringify(qr));
  const production = await tool('gcscript_encode_url', { input, network: 'mainnet', refAddress: 'addr1example' });
  const productionUrl = new URL(production.structuredContent?.output);
  assert.equal(productionUrl.searchParams.get('networkTag'), 'mainnet');
  assert.equal(productionUrl.searchParams.get('ref'), 'addr1example');
});

test('snippets preserve stable app identity and correctly format links and callbacks', async () => {
  const tool = (name, args) => rpc('tools/call', { name, arguments: args }, legacy, { GC_RUNNER: runNode });
  const input = JSON.stringify({ type: 'script', title: 'A & B', run: { account: { type: 'getCurrentAddress' } } });
  for (const name of ['gcscript_snippet_html', 'gcscript_snippet_react']) {
    const result = await tool(name, { input });
    assert.match(result.structuredContent?.output ?? '', /id: 'gc-dapp-a-b'/);
  }
  const button = await tool('gcscript_snippet_button', { input, urlPattern: 'https://example.test/{gcscript}?first=1&second=2' });
  assert.match(button.structuredContent?.output ?? '', /first=1&amp;second=2/);
  const express = await tool('gcscript_snippet_express', { input });
  assert.match(express.structuredContent?.output ?? '', /maxOutputLength:/);
  assert.match(express.structuredContent?.output ?? '', /app\.listen\(port, host,/);
  const attachment = await tool('gcscript_snippet_html_zero', { input, delivery: 'file' });
  assert.equal(attachment.structuredContent.filename, 'index.html');
  assert.equal(attachment.content[0].resource.mimeType, 'text/plain');
  assert.match(attachment.content[0].resource.text, /<!DOCTYPE html>/i);
  const base64 = await tool('gcscript_snippet_html_zero', { input, delivery: 'base64' });
  assert.equal(base64.structuredContent.encoding, 'base64');
  assert.match(Buffer.from(base64.structuredContent.output, 'base64').toString(), /<!DOCTYPE html>/i);
  assert.equal((await worker.fetch(new Request(new URL('/inline/index.html', endpoint)))).status, 404);
});

test('one info endpoint reports snapshot fingerprints and tool revisions', async () => {
  const status = await worker.fetch(new Request(endpoint));
  const info = await status.json();
  assert.match(info.snapshot.hash, /^[a-f0-9]{64}$/);
  assert.equal(status.headers.get('X-GameChanger-Snapshot'), info.snapshot.hash);
  for (const hash of [info.snapshot.hashes.docs, info.snapshot.hashes.runtime, info.snapshot.hashes.schema.full, info.snapshot.hashes.schema.min]) {
    assert.match(hash, /^[a-f0-9]{64}$/);
  }
  assert.equal(info.snapshot.repositories.documentation.revision, artifact.manifest.version);
  const result = await rpc('tools/call', { name: 'gcscript_capabilities', arguments: {} }, legacy);
  assert.equal(result.structuredContent.snapshot.hash, info.snapshot.hash);
});

test('a failed authoring operation leaves schema search available in the same batch', async () => {
  const env = { GC_RUNNER() { throw Error('Fixture authoring unavailable.'); } };
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  const call = { jsonrpc: '2.0', id: 1, method: 'tools/call',
    params: { name: 'gcscript_encode_url', arguments: { input: '{}' } } };
  const batch = await worker.fetch(new Request(endpoint, { method: 'POST', headers, body: JSON.stringify([
    call, { ...call, id: 2, params: { name: 'gcscript_schema_search', arguments: { query: 'submitTxs' } } },
  ]) }), env);
  const results = await batch.json();
  assert.equal(results.find(result => result.id === 1).result.isError, true);
  assert(results.find(result => result.id === 2).result.structuredContent.hits.length > 0);
});

test('docs_use_cases serves the complete canonical Markdown', async () => {
  const result = await rpc('tools/call', { name: 'docs_use_cases', arguments: {} }, legacy);
  const markdown = await readFile(new URL('../../docs/tools/agents.md', import.meta.url), 'utf8');
  assert.match(markdown, /^## Use Cases$/m);
  assert.equal(result.content[0].text, markdown);
  assert.match(result.structuredContent.source, /\/docs\/tools\/agents\/?$/);
});
