// Sound, camera, pause, full screen, options and fonts.
import { expect, test } from '@playwright/test';
import { ARENAS, arenasFor } from '../../src/sim/arenas/arenas.ts';
import { JOBS } from '../../src/sound/bank.ts';
import { fight, openFrozen, play, until, watch } from './page.ts';

// A window that a test opens itself stays open until the last test, and its game goes on and slows down all the others.
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('sounds are made in the background, are never too many, and nothing plays while the sound is off', async ({ page }) => {
  const errors = watch(page);
  await openFrozen(page, '/?intro=0&auto&teams=4&fights=1');
  await expect.poll(() => page.evaluate('game.sound.shelf.size'), { timeout: 90_000 }).toBe(JOBS.length);
  await page.evaluate(`{
    const { mixer, music } = game.sound, play = mixer.play.bind(mixer), note = music.note.bind(music);
    window.heard = { sounds: 0, most: 0, notes: 0 };
    mixer.play = (...a) => { play(...a); heard.sounds++; heard.most = Math.max(heard.most, mixer.voices.filter((v) => v.kind !== 'clink').length); };
    music.note = (...a) => { note(...a); heard.notes++; };
  }`);
  await play(page);
  await until(page, 'heard.sounds > 100', 60);
  const { most } = await page.evaluate<{ most: number }>('heard');
  expect(most).toBeGreaterThan(0);
  expect(most).toBeLessThanOrEqual(24);
  await expect.poll(() => page.evaluate('heard.notes'), { message: 'music' }).toBeGreaterThan(0);

  await page.keyboard.press('KeyM');
  await page.clock.runFor(200);
  await expect.poll(() => page.evaluate('game.sound.ctx.state')).toBe('suspended');
  const before = await page.evaluate('({ ...heard })');
  await page.clock.runFor(3000);
  expect(await page.evaluate('heard')).toEqual(before);

  // The last round has the most confetti, although each round starts a bit calmer.
  await page.evaluate('game.match.score = [3, 3]');
  await until(page, 'game.match.phase === "countdown" && Math.max(...game.match.score) === 4', 120);
  await page.clock.runFor(100);
  expect(await page.evaluate('game.hud.heat')).toBe(1);
  expect(errors).toEqual([]);
});

test('the camera is chosen in the settings or with V, and is remembered', async ({ page }) => {
  const errors = watch(page), chosen = page.locator('#cameras [aria-pressed=true]'), inside = (): Promise<unknown> => page.evaluate('game.view.lens.firstPerson');
  await openFrozen(page);
  await page.click('#menu [data-panel=settings]');
  await expect(chosen).toHaveText('TPS');
  await page.click('#cameras button:has-text("FPS")');
  await expect(chosen).toHaveText('FPS');
  await page.reload();
  expect(await inside()).toBe(true);
  await play(page);
  await until(page, 'game.match.phase === "fight"', 5);
  expect(await inside()).toBe(true);
  await page.keyboard.press('KeyV');
  expect(await inside()).toBe(false);
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.click('#pause [data-panel=settings]');
  await expect(chosen).toHaveText('TPS');
  await page.reload();
  expect(await inside()).toBe(false);
  expect(errors).toEqual([]);
});

