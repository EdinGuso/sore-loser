import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import type { GameEvent } from '../../src/sim/match/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { shared } from '../../src/view/arenas/surfaces.ts';
import { World } from '../../src/view/arenas/world.ts';
import { Effects } from '../../src/view/match/effects.ts';
import { QUALITY } from '../../src/view/match/quality.ts';

const file = '../../src/view/match/events.ts'; // as a value, or the type-check of the tests would want a page
const { showEvent } = await import(file) as { showEvent: (e: GameEvent, match: Match, screen: object, quiet: boolean, names: string[]) => void };
const COLORS = ['#ff9a4a', '#5dff8f', '#4dabff'], ACROSS = { x: 1, y: 0, z: 0 }, at = (x: number): V3 => ({ x, y: 1, z: 0 });
/** What is on the screen. It is private, because the game only draws it. */
type Shown = { parts: unknown[]; sprites: { p: { x: number }; kind: number; n: { y: number }; to: number }[]; shells: { p: { x: number } }[]; frame: number };
type Fx = Omit<Effects, never> & Shown;
function effects(detail = 1): Fx {
  const fx = new Effects(new THREE.Scene()) as unknown as Fx;
  fx.detail = detail; fx.heat = 1;
  if (detail < 1) fx.frame = 1 / 51; // neither slow nor fast enough to change it
  return fx;
}

test('a few explosions have everything, also on a slow computer', () => {
  for (const detail of [1, 0.3]) {
    const fx = effects(detail), one = effects(detail);
    one.explode(at(0), 6, COLORS);
    for (let i = 0; i < 4; i++) fx.explode(at(i), 6, COLORS);
    assert.deepEqual([fx.parts.length, fx.sprites.length, fx.shells.length], [4 * one.parts.length, 16, 4]);
  }
});

test('many explosions in one picture stop making particles, but whoever is knocked out has theirs', () => {
  const fx = effects(), one = effects();
  one.death(at(0), '#ffffff');
  for (let i = 0; i < 120; i++) fx.explode(at(i), 6, COLORS);
  const before = fx.parts.length;
  assert.equal(before, 1600);
  fx.death(at(0), '#ffffff');
  assert.equal(fx.parts.length, before + one.parts.length);
  fx.update(1 / 60, 1 / 60);
  const now = fx.parts.length;
  fx.burst(at(0), 10, 1, 1, '#ffffff');
  assert.ok(fx.parts.length > now, 'the next picture makes new ones again');
});

test('on a slow computer a new explosion shows its place and size through everything around it', () => {
  const fx = effects(0.3), shows = (): boolean[] => [...[1, 2].map((kind) => fx.sprites.some((s) => s.p.x === 99 && s.kind === kind && s.to > 5)), fx.shells.some((s) => s.p.x === 99)];
  fx.explode(at(99), 6);
  for (let i = 0; i < 5; i++) { // 5 pictures of 1/51 s, with more than fits
    for (let k = 0; k < 20; k++) { fx.shot(at(k), ACROSS, 0.2, '#ffffff'); fx.hit(at(k), ACROSS, 20, '#ffffff'); }
    fx.explode(at(i), 6);
    assert.deepEqual(shows(), [true, true, true], `picture ${i}`);
    fx.update(1 / 51, 1 / 51);
  }
  assert.equal(fx.detail, 0.3);
  assert.ok(fx.sprites.length <= 36, `${fx.sprites.length} flat pictures`);
  fx.update(1 / 51, 1 / 51);
  for (let k = 0; k < 20; k++) fx.shot(at(k), ACROSS, 0.2, '#ffffff');
  assert.deepEqual(shows().slice(0, 2), [false, false], 'and then makes room');
});

test('many explosions shake the picture as much as the strongest of them, and not as their sum', () => {
  const shaken = (...all: [number, number?][]): number => { const fx = effects(); for (const [a, most] of all) fx.shake(a, most); return fx.trauma; };
  assert.equal(shaken([0.4, 0.4], [0.3, 0.3], [0.4, 0.4]), 0.4);
  assert.equal(shaken([0.8], [0.3, 0.3]), 0.8, 'a weaker one takes nothing away');
  assert.equal(shaken([0.4], [0.3]).toFixed(3), '0.700', 'what is no explosion adds up as before');
  assert.equal(shaken([0.8], [0.8]), 1);
});

test('never more than fits, and half of it on a slow computer', () => {
  const volley = effects(0.3);
  for (let i = 0; i < 200; i++) volley.explode(at(i / 1000), 6);
  assert.equal(volley.sprites.length, 36, 'explosions at one place need no extra room');
  for (const [detail, flat, shells] of [[1, 120, 14], [0.3, 60, 7]]) {
    const fx = effects(detail);
    for (let i = 0; i < 200; i++) fx.explode(at(i), 6);
    assert.deepEqual([fx.sprites.length, fx.shells.length], [flat, shells]);
    if (detail === 1) assert.equal(fx.sprites[0].p.x, 140, 'the newest 60 explosions show their place and size');
  }
});

// Whoever chooses a picture of low quality must still hear everything: with `slow` the sound has half of its voices and no echo.
test('less decoration by choice is not a slow computer, but one is noticed with every choice', () => {
  for (const most of [1, QUALITY.low.detail]) {
    const fx = effects(), pictures = (n: number, dt: number): boolean[] => Array.from({ length: n }, () => { fx.update(dt, dt); return fx.slow; });
    fx.most = fx.detail = most;
    assert.ok(!pictures(600, 1 / 60).includes(true), 'fast pictures');
    assert.equal(fx.detail, most, 'never more than was chosen');
    assert.ok(pictures(90, 1 / 30).at(-1), 'slow pictures');
    assert.ok(!pictures(900, 1 / 60).at(-1), 'fast again');
  }
});

