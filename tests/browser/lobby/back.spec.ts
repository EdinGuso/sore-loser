// A guest who comes back gets the same place.
import { expect, test } from '@playwright/test';
import { host, open } from '../page.ts';

// A window that a test opens itself stays open until the last test, and its game goes on and slows down all the others.
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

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
