import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import { guest, host, open, openFrozen, play, until, watch } from './page.ts';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

/**
 * Puts brackets around everything in the table of Turkish words and turns the language to it. `forgotten` then finds every word on the page that is not in brackets.
 * Everything on the page counts, also what is hidden.
 */
async function mark(page: Page): Promise<void> {
  await page.evaluate(`{
    const { texts, cards, arenas } = game.TURKISH, sign = (s) => '[' + s + ']';
    for (const k in texts) texts[k] = sign(texts[k]);
    for (const all of [cards, arenas]) for (const k in all) all[k] = all[k].map(sign);
    window.missing = new Set();
    // The same in both languages: names, keys, codes, and units. And bin, the Turkish thousand, that the browser writes behind a large number.
    const same = /SORE LOSER|^Player \\d+$|English|T.rk.e|^[FT]PS$|W A S D|1 2 3|TAB|F8|^[RVMFTx]$|^zz$|\\bping \\d+ ms|\\d+v\\d+|\\d\\sbin\\b|^[\\d\\s.:/+x?-]*( ms)?$/g;
    const names = ['Mortimer', 'Ayla', 'Rusty', 'Bolt', 'Pixel', 'Noodle', 'Turnip', 'Biscuit', 'Gizmo', 'Waffle'];
    window.look = (where, root = document.body) => {
      const found = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
      while (walk.nextNode()) {
        const n = walk.currentNode;
        if (n.nodeType === 3) { if (!n.parentElement.closest('script, style, #version, #roomCode, #letters, #stub')) found.push(n.data); }
        else for (const a of ['aria-label', 'title']) found.push(n.getAttribute(a) ?? '');
      }
      for (let s of found) {
        const whole = s.trim();
        for (const name of names) s = s.replaceAll(name, '');
        for (let was = ''; was !== s;) { was = s; s = s.replace(/\\[[^\\[\\]]*\\]/g, ''); }
        if (/\\{\\w+\\}/.test(whole) || /\\p{L}/u.test(s.trim().replace(same, ''))) missing.add(where + ': ' + whole);
      }
    };
  }`);
  await page.click('.screen:not([hidden]) [data-panel=settings]');
  await page.click('#languages [lang=tr]');
  await page.keyboard.press('Escape');
}
const missing = (page: Page): Promise<string[]> => page.evaluate('[...missing]');
const ME = { name: 'Mortimer', language: 'en' };
const start = (page: Page): Promise<unknown> => page.addInitScript((s) => { if (!localStorage.getItem('sore-loser')) localStorage.setItem('sore-loser', JSON.stringify(s)); }, ME);

