// A match in the browser: to the end and again, what is drawn in it, and the published version. Tests with the tag @others also run in Firefox and WebKit.
import { readdirSync, readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { replay } from '../../src/sim/match/recording.ts';
import type { Recording } from '../../src/sim/match/recording.ts';
import { VERSION } from '../../src/sim/online/lobby.ts';
import { deal, fight, openFrozen, play, until, watch } from './page.ts';

// A window that a test opens itself stays open until the last test, and its game goes on and slows down all the others.
test.afterEach(async ({ browser }) => { for (const c of browser.contexts()) await c.close(); });

test('a solo match runs to the end, replays exactly from its F8 file and can be played again', { tag: '@others' }, async ({ page }) => {
  const errors = watch(page);
  await openFrozen(page, '/?intro=0&auto&rounds=2');
  await play(page);
  // Every step is compared, because each fight starts fresh and would hide a difference in the one before.
  await page.evaluate(`{
    const m = game.match, step = m.step.bind(m), me = m.players[0], { position } = game.view.camera;
    let far = 0;
    window.steps = [];
    window.alone = 0; // the most steps in a row that the camera was far away. For a moment it may be, after changing places
    m.step = (cmds) => {
      step(cmds);
      steps.push(JSON.stringify(m.save()));
      far = m.phase === 'fight' && me.alive && position.distanceTo(me.pos) > 10 ? far + 1 : 0;
      alone = Math.max(alone, far);
    };
  }`);
  await until(page, 'game.mode === "end"', 600, 1);
  expect(Math.max(...await page.evaluate<number[]>('game.match.score'))).toBe(2);
  expect(await page.evaluate('alone'), 'the camera stays with the player').toBeLessThan(30);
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

  await page.clock.runFor(1000); // AGAIN sleeps for a moment
  await page.click('#rematch');
  await until(page, 'game.match.phase === "fight"', 5);
  await expect(page.locator('#end')).toBeHidden();
  expect(await page.evaluate('[game.mode, game.match.fight, ...game.match.score]')).toEqual(['play', 1, 0, 0]);
  expect(errors).toEqual([]);
});

test('keyboard and mouse reach the game', { tag: '@others' }, async ({ page, browserName }) => {
  const errors = watch(page);
  const me = <T>(field: string): Promise<T> => page.evaluate<T>(`game.match.players[0].${field}`);
  const camera = (): Promise<{ x: number; z: number; turn: number }> => page.evaluate('({ ...game.view.camera.position, turn: game.view.camera.rotation.y })');
  await fight(page);

  const start = await me<{ x: number; z: number }>('pos'), from = await camera();
  await page.keyboard.down('KeyW');
  await page.clock.runFor(500);
  await page.keyboard.up('KeyW');
  const end = await me<{ x: number; z: number }>('pos');
  expect(Math.hypot(end.x - start.x, end.z - start.z)).toBeGreaterThan(1); // in Crossing, a wall stops the player after 1.4 m
  const to = await camera();
  expect(Math.hypot(to.x - from.x, to.z - from.z), 'the camera comes along').toBeGreaterThan(1);

  // The clock stands still between down and up, so the click is always shorter than one step.
  await page.mouse.move(420, 180); // GO was at 320, and Firefox counts from there
  await page.mouse.down();
  await page.mouse.up();
  await page.clock.runFor(1000);
  expect(await me('shots')).toBe(1);
  expect(Math.abs((await camera()).turn - to.turn), 'the camera turns with the mouse').toBeGreaterThan(0.1);
  // WebKit captures no mouse without a window, and it has none in the tests.
  if (browserName !== 'webkit') await expect.poll(() => page.evaluate('!!document.pointerLockElement'), 'the mouse is captured').toBe(true);

  await page.keyboard.press('KeyE');
  await page.clock.runFor(50);
  expect(await me<number>('blockT')).toBeGreaterThan(0);

  await page.keyboard.press('KeyV');
  expect(await page.evaluate('game.view.lens.firstPerson')).toBe(true);
  await page.keyboard.press('KeyV');
  expect(await page.evaluate('game.view.lens.firstPerson')).toBe(false);
  expect(errors).toEqual([]);
});

// Bug (2026-12-29): the end screen hid the gun of the first person, and nothing showed it again.
test('first person still has a gun after the first match', async ({ page }) => {
  const errors = watch(page);
  await fight(page, '/?intro=0&rounds=1&fights=1');
  await page.keyboard.press('v');
  await page.clock.runFor(1000);
  /** How many parts of the gun the next picture shows. */
  const parts = (): Promise<number> => page.evaluate(`{
    const { view, match } = game, { crowd } = view, draw = crowd.draw;
    let n = 0;
    crowd.draw = function (root, ...rest) { if (root === view.chars[view.me].wear.gun) root.traverseVisible((o) => { if (o.shape) n++; }); return draw.call(this, root, ...rest); };
    view.render(match, 1, 0, 0, 0, false);
    delete crowd.draw;
    n;
  }`);
  const before = await parts();
  expect(before, 'no gun in the first match either').toBeGreaterThan(0);
  await page.evaluate('Object.assign(game.match.players[1], { hp: 1 }).pos.y = -40');
  await until(page, 'game.mode === "end"', 10);
  await page.clock.runFor(1000); // so long it sleeps
  await page.click('#rematch');
  await until(page, 'game.match.phase === "fight"', 5);
  await page.clock.runFor(1000);
  expect(await parts()).toBe(before);
  expect(errors).toEqual([]);
});

// Bug (2026-12-28): only the first 400 bullets were drawn. tests/bugs/bullets/invisible-bullets.test.ts counts how many can fly.
test('every bullet is drawn', async ({ page }) => {
  await fight(page);
  await page.mouse.move(320, 180);
  await page.mouse.down();
  // In front of a wall a bullet is gone after one step, so every step is looked at.
  await page.evaluate('{ const m = game.match, step = m.step.bind(m); m.step = (cmds) => { step(cmds); window.fired ??= m.bullets[0]; }; }');
  await until(page, '!!window.fired', 1);
  const drawn = await page.evaluate(`{
    const { view, match } = game;
    match.bullets = Array.from({ length: 1200 }, (_, id) => ({ ...fired, id }));
    view.render(match, 1, 0, 0, 0, false);
    view.shots.count;
  }`);
  expect(drawn).toBe(1200);
});

test('the picture is drawn only while somebody can see it change', async ({ page }) => {
  const drawn = async (): Promise<boolean> => {
    await page.evaluate('window.drawn = false, game.view.composer.render = () => { window.drawn = true; }');
    await page.clock.runFor(200);
    return page.evaluate('window.drawn');
  };
  await openFrozen(page);
  expect(await drawn(), 'start screen').toBe(true);
  await page.click('#toJoin');
  expect(await drawn(), 'joining').toBe(false);
  await page.click('#joinBack');
  await page.click('#play');
  expect(await drawn(), 'lobby').toBe(false);
  await page.click('#go');
  await until(page, 'game.match.phase === "fight"', 5);
  expect(await drawn(), 'fight').toBe(true);
  await deal(page, [['big', 'tank', 'one'], ['big', 'tank', 'one']], [0]);
  await page.clock.runFor(100);
  expect(await drawn(), 'card pick').toBe(false);
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  expect(await drawn(), 'pause over the card pick').toBe(true);
});

// Bug (2027-01-01): in a pause alone, moving floors went on to make sparks, which stood still in the air and piled up until other effects had no room.
test('no sparks pile up in a pause', async ({ page }) => {
  await openFrozen(page, '/?intro=0&teams=2');
  await page.click('#play');
  await page.evaluate(`game.lobby.setOptions({ arenas: ['Pistons'] })`);
  await page.click('#go');
  await until(page, 'game.match.phase === "fight"', 5);
  const sparks = (): Promise<number> => page.evaluate('game.view.fx.heat = 1, game.view.fx.parts.length');
  // Long enough for a floor that moves.
  await until(page, 'game.view.fx.heat = 1, game.view.world.arena.wakes.length > 0', 10);
  await page.evaluate(`dispatchEvent(new Event('blur'))`);
  await page.clock.runFor(100);
  const before = await sparks();
  await page.clock.runFor(3000);
  expect(await page.evaluate('[game.mode, game.view.world.arena.wakes.length > 0]')).toEqual(['paused', true]);
  expect(await sparks()).toBe(before);
});

// Bug (2026-12-31): while a match waited for somebody, lifts and buses went back and forth by up to 6 cm on screens with more than 60 pictures a second.
test('nothing in the arena trembles while a match waits for somebody', async ({ page }) => {
  await fight(page);
  const places = await page.evaluate<number[]>(`{
    const { view, match } = game, { arena } = view.world, follow = arena.follow.bind(arena), seen = [];
    arena.follow = (clock, ...more) => { seen.push(clock); follow(clock, ...more); };
    match.step = () => {};
    for (const phaseT of [0, 99]) {
      Object.assign(match, { phase: 'fightOver', winner: null, phaseT, clock: 100 });
      for (const alpha of [0.2, 0.8]) view.render(match, alpha, 0, 0, 0, false);
    }
    seen.map((clock) => clock - match.clock);
  }`);
  expect(places.map((x) => Math.round(x * 10) / 10)).toEqual([-0.8, -0.2, 0, 0]);
});

test('four against four: names, watching a teammate after going down, and cards for the whole team', async ({ page }) => {
  const errors = watch(page), text = (id: string): Promise<string | null> => page.locator(id).textContent();
  await fight(page, '/?intro=0&auto&teams=4&fights=1');
  expect(await page.evaluate('[game.match.players.length, game.view.chars.length]')).toEqual([8, 8]);
  await expect(page.locator('#us > .who')).toHaveCount(3);
  await page.clock.runFor(100);
  expect(await page.locator('.tag.mate:visible').count(), 'names over the heads of teammates').toBeGreaterThan(0);

  // Not left to the bots: in one match in which nobody else went down, they did not find this player for 60 seconds.
  await page.evaluate('game.match.hurt(game.match.players[0], 9999, { x: 0, y: 1, z: 0 }, game.match.players[1])');
  const mate = 'game.match.players[game.view.watch]';
  // The text follows one picture after the view.
  await until(page, `game.view.watch !== 0 && ${mate}.team === 0 && ${mate}.alive && document.querySelector('#watching').textContent !== ''`, 3);
  expect(await text('#watching')).toMatch(/^\w+$/);
  expect(await page.locator('#feed > div').count(), 'who shot whom').toBeGreaterThan(0);
  expect(await page.locator('#feed .me, #feed .foe').first().textContent(), 'names, not faces').not.toBe('');

  // The own team loses, so all four pick, each from their own cards.
  await page.evaluate('game.match.players.forEach((p) => { if (p.team === 0) game.match.hurt(p, 9999, { x: 0, y: 1, z: 0 }, game.match.players[1]); })');
  await until(page, 'game.match.phase === "pick"', 10);
  expect(await page.evaluate('game.match.picks.map((p) => p.id)')).toEqual([0, 2, 4, 6]);
  await expect(page.locator('#pickOthers > div')).toHaveCount(3);
  await until(page, 'game.match.fight === 2', 10);
  expect(await page.evaluate('game.match.players.map((p) => p.cards.length)')).toEqual([1, 0, 1, 0, 1, 0, 1, 0]);
  expect(await page.evaluate('game.view.watch')).toBe(0);
  expect(errors).toEqual([]);
});

// Bugs (2026-12-30): in first person nobody nearer than 7 m had a name, because only the feet counted. And a doll did not hide the name of who was behind it.
test('the name of an opponent: there up close, but not behind a doll', async ({ page }) => {
  await openFrozen(page, '/?intro=0&teams=2');
  await page.click('#play');
  await page.evaluate(`game.lobby.setOptions({ arenas: ['Doll Shop'] })`);
  await page.click('#go');
  await until(page, 'game.match.phase === "fight"', 5);
  // Both on a line along z. high: which part of the body the crosshair is on.
  await page.evaluate(`{
    const { match: m, view } = game, put = (p, x, y, z) => Object.assign(p, { pos: { x, y, z }, prev: { x, y, z }, vel: { x: 0, y: 0, z: 0 } });
    view.lens.firstPerson = true;
    window.stand = (x, z, high) => {
      m.step = () => {
        m.players.forEach((p) => put(p, 0, 60 + 5 * p.id, 0));
        put(m.players[0], x, 0, 10.4);
        put(m.players[1], x, 0, z);
        const { position: c } = view.camera;
        view.lens.yaw = Math.atan2(c.x - x, c.z - z);
        view.lens.pitch = Math.atan2(high - c.y, Math.hypot(c.x - x, c.z - z));
      };
    };
  }`);
  const tag = page.locator('.tag:not(.mate)').first();
  for (const high of [0.75, 1.3]) {
    await page.evaluate(`stand(-3.6, 5.4, ${high})`);
    await page.clock.runFor(1000);
    await expect(tag, `5 m away, aimed at ${high} m`).toBeVisible();
  }
  await page.evaluate('stand(-7.4, 3, 0.3)');
  await page.clock.runFor(1000);
  await expect(tag, 'behind a doll').toBeHidden();
  await page.evaluate(`game.match.panes = game.match.arena.boxes.flatMap((b, i) => (b.skin === 'doll' ? [[i, 0]] : []))`);
  await page.clock.runFor(100);
  await expect(tag, 'the same place without dolls').toBeVisible();
});

test('in a narrow window the name of the winner stands above the awards', async ({ page }) => {
  await page.setViewportSize({ width: 600, height: 900 });
  await fight(page, '/?intro=0&rounds=1&fights=1');
  await page.evaluate('game.match.players[1].hp = 1; game.match.players[1].pos.y = -40');
  await until(page, 'game.mode === "end"', 10);
  await page.clock.runFor(100);
  const [name, awards] = await page.evaluate<number[]>('[document.querySelector("#podium .me").getBoundingClientRect().bottom, document.querySelector("#awards").getBoundingClientRect().top]');
  expect(name).toBeGreaterThan(100);
  expect(name).toBeLessThan(awards);
});

// Online a message can overtake another: the match is over before the guest is told of it.
test('at the end of a match WON makes room for the winner, also when the news comes late', async ({ page }) => {
  await fight(page, '/?intro=0&rounds=1&fights=1');
  await page.evaluate('{ const { view, match } = game, end = view.end.bind(view); view.end = () => { setTimeout(() => end(match), 200); }; match.players[1].hp = 1; match.players[1].pos.y = -40; }');
  await until(page, 'game.match.phase === "fightOver"', 10);
  expect(await page.evaluate('game.view.lens.finale'), 'not told yet').toBe(null);
  await until(page, '!!game.view.lens.finale', 1);
  await page.clock.runFor(100);
  await expect(page.locator('#hud')).toHaveClass(/touring/);
  await until(page, 'game.mode === "end"', 10);
});

// Bug (2026-12-30): whoever still jumped after the last fight pressed AGAIN and never saw the end screen.
test('AGAIN sleeps for a second on the end screen', async ({ page }) => {
  await fight(page, '/?intro=0&rounds=1&fights=1');
  await page.evaluate('game.match.players[1].hp = 1; game.match.players[1].pos.y = -40');
  await until(page, 'game.mode === "end"', 10);
  const again = page.locator('#rematch');
  await page.keyboard.press('Space');
  expect(await page.evaluate('game.mode')).toBe('end');
  await expect(again).toBeDisabled();
  // Bug (2026-12-30): a key held since the fight pressed AGAIN as soon as it woke up.
  await page.keyboard.down('Space');
  await page.keyboard.down('Enter');
  await page.clock.runFor(1000);
  await expect(again).toBeFocused();
  for (const key of ['Space', 'Enter']) {
    await page.keyboard.down(key); // once more without letting go: a repeat
    await page.keyboard.up(key);
    expect(await page.evaluate('game.mode'), key).toBe('end');
  }
  await page.keyboard.press('Space');
  expect(await page.evaluate('game.mode')).toBe('play');
});

test('health is a row of teeth: two rows above 100, and lost teeth fall out', async ({ page }) => {
  await openFrozen(page, '/?intro=0&auto');
  await play(page);
  await until(page, 'game.match.phase === "countdown"', 5);
  /** Shows this health and counts the teeth by colour. */
  const teeth = (hp: number, most: number): Promise<Record<string, number>> => page.evaluate(`{
    const p = game.match.players[0];
    p.stats.maxHp = ${most};
    p.hp = ${hp};
    new Promise((ok) => { setTimeout(() => { const n = {}; for (const t of document.querySelectorAll('#toothRow path')) n[t.getAttribute('fill')] = (n[t.getAttribute('fill')] ?? 0) + 1; ok(n); }, 50); });
  }`);
  const show = async (hp: number, most: number): Promise<Record<string, number>> => { const result = teeth(hp, most); await page.clock.runFor(100); return result; };
  expect(await show(100, 100)).toEqual({ '#fff': 10 });
  expect(await show(62, 100)).toEqual({ '#fff': 7 });
  expect(await page.locator('#lostTeeth path').count()).toBe(3);
  await expect(page.locator('#vitals')).not.toHaveClass('low');
  await show(18, 100);
  await expect(page.locator('#vitals')).toHaveClass('low');
  expect(await show(160, 160)).toEqual({ '#fff': 10, '#ffdd1f': 6 });
  expect(await show(250, 400)).toEqual({ '#fff': 10, '#ffdd1f': 5, '#8fd3ff': 5 });
});

test('a mouse stands on the shield until this person has blocked once, in every match and in Anger Management', async ({ page }) => {
  const hint = page.locator('#shield .hint'), shield = page.locator('#shield'), seen = (): Promise<unknown> => page.evaluate('JSON.parse(localStorage["sore-loser"]).hasBlocked');
  await openFrozen(page, '/');
  await play(page);
  await until(page, 'game.match.phase === "intro" && game.match.phaseT > 1', 5);
  await expect(shield, 'not together with the introduction').toBeHidden();
  await until(page, 'game.match.phase === "countdown" && game.match.phaseT > 0.5', 10);
  await expect(hint).toBeVisible();
  await expect(shield).toHaveAccessibleName('Right mouse, E: Block bullets and falls');
  // No shield comes up before the fight, so this key has shown nobody anything.
  await page.keyboard.press('KeyE');
  await page.clock.runFor(100);
  await expect(hint).toBeVisible();
  await until(page, 'game.match.phase === "fight"', 5);
  await page.clock.runFor(100);
  // It lies over nothing: neither the teeth nor what the shield shows.
  const [mouse, form, teeth] = await page.evaluate<{ left: number; right: number; top: number; bottom: number }[]>(`['#shield .hint', '#shield > path', '#teeth'].map((x) => { const { left, right, top, bottom } = document.querySelector(x).getBoundingClientRect(); return { left, right, top, bottom }; })`);
  expect(mouse.left).toBeGreaterThan(teeth.right);
  expect(mouse.bottom - form.top, 'only the rim').toBeLessThan((form.bottom - form.top) * 0.1);

  // The shooting range is another match.
  await page.evaluate('dispatchEvent(new Event("blur"))');
  await page.click('#quit');
  await page.click('#toRange');
  await page.clock.runFor(200);
  await expect(hint).toBeVisible();
  expect(await seen()).toBe(false);
  await page.mouse.move(320, 180);
  await page.mouse.click(320, 180, { button: 'right' });
  await page.clock.runFor(100);
  expect(await page.evaluate<number>('game.match.players[0].blockT')).toBeGreaterThan(0);
  await expect(hint).toHaveCount(0);
  await until(page, 'document.querySelector("#shield").classList.contains("ready")', 10);
  await expect(hint).toHaveCount(0);
  expect(await seen()).toBe(true);
  // For good, also the next day.
  await page.reload();
  await play(page);
  await until(page, 'game.match.phase === "countdown" && game.match.phaseT > 0.5', 20);
  await expect(shield).toBeVisible();
  await expect(hint).toHaveCount(0);
});

test('the mouse on the shield stays when a bot blocks, and calm effects do not move it', async ({ page }) => {
  await fight(page, '/?intro=0&auto');
  const hint = page.locator('#shield .hint'), moves = (calm: boolean): Promise<number> => page.evaluate(`game.hud.calm = ${calm}, game.hud.hurt(10), document.querySelector('#shield .hint').getAnimations().length`);
  await expect(hint).toBeVisible();
  expect([await moves(true), await moves(false)]).toEqual([0, 1]);
  await page.evaluate('{ const m = game.match, step = m.step.bind(m); m.step = (cmds) => { cmds[0].block = !window.blocked; step(cmds); window.blocked ||= m.players[0].blockT > 0; }; }');
  await until(page, '!!window.blocked && document.querySelector("#shield").classList.contains("ready")', 10);
  await expect(hint).toBeVisible();
  expect(await page.evaluate('JSON.parse(localStorage["sore-loser"]).hasBlocked')).toBe(false);
});

test('the published version starts a match', { tag: '@others' }, async ({ page, request }) => {
  const errors = watch(page), address = 'http://127.0.0.1:5198/';
  // Software graphics need 0.3 s for a picture, and the game goes on by 0.1 s at most with each. So only every 30th is really drawn, and whenever `picture` wants one.
  await page.addInitScript(`{
    let n = 0, on;
    window.wanted = true;
    window.drawn = 0;
    const next = () => { requestAnimationFrame(next); on = wanted || ++n % 30 === 0; };
    requestAnimationFrame(next);
    const gl = WebGL2RenderingContext.prototype;
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) { const draw = gl[k]; gl[k] = function (...a) { if (on) { wanted = false; drawn++; draw.apply(this, a); } }; }
  }`);
  // Not waitForFunction: it asks again with eval, which the content policy of this version forbids.
  const wait = (what: string): Promise<void> => expect.poll(() => page.evaluate(what), { intervals: [50], timeout: 180_000 }).toBe(true);
  const picture = async (): Promise<void> => wait(`drawn > ${await page.evaluate('wanted = true, drawn')}`);
  await Promise.all([page.waitForEvent('worker'), page.goto(address)]); // the worker makes the sounds
  await expect(page.locator('#version')).toHaveText(VERSION);
  await picture();
  await page.click('#play'); // no picture to wait for: nothing is drawn behind the lobby
  await page.click('#openOptions');
  await expect.poll(() => page.evaluate(`[...document.querySelectorAll('.shelf img')].filter((i) => i.naturalWidth > 0).length`)).toBe(3);
  await page.click('.stage > .mouth');
  await page.click('#go');
  await wait('!document.getElementById("intro").hidden');
  await picture();
  await wait('!!document.querySelector("#banner .say-count")');
  await picture();
  await wait('document.getElementById("banner").textContent.includes("FIGHT")');
  await picture();
  await expect(page.locator('#healthText')).toHaveText(/^\d+$/);
  expect(await page.evaluate('typeof window.game')).toBe('undefined');
  expect(await page.evaluate(`['Bagel Fat One', 'Sore Loser Small'].map((f) => [...document.fonts].some((x) => x.family.includes(f) && x.status !== 'error'))`)).toEqual([true, true]);
  const script = await page.locator('script[type=module]').getAttribute('src');
  const code = await (await request.get(address + script)).text();
  expect(/get\(.peer.\)/.test(code), 'the "?peer" option is in the build').toBe(false);
  // The content policy forbids them, and this test ends before every part of the game has run.
  const built = new URL('../../dist/assets/', import.meta.url), texts = readdirSync(built).filter((f) => f.endsWith('.js')).map((f) => [f, readFileSync(new URL(f, built), 'utf8')]);
  expect(texts.length).toBeGreaterThan(2);
  expect(texts.filter(([, text]) => /\beval\b|\bFunction\(|\bWebAssembly\b/.test(text)).map(([f]) => f), 'code made from text').toEqual([]);
  const licenses = await (await request.get(address + 'licenses.md')).text();
  for (const name of ['three', 'peerjs', 'eventemitter3', 'Bagel Fat One', 'Sore Loser Small']) expect(licenses).toContain(`## ${name} `);
  expect(errors).toEqual([]);
});
