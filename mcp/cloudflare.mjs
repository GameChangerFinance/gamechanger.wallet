import { DurableObject } from 'cloudflare:workers';
import handler, { checkRequestRate } from './index.mjs';

export class McpRuntime extends DurableObject {
  fetch(request) {
    return handler.fetch(request, { GC_AUTHORING_RATE_LIMIT: this.env.GC_AUTHORING_RATE_LIMIT }, this.ctx);
  }
}

export default {
  async fetch(request, env, ctx) {
    if (request.method !== 'POST' || new URL(request.url).pathname !== '/mcp') return handler.fetch(request, env, ctx);
    const rejected = await checkRequestRate(request, env.MCP_RATE_LIMIT);
    if (rejected) return rejected;
    // Keep a client's requests on one shard and bound the number of warm runtimes.
    const client = request.headers.get('CF-Connecting-IP') ?? 'unknown-client';
    let hash = 0;
    for (let i = 0; i < client.length; i++) hash = Math.imul(hash, 31) + client.charCodeAt(i) | 0;
    return env.MCP_RUNTIME.getByName(String(hash & 15)).fetch(request);
  },
};
