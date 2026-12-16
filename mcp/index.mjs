/**
 * GCScript / GameChanger Wallet documentation MCP server.
 *
 * Stateless JSON-RPC over HTTP (`POST /mcp`), the streamable-HTTP shape MCP
 * clients expect. Content is read from the published documentation site at
 * request time: `llms.txt` for the index, `llms-full.txt` for canonical text and
 * the `original/` artifact mount for `.gcscript` sources. No database, no KV and
 * no build-time index; both documents are cached in the isolate for a few minutes.
 */
import { parse } from 'jsonc-parser';

const PROTOCOL_VERSION = '2025-06-18';
const DEFAULT_SITE = 'https://gamechangerfinance.github.io/gamechanger.wallet/';
const CACHE_MS = 5 * 60 * 1000;
const MAX_CACHE = 200;
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'content-type, mcp-protocol-version, mcp-session-id, authorization',
  'Access-Control-Expose-Headers': 'mcp-session-id',
};

const site = env => (env?.SITE_URL ?? DEFAULT_SITE).replace(/\/?$/, '/');
const encodePath = value => value.split('/').map(encodeURIComponent).join('/');
const route = url => String(url ?? '').replace(/^https?:\/\/[^/]+/, '').replace(/\/+$/, '');
const collapse = value => String(value ?? '').replace(/\s+/g, ' ').trim();

/** Per-isolate cache; the published files only change on deploy. */
const cache = new Map();
async function read(url) {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.text;
  const response = await fetch(url, { cf: { cacheTtl: 300 } });
  if (!response.ok) throw Error(`Cannot read ${url} (HTTP ${response.status})`);
  const text = await response.text();
  if (cache.size > MAX_CACHE) cache.clear();
  cache.set(url, { at: Date.now(), text });
  return text;
}

/** `llms.txt` entries: title, absolute URL and the description taken from the source. */
export function parseIndex(source) {
  const entries = [];
  let section = '';
  for (const line of source.split('\n')) {
    const heading = /^##\s+(.+)$/.exec(line);
    if (heading) { section = heading[1].trim(); continue; }
    const entry = /^-\s+\[(.+?)\]\((\S+?)\)(?::\s*(.+))?$/.exec(line);
    if (entry) entries.push({ section, title: entry[1].replace(/\\([[\]])/g, '$1'), url: entry[2], description: collapse(entry[3]) });
  }
  return entries;
}

/** `llms-full.txt` pages: section, source file, URL, title and canonical Markdown. */
export function parseCorpus(source) {
  const marker = /<!-- (section|page): (.*?) -->/g;
  const found = [];
  let section = '';
  let current = null;
  let cursor = 0;
  for (let match = marker.exec(source); match; match = marker.exec(source)) {
    if (current) { current.body = source.slice(cursor, match.index); current = null; }
    cursor = marker.lastIndex;
    if (match[1] === 'section') { section = match[2].trim(); continue; }
    current = { section, source: match[2].trim(), body: '' };
    found.push(current);
  }
  if (current) current.body = source.slice(cursor);
  return found.map(item => {
    const url = /^URL: (\S+)$/m.exec(item.body)?.[1] ?? '';
    const original = /^Original: (\S+)$/m.exec(item.body)?.[1] ?? '';
    const title = /^#\s+(.+)$/m.exec(item.body)?.[1]?.trim() ?? item.source;
    const markdown = item.body.split(/^Original: .*$/m).slice(1).join('').replace(/^\s*\n/, '').trim();
    return { section: item.section, source: item.source, url, original, title, markdown: markdown || item.body.trim() };
  });
}

/** Root `type` of the first GCScript block on a page, matching the documentation heuristic. */
export function scriptType(markdown) {
  for (const [, code] of String(markdown).matchAll(/```[a-z]*\n([\s\S]*?)```/g)) {
    const errors = [];
    const value = parse(code, errors, { allowTrailingComma: true });
    if (!errors.length && value && typeof value === 'object' && !Array.isArray(value) && typeof value.type === 'string') return value.type;
  }
  return null;
}

export function scriptMeta(code) {
  const errors = [];
  const value = parse(code, errors, { allowTrailingComma: true });
  if (errors.length || !value || typeof value !== 'object' || Array.isArray(value)) return null;
  const field = name => typeof value[name] === 'string' ? collapse(value[name]) : null;
  return { title: field('title'), description: field('description'), type: field('type') };
}

