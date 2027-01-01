// The card pick: everything can be read, counts right, and takes a card only when somebody means it.
import { expect, test } from '@playwright/test';
import { deal, EIGHT, fight, openFrozen, play, still, until } from '../page.ts';

// A window that a test opens itself stays open until the last test, and its game goes on and slows down all the others.
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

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

// Bug (2026-12-31): an explosion that grows to 32.4 m ran over the edge of the paper, and so did bullets of 7,400 times the size.
for (const language of ['en', 'tr']) test(`extreme values stay on the paper (${language})`, async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 1080 }); // here the letters are a little wider than in small windows
  await page.addInitScript((l) => localStorage.setItem('sore-loser', JSON.stringify({ language: l })), language);
  await openFrozen(page);
  await play(page);
  for (const [card, n, value] of [['boom.e', 8, /32/], ['boom.e', 12, /47/], ['big.e', 12, /K|bin/], ['buck.e', 12, /\d m/], ['tank.e', 8, /3.?844/]] as const) {
    await page.evaluate(`{
      const m = game.match, s = m.save();
      s.players[0].cards = Array(${n}).fill('${card}');
      m.load({ ...s, phase: 'pick', phaseT: 0, fight: m.fight + 1, picks: [{ id: 0, offer: ['${card}', 'orbs', 'mag'], box: [], fallback: 0, chosen: null }] });
    }`);
    await page.clock.runFor(200);
    await still(page);
    await page.locator('#offer .ticket').first().focus();
    await expect(page.locator('.value:is(.good, .bad) b', { hasText: value }).first()).toBeVisible();
    expect(await page.evaluate(`[...document.querySelectorAll('.value > :not(small)')].filter((e) => e.getBoundingClientRect().right > e.closest('.receipt').getBoundingClientRect().right - 2).map((e) => e.parentElement.ariaLabel)`), `${n} times ${card}`).toEqual([]);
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
test('the mouse takes a card only after a second, the keys right away', { tag: '@others' }, async ({ page }) => {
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
