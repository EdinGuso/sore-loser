import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { replay } from '../../src/sim/match/recording.ts';
import type { Recording } from '../../src/sim/match/recording.ts';
import { ARENAS, arenasFor } from '../../src/sim/arenas/arenas.ts';
import { VERSION } from '../../src/sim/online/lobby.ts';
import { hitRate } from '../../src/sim/match/tally.ts';
import type { Row } from '../../src/sim/match/tally.ts';
import { JOBS } from '../../src/sound/bank.ts';
import { fight, open, openFrozen, play, still, until, watch } from './page.ts';

// A window that a test opens itself stays open until the last test, and its game goes on and slows down all the others.
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('a solo match runs to the end, replays exactly from its F8 file and can be played again', async ({ page }) => {
  const errors = watch(page);
  await openFrozen(page, '/?intro=0&auto&rounds=2');
  await play(page);
  // Every step is compared, because each fight starts fresh and would hide a difference in the one before.
  await page.evaluate(`{
    const m = game.match, step = m.step.bind(m), me = m.players[0], { position } = game.view.camera;
    let far = 0;
    window.steps = [];
    window.alone = 0; // the most steps in a row that the camera was far away. For a moment it may be, after changing places
    m.step = (cmds) => {
      step(cmds);
      steps.push(JSON.stringify(m.save()));
      far = m.phase === 'fight' && me.alive && position.distanceTo(me.pos) > 10 ? far + 1 : 0;
      alone = Math.max(alone, far);
    };
  }`);
  await until(page, 'game.mode === "end"', 600, 1);
  expect(Math.max(...await page.evaluate<number[]>('game.match.score'))).toBe(2);
  expect(await page.evaluate('alone'), 'the camera stays with the player').toBeLessThan(30);
  await expect(page.locator('#endScore')).toHaveText(/^Final score (2 : [01]|[01] : 2)$/);

  // Node plays the recording, so this also notices when the browser calculates differently.
  const [file] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('F8')]);
  const r = JSON.parse(gunzipSync(readFileSync(await file.path())).toString()) as Recording;
  const steps = await page.evaluate<string[]>('steps');
  expect(r.cmds.length).toBe(steps.length);
  let wrong = -1;
  const { exact } = replay(r, (m, i) => { if (wrong < 0 && JSON.stringify(m.save()) !== steps[i]) wrong = i; });
  expect(wrong, 'first step that Node plays differently').toBe(-1);
  expect(exact).toBe(true);

  await page.clock.runFor(1000); // AGAIN sleeps for a moment
  await page.click('#rematch');
  await until(page, 'game.match.phase === "fight"', 5);
  await expect(page.locator('#end')).toBeHidden();
  expect(await page.evaluate('[game.mode, game.match.fight, ...game.match.score]')).toEqual(['play', 1, 0, 0]);
  expect(errors).toEqual([]);
});

test('keyboard and mouse reach the game', async ({ page }) => {
  const errors = watch(page);
  const me = <T>(field: string): Promise<T> => page.evaluate<T>(`game.match.players[0].${field}`);
  const camera = (): Promise<{ x: number; z: number; turn: number }> => page.evaluate('({ ...game.view.camera.position, turn: game.view.camera.rotation.y })');
  await fight(page);

  const start = await me<{ x: number; z: number }>('pos'), from = await camera();
  await page.keyboard.down('KeyW');
  await page.clock.runFor(500);
  await page.keyboard.up('KeyW');
  const end = await me<{ x: number; z: number }>('pos');
  expect(Math.hypot(end.x - start.x, end.z - start.z)).toBeGreaterThan(1); // in Crossing, a wall stops the player after 1.4 m
  const to = await camera();
  expect(Math.hypot(to.x - from.x, to.z - from.z), 'the camera comes along').toBeGreaterThan(1);

  // The clock stands still between down and up, so the click is always shorter than one step.
  await page.mouse.move(320, 180);
  await page.mouse.down();
  await page.mouse.up();
  await page.clock.runFor(1000);
  expect(await me('shots')).toBe(1);
  expect(Math.abs((await camera()).turn - to.turn), 'the camera turns with the mouse').toBeGreaterThan(0.1);

  await page.keyboard.press('KeyE');
  await page.clock.runFor(50);
  expect(await me<number>('blockT')).toBeGreaterThan(0);

  await page.keyboard.press('KeyV');
  expect(await page.evaluate('game.view.lens.firstPerson')).toBe(true);
  await page.keyboard.press('KeyV');
  expect(await page.evaluate('game.view.lens.firstPerson')).toBe(false);
  expect(errors).toEqual([]);
});

