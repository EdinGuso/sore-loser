// The content policy of the published page, made in vite.config.ts.
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { shoot } from './page.ts';

test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

const PUBLISHED = 'http://127.0.0.1:5198/';

/** What the browser refuses to load, run or contact from now on, also on the next pages. */
async function refused(page: Page): Promise<string[]> {
  const all: string[] = [];
  await page.exposeFunction('refuse', (what: string) => { all.push(what); });
  await page.addInitScript(`addEventListener('securitypolicyviolation', (e) => refuse(e.effectiveDirective + ' ' + e.blockedURI))`);
  return all;
}

test('the published page may do everything that the game does', { tag: '@others' }, async ({ page }) => {
  const all = await refused(page), down = 'The connection service could not be reached. Try again in a moment.'; // no test reaches the real one
  await Promise.all([page.waitForEvent('worker'), page.goto(PUBLISHED + '#join=bcdfgh')]); // the worker makes the sounds
  await page.click('#joinGo');
  await expect(page.locator('#messageText')).toHaveText(down);
  await page.click('#messageBack');
  await page.click('#play');
  await page.click('#openOptions');
  await expect.poll(() => page.evaluate(`[...document.querySelectorAll('.shelf img')].filter((i) => i.naturalWidth > 0).length`)).toBe(3);
  await page.click('.stage > .mouth');
  await page.click('#invite');
  await expect(page.locator('#toast')).toContainText('Inviting did not work');
  await page.click('#go');
  await expect(page.locator('#intro')).toBeVisible();
  await Promise.all([page.waitForEvent('download'), page.keyboard.press('F8')]);
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.click('#quit');
  await shoot(page);
  await expect(page.locator('#range')).toBeVisible();
  expect(all).toEqual([]);
});

test('the published page runs no foreign script and contacts no foreign address', { tag: '@others' }, async ({ page }) => {
  const all = await refused(page), other = 'http://127.0.0.1:9199/'; // it runs and lets every page ask it
  await page.goto(PUBLISHED);
  const ran = await page.evaluate(`(async () => {
    const add = (what) => document.head.append(Object.assign(document.createElement('script'), what));
    add({ src: '${other}' });
    add({ textContent: 'window.foreign = true' });
    document.body.insertAdjacentHTML('beforeend', '<img src="data:," onerror="window.foreign = true">');
    const answer = await fetch('${other}').then(() => 'answered', () => 'refused');
    return [answer, 'foreign' in window];
  })()`);
  expect(ran).toEqual(['refused', false]);
  await expect.poll(() => [...all].sort()).toEqual([`connect-src ${other}`, 'script-src-attr inline', `script-src-elem ${other}`, 'script-src-elem inline']);
  // Only the tests have a service on this computer.
  expect(await page.locator('meta[http-equiv=Content-Security-Policy]').getAttribute('content')).not.toContain('127.0.0.1');
});
