// What the card pick shows of the others: their cards and values, and the next arena.
import { expect, test } from '@playwright/test';
import { deal, EIGHT, openFrozen, play, still, until, watch } from '../page.ts';

// A window that a test opens itself stays open until the last test, and its game goes on and slows down all the others.
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('the cards of eight people: the one somebody points at gets large with its words, and all others stay', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await openFrozen(page, '/?intro=0&teams=4');
  await play(page);
  await deal(page, EIGHT, [0, 3]);
  await page.clock.runFor(100);
  await still(page);
  await page.keyboard.press('1');
  await page.clock.runFor(1500);
  const look = page.locator('#look'), cell = (id: number) => page.locator(`#board [data-id="${id}"]`), name = (id: number): Promise<string> => page.evaluate<string>(`game.lobby.names[${id}]`);
  const places = (): Promise<string> => page.evaluate(`JSON.stringify([...document.querySelectorAll('#board .cell, #board .ticket')].map((e) => { const { x, y, width, height } = e.getBoundingClientRect(); return [x, y, width, height]; }))`);
  await expect(page.locator('#board .cell')).toHaveCount(8);
  await expect(look).toBeEmpty();
  await expect(cell(2).locator('.rows').first()).toBeHidden();
  const before = await places();
  for (const id of [2, 1, 7]) {
    await cell(id).hover();
    await expect(look.locator('.plate')).toHaveText(await name(id));
    await expect(look.locator('.rows em').last()).toBeVisible();
    const { x, y, width, height } = (await look.boundingBox())!;
    expect(Math.min(x, y, 1024 - x - width, 640 - y - height), 'on the screen').toBeGreaterThan(0);
    expect(await places()).toBe(before);
  }
  // Somebody leaves, and a bot takes the place.
  await page.evaluate('game.lobby.names[7] = "Bot (Mia)"; game.lobby.on.left("Mia")');
  await expect(look.locator('.plate')).toHaveText('Bot (Mia)');
  await expect(cell(7)).toHaveAttribute('aria-label', /^Bot \(Mia\): Straight Answer/);
  // Whoever still thinks has nothing to show, until the card is there.
  await cell(3).hover();
  await expect(look).toBeEmpty();
  await page.evaluate('game.match.pick(3, 0)');
  await page.clock.runFor(100);
  await expect(look).toContainText('One and Done');
  await page.mouse.move(5, 5);
  await expect(look).toBeEmpty();
  await page.keyboard.press('Tab');
  await expect(look.locator('.plate')).toHaveText(await name(0));
  await expect(look).toHaveClass(/keys/);
});

test('while choosing, the cards of the others hang down from their heads, and a click there takes nothing', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await openFrozen(page, '/?intro=0&teams=4');
  await play(page);
  await deal(page, EIGHT, [0, 3]);
  await page.clock.runFor(1500);
  const look = page.locator('#look'), at = (id: number) => page.locator(`#pickOthers [data-id="${id}"]`);
  await expect(at(7)).toBeVisible();
  await at(1).click();
  await expect(look).toContainText('Deep Pockets');
  await expect(look).toContainText('Hang Time');
  await expect(look.locator('kbd')).toHaveCount(0);
  expect(await page.evaluate('game.match.picks[0].chosen')).toBeNull();
  await expect(page.locator('.value:is(.up, .down)')).toHaveCount(0);
  // It stays while the mouse does, also when somebody else takes a card and the row is drawn again.
  await page.evaluate('game.match.pick(3, 0)');
  await page.clock.runFor(100);
  await expect(look).toContainText('Hang Time');
  await at(3).hover();
  await expect(look).toContainText('One and Done');
  const ticket = (await page.locator('#offer .ticket').first().boundingBox())!;
  await page.mouse.move(ticket.x + 40, ticket.y + 200);
  await expect(look).toBeEmpty();
  await expect(page.locator('#offer .ticket').first()).toHaveClass(/ on/);
  // The receipts show what an own card would change, but not beside the card of somebody else: that would look like its effect.
  const changes = page.locator('.value:is(.up, .down)');
  await expect(changes).not.toHaveCount(0);
  await at(1).hover();
  await expect(changes).toHaveCount(0);
  await page.mouse.move(ticket.x + 40, ticket.y + 200);
  await expect(changes).not.toHaveCount(0);
});

