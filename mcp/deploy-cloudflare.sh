#!/bin/sh
set -eu

cd "$(dirname "$0")/.."

case "${WORKERS_CI_BRANCH:-}" in
  main)
    worker=gcscript-dsl-mcp
    set -- --env=
    ;;
  feat/mcp)
    worker=gcscript-dsl-mcp-staging
    set -- --env staging
    ;;
  *)
    echo "Connect main for production or feat/mcp for staging in Workers Builds." >&2
    exit 1
    ;;
esac

if [ "${WRANGLER_CI_OVERRIDE_NAME:-$worker}" != "$worker" ]; then
  echo "This branch deploys to $worker. Update the connected Worker in Cloudflare." >&2
  exit 1
fi

MCP_SCHEMA_MODE=bundled sh mcp/build-provider.sh
cd mcp
exec corepack pnpm run deploy "$@"
