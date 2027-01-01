// The lobby: names, teams, codes, the words above GO, keys, and calm effects.
import { expect, test } from '@playwright/test';
import { guest, host, nextList, open, openFrozen, until } from '../page.ts';

// A window that a test opens itself stays open until the last test, and its game goes on and slows down all the others.
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('a lobby is only on this PC until somebody is invited, and stays when that does not work', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => { if (new URL(r.url()).port !== '5199') asked.push(r.url()); });
  await page.routeWebSocket(/./, (socket) => { asked.push(socket.url()); void socket.close(); }); // so that inviting fails at once
  await open(page, '/?peer=9');
  await page.click('#play');
  await page.click('#fill-3');
  // Bug (2026-12-30): a double click also removed the next bot, who moves to the place of the first.
  await page.dblclick('#team0 [aria-label^="Remove"]');
  await expect(page.locator('.jaw li:not(.free)')).toHaveCount(5);
  await page.click('#fill-3');
  await page.click('button:has-text("Sniper")');
  await expect(page.locator('#codeBox')).toBeHidden();
  expect(asked).toEqual([]);
  await page.click('#invite');
  await expect(page.locator('#toast')).toContainText('Inviting did not work');
  expect(asked.length).toBeGreaterThan(0);
  await expect(page.locator('#invite')).toBeVisible();
  await expect(page.locator('#codeBox')).toBeHidden();
  await expect(page.locator('.jaw li:not(.free)')).toHaveCount(6);
  expect(await page.evaluate('[game.lobby.online, game.lobby.options]')).toEqual([false, { fun: ['glass'], bulletSpeed: 200, fallDamage: 15, help: false }]);
  await page.click('#go');
  expect(await page.evaluate('game.mode')).toBe('play');
});

test('in a window that is higher than wide the colours of the teams still reach the modes', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await open(page, '/?intro=0');
  await page.click('#play');
  const [colours, arms, strip] = await page.evaluate<number[]>(`[...['.split path', '#lobby .arms path'].map((x) => document.querySelector(x).getBoundingClientRect().bottom), document.querySelector('#strip').getBoundingClientRect().top]`);
  expect(Math.min(colours, arms)).toBeGreaterThan(strip);
});

// Bug (2026-12-31): the lower edge of the names was cut off, so a Turkish s with its tail looked like a plain s.
test('names on the teeth have room for the tails of their letters', async ({ page }) => {
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('#fill-4');
  await page.evaluate(`{ const { lobby } = game; ['\u015f\u00e7gyj', '\u015e\u00e7gy \u015f\u00e7gyj\u015f', '\u015f\u00e7gyjpq\u015f\u00e7gyj\u015f\u00e7g'].forEach((n, i) => { lobby.places[i].name = n; }); lobby.changed(); }`);
  // What is left of the last line below the lowest point of its letters. Below that the text is cut off.
  const room = await page.evaluate<{ text: string; left: number }[]>(`[...document.querySelectorAll('.jaw b')].slice(0, 8).map((b) => {
    const { font, lineHeight } = getComputedStyle(b), c = document.createElement('canvas').getContext('2d');
    c.font = font;
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down, actualBoundingBoxDescent: tail } = c.measureText(b.textContent);
    return { text: b.textContent, left: (parseFloat(lineHeight) + down - up) / 2 - tail };
  })`);
  expect(room.length).toBe(8);
  for (const { text, left } of room) expect(left, text).toBeGreaterThan(0);
});

