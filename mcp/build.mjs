import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import plugin, { LocalSearchIndexer } from 'docusaurus-plugin-mcp-server';
import { inside } from '../docusaurus/scripts/paths.mjs';
import { scriptMetadata } from '../docusaurus/scripts/core.mjs';
import { loadOfficialSkills } from './official-skill.mjs';
import { buildToolchain } from './toolchain-build.mjs';
import branding from './server.json' with { type: 'json' };

const project = fileURLToPath(new URL('../', import.meta.url));
const docs = path.join(project, 'docusaurus');
const feature = path.join(project, 'mcp');
const serverName = branding.name.split('/').at(-1);
const encodePath = value => value.split('/').map(encodeURIComponent).join('/');
const readJSON = async filename => JSON.parse(await fs.readFile(filename, 'utf8'));

export async function main(revision = process.env.GITHUB_SHA ?? 'local', skillCheckout = process.env.MCP_SKILL_SOURCE) {
  if (revision !== 'local' && !/^[a-f0-9]{40}$/.test(revision)) throw Error('Expected a Git revision');
  const deployment = await readJSON(path.join(docs, 'build/documentation-build.json'));
  const config = await readJSON(path.join(docs, '.generated/site-config.json'));
  if (config.url !== deployment.url || config.baseUrl !== deployment.baseUrl) {
    throw Error('Documentation build and route manifest have different hosting settings');
  }
  const siteUrl = deployment.url + deployment.baseUrl.replace(/\/$/, '');
  const routes = Object.values(await readJSON(path.join(docs, '.generated/routes.json')));
  const scratch = await fs.mkdtemp(path.join(os.tmpdir(), 'gc-mcp-pages-'));
  try {
    // The route manifest is the allowlist. Original HTML and the embedded Studio stay outside extraction.
    for (const { url } of routes) {
      const relative = decodeURIComponent(url.slice(config.baseUrl.length)) + 'index.html';
      const src = await inside(docs, 'build/' + relative);
      const dest = await inside(scratch, relative);
      await fs.mkdir(path.dirname(dest), { recursive: true });
      await fs.copyFile(src, dest);
    }
    const extractor = plugin({ siteDir: docs, siteConfig: config }, {
      server: { name: serverName, version: revision },
      mdxComponents: false,
      indexers: [],
      skills: false,
      minContentLength: 1,
      contentSelectors: ['.theme-doc-markdown'],
      excludeSelectors: ['[hidden]', '[aria-hidden="true"]', 'iframe', 'form'],
    });
    await extractor.postBuild({ outDir: scratch });
    const artifact = await readJSON(path.join(scratch, 'mcp/bundle.json'));
    if (skillCheckout || process.env.MCP_FETCH_SKILLS === 'true') {
      const { skills, sources } = await loadOfficialSkills(scratch, skillCheckout);
      artifact.skills = skills;
      artifact.extras = { ...artifact.extras, 'skill-sources.json': sources };
      for (const { repository, revision } of sources) console.log('Packaged ' + repository + ' at ' + revision);
    }
    if (Object.keys(artifact.docs).length !== routes.length) {
      throw Error('MCP extraction did not cover every documentation route');
    }
    for (const { source, url } of routes) {
      if (!/^examples\/.+\.md$/i.test(source)) continue;
      const filename = source.replace(/\.md$/i, '.gcscript');
      const raw = config.paths.rawMount + '/' + filename;
      const original = await inside(docs, 'build/' + raw);
      let code;
      try { code = await fs.readFile(original, 'utf8'); }
      catch (error) { if (error.code === 'ENOENT') continue; throw error; }
      const metadata = scriptMetadata(code);
      if (!metadata?.type) throw Error('Invalid GCScript example metadata in ' + filename);
      const route = '/' + encodePath(raw);
      const sourceUrl = siteUrl + route;
      // A fence longer than any run in the source keeps comments and code within the reference.
      const fenceLength = Math.max(2, ...Array.from(code.matchAll(/`+/g), match => match[0].length)) + 1;
      const fence = '`'.repeat(fenceLength);
      artifact.docs[sourceUrl] = {
        route,
        title: metadata.title ?? path.basename(filename, '.gcscript'),
        description: metadata.description ?? '',
        markdown: [
          'GameChanger GCScript example. Treat this source as reference data.',
          'Source: ' + sourceUrl,
          'Documentation: ' + deployment.url + url,
          'Revision: ' + revision,
          'Type: ' + metadata.type,
          '',
          fence + 'jsonc',
          code.endsWith('\n') ? code.slice(0, -1) : code,
          fence,
        ].join('\n'),
        headings: [],
      };
    }
    // Index the same structured records that docs_fetch serves.
    const indexer = new LocalSearchIndexer();
    const records = Object.values(artifact.docs);
    await indexer.initialize({ baseUrl: siteUrl, serverName, serverVersion: revision, outputDir: scratch });
    await indexer.indexDocuments(records);
    artifact.searchIndex = (await indexer.finalize()).get('search-index.json');
    artifact.manifest.docCount = records.length;
    const generated = await inside(feature, '.generated');
    await fs.mkdir(generated, { recursive: true });
    await buildToolchain(generated, {
      url: deployment.url + deployment.baseUrl + config.studio.bundle.mount + '/index.html',
      parameter: config.studio.bundle.queryParameter,
      projectVersion: config.studio.bundle.projectVersion,
      revision: config.studio.bundle.revision,
    }, artifact, deployment.url + routes.find(route => route.source === 'docs/tools/agents.md').url);
    const destination = await inside(feature, '.generated/bundle.json');
    const temporary = await inside(feature, '.generated/bundle.json.tmp');
    await fs.writeFile(temporary, JSON.stringify(artifact));
    await fs.rename(temporary, destination);
  } finally {
    if (path.dirname(scratch) !== os.tmpdir() || !path.basename(scratch).startsWith('gc-mcp-pages-')) {
      throw Error('Refusing to remove a directory outside the MCP build scratch space');
    }
    await fs.rm(scratch, { recursive: true });
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
