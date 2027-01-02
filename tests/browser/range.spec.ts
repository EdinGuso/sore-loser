import { expect, test } from '@playwright/test';
import { openFrozen, play, shoot, until, watch } from './page.ts';

// A window that a test opens itself stays open until the last test, and its game goes on and slows down all the others.
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

// Bug (2026-12-29): the first step turned the player to where the camera behind the menu looked, and the view then took that over.
test('the shooting range opens with a look at the dummies', async ({ page }) => {
  await openFrozen(page);
  await page.evaluate('game.view.lens.yaw = 1.5');
  await shoot(page);
  await page.clock.runFor(200);
  expect(await page.evaluate('game.match.clock'), 'the range did not run').toBeGreaterThan(0);
  expect(Math.abs(await page.evaluate<number>('game.view.lens.yaw'))).toBeLessThan(0.2);
});

test('TAB gives the mouse to the cards of the shooting range and back, also pressed quickly', async ({ page }) => {
  await openFrozen(page);
  await shoot(page);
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

test('the shooting range: take a card in the drawer, hit a dummy, see the number, and leave', async ({ page }) => {
  const errors = watch(page), cards = (): Promise<string[]> => page.evaluate<string[]>('game.match.players[0].cards');
  await openFrozen(page, '/');
  await shoot(page);
  await page.clock.runFor(200);
  await page.keyboard.press('Tab');
  await expect(page.locator('#shelf')).toBeVisible();
  expect(await page.evaluate(`Math.max(...[...document.querySelectorAll('#shelf .mini')].map((e) => e.getBoundingClientRect().bottom)) <= innerHeight`)).toBe(true);
  await page.hover('#shelf [data-card="big"]');
  await expect(page.locator('#rangeLook .ticket')).toContainText('Big Shot');
  await expect(page.locator('#range .value.up').first()).toBeVisible();
  await page.hover('#range .receipt');
  await expect(page.locator('#range .receipt.open')).toContainText('Damage of a bullet');
  // Its words lie over cards. Whoever goes there wants the card, and an open receipt closes.
  await page.locator('#range .receipt.open small').first().hover();
  await expect(page.locator('#range .receipt.open')).toHaveCount(0);
  await page.click('#shelf [data-card="big"]');
  await page.click('#shelf [data-card="moon"]');
  await page.click('#shelf [data-card="moon"]', { force: true }); // fits only once, so it is marked as disabled
  const reason = page.locator('#rangeLook .why');
  await expect(reason).toHaveText('You have it already');
  expect(await page.getAttribute('#shelf [data-card="moon"]', 'aria-label')).toContain('You have it already');
  await page.hover('#shelf [data-card="big"]');
  await expect(reason).toHaveCount(0);
  await page.hover('#shelf [data-card="moon"]');
  await page.keyboard.press('ArrowRight');
  await expect(reason).toHaveCount(0);
  await page.keyboard.press('ArrowLeft'); // the keys reach a grey card too
  await expect(reason).toHaveText('You have it already');
  await page.keyboard.press('Enter');
  expect(await cards()).toEqual(['big', 'moon']);
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Enter');
  expect((await cards()).slice(0, 2)).toEqual(['big', 'moon']);
  expect((await cards()).length).toBe(3);
  await page.click('#rangeOwn [data-card="moon"]');
  expect((await cards()).includes('moon')).toBe(false);
  await page.click('#rangeOwn .out');
  expect(await cards()).toEqual([]);
  // Fast clicks on the same card all count, also when it is drawn anew.
  await page.dblclick('#shelf [data-card="big"]');
  await page.click('#shelf [data-card="big"]');
  expect((await cards()).length).toBe(3);
  await page.dblclick('#rangeOwn [data-card="big"]');
  expect(await cards()).toEqual(['big']);

  // Back in the game. The first dummy stands right ahead.
  await page.keyboard.press('Tab');
  await expect(page.locator('#shelf')).toBeHidden();
  await page.mouse.move(320, 180);
  await page.evaluate('game.view.lens.yaw = 0, game.view.lens.pitch = -0.08');
  await page.clock.runFor(100);
  await page.mouse.down();
  await until(page, '!!document.querySelector("#hits b")', 3);
  await page.mouse.up();
  const damage = await page.evaluate<number>('game.match.players[0].stats.damage');
  expect(damage).toBeGreaterThan(25);
  await expect(page.locator('#hits b').first()).toHaveText(String(Math.round(damage)));
  await expect(page.locator('#dps b')).not.toHaveText('0');

  // Bug (2027-01-02): for a second after a shot, its numbers covered the words of a card in the drawer.
  await page.keyboard.press('Tab');
  await page.hover('#shelf [data-card="big"]');
  await expect(page.locator('#rangeLook .ticket')).toBeVisible();
  const above = await page.evaluate(`(() => {
    const ask = (on) => { for (const id of ['hits', 'rangeLook']) document.getElementById(id).style.pointerEvents = on; }; // the mouse goes through both
    const { x, y, width, height } = document.querySelector('#rangeLook .ticket').getBoundingClientRect();
    ask('auto');
    const found = document.elementFromPoint(x + width / 2, y + height / 2).closest('#hits, #range').id;
    ask('');
    return found;
  })()`);
  expect(above).toBe('range');
  await page.keyboard.press('Tab');
  await expect(page.locator('#shelf')).toBeHidden();

  await page.keyboard.press('F8');
  await expect(page.locator('#toast')).toHaveText('Anger Management is not recorded');
  const leave = async (): Promise<void> => {
    await page.evaluate('document.pointerLockElement ? document.exitPointerLock() : dispatchEvent(new Event("blur"))'); // as with Escape
    await page.click('#quit');
    expect(await page.evaluate('game.mode')).toBe('menu');
  };
  await leave();
  await expect(page.locator('#range')).toBeHidden();
  // A normal match shows nothing of it.
  await play(page);
  await expect(page.locator('#range')).toBeHidden();
  await expect(page.locator('#scores')).toBeVisible();
  expect(await page.evaluate('game.match.players.length')).toBe(2);
  // Its recording is still there after another visit to the range.
  await page.clock.runFor(200);
  await leave();
  await shoot(page);
  await page.clock.runFor(200);
  await leave();
  await Promise.all([page.waitForEvent('download'), page.keyboard.press('F8')]);

  // Bugs (2026-12-30): the word of a countdown that somebody left lay over the next introduction, and in the range there was no crosshair.
  const counting = (): Promise<void> => until(page, 'game.match.phase === "countdown" && document.querySelector("#banner").childElementCount > 0', 8);
  await play(page);
  await counting();
  await leave();
  await play(page);
  await page.clock.runFor(200);
  expect(await page.evaluate('game.match.phase')).toBe('intro');
  await expect(page.locator('#banner')).toBeEmpty();
  await counting();
  await expect(page.locator('#cross')).toHaveCSS('visibility', 'hidden');
  await leave();
  await shoot(page);
  await page.clock.runFor(200);
  await expect(page.locator('#cross')).toHaveCSS('visibility', 'visible');
  await expect(page.locator('#ammo')).toHaveCSS('visibility', 'visible');
  await leave();
  // Bug (2026-12-30): every note went away after two seconds, also this one with 18 words.
  await page.click('#toJoin');
  await page.fill('#code', 'aaa');
  await page.press('#code', 'Enter');
  const why = 'That is not a code. A code never has A, E, I, O, U, L, 0 or 1';
  await expect(page.locator('#joinNote')).toHaveText(why); // it stands on the page now, until somebody types
  await page.evaluate(`game.hud.toast(${JSON.stringify(why)})`);
  await page.clock.runFor(3500);
  await expect(page.locator('#joinNote')).toHaveText(why);
  await expect(page.locator('#toast')).toHaveClass('on');
  await page.clock.runFor(1000);
  await expect(page.locator('#toast')).not.toHaveClass('on');
  expect(errors).toEqual([]);
});
