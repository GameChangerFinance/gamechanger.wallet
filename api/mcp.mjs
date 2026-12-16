import worker from '../mcp/index.mjs';

export default {
  async fetch(request, context) {
    const url = new URL(request.url);
    const canonical = url.pathname === '/api/mcp'
      ? new Request(new URL('/mcp', url), request)
      : request;
    const response = await worker.fetch(canonical, undefined, context);
    if (!response.body) return response;
    const headers = new Headers(response.headers);
    headers.delete('Content-Length');
    return new Response(response.body.pipeThrough(new TransformStream()), {
      status: response.status, headers,
    });
  },
};
