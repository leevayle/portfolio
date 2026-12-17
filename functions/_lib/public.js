// What visitors are allowed to see. One definition, used by the API and by the page itself.

const live = (list) => (Array.isArray(list) ? list.filter((i) => i.status !== 'draft') : []);

// The whole site without drafts, without unpublished edits and without the (long) post bodies.
export function publicContent(doc) {
  if (!doc) return null;
  return {
    ...doc,
    projects: live(doc.projects),
    services: live(doc.services),
    posts: live(doc.posts).map(({ body, pending, ...rest }) => rest),
    cvs: live(doc.cvs),
    about: { ...doc.about, experience: live(doc.about?.experience) },
  };
}

// One published post, with its body.
export function publicPost(doc, id) {
  const post = doc?.posts?.find((p) => p.id === id && p.status !== 'draft');
  if (!post) return null;
  const { pending, ...visible } = post; // unpublished edits never go public
  return visible;
}

// Safe to place inside <script type="application/json">.
export const embed = (data) =>
  JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
