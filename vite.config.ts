import { appendFileSync, readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

// The license notices of all used packages and fonts have to be published with the game.
const LICENSES = 'licenses.md';
// What Vite does not list by itself: PeerJS contains eventemitter3 in packed form, and the fonts are not packages.
const OTHERS = [
  ['eventemitter3 (MIT)', 'node_modules/eventemitter3/LICENSE'],
  ['Bagel Fat One (changed, SIL Open Font License 1.1)', 'src/fonts/bagel-fat-one-OFL.txt'],
  ['Sore Loser Small (changed from Londrina Solid, SIL Open Font License 1.1)', 'src/fonts/sore-loser-small-OFL.txt'],
];
const otherLicenses = {
  name: 'other-licenses',
  apply: 'build' as const,
  writeBundle(out: { dir?: string }) {
    for (const [name, file] of OTHERS) appendFileSync(`${out.dir}/${LICENSES}`, `\n## ${name}\n\n${readFileSync(file, 'utf8')}`);
  },
};

// 127.0.0.1 keeps the server reachable from this PC only.
export default defineConfig({
  base: './',
  plugins: [otherLicenses],
  server: { host: '127.0.0.1', port: 5173 },
  // three.js in a file of its own: it stays in the browser when only the game has changed.
  build: { chunkSizeWarningLimit: 1000, license: { fileName: LICENSES }, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three/ }] } } } },
});
