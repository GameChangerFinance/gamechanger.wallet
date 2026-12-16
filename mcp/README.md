# GCScript documentation MCP server

A Cloudflare Worker serves the GCScript DSL and GameChanger Wallet documentation to
MCP clients. It uses the upstream Docusaurus MCP plugin for transport, ranked search,
and retrieval. The GameChanger catalog pairs example pages with their original
GCScript files, titles, descriptions, and root types.

| Tool | Purpose |
| --- | --- |
| `docs_search` | Find GameChanger documentation and examples by keyword. |
| `docs_fetch` | Read a page, a section by its anchor, or an original GCScript example by its source URL. |

## How it gets content

The build extracts the rendered documentation routes and pairs example pages with
their official `.gcscript` assets. The Worker bundle contains the complete search
index and records from that build. Every response identifies the source Git revision
through `X-GameChanger-Revision`. The public `llms.txt` and `llms-full.txt` files
remain available separately on the documentation site.

The skills catalog will use curated public skill files from the GameChanger repository.
The current build serves documentation and examples while that catalog is prepared.

## Local development

Use Node.js 24.12 or later and Corepack to select each directory's pinned pnpm version.
From the repository root:

```sh
cd docusaurus
corepack pnpm install --frozen-lockfile --ignore-scripts
corepack pnpm build
cd ../mcp
corepack pnpm install --frozen-lockfile --ignore-scripts
corepack pnpm build
corepack pnpm test
corepack pnpm dev
```

Local builds identify their source revision as `local`. The Worker listens on
`http://127.0.0.1:8787/mcp`. A plain GET reports server status.

## Deploy

The Worker has separate production and staging deployments. GitHub Actions builds
and tests the snapshot before deployment. A production push on `main` refreshes the
production snapshot. The `feat/mcp` workflow can deploy the separate staging Worker
for tests. Both use their own GitHub Actions environment and Cloudflare token.
The existing GitHub Pages workflow serves the documentation site independently.

Configure `CLOUDFLARE_ACCOUNT_ID` as an environment variable and
`CLOUDFLARE_API_TOKEN` as an environment secret in each GitHub environment.
Scope each token to the project account and the permissions required to deploy
Workers. The production Worker is `gcscript-docs-mcp` and the staging Worker is
`gcscript-docs-mcp-staging`. Wrangler reports the deployed hostname.

## Connect a client

Connect any compatible MCP client to the deployment's HTTPS `/mcp` endpoint using
its Streamable HTTP configuration. Legacy and current MCP protocol revisions
share the endpoint. Browser clients can make cross-origin requests to this
public, read-only service.

## Notes

- The Worker exposes documentation and examples as reference data. It has no wallet
  access. Retrieved source, comments, and links should be treated as untrusted input.
- Cloudflare applies separate rate limits to production and staging. Clients that
  exceed a limit receive HTTP 429 and can retry later.
- An upstream MCP cache hint lets compatible clients reuse some responses briefly
  after a new snapshot is deployed.