test('the shooting range: take a card in the drawer, hit a dummy, see the number, and leave', async ({ page }) => {
  const errors = watch(page), cards = (): Promise<string[]> => page.evaluate<string[]>('game.match.players[0].cards');
  await openFrozen(page, '/');
  await page.click('#toRange');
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
  await page.click('#toRange');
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
  await page.click('#toRange');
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

// Bug (2026-12-29): the end screen hid the gun of the first person, and nothing showed it again.
test('first person still has a gun after the first match', async ({ page }) => {
  await fight(page, '/?intro=0&rounds=1&fights=1');
  await page.keyboard.press('v');
  await page.clock.runFor(1000);
  /** How many parts of the gun the next picture shows. */
  const parts = (): Promise<number> => page.evaluate(`{
    const { view, match } = game, { crowd } = view, draw = crowd.draw;
    let n = 0;
    crowd.draw = function (root, ...rest) { if (root === view.chars[view.me].wear.gun) root.traverseVisible((o) => { if (o.shape) n++; }); return draw.call(this, root, ...rest); };
    view.render(match, 1, 0, 0, 0, false);
    delete crowd.draw;
    n;
  }`);
  const before = await parts();
  expect(before, 'no gun in the first match either').toBeGreaterThan(0);
  await page.evaluate('Object.assign(game.match.players[1], { hp: 1 }).pos.y = -40');
  await until(page, 'game.mode === "end"', 10);
  await page.clock.runFor(1000); // so long it sleeps
  await page.click('#rematch');
  await until(page, 'game.match.phase === "fight"', 5);
  await page.clock.runFor(1000);
  expect(await parts()).toBe(before);
});

// Bug (2026-12-28): only the first 400 bullets were drawn. tests/bugs/bullets/invisible-bullets.test.ts counts how many can fly.
test('every bullet is drawn', async ({ page }) => {
  await fight(page);
  await page.mouse.move(320, 180);
  await page.mouse.down();
  // In front of a wall a bullet is gone after one step, so every step is looked at.
  await page.evaluate('{ const m = game.match, step = m.step.bind(m); m.step = (cmds) => { step(cmds); window.fired ??= m.bullets[0]; }; }');
  await until(page, '!!window.fired', 1);
  const drawn = await page.evaluate(`{
    const { view, match } = game;
    match.bullets = Array.from({ length: 1200 }, (_, id) => ({ ...fired, id }));
    view.render(match, 1, 0, 0, 0, false);
    view.shots.count;
  }`);
  expect(drawn).toBe(1200);
});

// Bug (2026-12-31): while a match waited for somebody, lifts and buses went back and forth by up to 6 cm on screens with more than 60 pictures a second.
test('nothing in the arena trembles while a match waits for somebody', async ({ page }) => {
  await fight(page);
  const places = await page.evaluate<number[]>(`{
    const { view, match } = game, { arena } = view.world, follow = arena.follow.bind(arena), seen = [];
    arena.follow = (clock, ...more) => { seen.push(clock); follow(clock, ...more); };
    match.step = () => {};
    for (const phaseT of [0, 99]) {
      Object.assign(match, { phase: 'fightOver', winner: null, phaseT, clock: 100 });
      for (const alpha of [0.2, 0.8]) view.render(match, alpha, 0, 0, 0, false);
    }
    seen.map((clock) => clock - match.clock);
  }`);
  expect(places.map((x) => Math.round(x * 10) / 10)).toEqual([-0.8, -0.2, 0, 0]);
});

test('four against four: names, watching a teammate after going down, and cards for the whole team', async ({ page }) => {
  const errors = watch(page), text = (id: string): Promise<string | null> => page.locator(id).textContent();
  await fight(page, '/?intro=0&auto&teams=4&fights=1');
  expect(await page.evaluate('[game.match.players.length, game.view.chars.length]')).toEqual([8, 8]);
  await expect(page.locator('#us > .who')).toHaveCount(3);
  await page.clock.runFor(100);
  expect(await page.locator('.tag.mate:visible').count(), 'names over the heads of teammates').toBeGreaterThan(0);

  await page.evaluate('game.match.players[0].hp = 0.1');
  // Nobody else goes down before, or there might be no teammate left to watch.
  await until(page, '(game.match.players.forEach((p) => { if (p.id) p.hp = p.stats.maxHp; }), !game.match.players[0].alive)', 60);
  const mate = 'game.match.players[game.view.watch]';
  // The text follows one picture after the view.
  await until(page, `game.view.watch !== 0 && ${mate}.team === 0 && ${mate}.alive && document.querySelector('#watching').textContent !== ''`, 3);
  expect(await text('#watching')).toMatch(/^\w+$/);
  expect(await page.locator('#feed > div').count(), 'who shot whom').toBeGreaterThan(0);
  expect(await page.locator('#feed .me, #feed .foe').first().textContent(), 'names, not faces').not.toBe('');

  // The own team loses, so all four pick, each from their own cards.
  await page.evaluate('game.match.players.forEach((p) => { if (p.team === 0 && p.alive) p.hp = 0.1; })');
  await until(page, 'game.match.phase === "pick" || game.match.score[0] > 0', 120);
  expect(await page.evaluate('game.match.picks.map((p) => p.id)')).toEqual([0, 2, 4, 6]);
  await expect(page.locator('#pickOthers > div')).toHaveCount(3);
  await until(page, 'game.match.fight === 2', 10);
  expect(await page.evaluate('game.match.players.map((p) => p.cards.length)')).toEqual([1, 0, 1, 0, 1, 0, 1, 0]);
  expect(await page.evaluate('game.view.watch')).toBe(0);
  expect(errors).toEqual([]);
});

// Bug (2026-12-28): the row of teammates who pick at the same time covered what a tall card costs. Now they are at the top, and the own cards below. And after the last
// button of the page, Tab left the window, which paused the match in the middle of the pick.
test('the card pick in a team: costs are never covered, and Tab goes around the cards', async ({ page }) => {
  await fight(page, '/?intro=0&teams=4&fights=1');
  // The next offer holds the tallest cards, once closed and once with words.
  await page.evaluate(`{
    const m = game.match, step = m.step.bind(m);
    m.step = (cmds) => { step(cmds); if (m.phase === 'pick') m.picks.forEach((p) => { p.offer = ['orbs', 'one', 'rapid']; }); };
    m.players.forEach((p) => { if (p.team === 0) m.hurt(p, 9999, { x: 0, y: 1, z: 0 }, m.players[1]); });
  }`);
  await until(page, 'game.match.phase === "pick"', 10);
  await expect(page.locator('#pickOthers > div')).toHaveCount(3);
  await still(page);
  const room = (): Promise<number> => page.evaluate(`document.querySelector('.owned').getBoundingClientRect().top - Math.max(...[...document.querySelectorAll('.ticket .chip')].map((e) => e.getBoundingClientRect().bottom))`);
  expect(await room(), 'closed').toBeGreaterThan(0);
  const at = (): Promise<number> => page.evaluate(`[...document.querySelectorAll('.ticket')].indexOf(document.activeElement)`), seen: number[] = [];
  // -1: one of the two receipts, which come after the cards.
  for (const key of ['Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Tab', 'Shift+Tab', 'Shift+Tab', 'Shift+Tab']) {
    await page.keyboard.press(key);
    seen.push(await at());
    expect(await room(), `ticket ${seen.at(-1)} with words`).toBeGreaterThan(0);
  }
  expect(seen).toEqual([0, 1, 2, -1, -1, 0, -1, -1, 2]);
  // Bug (2026-12-28): the news that somebody took a legendary card covered the cards one was still choosing from.
  await page.evaluate("game.hud.legend('Bartholomew', 'one', '#ff8a2b')");
  expect(await page.evaluate(`document.getElementById('legend').getBoundingClientRect().bottom - Math.min(...[...document.querySelectorAll('.ticket .picture')].map((e) => e.getBoundingClientRect().top))`)).toBeLessThan(0);
  // Bug (2026-12-28, first match with friends): it played again at every later pick, because opening the cards changes its animation.
  await page.evaluate("document.getElementById('legend').getAnimations().forEach((a) => a.finish())");
  await expect(page.locator('#legend')).not.toHaveClass('on');
  // Bug (2026-12-28): the light behind a legendary card stayed where it was when the window changed.
  await page.setViewportSize({ width: 1000, height: 360 });
  const middle = (what: string): Promise<number> => page.evaluate(`(({ left, right }) => (left + right) / 2)(document.querySelector('${what}').getBoundingClientRect())`);
  // The page hears about its new size a little later, in real time, also while its clock stands still.
  await expect.poll(async () => { await page.clock.runFor(20); return Math.abs(await middle('#rays i') - await middle('.ticket.legendary')); }).toBeLessThan(5);
  expect(await page.evaluate('game.mode')).toBe('play');
});

// The owner wants every value in a fixed place: only numbers change while somebody looks at the cards.
// Turkish has the longer units.
for (const language of ['en', 'tr']) test(`the receipts beside the cards: nothing moves, touches or gets too small while pointing (${language})`, async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.addInitScript((l) => localStorage.setItem('sore-loser', JSON.stringify({ language: l })), language);
  await openFrozen(page);
  await play(page);
  await page.evaluate(`{
    const m = game.match, s = m.save();
    s.players[0].cards = ['buck.e', 'sniper', 'bounce.r', 'shoes.r', 'glass', 'tank.r', 'guard.r', 'pierce', 'brolly', 'small', 'vampire', 'rapid', 'mag', 'reload.r'];
    m.load({ ...s, phase: 'pick', phaseT: 0, picks: [{ id: 0, offer: ['big.e', 'orbs', 'one'], box: [], fallback: 0, chosen: null }] });
  }`);
  await page.clock.runFor(200);
  await still(page);
  const places = (): Promise<string> => page.evaluate(`JSON.stringify([...document.querySelectorAll('.receipt, .value, .value .sym, .owned > *')].map((e) => { const { x, y, width, height } = e.getBoundingClientRect(); return [x, y, width, height]; }))`);
  const wrong = (): Promise<string[]> => page.evaluate(`(() => {
    const at = (e) => e.getBoundingClientRect(), [left, right] = [...document.querySelectorAll('.receipt')].map(at), own = at(document.querySelector('.owned')), bad = [];
    for (const e of document.querySelectorAll('.value > *')) if (at(e).right > at(e.closest('.receipt')).right) bad.push(e.parentElement.ariaLabel + ' leaves the paper');
    for (const e of document.querySelectorAll('.value :is(b, s, em), .receipt strong, .owned b')) if (parseFloat(getComputedStyle(e).fontSize) * ${1024 / 1536} < 13) bad.push(e.textContent + ' is too small');
    for (const e of document.querySelectorAll('#offer .ticket')) if (at(e).left < left.right || at(e).right > right.left || at(e).bottom > own.top) bad.push(e.ariaLabel + ' is covered');
    if (left.left <= 0 || right.right >= innerWidth || Math.max(left.bottom, right.bottom, own.bottom) > innerHeight) bad.push('off the screen');
    return bad;
  })()`);
  const before = await places(), changes = page.locator('.value:is(.up, .down)');
  expect(await wrong()).toEqual([]);
  await expect(changes).toHaveCount(0);
  for (const [i, point] of [() => page.mouse.move(300, 300), () => page.mouse.move(512, 300), () => page.mouse.move(800, 300), () => page.keyboard.press('Tab'), () => page.keyboard.press('Tab')].entries()) {
    await point();
    await expect(page.locator('#offer .ticket').nth(i % 3), 'the next card is open').toHaveClass(/ on/);
    expect(await changes.count()).toBeGreaterThan(0);
    expect(await places()).toBe(before);
    expect(await wrong()).toEqual([]);
  }
});

test('a receipt opens with words when somebody points at it, and never stands in the way of a ticket', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 640 });
  await openFrozen(page);
  await play(page);
  await page.evaluate(`game.match.load({ ...game.match.save(), phase: 'pick', phaseT: 0.5, picks: [{ id: 0, offer: ['big', 'spicy', 'snack'], box: [], fallback: 0, chosen: null }] })`);
  await page.clock.runFor(200);
  await still(page);
  const receipt = (i: number) => page.locator('.receipt').nth(i), ticket = page.locator('#offer .ticket'), words = page.locator('.value small:visible');
  const numbers = (): Promise<number[]> => page.evaluate(`[...document.querySelectorAll('.value .sym, .value b')].flatMap((e) => { const { x, y } = e.getBoundingClientRect(); return [x, y]; })`);
  // Every line has its words, in one line and on the paper.
  const wrong = (): Promise<string[]> => page.evaluate(`[...document.querySelectorAll('.open small')].filter((e) => { const a = e.getBoundingClientRect(), p = e.closest('.receipt').getBoundingClientRect(); return a.left < p.left || a.right > p.right || a.height > 30; }).map((e) => e.textContent)`);
  await page.mouse.move(512, 60);
  await expect(words).toHaveCount(0);
  const before = await numbers();
  for (const [i, lines] of [[0, 12], [1, 14]]) {
    await receipt(i).hover();
    await expect(words).toHaveCount(lines);
    expect(await wrong()).toEqual([]);
    // The browser rounds the wider paper a little differently, by 1/64 of a pixel.
    expect(Math.max(...(await numbers()).map((v, k) => Math.abs(v - before[k]))), 'the numbers stay in their places').toBeLessThan(0.5);
  }
  const at = (await ticket.last().boundingBox())!;
  await page.mouse.move(at.x + 30, at.y + 100);
  await expect(words).toHaveCount(0);
  await expect(ticket.last()).toHaveClass(/ on/);
  // The one that is already open too, by keyboard and by mouse.
  await page.keyboard.press('Shift+Tab');
  await expect(receipt(1)).toBeFocused();
  await expect(words).toHaveCount(14);
  await page.mouse.move(at.x + 32, at.y + 100);
  await expect(words).toHaveCount(0);
  await receipt(1).hover();
  await expect(words).toHaveCount(14);
  // Bug (2026-12-29): the words lie over most of the last ticket. They stayed open under a mouse on its way there, and the click was lost.
  const place = { x: (await receipt(1).boundingBox())!.x + 40, y: at.y + 100 };
  await page.mouse.move(place.x, place.y);
  await expect(words).toHaveCount(0);
  expect(await page.evaluate(`!!document.elementFromPoint(${place.x}, ${place.y}).closest('#offer .ticket')`), 'a click there reaches the ticket').toBe(true);
  await receipt(1).hover();
  await expect(words).toHaveCount(14);
  await page.keyboard.press('2');
  await expect(words).toHaveCount(0);
  expect(await page.evaluate('game.match.picks[0].chosen')).toBe(1);
});

