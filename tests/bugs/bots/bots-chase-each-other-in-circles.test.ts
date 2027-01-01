// Bug (2026-12-31): two bots ran around a block in the middle for 3 minutes, exactly opposite each other and without one shot, because each of them went to
// where the other one had just been. It happened in 5 of 120 fights of one against one in Who Ate the Middle?.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { Bot } from '../../../src/sim/bots/bot.ts';
import { DT } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import type { Box, V3 } from '../../../src/sim/math.ts';
import { Match } from '../../../src/sim/match/match.ts';
import { cleanRules } from '../../../src/sim/rules.ts';
import '../../helpers/no-intro.ts';

test('two bots do not run around a block after each other without end', () => {
  // A walk around a tall block, too narrow to look around its corners
  const boxes: Box[] = [{ kind: 'floor', min: v3(-9, -1, -9), max: v3(9, 0, 9) }, { kind: 'cover', min: v3(-6, 0, -6), max: v3(6, 12, 6) }];
  const arenaIndex = ARENAS.push({ ...ARENAS[0], name: 'Test', boxes, pads: undefined, spawns: [Array<V3>(4).fill(v3(-7.5, 0, 0)), Array<V3>(4).fill(v3(7.5, 0, 0))] }) - 1;
  try {
    const long: number[] = [];
    for (let seed = 1; seed <= 12; seed++) {
      const m = new Match(cleanRules({ timeLimit: 0 }), seed), bots = m.players.map((p) => new Bot(seed * 16 + p.id)), start = m.save();
      m.load({ ...start, arenaIndex, phase: 'fight', players: start.players.map((p, i) => ({ ...p, pos: v3(i ? 7.5 : -7.5, 0, 0), grounded: true })) });
      let steps = 0;
      while (!m.events.some((e) => e.type === 'hit') && steps < 60 / DT) { m.events = []; m.step(bots.map((b, id) => b.think(m, id))); steps++; }
      long.push(Math.round(steps * DT));
    }
    assert.ok(Math.max(...long) < 45, `seconds until somebody was hit: ${long}`);
  } finally { ARENAS.pop(); }
});