test('field of view and quality work at once from the pause, by keyboard, and are remembered', async ({ page }) => {
  const errors = watch(page), view = page.locator('#fov'), chosen = page.locator('#qualities [aria-pressed=true]');
  // How wide the picture is, its pixels from left to right, and those of the shadow.
  const seen = (): Promise<number[]> => page.evaluate('[game.view.camera.fov, game.view.composer.renderTarget2.width, game.view.world.sun.shadow.mapSize.x].map(Math.round)');
  await page.setViewportSize({ width: 1920, height: 1080 });
  await fight(page);
  expect(await seen()).toEqual([75, 1886, 1536]);
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.click('#pause [data-panel=settings]');
  await expect(view).toHaveValue('75');
  await expect(chosen).toHaveText('normal');
  await page.focus('#fov');
  for (let i = 0; i < 9; i++) await page.keyboard.press('ArrowRight');
  await page.clock.runFor(100);
  expect((await seen())[0]).toBe(90);
  await page.keyboard.press('Tab');
  await expect(page.locator('#qualities button').first()).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(chosen).toHaveText('low');
  await page.clock.runFor(100);
  expect(await seen()).toEqual([90, 1520, 768]);
  for (const key of ['Tab', 'Tab', 'Enter']) await page.keyboard.press(key);
  await expect(chosen).toHaveText('high');
  expect(await seen()).toEqual([90, 2880, 3072]);
  await page.evaluate('game.view.composer.render(0)'); // also when none was due: an error in the new picture would show here

  await page.reload();
  await page.click('#menu [data-panel=settings]');
  await expect(view).toHaveValue('90');
  await expect(chosen).toHaveText('high');
  await page.clock.runFor(100);
  expect(await seen()).toEqual([90, 2880, 3072]);
  await page.click('#qualities button:has-text("normal")');
  expect((await seen()).slice(1)).toEqual([1886, 1536]);
  // Low draws less in a small window too, and it is not black where a browser cannot draw into its 11 bits.
  await page.setViewportSize({ width: 1366, height: 768 });
  await expect.poll(async () => (await seen())[1]).toBe(1366);
  const bits = (can: boolean): Promise<unknown> => page.evaluate(`{
    const { extensions } = game.view.renderer, { has } = extensions;
    document.querySelector('[data-quality=normal]').click();
    extensions.has = (name) => ${can} && has(name);
    document.querySelector('[data-quality=low]').click();
    extensions.has = has;
    game.view.composer.renderTarget2.texture.type;
  }`);
  expect([await bits(true), await bits(false)]).toEqual([35899, 1016]); // 11 bits, and 16 as in normal
  expect((await seen())[1]).toBe(1093);
  // What somebody has written into the storage by hand does not count.
  await page.evaluate(`localStorage.setItem('sore-loser', JSON.stringify({ fov: 500, quality: 'toString' }))`);
  await page.reload();
  await page.clock.runFor(100);
  expect(await seen()).toEqual([90, 1366, 1536]);
  expect(errors).toEqual([]);
});

test('the settings fit into small windows, in both languages, also with a large crosshair', async ({ page }) => {
  await openFrozen(page);
  for (const language of ['en', 'tr']) for (const mode of ['menu', 'lobby', 'pause']) {
    await page.evaluate(`localStorage.setItem('sore-loser', JSON.stringify({ language: '${language}', crosshair: 150 }))`);
    await page.reload();
    if (mode === 'pause') {
      await play(page);
      await until(page, 'game.match.phase === "fight"', 5);
      await page.evaluate(`dispatchEvent(new Event('blur'))`);
    }
    if (mode === 'lobby') await page.click('#play');
    await page.click(`#${mode} [data-panel=settings]`);
    for (const [width, height] of [[1536, 864], [1024, 640], [800, 450], [600, 900], [1400, 400]]) {
      await page.setViewportSize({ width, height });
      // Everything in the panel lies in it, and the panel in the window. The page needs a moment to take the new size.
      await expect.poll(() => page.evaluate(`(() => {
        const panel = document.querySelector('#settings'), box = panel.getBoundingClientRect(), out = (r, a) => r.left < a.left - 1 || r.top < a.top - 1 || r.right > a.right + 1 || r.bottom > a.bottom + 1;
        return [...(out(box, { left: 0, top: 0, right: innerWidth, bottom: innerHeight }) ? ['panel'] : []), ...[...panel.querySelectorAll('*')].filter((e) => out(e.getBoundingClientRect(), box)).map((e) => e.id || e.textContent || e.tagName)];
      })()`), { message: `${language}, ${mode}, ${width} x ${height}` }).toEqual([]);
      // Bug (2027-01-01): with the rows closer together the two switches touched each other. The lower one is three buttons now.
      expect(await page.evaluate(`{ const [a, b] = ['#full', '[data-flashing]'].map((x) => document.querySelector(x).getBoundingClientRect()); (b.top - a.bottom) / a.height }`), 'room between the switches').toBeGreaterThan(0.15);
      if (mode === 'lobby') for (const below of ['#go', '#openOptions']) await page.click(below, { trial: true, timeout: 5000 }); // not under the panel
    }
    await page.setViewportSize({ width: 1280, height: 720 });
  }
});

