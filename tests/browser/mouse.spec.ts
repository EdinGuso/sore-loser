// Who holds the mouse: caught while somebody plays, free as soon as there is something to point at. Never stuck in the game, and never lost.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { deal, EIGHT, host, open, openFrozen, until, watch } from './page.ts';

// A window that a test opens itself stays open until the last test, and its game goes on and slows down all the others.
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

/** The mouse of a strict browser, on the clock of the page, because a browser without a window catches none or is not strict. It is caught only within a second after a click or a key,
 *  or when the page itself let it go last, and not for 1.25 seconds after Escape. The page hears of each change a moment later. `lose` takes it away as Escape or another window does. */
const MOUSE = `{
  let holder = null, own = false, pressed = -1e9, escaped = -1e9;
  window.catches = 0;
  const change = (to) => { holder = to; catches += to ? 1 : 0; document.dispatchEvent(new Event('pointerlockchange')); };
  for (const e of ['mousedown', 'mouseup', 'keydown']) addEventListener(e, (x) => { if (x.code !== 'Escape') pressed = Date.now(); }, true);
  Object.defineProperty(Document.prototype, 'pointerLockElement', { configurable: true, get: () => holder });
  Document.prototype.exitPointerLock = () => { if (holder) { own = true; setTimeout(change, 30, null); } };
  Element.prototype.requestPointerLock = function () {
    if (Date.now() - escaped < 1250 || (!own && Date.now() - pressed > 1000)) return Promise.reject(new Error('not now'));
    setTimeout(change, 30, this);
    return Promise.resolve();
  };
  window.lose = (key) => { if (!holder) return false; own = false; if (key) escaped = Date.now(); change(null); return true; };
}`;
type Mouse = 'caught' | 'free' | 'click';
/** click: free in the middle of the game, and the sign says how to go on. */
const mouse = (page: Page): Promise<Mouse> => page.evaluate('document.pointerLockElement ? "caught" : document.getElementById("grab").hidden ? "free" : "click"');
/** While the mouse is caught, the browser takes Escape for itself. */
const escape = async (page: Page): Promise<void> => { if (!await page.evaluate('lose(true)')) await page.keyboard.press('Escape'); };
const mode = (page: Page): Promise<string> => page.evaluate('game.mode');
const phase = (page: Page, p: string, seconds = 12): Promise<void> => until(page, `game.match.phase === "${p}"`, seconds);

/** Soon so, and still so a moment later. */
async function is(page: Page, want: Mouse, where: string): Promise<void> {
  for (const ms of [150, 350]) {
    await page.clock.runFor(ms);
    expect(await mouse(page), where).toBe(want);
  }
}

test('the mouse on every screen of a match', { tag: '@others' }, async ({ page }) => {
  const errors = watch(page);
  await page.addInitScript(MOUSE);
  await openFrozen(page);
  await is(page, 'free', 'the start screen');
  await page.click('#toJoin');
  await is(page, 'free', 'the page for a code');
  await page.click('#joinBack');
  await page.click('#play');
  await is(page, 'free', 'the lobby');
  await page.click('#openOptions');
  await is(page, 'free', 'the options');
  await escape(page);
  await page.click('#go');
  await is(page, 'caught', 'a match begins');
  await phase(page, 'fight');
  await is(page, 'caught', 'the fight');

  await escape(page);
  await is(page, 'free', 'the pause');
  expect(await mode(page)).toBe('paused');
  await page.click('#pause [data-panel=settings]');
  await is(page, 'free', 'the settings in the pause');
  await escape(page);
  await page.clock.runFor(1000);
  await page.click('#resume');
  await is(page, 'caught', 'after the pause');
  await escape(page);
  await escape(page);
  await is(page, 'click', 'Escape twice quickly');
  expect(await mode(page)).toBe('play');
  await page.clock.runFor(1000);
  await page.mouse.click(320, 180);
  await is(page, 'caught', 'a click into the game');
  await page.evaluate('lose(), dispatchEvent(new Event("blur"))');
  await is(page, 'free', 'another window is in front');
  expect(await mode(page)).toBe('paused');
  await page.click('#resume');
  await is(page, 'caught', 'back from the other window');

  await deal(page, EIGHT.slice(0, 2), [0]);
  await is(page, 'free', 'an own card to choose');
  await page.evaluate('dispatchEvent(new Event("blur"))');
  await is(page, 'free', 'the pause over the cards');
  await page.click('#resume');
  await is(page, 'free', 'back at the cards');
  await page.keyboard.press('1');
  await is(page, 'caught', 'the own card is chosen');
  await phase(page, 'fight');
  await is(page, 'caught', 'the next fight');
  await page.evaluate('Object.assign(game.match.rules, { rounds: 1, fights: 1 }), game.match.hurt(game.match.players[1], 1e9, { x: 0, y: 1, z: 0 }, game.match.players[0])');
  await until(page, 'game.mode === "end"', 8);
  await is(page, 'free', 'the end');
  await page.click('#numbers');
  await is(page, 'free', 'all numbers');
  await escape(page);
  await page.clock.runFor(1000);
  await page.click('#rematch');
  await is(page, 'caught', 'once more');
  await escape(page);
  await page.clock.runFor(1500);
  await page.click('#toLobby');
  await is(page, 'free', 'the lobby after a match');
  await page.evaluate('game.lobby.setOptions({ startCards: 1 })');
  const catches = await page.evaluate('catches');
  await page.click('#go');
  await is(page, 'free', 'a match begins with a card');
  expect(await page.evaluate('catches'), 'caught for a moment, and the browser shows its words about Escape').toBe(catches);
  await escape(page);
  await is(page, 'free', 'the pause at the first card');
  await page.click('#quit');
  await is(page, 'free', 'the start screen after a match');
  expect(await mode(page)).toBe('menu');
  expect(errors).toEqual([]);
});

