import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { embeddedPost, useContent } from '../lib/content.jsx';
import { useTitle } from '../lib/useTitle.js';
import { PageSkeleton } from './parts.jsx';
import PostView from './PostView.jsx';
import NotFound from './NotFound.jsx';

export default function PostPage() {
  const { id } = useParams();
  const { loading } = useContent();
  const initial = embeddedPost();
  const [state, setState] = useState(initial?.id === id ? { status: 'ready', post: initial } : { status: 'loading', post: null });

  useEffect(() => {
    if (state.status === 'ready' && state.post?.id === id) return undefined; // came with the page
    let alive = true;
    setState({ status: 'loading', post: null });
    api.getPost(id).then(
      ({ post }) => alive && setState({ status: 'ready', post }),
      () => alive && setState({ status: 'missing', post: null })
    );
    return () => { alive = false; };
  }, [id]);

  useTitle(state.post?.title);
  if (loading || state.status === 'loading') return <PageSkeleton />;
  if (state.status === 'missing') return <NotFound what="post" />;
  return <PostView post={state.post} />;
}
