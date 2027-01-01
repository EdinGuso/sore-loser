// Bug (2027-01-01): a bot that the energy field had thrown up beside a house flew straight at the nearest ground, also when a wall or a window stood in front of it.
// It pressed against that until it fell again, mostly until it was dead, above all at the windows of Bad Neighbours.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { Bot } from '../../../src/sim/bots/bot.ts';
import { DT } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import type { Box, V3 } from '../../../src/sim/math.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import { fight, put } from '../../helpers/fight.ts';

test('a bot that fell beside a wall goes to ground that it can get onto', () => {
  const box = (kind: Box['kind'], x: number, z: number, w: number, d: number, low: number, top: number): Box => ({ kind, min: v3(x - w / 2, low, z - d / 2), max: v3(x + w / 2, top, z + d / 2) });
  // A house whose front is closed, and across the street some ground that is open but further away.
  const arena = { ...ARENAS[0], boxes: [box('floor', -6, 0, 6, 16, -1, 0), box('cover', -3.2, 0, 0.4, 16, 0, 8), box('floor', 5, 0, 6, 16, -1, 0)], pads: undefined, spawns: [Array<V3>(4).fill(v3(-6, 0, 0)), Array<V3>(4).fill(v3(6, 0, 0))] as [V3[], V3[]] };
  for (let seed = 1; seed <= 20; seed++) {
    const m = fight(arena), bot = new Bot(seed), [me, foe] = m.players;
    put(m, v3(-2, -6, (seed % 5) - 2), v3(6, 0, 0));
    let falls = 0, i = 0;
    for (; i < 12 / DT && !(falls && me.grounded); i++) {
      me.hp = foe.hp = 100;
      m.events = [];
      m.step([{ ...bot.think(m, 0), fire: false }, idleCmd()]);
      falls += m.events.filter((e) => e.type === 'fallBounce' && e.id === 0).length;
    }
    assert.ok(falls, `seed ${seed}: it never fell`);
    assert.ok(me.grounded && falls <= 2, `seed ${seed}: ${falls} falls, and after ${(i * DT).toFixed(1)} s it is at ${me.pos.x.toFixed(1)}, ${me.pos.y.toFixed(1)}`);
  }
});
