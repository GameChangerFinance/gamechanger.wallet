import config from '../site.config.mjs';
import fs from 'node:fs';

export function getConfig(env = process.env) {
  const result = structuredClone(config);
  result.analytics.measurementId = env[result.analytics.environmentVariable]?.trim() || null;
  if (result.analytics.measurementId && !/^G-[A-Z0-9]+$/.test(result.analytics.measurementId)) {
    throw Error('GOOGLE_ANALYTICS_ID must be a GA4 measurement ID (G-XXXXXXXXXX), or empty to disable analytics');
  }
  result.url = env.DOCS_URL || result.url;
  result.baseUrl = env.DOCS_BASE_URL || result.baseUrl;
  if (!/^\/(?:[^?#\\]*\/)?$/.test(result.baseUrl) || result.baseUrl.includes('..') || result.baseUrl.includes('//')) {
    throw Error('DOCS_BASE_URL must be an absolute path with a trailing slash');
  }
  const url = new URL(result.url);
  if (!['https:', 'http:'].includes(url.protocol) || url.origin !== result.url) throw Error('DOCS_URL must be an HTTP(S) origin without a trailing slash');
  if (!/^[\w-]+$/.test(result.paths.rawMount)) throw Error('rawMount must be a single safe path segment');
  if (!/^[\w.-]+\.json$/.test(result.paths.deploymentManifest)) throw Error('deploymentManifest must be a JSON filename');
  const llms = result.llms ?? {};
  for (const name of [llms.index, llms.full]) {
    if (!/^[\w.-]+\.txt$/.test(name ?? '')) throw Error('llms index and full names must be plain .txt filenames');
  }
  if (llms.index === llms.full || [llms.index, llms.full].includes(result.search.indexFilename)) throw Error('llms filenames must be distinct from each other and from the search index');
  if (!Number.isInteger(llms.descriptionLength) || llms.descriptionLength < 40) throw Error('llms descriptionLength must be an integer of at least 40');

  const studio = new URL(result.studio.editUrl);
  if (studio.protocol !== 'https:' || !studio.pathname.endsWith('/')) throw Error('Studio must use an HTTPS edit endpoint ending in /');
  const bundle = result.studio.bundle;
  if (!/^[\w-]+$/.test(bundle.mount) || !/^[\w-]+$/.test(bundle.queryParameter) ||
      !/^[a-f\d]{40}$/.test(bundle.revision) ||
      !/^https:\/\/github\.com\/[\w-]+\/[\w.-]+\.git$/.test(bundle.repository)) {
    throw Error('Studio bundle requires a safe mount/query name, pinned Git SHA and HTTPS GitHub repository');
  }
  if (result.ai) {
    const ai = result.ai;
    for (const key of ['claude', 'chatgpt']) if (!/^https:\/\/[^/\s]+\/\S*\?[^\s]*=$/.test(ai[key] ?? '')) throw Error(`ai.${key} must be an HTTPS prompt URL ending in a query parameter`);
    for (const key of ['cursor', 'vscode']) if (!/^[a-z][\w.+-]*:\/\/[^/\s]+\/\S*=$/.test(ai[key] ?? '')) throw Error(`ai.${key} must be an app-scheme URL ending in a parameter`);
    if (!/^https?:\/\/[^/\s]+/.test(ai.mcpServer ?? '')) throw Error('ai.mcpServer must be an absolute HTTP(S) URL');
    if (typeof ai.prompt !== 'string' || !ai.prompt.includes('{url}')) throw Error('ai.prompt must be a nonempty string containing {url}');
    if (!Array.isArray(ai.markdownTargets ?? []) || (ai.markdownTargets ?? []).some(name => !['claude', 'chatgpt'].includes(name))) {
      throw Error('ai.markdownTargets must be a list of chat targets that read the Markdown artifact');
    }
  }
  return result;
}

/** Preview and browser checks must use the artifact's mount, regardless of current shell settings. */
export function getBuildConfig() {
  let manifest;
  try { manifest = JSON.parse(fs.readFileSync(new URL('../build/' + config.paths.deploymentManifest, import.meta.url), 'utf8')); }
  catch { throw Error('Build deployment manifest is missing or invalid. Run pnpm build first.'); }
  if (typeof manifest.baseUrl !== 'string' || typeof manifest.url !== 'string') throw Error('Invalid build deployment manifest. Run pnpm build again.');
  return getConfig({ ...process.env, DOCS_BASE_URL: manifest.baseUrl, DOCS_URL: manifest.url });
}