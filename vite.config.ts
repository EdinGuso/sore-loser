import { defineConfig } from 'vite';

// 127.0.0.1 keeps the server reachable from this PC only.
export default defineConfig({
  base: './',
  server: { host: '127.0.0.1', port: 5173 },
  build: { chunkSizeWarningLimit: 1000 },
});
