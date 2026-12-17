import fs from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import limits from './config.mjs';
import schemaSnapshot from './schema-snapshot/manifest.json' with { type: 'json' };
import { buildSchemaIndex } from './schema-tools.mjs';

const require = createRequire(import.meta.url);
const buildDirectory = path.dirname(require.resolve('./package.json'));

function stableJson(value) {
  if (Array.isArray(value)) return '[' + value.map(stableJson).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stableJson(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

const digest = value => createHash('sha256').update(value).digest('hex');

const { build } = require('esbuild');

async function standaloneValidators(schemas) {
  const Ajv = require('ajv').default;
  const generate = require('ajv/dist/standalone').default;
  const modules = {};
  for (const [variant, { documents }] of Object.entries(schemas)) {
    const ajv = new Ajv({ allErrors: true, logger: false, strict: false, verbose: true, inlineRefs: false, code: { source: true, esm: true } });
    for (const [name, definition] of Object.entries(documents)) ajv.addSchema(definition, name);
    const exports = Object.fromEntries(Object.keys(documents).map((name, index) => ['gcStandalone' + index, documents[name].$id ?? name]));
    const sources = generate(ajv, exports);
    const names = Object.keys(documents).map((name, index) => JSON.stringify(name) + ': gcStandalone' + index);
    const bundled = await build({
      stdin: { contents: sources + '\nexport default {' + names.join(',') + '};', resolveDir: buildDirectory },
      bundle: true, write: false, format: 'esm', platform: 'browser',
    });
    modules['validators-' + variant + '.mjs'] = bundled.outputFiles[0].text;
  }
  return modules;
}

async function qrRuntime() {
  // Noto Sans is already a fallback in the official GC style.
  const fonts = await Promise.all(['NotoSans-Regular.ttf', 'NotoSans-Bold.ttf'].map(async name =>
    (await fs.readFile(new URL('use_modules/' + name, import.meta.url))).toString('base64')));
  const wasm = await fs.readFile(path.join(path.dirname(require.resolve('@resvg/resvg-wasm')), 'index_bg.wasm'));
  const { outputFiles: [output] } = await build({
    stdin: { resolveDir: buildDirectory, contents: `
import { DOMImplementation, XMLSerializer } from '@xmldom/xmldom';
import { initWasm, Resvg } from '@resvg/resvg-wasm';
import wasm from './qr.wasm';
export async function configure(gc) {
  let initialized;
  const fontBuffers = ${JSON.stringify(fonts)}.map(encoded => Uint8Array.from(atob(encoded), char => char.charCodeAt(0)));
  gc.utils.configureHeadlessQR({
    document: new DOMImplementation().createDocument(null, null, null),
    XMLSerializer,
    async rasterize(svg) {
      await (initialized ??= initWasm(wasm));
      const image = new Resvg(svg, { font: {
        fontBuffers, loadSystemFonts: false, defaultFontFamily: 'Noto Sans', sansSerifFamily: 'Noto Sans',
      } });
      try {
        const rendered = image.render();
        try { return Uint8Array.from(rendered.asPng()); }
        finally { rendered.free(); }
      } finally { image.free(); }
    },
  });
}
` },
    external: ['./qr.wasm'], bundle: true, write: false, format: 'esm', platform: 'browser',
  });
  return { source: output.text, wasm };
}

function parseSchema(variant, content, url, source) {
  if (content.length > limits.schemaBuildBytes) throw Error(variant + ' schema exceeds the build size limit.');
  let documents;
  try {
    documents = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(content));
  } catch (cause) {
    throw Error(variant + ' schema is not valid UTF-8 JSON.', { cause });
  }
  if (!documents?.['api.json'] || !documents?.['lang.json']) throw Error('Unexpected official schema shape: ' + variant);
  return { url, source, revision: digest(content), documents, index: buildSchemaIndex(documents) };
}

async function downloadSchema(variant, url, request) {
  const response = await request(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(limits.schemaFetchMs),
    redirect: 'error',
  });
  const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (!response.ok || !response.body || type === 'text/html' || type === 'application/xhtml+xml') {
    await response.body?.cancel();
    throw Error(variant + ' schema returned HTTP ' + response.status + ' (' + (type ?? 'unknown content type') + ').');
  }
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limits.schemaBuildBytes) {
        await reader.cancel();
        throw Error(variant + ' schema exceeds the build size limit.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, size);
}

export async function loadSchemas({
  local = process.env.MCP_SCHEMA_DIR, mode = process.env.MCP_SCHEMA_MODE ?? 'live', request = fetch,
} = {}) {
  const entries = Object.entries(limits.schemaUrls);
  const load = async (source, read) => Object.fromEntries(await Promise.all(entries.map(async ([variant, url]) => [
    variant, parseSchema(variant, await read(variant, url), url, source),
  ])));
  if (local) return load('local', variant => fs.readFile(path.join(local, variant + '.json')));
  const bundled = () => load('bundled', async variant => {
    const content = await fs.readFile(new URL('schema-snapshot/' + variant + '.json', import.meta.url));
    if (digest(content) !== schemaSnapshot.sha256[variant]) throw Error('Bundled schema checksum mismatch: ' + variant);
    return content;
  });
  if (mode === 'bundled') return bundled();
  if (mode !== 'live') throw Error('MCP_SCHEMA_MODE must be live or bundled.');
  try {
    return await load('live', (variant, url) => downloadSchema(variant, url, request));
  } catch (error) {
    console.warn('[MCP] Official schema download failed. Using the verified min/full snapshot from ' +
      schemaSnapshot.retrieved + '. ' + (error instanceof Error ? error.message : 'Unknown error'));
    return bundled();
  }
}

export async function buildToolchain(directory, studio, artifact, guideUrl) {
  const library = path.dirname(require.resolve('@gamechanger-finance/gc/package.json'));
  const { version: gcVersion } = JSON.parse(await fs.readFile(path.join(library, 'package.json'), 'utf8'));
  const schemas = await loadSchemas();
  const plugin = path.resolve(path.dirname(require.resolve('docusaurus-plugin-mcp-server')), '..', 'package.json');
  const { version: docsPluginVersion } = JSON.parse(await fs.readFile(plugin, 'utf8'));
  const sourceFiles = ['authoring-tools.mjs', 'cloudflare.mjs', 'config.mjs', 'gc-operation.mjs', 'gc-worker.mjs', 'index.mjs',
    'package.json', 'pnpm-lock.yaml', 'schema-tools.mjs', 'server.json', 'toolchain-build.mjs', 'virtual-path.mjs'];
  const runtime = {};
  for (const name of sourceFiles) runtime[name] = digest(await fs.readFile(new URL(name, import.meta.url)));
  const repositories = {
    documentation: { url: 'https://github.com/GameChangerFinance/gamechanger.wallet', revision: artifact.manifest.version },
    gc: { url: 'https://github.com/GameChangerFinance/gamechanger', version: gcVersion },
    studio: { revision: studio.revision, url: studio.url },
    skills: artifact.extras?.['skill-sources.json'] ?? [],
  };
  const markdown = await fs.readFile(new URL('../docs/tools/agents.md', import.meta.url), 'utf8');
  const guide = { markdown, url: guideUrl };
  const modules = {
    'gc-library.mjs': await fs.readFile(path.join(library, 'dist/browser.runtime.js'), 'utf8'),
  };
  const qr = await qrRuntime();
  Object.assign(modules, await standaloneValidators(schemas));
  modules['qr-runtime.mjs'] = qr.source;
  const gcDirectory = path.join(directory, 'gc');
  await fs.mkdir(gcDirectory, { recursive: true });
  await Promise.all(Object.entries({ ...modules, 'qr.wasm': qr.wasm }).map(([name, contents]) =>
    fs.writeFile(path.join(gcDirectory, name), contents)));
  const hashes = {
    docs: digest(stableJson(artifact.docs)),
    skills: digest(stableJson(artifact.skills ?? null)),
    schema: Object.fromEntries(Object.entries(schemas).map(([variant, schema]) => [variant, schema.revision])),
    runtime: digest(stableJson(runtime)),
    guide: digest(markdown),
    gcLibrary: digest(modules['gc-library.mjs']),
    workerModules: digest(stableJson(modules)),
    qrWasm: digest(qr.wasm),
  };
  const schemaSource = schemas.min.source;
  const snapshot = {
    hash: digest(stableJson(hashes)), algorithm: 'sha256', hashes, repositories, docsPluginVersion,
    schemaSource: { mode: schemaSource, ...(schemaSource === 'bundled' ? { retrieved: schemaSnapshot.retrieved } : {}) },
  };
  await fs.writeFile(path.join(directory, 'toolchain.json'), JSON.stringify({ gcVersion, schemas, studio, snapshot, guide }));
}
