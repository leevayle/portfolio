import { Link } from 'react-router-dom';
import { useTitle } from '../lib/useTitle.js';

export default function NotFound({ what = 'page' }) {
  useTitle('Not found');
  return (
    <section className="page-head">
      <div className="container p404">
        <h1>That {what} isn't here</h1>
        <p style={{ marginBottom: 24 }}>It may have been moved or unpublished.</p>
        <Link className="btn btn-main" to="/">
          Back to home
        </Link>
      </div>
    </section>
  );
}
