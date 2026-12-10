import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: {
    // Never embed files inside the CSS or JS. The Content Security Policy only allows fonts and
    // images that come from this site as real files.
    assetsInlineLimit: 0,
  },
  server: {
    // `npm run dev` proxies the API to `npm run dev:full` if you have it running.
    proxy: { '/api': { target: 'http://localhost:8788', changeOrigin: true } },
  },
});
