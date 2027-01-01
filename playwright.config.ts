import { defineConfig } from '@playwright/test';

// Most tests use a build with the development options, so "?auto" and window.game exist. A build and
// not the development server: Vite allows only one of those per project, and a saved file would reload the test.
const DEV_BUILD = 'test-results/dev-build';
const preview = (mode: string, dir: string, port: number): string =>
  `vite build --mode ${mode} --outDir ${dir} && vite preview --mode ${mode} --outDir ${dir} --port ${port} --strictPort`;

export default defineConfig({
  testDir: 'tests/browser',
  outputDir: 'test-results/traces',
  timeout: 180_000,
  expect: { timeout: 30_000 },
  workers: 1, // online tests run in real time and need the computer for themselves
  fullyParallel: true, // so that GitHub's machines share the tests one by one and not whole files
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5199',
    channel: 'msedge', // installed on Windows and on GitHub's Ubuntu machines, so nothing is downloaded
    viewport: { width: 640, height: 360 },
    trace: { mode: 'retain-on-failure', snapshots: false }, // the pictures stay. Copies of the page at every step made the tests much slower
    // With this permission browsers connect by plain address. Otherwise they need a name lookup that networks may block.
    permissions: ['microphone'],
    launchOptions: {
      args: [
        '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', // software graphics, as on GitHub's machines
        '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', // no public service can be reached
      ],
    },
  },
  webServer: [
    { command: preview('development', DEV_BUILD, 5199), url: 'http://127.0.0.1:5199', env: { NODE_ENV: 'development' } },
    { command: preview('production', 'dist', 5198), url: 'http://127.0.0.1:5198' },
    { command: 'peerjs --host 127.0.0.1 --port 9199 --expire_timeout 500', url: 'http://127.0.0.1:9199' },
  ],
});
