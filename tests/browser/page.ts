import { expect } from '@playwright/test';
import type { Browser, Page } from '@playwright/test';

const watched = new WeakSet<Page>();

/** Collects what the browser reports as an error. Call it first: `openFrozen` and `fight` draw pictures only for pages that are watched. */
export function watch(...pages: Page[]): string[] {
  const errors: string[] = [];
  for (const page of pages) {
    watched.add(page);
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  }
  return errors;
}

/** Opens a page of the development build. "intro=0" in the path leaves out the arenas before the fights. Software graphics need 0.1 s or more for a picture, so
 *  none is drawn, from the first moment on and also after a reload. With `nth` every so many, and the first one of each screen and phase: some are over before that.
 *  Friends play in real time. So that nobody waits long for them, all that is around a fight (countdown, its end, bots choosing and cards shown) takes a fifth there. */
export async function open(page: Page, path: string, nth = 0): Promise<void> {
  await page.addInitScript(`{
    let game, n = 0;
    Object.defineProperty(window, 'game', { configurable: true, get: () => game, set: (g) => {
      game = g;
      if (${path.includes('peer=')}) for (const [k, s] of Object.entries(g.ROUND)) g.ROUND[k] = k === 'botPick' ? s.map((x) => x / 5) : s / 5;
      const { composer } = g.view, draw = composer.render.bind(composer), seen = new Set();
      composer.render = (dt) => {
        const at = g.mode + g.match.phase;
        if (!${nth} || (++n % ${nth} && seen.has(at))) return;
        seen.add(at);
        draw(dt);
      };
    } });
  }`);
  await page.goto(path);
}

/** Opens the game with a clock that only moves in `until` and `runFor`, and always the same random numbers. Pictures take most of the time of such a test,
 *  and a mistake in one only shows as an error. So without `watch` none is drawn. */
export async function openFrozen(page: Page, path = '/?intro=0'): Promise<void> {
  await page.clock.install({ time: 0 });
  await open(page, path, watched.has(page) ? 600 : 0);
  await page.clock.pauseAt(3_600_000);
  await page.evaluate(() => {
    let x = 7;
    Math.random = () => (x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  });
}

/** Lets the game run until the condition holds, at most the given number of game seconds. */
export async function until(page: Page, condition: string, seconds: number, step = 0.1): Promise<void> {
  for (let t = 0; t < seconds && !(await page.evaluate(condition)); t += step) await page.clock.runFor(1000 * step);
  expect(await page.evaluate(condition), `${condition} within ${seconds} game seconds`).toBe(true);
}

/** From the start screen through the lobby into a match. */
export async function play(page: Page): Promise<void> {
  await page.click('#play');
  await page.click('#go');
}

/** From the start screen into Anger Management, without the training. */
export async function shoot(page: Page): Promise<void> {
  await page.click('#toRange');
  if (await page.isVisible('#sure')) await page.click('#sureYes'); // only the first time
}

/** No movement on the card pick. Animations of the page run in real time, also while its clock stands still. */
export const still = (page: Page): Promise<unknown> => page.evaluate(`{
  const sheet = new CSSStyleSheet(); // the page allows no styles but its own, except made like this
  sheet.replaceSync('#pick * { animation: none !important; transition: none !important; }');
  document.adoptedStyleSheets.push(sheet);
}`);

/** Opens a match with a clock that stands still, in its first fight. */
export async function fight(page: Page, path?: string): Promise<void> {
  await openFrozen(page, path);
  await play(page);
  await until(page, 'game.match.phase === "fight"', 5);
}

/** Opens a game as host. The lobby then gets a fresh list of players every 2 seconds. */
export async function host(page: Page): Promise<void> {
  await open(page, '/?intro=0&peer=9199');
  await page.click('#play');
  await page.click('#invite');
  await expect(page.locator('#link')).toHaveValue(/#join=/);
}

/** Another window with the link of this host. It has not joined yet. */
export async function guest(browser: Browser, of: Page, extra = ''): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await open(page, `/?intro=0&peer=9199${extra}${new URL(await of.inputValue('#link')).hash}`);
  return page;
}

/** Everybody has these cards to choose from. Whoever is in `open` still thinks, the others have taken the first one. */
export const deal = (page: Page, offers: string[][], open: number[]): Promise<void> => page.evaluate(`{
  const m = game.match, open = ${JSON.stringify(open)};
  m.load({ ...m.save(), phase: 'pick', phaseT: 0.5, fight: m.fight + 1, bullets: [], picks: ${JSON.stringify(offers)}.map((offer, id) => ({ id, offer, box: ['mag', 'hang'], fallback: 0, chosen: open.includes(id) ? null : 0 })) });
}`);
export const EIGHT = [['big', 'tank', 'one'], ...['box', 'orbs', 'one', 'cheque', 'change', 'mark', 'sniper'].map((id) => [id, 'big', 'boom'])];

/** Waits until the list of players has arrived again. */
export const nextList = (page: Page): Promise<unknown> => page.evaluate(`new Promise((ok) => {
  const { lobby } = game, changed = lobby.changed.bind(lobby);
  lobby.changed = () => { changed(); lobby.changed = changed; ok(true); };
})`);
