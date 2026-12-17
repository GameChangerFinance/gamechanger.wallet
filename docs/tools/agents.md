# [Tools](README.md) / Build and test with agents

Use GCScript DSL MCP to build Cardano integrations with GCScript DSL. Find
wallet functions, build projects, validate scripts, and generate GCScript DSL code,
wallet links, QR codes, and dApp boilerplate.

The MCP runs the official GameChanger library remotely. Agents can use these
tools even if their harness has no shell, local filesystem, language runtime,
package manager, or general web access.

With browser support agents can run full E2E tests or dapp-wallet automations with
GameChanger Wallet, UDC and GCScript DSL.

Agents can now interact with any on-chain protocol via E2E wallet automation, UDC and a browser.

## Connect and discover tools

### Connect an MCP client

1. Open the dropdown next to **Open in Claude** beside the page title.
2. Choose your MCP client and follow its install or setup instructions. Look
   under **More options** for additional clients.
3. Start a new chat or agent session and ask it to list the GCScript DSL MCP
   tools or for example to find the documentation for `getCurrentAddress`.

For manual setup, choose **Copy MCP Server** in the same menu. Add a remote
server named `gcscript-dsl-mcp` in your client, select **Streamable HTTP**, and
paste the full URL ending in `/mcp`. The public server requires no API key.
Any client that supports remote Streamable HTTP can use this setup.

