import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  // The browser only ever talks to one origin, so the session cookie stays first-party.
  server: { port: 5173, strictPort: true, proxy: { '/api': 'http://localhost:4000' } },
  // Inlined data: fonts would be blocked by the Content-Security-Policy.
  build: { assetsInlineLimit: 0 },
  preview: { port: 4173, proxy: { '/api': 'http://localhost:4000' } },
});
