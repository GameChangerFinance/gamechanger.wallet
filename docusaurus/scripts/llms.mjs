/**
 * LLM-facing text artifacts, built only from generated page metadata.
 * `llms.txt` follows the llmstxt.org index shape; `llms-full.txt` carries the
 * canonical Markdown verbatim, so both remain disposable build output.
 */

/** One-line descriptions keep the index readable without inventing prose. */
export function summarize(value, limit) {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  const boundary = cut.lastIndexOf(' ');
  return (boundary > limit * 0.6 ? cut.slice(0, boundary) : cut).replace(/[\s,;:.]+$/, '') + '…';
}

const linkText = value => String(value).replace(/[[\]]/g, character => '\\' + character);

/** Entries carry site-relative routes; consumers need absolute URLs. */
const absolute = (origin, url) => /^https?:/i.test(url) ? url : origin + url;

export function llmsIndex({ config, sections, origin }) {
  const root = origin + config.baseUrl;
  const lines = [`# ${config.title}`, '', `> ${config.tagline}`, '', config.description, '',
    `Machine-readable index of every page at ${root}. Complete text: ${root}${config.llms.full}`, ''];
  for (const section of sections) {
    if (!section.entries.length) continue;
    lines.push(`## ${section.label}`, '');
    for (const entry of section.entries) {
      lines.push(`- [${linkText(entry.title)}](${absolute(origin, entry.url)})${entry.description ? ': ' + entry.description : ''}`);
    }
    lines.push('');
  }
  lines.push('## Optional', '', `- [${config.llms.full}](${root}${config.llms.full}): Canonical text of every page above, in reading order.`, '');
  return lines.join('\n');
}

/** Section and page markers make the concatenation unambiguous for parsers. */
export function llmsFull({ config, sections, origin }) {
  const header = [`# ${config.title}`, '', `> ${config.tagline}`, '', config.description, '',
    `Full canonical text of the documentation at ${origin + config.baseUrl}, in reading order.`,
    `Source: ${config.repository} (branch ${config.sourceBranch}). Generated at build time; edit the canonical Markdown, never this file.`, ''];
  const body = [];
  const seen = new Set();
  for (const section of sections) {
    const entries = section.entries.filter(entry => !seen.has(entry.source));
    if (!entries.length) continue;
    body.push(`<!-- section: ${section.label} -->`, '');
    for (const entry of entries) {
      seen.add(entry.source);
      const sourcePath = entry.source.split('/').map(encodeURIComponent).join('/');
      body.push(`<!-- page: ${entry.source} -->`, `# ${entry.title}`, '',
        `URL: ${absolute(origin, entry.url)}`, `Original: ${config.repository}/blob/${config.sourceBranch}/${sourcePath}`, '', (entry.markdown ?? '').trim(), '');
    }
  }
  return [...header, ...body].join('\n');
}

/** Sidebar order becomes document order: navigation groups first, then the rest. */
export function sections(sidebar, pages) {
  const flatten = items => items.flatMap(item => typeof item === 'string' ? [item]
    : [...(item.link?.id ? [item.link.id] : []), ...flatten(item.items ?? [])]);
  const used = new Set();
  const result = [];
  for (const group of sidebar) {
    if (typeof group === 'string') continue;
    const entries = flatten(group.items).map(id => pages.get(id)).filter(entry => entry && !used.has(entry.source));
    for (const entry of entries) used.add(entry.source);
    if (entries.length) result.push({ label: group.label, entries });
  }
  const rest = [...pages.values()].filter(entry => !used.has(entry.source));
  if (rest.length) result.push({ label: 'More', entries: rest });
  return result;
}