// More than four cards have no words, so there is something to point at also after the own choice and for those who only watch.
test('the mouse at the cards of eight players comes back for the fight without a click', { tag: '@others' }, async ({ page }) => {
  await page.addInitScript(MOUSE);
  await openFrozen(page, '/?intro=0&teams=4');
  await page.click('#play');
  await page.evaluate('game.lobby.setOptions({ startCards: 1 })');
  await page.click('#go');
  await is(page, 'free', 'the match begins with a card');
  await page.keyboard.press('1');
  await is(page, 'free', 'the board of the first cards');
  await phase(page, 'countdown');
  await is(page, 'caught', 'the first cards are gone');
  await deal(page, EIGHT, [0]);
  await is(page, 'free', 'an own card');
  await page.keyboard.press('1');
  await is(page, 'free', 'the board');
  await phase(page, 'countdown');
  await is(page, 'caught', 'the cards are gone');
  await deal(page, EIGHT, [3]);
  await is(page, 'free', 'others choose');
  await escape(page);
  await is(page, 'free', 'the pause of somebody who watches');
  await page.click('#resume');
  await is(page, 'free', 'back at the board');
  await phase(page, 'countdown');
  await is(page, 'caught', 'the board is gone after a pause');
  await deal(page, EIGHT.slice(0, 4), [3]);
  await is(page, 'caught', 'only four others choose');
  await phase(page, 'countdown');
  await deal(page, EIGHT, [0]);
  await page.evaluate('game.match.rules.pickTime = 3');
  await is(page, 'free', 'an own card that nobody takes');
  await phase(page, 'reveal');
  await phase(page, 'countdown');
  await is(page, 'caught', 'the time to choose was over');
});