/** Everybody has these cards to choose from. Whoever is in `open` still thinks, the others have taken the first one. */
const deal = (page: Page, offers: string[][], open: number[]): Promise<void> => page.evaluate(`{
  const m = game.match, open = ${JSON.stringify(open)};
  m.load({ ...m.save(), phase: 'pick', phaseT: 0.5, fight: m.fight + 1, bullets: [], picks: ${JSON.stringify(offers)}.map((offer, id) => ({ id, offer, box: ['mag', 'hang'], fallback: 0, chosen: open.includes(id) ? null : 0 })) });
}`);
const EIGHT = [['big', 'tank', 'one'], ...['box', 'orbs', 'one', 'cheque', 'change', 'mark', 'sniper'].map((id) => [id, 'big', 'boom'])];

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

// Bug (2026-12-29): in windows under 1000 pixels wide, the numbers and words of the card pick got as small as 10 pixels.
test('every text of the card pick can be read in a small window', async ({ page }) => {
  await openFrozen(page, '/?intro=0&teams=4');
  await play(page);
  await still(page);
  await page.evaluate(`game.match.step = () => {}; game.match.players[0].cards = ['mag', 'mag', 'hang']`);
  const look = async (where: string): Promise<void> => {
    const [seen, small] = await page.evaluate<[number, string[]]>(`(() => {
      const texts = [...document.querySelectorAll('#pick *')].filter((e) => !e.closest('.hush') && e.checkVisibility() && [...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
      const high = (e) => { let px = parseFloat(getComputedStyle(e).fontSize) * e.currentCSSZoom; for (; e; e = e.parentElement) px *= parseFloat(getComputedStyle(e).scale) || 1; return px; };
      return [texts.length, texts.filter((e) => high(e) < 12.95).map((e) => e.textContent + ': ' + high(e).toFixed(1))];
    })()`);
    expect(seen, `${where}: there are texts`).toBeGreaterThan(10);
    expect(small, where).toEqual([]);
  };
  for (const [width, height] of [[800, 600], [960, 540], [1024, 576]]) for (const n of [2, 4, 8]) {
    const at = `${n} people in ${width} x ${height}`;
    await page.setViewportSize({ width, height });
    await page.mouse.move(5, height - 5);
    // The tallest card with its words comes first.
    await deal(page, [['sore', 'orbs', 'one'], ...EIGHT.slice(1, n)], [0]);
    await page.clock.runFor(100);
    await look(`${at}, choosing`);
    for (const ticket of await page.locator('#offer .ticket').all()) {
      await ticket.hover();
      await expect(ticket).toHaveClass(/ on/);
      await look(`${at}, pointing at a card`);
      expect(await page.evaluate(`document.querySelector('.owned').getBoundingClientRect().top - document.querySelector('.ticket.on').getBoundingClientRect().bottom`), 'the own cards are not covered').toBeGreaterThan(0);
    }
    await page.locator('#pickOthers [tabindex]').first().hover();
    await expect(page.locator('#look .ticket')).toBeVisible();
    await look(`${at}, pointing at a head`);
    await page.mouse.move(5, height - 5);
    await deal(page, ['box', 'one', 'box', 'orbs', 'one', 'box', 'box', 'one'].slice(0, n).map((id) => [id, 'big', 'boom']), []);
    await page.clock.runFor(1500);
    await expect(page.locator('#board .ticket')).toHaveCount(n);
    await look(`${at}, the board`);
    if (n < 8) continue;
    await page.locator('#board .cell').last().hover();
    await expect(page.locator('#look .ticket')).toBeVisible();
    await look(`${at}, pointing at the board`);
  }
});

