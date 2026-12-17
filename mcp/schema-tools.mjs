import limits from './config.mjs';

const encoder = new TextEncoder();
export const bytes = value => encoder.encode(value).byteLength;

export function schemaEntry(schemas, variant) {
  const name = variant ?? 'min';
  const selected = schemas?.[name];
  if (!selected?.documents || !Array.isArray(selected.index)) {
    throw Error('The official ' + name + ' schema snapshot is unavailable on this deployment.');
  }
  return selected;
}

function resolvePointer(value, pointer) {
  if (!pointer) return value;
  if (!pointer.startsWith('/') || /~(?![01])/.test(pointer)) throw Error('Use a valid JSON Pointer.');
  for (const token of pointer.slice(1).split('/')) {
    const key = token.replaceAll('~1', '/').replaceAll('~0', '~');
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, key)) throw Error('Schema pointer not found.');
    value = value[key];
  }
  return value;
}

export function schemaGet(schemas, { variant, document, pointer = '' }) {
  const schema = schemaEntry(schemas, variant);
  if (!Object.hasOwn(schema.documents, document)) throw Error('Schema document not found. Search for its name first.');
  const value = resolvePointer(schema.documents[document], pointer);
  if (bytes(JSON.stringify(value)) > limits.schemaFragmentBytes) throw Error('Select a narrower JSON Pointer or use the min schema.');
  return { variant: variant ?? 'min', source: schema.url, revision: schema.revision, document, pointer, schema: value };
}

export function buildSchemaIndex(documents) {
  const entries = [];
  for (const [document, root] of Object.entries(documents)) {
    const pending = [[root, '', document]];
    while (pending.length) {
      const [node, pointer, name] = pending.pop();
      if (!node || typeof node !== 'object') continue;
      if (!Array.isArray(node) && (!pointer || node.title || node.description || node.$ref || /\/(?:properties|definitions|\$defs)\/[^/]+$/.test(pointer))) {
        entries.push({ document, pointer, name, title: String(node.title ?? ''), description: String(node.description ?? '').slice(0, 500) });
      }
      for (const [key, child] of Object.entries(node)) {
        if (child && typeof child === 'object') {
          pending.push([child, pointer + '/' + key.replaceAll('~', '~0').replaceAll('/', '~1'), key]);
        }
      }
    }
  }
  return entries;
}

export function schemaSearch(schemas, { query, variant, limit = 8 }) {
  const schema = schemaEntry(schemas, variant);
  const phrase = query.trim().toLowerCase();
  if (!phrase) throw Error('Enter a schema query.');
  const words = phrase.split(/\s+/);
  const ranked = [];
  for (const entry of schema.index) {
    const name = entry.name.replace(/\.json$/, '').toLowerCase();
    const text = (entry.title + ' ' + entry.description + ' ' + entry.pointer).toLowerCase();
    const matches = words.filter(word => name.includes(word) || text.includes(word)).length;
    if (matches) ranked.push({ entry, score: matches * 4 + (name === phrase ? 80 : 0) + (text.includes(phrase) ? 15 : 0) + (!entry.pointer ? 1 : 0) });
  }
  const hits = ranked.sort((a, b) => b.score - a.score).slice(0, limit).map(({ entry }) => entry);
  return { variant: variant ?? 'min', source: schema.url, revision: schema.revision, hits };
}
