// Bug (2026-12-30): bots measured a gap from box to box. In Springs they jumped off where the straight line to their goal was much longer than a jump,
// and fell. When they had fallen, they turned back and forth between two platforms, or came up under one, and fell again.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { Bot } from '../../../src/sim/bots/bot.ts';
import { DT } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import type { Box, V3 } from '../../../src/sim/math.ts';
import type { Match } from '../../../src/sim/match/match.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import { fight } from '../../helpers/fight.ts';

test('a bot that nobody shoots at gets around in Springs and Lanes without falling all the time', () => {
  for (const name of ['Springs', 'Lanes']) {
    let falls = 0, crossed = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const m = fight(name), bot = new Bot(seed), [me] = m.players;
      let from = me.pos;
      for (let i = 0; i < 60 / DT; i++) {
        for (const p of m.players) p.hp = p.stats.maxHp;
        const before = me.grounded;
        m.events = [];
        m.step([{ ...bot.think(m, 0), fire: false }, idleCmd()]);
        falls += m.events.filter((e) => e.type === 'fallBounce' && e.id === 0).length;
        if (before && !me.grounded) from = { ...me.pos };
        if (!before && me.grounded && !m.boxes.some((b) => b.kind === 'floor' && [from, me.pos].every((p) => p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z))) crossed++;
      }
    }
    assert.ok(crossed > 40, `${name}: only ${crossed} jumps to another platform, the test does not reach the situation`);
    assert.ok(falls <= crossed / 25, `${name}: ${falls} falls, ${crossed} jumps to another platform`);
  }
});

test('a bot that has fallen under a platform comes up beside it, and nobody aims beside a narrow beam', () => {
  // Two platforms with a beam above the gap between them. Thrown up below one of them, it has to steer out while it rises.
  const box = (kind: Box['kind'], x: number, z: number, w: number, d: number, low: number, high: number): Box => ({ kind, min: v3(x - w / 2, low, z - d / 2), max: v3(x + w / 2, high, z + d / 2) });
  const boxes = [box('floor', 0, 3.4, 3, 3, -0.8, 0.6), box('floor', 0, -3.4, 3, 3, -0.8, 0.6), box('floor', 0, 0, 20, 0.6, 5, 5.4), box('floor', 14, 0, 8, 10, -1, 0), box('floor', -14, 0, 8, 10, -1, 0)];
  const arena = { ...ARENAS[0], boxes, pads: undefined, spawns: [Array<V3>(4).fill(v3(-14)), Array<V3>(4).fill(v3(14))] as [V3[], V3[]] };
  for (let seed = 1; seed <= 8; seed++) {
    const m = fight(arena), bot = new Bot(seed), [me] = m.players;
    let falls = 0, i = 0;
    Object.assign(me, { pos: v3(0.2, -4, 3), grounded: false });
    for (; i < 6 / DT && (!me.grounded || i < 2); i++) {
      for (const p of m.players) p.hp = p.stats.maxHp;
      m.events = [];
      m.step([{ ...bot.think(m, 0), fire: false, block: false }, idleCmd()]);
      falls += m.events.filter((e) => e.type === 'fallBounce' && e.id === 0).length;
    }
    assert.ok(falls <= 2 && me.grounded, `seed ${seed}: ${falls} falls, at ${JSON.stringify(me.pos)}`);
  }
  let beams = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const m = fight({ ...arena, boxes: [box('floor', 0, 0, 20, 0.6, -1, 0)] }), bot = new Bot(seed);
    Object.assign(m.players[0], { pos: v3(), grounded: true });
    bot.think(m, 0);
    const { goal } = bot as unknown as { goal: { z: number } | null };
    if (goal) { beams++; assert.ok(Math.abs(goal.z) <= 0.3, `seed ${seed}: ${goal.z}`); }
  }
  assert.ok(beams > 20, `${beams} goals`);
});

test('a bot that has fallen does not come up where another platform covers a part of it', () => {
  // The nearest side of the platform is 1.27 m from the next one. A body that comes up 0.8 m beside it touches that one with 3 cm. In Big Numbers a bot fell 40 times in a row there.
  const at = (x: number, x2: number): Box => ({ kind: 'floor', min: v3(x, -1, -10), max: v3(x2, 0, 10) });
  const m = fight({ ...ARENAS[0], boxes: [at(-10, 0), at(1.27, 11.27)], pads: undefined }), [me] = m.players, bot = new Bot(1) as unknown as { recover(m: Match, me: Match['players'][0]): { x: number; z: number } };
  Object.assign(me, { pos: v3(0.6, -5, 9), vel: v3(0, -4), grounded: false });
  const { x, z } = bot.recover(m, me);
  assert.ok(z > 0.5 && Math.abs(x) < 0.1, `it goes to ${x.toFixed(2)}, ${z.toFixed(2)} and not to the free side`);
});
