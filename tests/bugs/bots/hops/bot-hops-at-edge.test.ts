// Bug (2026-12-28): in Lanes, bots jumped off towards a higher platform, turned back in the air at once and did it again,
// until the fight was very long.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../../src/sim/arenas/arenas.ts';
import { Bot } from '../../../../src/sim/bots/bot.ts';
import type { Box } from '../../../../src/sim/math.ts';
import { Match } from '../../../../src/sim/match/match.ts';
import { cleanRules } from '../../../../src/sim/rules.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';

test('a bot gets from the lanes onto the higher platforms beside them', () => {
  const lanes = ARENAS.findIndex((a) => a.name === 'Lanes');
  let jumps = 0, arrived = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const m = new Match(cleanRules({}), seed), bot = new Bot(seed), start = m.save(), me = m.players[0];
    m.load({ ...start, arenaIndex: lanes, players: start.players.map((p, i) => ({ ...p, pos: { x: i ? 12 : -12, y: 0, z: i ? 7.5 : -7.5 } })) });
    let from = 0, high = false; // where it last stood, and whether it left a lane for a higher platform
    for (let i = 0; i < 60 * 60; i++) {
      for (const p of m.players) p.hp = p.stats.maxHp; // nobody dies, so the bot has a full minute
      const { goal } = bot as unknown as { goal: { floor: Box } | null }, before = me.grounded;
      m.step([bot.think(m, 0), idleCmd()]);
      const beside = Math.abs(me.pos.z) < 4.25 && Math.abs(me.pos.x) > 4;
      if (before) from = me.pos.y;
      if (!me.grounded && beside && from < 0.5 && !high && goal && goal.floor.max.y > 3) { high = true; jumps++; }
      if (me.grounded) { if (high && me.pos.y > 2) arrived++; high = false; }
    }
  }
  assert.ok(jumps > 10, `only ${jumps} jumps, the test does not reach the situation`);
  assert.ok(arrived > jumps * 0.7, `${arrived} of ${jumps} jumps arrived`);
});
