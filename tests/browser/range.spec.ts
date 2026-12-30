import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Opens the game with a clock that only moves in `runFor`, and draws few pictures. */
async function openFrozen(page: Page): Promise<void> {
  await page.clock.install({ time: 0 });
  await page.goto('/?intro=0');
  await page.evaluate(`{ const { composer } = game.view, draw = composer.render.bind(composer); let n = 0; composer.render = (dt) => { if (n++ % 60 === 0) draw(dt); }; }`);
  await page.clock.pauseAt(3_600_000);
}

// Bug (2026-12-29): the first step turned the player to where the camera behind the menu looked, and the view then took that over.
test('the shooting range opens with a look at the dummies', async ({ page }) => {
  await openFrozen(page);
  await page.evaluate('game.view.lens.yaw = 1.5');
  await page.click('#toRange');
  await page.clock.runFor(200);
  expect(await page.evaluate('game.match.clock'), 'the range did not run').toBeGreaterThan(0);
  expect(Math.abs(await page.evaluate<number>('game.view.lens.yaw'))).toBeLessThan(0.2);
});

test('TAB gives the mouse to the cards of the shooting range and back, also pressed quickly', async ({ page }) => {
  await openFrozen(page);
  await page.click('#toRange');
  const state = (): Promise<string> => page.evaluate('[game.mode, !!document.pointerLockElement, !document.querySelector("#shelf").hidden].join()');
  const settles = (what: string): Promise<void> => expect.poll(async () => { await page.clock.runFor(50); return state(); }).toBe(what);
  const press = (keys: string[]): Promise<void> => page.evaluate(`for (const code of ${JSON.stringify(keys)}) document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true, cancelable: true }))`);
  const [shooting, choosing] = ['play,true,false', 'play,false,true'];
  await settles(shooting);
  for (const [keys, then] of [[['Tab'], choosing], [['Tab'], shooting], [['Tab', 'Tab'], shooting], [['Tab', 'Tab', 'Tab'], choosing], [['Tab', 'Tab'], choosing], [['Escape'], shooting], [['Tab', 'Escape', 'Tab'], choosing]] as const) {
    await press([...keys]);
    await page.waitForTimeout(400); // the browser tells later that the mouse was captured or let go
    await settles(then);
  }
  // With the button held, the gun rests while the cards are open.
  await press(['Tab']);
  await settles(shooting);
  await page.mouse.down();
  await page.clock.runFor(300);
  await press(['Tab']);
  await settles(choosing);
  const shots = await page.evaluate<number>('game.match.players[0].shots');
  expect(shots).toBeGreaterThan(0);
  await page.clock.runFor(1000);
  expect(await page.evaluate('game.match.players[0].shots')).toBe(shots);
  await page.mouse.up();
});
