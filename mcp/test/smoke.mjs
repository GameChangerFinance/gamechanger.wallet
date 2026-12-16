import assert from 'node:assert/strict';
import { test } from 'node:test';
import worker, { locate, parseCorpus, parseIndex, scriptType, search } from '../index.mjs';

const SITE_URL = process.env.SITE_URL ?? 'https://gamechangerfinance.github.io/gamechanger.wallet/';
const rpc = async (method, params, id = 1) => {
  const response = await worker.fetch(new Request('http://localhost/mcp', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
  }), { SITE_URL });
  return { status: response.status, body: await response.json() };
};

const corpus = `# Docs

<!-- section: Guides -->

<!-- page: docs/gcscript/quick-start.md -->
# Quick Start

URL: https://example.test/docs/gcscript/quick-start/
Original: https://github.com/x/y/blob/main/docs/gcscript/quick-start.md

Write your first script.

\`\`\`json
{"type":"script","run":{}}
\`\`\`

<!-- section: Examples -->

<!-- page: examples/NFT Minting Demo.md -->
# NFT Minting Demo

URL: https://example.test/examples/nft-minting-demo/
Original: https://github.com/x/y/blob/main/examples/NFT%20Minting%20Demo.md

Mint a native-script NFT.

\`\`\`json
{"type":"script","title":"NFT Minting Demo"}
\`\`\`
`;

test('the corpus parser recovers sections, sources, URLs and Markdown', () => {
  const pages = parseCorpus(corpus);
  assert.equal(pages.length, 2);
  assert.deepEqual(pages.map(page => page.section), ['Guides', 'Examples']);
  assert.equal(pages[0].source, 'docs/gcscript/quick-start.md');
  assert.equal(pages[0].url, 'https://example.test/docs/gcscript/quick-start/');
  assert.equal(pages[0].title, 'Quick Start');
  assert.match(pages[0].markdown, /^Write your first script\./);
  assert.match(pages[0].markdown, /"type":"script"/);
  assert.equal(scriptType(pages[1].markdown), 'script');
});

test('the index parser keeps titles, absolute URLs and descriptions', () => {
  const entries = parseIndex('# Docs\n\n## Examples\n\n- [Arrays \\[indexed\\]](https://example.test/x/): Arrays, indexed.\n- [Plain](https://example.test/y/)\n');
  assert.equal(entries.length, 2);
  assert.equal(entries[0].title, 'Arrays [indexed]');
  assert.equal(entries[0].description, 'Arrays, indexed.');
  assert.equal(entries[0].section, 'Examples');
  assert.equal(entries[1].description, '');
});

test('search requires every word and weights titles', () => {
  const pages = parseCorpus(corpus);
  assert.equal(search(pages, 'native script', 5)[0].title, 'NFT Minting Demo');
  assert.equal(search(pages, 'quick', 5)[0].title, 'Quick Start');
  assert.deepEqual(search(pages, 'quantum', 5), []);
  assert.deepEqual(search(pages, '   ', 5), []);
  assert.match(search(pages, 'script', 5)[0].excerpt, /./);
  assert.doesNotMatch(search(pages, 'script', 5)[0].excerpt, /^#/);
});

test('pages resolve from URLs, paths, sources and titles, and fail cleanly', () => {
  const pages = parseCorpus(corpus);
  for (const value of ['https://example.test/examples/nft-minting-demo/', '/examples/nft-minting-demo/', 'examples/NFT Minting Demo.md', 'NFT Minting Demo', 'nft-minting-demo/']) {
    assert.equal(locate(pages, value)?.title, 'NFT Minting Demo', value);
  }
  assert.equal(locate(pages, 'not-a-page'), null);
});

test('the Worker answers the MCP handshake and tool calls', async () => {
  const health = await worker.fetch(new Request('http://localhost/'), { SITE_URL });
  assert.equal(health.status, 200);
  assert.deepEqual((await health.json()).tools, ['search_docs', 'get_doc', 'get_example', 'list_examples']);

  const init = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'smoke', version: '1' } });
  assert.equal(init.body.result.serverInfo.name, 'gcscript-docs');
  assert.equal((await rpc('tools/list', {})).body.result.tools.length, 4);
  assert.equal((await rpc('nope', {})).body.error.code, -32601);

  const searched = await rpc('tools/call', { name: 'search_docs', arguments: { query: 'multisig', limit: 3 } });
  assert.equal(searched.body.result.isError, undefined);
  assert.equal(searched.body.result.structuredContent.results.length > 0, true);
  assert.match(searched.body.result.structuredContent.results[0].url, /^https:\/\//);

  const doc = await rpc('tools/call', { name: 'get_doc', arguments: { path: '/docs/gcscript/quick-start/' } });
  assert.match(doc.body.result.structuredContent.markdown, /GCScript|script/);

  const missing = await rpc('tools/call', { name: 'get_doc', arguments: { path: 'definitely-not-a-page' } });
  assert.equal(missing.body.result.isError, true);

  const examples = await rpc('tools/call', { name: 'list_examples', arguments: {} });
  assert.equal(examples.body.result.structuredContent.examples.length, 100);
  const first = examples.body.result.structuredContent.examples[0];
  assert.equal(typeof first.description, 'string');
  assert.match(first.description, /./);

  const example = await rpc('tools/call', { name: 'get_example', arguments: { name: first.name } });
  assert.match(example.body.result.structuredContent.code, /"type"/);
  assert.equal(example.body.result.structuredContent.type, 'script');
});