test('of many explosions only a few are whole, each one shows its place and size, and the picture flashes at most three times a second', () => {
  for (const [calm, most] of [[false, 4], [true, 2]] as const) {
    const fx = effects(), next = (): void => fx.update(1 / 60, 1 / 60);
    fx.calm = calm;
    const whole = Array.from({ length: 10 }, (_, i) => fx.explode(at(i * 9), 6, COLORS));
    assert.equal(whole.filter(Boolean).length, most, `calm: ${calm}`);
    for (const kind of [1, 2]) for (let i = 0; i < 10; i++) assert.ok(fx.sprites.some((s) => s.p.x === i * 9 && s.kind === kind), `explosion ${i}`);
    for (let i = 0; i < 30; i++) next();
    assert.ok(fx.explode(at(0), 6, COLORS), 'and a moment later they are whole again');
    for (let i = 0; i < 30; i++) next();
    const flash = fx.flash.bind(fx);
    let flashes = 0, lit = 0, all = 0;
    fx.flash = (...a) => { flashes++; flash(...a); };
    for (let i = 0; i < 60; i++) { for (let k = 0; k < 3; k++) if (fx.explode(at(i + k * 20), 6, COLORS)) all++; if (fx.lit) lit++; next(); }
    assert.ok(flashes >= 2 && flashes <= 3 && lit === flashes, `${flashes} flashes, ${lit} pictures with one`);
    assert.ok(all >= 2 * most && all <= 3 * most, `${all} whole explosions`);
  }
});

test('between many explosions, what bounces or ends at a wall has only its ring', () => {
  const fx = effects(), made = (run: () => void): number[] => { const was = [fx.parts.length, fx.sprites.length]; run(); return [fx.parts.length - was[0], fx.sprites.length - was[1]]; };
  const small = [(): void => fx.bounce(at(0), ACROSS), (): void => fx.impact(at(0), ACROSS, 0.2, '#ffffff', COLORS)];
  for (const [calm, many] of [[false, 4], [true, 3]] as const) {
    fx.calm = calm;
    for (let i = 0; i < many; i++) { for (const run of small) assert.ok(made(run)[0] > 2, `calm: ${calm}, no sparks after ${i} explosions`); fx.explode(at(i * 9), 6, COLORS); }
    for (const run of small) assert.deepEqual(made(run), [0, 1], `calm: ${calm}`);
    for (let i = 0; i < 70; i++) fx.update(1 / 60, 1 / 60); // and then it is over
  }
});

test('rings over the ground: one of an explosion waits until the last ring is a second old, the others always come', () => {
  const world = Object.assign(Object.create(World.prototype) as object, { wave: 0, ringAt: -9, calm: false }) as unknown as World;
  const rings = (t: number, spare: boolean): number => { shared.time.value = t; for (const w of shared.waves.value) w.set(0, 0, -10, 0); world.pulse(at(0), 0.5, spare); return shared.waves.value.filter((w) => w.w === 0.5).length; };
  assert.deepEqual([rings(20, true), rings(20.9, true), rings(20.95, false), rings(21.9, true), rings(22, true)], [1, 0, 1, 0, 1]);
});

test('in a storm of explosions whole ones come at most at three moments a second, and a second after it all is as before', () => {
  const fx = effects(), next = (n: number): void => { for (let i = 0; i < n; i++) fx.update(1 / 60, 1 / 60); }, whole: number[] = [];
  for (let i = 0; i < 240; i++) { if (i % 2 === 0 && fx.explode(at(i), 6, COLORS)) whole.push(i); next(1); }
  const later = whole.filter((i) => i >= 60);
  assert.ok(later.length >= 6, `only ${later.length} whole ones`);
  for (const i of later) assert.ok(later.filter((k) => k >= i && k < i + 60).length <= 3, `pictures ${later.join(' ')}`);
  next(70);
  assert.equal(fx.busy, false);
  assert.deepEqual([0, 9, 18, 27].map((i) => { next(3); return fx.explode(at(i), 6, COLORS); }), [true, true, true, true]);
});

test('between many explosions the popcorn waits too, and only the ring of an explosion may be left out', () => {
  const match = new Match(cleanRules({}), 1), fx = effects(), rings: boolean[] = [], pos = at(0);
  const style = { colors: ['#ffffff'], pairs: new Set(['popcorn']), power: 1 }, view = { fx, me: 0, watch: 0, color: () => '#ffffff', chars: match.players.map(() => ({ style, bounce() {} })), world: { pulse: (_p: object, _s: number, spare = false) => rings.push(spare), fieldColor: () => '#ffffff' } };
  const show = (e: object): number => { const was = fx.parts.length; showEvent(e as GameEvent, match, { view }, true, []); return fx.parts.length - was; }, bounce = { type: 'bounce', owner: 0, pos, n: pos, key: '' }, sparks = show(bounce);
  style.pairs.clear();
  assert.ok(sparks > show(bounce), 'there is no popcorn');
  style.pairs.add('popcorn');
  for (let i = 0; i < 4; i++) show({ type: 'explode', owner: 0, pos: at(i * 9), radius: 3 });
  assert.equal(show(bounce), 0);
  show({ type: 'fallBounce', id: 0, pos, saved: false });
  assert.deepEqual([rings[0], rings.at(-1)], [true, false]);
});