test('no English word is left on the screens, in the options, on the cards and in the arenas', async ({ page }) => {
  const errors = watch(page);
  await start(page);
  await openFrozen(page, '/');
  await mark(page);
  await page.evaluate(`look('start')`);
  await page.click('#toJoin');
  await page.evaluate(`look('join')`);
  await page.fill('#code', 'no code');
  await page.click('#joinGo');
  await page.evaluate(`look('not a code')`);
  await page.click('#joinBack');
  await page.click('#play');
  await page.click('#openOptions');
  // Every choice of every option is on the page, also while the drawer and the wall are closed. The words for whoever points at something need more.
  await page.evaluate(`{
    look('options');
    for (const e of document.querySelectorAll('.photos label')) { e.dispatchEvent(new MouseEvent('mouseenter')); look('options', document.querySelector('.wall .words')); }
    let hints = 0;
    for (const e of document.querySelectorAll('.option, #options [data-hint]')) { e.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })); for (const w of document.querySelectorAll('.optionHint, .wall .words')) { hints += w.textContent !== ''; look('hint', w); } }
    if (hints < 20) missing.add('the words of the choices were not found');
    for (const e of document.querySelectorAll('#presets button')) { e.click(); look('mode'); }
    for (const o of [{ arenas: ['Ring'] }, { arenas: ['Ring', 'Cheese'], fun: ['moon', 'ice'], timeLimit: 45, health: 60 }, { arenas: ['Slap Shot'] }]) { game.lobby.setOptions(o); look('own options'); }
    game.lobby.setOptions({});
  }`);
  await page.click('.stage > .mouth');
  for (const { name, large, fits: [least, most] } of ARENAS) for (const size of large ? [least, most] : [least]) {
    await page.evaluate(`game.lobby.fill(${size}); game.lobby.setOptions({ arenas: [${JSON.stringify(name)}], fun: ['glass'] }); game.lobby.start()`);
    await page.clock.runFor(100);
    expect(await page.evaluate(`look(game.match.arena.name); game.match.arena.name + document.querySelector('#intro').hidden`)).toBe(`${name}false`);
    await page.evaluate('game.lobby.stop()');
  }
  await page.click('#leave');
  // All cards, with the receipts beside them.
  await page.click('#toRange');
  await page.evaluate(`look('newcomer')`);
  await page.click('#sureYes');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(`{
    const all = [...document.querySelectorAll('#shelf [data-card]')];
    for (const b of all) { b.focus(); look(b.dataset.card); b.click(); }
    look('own cards');
    all.length;
  }`)).toBeGreaterThan(70);
  expect(await missing(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('no English word is left in a match, from the introduction to the numbers at the end', async ({ page }) => {
  const errors = watch(page);
  await start(page);
  await openFrozen(page, '/?auto&rounds=2&fights=1&teams=2');
  await mark(page);
  await play(page);
  // Looks at everything after each tenth of a second, until the match is over.
  for (let t = 0; t < 400 && !(await page.evaluate(`game.mode === 'end'`)); t += 0.2) {
    await page.clock.runFor(200);
    await page.evaluate(`look(game.match.phase)`);
  }
  await page.click('#numbers');
  await page.evaluate(`look('end')`);
  expect(await page.evaluate(`document.querySelectorAll('#awards .award').length`)).toBeGreaterThan(1);
  expect(await missing(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('no English word is left between friends, and each has their own language', async ({ page, browser }) => {
  const errors = watch(page);
  await start(page);
  await host(page);
  await mark(page);
  const ayla = await guest(browser, page);
  await page.evaluate(`look('invited')`);
  await ayla.click('#joinGo');
  await expect(ayla.locator('#lobby')).toBeVisible();
  await page.evaluate(`look('a friend')`);
  await page.click('#openOptions');
  await page.evaluate(`game.lobby.setOptions({ arenas: ['Ring'], quality: 4 })`);
  await expect(ayla.locator('#changed')).toContainText('Ring');
  await expect(ayla.locator('#toast')).toContainText('The host changed: arenas, cards');
  await page.click('.stage > .mouth');
  await ayla.click('#lobby [data-panel=settings]');
  await ayla.click('#languages [lang=tr]');
  await expect(ayla.locator('#changed b').first()).not.toHaveText('Own rules');
  await ayla.click('#languages [lang=en]');
  await expect(ayla.locator('#changed')).toContainText('The best');
  await page.click('#go');
  await expect.poll(() => ayla.evaluate('game.match.phase'), { timeout: 60_000 }).toBe('fight');
  await expect.poll(() => page.evaluate(`look(game.match.phase); game.match.phase`), { timeout: 60_000 }).toBe('fight');
  if (!await page.evaluate('!!document.pointerLockElement && (document.exitPointerLock(), true)')) await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  await page.evaluate(`look('pause')`);
  await page.click('#quit');
  await page.evaluate(`look('sure')`);
  await page.click('#sureNo');
  await ayla.close();
  await expect(page.locator('#toast')).toContainText('[');
  await page.evaluate(`look('left')`);
  expect(await missing(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test('the first visit is in the language of the browser, and the other one stays once it is chosen', async ({ browser }) => {
  for (const [locale, first] of [['tr-TR', 'tr'], ['de-DE', 'en'], ['en-US', 'en']]) {
    const page = await (await browser.newContext({ locale })).newPage(), lang = page.locator('html');
    await open(page, '/');
    await expect(lang).toHaveAttribute('lang', first);
    expect((await page.locator('#play').textContent())!.trim() === 'PLAY').toBe(first === 'en');
    await page.click('#menu [data-panel=settings]');
    await expect(page.locator('#languages button')).toHaveText(['English', 'Türkçe']);
    const other = first === 'en' ? 'tr' : 'en';
    await page.click(`#languages [lang=${other}]`);
    await expect(lang).toHaveAttribute('lang', other);
    await page.reload();
    await expect(lang).toHaveAttribute('lang', other);
  }
});

test('Turkish players see no English words while the game still loads', async ({ browser }) => {
  for (const locale of ['tr-TR', 'en-US']) {
    const page = await (await browser.newContext({ locale })).newPage();
    let load = (): void => {};
    const waits = new Promise<void>((done) => { load = done; });
    await page.route(/\.js$/, async (route) => { await waits; await route.continue(); });
    await page.goto('/', { waitUntil: 'commit' });
    const word = page.locator('#play span');
    await expect(page.locator('#play')).toBeVisible();
    if (locale === 'tr-TR') await expect(word).toBeHidden(); else await expect(word).toBeVisible();
    await expect(word).toHaveText('PLAY');
    load();
    await expect(word).toHaveText(locale === 'tr-TR' ? 'OYNA' : 'PLAY');
    await expect(word).toBeVisible();
  }
});

// Bug (2027-01-01): the start screen came, no button did anything, and nothing said why.
test('a browser without WebGL2 says so and what helps, in both languages', async ({ browser }) => {
  for (const [locale, title, help] of [['en-US', 'No picture', 'hardware acceleration'], ['tr-TR', 'Görüntü yok', 'donanım hızlandırmayı']]) {
    const page = await (await browser.newContext({ locale })).newPage();
    await page.addInitScript(`{ const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, ...a) { return kind.startsWith('webgl') ? null : get.call(this, kind, ...a); }; }`);
    await page.goto('/');
    await expect(page.locator('#messageTitle')).toHaveText(title);
    await expect(page.locator('#messageText')).toContainText(help);
    await expect(page.locator('#messageText')).toBeInViewport({ ratio: 1 });
    await expect(page.locator('button:visible')).toHaveCount(0); // none that does nothing
  }
});

test('changing the language in a match loses nothing', async ({ page }) => {
  const errors = watch(page);
  await start(page);
  await openFrozen(page, '/?intro=0&fights=1');
  await play(page);
  const other = async (where: string): Promise<void> => {
    await page.evaluate(`game.mode === 'paused' || dispatchEvent(new Event('blur'))`);
    await expect(page.locator('#pause')).toBeVisible();
    const state = (): Promise<unknown> => page.evaluate(`JSON.stringify([game.match.save(), game.match.fight, [...document.querySelectorAll('.ticket')].length, document.querySelector('#pick').hidden])`);
    const before = await state(), words = await page.locator(where).first().textContent();
    await page.click('#pause [data-panel=settings]');
    await page.click('#languages [aria-pressed=false]');
    expect(await page.locator(where).first().textContent(), where).not.toBe(words);
    expect(await state()).toEqual(before);
    await expect(page.locator('#pause')).toBeVisible();
    await page.click('#languages [aria-pressed=false]');
    expect(await page.locator(where).first().textContent()).toBe(words);
    await page.click('#resume');
  };
  await until(page, 'game.match.phase === "countdown" && !!document.querySelector("#banner p")', 5);
  await other('#banner p');
  await until(page, 'game.match.phase === "fight"', 5);
  await page.evaluate('game.match.players[0].pos.y = -100; game.match.players[0].hp = 1');
  await until(page, 'game.match.phase === "fightOver" && !!document.querySelector("#banner .shout")', 10);
  await other('#banner .shout');
  await until(page, 'game.match.phase === "pick" && !document.querySelector("#pick").hidden', 10);
  await other('#offer .ticket');
  await page.clock.runFor(1500);
  await page.click('#offer .ticket >> nth=1');
  await until(page, 'game.match.phase === "countdown"', 10);
  expect(await page.evaluate('game.match.players[0].cards.length')).toBe(1);
  expect(errors).toEqual([]);
});
