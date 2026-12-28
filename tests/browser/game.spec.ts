import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { replay } from '../../src/sim/recording.ts';
import type { Recording } from '../../src/sim/recording.ts';

/** Collects what the browser reports as an error. */
function watch(...pages: Page[]): string[] {
  const errors: string[] = [];
  for (const page of pages) {
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  }
  return errors;
}

/** Opens the development build. Software graphics need 0.1 s or more per picture, so only every 60th is drawn. */
async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.evaluate(`{
    const { composer } = game.view, draw = composer.render.bind(composer);
    let n = 0;
    composer.render = (dt) => { if (n++ % 60 === 0) draw(dt); };
  }`);
}

/** Opens the game with a clock that only moves in `until` and `runFor`, and always the same random numbers. */
async function openFrozen(page: Page, path: string): Promise<void> {
  await page.clock.install({ time: 0 });
  await open(page, path);
  await page.clock.pauseAt(3_600_000);
  await page.evaluate(() => {
    let x = 7;
    Math.random = () => (x = (x * 1103515245 + 12345) % 2 ** 31) / 2 ** 31;
  });
}

/** Lets the game run until the condition holds, at most the given number of game seconds. */
async function until(page: Page, condition: string, seconds: number): Promise<void> {
  for (let t = 0; t < seconds && !(await page.evaluate(condition)); t += 0.1) await page.clock.runFor(100);
  expect(await page.evaluate(condition), `${condition} within ${seconds} game seconds`).toBe(true);
}

test('a solo match runs to the end, replays exactly from its F8 file and can be played again', async ({ page }) => {
  const errors = watch(page);
  await openFrozen(page, '/?auto');
  await page.fill('#target-input', '2');
  await page.click('button[type=submit]');
  // Every step is compared, because each fight starts fresh and would hide a difference in the one before.
  await page.evaluate(`{
    const m = game.match, step = m.step.bind(m);
    window.steps = [];
    m.step = (cmds) => { step(cmds); steps.push(JSON.stringify(m.save())); };
  }`);
  await until(page, 'game.mode === "end"', 600);
  expect(Math.max(...await page.evaluate<number[]>('game.match.score'))).toBe(2);
  await expect(page.locator('#endScore')).toHaveText(/^Final score (2 : [01]|[01] : 2)$/);

  // Node plays the recording, so this also notices when the browser calculates differently.
  const [file] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('F8')]);
  const r = JSON.parse(gunzipSync(readFileSync(await file.path())).toString()) as Recording;
  const steps = await page.evaluate<string[]>('steps');
  expect(r.cmds.length).toBe(steps.length);
  let wrong = -1;
  const { exact } = replay(r, (m, i) => { if (wrong < 0 && JSON.stringify(m.save()) !== steps[i]) wrong = i; });
  expect(wrong, 'first step that Node plays differently').toBe(-1);
  expect(exact).toBe(true);

  await page.click('#rematch');
  await until(page, 'game.match.phase === "fight"', 5);
  expect(await page.evaluate('[game.mode, game.match.fight, ...game.match.score]')).toEqual(['play', 1, 0, 0]);
  expect(errors).toEqual([]);
});

test('keyboard and mouse reach the game', async ({ page }) => {
  const errors = watch(page);
  const me = <T>(field: string): Promise<T> => page.evaluate<T>(`game.match.players[0].${field}`);
  await openFrozen(page, '/');
  await page.click('button[type=submit]');
  await until(page, 'game.match.phase === "fight"', 5);

  const start = await me<{ x: number; z: number }>('pos');
  await page.keyboard.down('KeyW');
  await page.clock.runFor(500);
  await page.keyboard.up('KeyW');
  const end = await me<{ x: number; z: number }>('pos');
  expect(Math.hypot(end.x - start.x, end.z - start.z)).toBeGreaterThan(1); // in Crossing, a wall stops the player after 1.4 m

  // The clock stands still between down and up, so the click is always shorter than one step.
  await page.mouse.move(320, 180);
  await page.mouse.down();
  await page.mouse.up();
  await page.clock.runFor(1000);
  expect(await me('shots')).toBe(1);

  await page.keyboard.press('KeyE');
  await page.clock.runFor(50);
  expect(await me<number>('blockT')).toBeGreaterThan(0);

  await page.keyboard.press('KeyV');
  expect(await page.evaluate('game.view.firstPerson')).toBe(true);
  await page.keyboard.press('KeyV');
  expect(await page.evaluate('game.view.firstPerson')).toBe(false);
  expect(errors).toEqual([]);
});

// Bug (2026-12-28): the aim followed the shaking camera, so a hit or an explosion moved the player's shots.
test('screen shake does not move the aim', async ({ page }) => {
  await openFrozen(page, '/');
  await page.click('button[type=submit]');
  await until(page, 'game.match.phase === "fight"', 5);
  const look = (shake: number): Promise<{ aim: number[]; turn: number }> => page.evaluate(`{
    const { view, match } = game;
    view.fx.trauma = ${shake};
    view.render(match, 1, 0, 0, 0.3, false);
    ({ aim: Object.values(view.aimPoint(match)), turn: view.camera.rotation.y });
  }`);
  const calm = await look(0), shaken = await look(1);
  expect(Math.abs(shaken.turn - calm.turn), 'the test did not shake the camera').toBeGreaterThan(0.01);
  shaken.aim.forEach((x, i) => expect(x).toBeCloseTo(calm.aim[i], 6));
});

