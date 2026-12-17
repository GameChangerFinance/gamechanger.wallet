# [Tools](README.md) / Build and test with agents

Use GCScript DSL MCP to discover wallet functions, build projects, validate
scripts, and generate integration outputs. The MCP runs the official GameChanger
library remotely. Agents can use it from a harness that can call MCP tools,
including one without a shell, local filesystem, language runtime, package
manager, or general web access.

## Connect and discover tools

Use the public HTTPS endpoint supplied by your deployment, including `/mcp`,
with an MCP client that supports Streamable HTTP. Open the page menu in this
documentation for connection instructions when the endpoint is configured.

Start with `docs_use_cases` when you know what you want to do but do not know
which tool to call. Use `gcscript_capabilities` for the installed library and
Studio revisions and the mapping from tool names to GC library methods.
`docs_search` and `docs_fetch` return guides and runnable examples. The official
GCScript DSL skill is available through MCP resources.

See the [tool catalog](#mcp-tool-catalog) for individual inputs and availability.

## Use Cases

Check [schema and QR options](#schema-and-qr-options) when planning a flow
that requires validation or QR rendering.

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
- Use `ide_open_file` to open JSONC in GCScript Studio with comments preserved,
  or `ide_open_project` to open the project and select its active file. For a
  project that exceeds the inline link limit, export a ZIP or TAR.GZ and import
  it in Studio.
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

Connect an MCP client to the deployment's HTTPS `/mcp` endpoint using
Streamable HTTP. Call `tools/list` for the current argument schemas and
`gcscript_capabilities` for library versions, method mappings, and the snapshot
fingerprint. Use the [agent guide](#use-cases) for workflows and examples.

| Tool | What it does |
| --- | --- |
| `docs_search` | Find guides and runnable examples. [Discover tools](#connect-and-discover-tools) |
| `docs_fetch` | Read a matching documentation page or original example. [Discover tools](#connect-and-discover-tools) |
| `docs_use_cases` | Read the canonical agent guide as Markdown. [Use Cases](#use-cases) |
| `gcscript_capabilities` | Report tool mappings, versions, and snapshot provenance. [Discover tools](#connect-and-discover-tools) |
| `gcscript_schema_search` | Find definitions in the min or full schema. [Build and validate](#build-validate-and-open-in-studio) |
| `gcscript_schema_get` | Read a schema document or one JSON Pointer fragment. [Build and validate](#build-validate-and-open-in-studio) |
| `gcscript_download_schema` | Return the build-time min or full schema snapshot. [Build and validate](#build-validate-and-open-in-studio) |
| `gcscript_get_schema_def_of` | Resolve a named GC definition and return its fragment. [Build and validate](#build-validate-and-open-in-studio) |
| `gcscript_build_file` | Build JSONC with virtual project files. [Options](#schema-and-qr-options) |
| `gcscript_validate_file` | Validate strict JSON and report diagnostics. [Options](#schema-and-qr-options) |
| `ide_open_file` | Open an editable source file in Studio. [Studio links](#build-validate-and-open-in-studio) |
| `ide_open_project` | Open a multi-file project in Studio. [Studio links](#build-validate-and-open-in-studio) |
| `ide_output_url_query_params` | Return the query parameters of a generated UDC URL. [URL patterns](../universal-dapp-connector/url-patterns.md) |
| `gcscript_encode_url` | Generate a wallet UDC URL for Mainnet or Preprod. [URL patterns](../universal-dapp-connector/url-patterns.md) |
| `gcscript_decode_url` | Decode a UDC URL or callback without fetching it. [URL patterns](../universal-dapp-connector/url-patterns.md) |
| `gcscript_encode_qr` | Generate a wallet UDC QR image through GC lib. [Options](#schema-and-qr-options) |
| `gcscript_encodings_url_encoder` | Pack JSON into a custom URL pattern. [URL patterns](../universal-dapp-connector/url-patterns.md) |
| `gcscript_encodings_url_decoder` | Decode a message from a custom URL pattern. [URL patterns](../universal-dapp-connector/url-patterns.md) |
| `gcscript_encodings_qr_encoder` | Encode JSON as a QR using a custom URL pattern and styles. [Options](#schema-and-qr-options) |
| `gcscript_snippet_button` | Generate an HTML wallet connect button. [Use Cases](#use-cases) |
| `gcscript_snippet_html` | Generate an HTML integration with a form. [Use Cases](#use-cases) |
| `gcscript_snippet_html_zero` | Generate a dependency-free HTML integration. [Use Cases](#use-cases) |
| `gcscript_snippet_express` | Generate an Express server example. [Use Cases](#use-cases) |
| `gcscript_snippet_react` | Generate a React integration. [Use Cases](#use-cases) |
| `gcscript_encodings_msg_encoder` | Pack JSON as a GC message with an encoding header. [URL patterns](../universal-dapp-connector/url-patterns.md) |
| `gcscript_encodings_msg_decoder` | Decode a GC message using its encoding header. [URL patterns](../universal-dapp-connector/url-patterns.md) |
| `gcscript_encodings_gzip_encoder` | Compress JSON with the GC gzip codec. [URL patterns](../universal-dapp-connector/url-patterns.md) |
| `gcscript_encodings_gzip_decoder` | Decode JSON from the GC gzip codec. [URL patterns](../universal-dapp-connector/url-patterns.md) |
| `gcscript_encodings_base64url_encoder` | Encode JSON with the GC Base64URL codec. [URL patterns](../universal-dapp-connector/url-patterns.md) |
| `gcscript_encodings_base64url_decoder` | Decode JSON from the GC Base64URL codec. [URL patterns](../universal-dapp-connector/url-patterns.md) |
| `gcscript_hash_code` | Compute the GC hash of a GCScript JSON value. [Use Cases](#use-cases) |
| `gcscript_virtual_filesystem_to_zip` | Export virtual project files as ZIP. [Virtual files](#build-validate-and-open-in-studio) |
| `gcscript_zip_to_virtual_filesystem` | Import ZIP into virtual project files. [Virtual files](#build-validate-and-open-in-studio) |
| `gcscript_virtual_filesystem_to_tar_gz` | Export virtual project files as TAR.GZ. [Virtual files](#build-validate-and-open-in-studio) |
| `gcscript_tar_gz_to_virtual_filesystem` | Import TAR.GZ into virtual project files. [Virtual files](#build-validate-and-open-in-studio) |
| `gcscript_buffer_to_data_uri` | Convert UTF-8 or Base64 bytes to a data URI. [Use Cases](#use-cases) |
| `gcscript_data_uri_to_buffer` | Decode a data URI into Base64 bytes. [Use Cases](#use-cases) |
