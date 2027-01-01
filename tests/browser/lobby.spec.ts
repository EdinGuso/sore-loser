import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ARENAS, fits } from '../../src/sim/arenas/arenas.ts';
import { CARDS } from '../../src/sim/cards/cards.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { FUN_IDS } from '../../src/sim/rules.ts';
import { guest, host, open } from './page.ts';

/** Waits until the list of players has arrived again. */
const nextList = (page: Page): Promise<unknown> => page.evaluate(`new Promise((ok) => {
  const { lobby } = game, changed = lobby.changed.bind(lobby);
  lobby.changed = () => { changed(); lobby.changed = changed; ok(true); };
})`);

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

// Bug (2026-12-28): the list that arrives every 2 seconds replaced a number while it was typed and a slider while it was dragged.
test('a new list of players does not disturb the options', async ({ page }) => {
  await host(page);
  await page.click('#openOptions');
  await page.fill('#opt-rounds', '');
  await page.locator('#opt-rounds').pressSequentially('1');
  await nextList(page);
  await page.locator('#opt-rounds').pressSequentially('2');
  await page.press('#opt-rounds', 'Tab');
  expect(await page.evaluate('game.lobby.options')).toEqual({ rounds: 12 });
  await page.fill('#opt-rounds', '0');
  await page.press('#opt-rounds', 'Tab');
  await expect(page.locator('#opt-rounds')).toHaveValue('1');
  // The same correction again. Nothing changes in the options, but the field has to show it.
  await page.fill('#opt-rounds', '0');
  await page.press('#opt-rounds', 'Tab');
  await expect(page.locator('#opt-rounds')).toHaveValue('1');
});

/** The wall with the photos of all arenas. */
async function openWall(page: Page): Promise<void> {
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('#openOptions');
  await page.click('#pickArenas');
}

// Bug (2026-12-29): with 46 arenas the open list lay over the OK button. The wall scrolls, so it has room for any number.
test('the wall of arenas leaves room for the OK button and scrolls, also with 100 of them', async ({ page }) => {
  await openWall(page);
  for (const [width, height] of [[1366, 768], [1024, 640], [2560, 1300]]) {
    await page.setViewportSize({ width, height });
    // The page hears about its new size a little later.
    await expect.poll(() => page.evaluate(`{
      const wall = document.querySelector('.photos'), all = wall.querySelectorAll('label');
      for (let i = all.length; i < 100; i++) wall.append(all[0].cloneNode(true));
      const { top, right, bottom } = wall.getBoundingClientRect(), mouth = document.querySelector('.wall > .mouth').getBoundingClientRect(), last = wall.lastElementChild;
      last.scrollIntoView();
      const end = last.getBoundingClientRect(), hit = document.elementFromPoint(end.left + end.width / 2, end.top + end.height / 2);
      [mouth.bottom <= top + 1, right <= innerWidth, bottom <= innerHeight, wall.scrollHeight > wall.clientHeight, wall.scrollWidth <= wall.clientWidth, last.contains(hit)];
    }`), { message: `${width} x ${height}` }).toEqual([true, true, true, true, true, true]);
  }
});

test('the photos are loaded only when somebody opens the options, and a missing one breaks nothing', async ({ page }) => {
  const asked: string[] = [], ring = /ring-[^/]*\.webp/;
  page.on('request', (r) => { if (r.url().includes('.webp')) asked.push(r.url()); });
  await page.route(ring, (r) => r.fulfill({ status: 404 }));
  await open(page, '/?intro=0');
  await page.click('#play');
  await expect(page.locator('#go')).toBeVisible();
  expect(asked).toEqual([]);
  await page.click('#openOptions');
  await page.click('#pickArenas');
  await expect.poll(() => page.evaluate(`[...document.querySelectorAll('.photos img')].filter((i) => i.naturalWidth > 0).length`)).toBeGreaterThan(8);
  const card = page.locator('.photos label', { hasText: /^Ring$/ });
  await card.scrollIntoViewIfNeeded();
  await expect.poll(() => asked.some((x) => ring.test(x))).toBe(true);
  await expect(card.locator('img')).toHaveCount(0);
  await card.click();
  expect(await page.evaluate('game.lobby.options')).toEqual({ arenas: ['Ring'] });
});