test('the longer the pause, the more is drawn on the sleeping face, until it is finished', async ({ page }) => {
  // How many of the seven lines are there, and where the pen is.
  const lines = (): Promise<number> => page.evaluate(`[...document.querySelectorAll('#doodles path')].reduce((sum, p) => sum + 1 - Number(p.style.strokeDashoffset), 0)`), pen = (): Promise<string> => page.evaluate(`document.querySelector('#pen').innerHTML`);
  const pause = (): Promise<unknown> => page.evaluate(`dispatchEvent(new Event('blur'))`);
  const errors = watch(page);
  await fight(page);
  await pause();
  const seen: number[] = [];
  for (const s of [0.5, 5, 6, 6, 10]) { await page.clock.runFor(1000 * s); seen.push(await lines()); } // after 0.5, 5.5, 11.5, 17.5 and 27.5 seconds
  expect(seen).toEqual([0, 3, 4, 5, 7]);
  const done = await pen();
  await page.clock.runFor(10_000);
  expect([await lines(), await pen()]).toEqual([7, done]);
  // The next pause begins with a clean face.
  await page.click('#resume');
  await pause();
  await page.clock.runFor(100);
  expect(await lines()).toBe(0);
  // With calm effects nothing moves, so all of it is there at once.
  await page.click('#pause [data-panel=settings]');
  await page.click('[data-flashing="1"]');
  await page.clock.runFor(100);
  expect([await lines(), await pen()]).toEqual([7, done]);
  expect(errors).toEqual([]);
});

test('the pause has volume and mouse at once, and the button Settings has the rest', async ({ page }) => {
  await fight(page);
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.fill('#desk [data-of=volume]', '20');
  await page.click('#pause [data-panel=settings]');
  await expect(page.locator('#volume')).toHaveValue('20');
  await expect(page.locator('#desk [data-of=volume]')).toBeHidden(); // it would look out behind the panel
  await page.fill('#mouse', '150');
  await page.keyboard.press('Escape');
  await expect(page.locator('#settings')).toBeHidden();
  await expect(page.locator('#pause [data-panel=settings]')).toBeFocused();
  await expect(page.locator('#desk [data-of=mouse]')).toHaveValue('150');
  expect(await page.evaluate('game.mode')).toBe('paused');
  await page.keyboard.press('Escape');
  expect(await page.evaluate('game.mode')).toBe('play');
});

test('full screen ends with the Escape for a pause, and GO ON brings it back', async ({ page }) => {
  const errors = watch(page), full = (): Promise<unknown> => page.evaluate('!!document.fullscreenElement');
  await fight(page);
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.click('#pause [data-panel=settings]');
  await page.click('#full');
  await expect.poll(full).toBe(true);
  await page.click('#resume');
  await page.evaluate(`document.exitFullscreen().then(() => dispatchEvent(new Event('blur')))`);
  await expect(page.locator('#full')).toBeChecked(); // it only waits for GO ON
  await page.click('#resume');
  await expect.poll(full).toBe(true);
  // Bug (2026-12-31): the switch was off already, so nobody could say that it should stay off.
  await page.evaluate(`document.exitFullscreen().then(() => dispatchEvent(new Event('blur')))`);
  await expect.poll(full).toBe(false);
  await page.click('#pause [data-panel=settings]');
  await page.click('#full');
  await expect(page.locator('#full')).not.toBeChecked();
  await page.click('#resume');
  await page.waitForTimeout(500);
  expect(await full()).toBe(false);
  await page.evaluate('document.documentElement.requestFullscreen()');
  await expect.poll(full).toBe(true);
  // In the card pick Escape only ends full screen. There is no pause, so GO ON does not bring it back later.
  await page.evaluate('game.match.rules.fights = 1; for (const p of game.match.players) if (!p.team) game.match.hurt(p, 1e9, { x: 0, y: 1, z: 0 }, game.match.players[1])');
  await until(page, 'game.match.phase === "pick"', 8);
  await page.evaluate('document.exitFullscreen()');
  await expect(page.locator('#full')).not.toBeChecked();
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.click('#resume');
  await page.waitForTimeout(1500);
  expect(await full()).toBe(false);
  await page.evaluate('document.documentElement.requestFullscreen()');
  // Whoever switches it off means it.
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.clock.runFor(1000);
  await page.click('#pause [data-panel=settings]');
  await page.click('#full');
  await expect.poll(full).toBe(false);
  await page.click('#resume');
  await page.clock.runFor(100);
  expect(await full()).toBe(false);
  expect(errors).toEqual([]);
});