// Bug (2026-12-28): only the first 400 bullets were drawn. tests/bugs/invisible-bullets.test.ts counts how many can fly.
test('every bullet is drawn', async ({ page }) => {
  await openFrozen(page, '/');
  await page.click('button[type=submit]');
  await until(page, 'game.match.phase === "fight"', 5);
  await page.mouse.move(320, 180);
  await page.mouse.down();
  await until(page, 'game.match.bullets.length > 0', 1);
  const drawn = await page.evaluate(`{
    const { view, match } = game, [b] = match.bullets;
    match.bullets = Array.from({ length: 1200 }, (_, id) => ({ ...b, id }));
    view.render(match, 1, 0, 0, 0, false);
    view.bullets.count;
  }`);
  expect(drawn).toBe(1200);
});

test('four against four: names, watching a teammate after going down, and cards for the whole team', async ({ page }) => {
  const errors = watch(page), text = (id: string): Promise<string | null> => page.locator(id).textContent();
  await openFrozen(page, '/?auto&teams=4&fights=1');
  await page.click('button[type=submit]');
  await until(page, 'game.match.phase === "fight"', 5);
  expect(await page.evaluate('[game.match.players.length, game.view.chars.length]')).toEqual([8, 8]);
  await expect(page.locator('#mates > div')).toHaveCount(3);
  await page.clock.runFor(100);
  expect(await page.locator('.tag.mate:visible').count(), 'names over the heads of teammates').toBeGreaterThan(0);

  await page.evaluate('game.match.players[0].hp = 0.1');
  await until(page, '!game.match.players[0].alive', 60);
  const mate = 'game.match.players[game.view.watch]';
  // The text follows one picture after the view.
  await until(page, `game.view.watch !== 0 && ${mate}.team === 0 && ${mate}.alive && document.querySelector('#watching').textContent !== ''`, 3);
  expect(await text('#watching')).toMatch(/^Watching \w+ \| click for next$/);
  expect(await page.locator('#feed > div').count(), 'who shot whom').toBeGreaterThan(0);

  // The own team loses, so all four pick, each from their own cards.
  await page.evaluate('game.match.players.forEach((p) => { if (p.team === 0 && p.alive) p.hp = 0.1; })');
  await until(page, 'game.match.phase === "pick" || game.match.score[0] > 0', 120);
  expect(await page.evaluate('game.match.picks.map((p) => p.id)')).toEqual([0, 2, 4, 6]);
  await expect(page.locator('#pickOthers > div')).toHaveCount(3);
  await until(page, 'game.match.fight === 2', 10);
  expect(await page.evaluate('game.match.players.map((p) => p.cards.length)')).toEqual([1, 0, 1, 0, 1, 0, 1, 0]);
  expect(await page.evaluate('game.view.watch')).toBe(0);
  expect(errors).toEqual([]);
});

test('two browsers play an online match by invitation link', async ({ browser }) => {
  test.setTimeout(300_000); // runs in real time: usually about a minute, but bots can take far longer
  const host = await (await browser.newContext()).newPage(), guest = await (await browser.newContext()).newPage();
  const errors = watch(host, guest);
  await open(host, '/?auto&peer=9199&fights=1');
  await host.fill('#target-input', '2');
  await host.click('#invite');
  await expect(host.locator('#link')).toHaveValue(/#join=/);
  await open(guest, '/?auto&peer=9199' + new URL(await host.inputValue('#link')).hash);
  for (const page of [host, guest]) await page.click('#ready');
  for (const page of [host, guest]) await expect(page.locator('#endScore')).toBeVisible({ timeout: 240_000 });
  const score = await host.evaluate<number[]>('game.match.score');
  expect(Math.max(...score)).toBe(2);
  await expect(host.locator('#endScore')).toHaveText(`Final score ${score[0]} : ${score[1]}`);
  await expect(guest.locator('#endScore')).toHaveText(`Final score ${score[1]} : ${score[0]}`);
  await host.click('#toMenu');
  await expect(guest.locator('#lobbyText')).toHaveText('Your friend left the game.');
  expect(errors).toEqual([]);
});

test('the published version starts a match', async ({ page, request }) => {
  const errors = watch(page), address = 'http://127.0.0.1:5198/';
  await page.goto(address);
  await page.click('button[type=submit]');
  await page.waitForFunction('document.getElementById("banner").textContent.includes("FIGHT")');
  await expect(page.locator('#healthText')).toHaveText(/^\d+ \/ 100$/);
  expect(await page.evaluate('typeof window.game')).toBe('undefined');
  const script = await page.locator('script[type=module]').getAttribute('src');
  const code = await (await request.get(address + script)).text();
  expect(/get\(.peer.\)/.test(code), 'the "?peer" option is in the build').toBe(false);
  const licenses = await (await request.get(address + 'licenses.md')).text();
  for (const name of ['three', 'peerjs', 'eventemitter3']) expect(licenses).toContain(`## ${name} `);
  expect(errors).toEqual([]);
});