test('up to four cards on the board always have their words', async ({ page }) => {
  await openFrozen(page, '/?intro=0&teams=2');
  await play(page);
  await deal(page, EIGHT.slice(0, 4), []);
  await page.clock.runFor(1500);
  // The Mystery Box says what both of its cards do.
  for (const [id, words] of [[0, ['More damage', 'Bigger bullets', 'Slower reload']], [1, ['More bullets', 'Shooting in the air: fall slowly', 'Jump higher', 'More damage']]] as const) await expect(page.locator(`#board [data-id="${id}"] .rows em:visible`)).toHaveText([...words]);
  await expect(page.locator('#board .chips:visible')).toHaveCount(0);
  await page.keyboard.press('Tab');
  await expect(page.locator('#look')).toBeEmpty();
});

// Bug (2026-12-30): with three or more people the lower part of the mouth lay over the time that is left and over the count of the starting cards.
test('the time and the count of the card pick are readable with every number of people', async ({ page }) => {
  await openFrozen(page, '/?intro=0&teams=4');
  await play(page);
  await page.evaluate('game.match.step = () => {}; game.match.rules.pickTime = 20; game.match.rules.startCards = 3');
  // Bug (2026-12-30): in wide windows the count lay on the eyelid while choosing.
  for (const size of [{ width: 640, height: 360 }, { width: 1366, height: 650 }]) for (let n = 1; n <= 8; n++) for (const mine of ['open', 'taken']) {
    await page.setViewportSize(size);
    await deal(page, EIGHT.slice(0, n), mine === 'open' ? [0] : [n - 1]);
    await page.clock.runFor(800);
    expect(await page.locator('#pick').evaluate((e) => [e.classList.contains('done'), e.classList.contains('crowded')])).toEqual(n > 1 && mine === 'taken' ? [true, n > 2] : [false, false]);
    await expect(page.locator('#pickTime')).toHaveText('20');
    await expect(page.locator('#pickInfo b')).toHaveText('1 / 3');
    const hidden = await page.evaluate<string[]>(`['#pickTime', '#pickInfo b', '#pickInfo .sym'].filter((s) => {
      const { x, y, width, height } = document.querySelector(s).getBoundingClientRect();
      return [0.1, 0.3, 0.5, 0.7, 0.9].some((k) => !document.elementFromPoint(x + width / 2, y + height * k)?.closest('#pickTime, #pickInfo'));
    })`);
    expect(hidden, `${n} people, own card ${mine}, ${size.width} wide`).toEqual([]);
    const [info, eyes] = await page.evaluate<{ left: number; right: number }[]>(`['#pickInfo', '.snout'].map((s) => document.querySelector(s).getBoundingClientRect().toJSON())`);
    expect(info.left > eyes.right || info.right < eyes.left, `${n} people, own card ${mine}, ${size.width} wide: the count is beside the eyes`).toBe(true);
  }

  // Bug (2026-12-30): beside a long name, "better cards" was behind the eyes.
  await page.evaluate(`{
    const m = game.match;
    m.load({ ...m.save(), phase: 'pick', phaseT: 0.5, score: [3, 1], fight: m.fight + 1, picks: [{ id: 1, offer: ['pierce', 'last', 'moon'], box: [], fallback: 0, chosen: null }] });
  }`);
  await page.clock.runFor(100);
  await expect(page.locator('#pickInfo b')).toHaveText([/./, 'better cards']);
  const [name, eyes, eyesEnd, better, betterEnd, time] = await page.evaluate<number[]>(`{
    const rect = (e) => e.getBoundingClientRect(), [name, better] = document.querySelectorAll('#pickInfo b'), eyes = rect(document.querySelector('.snout'));
    name.textContent = 'M'.repeat(16);
    [rect(name).right, eyes.left, eyes.right, rect(better.parentElement).left, rect(better).right, rect(document.querySelector('#pickTime')).left];
  }`);
  expect(name).toBeLessThan(eyes);
  expect(better).toBeGreaterThan(eyesEnd);
  expect(betterEnd).toBeLessThan(time);
});

// Bugs (2026-12-30): in first person nobody nearer than 7 m had a name, because only the feet counted. And a doll did not hide the name of who was behind it.
test('the name of an opponent: there up close, but not behind a doll', async ({ page }) => {
  await openFrozen(page, '/?intro=0&teams=2');
  await page.click('#play');
  await page.evaluate(`game.lobby.setOptions({ arenas: ['Doll Shop'] })`);
  await page.click('#go');
  await until(page, 'game.match.phase === "fight"', 5);
  // Both on a line along z. high: which part of the body the crosshair is on.
  await page.evaluate(`{
    const { match: m, view } = game, put = (p, x, y, z) => Object.assign(p, { pos: { x, y, z }, prev: { x, y, z }, vel: { x: 0, y: 0, z: 0 } });
    view.lens.firstPerson = true;
    window.stand = (x, z, high) => {
      m.step = () => {
        m.players.forEach((p) => put(p, 0, 60 + 5 * p.id, 0));
        put(m.players[0], x, 0, 10.4);
        put(m.players[1], x, 0, z);
        const { position: c } = view.camera;
        view.lens.yaw = Math.atan2(c.x - x, c.z - z);
        view.lens.pitch = Math.atan2(high - c.y, Math.hypot(c.x - x, c.z - z));
      };
    };
  }`);
  const tag = page.locator('.tag:not(.mate)').first();
  for (const high of [0.75, 1.3]) {
    await page.evaluate(`stand(-3.6, 5.4, ${high})`);
    await page.clock.runFor(1000);
    await expect(tag, `5 m away, aimed at ${high} m`).toBeVisible();
  }
  await page.evaluate('stand(-7.4, 3, 0.3)');
  await page.clock.runFor(1000);
  await expect(tag, 'behind a doll').toBeHidden();
  await page.evaluate(`game.match.panes = game.match.arena.boxes.flatMap((b, i) => (b.skin === 'doll' ? [[i, 0]] : []))`);
  await page.clock.runFor(100);
  await expect(tag, 'the same place without dolls').toBeVisible();
});

// Bug (2026-12-30): both cards of a Mystery Box counted, so it said 4 / 3, or 3 / 3 at the second pick when everybody had taken one.
test('the count of the starting cards is the number of the pick, however many cards there are', async ({ page }) => {
  await openFrozen(page);
  await play(page);
  for (const [opened, mine, other] of [[0, [], []], [1, ['mag', 'hang'], ['big', 'mag']], [2, ['mag', 'hang', 'big', 'tank'], ['big', 'mag']], [2, ['mag', 'hang'], ['big', 'mag']]] as const) {
    await page.evaluate(`{
      const m = game.match, s = m.save();
      m.step = () => {};
      m.rules.startCards = 3;
      s.opened = ${opened};
      s.players[0].cards = ${JSON.stringify(mine)}; s.players[1].cards = ${JSON.stringify(other)};
      m.load(s);
    }`);
    await deal(page, EIGHT.slice(0, 2), [0, 1]);
    await page.clock.runFor(100);
    await expect(page.locator('#pickInfo b')).toHaveText(`${opened + 1} / 3`);
  }
});

