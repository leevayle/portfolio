import { Component } from 'react';

// Shows a friendly message instead of a blank page if something unexpected breaks while rendering.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(error); // visible in the browser console for debugging
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: 'var(--bg)', color: 'var(--text)' }}>
        <div style={{ maxWidth: 460 }}>
          <h1 style={{ fontSize: '1.8rem' }}>Something went wrong</h1>
          <p>This page hit an unexpected problem. Reloading usually fixes it.</p>
          <button type="button" className="btn btn-main" onClick={() => window.location.reload()}>Reload the page</button>
        </div>
      </main>
    );
  }
}
