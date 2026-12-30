import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { CARDS } from '../../src/sim/cards.ts';
import type { CardId } from '../../src/sim/cards.ts';

/** Opens a game as host. The lobby then gets a fresh list of players every 2 seconds. */
async function host(page: Page): Promise<void> {
  await page.goto('/?intro=0&peer=9199');
  // Software graphics are slow, and the picture does not matter here.
  await page.evaluate('game.view.composer.render = () => {}');
  await page.click('#play');
  await page.click('#invite');
  await expect(page.locator('#link')).toHaveValue(/#join=/);
}
/** Waits until the list of players has arrived again. */
const nextList = (page: Page): Promise<unknown> => page.evaluate(`new Promise((ok) => {
  const { lobby } = game, changed = lobby.changed.bind(lobby);
  lobby.changed = () => { changed(); lobby.changed = changed; ok(true); };
})`);

test('a lobby is only on this PC until somebody is invited, and stays when that does not work', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (r) => { if (new URL(r.url()).port !== '5199') asked.push(r.url()); });
  await page.routeWebSocket(/./, (socket) => { asked.push(socket.url()); void socket.close(); }); // so that inviting fails at once
  await page.goto('/?peer=9');
  await page.click('#play');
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
  await page.goto('/?intro=0');
  await page.click('#play');
  await page.click('#openOptions');
  await page.click('#tile-arenas');
  for (const [width, height] of [[1366, 768], [1024, 640]]) {
    await page.setViewportSize({ width, height });
    const [end, ok] = await page.evaluate<number[]>(`{
      const list = document.querySelector('.arenaList');
      while (list.children.length < 46) list.append(list.children[0].cloneNode(true));
      [document.querySelector('.arenas').getBoundingClientRect().bottom, document.querySelector('#options > .mouth').getBoundingClientRect().top];
    }`);
    expect(end).toBeLessThan(ok);
  }
});

// Bug (2026-12-29): the group Calm says that nothing moves, but Laundry Day was in it, where a gust lifts the sheets again and again.
test('Laundry Day is not calm but wild', async ({ page }) => {
  await page.goto('/?intro=0');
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
  // Bug (2026-12-30): GO covered what the host reads, before and after somebody has joined. And it must not push the note beside it into two lines.
  const besideGo = async (): Promise<void> => {
    await page.hover('#go');
    await page.waitForTimeout(300); // it grows
    const [text, go] = await page.evaluate<number[]>(`[document.querySelector('#lobbyText').getBoundingClientRect().right, document.querySelector('#go').getBoundingClientRect().left]`);
    expect(text).toBeLessThan(go);
  };
  await expect(page.locator('#lobbyText')).toContainText('Keep this page open');
  await besideGo();
  expect(await page.evaluate(`document.querySelector('#lobbyNote').getBoundingClientRect().height / document.querySelector('#lobbyText').getBoundingClientRect().height`)).toBeLessThan(0.6);
  await page.click('button:has-text("Sniper")');
  const mia = await (await browser.newContext()).newPage(), code = (await page.locator('#roomCode').textContent())!;
  await mia.goto('/?intro=0&peer=9199');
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
  // Bugs (2026-12-30): GO covered "1 not ready", and with more than four changes a long name of an arena ran into the "+3".
  await expect(page.locator('#lobbyText')).toHaveText('1 not ready');
  await besideGo();
  await page.evaluate(`game.lobby.setOptions({ rounds: 1, fights: 1, health: 150, arenas: ['Bad Neighbours'], quality: 1, gravity: 60 })`);
  await expect(mia.locator('.change.more')).toHaveText('+3');
  await expect(mia.locator('.change b').last()).toHaveText('Bad Neighbours');
  const [name, more] = await mia.evaluate<number[]>(`[[...document.querySelectorAll('.change b')].at(-1).getBoundingClientRect().right, document.querySelector('.change.more').getBoundingClientRect().left]`);
  expect(name).toBeLessThan(more);
  // Four wide ones: the button for all options went below READY.
  await page.evaluate(`game.lobby.setOptions({ arenas: ['Bad Neighbours'], fun: ['rubber'], health: 150, bulletSpeed: 200 })`);
  await expect(mia.locator('.change')).toHaveCount(4);
  await expect(mia.locator('.change.more')).toHaveCount(0);
  const [button, ready] = await mia.evaluate<number[]>(`[document.querySelector('#openOptions').getBoundingClientRect().right, document.querySelector('#ready').getBoundingClientRect().left]`);
  expect(button).toBeLessThan(ready);
  await mia.click('#leave');
  expect(await mia.evaluate('location.hash')).toBe('');
});

// Bug (2026-12-28): until the first message of a match, a guest has a made-up match. Its cards and the name of its arena
// stayed on the screen, so the guest chose from cards that were not there.
test('a guest sees the real cards from the start', async ({ page, browser }) => {
  const mia = await (await browser.newContext()).newPage();
  await host(page);
  await page.evaluate('game.lobby.setOptions({ startCards: 1 })');
  await mia.goto('/?intro=0&peer=9199&lag=200' + new URL(await page.inputValue('#link')).hash);
  await mia.evaluate('game.view.composer.render = () => {}');
  await mia.click('#joinGo');
  await mia.click('#ready');
  await page.click('#go');
  await mia.waitForFunction('game.match.picks.length === 2 && game.match.phaseT > 0.5');
  const names = await mia.evaluate<string[]>(`[...document.querySelectorAll('#offer .ticket strong')].map((e) => e.textContent)`);
  const offer = await page.evaluate<string[]>('game.match.picks.find((p) => p.id === 1).offer');
  expect(names).toEqual(offer.map((id) => CARDS[id as CardId].name));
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
  await mia.goto('/?peer=9199');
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
