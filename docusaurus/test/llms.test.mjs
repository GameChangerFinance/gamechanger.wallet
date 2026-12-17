import assert from 'node:assert/strict';
import { test } from 'node:test';
import config from '../site.config.mjs';
import { llmsFull, llmsIndex, sections, summarize } from '../scripts/llms.mjs';

const page = (id, source, extra = {}) => [id, { title: id, url: config.url + config.baseUrl + source.replace(/\.md$/, '/'), source, description: `About ${id}`, markdown: `# ${id}\n\nBody of ${id}.`, ...extra }];

function sample() {
  const pages = new Map([page('a', 'README.md'), page('b', 'docs/guide.md'), page('c', 'docs/api.md'), page('d', 'examples/demo.md', { title: 'Demo' })]);
  const sidebar = [
    { type: 'category', label: 'Start here', items: ['a'] },
    { type: 'category', label: 'Guides', items: ['b', { type: 'category', label: 'Nested', collapsed: true, items: ['c'] }] },
    'd',
  ];
  return { config, sections: sections(sidebar, pages) };
}

test('summaries collapse whitespace and truncate on a word boundary', () => {
  assert.equal(summarize('  one\n\ntwo   three  ', 240), 'one two three');
  assert.equal(summarize('', 240), '');
  assert.equal(summarize(undefined, 240), '');
  const long = summarize('word '.repeat(80), 60);
  assert.ok(long.length <= 61, long);
  assert.match(long, /\w…$/);
});

test('sidebar order, nesting and unlisted pages keep every document exactly once', () => {
  const { sections: result } = sample();
  assert.deepEqual(result.map(section => section.label), ['Start here', 'Guides', 'More']);
  assert.deepEqual(result[1].entries.map(entry => entry.title), ['b', 'c']);
  assert.deepEqual(result[2].entries.map(entry => entry.title), ['Demo']);
  assert.equal(result.flatMap(section => section.entries).length, 4);
});

test('the index uses absolute page URLs and the script description', () => {
  const { config: site, sections: result } = sample();
  const index = llmsIndex({ config: site, sections: result, origin: site.url });
  assert.match(index, /^# GCScript DSL Docs\n\n> /);
  assert.match(index, /^- \[b\]\(https:\/\/gamechangerfinance\.github\.io\/gamechanger\.wallet\/docs\/guide\/\): About b$/m);
  assert.match(index, new RegExp(`\\[llms-full\\.txt\\]\\(${site.url}${site.baseUrl}${site.llms.full}\\)`));
  assert.equal(index.match(/\]\(/g).length, 5);
});

test('index link text escapes brackets that would break the entry', () => {
  const { config: site } = sample();
  const index = llmsIndex({ config: site, origin: site.url,
    sections: [{ label: 'Guides', entries: [{ title: 'Arrays [indexed]', url: site.baseUrl + 'x/', description: '' }] }] });
  assert.match(index, /- \[Arrays \\\[indexed\\\]\]/);
  assert.match(index, /\)\n\n## Optional/);
});

test('site-relative routes are published as absolute URLs', () => {
  const { config: site } = sample();
  const result = [{ label: 'Guides', entries: [{ title: 'Guide', url: site.baseUrl + 'docs/guide/', description: 'About it', source: 'docs/guide.md' }] }];
  const index = llmsIndex({ config: site, sections: result, origin: site.url });
  const full = llmsFull({ config: site, sections: result, origin: site.url });
  assert.match(index, /\]\(https:\/\/gamechangerfinance\.github\.io\/gamechanger\.wallet\/docs\/guide\/\)/);
  assert.match(full, /URL: https:\/\/gamechangerfinance\.github\.io\/gamechanger\.wallet\/docs\/guide\//);
  assert.doesNotMatch(full, /URL: \/gamechanger/);
});

test('full text marks every page and keeps canonical Markdown intact', () => {
  const { config: site, sections: result } = sample();
  const full = llmsFull({ config: site, sections: result, origin: site.url });
  assert.match(full, /<!-- section: Guides -->/);
  assert.match(full, /<!-- page: docs\/guide\.md -->\n# b\n\nURL: https:\/\/gamechangerfinance\.github\.io\/gamechanger\.wallet\/docs\/guide\//);
  assert.match(full, /Original: https:\/\/github\.com\/GameChangerFinance\/gamechanger\.wallet\/blob\/main\/docs\/guide\.md/);
  assert.match(full, /# b\n\nURL: .*\nOriginal: .*\n\n# b\n\nBody of b\./);
  assert.equal(full.match(/<!-- page: /g).length, 4);
});

test('full text encodes source URL segments without changing the source marker', () => {
  const { config: site } = sample();
  const source = 'examples/🚀 Pay me 1 ADA.md';
  const entry = { title: 'Example', url: site.baseUrl + 'examples/pay/', source, markdown: 'Example body.' };
  const full = llmsFull({ config: site, origin: site.url, sections: [{ label: 'Examples', entries: [entry] }] });
  assert.ok(full.includes('<!-- page: examples/🚀 Pay me 1 ADA.md -->'));
  assert.ok(full.includes('/examples/%F0%9F%9A%80%20Pay%20me%201%20ADA.md'));
});