test('the mouse in Anger Management and in its training', async ({ page }) => {
  const errors = watch(page), menu = async (): Promise<void> => {
    await escape(page);
    await page.clock.runFor(1500);
    await page.click('#quit');
    await is(page, 'free', 'the start screen again');
  };
  await page.addInitScript(MOUSE);
  await openFrozen(page);
  await page.click('#toRange');
  await is(page, 'free', 'training or not');
  await page.click('#sureNo');
  await is(page, 'caught', 'TRAINING');
  await menu();
  await page.evaluate('localStorage.clear()');
  await page.reload();
  await page.clock.runFor(100);
  await page.click('#toRange');
  await page.click('#sureYes');
  await is(page, 'caught', 'JUST SHOOT');
  await menu();
  await page.click('#toRange');
  await is(page, 'caught', 'without a question');

  await page.keyboard.press('Tab');
  await is(page, 'free', 'the drawer');
  await page.keyboard.press('Tab');
  await is(page, 'caught', 'the drawer is closed');
  await page.keyboard.press('Tab');
  await is(page, 'free', 'the drawer again');
  await escape(page);
  await is(page, 'caught', 'Escape closes the drawer');
  await page.keyboard.press('Tab');
  await is(page, 'free', 'the drawer for the third time');
  await page.evaluate('document.getElementById("view").click()');
  await is(page, 'caught', 'a click beside the drawer');
  await page.keyboard.press('Tab');
  await is(page, 'free', 'the drawer before another window');
  await page.evaluate('dispatchEvent(new Event("blur"))');
  await is(page, 'free', 'the pause over the drawer');
  await page.click('#resume');
  await is(page, 'caught', 'the drawer is closed after the pause');

  const cards = async (): Promise<void> => {
    await page.keyboard.press('t');
    await is(page, 'caught', 'T starts the training');
    await page.evaluate('game.match.offer()');
    await is(page, 'free', 'the cards of the training');
  };
  await cards();
  await page.keyboard.press('2');
  await is(page, 'caught', 'the card of the training is chosen');
  await phase(page, 'fight');
  await is(page, 'caught', 'the training goes on');
  await page.keyboard.press('t');
  await is(page, 'caught', 'T ends the training');
  await cards();
  await page.keyboard.press('t');
  await is(page, 'caught', 'T ends the training at its cards');
  await cards();
  await escape(page);
  await is(page, 'free', 'the pause at the cards of the training');
  await page.click('#endTraining');
  await is(page, 'caught', 'END IT at the cards of the training');
  await page.keyboard.press('t');
  await escape(page);
  await page.clock.runFor(1500);
  await page.click('#endTraining');
  await is(page, 'caught', 'END IT in the middle');
  await menu();
  expect(errors).toEqual([]);
});

test('the mouse and full screen: one Escape ends both, and GO ON brings both back', async ({ page }) => {
  const full = (): Promise<unknown> => page.evaluate('!!document.fullscreenElement');
  await page.addInitScript(MOUSE);
  await openFrozen(page);
  await page.click('#play');
  await page.click('#go');
  await escape(page);
  await page.clock.runFor(1500);
  await page.click('#pause [data-panel=settings]');
  await page.click('#full');
  await expect.poll(full).toBe(true);
  await is(page, 'free', 'full screen in the pause');
  await page.click('#resume');
  await is(page, 'caught', 'full screen');
  await page.evaluate('document.exitFullscreen().then(() => lose(true))');
  await expect.poll(full).toBe(false);
  await is(page, 'free', 'Escape in full screen');
  expect(await mode(page)).toBe('paused');
  await page.clock.runFor(1000);
  await page.click('#resume');
  await expect.poll(full).toBe(true);
  await is(page, 'caught', 'full screen again');
});

// Bug (2027-01-02): the board of the card before was still there, so it looked as if the new one was chosen already.
test('the mouse is not caught for a moment when the next starting card comes behind the pause', async ({ page }) => {
  await page.addInitScript(MOUSE);
  await host(page);
  await page.evaluate('game.ROUND.revealNext = 3, game.lobby.fill(4), game.lobby.setOptions({ startCards: 2 })');
  await page.click('#go');
  await page.waitForFunction('game.match.phase === "pick" && game.match.phaseT > 0.5');
  await page.keyboard.press('1');
  await page.waitForFunction('catches === 1 && !document.pointerLockElement'); // at the board of eight, and from now on the browser gives it back without a click
  await escape(page);
  expect(await mode(page)).toBe('paused');
  const catches = await page.evaluate('catches');
  await page.waitForFunction('game.mode === "play" && game.match.phase === "pick" && game.match.phaseT > 0.3');
  expect([await mouse(page), await page.evaluate('catches')]).toEqual(['free', catches]);
});

