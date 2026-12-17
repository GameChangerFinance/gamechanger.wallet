# Bundled MCP assets

See [GameChanger library provenance](gclib/README.md).

| File | SHA-256 |
| --- | --- |
| `NotoSans-Regular.ttf` | `89c3c497f618fdaa0b2d1e98fef93582f28c71debd2c4a8cdf41f190ced2909d` |
| `NotoSans-Bold.ttf` | `e83493c945848ecd4a9ad0f6d19164541a0d3e23a9c952304a00a46e00272ac5` |

The PNG rasterizer bundles Noto Sans Regular and Bold from Debian's
`fonts-noto-core` package. Noto Sans is part of the official GC font stack
and supplies a local fallback where the runtime has no system fonts.
GC lib defines font sizes and layout. See [the font license](NotoSans.LICENSE).
