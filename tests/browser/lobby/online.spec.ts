// A host and guests in several windows: a whole match, bad connections, and what each of them is told.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { hitRate } from '../../../src/sim/match/tally.ts';
import type { Row } from '../../../src/sim/match/tally.ts';
import { CARDS } from '../../../src/sim/cards/cards.ts';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { guest, host, nextList, open, watch } from '../page.ts';

// A window that a test opens itself stays open until the last test, and its game goes on and slows down all the others.
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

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
  // Until the first message comes, a guest has made up the match, and its cards too.
  await mia.evaluate(`{
    window.hands = new Set();
    new MutationObserver(() => { const hand = [...document.querySelectorAll('#offer .ticket strong')].map((e) => e.textContent).join(); if (hand) hands.add(hand); }).observe(document.getElementById('offer'), { childList: true, subtree: true });
    setInterval(() => { if (game.lobby?.play && !game.lobby.play.started && game.match.phase === 'pick') window.madeUp = game.match.picks.find((p) => p.id === game.lobby.play.me).offer; }, 10);
  }`);
  await mia.click('#joinGo');
  await mia.click('#ready');
  await page.click('#go');
  await mia.waitForFunction('game.match.picks.length === 2 && game.match.phaseT > 0.5');
  const names = await mia.evaluate<string[]>(`[...document.querySelectorAll('#offer .ticket strong')].map((e) => e.textContent)`);
  const offer = await page.evaluate<string[]>('game.match.picks.find((p) => p.id === 1).offer');
  expect(names).toEqual(offer.map((id) => CARDS[id as CardId].name));
  const madeUp = await mia.evaluate<string[] | undefined>('window.madeUp');
  expect(madeUp, 'it never had a match that it made up, so this test says nothing').toBeTruthy();
  expect(madeUp).not.toEqual(offer);
  expect(await mia.evaluate('[...hands]')).toEqual([names.join()]);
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
    // And in the list of everybody, at the right one.
    expect(await own.evaluate(`{
      const show = (on) => game.hud.showPlayers(game.match, ${id}, on), signs = (team) => document.querySelectorAll('#players .' + team + ' .stutter').length;
      show(true); const both = [signs('me'), signs('foe')]; show(false); both;
    }`)).toEqual([1, 0]);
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

// Bug (2027-01-02): nothing tried again when the connection service itself did not answer. A host then got no code, and a guest waited for nothing.
test('a host and a guest get through although the service never answers their first request', async ({ page, browser }) => {
  let silent = 0;
  await page.routeWebSocket(/9199/, (socket) => { if (silent++) socket.connectToServer(); });
  await host(page);
  expect(silent).toBe(2);
  const mia = await (await browser.newContext()).newPage();
  let asked = 0;
  await mia.route(/9199.*\/id/, (r) => { if (asked++) void r.continue(); });
  await open(mia, '/?intro=0&peer=9199' + new URL(await page.inputValue('#link')).hash);
  await mia.click('#joinGo');
  await expect(mia.locator('#ready')).toBeVisible({ timeout: 15_000 });
  expect(asked).toBe(2);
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
