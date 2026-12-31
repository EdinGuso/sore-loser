// Bots and what is in their way: a wall of glass, slime of an enemy, and an open Vacuum Cleaner. Each level does it as well as it fits.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../src/sim/arenas.ts';
import type { Arena } from '../src/sim/arenas.ts';
import { Bot } from '../src/sim/bot.ts';
import { DT, POWER } from '../src/sim/config.ts';
import { v3 } from '../src/sim/math.ts';
import type { Box, V3 } from '../src/sim/math.ts';
import { MODE } from '../src/sim/match.ts';
import type { Bullet, GameEvent, Match } from '../src/sim/match.ts';
import { idleCmd } from '../src/sim/sync.ts';
import { bullet, fight, put } from './fight.ts';

const EASY = 0, NORMAL = 1, HARD = 2;
const box = (kind: Box['kind'], x: number, z: number, w: number, d: number, low: number, high: number, more: Partial<Box> = {}): Box => ({ kind, min: v3(x - w / 2, low, z - d / 2), max: v3(x + w / 2, high, z + d / 2), ...more });
/** A fight in a place of these boxes: a bot at one place, somebody who does nothing at another. watch sees every step and ends it with true. Returns how many seconds that took. */
function run(boxes: Box[], from: V3, to: V3, bots: number, seed: number, seconds: number, watch: (m: Match, events: GameEvent[]) => boolean, before: (m: Match) => void = () => {}): number {
  const m = fight({ ...ARENAS[0], boxes, pads: undefined, belts: undefined, zones: undefined } as Arena, [], { bots }), bot = new Bot(seed);
  put(m, from, to);
  for (let i = 0; i < seconds / DT; i++) {
    before(m);
    m.events = [];
    m.step([bot.think(m, 0), idleCmd()]);
    if (watch(m, m.events)) return i * DT;
    m.players[0].hp = m.players[0].stats.maxHp;
  }
  return Infinity;
}

/** Two rooms and a wall between them with one door of glass at its end. Whoever stands at the other end of the wall is not seen through it. */
const rooms = (...more: Box[]): Box[] => [box('floor', 0, 0, 30, 24, -1, 0), box('cover', 0, -2, 1, 20, 0, 6), box('cover', 0, 10, 0.5, 4, 0, 4, { glass: 50 }), ...more];

test('a bot shoots away the wall of glass that keeps it from going on', () => {
  for (const [level, most] of [[EASY, 12], [NORMAL, 10], [HARD, 10]]) for (let seed = 1; seed <= 8; seed++) {
    const time = run(rooms(), v3(-8, 0, -8), v3(1.5, 0, -10), level, seed, 20, (m) => m.players[0].pos.x > 1);
    assert.ok(time < most, `level ${level}, seed ${seed}: ${time} s`);
  }
});

test('a bot leaves the glass alone when there is an open way beside it', () => {
  const boxes = [...rooms().slice(0, 1), box('cover', 0, -3.5, 1, 17, 0, 6), box('cover', 0, 6.5, 0.5, 3, 0, 4, { glass: 50 })];
  for (let seed = 1; seed <= 8; seed++) {
    let hits = 0;
    const time = run(boxes, v3(-8, 0, -8), v3(1.5, 0, -10), NORMAL, seed, 20, (m, events) => { hits += events.filter((e) => e.type === 'glass').length; return m.players[0].pos.x > 1; });
    assert.ok(time < 10 && !hits, `seed ${seed}: ${time} s, ${hits} hits`);
  }
});

const slime = (): Bullet => bullet(v3(0, 0.1, 0), v3(), { owner: 1, by: 1, mode: MODE.stuck, blast: POWER.clingBlast, life: POWER.clingTime });
/** How often a bot steps into slime on its way through a hall, and how long the longest of these ways takes. */
function throughSlime(wide: number, level: number): { steps: number; longest: number } {
  // The wall at the end hides the other one, so the bot looks for them.
  const boxes = [box('floor', 0, 0, 40, 24, -1, 0), box('cover', 0, wide / 2 + 6, 20, 12, 0, 6), box('cover', 0, -wide / 2 - 6, 20, 12, 0, 6), box('cover', 13, 0, 1, 8, 0, 6)];
  let steps = 0, longest = 0;
  for (let seed = 1; seed <= 12; seed++) {
    longest = Math.max(longest, run(boxes, v3(-9, 0, 0), v3(18, 0, 0), level, seed, 20, (m, events) => {
      if (m.players[0].pos.x < 3 && events.some((e) => e.type === 'explode')) steps++;
      return m.players[0].pos.x > 8;
    }, (m) => { if (m.clock === 1) m.bullets.push(slime()); }));
  }
  return { steps, longest };
}

test('a bot walks around slime when there is room and it has noticed it, and never waits for it', () => {
  for (const level of [EASY, NORMAL, HARD]) {
    const { steps, longest } = throughSlime(11, level);
    assert.ok(level === EASY ? steps > 6 : steps <= 1, `level ${level}: ${steps} of 12 stepped into it`);
    assert.ok(longest < 8, `level ${level}: ${longest} s`);
  }
  const { steps, longest } = throughSlime(3, HARD);
  assert.ok(steps === 12 && longest < 8, `no room: ${steps} of 12 stepped into it, ${longest} s`);
});

/** The damage that a bot takes on average when a Vacuum Cleaner opens so far away. Whoever does nothing about it takes about 6 of the 15 that are possible, and 4 from far. */
function burst(far: number, level: number): number {
  let sum = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const boxes = [box('floor', 0, 0, 60, 60, -1, 0), box('cover', 20, 0, 1, 20, 0, 6)], turn = (seed * Math.PI) / 6;
    let open = false;
    run(boxes, v3(0, 0, 0), v3(24, 0, 0), level, seed, 3, (m, events) => {
      for (const e of events) if (e.type === 'hit' && e.by === 1) sum += e.damage;
      return open && !m.bullets.some((b) => b.mode === MODE.hole);
    }, (m) => {
      if (m.clock !== 20) return;
      open = true;
      const { x, z } = m.players[0].pos;
      m.bullets.push(bullet(v3(x + far * Math.cos(turn), 0.8, z + far * Math.sin(turn)), v3(), { owner: 1, by: 1, mode: MODE.hole, blast: POWER.vacuumBlast, life: POWER.vacuumTime }));
    });
    assert.ok(open, 'no Vacuum Cleaner');
  }
  return sum / 12;
}

test('a bot gets away from an open Vacuum Cleaner, and an easy one notices it late', () => {
  for (const far of [3, 6]) {
    const [easy, normal, hard] = [EASY, NORMAL, HARD].map((level) => burst(far, level));
    assert.ok(normal < 1.5 && hard < 1.5 && easy > normal, `${far} m: damage ${easy}, ${normal}, ${hard}`);
  }
});
