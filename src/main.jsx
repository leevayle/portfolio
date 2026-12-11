import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import './styles/base.css';
import './styles/site.css';
import './styles/prose.css';
import { ThemeProvider } from './lib/theme.jsx';
import ErrorBoundary from './lib/ErrorBoundary.jsx';
import { ContentProvider } from './lib/content.jsx';
import SiteLayout from './site/SiteLayout.jsx';
import Home from './site/Home.jsx';
import About from './site/About.jsx';
import Portfolio from './site/Portfolio.jsx';
import ProjectPage from './site/ProjectPage.jsx';
import Journal from './site/Journal.jsx';
import PostPage from './site/PostPage.jsx';
import PostPreview from './site/PostPreview.jsx';
import Contact from './site/Contact.jsx';
import Privacy from './site/Privacy.jsx';
import NotFound from './site/NotFound.jsx';

// The admin is loaded only when someone opens /admin, so visitors never download it.
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

const Site = () => (
  <ContentProvider>
    <SiteLayout />
  </ContentProvider>
);

const router = createBrowserRouter([
  {
    path: '/admin/*',
    element: (
      <Suspense fallback={<p role="status" style={{ padding: 32 }}>Loading…</p>}>
        <AdminApp />
      </Suspense>
    ),
  },
  {
    element: <Site />,
    children: [
      { index: true, element: <Home /> },
      { path: 'about', element: <About /> },
      { path: 'portfolio', element: <Portfolio /> },
      { path: 'portfolio/:id', element: <ProjectPage /> },
      { path: 'journal', element: <Journal /> },
      { path: 'journal/:id', element: <PostPage /> },
      { path: 'preview/post', element: <PostPreview /> },
      { path: 'contact', element: <Contact /> },
      { path: 'privacy', element: <Privacy /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <ThemeProvider>
      <RouterProvider router={router} />
    </ThemeProvider>
  </ErrorBoundary>
);
