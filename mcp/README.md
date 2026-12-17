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

## Authoring tools

See [Build and test with agents](../docs/tools/agents.md) for client workflows.
The authoring tools use the official GC library and the current full and min
schema snapshots fetched at build time. Build and validation accept only input
text and virtual project files. Artifact generation can build JSONC and
produce its requested output in the same call.

Cloudflare Free processes MCP POSTs in SQLite-backed Durable Objects using
precompiled validators and the bundled QR renderer. The runtime does not use
Durable Object storage. The Worker applies the general rate limit before
forwarding a request, and the object applies the authoring quota per operation.
Project files and inputs stay in memory. Cloudflare enforces the account's CPU
and memory limits. Local Node tests also exercise the native GC implementation.

### Bundled GC library

The MCP installs the GameChanger package from `use_modules/` using the frozen
pnpm lockfile. Local builds, Cloudflare Workers Builds, and GitHub Actions use
the same archive. The build generates validators from the official schema
snapshots and embeds the licensed DejaVu Sans font and PNG rasterizer.

To refresh the package, build and test the standard GC library targets in the
local library checkout. Run `pnpm pack` there, place the resulting archive in
`use_modules/`, and update the MCP file dependency, lockfile, and package
provenance. See [package provenance](use_modules/README.md).

Send a plain `GET /mcp` to inspect the deployed version, repository revisions,
and SHA-256 fingerprints for docs, skills, both schema variants, and runtime
sources. In an MCP client, `gcscript_capabilities` also includes the tool-to-GC
method mapping and the same snapshot hash.

GitHub Actions fetches both schemas from GameChanger Wallet and packages them
with the Worker. If either download fails or
returns an invalid document, the build logs the failure and uses the verified
pair in `schema-snapshot/`. Check `snapshot.schemaSource` for the source mode
and the download date of the bundled pair. To refresh the bundled copy, save
both official JSON responses and update their SHA-256 values and download date
in `schema-snapshot/manifest.json`.

Use `network: "mainnet"` for production UDC output or `"preprod"` for testnet.
The URL and QR tools expose `refAddress`, network routing, encoding, and custom
URL patterns. PNG QR output uses MCP's native image block. Text snippets are
returned as source. Set `delivery: "file"` for a QR, archive, or snippet to
receive an embedded MCP attachment with a filename. Embedded artifact URIs
identify bytes in that response. The server has no artifact hosting route.

## Deploy to Cloudflare

For schema refreshes on every build, use the GitHub Actions deployment below.
For direct deployment with the verified schema copy checked into the repository,
use [Cloudflare Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)
to deploy the MCP from GitHub. Start with staging.

1. In **Workers & Pages → Create application → From Git repository**,
   connect GitHub and select `GameChangerFinance/gamechanger.wallet`.
2. Name the Worker `gcscript-dsl-mcp-staging` and select `feat/mcp` as its
   deployment branch. For production, create `gcscript-dsl-mcp` with `main`.
3. Leave the root directory at the repository root and the build command empty.
   Set **Deploy command** to `sh mcp/deploy-cloudflare.sh`. Leave preview builds
   disabled for these Workers.
4. After a successful deploy, open the Worker's URL with `/mcp` appended and
   verify the revision using the checks above.

Workers Builds manages the Cloudflare credentials. The deploy command installs
the pinned dependencies, builds Docusaurus, fetches the official skill sources,
tests the snapshot, and deploys the Worker for the connected branch. GitHub
Pages continues to serve the documentation.

The Worker deploys on Cloudflare Free with the complete tool catalog.
Check the deployment's CPU metrics when testing large projects and QR outputs.

### Deploy from GitHub Actions with refreshed schemas

Enable the repository variable `MCP_DEPLOY_WITH_GITHUB_ACTIONS=true` only when
Workers Builds is disconnected. In GitHub, configure `mcp-staging` for
`feat/mcp` and `mcp-production` for `main`. In each environment, set the
`CLOUDFLARE_ACCOUNT_ID` variable and the `CLOUDFLARE_API_TOKEN` secret with
[Workers deployment access](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/).
The **Documentation MCP** workflow always builds and tests the snapshot on its
configured triggers. The deploy job uploads that artifact directly and does
not fetch schemas from Cloudflare.

To show MCP client setup in the **Open in Claude** dropdown, set
`DOCS_MCP_URL` to the verified production HTTPS endpoint, including `/mcp`.
Set it as a GitHub Actions repository variable for the **Documentation Pages**
workflow or export it before a local Docusaurus build.

### Alternative deployments on Netlify and Vercel

Import this repository with its root directory unchanged. Use Node.js 24.
Netlify reads `netlify.toml`. On Vercel select the **Other** framework preset
and let `vercel.json` supply the build command and route. Connect clients to
the deployment's HTTPS `/mcp` endpoint.

Both providers build the same snapshot and use the same MCP handler. Each
authoring call gets a disposable Node worker thread with an execution timeout
and a per-instance concurrency limit. Netlify configures an IP rate limit on
the function. Configure a rate limit for `/mcp` and `/api/mcp` in Vercel
Firewall for public deployments. The providers' own request and response limits
apply before the MCP limits. Use Cloudflare for the largest project and artifact
payloads.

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
  exceed a limit receive HTTP 429 and can retry later. Authoring operations
  count individually inside a legacy batch. Send large operations as individual
  calls to get the full response budget.
- An upstream MCP cache hint lets compatible clients reuse some responses briefly
  after a new snapshot is deployed.
