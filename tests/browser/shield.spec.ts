import { expect, test } from '@playwright/test';
import { fight, until, watch } from './page.ts';

test('after a blocked fall, the shield shows that it loads only after a landing', async ({ page }) => {
  const errors = watch(page), shield = page.locator('#shield'), number = page.locator('#shield text');
  await fight(page);
  await page.evaluate(`{
    window.heard = 0;
    game.sound.loads = () => { heard++; };
    const m = game.match, step = m.step.bind(m), [me] = m.players;
    window.home = { ...me.pos, y: me.pos.y + 1 };
    me.pos = { x: 33, y: -5, z: 0 };
    me.vel = { x: 0, y: 0, z: 0 };
    m.step = (cmds) => { cmds[0].block = me.pos.y < -7.5; cmds[1].fire = false; step(cmds); };
  }`);
  await until(page, 'game.match.players[0].fx.fried === 1', 3, 0.02);
  await expect(page.locator('#toast')).toHaveText('Fall blocked. No shield until you land');
  await until(page, 'game.match.players[0].blockT === 0', 3, 0.05);
  await page.clock.runFor(50);
  await expect(shield).toHaveClass('fried');
  await expect(number, 'no seconds that stand still').toHaveCount(0);
  expect(await page.evaluate('heard')).toBe(0);
  await page.evaluate('{ const [me] = game.match.players; me.pos = { ...home }; me.vel = { x: 0, y: 0, z: 0 }; }');
  await until(page, 'game.match.players[0].grounded', 2, 0.05);
  await page.clock.runFor(200);
  await expect(shield).toHaveClass('charging');
  await expect(number).toHaveText(/^[1-4]$/);
  expect(await page.evaluate('heard'), 'the sound of it, once').toBe(1);
  // The words come only the first time ever, the broken shield each time.
  expect(await page.evaluate('JSON.parse(localStorage["sore-loser"]).knowsFall')).toBe(true);
  await until(page, '!document.querySelector("#toast.on")', 5);
  await page.evaluate('{ const [me] = game.match.players; me.blockCd = 0; me.pos = { x: 33, y: -5, z: 0 }; me.vel = { x: 0, y: 0, z: 0 }; }');
  await until(page, 'game.match.players[0].fx.fried === 1', 3, 0.02);
  await page.clock.runFor(50);
  await expect(page.locator('#toast')).not.toHaveClass(/on/);
  await until(page, 'game.match.players[0].blockT === 0', 3, 0.05);
  await page.clock.runFor(50);
  await expect(shield).toHaveClass('fried');
  expect(errors).toEqual([]);
});
