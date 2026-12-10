// Public: download a CV. Only files attached to a published CV can be fetched.
import { loadDoc } from '../../_lib/seo.js';

export async function onRequestGet(ctx) {
  const { params, env } = ctx;
  const notFound = () => new Response('Not found', { status: 404 });
  if (!env.PORTFOLIO) return notFound();

  const doc = await loadDoc(ctx);
  const cv = doc?.cvs?.find((c) => c.fileId === params.id && c.status !== 'draft');
  if (!cv) return notFound();

  const { value, metadata } = await env.PORTFOLIO.getWithMetadata(`cv:${params.id}`, 'arrayBuffer');
  if (!value) return notFound();

  const ext = metadata?.type === 'application/pdf' ? 'pdf' : 'docx';
  const safe = (s) => String(s || '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  const name = [safe(doc.site?.name) || 'CV', 'CV', safe(cv.title)].filter(Boolean).join('-') + '.' + ext;

  return new Response(value, {
    headers: {
      'Content-Type': metadata?.type || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${name}"`,
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
