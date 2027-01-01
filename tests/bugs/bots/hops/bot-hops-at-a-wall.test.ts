// Bug (2026-12-31): bots stayed on one spot for seconds. At a wall that needs both jumps they used only the first one, again and again (holes of Waffle, goods
// of Snack Machine, stalls of Market Day). In front of a low block on the way up they slid along it instead of jumping, and came back (Treehouse). And when
// nothing helped, they never tried something else (two giants on both sides of a shelf in The Archive). A way that leaves just enough room for the body held them up
// at corners like that of the trunk in Treehouse.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../../src/sim/arenas/arenas.ts';
import { Bot } from '../../../../src/sim/bots/bot.ts';
import { DT } from '../../../../src/sim/config.ts';
import { dist, hypot, v3 } from '../../../../src/sim/math.ts';
import type { Box, V3 } from '../../../../src/sim/math.ts';
import { Match } from '../../../../src/sim/match/match.ts';
import { cleanRules, teamsOf } from '../../../../src/sim/rules.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';
import { fight, put, step } from '../../../helpers/fight.ts';

const box = (kind: Box['kind'], x: number, w: number, low: number, high: number): Box => ({ kind, min: v3(x - w / 2, low, -8), max: v3(x + w / 2, high, 8) });

/** A bot that does not shoot, and somebody who only stands there. Returns whether the bot was done, and the longest time that it stayed within 1.5 m until then. */
function look(arenaIndex: number, from: V3, to: V3, seed: number, seconds: number, done: (at: V3) => boolean): { stop: number; done: boolean } {
  const m = new Match(cleanRules({ timeLimit: 0 }), seed), bot = new Bot(seed), start = m.save(), [me] = m.players;
  m.load({ ...start, arenaIndex, phase: 'fight', players: start.players.map((p, i) => ({ ...p, pos: i ? to : from, grounded: true })) });
  let at = { ...from }, since = 0, stop = 0;
  for (let i = 0; i < seconds / DT; i++) {
    if (done(me.pos)) return { stop, done: true };
    for (const p of m.players) p.hp = 100;
    m.events = [];
    m.step([{ ...bot.think(m, 0), fire: false }, idleCmd()]);
    if (hypot(me.pos.x - at.x, me.pos.z - at.z) > 1.5) { at = { ...me.pos }; since = i; }
    stop = Math.max(stop, (i - since) * DT);
  }
  return { stop, done: false };
}

/** A hall with a wall across it. The other one stands on a tower behind it, so the bot sees where it wants to go. */
function hall(high: number, use: (arenaIndex: number) => void): void {
  const boxes = [box('floor', 0, 36, -1, 0), box('cover', 0, 1, 0, high), box('floor', 16, 4, 0, 9)];
  const arenaIndex = ARENAS.push({ ...ARENAS[0], name: 'Test', boxes, pads: undefined, spawns: [Array<V3>(4).fill(v3(-6, 0, 0)), Array<V3>(4).fill(v3(16, 9, 0))] }) - 1;
  try { use(arenaIndex); } finally { ARENAS.pop(); }
}

test('a bot takes both jumps to get over a wall', () => hall(3, (i) => {
  const over = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((seed) => look(i, v3(-6, 0, 0), v3(16, 9, 0), seed, 12, (p) => p.x > 1).done);
  assert.ok(over.length >= 8, `only ${over.length} of 10 got over`);
}));

test('a bot that does not get on tries something else', () => hall(6, (i) => {
  const long: string[] = [];
  for (let seed = 1; seed <= 20; seed++) {
    let near = false; // it was at the wall
    const { stop } = look(i, v3(-6, 0, 0), v3(16, 9, 0), seed, 30, (p) => { near ||= p.x > -1.1; assert.ok(p.x < 0, 'nobody gets over this wall'); return false; });
    assert.ok(near, `seed ${seed} was never at the wall`);
    if (stop > 3.5) long.push(stop.toFixed(1));
  }
  assert.ok(long.length <= 3, `${long.length} of 20 stood on one spot for ${long.join(', ')} s`);
}));

