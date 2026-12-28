import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Opens a game as host. The lobby then gets a fresh list of players every 2 seconds. */
async function host(page: Page): Promise<void> {
  await page.goto('/?peer=9199');
  // Software graphics are slow, and the picture does not matter here.
  await page.evaluate('game.view.composer.render = () => {}');
  await page.click('#invite');
  await expect(page.locator('#link')).toHaveValue(/#join=/);
}
/** Waits until the list of players has arrived again. */
const nextList = (page: Page): Promise<unknown> => page.evaluate(`new Promise((ok) => {
  const { lobby } = game, changed = lobby.changed.bind(lobby);
  lobby.changed = () => { changed(); lobby.changed = changed; ok(true); };
})`);

// Bug (2026-12-28): the list that arrives every 2 seconds replaced a number while it was typed and a slider while it was dragged.
test('a new list of players does not disturb the options', async ({ page }) => {
  await host(page);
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

// Bug (2026-12-28): the same list replaced all buttons, so a click that was just happening was lost.
test('a new list of players does not swallow a click', async ({ page }) => {
  await host(page);
  await page.hover('#bot-0');
  await page.mouse.down();
  await nextList(page);
  await page.mouse.up();
  await expect(page.locator('#team0 li:not(.free)')).toHaveCount(2);
});