test('the wall shows first what fits the teams, and the rest can be chosen too', async ({ page }) => {
  await openWall(page);
  const order = async (size: number): Promise<void> => {
    const shown = await page.locator('.photos > *').allTextContents(), at = shown.indexOf(`Not made for ${size}v${size}`), fit = ARENAS.filter((a) => fits(a, size)).map((a) => a.name);
    expect([...shown.slice(0, at)].sort()).toEqual([...fit].sort());
    expect(shown.length).toBe(ARENAS.length + 1);
  };
  await order(1);
  await page.click('.wall > .mouth');
  await page.click('.stage > .mouth');
  await page.click('#fill-4');
  await page.click('#openOptions');
  await page.click('#pickArenas');
  await order(4);
  await page.locator('.photos label', { hasText: /^Ring$/ }).click();
  await expect(page.locator('.wall .note')).toHaveText('Not made for 4v4, but you can play there.');
  await expect(page.locator('.wall .picked')).toHaveText('Picked: 1');
  // On the paper the photo of the first one stands for the choice.
  await page.click('.wall > .mouth');
  await expect(page.locator('#pickArenas')).toBeFocused();
  await expect(page.locator('#pickArenas')).toHaveText('Ring');
  await expect(page.locator('#pickArenas img')).toHaveAttribute('src', /ring/);
  // Of several it is one that is played, and Ring is not made for 4v4.
  await page.evaluate(`game.lobby.setOptions({ arenas: ['Ring', 'Bad Neighbours'] })`);
  await expect(page.locator('#pickArenas img')).toHaveAttribute('src', /bad-neighbours/);
  // With the keyboard the words belong to the group that is chosen, wherever the mouse has been.
  await page.click('#pickArenas');
  await page.click('.sets label:nth-child(2)');
  await expect(page.locator('.wall .words')).toContainText('Nothing moves');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('.wall .words')).toContainText('Belts');
});

// Bug (2026-12-31): when a friend came, the photos changed their places under the mouse, and a click chose another arena.
test('the photos stay where they are while the wall is open, also when the teams get larger', async ({ page }) => {
  await openWall(page);
  const names = (): Promise<string[]> => page.locator('.photos label').allTextContents(), line = page.locator('.photos .rest'), first = await names();
  await expect(line).toHaveText('Not made for 1v1');
  await page.locator('.photos input').nth(5).focus();
  await page.evaluate('game.lobby.fill(4)');
  await expect(page.locator('.wall .note')).toContainText('4v4');
  expect(await names()).toEqual(first);
  await expect(page.locator('.photos input').nth(5)).toBeFocused();
  // What is above and below the line is no longer right for these teams, so it says nothing.
  await expect(line).toHaveText('');
  const small = ARENAS.filter((a) => !fits(a, 4)).length;
  await expect(page.locator('.photos .unfit')).toHaveCount(small);
  await page.click('.sets label:nth-child(3)');
  await expect(line).toHaveText('Not made for 4v4');
  await expect(page.locator('.photos .rest ~ label')).toHaveCount(small);
  await page.evaluate('game.lobby.fill(1)');
  await page.click('.wall > .mouth');
  await page.click('#pickArenas');
  expect(await names()).toEqual(first);
});

test('in a window that is higher than wide the colours of the teams still reach the modes', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await open(page, '/?intro=0');
  await page.click('#play');
  const [colours, arms, strip] = await page.evaluate<number[]>(`[...['.split path', '#lobby .arms path'].map((x) => document.querySelector(x).getBoundingClientRect().bottom), document.querySelector('#strip').getBoundingClientRect().top]`);
  expect(Math.min(colours, arms)).toBeGreaterThan(strip);
});

// Bug (2026-12-29): the group Calm says that nothing moves, but Laundry Day was in it, where a gust lifts the sheets again and again.
test('Laundry Day is not calm but wild', async ({ page }) => {
  await openWall(page);
  const chosen = async (group: string): Promise<string[]> => { await page.click(`.sets label:has-text("${group}")`); return page.locator('.photos label:has(input:checked)').allTextContents(); };
  const calm = await chosen('Calm'), wild = await chosen('Wild');
  expect(calm).toContain('Crossing');
  expect(calm).not.toContain('Laundry Day');
  expect(wild).toContain('Laundry Day');
  expect(calm.length + wild.length).toBe(await page.locator('.photos label').count());
});

// Bug (2026-12-30): pointing at the chosen word made it as yellow as the paper behind it.
test('the chosen word in the options can be read while the mouse is on it', async ({ page }) => {
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('#openOptions');
  await page.click('.handle');
  for (const [where, paper] of [['#set-bots', '::before'], ['#set-fallDamage', ''], ['.wall .sets', '']]) {
    if (where.startsWith('.wall')) { await page.keyboard.press('Escape'); await page.click('#pickArenas'); }
    await page.hover(`${where} label:has(:checked)`);
    expect(await page.evaluate(`(() => {
      const label = document.querySelector('${where} label:hover:has(:checked)'), word = label.querySelector('.called'), papers = [getComputedStyle(label, '${paper}' || null), getComputedStyle(word)].map((s) => s.backgroundColor);
      return [getComputedStyle(word).color, papers.includes('rgb(255, 221, 31)')];
    })()`), where).toEqual(['rgb(27, 18, 12)', true]);
  }
});

