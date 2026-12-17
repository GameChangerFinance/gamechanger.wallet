#!/bin/sh
set -eu
cd "$(dirname "$0")"

scratch=$(mktemp -d schema-snapshot/.refresh.XXXXXXXX)
trap 'rm -f -- "$scratch/min.json" "$scratch/full.json" "$scratch/manifest.json"; rmdir -- "$scratch"' EXIT
trap 'exit 1' HUP INT TERM

for variant in min full; do
  url=$(node --input-type=module -e 'import limits from "./config.mjs"; console.log(limits.schemaUrls[process.argv[1]]);' "$variant")
  curl --fail --silent --show-error --max-time 20 --max-filesize 8388608 \
    --header 'Accept: application/json' --output "$scratch/$variant.json" "$url"
done

node --input-type=module - "$scratch" <<'JS'
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import limits from './config.mjs';

const directory = process.argv[2];
const sha256 = {};
for (const variant of ['min', 'full']) {
  const content = readFileSync(join(directory, variant + '.json'));
  if (content.length > limits.schemaBuildBytes) throw Error(variant + ' schema exceeds the size limit.');
  const schemas = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(content));
  for (const name of ['api.json', 'lang.json']) {
    if (!schemas?.[name] || typeof schemas[name] !== 'object' || Array.isArray(schemas[name])) {
      throw Error(variant + ' schema is missing ' + name);
    }
  }
  sha256[variant] = createHash('sha256').update(content).digest('hex');
}
const manifest = { retrieved: new Date().toISOString().slice(0, 10), sha256 };
writeFileSync(join(directory, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
JS

for file in min.json full.json manifest.json; do
  mv -- "$scratch/$file" "schema-snapshot/$file"
done
echo 'Updated the verified min and full schema snapshots.'
