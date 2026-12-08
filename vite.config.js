import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // `npm run dev` proxies the API to `npm run dev:full` if you have it running.
    proxy: { '/api': { target: 'http://localhost:8788', changeOrigin: true } },
  },
});