// The groups Small and Large are gone, but browsers still remember what was chosen with them.
test('arenas that were chosen with a group that is gone stay chosen', async ({ page }) => {
  const small = ARENAS.filter((a) => a.fits[1] <= 2 || a.large).map((a) => a.name);
  await page.addInitScript((s) => localStorage.setItem('sore-loser', s), JSON.stringify({ options: { arenas: small } }));
  await openWall(page);
  await expect(page.locator('#pickArenas')).toHaveText(`${small.length} of ${ARENAS.length}`);
  await expect(page.locator('.sets :checked')).toHaveCount(0);
  await expect(page.locator('.photos :checked')).toHaveCount(small.length);
});

// The options are other fields now. A number between two steps of a slider, or one that no button has, must not turn into the nearest one by itself.
test('values that an older version has saved are shown as they are and stay', async ({ page }) => {
  const options = { health: 60, timeLimit: 45, fallDamage: 40, startCards: 5, fun: ['moon', 'ice'] };
  await page.addInitScript((s) => localStorage.setItem('sore-loser', s), JSON.stringify({ options }));
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('#openOptions');
  await expect(page.locator('#set-fun :checked')).toHaveId(`opt-fun-${FUN_IDS.length + 1}`);
  await page.click('.handle');
  await expect(page.locator('#set-health .optionLabel')).toContainText('60%');
  await expect(page.locator('#set-timeLimit .optionLabel')).toContainText('45');
  await expect(page.locator('#set-fallDamage .optionLabel')).toContainText('40');
  await page.click('.stage > .mouth');
  expect(await page.evaluate('game.lobby.options')).toEqual(options);
});

