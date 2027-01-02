// Edge and another browser play each other online, each of them once as the host. Run by playwright.config.ts beside this file.
import { expect, test } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';
import config from '../../playwright.config.ts';
import { guest, host, watch } from '../browser/page.ts';

let edge: Browser;
test.beforeAll(async ({ playwright }) => { edge = await playwright.chromium.launch({ ...config.use!.launchOptions, channel: 'msedge', headless: true }); });
test.afterAll(() => edge.close());
// As in the other files: a game in an open window would go on and slow down the next test.
test.afterEach(async ({ browser }) => { for (const c of [...browser.contexts(), ...edge.contexts()]) await c.close(); });

for (const edgeHosts of [true, false]) test(`${edgeHosts ? 'Edge hosts and this browser joins' : 'this browser hosts and Edge joins'}: both pick a card, move and shoot`, { tag: '@others' }, async ({ browser }) => {
  const plain = (page: Page): Promise<void> => page.context().grantPermissions(['microphone']); // see playwright.config.ts of the project
  const a = await (await (edgeHosts ? edge : browser).newContext()).newPage(), errors = watch(a);
  if (edgeHosts) await plain(a);
  await host(a);
  await a.evaluate('game.lobby.setOptions({ startCards: 1, arenas: ["Crossing"], timeLimit: 0 })');
  const b = await guest(edgeHosts ? browser : edge, a);
  errors.push(...watch(b));
  if (!edgeHosts) await plain(b);
  await b.click('#joinGo');
  await b.click('#ready');
  await a.click('#go');

  // Each takes a card with the mouse, and both browsers know both cards: the second one, without Mystery Box, which opens into two others.
  await b.waitForFunction('game.lobby.play?.started'); // until then a guest sees a match that it has made up
  for (const page of [a, b]) await page.waitForFunction('game.match.phase === "pick" && game.match.phaseT > 1.2');
  const offers = await a.evaluate<string[][]>('[0, 1].map((id) => game.match.picks.find((p) => p.id === id).offer)');
  const taken = offers.map((offer) => offer.filter((id) => id !== 'box')[1]);
  for (const [id, page] of [a, b].entries()) await page.locator('#offer .ticket').nth(offers[id].indexOf(taken[id])).click();
  for (const page of [a, b]) {
    await page.waitForFunction('game.match.phase === "fight"');
    expect(await page.evaluate('game.match.players.map((p) => p.cards)')).toEqual(taken.map((card) => [card]));
  }

  await a.evaluate('for (const p of game.match.players) p.hp = 1e6');
  for (const [id, page, other] of [[0, a, b], [1, b, a]] as const) {
    const at = (p: Page): Promise<{ x: number; z: number }> => p.evaluate(`game.match.players[${id}].pos`), from = await at(other);
    await page.keyboard.down('KeyW');
    await expect.poll(async () => { const to = await at(other); return Math.hypot(to.x - from.x, to.z - from.z); }, 'the other browser sees the steps').toBeGreaterThan(1);
    await page.keyboard.up('KeyW');
    await page.mouse.move(320, 180);
    await page.mouse.down();
    await other.waitForFunction(`game.match.players[${id}].shots > 0`);
    await page.mouse.up();
  }
  expect(errors).toEqual([]);
});
