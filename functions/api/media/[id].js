// Public: serves an uploaded image from KV.
export async function onRequestGet({ params, env }) {
  if (!env.PORTFOLIO) return new Response('Not found', { status: 404 });
  const { value, metadata } = await env.PORTFOLIO.getWithMetadata(`img:${params.id}`, 'arrayBuffer');
  if (!value) return new Response('Not found', { status: 404 });
  return new Response(value, {
    headers: {
      'Content-Type': metadata?.type || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
