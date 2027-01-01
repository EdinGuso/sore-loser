import { fileURLToPath } from 'node:url';
import { defineConfig } from '@playwright/test';
import edge from '../../playwright.config.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const proxy = { server: 'http://127.0.0.1:1', bypass: '127.0.0.1' }; // nobody is there, so no public service can be reached
const { channel, permissions, launchOptions, ...use } = edge.use!; // what only Edge understands

// npm run check:others: the tests with the tag @others, in Firefox and in WebKit, which Safari is built on. GitHub's machines download both (.github/workflows/pages.yml).
// Without them, "-- --project=edge" shows whether the tests themselves are right.
export default defineConfig({
  ...edge,
  testDir: '..',
  testMatch: '**/*.spec.ts',
  grep: /@others/,
  timeout: 120_000, // the first start of Edge on a new machine took up to 45 s, a test about 10
  outputDir: `${ROOT}test-results/traces`,
  use,
  projects: [
    { name: 'edge', use: { channel, permissions, launchOptions } },
    // Both with a window, on a screen that nobody sees (xvfb-run). Without one, Firefox has no WebGL on GitHub's machines, and WebKit does not capture the mouse.
    { name: 'firefox', use: { browserName: 'firefox', headless: false, proxy } },
    { name: 'webkit', use: { browserName: 'webkit', headless: false, proxy } },
  ],
  webServer: [edge.webServer!].flat().map((server) => ({ ...server, cwd: ROOT })),
});
