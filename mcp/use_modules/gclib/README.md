# Bundled GameChanger library

The MCP uses `@gamechanger-finance/gc@1.2.7-mcp.1`, built from
[GameChangerFinance/gamechanger at 2dae1be](https://github.com/GameChangerFinance/gamechanger/commit/2dae1beeb3a868ae6a4f00ae98efd5b84b09ccb9)
with [gc-library.patch](gc-library.patch) for now in order to make the library worker-friendly. 
The pnpm lockfile pins the archive integrity and the dependency tree, including 
the patched `css-what` dependency used by SVGO.

Apply the patch in a clean checkout of that revision. Build and test with the
standard library targets before replacing the archive.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run build-types
pnpm run build-nodejs
pnpm run build-browser
pnpm run build-browser-min
pnpm run bundle-deps
node bin/test.js
pnpm pack
```

| File | SHA-256 |
| --- | --- |
| `gamechanger-finance-gc-1.2.7-mcp.1.tgz` | `fb6b876f1ef67371ce6c216ba6b308dc3a9319fe292b20d07e3eab7748044f31` |
