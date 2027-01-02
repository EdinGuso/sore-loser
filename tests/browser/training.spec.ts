import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { openFrozen, shoot, watch } from './page.ts';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

/** As if this had happened in the next step. That people can do it with their keys is checked in tests/match/training.test.ts. */
const happens = async (page: Page, ...events: object[]): Promise<void> => {
  await page.evaluate(`game.match.events.push(...${JSON.stringify(events.map((e) => ({ id: 0, pos: { x: 0, y: 0, z: 0 }, dir: { x: 0, y: 0, z: 0 }, by: 0, damage: 1, key: '', ...e })))})`);
  await page.clock.runFor(100);
};
const NEXT = 700;

test('the training: signs with ticks, the card pick, and back to the normal range', async ({ page }) => {
  const errors = watch(page), signs = page.locator('#training .task strong'), done = page.locator('#training .done strong'), papers = page.locator('#range .receipt').first();
  await openFrozen(page);
  await shoot(page);
  await page.clock.runFor(100);
  await page.keyboard.press('t');
  await page.clock.runFor(100);
  await expect(signs).toHaveText(['RUN AROUND', 'JUMP AGAIN MID-AIR', 'STEP ON THE PAD']);
  for (const e of ['#range .receipt', '#dps', '#rangeWay']) await expect(page.locator(e).first()).toBeHidden();
  await expect(page.locator('#trainingArrow svg')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('#shelf'), 'the drawer stays closed').toBeHidden();
  await happens(page, { type: 'doubleJump' });
  await expect(done).toHaveText(['JUMP AGAIN MID-AIR']);

  // In the other language everything is drawn anew, and the progress stays.
  await page.evaluate('dispatchEvent(new Event("blur"))');
  await page.click('#pause [data-panel=settings]');
  await page.click('#languages [lang=tr]');
  await page.keyboard.press('Escape');
  await page.click('#resume');
  await page.clock.runFor(100);
  await expect(done).toHaveText(['HAVADA BİR DAHA ZIPLA']);
  await page.evaluate('dispatchEvent(new Event("blur"))');
  await page.click('#pause [data-panel=settings]');
  await page.click('#languages [lang=en]');
  await page.keyboard.press('Escape');
  await page.click('#resume');

  await page.keyboard.down('w');
  await page.clock.runFor(700);
  await page.keyboard.up('w');
  await happens(page, { type: 'pad' });
  await page.evaluate('game.match.moveTo(game.match.players[0], { x: 0, y: 0, z: 10 })');
  await page.clock.runFor(NEXT);
  await expect(signs).toHaveText(['HIT A DUMMY', 'FAR ONE: AIM HIGHER']);
  await page.evaluate('game.match.moveTo(game.match.players[0], { x: 5, y: 0, z: 0 })');
  await page.clock.runFor(100);
  await expect(signs, 'nobody has to hit it from too near first').toHaveText(['HIT A DUMMY', 'FURTHER BACK']);
  await page.evaluate('game.match.flown = 10');
  await happens(page, { type: 'hit', id: 1 }, { type: 'hit', id: 4 });
  await expect(signs).toHaveText(['HIT A DUMMY', 'FURTHER BACK']);
  await expect(page.locator('#trainingArrow svg'), 'back from what').toBeVisible();
  await page.evaluate('game.match.flown = 22');
  await happens(page, { type: 'hit', id: 4 });
  await page.clock.runFor(NEXT);
  await expect(signs).toHaveText(['STAND ON THE MAT']);
  await page.evaluate('game.match.moveTo(game.match.players[0], { x: 5.5, y: 0, z: 4.5 })');
  await page.clock.runFor(100);
  await expect(signs).toHaveText(['BLOCK THE BULLET']);
  await happens(page, { type: 'reflect' });
  await page.clock.runFor(NEXT);

  await expect(page.locator('#offer .ticket')).toHaveCount(3);
  await expect(page.locator('#pickInfo')).toContainText('PICK A CARD');
  await expect(page.locator('#pickInfo')).not.toContainText('Starting cards');
  await expect(page.locator('#pickTime')).toBeEmpty();
  await expect(page.locator('#range')).toBeHidden();
  await expect(page.locator('#hits'), 'the number of the bullet that was sent back').toHaveCSS('visibility', 'hidden');
  await page.clock.runFor(30_000);
  await page.keyboard.press('Escape'); // the pause, and the cards are still there afterwards
  await page.click('#resume');
  await page.clock.runFor(100);
  await page.keyboard.press('2');
  await page.clock.runFor(1000);
  await expect(page.locator('#board .ticket')).toHaveCount(1);
  await expect(page.locator('#board .name b'), 'an empty plate for a name').toBeHidden();
  await page.clock.runFor(1000);
  await expect(page.locator('#pick')).toBeHidden();
  await expect(signs).toHaveText(['NOW HIT A DUMMY']);
  await expect(page.locator('#hits')).toHaveCSS('visibility', 'visible');
  await expect(papers).toBeVisible();
  await expect(page.locator('#rangeOwn .mini')).toHaveCount(1);
  await expect(page.locator('#rangeWay')).toBeHidden();
  await happens(page, { type: 'hit', id: 1 });
  await page.clock.runFor(NEXT);
  await expect(page.locator('#training')).toHaveText('DONE');
  await page.evaluate('document.querySelector("#training .end").dataset.first = ""');
  await page.clock.runFor(200);
  await expect(page.locator('#training .end'), 'written once, or its animation begins again with every picture').toHaveAttribute('data-first', '');
  await expect(page.locator('#rangeWay')).toBeVisible();
  await page.clock.runFor(3200);
  await expect(page.locator('#training')).toBeEmpty();
  await expect(page.locator('#trainingArrow svg')).toBeHidden();
  await page.keyboard.press('Tab');
  await expect(page.locator('#shelf')).toBeVisible();
  // Not new any more.
  await page.evaluate('dispatchEvent(new Event("blur"))');
  await page.click('#quit');
  await expect(page.locator('#toRange')).toBeVisible();
  await expect(page.locator('#newHere')).toBeHidden();
  expect(errors).toEqual([]);
});

// Ended in the card pick, which closes only when the match goes on.
test('a training that ends in the card pick leaves nothing on the screen', async ({ page }) => {
  await openFrozen(page);
  await shoot(page);
  await page.clock.runFor(100);
  await page.keyboard.press('t');
  await page.evaluate('game.match.offer()');
  await page.clock.runFor(100);
  await expect(page.locator('#pick')).toBeVisible();
  await page.keyboard.press('t');
  await page.clock.runFor(100);
  await expect(page.locator('#pick')).toBeHidden();
  await expect(page.locator('#training')).toBeEmpty();
  await expect(page.locator('#dps')).toBeVisible();
  expect(await page.evaluate('game.match.phase')).toBe('fight');
});