// Bug (2026-12-29): with calm effects the card somebody points at faded in like a new ticket, so for half a second there was only the name above an empty place.
test('with calm effects the card of somebody else is there at once too', async ({ page }) => {
  const errors = watch(page);
  await openFrozen(page, '/?intro=0&teams=4');
  await page.evaluate(`document.querySelector('[data-flashing="1"]').click()`);
  await play(page);
  const fades = (): Promise<string[]> => page.evaluate(`document.getAnimations().filter((a) => a.effect.target.closest('#look')).map((a) => a.animationName)`);
  await deal(page, EIGHT, [0]);
  await page.clock.runFor(100);
  await expect(page.locator('body')).toHaveClass(/calm/);
  await page.locator('#pickOthers [data-id="2"]').hover();
  await expect(page.locator('#look')).toContainText('Slow News');
  expect(await fades(), 'while choosing').toEqual([]);
  await page.keyboard.press('1');
  await page.clock.runFor(1500);
  await page.locator('#board [data-id="2"]').hover();
  await expect(page.locator('#look')).toContainText('Slow News');
  expect(await fades(), 'on the board').toEqual([]);
  expect(errors).toEqual([]);
});

// Bug (2026-12-29): each time somebody else took a card, the row of heads was drawn again. The card opened with Tab then stayed open over the own tickets, and the head
// with the focus took the place of the one the mouse pointed at.
test('the card of somebody else stays the same, by keyboard and mouse, when the row of heads changes', async ({ page }) => {
  await openFrozen(page, '/?intro=0&teams=4');
  await play(page);
  await deal(page, EIGHT, [0, 3, 5, 6]);
  await page.clock.runFor(100);
  const look = page.locator('#look'), take = async (id: number): Promise<void> => { await page.evaluate(`game.match.pick(${id}, 0)`); await page.clock.runFor(100); await expect(page.locator(`#pickOthers [data-id="${id}"][tabindex]`)).toHaveCount(1); };
  for (let i = 0; i < 4; i++) await page.keyboard.press('Tab');
  await expect(look).toContainText('Hang Time');
  await take(3);
  await expect(look).toHaveClass(/keys/);
  await expect(look).toContainText('Hang Time');
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#offer .ticket').last()).toBeFocused();
  await expect(look).toBeEmpty();
  await page.keyboard.press('Tab');
  await expect(look).toContainText('Hang Time');
  await page.locator('#pickOthers [data-id="2"]').hover();
  await expect(look).toContainText('Slow News');
  await take(5);
  await expect(look).toContainText('Slow News');
  await page.mouse.move(320, 340);
  await expect(look).toBeEmpty();
  await take(6);
  await expect(look).toBeEmpty();
});

// Browsers give the mouse back without a click only to a page that had it and let it go itself. Without that, everybody would stand still in the next fight.
test('the mouse is free to point at many cards, and captured again for the fight without a click', async ({ page }) => {
  await openFrozen(page, '/?intro=0&teams=4');
  await play(page);
  const captured = (): Promise<boolean> => page.evaluate('!!document.pointerLockElement');
  const settles = (what: boolean): Promise<void> => expect.poll(async () => { await page.clock.runFor(50); return captured(); }).toBe(what);
  await settles(true);
  await deal(page, EIGHT, [0]);
  await settles(false);
  await page.keyboard.press('1');
  await until(page, 'game.match.phase === "reveal" && game.match.phaseT > 1', 3);
  expect(await captured(), 'the board has eight cards').toBe(false);
  expect(await page.evaluate('game.mode')).toBe('play');
  await until(page, 'game.match.phase === "countdown"', 9);
  await settles(true);
  await expect(page.locator('#grab')).toBeHidden();
  // Four cards have their words, so there is nothing to point at.
  await deal(page, EIGHT.slice(0, 4), [0]);
  await settles(false);
  await page.keyboard.press('1');
  await settles(true);
  await until(page, 'game.match.phase === "countdown"', 9);
  // Those who only watch can point too, and Escape still pauses.
  await deal(page, EIGHT, []);
  await settles(false);
  await page.keyboard.press('Escape');
  expect(await page.evaluate('game.mode')).toBe('paused');
  await page.click('#resume');
  await until(page, 'game.match.phase === "reveal" || game.match.phaseT > 0.6', 3);
  expect(await captured()).toBe(false);
  expect(await page.evaluate('game.mode')).toBe('play');
});

