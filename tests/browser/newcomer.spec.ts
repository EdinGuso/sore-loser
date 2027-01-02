// What somebody sees who is here for the first time: the bubble, the two buttons, and the ways into the training and out of it.
import { expect, test } from '@playwright/test';
import { openFrozen, play, shoot, until, watch } from './page.ts';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('a newcomer chooses once between training and shooting, and T, the pause and the corner know whether the training runs', async ({ page }) => {
  const errors = watch(page), sure = page.locator('#sure'), corner = page.locator('#rangeTrain b'), bubble = page.locator('#newHere'), end = page.locator('#endTraining');
  const mode = (): Promise<unknown> => page.evaluate('game.mode'), press = async (key: string): Promise<void> => { await page.keyboard.press(key); await page.clock.runFor(100); };
  const pause = (): Promise<void> => page.evaluate('dispatchEvent(new Event("blur"))');
  await openFrozen(page);
  await expect(bubble).toBeVisible();
  await page.click('#toRange');
  await expect(sure).toContainText('New here?');
  await expect(page.locator('#sureNo')).toHaveText('TRAININGabout 1 minute');
  await expect(page.locator('#sureNo')).toBeFocused();
  // Nothing is chosen, so it asks again.
  await page.keyboard.press('Escape');
  await expect(sure).toBeHidden();
  expect(await mode()).toBe('menu');
  await page.click('#toRange');
  await page.click('#sureNo');
  await page.clock.runFor(100);
  expect(await mode()).toBe('play');
  await expect(corner).toHaveText('end');

  await press('KeyT');
  await expect(corner).toHaveText('training');
  await pause();
  await expect(end).toBeHidden();
  await page.keyboard.press('KeyT'); // not in the pause
  await page.click('#resume');
  await page.clock.runFor(100);
  await expect(corner).toHaveText('training');
  await press('Tab');
  await press('KeyT'); // and not while the cards are open
  await press('Tab');
  await expect(corner).toHaveText('training');
  await press('KeyT');
  await expect(corner).toHaveText('end');
  await pause();
  await expect(page.locator('#toLobby')).toBeHidden();
  await end.click();
  await page.clock.runFor(100);
  expect(await mode()).toBe('play');
  await expect(corner).toHaveText('training');

  // Ended early, so this person is still new, but has chosen.
  await pause();
  await page.click('#quit');
  await expect(bubble).toBeVisible();
  await page.reload();
  await expect(bubble).toBeVisible();
  await page.click('#toRange');
  await page.clock.runFor(100);
  await expect(sure).toBeHidden();
  expect(await mode()).toBe('play');
  await expect(corner).toHaveText('training');
  expect(errors).toEqual([]);
});

test('whoever has finished a match is not new any more, also after a defeat, but not whoever left one', async ({ page }) => {
  const bubble = page.locator('#newHere');
  await openFrozen(page, '/?intro=0&rounds=1&fights=1');
  await shoot(page);
  await page.clock.runFor(100);
  for (const over of [false, true]) {
    await page.evaluate('dispatchEvent(new Event("blur"))');
    await page.click('#quit');
    await expect(bubble).toBeVisible();
    await play(page);
    await until(page, 'game.match.phase === "fight"', 5);
    if (!over) continue;
    await page.evaluate('{ const [me, bot] = game.match.players; game.match.hurt(me, 1e9, { x: 0, y: 1, z: 0 }, bot); }');
    await until(page, 'game.mode === "end"', 10);
  }
  await page.click('#toMenu');
  await expect(bubble).toBeHidden();
  await page.reload();
  await expect(page.locator('#play')).toBeVisible();
  await expect(bubble).toBeHidden();
});

// Bug (2027-01-02): a held Enter opened the two buttons and pressed the first one by its repeat.
test('whoever holds Enter on the button still gets to choose', async ({ page }) => {
  await openFrozen(page);
  await page.focus('#toRange');
  for (let i = 0; i < 4; i++) await page.keyboard.down('Enter');
  await expect(page.locator('#sure')).toBeVisible();
  expect(await page.evaluate('game.mode')).toBe('menu');
  await page.keyboard.up('Enter');
  await page.keyboard.press('Enter');
  expect(await page.evaluate('game.mode')).toBe('play');
});

// Until there was a training, the browser remembered the first block.
test('whoever has played before sees no bubble, but is asked once', async ({ page }) => {
  await page.addInitScript(`localStorage.setItem('sore-loser', '{"hasBlocked":true}')`);
  await openFrozen(page);
  await expect(page.locator('#newHere')).toBeHidden();
  await page.click('#toRange');
  await expect(page.locator('#sure')).toBeVisible();
});