test('a bot jumps over the low block in front of a branch of Treehouse', () => {
  const tree = ARENAS.findIndex((a) => a.name === 'Treehouse'), to = v3(-7.7, 3, -3.9);
  const up = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((seed) => look(tree, v3(-12, 0, 0.8), to, seed, 6, (p) => p.y > 2.9 && dist(p, to) < 6).done);
  assert.ok(up.length >= 8, `only ${up.length} of 10 got up`);
});

test('a bot does not hop at the corner of the trunk in Treehouse', () => {
  // It stands where the wall is 20 cm too near to walk past the corner.
  const tree = ARENAS.findIndex((a) => a.name === 'Treehouse');
  const past = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter((seed) => look(tree, v3(-3.6, 0, -2.8), v3(11, 0, -1), seed, 2, (p) => p.x > -1).done);
  assert.ok(past.length >= 9, `only ${past.length} of 10 got past`);
});

test('a bot does not give up again and again before it has looked for another way', () => {
  // A ledge above a hole of Cheese, so narrow that every step back on it leads into the wall. The bot has not got on there for a while.
  const from = v3(10.5, 5.5, 12.85), stops: number[] = [];
  for (let seed = 1; seed <= 20; seed++) {
    const m = fight('Cheese', [], { teams: teamsOf(3, 3) }), bot = new Bot(seed), [me] = m.players;
    put(m, from, v3(16, 5.5, 0));
    for (let i = 0; i < 20; i++) step(m);
    bot.think(m, 0);
    Object.assign(bot, { held: 2, last: { ...me.pos } });
    assert.ok(me.grounded && me.pos.y > 5, `seed ${seed} does not stand on the ledge`);
    let i = 0;
    while (hypot(me.pos.x - from.x, me.pos.z - from.z) < 3 && me.pos.y > 4 && i < 12 / DT) { me.hp = 100; step(m, { ...bot.think(m, 0), fire: false }); i++; }
    stops.push(i * DT);
  }
  assert.ok(stops.filter((s) => s > 5).length <= 1, `stood there for ${stops.map((s) => s.toFixed(1)).join(', ')} s`);
});

test('a bot waits at an edge only for a floor that it is about to ride on', () => {
  // The floor on the other side comes and goes, always too far away. In Sock Drawer a bot stood on a drawer for 5.6 seconds, because its goal was on another one.
  const floor = (x: number, w: number): Box => ({ kind: 'floor', min: v3(x - w / 2, -1, -4), max: v3(x + w / 2, 0, 4) });
  const arena = { ...ARENAS[0], boxes: [floor(-6, 12), box('cover', -5, 1, 0, 9), { ...floor(20, 6), move: { x: 6, y: 0, z: 0, period: 8, phase: 0, rest: 0 } }], pads: undefined, spawns: [Array<V3>(4).fill(v3(-6, 0, 0)), Array<V3>(4).fill(v3(-10, 0, 0))] as [V3[], V3[]] };
  const waits = ([undefined, 'ride'] as const).map((how) => {
    const m = fight(arena), bot = new Bot(1), [me] = m.players;
    put(m, v3(-0.6, 0, 0), v3(-10, 0, 0));
    step(m);
    bot.think(m, 0);
    let left = false, i = 0;
    Object.assign(bot, { giveUp: () => { left = true; } });
    for (; i < 5 / DT && !left; i++) {
      const other = m.boxes.find((b) => b.src === 2)!;
      Object.assign(bot, { goal: { x: other.min.x + 1, z: 0, floor: other, how }, goalT: 9, wayT: 9, way: null });
      step(m, { ...bot.think(m, 0), fire: false });
      assert.ok(me.grounded && me.pos.x < 0.1, 'it does not wait at the edge');
    }
    return i * DT;
  });
  assert.ok(waits[0] < 2 && waits[1] > 4.9, `waits ${waits[0].toFixed(1)} s, and ${waits[1].toFixed(1)} s for a ride`);
});