Use [https://mcp.gamechanger.finance/mcp](https://mcp.gamechanger.finance/mcp).
Paste that URL into your client if you are following this guide without access to the page menu.

### Client setup in the page menu

| Client | Connection method |
| --- | --- |
| Claude Code | Copy the command from **Claude Code** and run it in a terminal. |
| Claude Desktop | Open **Settings → Connectors**, add a custom connector, and paste the URL. |
| ChatGPT | Select **ChatGPT MCP** for custom-server setup. Your account or workspace must allow custom MCP servers. |
| Codex | Copy the command from **Codex** and run it in a terminal. |
| VS Code | Open the native installer or copy the server entry into `.vscode/mcp.json`. |
| Cursor | Open **More options → Cursor** and confirm installation in Cursor. |
| Gemini CLI | Copy the command from **More options → Gemini CLI** and run it in a terminal. |
| Antigravity | Open **MCP Servers → Manage MCP Servers → View raw config** and merge the menu entry into your configuration. |
| Windsurf | Merge the configuration from **More options → Windsurf** into `mcp_config.json`. |
| Paperclip | Open **Connectors → Add → MCP server URL**, paste the URL, check the link, and share the connector with the agents that need it. |
| n8n | Add an **MCP Client Tool** to an AI Agent, select **HTTP Streamable** and **None** for authentication, then paste the endpoint. |
| llama.cpp Web UI | Open **Settings → Manage MCP servers** and add a remote Streamable HTTP server with the URL. |
| OpenClaw | Merge the menu's Streamable HTTP server entry into your OpenClaw configuration. |
| Ollama through OpenClaw | Run `ollama launch openclaw`, then follow the OpenClaw entry to connect the server. |
| Hermes Agent | Merge the server entry into `~/.hermes/config.yaml` and start a new session. |

**Claude** and **ChatGPT** in the main menu open a chat with the current page as
context. Use the MCP setup entries above to give those clients access to tools.

### Find the right tool

Start with `docs_use_cases` when you know your goal and want a tool to start
with. Use `docs_search` and `docs_fetch` to find guides and runnable examples.
Look under MCP resources for the official GCScript DSL skill. Custom clients
can call `tools/list` for tool arguments and `gcscript_capabilities` for the
installed library and Studio versions and the GC library method mappings.

## Use Cases

Check [schema and QR options](#schema-and-qr-options) when planning a flow
that requires validation or QR rendering.

These are some basic use cases:

- **Build and validate a GCScript project.** Use `gcscript_schema_search`, `gcscript_schema_get`, `gcscript_build_file`, `gcscript_validate_file`.
- **Open editable JSONC or a multi-file project in Studio.** Use `ide_open_file`, `ide_open_project`.
- **Deliver an intent through a wallet URL, QR, NFC, or constrained hardware.** Use `gcscript_encode_url`, `gcscript_encode_qr`, `gcscript_encodings_msg_decoder`.
- **Generate frontend or backend boilerplate.** Use `gcscript_snippet_html`, `gcscript_snippet_html_zero`, `gcscript_snippet_react`, `gcscript_snippet_button`, `gcscript_snippet_express`, `ide_output_url_query_params`.
- **Encode and decode JSON with a custom URL pattern.** Use `gcscript_encodings_url_encoder`, `gcscript_encodings_url_decoder`, `gcscript_encodings_qr_encoder`.
- **Automate use of Cardano dapps or E2E tests in a browser with GameChanger Wallet, test with burner wallets.** Use `docs_search`, `docs_fetch`, `gcscript_encode_url`.

## Build, validate, and open in Studio

- For language reference, search with `gcscript_schema_search` and retrieve a 
  fragment with `gcscript_schema_get`. Set `variant` to `min` for a smaller schema, 
  or `full` for detailed metadata with examples and return types. 
  Select a specific document and JSON Pointer when you only need one field.
- Send source JSON or JSONC to `gcscript_build_file`. A multi-file project also accepts
  a `files` object keyed by relative paths and an absolute `app:///` entry URI.
  Imports resolve inside that virtual filesystem. Use `gcscript_validate_file`
  to validate the resulting strict JSON.
- Generate an editable Studio link with `ide_open_file` for one source file or
  `ide_open_project` for a project with an active file. Give the user the
  returned `url`. Their browser opens Studio and loads the sources from the
  link, with JSONC comments preserved. For a project that exceeds the inline
  link limit, export a ZIP or TAR.GZ and import it in Studio.
- Generate a wallet link with `gcscript_encode_url` when the user wants to open
  the intent in GameChanger Wallet. Use `ide_output_url_query_params` when an
  integration needs just the UDC query parameters as an object.
- Use `gcscript_encode_url`, `gcscript_encode_qr` or a `gcscript_snippet_*` tool
  to produce the final output. Pass source and virtual files directly to the
  output tool to build and generate in one call. Choose `html-zero` when you
  need a dependency-free browser snippet or to learn how to integrate using 
  native language primitives for integrating on any language and platform.
  Basically `json` parser, `url` encoder, `base64` and optionally `gzip`.

For example, ask your agent to find the schema for `getCurrentAddress`, build
a script that exports the address, and return a Preprod UDC URL and an editable
Studio link for humans. The wallet runs the intent when the recipient opens the UDC URL.

## Schema and QR options

Choose `min` for a compact schema or `full` for detailed definitions.
Validation uses the schema snapshot packaged with the Worker. QR tools support
SVG for scalable output and PNG for MCP clients that display images inline.

## Integrate through links, QR codes, and NFC

A UDC URL can be used in a browser, document, chat, email, QR code, or NFC
tag that supports a URL record. Check the size of the generated URL against the
limits of your transport and device. For static media or constrained hardware like ESP8266
ESP-01 you can serve a precomputed URL or construct a compact UDC request.
[Cardano-Relay](https://github.com/GameChangerFinance/cardano-relay) is a
working ESP-01 integration. See [URL Patterns](../universal-dapp-connector/url-patterns.md)
for the URL format, return parameters, and network routing.

## Automate real dapp-wallet usage and tests in a browser

GameChanger Wallet is the only production Cardano wallet built to support
real browser-automated dapp-wallet usage, and end-to-end tests with disposable, 
non-custodial burner wallets and no password entry. The browser manages encryption.
For transaction tests, use a burner on Preprod and submit with `noWait`.
Run each test in a dedicated normal browser profile with local storage
enabled. Burners are unavailable in private or incognito mode and when the
browser cannot persist local storage but you have plenty of other wallet types 
and setups.

1. Open [GameChanger Wallet on Preprod](https://wallet.gamechanger.finance/?networkTag=preprod)
   in a fresh browser profile. First-time onboarding can create a default
   burner. If you have no burner yet, you can also create one from
   [the start page](https://wallet.gamechanger.finance/start?networkTag=preprod).
   In an existing profile, use the wallet selector to create a dedicated
   **Burner**. Check that the wallet shows **Cardano Pre-Production Testnet**.
2. For a transaction test, fund the burner first. With a zero balance on
   Preprod, allow 30–60 seconds on the dashboard, DApp Connector, or GCScript
   Studio for the airdrop offer. On the dashboard, select **Get Started!**,
   continue through **Claiming Airdrop!**, review and sign the request, and
   verify that the balance shows tADA. You can also fund the public Preprod
   address with the [official Cardano testnet faucet](https://docs.cardano.org/cardano-testnet/tools/faucet/).
   Use **Show address QR** in the wallet header if someone else is funding
   the test.
3. Launch your dapp's Preprod UDC URL in the same browser profile. Start with
   a read-only intent such as `getCurrentAddress`. For a transaction test,
   send a small amount of tADA to the burner's own address. Verify the network,
   recipient, amount, and fees in the wallet's review before signing.
4. Submit with `submitTxs` in `noWait` mode. The wallet continues once the
   backend's Ogmios accepts the submission. The `parallel` and `sequential`
   modes can keep the wallet waiting for confirmation from Ogmios and the
   indexer. Export `buildTx`'s `txHash` in the callback, assert it in the dapp,
   then check confirmation through your chain API. Close the browser profile
   at the end of the run.

Use a dedicated mnemonic or Express/Gift wallet when your test needs a
reusable identity. For tests involving multiple signers or live or automated third-party approvals, follow the [multisig workspace guide](../workspaces/multisigs.md). 
If your test builds transactions on behalf of a wallet with keys held elsewhere,(also maybe on live or automated third-party approvals) you can follow the [Address Impersonator example](../../examples/Address%20Impersonator.md) and let wallet signer collect the required signatures on real time with Unimatrix Sync.

You can even provide the WitnessSet CBOR manually via GCScript DSL.

The generation and validation tools run through MCP. The browser test runs the
live wallet and the dapp in a browser-capable test runner. See
[Burner Wallets](../workspaces/addresses.md#the-default-address) and the
[Transactions Quick Start](../transactions/quick-start.md).

## MCP tool catalog

Call `tools/list` for current arguments or see [Use Cases](#use-cases) for
workflows and examples. A URL result can be shared as a link. QR codes,
snippets, and archives are returned inside the MCP response. PNG normally
arrives as an image block. Where offered, use `delivery: "file"` for an
embedded attachment or `delivery: "base64"` for encoded bytes.

| Tool | What it does |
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
