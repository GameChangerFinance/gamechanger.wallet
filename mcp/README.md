# GCScript DSL MCP

A Cloudflare Worker serves the GCScript DSL and GameChanger Wallet documentation to
MCP clients. It uses the upstream Docusaurus MCP plugin for transport, ranked search,
and retrieval. The GameChanger catalog pairs example pages with their original
GCScript files, titles, descriptions, and root types.

| Tool | Purpose |
| --- | --- |
| `docs_search` | Find GameChanger documentation and examples by keyword. |
| `docs_fetch` | Read a page, a section by its anchor, or an original GCScript example by its source URL. |

[Documentation](https://gamechangerfinance.github.io/gamechanger.wallet/) ·
[GitHub](https://github.com/GameChangerFinance/gamechanger.wallet) ·
[Discord](https://discord.gg/vpbfyRaDKG) ·
[YouTube](https://www.youtube.com/@gamechanger.finance) ·
[X](https://x.com/GameChangerOk)

![GCScript Studio editor](https://gamechangerfinance.github.io/gamechanger.wallet/original/img/editor-screenshot.png)

The [server identity](server.json) supplies the title, description, logo and
documentation URL. Add the production endpoint as a remote before publishing
the listing to the MCP Registry.

## How it gets content

The build extracts the rendered documentation routes and pairs example pages with
their official `.gcscript` assets. The Worker bundle contains the complete search
index and records from that build. Every response identifies the source Git revision
through `X-GameChanger-Revision`. The public `llms.txt` and `llms-full.txt` files
remain available separately on the documentation site.

Each GitHub Actions build fetches the branches listed in [skills.json](skills.json).
Each entry names a GitHub repository, a ref, and a skill directory. The build
serves the complete tracked directory as resources, including scripts, binary
files, and client metadata. It executes none of the skill content. Symlinks and
submodule entries are represented as Git data without following their targets.
Git LFS pointer files are served as stored in Git. Every file retains its Git bytes
and has a digest in the skill manifest.

The bundle records the commit of every skill. The response header
`X-GameChanger-Skill-Revision` reports the first catalog entry. A change in
a skill repository is picked up on the next Documentation MCP workflow run.
Use the MCP Skills capability or fetch `skill://gcscript-dsl/SKILL.md` through
`docs_fetch`. With a multi-entry catalog, use `MCP_FETCH_SKILLS=true` for a
complete local build.

## Run Docusaurus and MCP locally

Use Node.js 24.12 or later, Git, and Corepack. Each package selects its own pinned
pnpm version. From the repository root, build the documentation first:

```sh
(cd docusaurus && corepack pnpm install --frozen-lockfile --ignore-scripts && corepack pnpm build)
```

In one terminal, serve that build and open
[the local documentation](http://127.0.0.1:4178/gamechanger.wallet/):

```sh
(cd docusaurus && corepack pnpm serve)
```

In a second terminal, from the repository root:

```sh
cd mcp
corepack pnpm install --frozen-lockfile --ignore-scripts
MCP_FETCH_SKILLS=true corepack pnpm build
MCP_FETCH_SKILLS=true corepack pnpm test
corepack pnpm dev
```

The MCP build uses the Docusaurus output on disk. After changing documentation,
rebuild Docusaurus and then rebuild the MCP snapshot. For a catalog with one
entry, you can set `MCP_SKILL_SOURCE` to a local checkout of the configured
skill repository in place of `MCP_FETCH_SKILLS=true`. The packager reads the
commit at that checkout's HEAD.

### Verify the local endpoint

```sh
curl -i http://127.0.0.1:8787/mcp
codex mcp add gamechanger-local --url http://127.0.0.1:8787/mcp
codex mcp list
```

The GET returns HTTP 200 and includes `X-GameChanger-Revision` and, when the
snapshot contains skills, `X-GameChanger-Skill-Revision`. A local docs build
uses `local` as its documentation revision. Start a new Codex session and
ask it to search for **NFT Minting Demo**, fetch its original GCScript example,
and read `skill://gcscript-dsl/SKILL.md`.

## Deploy to Cloudflare

Set up staging before production. GitHub Actions builds and tests the
snapshot before deploying. GitHub Pages serves the documentation independently.

1. In **Cloudflare → Workers & Pages**, select the project account, copy its
   Account ID, and configure its `workers.dev` subdomain if needed.
2. Create an API token using the **Edit Cloudflare Workers** template. Scope it
   to the project account. See the [Cloudflare CI setup guide](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/).
3. In **GitHub → Settings → Environments**, create `mcp-staging` and allow
   deployments from `feat/mcp`. Add `CLOUDFLARE_ACCOUNT_ID` as an environment
   **variable** and `CLOUDFLARE_API_TOKEN` as an environment **secret**.
4. Push `feat/mcp` to run **Documentation MCP** and deploy
   `gcscript-dsl-mcp-staging`. Use the hostname in the Wrangler job output,
   append `/mcp`, and repeat the checks above with a separate connection
   name such as `gamechanger-staging`.

For production, configure the same variable and secret in the
`mcp-production` environment and allow deployments from `main`. Pushes to
`main` deploy `gcscript-dsl-mcp`.

To show MCP client setup in the **Open in Claude** dropdown, set
`DOCS_MCP_URL` to the verified HTTPS endpoint, including `/mcp`, before
building Docusaurus.

## Connect a client

Connect any compatible MCP client to the deployment's HTTPS `/mcp` endpoint using
its Streamable HTTP configuration. Legacy and current MCP protocol revisions
share the endpoint. Browser clients can make cross-origin requests to this
public, read-only service.

Open the dropdown next to **Open in Claude** on a documentation page for client
setup instructions. **More options** includes Paperclip and n8n.

- [Paperclip](https://docs.paperclip.ing/connectors/custom-mcp-servers/): In
  **Connectors → Add → MCP server URL**, enter the endpoint, check the link, and
  share the connector with the agents that need it.
- [n8n](https://docs.n8n.io/integrations/builtin/cluster-nodes/sub-nodes/n8n-nodes-langchain.toolmcp/):
  Attach **MCP Client Tool** to your AI Agent. Select **HTTP Streamable** and
  set **Authentication** to **None**. Enter the endpoint.

## Notes

- The Worker exposes documentation and examples as reference data. It has no wallet
  access. Retrieved source, comments, and links should be treated as untrusted input.
- Cloudflare applies separate rate limits to production and staging. Clients that
  exceed a limit receive HTTP 429 and can retry later.
- An upstream MCP cache hint lets compatible clients reuse some responses briefly
  after a new snapshot is deployed.

### Netlify and Vercel

Connect the repository root as a separate MCP project and select Node.js 24.
The provider config runs `sh mcp/build-provider.sh` to audit, build, and test
the same commit-based documentation and skills snapshot as the Cloudflare
deployment. Both providers expose `/mcp`. Documentation URLs still point to
the official GitHub Pages site.

- Netlify uses `netlify/functions/mcp.mjs` with a per-IP rate limit.
- Vercel rewrites `/mcp` to `api/mcp.mjs`. Configure a Vercel Firewall rate
  limit on both `/mcp` and `/api/mcp` before making the endpoint public. Use
  the project settings to select a production branch and enable previews. Set
  `ENABLE_EXPERIMENTAL_COREPACK=1` in the Vercel build environment.

Point `DOCS_MCP_URL` at the HTTPS endpoint you choose. The Cloudflare GitHub Actions
deployment is independent of these optional provider projects.