test('options, teams and personal settings take effect and are remembered', async ({ page }) => {
  const errors = watch(page), choose = (key: string, i: number): Promise<void> => page.click(`label:has(#opt-${key}-${i})`), more = (key: string): Promise<void> => page.click(`#set-${key} [aria-label="More"]`);
  await openFrozen(page);
  await page.fill('#name', '<b>Kim\u202e</b>');
  await page.click('[data-panel=settings]');
  await page.click('[data-flashing="1"]');
  await page.fill('#music', '40');
  // The crosshair beside the slider is as large as the one in the fight.
  const arm = (where: string): Promise<number> => page.evaluate(`document.querySelector('${where} i').getBoundingClientRect().height`), normal = await arm('.setting .cross');
  await page.fill('#crosshair', '150');
  const big = await arm('.setting .cross');
  expect(big / normal).toBeCloseTo(1.5, 1);
  await page.click('#play');
  await expect(page.locator('#team0 li').first()).toHaveAttribute('title', '<b>Kim</b>');
  await page.click('#fill-2');
  await page.click('button:has-text("Sniper")');
  await page.click('#openOptions');
  await page.dblclick('#set-rounds [aria-label="Fewer"]'); // fast clicks on the same button all count
  await more('rounds');
  await more('fights');
  await choose('fun', 1);
  await choose('arenas', 1);
  const calm = await page.evaluate<string[]>('game.lobby.options.arenas'), note = (size: number): string => `${arenasFor(size, calm).length} of ${calm.length} fit ${size}v${size}. The rest is left out.`;
  for (const where of ['.shelf', '.wall']) await expect(page.locator(`#options ${where} .note`)).toHaveText(note(2));
  // What lies behind the options cannot be reached with the keyboard.
  await page.focus('#go');
  await expect(page.locator('#go')).not.toBeFocused();
  // Escape closes the wall of photos first, then the page.
  await page.click('#pickArenas');
  await page.keyboard.press('Escape');
  await expect(page.locator('#options')).toBeVisible();
  await page.keyboard.press('Escape');
  await page.click('#fill-1');
  await expect(page.locator('#options .wall .note')).toHaveText(note(1));
  await page.click('#fill-2');
  await page.click('#openOptions');
  await choose('arenas', 0);
  await page.click('#pickArenas');
  const castles = `label:has(#arena-${ARENAS.findIndex((a) => a.name === 'Two Castles')})`;
  await page.click(castles);
  await expect(page.locator('#options .wall .note')).toHaveText('Not made for 2v2, but you can play there.');
  await page.click('label:has(#arena-1)');
  await page.click(castles);
  await page.click('.wall > .mouth');
  await choose('quality', 1);
  await more('startCards');
  await page.click('.handle');
  await choose('friendlyFire', 1);
  await page.focus('#opt-gravity');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Escape');
  const changed = await page.locator('.option.new').evaluateAll((tiles) => tiles.map((t) => t.getAttribute('aria-label')));
  expect(changed).toEqual(['rounds to win: 4', 'fights a round: 3', 'fun: Moon', 'cards: No yellow', 'starting cards: 1', 'arenas: Ring', 'bullet speed: 200%', 'gravity: 90%', 'falling costs: 15', 'friendly fire: On', 'help small team: Off'].map((t) => `${t}, changed`));
  // Bug (2026-12-30): the second click of a double click hit what had just appeared there: once it was GO, now it is a mode that throws the options away.
  const before = await page.evaluate('game.lobby.options');
  await page.dblclick('.stage > .mouth');
  await expect(page.locator('#options')).toBeHidden();
  expect(await page.evaluate('[game.mode, game.lobby.options]')).toEqual(['lobby', before]);
  // Whoever simply goes on clicking gets through: the browser counts on, but it is no double click any more.
  await page.clock.runFor(600);
  await page.hover('#go');
  await page.mouse.down({ clickCount: 3 });
  await page.mouse.up({ clickCount: 3 });
  expect(await page.evaluate('game.mode')).toBe('play');
  await page.clock.runFor(500);
  await expect(page.locator('#pickInfo')).toContainText('1 / 1');
  // The words of a card come when somebody points at it, also with the keyboard.
  await expect(page.locator('.ticket em:visible')).toHaveCount(0);
  await page.focus('.ticket:nth-child(2)');
  expect(await page.locator('.ticket:nth-child(2) em:visible').count()).toBeGreaterThan(0);
  await page.clock.runFor(500);
  await page.keyboard.press('Enter');
  await until(page, 'game.match.phase === "fight"', 15);
  const [rules, gravity, arena, damage, cards] = await page.evaluate<[object, number, string, number, number[]]>('[game.match.rules, game.match.gravity, game.match.arena.name, game.match.bullets.length, game.match.players.map((p) => p.cards.length)]');
  expect(rules).toMatchObject({ rounds: 4, fights: 3, teams: [0, 1, 0, 1], friendlyFire: true, quality: 1, bulletSpeed: 200, gravity: 90, fallDamage: 15, pickTime: 0 });
  expect([gravity, arena, damage, cards]).toEqual([0.4, 'Ring', 0, [1, 1, 1, 1]]);
  expect(await arm('#cross')).toBeCloseTo(big, 1);
  expect(await page.evaluate("document.getElementById('ammo').getBoundingClientRect().width / 220 / innerWidth * 1536")).toBeCloseTo(1.5, 1);
  expect(await page.evaluate('[game.view.fx.shake(1), game.view.fx.trauma, document.body.className]')).toEqual([undefined, 0, 'calm']);

  await page.reload();
  await expect(page.locator('#name')).toHaveValue('<b>Kim</b>');
  await expect(page.locator('[data-flashing="1"]')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate("['volume', 'effects', 'music', 'crosshair'].map((id) => document.getElementById(id).value)")).toEqual(['50', '100', '40', '150']);
  await page.click('#play');
  await expect(page.locator('.jaw li:not(.free)')).toHaveCount(4);
  await expect(page.locator('#opt-rounds')).toHaveValue('4');
  expect(errors).toEqual([]);
});

