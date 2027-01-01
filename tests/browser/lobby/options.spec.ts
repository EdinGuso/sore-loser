// The options of the host and the wall with the photos of the arenas.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { ARENAS, fits } from '../../../src/sim/arenas/arenas.ts';
import { FUN_IDS } from '../../../src/sim/rules.ts';
import { guest, host, nextList, open } from '../page.ts';

// A window that a test opens itself stays open until the last test, and its game goes on and slows down all the others.
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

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
