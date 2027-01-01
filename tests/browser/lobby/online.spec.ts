// A host and guests in several windows: a whole match, bad connections, and what each of them is told.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { hitRate } from '../../../src/sim/match/tally.ts';
import type { Row } from '../../../src/sim/match/tally.ts';
import { open, watch } from '../page.ts';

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
