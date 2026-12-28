import { appendFileSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// The license notices of all used packages have to be published with the game.
const LICENSES = 'licenses.md';
// PeerJS contains eventemitter3 in packed form, so Vite does not list it by itself.
const packedLicenses = {
  name: 'packed-licenses',
  apply: 'build' as const,
  writeBundle(out: { dir?: string }) {
    const text = readFileSync('node_modules/eventemitter3/LICENSE', 'utf8');
    appendFileSync(`${out.dir}/${LICENSES}`, `\n## eventemitter3 (MIT)\n\n${text}`);
  },
};

// 127.0.0.1 keeps the server reachable from this PC only.
export default defineConfig({
  base: './',
  plugins: [packedLicenses],
  server: { host: '127.0.0.1', port: 5173 },
  build: { chunkSizeWarningLimit: 1000, license: { fileName: LICENSES } },
});