export const isExample = page => page.section === 'Examples' && /\/examples\/[^/]+\/?$/.test(page.url);

function excerpt(text, index) {
  if (index < 0) return text.slice(0, 240).trim() + (text.length > 240 ? '…' : '');
  const start = Math.max(0, index - 90);
  const slice = text.slice(start, start + 240).trim();
  return (start > 0 ? '…' : '') + slice + (start + 240 < text.length ? '…' : '');
}

/** Every query word must appear; titles weigh more than repeated body matches. */
export function search(pages, query, limit) {
  const words = collapse(query).toLowerCase().split(' ').filter(Boolean);
  if (!words.length) return [];
  const results = [];
  for (const page of pages) {
    const title = page.title.toLowerCase();
    // Headings and emphasis read as noise in an excerpt; the title is reported separately.
    const text = collapse(page.markdown.replace(/^#{1,6}\s+.*$/gm, ' ').replace(/\*\*|__|`/g, '')).toLowerCase();
    let score = 0;
    let first = -1;
    for (const word of words) {
      const inTitle = title.includes(word) ? 4 : 0;
      const at = text.indexOf(word);
      if (!inTitle && at < 0) { score = 0; break; }
      score += inTitle + (at < 0 ? 0 : 1 + Math.min(3, text.split(word).length - 2));
      if (at >= 0 && (first < 0 || at < first)) first = at;
    }
    if (!score) continue;
    results.push({ title: page.title, url: page.url, source: page.source, section: page.section, excerpt: excerpt(text, first), score });
  }
  return results.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}

/** Accept a URL, a site path, a source filename or an exact title; fall back to a path suffix. */
export function locate(pages, value) {
  const wanted = decodeURIComponent(collapse(value)).replace(/^https?:\/\/[^/]+/, '').replace(/\/+$/, '');
  if (!wanted) return null;
  const path = wanted.startsWith('/') ? wanted : '/' + wanted;
  const exact = pages.find(page => page.source === wanted || page.source.replace(/\.md$/i, '') === wanted ||
    route(page.url) === wanted || route(page.url) === path || page.title.toLowerCase() === wanted.toLowerCase());
  return exact ?? pages.find(page => route(page.url).endsWith(path)) ?? null;
}

const TOOLS = [
  {
    name: 'search_docs',
    description: 'Search the GCScript DSL and GameChanger Wallet documentation. Returns matching pages with a short excerpt and the absolute documentation URL.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'Keywords to look for. Every word must appear on the page.' },
        limit: { type: 'number', description: 'Maximum results, 1 to 10. Defaults to 5.' },
      },
      required: ['query'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_doc',
    description: 'Read one documentation page as canonical Markdown. Accepts a documentation URL, a site path such as /docs/gcscript/quick-start/, a source filename such as docs/gcscript/quick-start.md, or the page title.',
    inputSchema: {
      type: 'object',
      properties: { path: { type: 'string', description: 'URL, site path, source filename or page title.' } },
      required: ['path'],
      additionalProperties: false,
    },
  },
  {
    name: 'get_example',
    description: 'Read one example dapp as GCScript source, with its own title, description and root type.',
    inputSchema: {
      type: 'object',
      properties: { name: { type: 'string', description: 'Example name, page title, site path or source filename.' } },
      required: ['name'],
      additionalProperties: false,
    },
  },
  {
    name: 'list_examples',
    description: 'List every example dapp with its title, description, root type and documentation URL.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
];

async function corpus(env) {
  const url = site(env) + 'llms-full.txt';
  const pages = parseCorpus(await read(url));
  if (!pages.length) throw Error(`No pages found in ${url}. Rebuild the documentation site so it publishes llms-full.txt.`);
  return pages;
}

async function call(name, args, env) {
  if (name === 'search_docs') {
    const query = collapse(args?.query);
    if (!query) throw Error('search_docs requires a nonempty query');
    const results = search(await corpus(env), query, Math.min(10, Math.max(1, Number(args?.limit) || 5)));
    const text = results.length
      ? results.map(item => `- [${item.title}](${item.url})\n  ${item.excerpt}`).join('\n\n')
      : `No page matches "${query}".`;
    return { content: [{ type: 'text', text }], structuredContent: { results } };
  }
  if (name === 'get_doc') {
    const page = locate(await corpus(env), args?.path);
    if (!page) throw Error(`No documentation page matches ${JSON.stringify(args?.path ?? '')}. Use search_docs to find its path.`);
    const text = `# ${page.title}\n\nURL: ${page.url}\nSource: ${page.source}\n\n${page.markdown}`;
    return { content: [{ type: 'text', text }], structuredContent: { title: page.title, url: page.url, source: page.source, markdown: page.markdown } };
  }
  const pages = await corpus(env);
  const examples = pages.filter(isExample);
  if (name === 'list_examples') {
    const descriptions = new Map((await parseIndex(await read(site(env) + 'llms.txt'))).map(entry => [route(entry.url), entry.description]));
    const items = examples.map(page => ({
      name: page.title,
      type: scriptType(page.markdown),
      description: descriptions.get(route(page.url)) ?? '',
      url: page.url,
      source: page.source.replace(/\.md$/i, '.gcscript'),
    }));
    const text = items.map(item => `- ${item.name}${item.type ? ` (${item.type})` : ''}\n  ${item.description}\n  ${item.url}`).join('\n\n');
    return { content: [{ type: 'text', text }], structuredContent: { examples: items } };
  }
  if (name === 'get_example') {
    const page = locate(examples, args?.name);
    if (!page) throw Error(`No example matches ${JSON.stringify(args?.name ?? '')}. Use list_examples to see the names.`);
    const source = site(env) + 'original/' + encodePath(page.source.replace(/\.md$/i, '.gcscript'));
    const code = await read(source);
    const meta = scriptMeta(code) ?? { title: page.title, description: null, type: scriptType(page.markdown) };
    const title = meta.title ?? page.title;
    const text = `# ${title}\n\n${meta.description ?? ''}\n\nType: ${meta.type ?? 'unknown'}\nDocumentation: ${page.url}\nScript: ${source}\n\n\`\`\`json\n${code.trim()}\n\`\`\``;
    return { content: [{ type: 'text', text }], structuredContent: { name: title, description: meta.description, type: meta.type, url: page.url, source, code } };
  }
  throw Error(`Unknown tool: ${name}`);
}

async function handle(message, env) {
  const id = message.id ?? null;
  if (!['initialize', 'ping', 'tools/list', 'tools/call'].includes(message.method)) {
    return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${message.method}` } };
  }
  try {
    if (message.method === 'initialize') {
      return { jsonrpc: '2.0', id, result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'gcscript-docs', title: 'GCScript and GameChanger Wallet documentation', version: '1.0.0' },
        instructions: 'Search and read the GCScript DSL and GameChanger Wallet documentation. Prefer search_docs before get_doc, and get_example for runnable scripts.',
      } };
    }
    if (message.method === 'ping') return { jsonrpc: '2.0', id, result: {} };
    if (message.method === 'tools/list') return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    const name = message.params?.name;
    if (!TOOLS.some(tool => tool.name === name)) throw Error(`Unknown tool: ${name}`);
    return { jsonrpc: '2.0', id, result: await call(name, message.params?.arguments ?? {}, env) };
  } catch (cause) {
    if (message.method !== 'tools/call') return { jsonrpc: '2.0', id, error: { code: -32603, message: cause.message } };
    return { jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: cause.message }], isError: true } };
  }
}

const reply = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...CORS, 'content-type': 'application/json' } });

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (request.method === 'GET' && (url.pathname === '/' || url.pathname === '/healthz')) {
      return reply({ name: 'gcscript-docs', endpoint: new URL('/mcp', url).href, protocolVersion: PROTOCOL_VERSION,
        source: site(env) + 'llms-full.txt', tools: TOOLS.map(tool => tool.name) });
    }
    if (url.pathname !== '/mcp' && url.pathname !== '/') return reply({ error: 'Not found. POST JSON-RPC to /mcp.' }, 404);
    if (request.method === 'DELETE') return new Response(null, { status: 204, headers: CORS });
    if (request.method !== 'POST') return reply({ error: 'Use POST for JSON-RPC, or GET / for server information.' }, 405);
    let message;
    try { message = await request.json(); } catch { return reply({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error: expected JSON' } }); }
    if (Array.isArray(message)) return reply({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Invalid request: batches are not supported' } });
    if (!message?.method) return reply({ jsonrpc: '2.0', id: message?.id ?? null, error: { code: -32600, message: 'Invalid request: missing method' } });
    if (message.id === undefined) { await handle(message, env); return new Response(null, { status: 202, headers: CORS }); }
    return reply(await handle(message, env));
  },
};
