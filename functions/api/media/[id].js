// Public: serves an uploaded image from KV.
export async function onRequestGet({ params, request, env, waitUntil }) {
  if (!env.PORTFOLIO) return new Response('Not found', { status: 404 });
  // Images never change once uploaded, so they are kept at the edge and rarely cost a KV read.
  const cached = typeof caches !== 'undefined' ? await caches.default.match(request) : null;
  if (cached) return cached;
  const { value, metadata } = await env.PORTFOLIO.getWithMetadata(`img:${params.id}`, 'arrayBuffer');
  if (!value) return new Response('Not found', { status: 404 });
  const res = new Response(value, {
    headers: {
      'Content-Type': metadata?.type || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
  if (typeof caches !== 'undefined' && waitUntil) waitUntil(caches.default.put(request, res.clone()));
  return res;
}
