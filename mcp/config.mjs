/** Published per-request limits. Measure UTF-8 bytes, not JavaScript characters.
 * The Cloudflare rate-limit bindings are configured in the root wrangler.jsonc.
 */
export default Object.freeze({
  requestBytes: 8 * 1024 * 1024,
  projectBytes: 5 * 1024 * 1024,
  fileBytes: 4 * 1024 * 1024,
  fileCount: 256,
  inputDepth: 64,
  inputNodes: 200_000,
  qrImageDimension: 2048,
  outputBytes: 12 * 1024 * 1024,
  inlineArtifactBytes: 256 * 1024,
  // Keep the full artifact allowance for text clients and structured clients.
  // The second serialization adds escaping to the text representation.
  responseBytes: 36 * 1024 * 1024 + 64 * 1024,
  authoringBatchCalls: 4,
  schemaFragmentBytes: 256 * 1024,
  schemaBuildBytes: 8 * 1024 * 1024,
  schemaMatches: 25,
  schemaFetchMs: 20_000,
  executionMs: 25_000,
  concurrentExecutions: 4,
  // Keep imported GC processes ready. Every process exits after one job.
  standbyExecutions: 2,
  // Matches Studio's published inline decoder limits. Long URLs may still be
  // subject to shorter limits in individual browsers, clients, or proxies.
  studioEncodedBytes: 2 * 1024 * 1024,
  studioDecodedBytes: 8 * 1024 * 1024,
  schemaUrls: Object.freeze({
    min: 'https://wallet.gamechanger.finance/schema/api/v2/index.json.min',
    full: 'https://wallet.gamechanger.finance/schema/api/v2/index.json.full',
  }),
});
