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
