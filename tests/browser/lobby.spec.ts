import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ARENAS } from '../../src/sim/arenas.ts';
import { CARDS } from '../../src/sim/cards.ts';
import type { CardId } from '../../src/sim/cards.ts';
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
  await page.click('#tile-rounds');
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

// Bug (2026-12-29): with 46 arenas the open list lay over the OK button.
test('the list of arenas leaves room for the OK button, also with 46 of them', async ({ page }) => {
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('#openOptions');
  await page.click('#tile-arenas');
  for (const [width, height] of [[1366, 768], [1024, 640]]) {
    await page.setViewportSize({ width, height });
    // The page hears about its new size a little later.
    await expect.poll(() => page.evaluate(`{
      const list = document.querySelector('.arenaList');
      while (list.children.length < 46) list.append(list.children[0].cloneNode(true));
      document.querySelector('.arenas').getBoundingClientRect().bottom - document.querySelector('#options > .mouth').getBoundingClientRect().top;
    }`)).toBeLessThan(0);
  }
});

// Bug (2026-12-29): the group Calm says that nothing moves, but Laundry Day was in it, where a gust lifts the sheets again and again.
test('Laundry Day is not calm but wild', async ({ page }) => {
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('#openOptions');
  await page.click('#tile-arenas');
  const chosen = async (group: string): Promise<string[]> => { await page.click(`.sets label:has-text("${group}")`); return page.locator('.arenaList label:has(input:checked)').allTextContents(); };
  const calm = await chosen('Calm'), wild = await chosen('Wild');
  expect(calm).toContain('Crossing');
  expect(calm).not.toContain('Laundry Day');
  expect(wild).toContain('Laundry Day');
  expect(calm.length + wild.length).toBe(await page.locator('.arenaList label').count());
});

// Bug (2026-12-30): pointing at the chosen word made it as yellow as the paper behind it.
test('the chosen word in the options can be read while the mouse is on it', async ({ page }) => {
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('#openOptions');
  for (const tile of ['arenas', 'bots', 'speed']) {
    await page.click(`#tile-${tile}`);
    await page.hover('.pop:not([hidden]) .choices label:has(:checked)');
    expect(await page.evaluate(`(({ color, backgroundColor }) => [color, backgroundColor])(getComputedStyle(document.querySelector('.pop:not([hidden]) label:hover :checked + span')))`), tile).toEqual(['rgb(27, 18, 12)', 'rgb(255, 221, 31)']);
  }
});

// The groups Small and Large are gone, but browsers still remember what was chosen with them.
test('arenas that were chosen with a group that is gone stay chosen', async ({ page }) => {
  const small = ARENAS.filter((a) => a.fits[1] <= 2 || a.large).map((a) => a.name);
  await page.addInitScript((s) => localStorage.setItem('sore-loser', s), JSON.stringify({ options: { arenas: small } }));
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('#openOptions');
  await expect(page.locator('#tile-arenas b')).toHaveText(`${small.length} of ${ARENAS.length}`);
  await page.click('#tile-arenas');
  await expect(page.locator('.sets :checked')).toHaveCount(0);
  await expect(page.locator('.arenaList :checked')).toHaveCount(small.length);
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
  await expect(mia.locator('#toast')).toContainText('The host changed: rounds');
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

// Bugs (2026-12-29): when the host ended the match, guests were in the lobby in the middle of a fight without a word. And they read
// that "the others" see their internet address, but only the host does.
test('a guest is told that the host has ended the match, and who can see the internet address', async ({ page, browser }) => {
  await host(page);
  await expect(page.locator('#lobbyNote')).toContainText('The others can see your internet address');
  const mia = await guest(browser, page);
  await expect(mia.locator('.address')).toContainText('The host can see your internet address');
  await mia.click('#joinGo');
  await expect(mia.locator('#lobbyNote button')).toHaveAttribute('aria-label', 'The host can see your internet address');
  await page.click('#go');
  await mia.waitForFunction('game.mode === "play" && game.lobby.play.started');
  await page.evaluate('game.lobby.stop()');
  await expect(mia.locator('#ready')).toBeVisible();
  await expect(mia.locator('#toast')).toHaveText('The host has ended the match');
  await expect(page.locator('#toast')).not.toContainText('ended');
});

// Bug (2026-12-29): the Tab key went on to buttons that were under the open list, after the arenas to nearly all of them.
test('an open list in the options closes when the Tab key leaves it, and the mouse still works', async ({ page }) => {
  await open(page, '/?intro=0');
  await page.click('#play');
  await page.click('#openOptions');
  const list = page.locator('.pop:visible');
  await page.focus('#tile-gravity');
  await page.keyboard.press('Enter');
  await expect(list).toHaveCount(1);
  await page.keyboard.press('ArrowLeft');
  await expect(list).toHaveCount(1);
  await page.keyboard.press('Tab');
  await expect(page.locator('#tile-fallDamage')).toBeFocused();
  await expect(list).toHaveCount(0);
  await expect(page.locator('#tile-gravity')).toHaveAttribute('aria-expanded', 'false');
  // From one list to the next, a choice, and the same button twice.
  await page.click('#tile-health');
  await page.click('#tile-fallDamage');
  await expect(list).toHaveAttribute('aria-label', 'falling costs');
  await page.click('label:has(#opt-fallDamage-0)');
  await expect(list).toHaveCount(0);
  expect(await page.evaluate('game.lobby.options')).toEqual({ gravity: 90, fallDamage: 0 });
  for (const n of [1, 0]) { await page.click('#tile-health'); await expect(list).toHaveCount(n); }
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