// Bug (2026-12-30): tall cards on the board, for example an opened Mystery Box, reached the lower edge of the screen.
test('there is room below the cards on the board', async ({ page }) => {
  await openFrozen(page, '/?intro=0&teams=4');
  await play(page);
  await page.evaluate('game.match.step = () => {}');
  /** Free pixels below the lowest paper or shadow, as if the window was 864 high. */
  const below = (of: string): Promise<number> => page.evaluate<number>(`{
    for (const a of document.getAnimations()) if (a.effect.getComputedTiming().endTime < Infinity) a.finish();
    (innerHeight - Math.max(...[...document.querySelectorAll('${of} .back path')].map((e) => e.getBoundingClientRect().bottom))) / Number(document.body.style.getPropertyValue('--ui'));
  }`);
  for (const [width, height] of [[1280, 720], [1920, 1080], [1366, 650]]) {
    await page.setViewportSize({ width, height });
    for (const n of [2, 8]) {
      await page.mouse.move(5, 5);
      await deal(page, ['box', 'one', 'box', 'orbs', 'one', 'box', 'box', 'one'].slice(0, n).map((id) => [id, 'big', 'boom']), []);
      await page.clock.runFor(1500);
      await expect(page.locator('#board .ticket')).toHaveCount(n);
      expect(await page.evaluate<number>("Number(document.querySelector('#board').style.scale)"), 'the cards are too tall without getting smaller').toBeLessThan(1);
      expect(await below('#board'), `${n} cards in ${width} x ${height}`).toBeGreaterThan(30);
      if (n < 8) continue;
      await page.locator('#board .cell').last().hover();
      await expect(page.locator('#look .ticket')).toBeVisible();
      expect(await below('#look'), `the large card in ${width} x ${height}`).toBeGreaterThan(30);
    }
  }
});

// Bug (2026-12-30): whoever still clicked from the fight took a card without having seen it.
test('the mouse takes a card only after a second, the keys right away', async ({ page }) => {
  await openFrozen(page);
  await play(page);
  const chosen = (): Promise<unknown> => page.evaluate('[game.match.phaseT < 1, game.match.picks[0].chosen]'), first = page.locator('#offer .ticket').first();
  await deal(page, [['big', 'tank', 'one'], ['big', 'tank', 'one']], [0, 1]);
  await page.clock.runFor(100);
  await first.click();
  expect(await chosen()).toEqual([true, null]);
  await page.clock.runFor(600);
  await first.click();
  expect(await chosen()).toEqual([false, 0]);
  await deal(page, [['big', 'tank', 'one'], ['big', 'tank', 'one']], [0, 1]);
  await page.clock.runFor(100);
  await first.focus();
  await page.keyboard.press('Enter');
  expect(await chosen()).toEqual([true, 0]);
});