test('the mouse of a host and a guest: cards behind the pause, another window, leaving, and the end', async ({ page, browser }) => {
  const mia = await (await browser.newContext()).newPage(), errors = watch(page, mia);
  const both = async (want: Mouse, where: string): Promise<void> => { for (const [p, who] of [[page, 'host'], [mia, 'guest']] as const) await soon(p, want, `${who}: ${where}`); };
  /** In real time. */
  const soon = async (p: Page, want: Mouse, where: string): Promise<void> => {
    await expect.poll(() => mouse(p), where).toBe(want);
    await p.waitForTimeout(300);
    expect(await mouse(p), where).toBe(want);
  };
  const join = async (): Promise<void> => {
    await open(mia, `/?intro=0&peer=9199&lag=200${new URL(await page.inputValue('#link')).hash}`);
    if (await mia.locator('#joinGo').isVisible()) await mia.click('#joinGo');
    await expect(mia.locator('#ready')).toBeVisible();
    await soon(mia, 'free', 'guest: the lobby');
  };
  /** Into a fight, with the mouse caught on both sides. A guest who got ready long ago has to click once. */
  const begin = async (): Promise<void> => {
    await page.click('#go');
    for (const p of [page, mia]) {
      await p.waitForFunction('game.mode === "play" && game.match.phase === "fight"');
      if (await mouse(p) === 'click') await p.mouse.click(320, 180);
    }
    await page.evaluate('for (const p of game.match.players) p.hp = 1e6');
    await both('caught', 'the fight');
  };
  const out = (id: number): Promise<unknown> => page.evaluate(`game.match.hurt(game.match.players[${id}], 1e9, { x: 0, y: 1, z: 0 }, game.match.players[${1 - id}])`);
  for (const p of [page, mia]) await p.addInitScript(MOUSE);
  await host(page);
  await page.evaluate('game.lobby.setOptions({ fights: 1, rounds: 9, arenas: ["Crossing"] })');
  await join();
  await begin();

  // The match goes on behind the pause, and the cards come there.
  for (const [id, who] of [[1, mia], [0, page]] as const) {
    await escape(who);
    await soon(who, 'free', 'the pause');
    expect(await mode(who)).toBe('paused');
    await out(id);
    await expect(who.locator('#offer .ticket:enabled').first()).toBeVisible();
    await soon(who, 'free', 'the cards come behind the pause');
    expect(await mode(who)).toBe('play');
    await who.waitForFunction('game.match.phaseT > 0.5');
    await who.keyboard.press('1');
    await soon(who, 'caught', 'the own card is chosen');
    await page.waitForFunction('game.match.phase === "fight"');
    await both('caught', 'the next fight');
    await page.evaluate('for (const p of game.match.players) p.hp = 1e6');
  }
  // Another window: in the same window the pause comes, in another tab the match only waits.
  await mia.evaluate('lose(), dispatchEvent(new Event("blur"))');
  await soon(mia, 'free', 'another window is in front');
  expect(await mode(mia)).toBe('paused');
  await mia.click('#resume');
  await soon(mia, 'caught', 'back from the other window');
  await mia.evaluate('Object.defineProperty(document, "hidden", { configurable: true, get: () => true }), lose()');
  await soon(mia, 'click', 'back from another tab');
  await mia.evaluate('delete document.hidden');
  await mia.mouse.click(320, 180);
  await soon(mia, 'caught', 'a click after another tab');

  await page.evaluate('game.lobby.stop()');
  await both('free', 'the host ends the match');
  await expect(mia.locator('#ready')).toBeVisible();
  await begin();
  await out(1);
  await expect(mia.locator('#offer .ticket:enabled').first()).toBeVisible();
  await soon(mia, 'free', 'the guest chooses');
  await page.evaluate('game.lobby.stop()');
  await both('free', 'the host ends the match while the guest chooses');
  await begin();
  await page.evaluate('game.match.rules.rounds = 1');
  await out(1);
  for (const p of [page, mia]) await p.waitForFunction('game.mode === "end"');
  await both('free', 'the end');
  for (const p of [page, mia]) await p.click('#rematch');
  await both('free', 'the lobby after the end');

  await begin();
  await escape(mia);
  await mia.click('#quit');
  await soon(mia, 'free', 'the guest has left');
  await expect.poll(() => page.evaluate('game.lobby.names[1]')).toContain('Bot');
  await soon(page, 'caught', 'the guest has left, and the host plays on');
  await page.evaluate('game.lobby.stop()');
  await join();
  await begin();
  await escape(page);
  await page.click('#quit');
  await page.click('#sureYes');
  await expect(mia.locator('#message')).toBeVisible();
  await both('free', 'the host has left');
  expect(errors).toEqual([]);
});
