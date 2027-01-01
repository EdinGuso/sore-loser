// Makes the photo of every arena for the options: npm run photos, or npm run photos -- "Ring" "The Cat" for some of them.
// The same arena gives the same file again, so git shows only what looks different. A photo whose arena is gone is deleted.
import { readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { ARENAS } from '../src/sim/arenas/arenas.ts';
import { photoFile } from '../src/view/menus/options/photos.ts';

const WIDTH = 360, HEIGHT = 264, FOLDER = fileURLToPath(new URL('../src/photos/', import.meta.url));
const saved = (): string[] => readdirSync(FOLDER, { recursive: true }).map(String).filter((f) => f.endsWith('.webp'));
const server = await (await createServer({ root: fileURLToPath(new URL('..', import.meta.url)), logLevel: 'error', server: { port: 5290, hmr: false, watch: null } })).listen();
// Software graphics draw the same on every computer. Twice as large as the photo, so that thin lines stay smooth.
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 2 * WIDTH, height: 2 * HEIGHT } });
  page.setDefaultTimeout(120_000);
  // The game draws nothing by itself, its clock stands still, and all random numbers are always the same.
  await page.addInitScript(`{
    let x = 7;
    window.shuffle = (seed) => { x = seed; };
    Math.random = () => (x = (x * 16807) % 2147483647) / 2147483647;
    window.requestAnimationFrame = () => 0;
    performance.now = () => 1000;
  }`);
  const photo = async (name: string): Promise<string> => {
    // A new page each time, so that nothing is left of the arena before.
    await page.goto(server.resolvedUrls!.local[0]);
    await page.waitForFunction('window.game && document.fonts.load("20px \\"Bagel Fat One\\"").then(() => true)', null, { polling: 100 });
    return page.evaluate(`(async () => {
      const { Match } = await import('/src/sim/match/match.ts'), { cleanRules, teamsOf } = await import('/src/sim/rules.ts'), { idleCmd } = await import('/src/sim/online/sync.ts');
      const { ARENAS } = await import('/src/sim/arenas/arenas.ts'), name = ${JSON.stringify(name)}, size = ARENAS.find((a) => a.name === name).fits[1], { view } = game;
      shuffle(7);
      const m = new Match(cleanRules({ arenas: [name], teams: teamsOf(size, size) }), 7), cam = view.camera, at = cam.position.clone();
      view.setup(m, 0);
      // From a corner and from above, as near as possible with everything in the picture.
      view.lens.circle = () => {
        // The walls and roofs of closed rooms reach into the sky, and one looks through them.
        const corners = m.boxes.filter(({ min, max }) => max.y - min.y < 60).flatMap(({ min, max }) => [min.x, max.x].flatMap((x) => [min.y, max.y].flatMap((y) => [min.z, max.z].map((z) => [x, y, z]))));
        cam.fov = 46;
        cam.updateProjectionMatrix();
        at.set(0, 0, 0);
        const look = (away) => {
          cam.position.set(at.x - 0.6 * away, at.y + 0.68 * away, at.z + 0.75 * away);
          cam.lookAt(at);
          cam.updateMatrixWorld();
          const seen = corners.map((c) => at.clone().set(...c).project(cam)), of = (k) => [Math.min(...seen.map((p) => p[k])), Math.max(...seen.map((p) => p[k]))];
          return [of('x'), of('y')];
        };
        let away = 300;
        for (let i = 0; i < 12; i++) {
          const [x, y] = look(away), most = Math.max(x[1] - x[0], y[1] - y[0]) / 2;
          at.copy(at.clone().set((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, at.clone().project(cam).z).unproject(cam));
          away *= most / 0.97;
        }
        look(away);
      };
      for (let i = 0; i < 60; i++) m.step(m.players.map(idleCmd));
      for (let i = 1; i < 4; i++) view.render(m, 1, 1 / 60, 1 / 60, i, true);
      const small = document.createElement('canvas');
      Object.assign(small, { width: ${WIDTH}, height: ${HEIGHT} });
      const pen = small.getContext('2d');
      pen.imageSmoothingQuality = 'high';
      pen.drawImage(document.querySelector('#view'), 0, 0, small.width, small.height);
      return small.toDataURL('image/webp', 0.8);
    })()`);
  };
  const only = process.argv.slice(2), unknown = only.filter((n) => !ARENAS.some((a) => a.name === n));
  if (unknown.length) throw new Error(`There is no arena ${unknown.join(', ')}`);
  for (const { name } of ARENAS.filter((a) => !only.length || only.includes(a.name))) {
    const file = Buffer.from((await photo(name)).split(',')[1], 'base64');
    writeFileSync(FOLDER + (saved().find((f) => basename(f) === photoFile(name)) ?? photoFile(name)), file); // a new one still has to go into the folder of its theme
    console.log(`${name}: ${(file.length / 1000).toFixed(0)} kB`);
  }
  const wanted = ARENAS.map((a) => photoFile(a.name));
  for (const f of saved()) if (!wanted.includes(basename(f))) { rmSync(FOLDER + f); console.log(`${f}: deleted, there is no such arena`); }
} finally {
  await browser.close();
  await server.close();
}
