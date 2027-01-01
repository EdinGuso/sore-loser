import { createHash } from 'node:crypto';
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

/** What the page may load and whom it may contact, see docs/develop/publishing.md. GitHub Pages sends no headers of our own, so it stands in the page.
 *  The development server has none: Vite puts styles and a connection of its own into the page there. */
const policy = (test: boolean, scripts: string[]): string => Object.entries({
  'default-src': ["'none'"],
  'script-src': ["'self'", ...scripts.map((s) => `'sha256-${createHash('sha256').update(s).digest('base64')}'`), ...(test ? ["'unsafe-eval'"] : [])], // Playwright waits for conditions that way
  'style-src': ["'self'"],
  'style-src-attr': ["'unsafe-inline'"], // the eyes in src/view/draw.ts carry style="..."
  'font-src': ["'self'"],
  'img-src': ["'self'", 'data:'], // small pictures stand in the styles
  'worker-src': ["'self'"],
  // The page itself: older browsers fetch its files ahead this way. Then the service of PeerJS, or the one of the tests.
  'connect-src': ["'self'", ...(test ? ['http://127.0.0.1:*', 'ws://127.0.0.1:*'] : ['https://0.peerjs.com', 'wss://0.peerjs.com'])],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
}).map(([what, from]) => `${what} ${from.join(' ')}`).join('; ');
let test = false;
const contentPolicy = {
  name: 'content-policy',
  apply: 'build' as const,
  configResolved(c: { isProduction: boolean }) { test = !c.isProduction; },
  transformIndexHtml: {
    order: 'post' as const, // the hashes are those of the finished page
    handler(html: string) {
      // A browser reads every line end as \n before it compares.
      const scripts = [...html.replaceAll('\r\n', '\n').matchAll(/<script(?![^>]*\ssrc=)[^>]*>(.*?)<\/script>/gs)].map((m) => m[1]);
      const charset = '<meta charset="utf-8" />';
      if (!html.includes(charset)) throw new Error('No place for the content policy in index.html');
      return html.replace(charset, () => `${charset}\n  <meta http-equiv="Content-Security-Policy" content="${policy(test, scripts)}" />`);
    },
  },
};

// 127.0.0.1 keeps the server reachable from this PC only.
export default defineConfig({
  base: './',
  plugins: [otherLicenses, contentPolicy],
  server: { host: '127.0.0.1', port: 5173 },
  // three.js in a file of its own: it stays in the browser when only the game has changed.
  build: { chunkSizeWarningLimit: 1000, license: { fileName: LICENSES }, rolldownOptions: { output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three/ }] } } } },
});