// Bug (2026-12-31): a click on a mode threw away the arenas and the strength of the bots.
test('a mode keeps the arenas and the bots that the host has chosen, and a guest sees both', async ({ page, browser }) => {
  await host(page);
  await page.evaluate(`game.lobby.setOptions({ arenas: ['Ring', 'Ferry'], bots: 2, rounds: 9 })`);
  await page.click('button:has-text("Hockey")');
  expect(await page.evaluate('game.lobby.options')).toEqual({ fun: ['ice'], speed: 130, fallDamage: 100, arenas: ['Ring', 'Ferry'], bots: 2 });
  await expect(page.locator('#presets [aria-pressed=true]')).toHaveText('Hockey');
  const mia = await guest(browser, page);
  await mia.click('#joinGo');
  await expect(mia.locator('#changed .mode b')).toHaveText('Hockey');
  await expect(mia.locator('.change b')).toHaveText(['Hard', `2 of ${ARENAS.length}`]);
  // Somebody opens the page again the next day.
  await page.reload();
  await page.click('#play');
  await page.click('button:has-text("Classic")');
  expect(await page.evaluate('game.lobby.options')).toEqual({ arenas: ['Ring', 'Ferry'], bots: 2 });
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

// Bug (2026-12-28): the same list replaced all buttons, so a click that was just happening was lost.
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

// Bug (2026-12-28): the link was forgotten as soon as somebody joined, so reloading the page ended on the start screen.
test('a guest who reloads the page is back in the same game', async ({ page, browser }) => {
  await host(page);
  // Bug (2026-12-30): GO covered what the host reads, before and after somebody has joined. Now it stands above, in the middle.
  const aboveGo = async (): Promise<void> => {
    await page.hover('#go');
    await page.waitForTimeout(300); // it grows
    const [text, go] = await page.evaluate<{ top: number; bottom: number; middle: number }[]>(`['#lobbyText', '#go'].map((id) => { const r = document.querySelector(id).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, middle: r.left + r.width / 2 }; })`);
    expect(text.bottom).toBeLessThan(go.top + 1);
    expect(Math.abs(text.middle - go.middle)).toBeLessThan(1);
    expect(text.top).toBeGreaterThan(await page.evaluate<number>(`document.querySelector('#strip').getBoundingClientRect().top`));
  };
  await expect(page.locator('#lobbyText')).toContainText('Keep this page open');
  await aboveGo();
  await page.click('button:has-text("Sniper")');
  const mia = await (await browser.newContext()).newPage(), code = (await page.locator('#roomCode').textContent())!;
  await open(mia, '/?intro=0&peer=9199');
  await mia.fill('#name', 'Mia');
  await mia.click('#toJoin');
  await mia.fill('#code', code);
  await mia.press('#code', 'Enter');
  await expect(mia.locator('#ready')).toBeVisible();
  // Bug (2026-12-28): it said "The host changed: ..." to everybody who had just come in.
  await expect(mia.locator('#toast')).toHaveText('');
  await page.click('button:has-text("Quick")');
  await expect(mia.locator('#toast')).toHaveText('The host changed: Quick');
  await mia.reload();
  // Failed once on GitHub (2026-12-28) for an unknown reason, so it tells what the guest saw.
  await expect(mia.locator('#ready')).toBeVisible().catch(async (e: Error) => { throw new Error(`${await mia.evaluate('[game.mode, messageTitle.textContent, messageText.textContent].join(" | ")')}\n${e.message}`); });
  await expect(page.locator('#team1')).toContainText('Mia');
  await expect(page.locator('.jaw li.guest')).toHaveCount(1);
  // Bugs (2026-12-30): GO covered this, and with more than four changes a long name of an arena ran into the "+3".
  await expect(page.locator('#lobbyText')).toHaveText('Mia is still asleep');
  await aboveGo();
  await page.evaluate(`game.lobby.setOptions({ rounds: 1, fights: 1, health: 150, arenas: ['Bad Neighbours'], quality: 1, gravity: 60 })`);
  await expect(mia.locator('.change.more')).toHaveText('+3');
  await expect(mia.locator('.change b').last()).toHaveText('Bad Neighbours');
  const [name, more] = await mia.evaluate<number[]>(`[[...document.querySelectorAll('.change b')].at(-1).getBoundingClientRect().right, document.querySelector('.change.more').getBoundingClientRect().left]`);
  expect(name).toBeLessThan(more);
  // Four wide ones: the button for all options went below READY, and they must not go below the button.
  await page.evaluate(`game.lobby.setOptions({ arenas: ['Bad Neighbours'], fun: ['rubber'], health: 150, bulletSpeed: 200 })`);
  await expect(mia.locator('.change')).toHaveCount(4);
  await expect(mia.locator('.change.more')).toHaveCount(0);
  const [last, from, to, ready] = await mia.evaluate<number[]>(`{ const at = (id) => document.querySelector(id).getBoundingClientRect(); [at('.change:last-child').right, at('#openOptions').left, at('#openOptions').right, at('#ready').left]; }`);
  expect(last).toBeLessThan(from);
  expect(to).toBeLessThan(ready);
  await mia.click('#leave');
  expect(await mia.evaluate('location.hash')).toBe('');
});

// The face of the bot once stayed for the whole match, because the news arrived before the list with that person. Now both come together.
test('whoever is back has no face of a bot, and whoever has left has one', async ({ page }) => {
  await open(page, '/?intro=0&teams=2');
  await page.click('#play');
  await page.click('#go');
  const face = (): Promise<string> => page.locator('#us .who svg').first().innerHTML();
  await expect(page.locator('#us .who')).toHaveCount(1);
  const bot = await face();
  await page.evaluate(`{ const { lobby } = game; Object.assign(lobby.inMatch[2], { name: 'Mia', person: { name: 'Mia', link: { send() {}, silence: 0, ping: 0 } } }); lobby.changed(); lobby.on.back(['Mia'], []); }`);
  expect(await face()).not.toBe(bot);
  await page.evaluate(`{ const { lobby } = game; Object.assign(lobby.inMatch[2], { name: 'Bot (Mia)', person: null }); lobby.changed(); lobby.on.left('Mia'); }`);
  expect(await face()).toBe(bot);
});

test('a guest who reloads the page or opens a new tab during a match gets the place back from the bot at the next fight', async ({ page, browser }) => {
  const mia = await (await browser.newContext()).newPage();
  await host(page);
  await page.evaluate('game.lobby.setOptions({ fights: 9, timeLimit: 0, arenas: ["Crossing"] })');
  await open(mia, '/?intro=0&peer=9199&lag=80');
  await mia.fill('#name', 'Mia');
  await mia.click('#toJoin');
  await mia.fill('#code', (await page.locator('#roomCode').textContent())!);
  await mia.press('#code', 'Enter');
  await expect(page.locator('#team1')).toContainText('Mia');
  await page.click('#go');
  await mia.waitForFunction('game.mode === "play" && game.match.phase === "fight"');
  // The card is what the place has by then. With so much health the fight cannot end before the test wants it.
  await page.evaluate('game.match.players[1].cards = ["big"]; for (const p of game.match.players) p.hp = 1e6;');
  await mia.reload();
  await expect(mia.locator('#lobbyText')).toHaveText('You play again in the next fight.');
  await expect(mia.locator('#stands')).toHaveText('0 : 0');
  for (const id of ['#stands', '#bench']) await expect(mia.locator(id)).toBeVisible();
  await expect(mia.locator('#stands')).toHaveAttribute('aria-label', 'It stands 0 : 0');
  await expect(mia.locator('#ready')).toBeHidden();
  expect(await page.evaluate('[game.lobby.names[1], game.match.fight, game.match.phase]')).toEqual(['Bot (Mia)', 1, 'fight']);
  await page.evaluate('game.match.hurt(game.match.players[0], 1e9, { x: 0, y: 1, z: 0 }, game.match.players[1])');
  await mia.waitForFunction('game.mode === "play" && game.match.phase === "fight" && game.match.fight === 2');
  expect(await mia.evaluate('[game.lobby.play.me, game.match.players[1].cards]')).toEqual([1, ['big']]);
  expect(await page.evaluate('game.lobby.names[1]')).toBe('Mia');
  // Nobody else moves this player now, and nothing in this arena does.
  const at = 'game.match.players[1].pos', { x, z } = await page.evaluate<{ x: number; z: number }>(`({ ...${at} })`);
  await page.waitForTimeout(500);
  expect(await page.evaluate(`Math.hypot(${at}.x - ${x}, ${at}.z - ${z})`)).toBeLessThan(0.1);
  await mia.keyboard.down('KeyW');
  await page.waitForFunction(`Math.hypot(${at}.x - ${x}, ${at}.z - ${z}) > 1`);

  // So that the bot does not end this fight before the test is through.
  await page.evaluate('for (const p of game.match.players) p.hp = 1e6');
  // Bug (2026-12-30): whoever loaded the page again after a lost connection had to ask for the code.
  await mia.evaluate('game.lobby.link.conn.close()');
  await expect(mia.locator('#messageText')).toContainText('The connection to the host was lost');
  // The only way back was over the start screen, and nothing said that the code was still there.
  // Bug (2026-12-30): the second click of a double click hit BACK, which had just appeared there, and one was on the start screen.
  await mia.dblclick('#joinAgain');
  await expect(mia.locator('#lobbyText')).toBeVisible(); // while it connects, the words from before still stand there unseen
  await expect(mia.locator('#lobbyText')).toContainText('You play again in the next fight.');
  await mia.evaluate('game.lobby.link.conn.close()');
  await expect(mia.locator('#joinAgain')).toBeFocused();
  await mia.reload();
  await mia.click('#toJoin');
  await expect(mia.locator('#letters')).toHaveText((await page.locator('#roomCode').textContent())!.replace(' ', ''));

  // Bug (2026-12-30): whoever closed the tab and opened the link in a new one was somebody new.
  const tab = await mia.context().newPage();
  await mia.close();
  await open(tab, '/?intro=0&peer=9199' + new URL(await page.inputValue('#link')).hash);
  await tab.click('#joinGo');
  await expect(tab.locator('#lobbyText')).toContainText('You play again in the next fight.');
});

// Bug (2026-12-30): one click of the host on the way out ended the game for all friends without a question.
test('the host is asked before something ends for friends, and only then', async ({ page, browser }) => {
  const mia = await (await browser.newContext()).newPage(), sure = page.locator('#sure'), mode = (): Promise<unknown> => page.evaluate('game.mode');
  const join = async (): Promise<void> => {
    await mia.goto('about:blank');
    await open(mia, '/?intro=0&peer=9199' + new URL(await page.inputValue('#link')).hash);
    if (await mia.locator('#joinGo').isVisible()) await mia.click('#joinGo');
    await expect(page.locator('.jaw li.guest')).toHaveCount(1);
  };
  await host(page);
  await join();
  await page.click('#leave');
  await expect(sure).toBeVisible();
  // The keyboard starts on the safe answer and does not leave the pop-up.
  await expect(page.locator('#sureNo')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.locator('#sureYes')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(sure).toBeHidden();
  await page.click('#leave');
  await mia.click('#leave');
  await expect(sure).toBeHidden(); // nobody is left to ask for
  expect(await mode()).toBe('lobby');

  await join();
  await page.click('#go');
  await page.waitForFunction('game.mode === "play" && game.match.phase === "fight"');
  // Letting go of the mouse pauses by itself, a moment later.
  if (!await page.evaluate('!!document.pointerLockElement && (document.exitPointerLock(), true)')) await page.keyboard.press('Escape');
  await page.waitForFunction('game.mode === "paused"');
  await page.click('#quit');
  await expect(sure).toContainText('Close the game for everybody?');
  await page.keyboard.press('Escape');
  await expect(sure).toBeHidden();
  expect(await mode()).toBe('paused');
  await page.click('#toLobby');
  await expect(sure).toContainText('End the match for everybody?');
  expect(await mode()).toBe('paused');
  await page.click('#sureYes');
  expect(await mode()).toBe('lobby');
  await expect(mia.locator('#ready')).toBeVisible();
  await mia.click('#leave');
  await expect(page.locator('.jaw li.guest')).toHaveCount(0);
  await page.click('#leave');
  expect(await mode()).toBe('menu');
});

// Bug (2026-12-28): until the first message of a match, a guest has a made-up match. Its cards and the name of its arena
// stayed on the screen, so the guest chose from cards that were not there.
test('a guest sees the real cards from the start', async ({ page, browser }) => {
  await host(page);
  await page.evaluate('game.lobby.setOptions({ startCards: 1 })');
  const mia = await guest(browser, page, '&lag=200');
  await mia.click('#joinGo');
  await mia.click('#ready');
  await page.click('#go');
  await mia.waitForFunction('game.match.picks.length === 2 && game.match.phaseT > 0.5');
  const names = await mia.evaluate<string[]>(`[...document.querySelectorAll('#offer .ticket strong')].map((e) => e.textContent)`);
  const offer = await page.evaluate<string[]>('game.match.picks.find((p) => p.id === 1).offer');
  expect(names).toEqual(offer.map((id) => CARDS[id as CardId].name));
});

test('everybody sees whose connection stutters', async ({ page, browser }) => {
  await host(page);
  await page.evaluate('game.lobby.setOptions({ startCards: 1, pickTime: 0 })'); // while cards are chosen, slow computers get no sign
  const mia = await guest(browser, page);
  await mia.click('#joinGo');
  await mia.click('#ready');
  await page.click('#go');
  await mia.waitForFunction('game.match.phase === "pick" && game.lobby.play?.started');
  for (const [id, own, other] of [[0, page, mia], [1, mia, page]] as const) {
    await page.evaluate(`game.lobby.play.stutter.until = []; game.lobby.play.stutter.until[${id}] = 1e9`);
    await expect(own.locator('#us .stutter')).toHaveCount(1);
    await expect(other.locator('#them .stutter')).toHaveCount(1);
    await expect(own.locator('#them .stutter')).toHaveCount(0);
  }
  // Whoever is out looks like it on this head too.
  expect(await page.evaluate(`{
    const m = game.match, face = () => document.querySelector('#them .extra svg').outerHTML, alive = face();
    m.players[1].alive = false; game.hud.update(m, 0, 0, 0);
    const out = face(); m.players[1].alive = true; game.hud.update(m, 0, 0, 0);
    [out === alive, face() === alive];
  }`)).toEqual([false, true]);
  await page.evaluate('game.lobby.play.stutter.until = []');
  for (const p of [page, mia]) await expect(p.locator('.heads .who')).toHaveCount(0);
});

// Bug (2026-12-28): a connection that never opened was the only try, and after 20 seconds the guest was sent away.
test('a guest gets in although the first try to connect is lost', async ({ page, browser }) => {
  await host(page);
  const mia = await (await browser.newContext()).newPage();
  let lost = 0;
  await mia.routeWebSocket(/9199/, (socket) => {
    const server = socket.connectToServer();
    socket.onMessage((m) => { if (!lost && String(m).includes('"OFFER"')) lost++; else server.send(m); });
  });
  await open(mia, '/?peer=9199');
  await mia.click('#toJoin');
  await mia.fill('#code', (await page.locator('#roomCode').textContent())!);
  await mia.press('#code', 'Enter');
  await expect(mia.locator('#ready')).toBeVisible({ timeout: 15_000 });
  expect(lost).toBe(1);
  await expect(page.locator('.jaw li.guest')).toHaveCount(1);
});

// Bug (2026-12-28): online the match goes on behind the pause, and the cards were hidden there until the time to pick was over.
test('the card pick shows up when the pause is open online', async ({ page }) => {
  await host(page);
  await page.evaluate('game.lobby.setOptions({ fights: 1 })');
  await page.click('#go');
  await page.waitForFunction('game.match.phase === "fight"');
  await page.keyboard.press('Escape');
  await page.evaluate('document.exitPointerLock()');
  await page.waitForFunction('game.mode === "paused"');
  await page.evaluate('game.match.hurt(game.match.players[0], 9999, { x: 0, y: 1, z: 0 }, game.match.players[1])');
  await page.waitForFunction('game.match.phase === "pick"');
  await expect(page.locator('.ticket').first()).toBeVisible();
  await expect(page.locator('#pause')).toBeHidden();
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

// Bug (2026-12-31): the note was only on the start screen, but counted as read with every page that was opened.
test('whoever comes by a link is warned about the flashes too, and can open the settings there', async ({ page, browser }) => {
  await host(page);
  const mia = await guest(browser, page), note = mia.locator('.flashNote:visible'), warned = (): Promise<unknown> => mia.evaluate('JSON.parse(localStorage.getItem("sore-loser")).flashSeen');
  await expect(mia.locator('#join')).toBeVisible();
  await expect(note).toContainText('This game flashes and shakes');
  expect(await warned()).toBe(true);
  await mia.click('#join [data-panel=settings]');
  await expect(note).toHaveCount(0); // the settings lie there now
  await mia.check('#calm');
  await mia.keyboard.press('Escape');
  await expect(mia.locator('#settings')).toBeHidden();
  await expect(note).toHaveCount(0); // calm was what it is about
  await mia.click('#joinGo');
  await expect(mia.locator('#ready')).toBeVisible();
  // On the start screen as before, once.
  const tom = await (await browser.newContext()).newPage();
  await open(tom, '/');
  await expect(tom.locator('.flashNote:visible')).toHaveCount(1);
  await tom.click('#toJoin');
  await expect(tom.locator('.flashNote:visible')).toHaveCount(0);
  await tom.reload();
  await expect(tom.locator('#play')).toBeVisible();
  await expect(tom.locator('.flashNote:visible')).toHaveCount(0);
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

test('a guest has the mouse on the shield too, until a block of their own and not of the bot that helps out', async ({ page, browser }) => {
  await host(page);
  await page.evaluate('game.lobby.setOptions({ arenas: ["Crossing"], timeLimit: 0, bots: 0 })');
  const mia = await guest(browser, page), hint = mia.locator('#shield .hint');
  await mia.click('#joinGo');
  await mia.click('#ready');
  await page.click('#go');
  await mia.waitForFunction('game.mode === "play" && game.match.phase === "fight"');
  await page.evaluate('for (const p of game.match.players) p.hp = 1e6');
  await expect(hint).toBeVisible();
  // As if the host's bot had taken over for a moment.
  await mia.evaluate('{ const { play } = game.lobby, refresh = play.refresh.bind(play); play.refresh = (dt) => { const e = refresh(dt); window.told ||= e.some((x) => x.type === "block" && x.id === 1); return e; }; }');
  await page.evaluate('{ const m = game.match, step = m.step.bind(m); m.step = (cmds) => { cmds[1].block = !window.blocked; step(cmds); window.blocked ||= m.players[1].blockT > 0; }; }');
  await mia.waitForFunction('!!window.told && document.querySelector("#shield").classList.contains("ready")');
  await expect(hint).toBeVisible();
  await mia.keyboard.press('KeyE');
  await expect(hint).toHaveCount(0);
  expect(await mia.evaluate('JSON.parse(localStorage["sore-loser"]).hasBlocked')).toBe(true);
});

// Bug (2026-12-31): the page went on thinking that it waits on the bench. And with one round it said "1 rounds to win".
test('whoever came during a match does not read after AGAIN that the match is over', async ({ page, browser }) => {
  await host(page);
  await page.evaluate('game.lobby.setOptions({ rounds: 1, fights: 2, startCards: 1, arenas: ["Crossing"] })');
  await page.click('#go');
  await page.waitForFunction('game.match.phase === "pick" && game.match.phaseT > 0.5');
  await page.keyboard.press('Digit1');
  await page.waitForFunction('game.match.phase === "fight"');
  await page.evaluate('for (const p of game.match.players) p.hp = 1e6');
  const mia = await guest(browser, page), out = 'game.match.hurt(game.match.players[0], 1e9, { x: 0, y: 1, z: 0 }, game.match.players[1])';
  await mia.evaluate('window.toasts = []; new MutationObserver(() => toasts.push(document.getElementById("toast").textContent)).observe(document.getElementById("toast"), { childList: true })');
  await mia.click('#joinGo');
  await expect(mia.locator('#lobbyText')).toHaveText('You play in the next fight.');
  await expect(mia.locator('#changed')).toContainText('1round to win');
  await expect(mia.locator('#changed')).toContainText(/1starting card(?!s)/);
  await page.evaluate(out);
  await mia.waitForFunction('game.mode === "play" && game.lobby.play.started');
  await page.waitForFunction('game.match.phase === "fight" && game.match.fight === 2');
  await page.evaluate(out);
  await mia.waitForFunction('game.mode === "end"');
  await page.click('#rematch');
  await mia.click('#rematch');
  await expect(mia.locator('#ready')).toBeVisible();
  await nextList(page);
  expect(await mia.evaluate('toasts')).not.toContain('The match is over');
});

// Bugs (2026-12-29): when the host ended the match, guests were in the lobby in the middle of a fight without a word. And they read
// that "the others" see their internet address, but only the host does.
test('a guest is told that the host has ended the match, and who can see the internet address', async ({ page, browser }) => {
  await host(page);
  await expect(page.locator('#lobbyNote')).toContainText('The others can see your internet address');
  const mia = await guest(browser, page);
  await expect(mia.locator('.address')).toContainText('The host can see your internet address');
  await mia.click('#joinGo');
  await expect(mia.locator('#lobbyNote button')).toHaveAttribute('aria-label', 'The host can see your internet address');
  await mia.click('#openOptions');
  await page.click('#go');
  await mia.waitForFunction('game.mode === "play" && game.lobby.play.started');
  await page.evaluate('game.lobby.stop()');
  await expect(mia.locator('#options')).toBeHidden(); // it does not lie over the lobby after the match
  await expect(mia.locator('#ready')).toBeVisible();
  await expect(mia.locator('#toast')).toHaveText('The host has ended the match');
  await expect(page.locator('#toast')).not.toContainText('ended');
});

test('the options close the settings, which would lie over them', async ({ page }) => {
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('#lobby [data-panel=settings]');
  await expect(page.locator('#settings')).toBeVisible();
  await page.click('#openOptions');
  await expect(page.locator('#settings')).toBeHidden();
  await expect(page.locator('.stage > .mouth')).toBeFocused();
});

// Bug (2026-12-29): the Tab key went on to buttons that were under the open list, after the arenas to nearly all of them.
test('the Tab key never reaches what lies under the open drawer or behind the wall', async ({ page }) => {
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('#openOptions');
  /** Whether each place that the Tab key reaches can be seen, on one way round. */
  const walk = async (): Promise<string[]> => {
    const seen: string[] = [];
    for (let i = 0; i < 60; i++) {
      await page.keyboard.press('Tab');
      const [id, hidden] = await page.evaluate<[string, boolean]>(`(() => {
        const at = document.activeElement, shown = at.closest('label, button, .count') ?? at, { left, top, width, height } = shown.getBoundingClientRect(), hit = document.elementFromPoint(left + width / 2, top + height / 2);
        return [at.id || at.className || [at.closest('.option')?.id, at.getAttribute('aria-label')].join(' ').trim() || at.tagName, at !== document.body && !shown.contains(hit)];
      })()`);
      expect(hidden, `${id} is covered`).toBe(false);
      if (seen.includes(id)) break;
      if (id !== 'BODY') seen.push(id);
    }
    return seen;
  };
  await page.focus('.handle');
  await page.keyboard.press('Enter');
  await expect(page.locator('.handle')).toHaveAttribute('aria-expanded', 'true');
  const drawer = await walk();
  expect(drawer).toContain('opt-gravity');
  expect(drawer).not.toContain('pickArenas');
  await page.focus('#opt-gravity');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  await expect(page.locator('.drawer')).toBeHidden();
  await expect(page.locator('.handle')).toBeFocused();
  expect(await page.evaluate('game.lobby.options')).toEqual({ gravity: 90 });
  // Of the photos only one is on the way, the arrows go to the others.
  await page.focus('#pickArenas');
  await page.keyboard.press('Enter');
  const wall = await walk();
  expect(wall.filter((id) => id.startsWith('arena-')).length).toBe(1);
  expect(wall).not.toContain('opt-rounds');
  await page.keyboard.press('Escape');
  await expect(page.locator('#pickArenas')).toBeFocused();
});

// Bug (2026-12-29): on French keyboards the keys 1 2 3 give & e-acute " without Shift, and took no card.
test('the keys 1 2 3 take a card by their place, and the number block by its digits', async ({ page }) => {
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.evaluate('game.lobby.setOptions({ startCards: 3 }); game.lobby.start()');
  const press = async (key: string, code: string, before: number): Promise<unknown> => {
    await page.waitForFunction(`game.match.phase === "pick" && game.match.opened === ${before} && game.match.picks[0].chosen === null && game.match.phaseT > 0.4`);
    return page.evaluate(`dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', code: '${code}' })); game.match.picks[0].chosen`);
  };
  expect(await press('ArrowDown', 'Numpad2', 0), 'without Num Lock').toBe(null);
  expect(await press('\u00e9', 'Digit2', 0)).toBe(1);
  expect(await press('3', 'Numpad3', 1)).toBe(2);
  expect(await press('1', 'Digit1', 2)).toBe(0);
});

test('the button of the options is yellow when something is different beside the mode, and the pause says what is played', async ({ page }) => {
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('button:has-text("Hockey")');
  await expect(page.locator('#openOptions')).not.toHaveClass(/new/);
  await page.evaluate(`game.lobby.setOptions({ ...game.lobby.options, arenas: ['Ring'] })`);
  await expect(page.locator('#openOptions')).toHaveClass(/new/);
  await page.click('#go');
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await expect(page.locator('#pauseInfo')).toHaveText('HockeyRingIce');
});

test('a new list of players does not move a slider that somebody is dragging', async ({ page }) => {
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('#openOptions');
  await page.click('.handle');
  await page.evaluate(`{ const e = document.querySelector('#opt-health'); e.value = '150'; e.dispatchEvent(new Event('input')); game.lobby.addBot(0); }`);
  await expect(page.locator('.jaw li:not(.free)')).toHaveCount(3);
  await expect(page.locator('#opt-health')).toHaveValue('150');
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