test('between the fights: own values, the tickets of everybody, and the next arena from above', async ({ page }) => {
  const errors = watch(page), height = (): Promise<number> => page.evaluate('game.view.camera.position.y - game.match.players[0].pos.y');
  await openFrozen(page, '/?teams=2&fights=1');
  await play(page);
  await until(page, 'game.match.phase === "intro" && game.match.phaseT > 1', 3);
  await expect(page.locator('#intro h2')).toHaveText(await page.evaluate<string>('game.match.arena.name'));
  expect(await page.locator('#intro p').count()).toBeGreaterThan(0);
  expect(await height()).toBeGreaterThan(12);
  await page.keyboard.down('KeyW');
  await until(page, 'game.match.phase === "fight"', 8);
  await page.keyboard.up('KeyW');
  await expect(page.locator('#intro')).toBeHidden();
  expect(await height()).toBeLessThan(5);

  await page.evaluate(`{
    const m = game.match, step = m.step.bind(m);
    m.step = (cmds) => { step(cmds); if (m.phase === 'pick') m.picks.forEach((p) => { p.offer = ['big', 'box', 'one']; p.box = ['mag', 'reload']; }); };
    m.players.forEach((p) => { if (p.team === 0) m.hurt(p, 9999, { x: 0, y: 1, z: 0 }, m.players[1]); });
  }`);
  await until(page, 'game.match.phase === "pick"', 10);
  await page.clock.runFor(500);
  await expect(page.locator('.value')).toHaveCount(26);
  await page.focus('.ticket');
  await expect(page.locator('.value.up').first()).toHaveAttribute('aria-label', 'Damage of a bullet: 25, then 34, better');
  await expect(page.locator('.value.bad')).toHaveAttribute('aria-label', /reload: 1.3 s, then 1.4 s, worse$/);
  await expect(page.locator('.value.bad'), 'more, and that is worse').toHaveClass(/ up /);
  await page.keyboard.press('2');
  await until(page, 'game.match.phase === "reveal"', 5);
  await page.clock.runFor(1000);
  await expect(page.locator('#board .cell')).toHaveCount(2);
  await expect(page.locator('#board .cell').first()).toContainText('Deep Pockets');
  await expect(page.locator('#board .cell').first()).toContainText('Fast Hands');
  await expect(page.locator('#board .ticket')).toHaveCount(2);
  await expect(page.locator('#pickValues')).toBeHidden();
  await until(page, 'game.match.phase === "intro"', 5);
  await expect(page.locator('#pick')).toBeHidden();
  expect(errors).toEqual([]);
});

// Bugs (2026-12-28): a guest who missed how the starting cards were taken kept the old offer on the screen. The board kept the name of
// somebody who had left. And the news about a legendary card came again when the next cards were dealt.
test('the card pick keeps up with what happens meanwhile', async ({ page }) => {
  await openFrozen(page, '/?intro=0&teams=2');
  await play(page);
  const deal = (first: string): Promise<void> => page.evaluate(`{
    const m = game.match;
    m.load({ ...m.save(), phase: 'pick', phaseT: 0, picks: m.players.map(({ id }) => ({ id, offer: ['${first}', 'swap', 'one'], box: [], fallback: 0, chosen: null })) });
  }`);
  const first = page.locator('#offer .ticket strong').first(), news = page.locator('#legend.on');
  await deal('big');
  await page.clock.runFor(500);
  await expect(first).toHaveText('Big Shot');
  await deal('tank');
  await page.clock.runFor(500);
  await expect(first).toHaveText('Big Boy');

  await page.evaluate('game.match.pick(1, 2)');
  await page.clock.runFor(100);
  await expect(news).toHaveCount(1);
  await page.keyboard.press('1');
  await page.clock.runFor(100);
  await expect(news).toHaveCount(0);
  await page.clock.runFor(900);
  await expect(page.locator('#board .cell')).toHaveCount(4);
  await page.evaluate('game.lobby.names[2] = "Bot (Mia)"; game.lobby.on.left("Mia")');
  await expect(page.locator('#board [data-id="2"] b').first()).toHaveText('Bot (Mia)');
});
