// Public: serves an uploaded video from KV with Range support so players can seek.
export async function onRequestGet({ params, request, env }) {
  if (!env.PORTFOLIO) return new Response('Not found', { status: 404 });
  const { value, metadata } = await env.PORTFOLIO.getWithMetadata(`vid:${params.id}`, 'arrayBuffer');
  if (!value) return new Response('Not found', { status: 404 });

  const total = value.byteLength;
  const base = {
    'Content-Type': metadata?.type || 'video/mp4',
    'Accept-Ranges': 'bytes',
    'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
  };

  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || '');
  if (!range) return new Response(value, { headers: { ...base, 'Content-Length': String(total) } });

  let start = range[1] === '' ? Math.max(0, total - Number(range[2])) : Number(range[1]);
  let end = range[1] !== '' && range[2] !== '' ? Number(range[2]) : total - 1;
  end = Math.min(end, total - 1);
  if (!(start <= end) || start >= total) {
    return new Response(null, { status: 416, headers: { ...base, 'Content-Range': `bytes */${total}` } });
  }
  return new Response(value.slice(start, end + 1), {
    status: 206,
    headers: { ...base, 'Content-Range': `bytes ${start}-${end}/${total}`, 'Content-Length': String(end - start + 1) },
  });
}
