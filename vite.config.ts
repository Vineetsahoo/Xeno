import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '#shared': fileURLToPath(new URL('./shared/index.ts', import.meta.url)) } },
  // Inlined data: fonts would be blocked by the Content-Security-Policy.
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 900 },
  server: { port: 5173, strictPort: true, proxy: { '/api': { target: 'http://localhost:4000', changeOrigin: false } } },
});