test('the fight behind the start screen does not flash while the note says that the game does, and then comes what was chosen', async ({ page }) => {
  const steps = (): Promise<boolean[]> => page.evaluate('[game.view.fx, game.hud].flatMap(({ calm, dim }) => [calm, dim])'), note = page.locator('#flashNote');
  await openFrozen(page);
  await expect(note).toBeVisible();
  expect(await steps()).toEqual([true, true, true, true]);
  await page.click('[data-panel=settings]');
  await page.fill('#music', '40');
  expect(await steps(), 'while somebody looks for it').toEqual([true, true, true, true]);
  for (const [i, step] of [[1, [true, false]], [0, [false, false]], [2, [true, true]]] as const) {
    await page.click(`[data-flashing="${i}"]`);
    await expect(note).toBeHidden();
    expect(await steps()).toEqual([...step, ...step]);
    await expect(page.locator('body')).toHaveClass(i ? /calm/ : /^$/);
  }
  await page.reload();
  expect(await steps()).toEqual([true, true, true, true]);
  await expect(page.locator('[data-flashing="2"]')).toHaveAttribute('aria-pressed', 'true');
  // Whoever goes on without choosing sees the match as it always was.
  await page.evaluate('localStorage.clear()');
  await page.reload();
  await expect(note).toBeVisible();
  await play(page);
  expect(await steps()).toEqual([false, false, false, false]);
});

// A letter that a font does not have comes from the next font in the list, and then its width changes with that one.
test('both fonts have all letters of Turkish', async ({ page }) => {
  await page.goto('/');
  for (const font of ['Bagel Fat One', 'Sore Loser Small']) {
    expect(await page.evaluate(`document.fonts.load('100px "${font}"').then(() => {
      const pen = document.createElement('canvas').getContext('2d'), width = (letter, next) => { pen.font = '100px "${font}", ' + next; return pen.measureText(letter).width; };
      return [...'abc\u00e7defg\u011fh\u0131ijklmno\u00f6prs\u015ftu\u00fcvyz\u00e2\u00ee\u00fbABC\u00c7DEFG\u011eHI\u0130JKLMNO\u00d6PRS\u015eTU\u00dcVYZ\u00c2\u00ce\u00db'].filter((x) => width(x, 'monospace') !== width(x, 'serif'));
    })`), font).toEqual([]);
  }
});
