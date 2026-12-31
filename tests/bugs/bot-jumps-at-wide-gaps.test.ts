// Bug (2026-12-30): bots measured a gap from box to box. In Springs they jumped off where the straight line to their goal was much longer than a jump,
// and fell. When they had fallen, they turned back and forth between two platforms, or came up under one, and fell again.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../../src/sim/bot.ts';
import { DT } from '../../src/sim/config.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import { fight } from '../fight.ts';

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
