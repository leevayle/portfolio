import { lazy, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './styles/base.css';
import './styles/site.css';
import { ThemeProvider } from './lib/theme.jsx';
import { ContentProvider } from './lib/content.jsx';
import SiteLayout from './site/SiteLayout.jsx';
import Home from './site/Home.jsx';
import About from './site/About.jsx';
import Portfolio from './site/Portfolio.jsx';
import ProjectPage from './site/ProjectPage.jsx';
import Journal from './site/Journal.jsx';
import PostPage from './site/PostPage.jsx';
import Contact from './site/Contact.jsx';
import NotFound from './site/NotFound.jsx';

// The admin is loaded only when someone opens /admin, so visitors never download it.
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

createRoot(document.getElementById('root')).render(
  <ThemeProvider>
    <BrowserRouter>
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={<p role="status" style={{ padding: 32 }}>Loading…</p>}>
              <AdminApp />
            </Suspense>
          }
        />
        <Route
          element={
            <ContentProvider>
              <SiteLayout />
            </ContentProvider>
          }
        >
          <Route index element={<Home />} />
          <Route path="about" element={<About />} />
          <Route path="portfolio" element={<Portfolio />} />
          <Route path="portfolio/:id" element={<ProjectPage />} />
          <Route path="journal" element={<Journal />} />
          <Route path="journal/:id" element={<PostPage />} />
          <Route path="contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </ThemeProvider>
);
