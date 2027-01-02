import { expect, test } from '@playwright/test';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';

// A page for each size, so that none has to keep the pictures of all of them. GitHub's machines draw slowly, so there is far more time than needed.
for (const [size, which] of [[1, 'every arena'], [4, 'the large version of every arena that has one']] as const) {
  test(`${which} is drawn without an error`, async ({ page }) => {
    test.setTimeout(400_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
    await page.clock.install({ time: 0 });
    await page.goto(`/?intro=0&auto&teams=${size}`);
    await page.clock.pauseAt(3_600_000);
    // One picture of each arena: the second one. The first has nothing else in it, or is still of the arena before.
    await page.evaluate(`{ const { composer } = game.view, draw = composer.render.bind(composer); composer.render = (dt) => { if (window.wait-- === 0) draw(dt); }; }`);
    await page.click('#play');
    await page.click('#go');
    await page.clock.runFor(50);
    for (const [index, { name, large }] of ARENAS.entries()) {
      if (size > 1 && !large) continue;
      const before = await page.evaluate<number>(`{
        const m = game.match, { world } = game.view;
        world.current = { ...world.current }; // not the same any more, so it is built again. Not null: a frame without a step still draws the old one
        world.arena.built.clear(); // so that nothing is left of the arena before
        m.load({ ...m.save(), arenaIndex: ${index} });
        window.wait = 1;
        m.placePlayers(); // the picture of an arena is made when a fight starts
        game.view.renderer.info.render.frame;
      }`);
      await page.clock.runFor(34).catch((e) => errors.push(String(e)));
      expect(errors, name).toEqual([]);
      const drawn = await page.evaluate(`[game.mode, game.view.world.current.name, game.view.renderer.info.render.frame > ${before}, game.view.world.arena.built.children.length > 0]`);
      expect(drawn, `${name} is not drawn`).toEqual(['play', name, true, true]);
    }
  });
}

// Making one takes so long that the first picture stands still. These arenas have shaders of their own.
test('an arena with a picture of its own begins without a new shader', async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.goto('/?intro=0&auto&teams=4');
  await page.evaluate('{ const { composer } = game.view; window.draw = composer.render; composer.render = () => {}; }'); // or GitHub's machines would draw 300 pictures
  await page.clock.runFor(5000); // somebody looks at the start screen
  await page.evaluate('game.view.composer.render = window.draw');
  await page.click('#play');
  await page.click('#go');
  await page.clock.runFor(50);
  const shaders = (): Promise<string[]> => page.evaluate('game.view.renderer.info.programs.map((p) => p.cacheKey)');
  for (const name of ['Shoebox', 'Laundry Day', 'The Carpet Is Lava', 'The Cat']) {
    const known = await shaders();
    await page.evaluate(`{ const m = game.match; m.load({ ...m.save(), arenaIndex: ${ARENAS.findIndex((a) => a.name === name)} }); m.placePlayers(); game.view.startFight(m); }`);
    const before = await page.evaluate<number>('game.view.renderer.info.render.frame');
    await page.clock.runFor(50);
    expect(await page.evaluate(`[game.view.world.current.name, game.view.renderer.info.render.frame > ${before}]`)).toEqual([name, true]);
    expect((await shaders()).filter((s) => !known.includes(s)), name).toEqual([]);
  }
});

// A browser only says that in its console. WebKit called it an error, and then tests failed by chance.
test('a shader that was thrown away is not asked any more', async ({ page }) => {
  const said: string[] = [];
  page.on('console', (m) => said.push(m.text()));
  await page.clock.install({ time: 0 });
  await page.goto('/?intro=0');
  await page.evaluate('game.view.composer.render = () => {}'); // it takes long there
  const shaders = (): Promise<number> => page.evaluate('game.view.renderer.info.programs.length');
  for (let i = 0; i < 200 && !(await page.evaluate('!!game.view.cat.tail')); i++) await page.clock.runFor(50); // she comes last, and now the shaders are asked one by one
  await page.clock.runFor(200);
  const before = await shaders();
  await page.evaluate('game.view.cat.paint.dispose()');
  expect(await shaders()).toBe(before - 1);
  await page.clock.runFor(8000);
  expect(said.filter((s) => s.includes('deleted'))).toEqual([]);
});

// The answer waits for a busy graphics card, so with high quality an arena was shown in jerks.
test('while pictures are slow, the shaders are asked only behind a screen', async ({ page }) => {
  await page.clock.install({ time: 0 });
  await page.goto('/?intro=0');
  await page.evaluate(`{
    const { view } = game, gl = view.renderer.getContext(), ask = gl.getProgramInfoLog.bind(gl);
    window.asked = 0;
    gl.getProgramInfoLog = (p) => { window.asked++; return ask(p); };
    view.composer.render = () => {}; // drawing asks too
    Object.defineProperty(view, 'slow', { get: () => 1, set() {} });
  }`);
  await page.clock.runFor(8000);
  expect(await page.evaluate('[!!game.view.cat.tail, window.asked]')).toEqual([true, 0]); // all is made, nothing was asked
  await page.evaluate('Object.defineProperty(game.view, "idle", { get: () => true, set() {} })');
  await page.clock.runFor(8000);
  expect(await page.evaluate<number>('window.asked')).toBeGreaterThan(0);
});
