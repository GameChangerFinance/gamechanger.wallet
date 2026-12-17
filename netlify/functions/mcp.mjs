import handleMcp from '../../mcp/portable-handler.mjs';

export default function handler(request, context) {
  return handleMcp(request, context);
}

export const config = {
  path: '/mcp',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip'], windowSize: 60, windowLimit: 120 },
};