// Bug (2026-12-30): whoever still jumped after the last fight pressed AGAIN and never saw the end screen.
test('AGAIN sleeps for a second on the end screen', async ({ page }) => {
  await fight(page, '/?intro=0&rounds=1&fights=1');
  await page.evaluate('game.match.players[1].hp = 1; game.match.players[1].pos.y = -40');
  await until(page, 'game.mode === "end"', 10);
  const again = page.locator('#rematch');
  await page.keyboard.press('Space');
  expect(await page.evaluate('game.mode')).toBe('end');
  await expect(again).toBeDisabled();
  // Bug (2026-12-30): a key held since the fight pressed AGAIN as soon as it woke up.
  await page.keyboard.down('Space');
  await page.keyboard.down('Enter');
  await page.clock.runFor(1000);
  await expect(again).toBeFocused();
  for (const key of ['Space', 'Enter']) {
    await page.keyboard.down(key); // once more without letting go: a repeat
    await page.keyboard.up(key);
    expect(await page.evaluate('game.mode'), key).toBe('end');
  }
  await page.keyboard.press('Space');
  expect(await page.evaluate('game.mode')).toBe('play');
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
  await openFrozen(page, '/?intro=0&teams=4');
  await page.evaluate("document.getElementById('calm').click()");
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
  await expect(page.locator('.value.down')).toHaveAttribute('aria-label', /reload: 1.3 s, then 1.4 s, worse$/);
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

// Bug (2026-12-29): the card pick also promised better cards when the host allowed only simple ones.
test('"better cards" stands on the card pick two rounds behind, but not when there are only simple cards', async ({ page }) => {
  await openFrozen(page);
  await play(page);
  for (const [quality, first, signs] of [[2, 'big', 1], [0, 'tank', 0]] as const) {
    await page.evaluate(`{
      const m = game.match;
      m.rules.quality = ${quality};
      m.load({ ...m.save(), phase: 'pick', phaseT: 0, score: [0, 2], picks: [{ id: 0, offer: ['${first}', 'mag', 'reload'], box: [], fallback: 0, chosen: null }] });
    }`);
    await page.clock.runFor(500);
    await expect(page.locator('#offer .ticket strong').first()).toHaveText(first === 'big' ? 'Big Shot' : 'Big Boy');
    await expect(page.locator('#pickInfo', { hasText: 'better cards' })).toHaveCount(signs);
  }
});

test('sounds are made in the background, are never too many, and nothing plays while the sound is off', async ({ page }) => {
  const errors = watch(page);
  await openFrozen(page, '/?intro=0&auto&teams=4&fights=1');
  await expect.poll(() => page.evaluate('game.sound.shelf.size'), { timeout: 90_000 }).toBe(JOBS.length);
  await page.evaluate(`{
    const { mixer, music } = game.sound, play = mixer.play.bind(mixer), note = music.note.bind(music);
    window.heard = { sounds: 0, most: 0, notes: 0 };
    mixer.play = (...a) => { play(...a); heard.sounds++; heard.most = Math.max(heard.most, mixer.voices.length); };
    music.note = (...a) => { note(...a); heard.notes++; };
  }`);
  await play(page);
  await until(page, 'heard.sounds > 100', 60);
  const { most } = await page.evaluate<{ most: number }>('heard');
  expect(most).toBeGreaterThan(0);
  expect(most).toBeLessThanOrEqual(24);
  await expect.poll(() => page.evaluate('heard.notes'), { message: 'music' }).toBeGreaterThan(0);

  await page.keyboard.press('KeyM');
  await page.clock.runFor(200);
  await expect.poll(() => page.evaluate('game.sound.ctx.state')).toBe('suspended');
  const before = await page.evaluate('({ ...heard })');
  await page.clock.runFor(3000);
  expect(await page.evaluate('heard')).toEqual(before);

  // The last round has the most confetti, although each round starts a bit calmer.
  await page.evaluate('game.match.score = [3, 3]');
  await until(page, 'game.match.phase === "countdown" && Math.max(...game.match.score) === 4', 120);
  await page.clock.runFor(100);
  expect(await page.evaluate('game.hud.heat')).toBe(1);
  expect(errors).toEqual([]);
});

test('the camera is chosen in the settings or with V, and is remembered', async ({ page }) => {
  const chosen = page.locator('#cameras [aria-pressed=true]'), inside = (): Promise<unknown> => page.evaluate('game.view.lens.firstPerson');
  await openFrozen(page);
  await page.click('#menu [data-panel=settings]');
  await expect(chosen).toHaveText('TPS');
  await page.click('#cameras button:has-text("FPS")');
  await expect(chosen).toHaveText('FPS');
  await page.reload();
  expect(await inside()).toBe(true);
  await play(page);
  await until(page, 'game.match.phase === "fight"', 5);
  expect(await inside()).toBe(true);
  await page.keyboard.press('KeyV');
  expect(await inside()).toBe(false);
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.click('#pause [data-panel=settings]');
  await expect(chosen).toHaveText('TPS');
  await page.reload();
  expect(await inside()).toBe(false);
});

test('the longer the pause, the more is drawn on the sleeping face, until it is finished', async ({ page }) => {
  // How many of the seven lines are there, and where the pen is.
  const lines = (): Promise<number> => page.evaluate(`[...document.querySelectorAll('#doodles path')].reduce((sum, p) => sum + 1 - Number(p.style.strokeDashoffset), 0)`), pen = (): Promise<string> => page.evaluate(`document.querySelector('#pen').innerHTML`);
  const pause = (): Promise<unknown> => page.evaluate(`dispatchEvent(new Event('blur'))`);
  await fight(page);
  await pause();
  const seen: number[] = [];
  for (const s of [0.5, 5, 6, 6, 10]) { await page.clock.runFor(1000 * s); seen.push(await lines()); } // after 0.5, 5.5, 11.5, 17.5 and 27.5 seconds
  expect(seen).toEqual([0, 3, 4, 5, 7]);
  const done = await pen();
  await page.clock.runFor(10_000);
  expect([await lines(), await pen()]).toEqual([7, done]);
  // The next pause begins with a clean face.
  await page.click('#resume');
  await pause();
  await page.clock.runFor(100);
  expect(await lines()).toBe(0);
  // With calm effects nothing moves, so all of it is there at once.
  await page.click('#pause [data-panel=settings]');
  await page.click('#calm');
  await page.clock.runFor(100);
  expect([await lines(), await pen()]).toEqual([7, done]);
});

test('the pause has volume and mouse at once, and the button Settings has the rest', async ({ page }) => {
  await fight(page);
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.fill('#desk [data-of=volume]', '20');
  await page.click('#pause [data-panel=settings]');
  await expect(page.locator('#volume')).toHaveValue('20');
  await expect(page.locator('#desk [data-of=volume]')).toBeHidden(); // it would look out behind the panel
  await page.fill('#mouse', '150');
  await page.keyboard.press('Escape');
  await expect(page.locator('#settings')).toBeHidden();
  await expect(page.locator('#pause [data-panel=settings]')).toBeFocused();
  await expect(page.locator('#desk [data-of=mouse]')).toHaveValue('150');
  expect(await page.evaluate('game.mode')).toBe('paused');
  await page.keyboard.press('Escape');
  expect(await page.evaluate('game.mode')).toBe('play');
});

test('full screen ends with the Escape for a pause, and GO ON brings it back', async ({ page }) => {
  const full = (): Promise<unknown> => page.evaluate('!!document.fullscreenElement');
  await fight(page);
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.click('#pause [data-panel=settings]');
  await page.click('#full');
  await expect.poll(full).toBe(true);
  await page.click('#resume');
  await page.evaluate(`document.exitFullscreen().then(() => dispatchEvent(new Event('blur')))`);
  await expect(page.locator('#full')).toBeChecked(); // it only waits for GO ON
  await page.click('#resume');
  await expect.poll(full).toBe(true);
  // Bug (2026-12-31): the switch was off already, so nobody could say that it should stay off.
  await page.evaluate(`document.exitFullscreen().then(() => dispatchEvent(new Event('blur')))`);
  await expect.poll(full).toBe(false);
  await page.click('#pause [data-panel=settings]');
  await page.click('#full');
  await expect(page.locator('#full')).not.toBeChecked();
  await page.click('#resume');
  await page.waitForTimeout(500);
  expect(await full()).toBe(false);
  await page.evaluate('document.documentElement.requestFullscreen()');
  await expect.poll(full).toBe(true);
  // In the card pick Escape only ends full screen. There is no pause, so GO ON does not bring it back later.
  await page.evaluate('game.match.rules.fights = 1; for (const p of game.match.players) if (!p.team) game.match.hurt(p, 1e9, { x: 0, y: 1, z: 0 }, game.match.players[1])');
  await until(page, 'game.match.phase === "pick"', 8);
  await page.evaluate('document.exitFullscreen()');
  await expect(page.locator('#full')).not.toBeChecked();
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.click('#resume');
  await page.waitForTimeout(1500);
  expect(await full()).toBe(false);
  await page.evaluate('document.documentElement.requestFullscreen()');
  // Whoever switches it off means it.
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.clock.runFor(1000);
  await page.click('#pause [data-panel=settings]');
  await page.click('#full');
  await expect.poll(full).toBe(false);
  await page.click('#resume');
  await page.clock.runFor(100);
  expect(await full()).toBe(false);
});

test('options, teams and personal settings take effect and are remembered', async ({ page }) => {
  const errors = watch(page), choose = (key: string, i: number): Promise<void> => page.click(`label:has(#opt-${key}-${i})`), more = (key: string): Promise<void> => page.click(`#set-${key} [aria-label="More"]`);
  await openFrozen(page);
  await page.fill('#name', '<b>Kim\u202e</b>');
  await page.click('[data-panel=settings]');
  await page.click('#calm');
  await page.fill('#music', '40');
  // The crosshair beside the slider is as large as the one in the fight.
  const arm = (where: string): Promise<number> => page.evaluate(`document.querySelector('${where} i').getBoundingClientRect().height`), normal = await arm('.setting .cross');
  await page.fill('#crosshair', '150');
  const big = await arm('.setting .cross');
  expect(big / normal).toBeCloseTo(1.5, 1);
  await page.click('#play');
  await expect(page.locator('#team0 li').first()).toHaveAttribute('title', '<b>Kim</b>');
  await page.click('#fill-2');
  await page.click('button:has-text("Sniper")');
  await page.click('#openOptions');
  await page.dblclick('#set-rounds [aria-label="Fewer"]'); // fast clicks on the same button all count
  await more('rounds');
  await more('fights');
  await choose('fun', 1);
  await choose('arenas', 1);
  const calm = await page.evaluate<string[]>('game.lobby.options.arenas'), note = (size: number): string => `${arenasFor(size, calm).length} of ${calm.length} fit ${size}v${size}. The rest is left out.`;
  for (const where of ['.shelf', '.wall']) await expect(page.locator(`#options ${where} .note`)).toHaveText(note(2));
  // What lies behind the options cannot be reached with the keyboard.
  await page.focus('#go');
  await expect(page.locator('#go')).not.toBeFocused();
  // Escape closes the wall of photos first, then the page.
  await page.click('#pickArenas');
  await page.keyboard.press('Escape');
  await expect(page.locator('#options')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.click('#fill-1');
  await expect(page.locator('#options .wall .note')).toHaveText(note(1));
  await page.click('#fill-2');
  await page.click('#openOptions');
  await choose('arenas', 0);
  await page.click('#pickArenas');
  const castles = `label:has(#arena-${ARENAS.findIndex((a) => a.name === 'Two Castles')})`;
  await page.click(castles);
  await expect(page.locator('#options .wall .note')).toHaveText('Not made for 2v2, but you can play there.');
  await page.click('label:has(#arena-1)');
  await page.click(castles);
  await page.click('.wall > .mouth');
  await choose('quality', 1);
  await more('startCards');
  await page.click('.handle');
  await choose('friendlyFire', 1);
  await page.focus('#opt-gravity');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  const changed = await page.locator('.option.new').evaluateAll((tiles) => tiles.map((t) => t.getAttribute('aria-label')));
  expect(changed).toEqual(['rounds to win: 4', 'fights a round: 3', 'fun: Moon', 'cards: No yellow', 'starting cards: 1', 'arenas: Ring', 'bullet speed: 200%', 'gravity: 90%', 'falling costs: 15', 'friendly fire: On', 'help small team: Off'].map((t) => `${t}, changed`));
  // Bug (2026-12-30): the second click of a double click hit what had just appeared there: once it was GO, now it is a mode that throws the options away.
  const before = await page.evaluate('game.lobby.options');
  await page.dblclick('.stage > .mouth');
  await expect(page.locator('#options')).toBeHidden();
  expect(await page.evaluate('[game.mode, game.lobby.options]')).toEqual(['lobby', before]);
  // Whoever simply goes on clicking gets through: the browser counts on, but it is no double click any more.
  await page.clock.runFor(600);
  await page.hover('#go');
  await page.mouse.down({ clickCount: 3 });
  await page.mouse.up({ clickCount: 3 });
  expect(await page.evaluate('game.mode')).toBe('play');
  await page.clock.runFor(500);
  await expect(page.locator('#pickInfo')).toContainText('1 / 1');
  // The words of a card come when somebody points at it, also with the keyboard.
  await expect(page.locator('.ticket em:visible')).toHaveCount(0);
  await page.focus('.ticket:nth-child(2)');
  expect(await page.locator('.ticket:nth-child(2) em:visible').count()).toBeGreaterThan(0);
  await page.clock.runFor(500);
  await page.keyboard.press('Enter');
  await until(page, 'game.match.phase === "fight"', 15);
  const [rules, gravity, arena, damage, cards] = await page.evaluate<[object, number, string, number, number[]]>('[game.match.rules, game.match.gravity, game.match.arena.name, game.match.bullets.length, game.match.players.map((p) => p.cards.length)]');
  expect(rules).toMatchObject({ rounds: 4, fights: 3, teams: [0, 1, 0, 1], friendlyFire: true, quality: 1, bulletSpeed: 200, gravity: 90, fallDamage: 15, pickTime: 0 });
  expect([gravity, arena, damage, cards]).toEqual([0.4, 'Ring', 0, [1, 1, 1, 1]]);
  expect(await arm('#cross')).toBeCloseTo(big, 1);
  expect(await page.evaluate("document.getElementById('ammo').getBoundingClientRect().width / 220 / innerWidth * 1536")).toBeCloseTo(1.5, 1);
  expect(await page.evaluate('[game.view.fx.shake(1), game.view.fx.trauma, document.body.className]')).toEqual([undefined, 0, 'calm']);

  await page.reload();
  await expect(page.locator('#name')).toHaveValue('<b>Kim</b>');
  await expect(page.locator('#calm')).toBeChecked();
  expect(await page.evaluate("['volume', 'effects', 'music', 'crosshair'].map((id) => document.getElementById(id).value)")).toEqual(['50', '100', '40', '150']);
  await page.click('#play');
  await expect(page.locator('.jaw li:not(.free)')).toHaveCount(4);
  await expect(page.locator('#opt-rounds')).toHaveValue('4');
  expect(errors).toEqual([]);
});

test('a host and two guests: join by link and by code, play with a bot to the end, meet again, leave', async ({ browser }) => {
  const [host, mia, tom] = await Promise.all([0, 1, 2].map(async () => (await browser.newContext()).newPage()));
  const errors = watch(host, mia, tom), mode = (page: Page, m: string): Promise<unknown> => page.waitForFunction(`game.mode === "${m}"`);
  await open(host, '/?intro=0&auto&peer=9199&rounds=1&fights=2', 600);
  await host.click('#play');
  await host.click('#invite');
  await expect(host.locator('#link')).toHaveValue(/#join=/);
  await host.click('button:has-text("Sniper")'); // short fights
  await host.click('#openOptions');
  await host.fill('#opt-rounds', '1');
  await host.press('#opt-rounds', 'Tab');
  await host.click('.stage > .mouth');
  await open(mia, '/?intro=0&auto&peer=9199' + new URL(await host.inputValue('#link')).hash, 600);
  // A link only fills in the code. Nobody connects before the note about the internet address was on screen.
  await expect(mia.locator('.address')).toContainText('internet address');
  await expect(mia.locator('#letters')).toHaveText((await host.locator('#roomCode').textContent())!.replace(' ', ''));
  expect(await host.locator('.jaw li.guest').count()).toBe(0);
  await mia.click('#joinGo');
  await expect(mia.locator('#ready')).toBeVisible();
  await open(tom, '/?intro=0&auto&peer=9199', 600);
  await tom.fill('#name', 'Tom');
  await tom.click('#toJoin');
  await tom.fill('#code', (await host.locator('#roomCode').textContent())!.toLowerCase());
  await tom.press('#code', 'Enter');
  await expect(tom.locator('#ready')).toBeVisible();
  for (const page of [host, mia, tom]) await expect(page.locator('.jaw li:not(.free)')).toHaveCount(4);
  await expect(tom.locator('#changed')).toContainText('200%bullet speed');
  await expect(tom.locator('#opt-rounds')).toBeDisabled();
  // A guest can read about the arenas, also with the keyboard, but changes nothing.
  await tom.click('#openOptions');
  await tom.click('#pickArenas');
  const words: (string | null)[] = [];
  await tom.focus('.photos input');
  for (const key of ['Home', 'ArrowRight', 'ArrowDown', 'ArrowUp']) { await tom.keyboard.press(key); words.push(await tom.locator('.wall .words').textContent()); }
  expect([new Set(words).size, words[3]]).toEqual([3, words[1]]);
  await tom.keyboard.press('Space');
  await expect(tom.locator('.photos :checked')).toHaveCount(0);
  await tom.keyboard.press('Escape');
  await tom.keyboard.press('Escape');
  await expect(tom.locator('#options')).toBeHidden();

  await tom.click('#team0 .me button');
  await expect(host.locator('#team0')).toContainText('Tom');
  for (const page of [mia, tom]) await page.click('#ready');
  await expect(host.locator('#lobbyText')).toHaveText('Everybody is ready');
  await host.click('#go');
  for (const page of [host, mia, tom]) await mode(page, 'end');
  const score = await host.evaluate<number[]>('game.match.score'), cells = (page: Page): Promise<string[]> => page.locator('#table tr:has(td)').evaluateAll((lines) => lines.map((tr) => [...tr.children].slice(1, 4).map((td) => td.textContent).join(' ')));
  expect(score[0] + score[1]).toBe(1);
  await expect(tom.locator('#endScore')).toHaveText(`Final score ${score[0]} : ${score[1]}`);
  await expect(mia.locator('#endScore')).toHaveText(`Final score ${score[1]} : ${score[0]}`);
  const rows = await host.evaluate<Row[]>('game.lobby.play.tally.rows');
  expect((await cells(host)).sort()).toEqual(rows.map((r) => `${r.outs} ${Math.round(r.damage)} ${Math.round(hitRate(r) * 100)}%`).sort());
  await expect.poll(() => cells(mia)).toEqual(await cells(host));

  for (const page of [host, mia, tom]) await page.click('#rematch');
  await expect(host.locator('#lobbyText')).toHaveText('Everybody is ready');
  await host.click('#go');
  await tom.waitForFunction('game.match.phase === "fight"');
  await host.evaluate('for (const p of game.match.players) p.hp = 1e6'); // so that the match is not over before Tom is gone
  await tom.close();
  await expect.poll(() => host.evaluate('game.lobby.names')).toContain('Bot (Tom)');
  await expect.poll(() => mia.evaluate('game.lobby.names')).toContain('Bot (Tom)');
  const step = await host.evaluate<number>('game.match.fight * 1e6 + game.match.clock');
  await host.waitForFunction(`game.mode === "end" || game.match.fight * 1e6 + game.match.clock > ${step}`);
  // Mia is still there, so it asks. Both at once, because the pop-up closes when the match ends.
  await host.evaluate('document.getElementById("quit").click(), document.getElementById("sureYes").click()');
  await expect(mia.locator('#messageText')).toHaveText('The host has left the game.');
  expect(errors).toEqual([]);
});

test('health is a row of teeth: two rows above 100, and lost teeth fall out', async ({ page }) => {
  await openFrozen(page, '/?intro=0&auto');
  await play(page);
  await until(page, 'game.match.phase === "countdown"', 5);
  /** Shows this health and counts the teeth by colour. */
  const teeth = (hp: number, most: number): Promise<Record<string, number>> => page.evaluate(`{
    const p = game.match.players[0];
    p.stats.maxHp = ${most};
    p.hp = ${hp};
    new Promise((ok) => { setTimeout(() => { const n = {}; for (const t of document.querySelectorAll('#toothRow path')) n[t.getAttribute('fill')] = (n[t.getAttribute('fill')] ?? 0) + 1; ok(n); }, 50); });
  }`);
  const show = async (hp: number, most: number): Promise<Record<string, number>> => { const result = teeth(hp, most); await page.clock.runFor(100); return result; };
  expect(await show(100, 100)).toEqual({ '#fff': 10 });
  expect(await show(62, 100)).toEqual({ '#fff': 7 });
  expect(await page.locator('#lostTeeth path').count()).toBe(3);
  await expect(page.locator('#vitals')).not.toHaveClass('low');
  await show(18, 100);
  await expect(page.locator('#vitals')).toHaveClass('low');
  expect(await show(160, 160)).toEqual({ '#fff': 10, '#ffdd1f': 6 });
  expect(await show(250, 400)).toEqual({ '#fff': 10, '#ffdd1f': 5, '#8fd3ff': 5 });
});

test('a mouse stands on the shield until this person has blocked once, in every match and in Anger Management', async ({ page }) => {
  const hint = page.locator('#shield .hint'), shield = page.locator('#shield'), seen = (): Promise<unknown> => page.evaluate('JSON.parse(localStorage["sore-loser"]).hasBlocked');
  await openFrozen(page, '/');
  await play(page);
  await until(page, 'game.match.phase === "intro" && game.match.phaseT > 1', 5);
  await expect(shield, 'not together with the introduction').toBeHidden();
  await until(page, 'game.match.phase === "countdown" && game.match.phaseT > 0.5', 10);
  await expect(hint).toBeVisible();
  await expect(shield).toHaveAccessibleName('Right mouse, E: Block bullets and falls');
  // No shield comes up before the fight, so this key has shown nobody anything.
  await page.keyboard.press('KeyE');
  await page.clock.runFor(100);
  await expect(hint).toBeVisible();
  await until(page, 'game.match.phase === "fight"', 5);
  await page.clock.runFor(100);
  // It lies over nothing: neither the teeth nor what the shield shows.
  const [mouse, form, teeth] = await page.evaluate<{ left: number; right: number; top: number; bottom: number }[]>(`['#shield .hint', '#shield > path', '#teeth'].map((x) => { const { left, right, top, bottom } = document.querySelector(x).getBoundingClientRect(); return { left, right, top, bottom }; })`);
  expect(mouse.left).toBeGreaterThan(teeth.right);
  expect(mouse.bottom - form.top, 'only the rim').toBeLessThan((form.bottom - form.top) * 0.1);

  // The shooting range is another match.
  await page.evaluate('dispatchEvent(new Event("blur"))');
  await page.click('#quit');
  await page.click('#toRange');
  await page.clock.runFor(200);
  await expect(hint).toBeVisible();
  expect(await seen()).toBe(false);
  await page.mouse.move(320, 180);
  await page.mouse.click(320, 180, { button: 'right' });
  await page.clock.runFor(100);
  expect(await page.evaluate<number>('game.match.players[0].blockT')).toBeGreaterThan(0);
  await expect(hint).toHaveCount(0);
  await until(page, 'document.querySelector("#shield").classList.contains("ready")', 10);
  await expect(hint).toHaveCount(0);
  expect(await seen()).toBe(true);
  // For good, also the next day.
  await page.reload();
  await play(page);
  await until(page, 'game.match.phase === "countdown" && game.match.phaseT > 0.5', 20);
  await expect(shield).toBeVisible();
  await expect(hint).toHaveCount(0);
});

test('the mouse on the shield stays when a bot blocks, and calm effects do not move it', async ({ page }) => {
  await fight(page, '/?intro=0&auto');
  const hint = page.locator('#shield .hint'), moves = (calm: boolean): Promise<number> => page.evaluate(`game.hud.calm = ${calm}, game.hud.hurt(10), document.querySelector('#shield .hint').getAnimations().length`);
  await expect(hint).toBeVisible();
  expect([await moves(true), await moves(false)]).toEqual([0, 1]);
  await page.evaluate('{ const m = game.match, step = m.step.bind(m); m.step = (cmds) => { cmds[0].block = !window.blocked; step(cmds); window.blocked ||= m.players[0].blockT > 0; }; }');
  await until(page, '!!window.blocked && document.querySelector("#shield").classList.contains("ready")', 10);
  await expect(hint).toBeVisible();
  expect(await page.evaluate('JSON.parse(localStorage["sore-loser"]).hasBlocked')).toBe(false);
});

// A letter that a font does not have comes from the next font in the list, and then its width changes with that one.
test('both fonts have all letters of Turkish', async ({ page }) => {
  await page.goto('/');
  for (const font of ['Bagel Fat One', 'Sore Loser Small']) {
    expect(await page.evaluate(`document.fonts.load('100px "${font}"').then(() => {
      const pen = document.createElement('canvas').getContext('2d'), width = (letter, next) => { pen.font = '100px "${font}", ' + next; return pen.measureText(letter).width; };
      return [...'abc\u00e7defg\u011fh\u0131ijklmno\u00f6prs\u015ftu\u00fcvyz\u00e2\u00ee\u00fbABC\u00c7DEFG\u011eHI\u0130JKLMNO\u00d6PRS\u015eTU\u00dcVYZ\u00c2\u00ce\u00db'].filter((x) => width(x, 'monospace') !== width(x, 'serif'));
    })`), font).toEqual([]);
  }
});

test('the published version starts a match', async ({ page, request }) => {
  const errors = watch(page), address = 'http://127.0.0.1:5198/';
  await Promise.all([page.waitForEvent('worker'), page.goto(address)]); // the worker makes the sounds
  await expect(page.locator('#version')).toHaveText(VERSION);
  await page.click('#play');
  await page.click('#openOptions');
  await expect.poll(() => page.evaluate(`[...document.querySelectorAll('.shelf img')].filter((i) => i.naturalWidth > 0).length`)).toBe(3);
  await page.click('.stage > .mouth');
  await page.click('#go');
  await page.waitForFunction('document.getElementById("banner").textContent.includes("FIGHT")');
  await expect(page.locator('#healthText')).toHaveText(/^\d+$/);
  expect(await page.evaluate('typeof window.game')).toBe('undefined');
  expect(await page.evaluate(`['Bagel Fat One', 'Sore Loser Small'].map((f) => [...document.fonts].some((x) => x.family.includes(f) && x.status !== 'error'))`)).toEqual([true, true]);
  const script = await page.locator('script[type=module]').getAttribute('src');
  const code = await (await request.get(address + script)).text();
  expect(/get\(.peer.\)/.test(code), 'the "?peer" option is in the build').toBe(false);
  const licenses = await (await request.get(address + 'licenses.md')).text();
  for (const name of ['three', 'peerjs', 'eventemitter3', 'Bagel Fat One', 'Sore Loser Small']) expect(licenses).toContain(`## ${name} `);
  expect(errors).toEqual([]);
});
