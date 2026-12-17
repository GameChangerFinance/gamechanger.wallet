# GCScript DSL MCP

GCScript DSL MCP gives agents remote access to GameChanger Wallet documentation,
the official GCScript DSL skill and schemas, and GC library tools for building
and validating scripts. It generates wallet links, branded QR codes, dApp
snippets, archives, and editable GCScript Studio links.

[GameChanger documentation](https://gamechangerfinance.github.io/gamechanger.wallet/) ·
[Agent guide and client setup](../docs/tools/agents.md#connect-and-discover-tools) ·
[Server identity](server.json)

## Connect and use the server

Use a remote MCP client with **Streamable HTTP**. Open the dropdown next to
**Open in Claude** on a documentation page and choose your client, or choose
**Copy MCP Server** to paste the URL into another client. The public endpoint
requires no API key.

Call `tools/list` for argument schemas, `docs_use_cases` for workflows, and
`gcscript_capabilities` for tool mappings and versions. Use `resources/list`
and `resources/read` to access the official skill. A plain `GET /mcp` returns
deployment status, source revisions, and SHA-256 snapshot fingerprints.

## Tool catalog

| Tool | Purpose |
| --- | --- |
| `docs_search` | Search the indexed guides and runnable examples. Use a matching URL with docs_fetch. |
| `docs_fetch` | Read an indexed guide, section, or original example by URL. Use a URL returned by docs_search. |
| `docs_use_cases` | Return the complete agent guide as Markdown, including workflows and tool examples. |
| `gcscript_capabilities` | Return authoring tool mappings, library and Studio versions, and snapshot fingerprints. Use tools/list for the complete catalog and arguments. |
| `gcscript_schema_search` | Search the bundled Wallet schema and return matching document names and JSON Pointers. Defaults to min; use the results with gcscript_schema_get. |
| `gcscript_schema_get` | Read one bundled schema document or an exact JSON Pointer fragment. Defaults to min. Use a narrower pointer if the result is too large. |
| `gcscript_download_schema` | Return the entire min or full schema snapshot in the MCP response. Defaults to min. Use gcscript_schema_get for a smaller result. |
| `gcscript_get_schema_def_of` | Resolve a GC schema definition key to its schema fragment. Use gcscript_schema_get if you already have a document and JSON Pointer. |
| `gcscript_build_file` | Compile GCScript JSONC to strict JSON. Provide source text and optional virtual files for app:// imports. Defaults to full schema validation; returns the built JSON value. |
| `gcscript_validate_file` | Check strict GCScript JSON against the selected schema and return a diagnostic report. Defaults to full. Use gcscript_build_file for JSONC with comments or imports. |
| `ide_open_file` | Generate an editable GCScript Studio URL and return it in url. The link embeds one source file, including JSONC comments. Share it for the user to open in Studio. |
| `ide_open_project` | Generate an editable GCScript Studio URL and return it in url. The link embeds virtual project files, directories, and the selected active file. Share it for the user to open in Studio. |
| `ide_output_url_query_params` | Return only the query parameters of a GameChanger Wallet UDC URL as a parameters object. Use gcscript_encode_url for the complete wallet link. |
| `gcscript_encode_url` | Generate a complete GameChanger Wallet UDC URL from strict JSON or a virtual JSONC project. Return the link for a user or app to open the wallet intent. |
| `gcscript_decode_url` | Decode a GameChanger UDC run URL or wallet callback URL and return its JSON payload. The tool reads the supplied URL text without fetching it. |
| `gcscript_encode_qr` | Generate a GameChanger Wallet UDC QR from strict JSON or a virtual JSONC project. Defaults to a styled boxed PNG; choose printable or SVG as needed. |
| `gcscript_encodings_url_encoder` | Pack strict JSON into a supplied URL pattern and return the complete custom URL. Use gcscript_encode_url for a standard GameChanger Wallet link. |
| `gcscript_encodings_url_decoder` | Extract and decode JSON from a URL matching the supplied pattern and placeholder. The tool reads the supplied URL text without fetching it. |
| `gcscript_encodings_qr_encoder` | Pack strict JSON into a supplied URL pattern and render the custom URL as a PNG or SVG QR. Use gcscript_encode_qr for a standard styled GameChanger Wallet QR. |
| `gcscript_snippet_button` | Generate an HTML button that opens the wallet intent. Return the markup for embedding in a page. |
| `gcscript_snippet_html` | Generate a standalone HTML page with an interactive form for a GameChanger dApp. Return the HTML source. |
| `gcscript_snippet_html_zero` | Generate dependency-free HTML for running a wallet intent. Return the HTML source. |
| `gcscript_snippet_express` | Generate JavaScript source for an Express integration example, including a wallet result callback. |
| `gcscript_snippet_react` | Generate a standalone HTML page that loads React from a CDN and renders a GameChanger dApp. Return the HTML source. |
| `gcscript_encodings_msg_encoder` | Encode strict JSON as a GC message with a format header that identifies the codec. |
| `gcscript_encodings_msg_decoder` | Decode a GC message with a format header and return its JSON value. |
| `gcscript_encodings_gzip_encoder` | Compress strict JSON with gzip and return the encoded transport string. |
| `gcscript_encodings_gzip_decoder` | Decode a GC gzip transport string and return its JSON value. |
| `gcscript_encodings_base64url_encoder` | Encode strict JSON as Base64URL without a GC message header. |
| `gcscript_encodings_base64url_decoder` | Decode a Base64URL transport string and return its JSON value. |
| `gcscript_hash_code` | Parse the input as strict JSON and return the GC library hash of that JSON value. |
| `gcscript_virtual_filesystem_to_zip` | Create a ZIP archive from a virtual files map and return it in the MCP response. |
| `gcscript_zip_to_virtual_filesystem` | Read a ZIP archive supplied as a Base64 data URI and return a virtual files map with Base64 file contents. |
| `gcscript_virtual_filesystem_to_tar_gz` | Create a TAR.GZ archive from a virtual files map and return it in the MCP response. |
| `gcscript_tar_gz_to_virtual_filesystem` | Read a TAR.GZ archive supplied as a Base64 data URI and return a virtual files map with Base64 file contents. |
| `gcscript_buffer_to_data_uri` | Convert UTF-8 text or Base64-encoded bytes to a data URI using the selected MIME type. |
| `gcscript_data_uri_to_buffer` | Decode a data URI and return its bytes as Base64 text. |

The Studio link tools return `url` with editable source embedded. Give that
link to the user to open in Studio. To open an intent in the wallet, use the
UDC link from `gcscript_encode_url`. For code that only needs the query
parameters, `ide_output_url_query_params` returns `parameters` as an object.

For production wallet intents pass `network: "mainnet"`. Use `"preprod"` for
Cardano testnet. Build and output tools accept JSONC and virtual project files.
Use `min` for concise schema results or `full` for details. QR tools return PNG
or SVG. Where supported, choose `delivery: "file"` for an embedded attachment
or `delivery: "base64"` for raw encoded bytes. Generated artifacts stay in the
MCP result.

## Run and test locally

From the repository root with Node.js 24.12 or later, Git, and Corepack:

```sh
(cd docusaurus && corepack pnpm install --frozen-lockfile --ignore-scripts && corepack pnpm build)
cd mcp
corepack pnpm install --frozen-lockfile --ignore-scripts
MCP_FETCH_SKILLS=true corepack pnpm build
MCP_FETCH_SKILLS=true corepack pnpm test
corepack pnpm dev
```

The Worker runs at `http://127.0.0.1:8787/mcp`. In another terminal verify its
status and chat client setup:

```sh
curl -i http://127.0.0.1:8787/mcp
codex mcp add gamechanger-local --url http://127.0.0.1:8787/mcp
codex mcp list
```

Ask your client to find **NFT Minting Demo** and fetch its original GCScript.
To serve the docs separately, run `corepack pnpm serve` from `docusaurus/` and
open [the local site](http://127.0.0.1:4178/gamechanger.wallet/). Rebuild the
docs before rebuilding the MCP snapshot when the source pages change.
For a Cloudflare bundle check, run
`corepack pnpm run deploy --env staging --dry-run` from `mcp/`.

Set `MCP_SCHEMA_MODE=bundled` to use the verified schema pair without network
access to the schema host. For a catalog with one skill entry, set
`MCP_SKILL_SOURCE` to a local checkout of the configured skill repository
instead of fetching it. The build reads the commit at that checkout's HEAD.

## Deploy to Cloudflare Workers

Cloudflare runs on Workers Free with SQLite-backed Durable Objects. Requests
are processed in memory. The Worker applies the general rate limit before
forwarding MCP POSTs, and the object applies the authoring quota per operation.
Staging and production use separate quotas. Retry HTTP 429 responses after the
rate window and send large authoring operations individually.

### GitHub Actions with live schema refresh

Use the **Documentation MCP** workflow to fetch and verify both official
schemas, build and test the snapshot, and deploy the resulting artifact. If
either download fails or returns an invalid document, the verified pair in
`schema-snapshot/` serves as fallback. Check `snapshot.schemaSource` in
`GET /mcp` to see which source the build used.

1. In GitHub, set the repository variable `MCP_DEPLOY_WITH_GITHUB_ACTIONS` to
   `true`. Disconnect Workers Builds for any Worker deployed by this workflow.
2. Configure the `mcp-staging` GitHub environment for pushes to `feat/mcp`, if
   you use staging. Configure `mcp-production` for pushes to `main`.
3. In each environment, set the `CLOUDFLARE_ACCOUNT_ID` variable and the
   `CLOUDFLARE_API_TOKEN` secret with Workers deployment access.
4. The workflow publishes `gcscript-dsl-mcp-staging` for `feat/mcp` and
   `gcscript-dsl-mcp` for `main`. Confirm the revision with `GET /mcp`.

[Cloudflare GitHub Actions authentication](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)

### Cloudflare Workers Builds with bundled schemas

Connect the repository in **Workers & Pages → Create application → From Git
repository**. Use repository root, leave the build command empty, and set the
deploy command to `sh mcp/deploy-cloudflare.sh`. Connect `main` to
`gcscript-dsl-mcp` and, if needed, `feat/mcp` to
`gcscript-dsl-mcp-staging`. Leave preview builds disabled. Workers Builds
manages the deploy credentials and uses the verified schema pair from the repo.

#### Refresh the bundled schemas

From the repository root, run the following with Node.js and curl:

```sh
sh mcp/refresh-schemas.sh
git diff -- mcp/schema-snapshot/
```

The script downloads both official schemas, checks their size and JSON structure,
and calculates their SHA-256 digests before replacing the bundled pair and its
manifest. Commit the reviewed snapshot to the branch connected to Workers Builds.
The next deploy uses that snapshot. Workers Builds manages its own credentials,
so this workflow does not require a Cloudflare token in GitHub.

### Publish the production URL in the docs menu

Use the production Worker URL ending in `/mcp`, or attach a dedicated custom
domain such as `mcp.example.com` to the production Worker in **Settings →
Domains & Routes → Add → Custom Domain**. Cloudflare creates the DNS and TLS
configuration for a hostname in your Cloudflare zone. Use a new subdomain
so the Worker serves all paths on that hostname while existing hosts keep their
current routing.

After verifying `GET /mcp`, set the GitHub repository variable
`DOCS_MCP_URL` to the complete HTTPS MCP URL. The **Documentation Pages**
workflow reads it when building the menu. Run the Pages workflow on `main`
after setting the variable, or let the next push to `main` rebuild the site.

[Cloudflare Worker Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)

## Deploy to Netlify or Vercel

Import the repo with its root directory unchanged and select Node.js 24.
Netlify uses [netlify.toml](../netlify.toml) and the public route `/mcp`.
On Vercel select the **Other** framework preset so
[vercel.json](../vercel.json) supplies the build command and the `/mcp`
rewrite. For a public Vercel deployment, configure Firewall rate limits for
`/mcp` and `/api/mcp`. Netlify applies the configured per-IP function limit.
Provider request and response limits apply before MCP limits.

Both adapters serve the same MCP protocol and use disposable Node worker
threads for authoring. Confirm the deployment with `GET /mcp` and connect
your client to its HTTPS `/mcp` endpoint.

## Snapshot inputs

The server indexes the rendered Docusaurus routes and their original GCScript
examples. It packages the complete tracked skill directories listed in
[skills.json](skills.json) as MCP resources. Symlink, submodule and Git LFS
pointer entries are served as Git data. The build treats skill files as data.

The MCP installs the same [GC package](use_modules/gclib/README.md) on each
provider. It uses the official QR styles and licensed Noto Sans fonts for
headless PNG rendering. The schema validators are compiled from the packaged
min and full schema snapshots.

# Thanks

Special thanks to *Ian* and *Intersect MBO Developer Experience* efforts that helped start this MCP project. Thanks for your PRs! 