test('a code without a game stays on the page, and says so until somebody types', async ({ page }) => {
  await open(page, '/?intro=0&peer=9199');
  await page.click('#toJoin');
  await page.locator('#code').pressSequentially('bcdfgh');
  await page.click('#joinGo');
  await expect(page.locator('#joinNote')).toHaveText('There is no open game with this code. Check it, or ask for a new link.');
  expect(await page.evaluate('game.mode')).toBe('join');
  await expect(page.locator('#letters')).toHaveText('BCDFGH');
  await expect(page.locator('#code')).toBeFocused();
  await expect(page.locator('#code')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#joinGo')).toBeVisible(); // to try once more
  await page.keyboard.press('End');
  await page.keyboard.press('Backspace');
  await expect(page.locator('#joinNote')).toHaveText('');
  await expect(page.locator('.address')).toBeVisible();
});

// Bug (2026-12-28): the list that arrives every 2 seconds replaced all buttons, so a click that was just happening was lost.
test('a new list of players does not swallow a click', async ({ page }) => {
  await host(page);
  await page.hover('#bot-0');
  await page.mouse.down();
  await nextList(page);
  await page.mouse.up();
  await expect(page.locator('#team0 li:not(.free)')).toHaveCount(2);
});

// Bug (2026-12-28): a name of letters that are each as wide as a word covered most of the screen of everybody.
test('very wide names stay in their place', async ({ page }) => {
  await host(page);
  await page.setViewportSize({ width: 1024, height: 640 });
  await page.evaluate(`{
    const { lobby } = game;
    lobby.fill(4);
    for (const p of lobby.places) p.name = '\\u{1242b}'.repeat(16);
    lobby.changed();
  }`);
  const widest = (what: string): Promise<number> => page.evaluate(`Math.max(...[...document.querySelectorAll('${what}')].map((e) => e.getBoundingClientRect().width))`);
  expect(await widest('.jaw b')).toBeLessThan(110);
  await page.evaluate('game.lobby.start()');
  await expect(page.locator('#us .who')).toHaveCount(3);
  await page.waitForFunction('game.match.phase === "fight"');
  await page.keyboard.down('Tab');
  await expect(page.locator('#players section > b')).toHaveCount(8);
  expect(await widest('#players section > b')).toBeLessThan(300);
  expect(await widest('.tag.mate')).toBeLessThan(300);
  // Bug (2026-12-28): with 30 cards for everybody, the list went beyond the lower edge.
  await page.keyboard.up('Tab');
  await expect(page.locator('#players')).toBeHidden();
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(`{
    const kinds = ['big', 'rapid', 'reload', 'mag', 'buck', 'sniper', 'last', 'bounce', 'homing', 'boom', 'pierce', 'bloom', 'orbs', 'back', 'vampire', 'chill', 'knock', 'mark', 'guard', 'snack', 'brolly', 'parry', 'swap', 'pep', 'shoes', 'jump', 'stomp', 'recoil', 'flyer', 'tank'];
    game.match.players.forEach((p) => { p.cards = kinds; });
  }`);
  await page.keyboard.down('Tab');
  await expect(page.locator('#players .mini')).toHaveCount(240);
  expect(await page.evaluate(`document.getElementById('players').getBoundingClientRect().bottom`)).toBeLessThan(720);
});

test('everybody can change their name in the lobby, also who came by a link', async ({ page, browser }) => {
  await host(page);
  const mia = await guest(browser, page);
  await mia.click('#joinGo');
  await expect(mia.locator('#ready')).toBeVisible();
  const before = await mia.inputValue('#myName');
  await mia.click('#myName');
  await mia.keyboard.type('Oops'); // replaces the old name, and Escape brings it back
  await expect(mia.locator('#myName')).toHaveValue('Oops');
  await mia.keyboard.press('Escape');
  await expect(mia.locator('#myName')).toHaveValue(before);
  expect(await mia.evaluate('[game.mode, game.lobby.state.seats[game.lobby.state.me].name]')).toEqual(['lobby', before]);
  await mia.click('#myName');
  await mia.keyboard.type('Zo');
  await page.click('#fill-2'); // a new list with other teeth in the middle of typing
  await expect(mia.locator('.jaw li')).toHaveCount(4);
  await mia.keyboard.type('e 1');
  await mia.keyboard.press('Enter');
  await expect(page.locator('.jaw li.guest')).toHaveAttribute('title', 'Zoe 1');
  await expect(mia.locator('.jaw .me')).toHaveAttribute('title', 'Zoe 1');
  await page.fill('#myName', '<b>Kim\u202e</b>');
  await page.press('#myName', 'Enter');
  await expect(mia.locator('.jaw li.host')).toHaveAttribute('title', '<b>Kim</b>');
  await expect(page.locator('#myName')).toHaveValue('<b>Kim</b>');
  // A click on a tooth that ends the typing counts too, although all teeth are new then.
  await page.fill('#myName', 'Kim');
  await page.click('#bot-0', { delay: 100 });
  await expect(page.locator('#team0 li:not(.free)')).toHaveCount(3);
  await expect(page.locator('.jaw .me')).toHaveAttribute('title', 'Kim');
  await mia.reload();
  await expect(mia.locator('#name')).toHaveValue('Zoe 1');
});

// Bug (2026-12-31): only Enter or a click beside the field sent a new name. Whoever still typed when the host pressed GO had the old one for the whole match.
test('a name that somebody is still typing counts when the host starts the match', async ({ page, browser }) => {
  await host(page);
  const mia = await guest(browser, page), tooth = page.locator('.jaw li.guest'), typed = (name: string): Promise<void> => expect(tooth).toHaveAttribute('title', name);
  await mia.click('#joinGo');
  await expect(mia.locator('#ready')).toBeVisible();
  const before = await mia.inputValue('#myName');
  await mia.click('#myName');
  await mia.keyboard.type('Oops');
  await typed('Oops');
  await expect(tooth).not.toHaveClass(/fresh/); // it does not grow again with every letter
  await mia.keyboard.press('Escape');
  await typed(before);
  await mia.click('#myName');
  await mia.keyboard.type('Zo');
  await typed('Zo');
  await mia.keyboard.type('e');
  await expect(mia.locator('#myName')).toHaveValue('Zoe');
  await typed('Zoe');
  await page.click('#go');
  await mia.waitForFunction('game.mode === "play" && game.lobby.play.started');
  for (const p of [page, mia]) expect(await p.evaluate('game.lobby.names')).toContain('Zoe');
  await page.evaluate('game.lobby.stop()');
  await expect(mia.locator('#myName')).toHaveValue('Zoe');
  await mia.reload();
  await expect(mia.locator('#name')).toHaveValue('Zoe'); // and next time, too
});

test('the host reads above GO what the mode is about, when nothing more important stands there', async ({ page, browser }) => {
  const text = page.locator('#lobbyText'), mode = (name: string): Promise<void> => page.click(`button:has-text("${name}")`);
  await host(page);
  await expect(text).toHaveText('Send friends the code. Keep this page open.');
  const mia = await guest(browser, page);
  await mia.click('#joinGo');
  await expect(text).toHaveText(/ is still asleep$/);
  await mia.click('#ready');
  await expect(text).toHaveText('Everybody is ready The normal game');
  // Whoever was ready was so for other rules.
  await mode('Sniper');
  await expect(text).toHaveText(/ is still asleep$/);
  const wake = (): Promise<unknown> => page.evaluate('game.lobby.places.find((p) => p.person?.link).person.ready = true, game.lobby.changed()');
  await wake();
  await expect(text).toHaveText('Everybody is ready One hit is enough');
  await expect(mia.locator('#lobbyText')).toHaveText(/^Waiting for /);
  // Both lines fit between GO and the edge of the strip, in both languages.
  await page.setViewportSize({ width: 1024, height: 640 });
  for (const language of ['en', 'tr']) {
    await page.click('#lobby [data-panel=settings]');
    await page.click(`#languages [lang=${language}]`);
    await page.keyboard.press('Escape');
    for (const button of await page.locator('#presets button').all()) {
      await button.click();
      await wake();
      const [lines, above, below] = await page.evaluate<number[]>(`(() => { const e = document.querySelector('#lobbyText'), at = (id) => document.querySelector(id).getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(e); return [new Set([...r.getClientRects()].filter((x) => x.width).map((x) => Math.round(x.top))).size, at('#lobbyText').top - at('#strip').top, at('#go').top - at('#lobbyText').bottom]; })()`);
      expect([lines, above > 0, below > -1], (await text.textContent())!).toEqual([2, true, true]);
    }
  }
});

test('alone, the words above GO are about the mode, or about a team without anybody', async ({ page }) => {
  const text = page.locator('#lobbyText');
  await open(page, '/?intro=0');
  await page.click('#play');
  await expect(text).toHaveText('The normal game');
  await page.click('button:has-text("Hockey")');
  await expect(text).toHaveText('Ice, and falling off is the end');
  // Arenas and bots belong to no mode. Everything else makes own rules, and nobody knows a sentence for those.
  await page.evaluate(`game.lobby.setOptions({ ...game.lobby.options, arenas: ['Ring'], bots: 2 })`);
  await expect(text).toHaveText('Ice, and falling off is the end');
  await page.evaluate('game.lobby.setOptions({ ...game.lobby.options, rounds: 9 })');
  await expect(text).toHaveText('');
  await page.click('button:has-text("Quick")');
  await page.click('#team1 [aria-label^="Remove"]');
  await expect(text).toHaveText('Each team needs somebody.');
});

// Bug (2026-12-29): on French keyboards the keys 1 2 3 give & e-acute " without Shift, and took no card.
test('the keys 1 2 3 take a card by their place, and the number block by its digits', async ({ page }) => {
  await openFrozen(page);
  await page.click('#play');
  await page.evaluate('game.lobby.setOptions({ startCards: 3 }); game.lobby.start()');
  const press = async (key: string, code: string, before: number): Promise<unknown> => {
    await until(page, `game.match.phase === "pick" && game.match.opened === ${before} && game.match.picks[0].chosen === null && game.match.phaseT > 0.4`, 12);
    return page.evaluate(`dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', code: '${code}' })); game.match.picks[0].chosen`);
  };
  // Whoever still shoots when the cards come has not chosen one.
  await until(page, 'game.match.phase === "pick"', 12, 0.02);
  expect(await page.evaluate(`dispatchEvent(new KeyboardEvent('keydown', { key: '1', code: 'Digit1' })); [game.match.phaseT < 0.3, game.match.picks[0].chosen]`)).toEqual([true, null]);
  expect(await press('ArrowDown', 'Numpad2', 0), 'without Num Lock').toBe(null);
  expect(await press('\u00e9', 'Digit2', 0)).toBe(1);
  expect(await press('3', 'Numpad3', 1)).toBe(2);
  expect(await press('1', 'Digit1', 2)).toBe(0);
});

test('with calm effects nothing moves on the screens around the match', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('sore-loser', JSON.stringify({ calm: true })));
  await open(page, '/?intro=0');
  const quiet = async (where: string): Promise<void> => expect(await page.evaluate(`document.getAnimations().map((a) => a.animationName).filter((n) => n && !['fade', 'caret'].includes(n))`), where).toEqual([]);
  await quiet('start');
  await page.click('#toJoin');
  await page.locator('#code').pressSequentially('aaa');
  await page.press('#code', 'Enter');
  await expect(page.locator('#join')).toHaveClass(/wrong/);
  await quiet('join');
  await page.click('#joinBack');
  await page.click('#play');
  await page.click('button:has-text("Chaos")');
  await quiet('lobby');
  await page.click('#openOptions');
  await quiet('options');
  await page.click('.stage > .mouth');
  await page.click('#go');
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await expect(page.locator('#pause')).toBeVisible();
  await quiet('pause');
});
