# GCScript documentation MCP server

A Cloudflare Worker that serves the GCScript DSL / GameChanger Wallet documentation to
MCP clients over streamable HTTP. Four read-only tools:

| Tool | Purpose |
| --- | --- |
| `search_docs` | Keyword search over page titles and text; returns excerpts with absolute URLs |
| `get_doc` | One page as canonical Markdown, by URL, site path, source filename or title |
| `get_example` | One example dapp's GCScript source with its own title, description and root type |
| `list_examples` | Every example with title, description, root type and documentation URL |

## How it gets content

Nothing is bundled or pre-indexed. Each request reads the published site:

- `{SITE_URL}llms.txt` for the index (titles, URLs, descriptions)
- `{SITE_URL}llms-full.txt` for canonical page text and section order
- `{SITE_URL}original/<source>.gcscript` for example sources

`SITE_URL` is the `vars` entry in `wrangler.jsonc` and defaults to
`https://gamechangerfinance.github.io/gamechanger.wallet/`. Both text documents are cached
per isolate for five minutes, so a deploy of the docs shows up without a Worker redeploy.
The site publishes them from `docusaurus/scripts/generate.mjs`.

## Local development

```sh
pnpm install
pnpm test                      # parsing, search, resolution and tool calls

# Run the Worker against a local docs build (pnpm build && pnpm serve in ../docusaurus):
pnpm dev --var SITE_URL:http://127.0.0.1:4178/gamechanger.wallet/
curl -s localhost:8787/        # server information and tool names

curl -s localhost:8787/mcp -H 'content-type: application/json' -d '{
  "jsonrpc": "2.0", "id": 1, "method": "tools/call",
  "params": { "name": "search_docs", "arguments": { "query": "multisig", "limit": 3 } }
}'
```

`pnpm test` fetches the published corpus; point it anywhere with
`SITE_URL=http://127.0.0.1:4178/gamechanger.wallet/ pnpm test`.

## Deploy

```sh
pnpm dlx wrangler@4.170.0 login   # once per machine
pnpm deploy                       # wrangler deploy
```

Wrangler prints the deployed URL, normally
`https://gcscript-docs-mcp.<your-subdomain>.workers.dev`. The MCP endpoint is `/mcp`.
Change `name` in `wrangler.jsonc` if that hostname is taken, and set `SITE_URL` there if
the documentation moves.

Then point the docs site at the deployment: set `ai.mcpServer` in
`../docusaurus/site.config.mjs` to `https://<deployment>/mcp`, so **Copy MCP server URL**,
Cursor and VS Code hand out the live endpoint instead of the placeholder.

## Connect a client

Claude (web or desktop): **Settings → Connectors → Add custom connector**, URL
`https://<deployment>/mcp`. No authentication header is required.

Cursor (`~/.cursor/mcp.json`) and VS Code with an MCP extension:

```json
{ "mcpServers": { "gcscript-docs": { "url": "https://<deployment>/mcp" } } }
```

## Notes

- Read-only: no write tools, no wallet access, no user data.
- No authentication, no KV, no D1: an isolate fetches and caches the two published text
  files. Add a rate limit or access policy in the dashboard before advertising the URL
  widely.
- `GET /` (or `/healthz`) reports the configured source; `GET /mcp` answers `405` and
  `DELETE /mcp` answers `204`, as streamable HTTP expects.
- Errors from the upstream site surface as tool errors naming the failing URL rather than
  as `5xx` responses.
