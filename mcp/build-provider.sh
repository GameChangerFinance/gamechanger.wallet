#!/bin/sh
set -eu

cd "$(dirname "$0")/.."
export GITHUB_SHA
GITHUB_SHA=$(git rev-parse HEAD)
(
  cd docusaurus
  corepack pnpm install --frozen-lockfile --ignore-scripts
  corepack pnpm audit --prod --audit-level high
  corepack pnpm build
)
(
  cd mcp
  corepack pnpm install --frozen-lockfile --ignore-scripts
  corepack pnpm audit --audit-level moderate
  MCP_FETCH_SKILLS=true corepack pnpm build
  MCP_FETCH_SKILLS=true corepack pnpm test
  if [ "${1:-}" = portable ]; then
    node build-portable.mjs
  fi
  mkdir -p .generated/public
)
