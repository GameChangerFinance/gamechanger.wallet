import handleMcp from '../mcp/portable-handler.mjs';

export default {
  async fetch(request, context) {
    const url = new URL(request.url);
    const canonical = url.pathname === '/api/mcp'
      ? new Request(new URL('/mcp', url), request)
      : request;
    const response = await handleMcp(canonical, context);
    if (!response.body) return response;
    const headers = new Headers(response.headers);
    headers.delete('Content-Length');
    return new Response(response.body.pipeThrough(new TransformStream()), {
      status: response.status, headers,
    });
  },
};
