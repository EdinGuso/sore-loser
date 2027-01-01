// Bug (2026-12-31): a bot that hopped on its way to a lift pad steered to the platform high above in the air, too, although the pad had not thrown it up yet.
// So it fell off beside the pad, above all from the small garden between the houses of Bad Neighbours.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../../src/sim/arenas/arenas.ts';
import { Bot } from '../../../../src/sim/bots/bot.ts';
import { DT } from '../../../../src/sim/config.ts';
import { v3 } from '../../../../src/sim/math.ts';
import type { Box, V3 } from '../../../../src/sim/math.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';
import { fight, put } from '../../../helpers/fight.ts';

test('a bot that hops on its way to a lift pad still lands on it', () => {
  // Only the pad at the end of a small island leads up to the platform where the opponent stands.
  const box = (x: number, z: number, w: number, d: number, top: number): Box => ({ kind: 'floor', min: v3(x - w / 2, top - 0.6, z - d / 2), max: v3(x + w / 2, top, z + d / 2) });
  const arena = { ...ARENAS[0], boxes: [box(0, 0, 4, 9, 0), box(0, 10.5, 8, 4, 4.5)], pads: [{ x: 0, y: 0, z: 3.4, w: 1.6, d: 1.6, up: 22 }], spawns: [Array<V3>(4).fill(v3(0, 0, -3.5)), Array<V3>(4).fill(v3(0, 4.5, 11))] as [V3[], V3[]] };
  let hops = 0, falls = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const m = fight(arena), bot = new Bot(seed), [me] = m.players;
    put(m, v3(0, 0, -3.5), v3(0, 4.5, 11));
    let hopped = false, thrown = false;
    for (let i = 0; i < 8 / DT && !thrown; i++) {
      const cmd = { ...bot.think(m, 0), fire: false }, { goal } = bot as unknown as { goal: { pad?: object } | null };
      if (!hopped && me.grounded && goal?.pad && me.pos.z > 0.2) { hopped = cmd.jump = true; hops++; }
      m.events = [];
      m.step([cmd, idleCmd()]);
      thrown = m.events.some((e) => e.type === 'pad' && e.id === 0);
      if (m.events.some((e) => e.type === 'fallBounce' && e.id === 0)) { falls++; break; }
    }
  }
  assert.ok(hops >= 15, `only ${hops} hops, the test does not reach the situation`);
  assert.equal(falls, 0, `${falls} falls after ${hops} hops`);
});
