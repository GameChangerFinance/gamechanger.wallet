import worker from '../../mcp/index.mjs';

export default function handler(request, context) {
  return worker.fetch(request, undefined, context);
}

export const config = {
  path: '/mcp',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip'], windowSize: 60, windowLimit: 120 },
};
