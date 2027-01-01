// Bug (2026-12-31): where two floors meet exactly at a whole metre, a bot saw an edge at the end of its stretch and jumped, came down short of it and jumped again. When it
// gave up, it went back and began again, although it stood at its goal. With 1 against 4 in Overpacked, a bot hopped at its start for up to 18 seconds.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../../../../src/sim/bots/bot.ts';
import { DT } from '../../../../src/sim/config.ts';
import { v3 } from '../../../../src/sim/math.ts';
import { teamsOf } from '../../../../src/sim/rules.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';
import { fight, put } from '../../../helpers/fight.ts';

test('a bot walks over the line where two floors meet', () => {
  const slow: number[] = [];
  for (let seed = 1; seed <= 20; seed++) {
    const m = fight('Overpacked', [], { teams: teamsOf(3, 3) }), bot = new Bot(seed), [me] = m.players;
    put(m, v3(-26, 0, 7.4), ...m.players.slice(1).map((p) => (p.team === me.team ? v3(-26, 0, -8) : v3(26, 0, -2))));
    let steps = 0;
    while (me.pos.x < -20 && steps < 12 / DT) { m.step(m.players.map((p) => (p === me ? { ...bot.think(m, 0), fire: false } : idleCmd()))); steps++; }
    slow.push(steps * DT);
  }
  assert.ok(slow.filter((s) => s > 4).length <= 1, `needed ${slow.map((s) => s.toFixed(1)).join(', ')} s for 6 m`);
});

test('a bot does not give up while it stands at its goal', () => {
  const gaveUp = [0.4, 3].map((away) => {
    const m = fight('Ring'), bot = new Bot(1), [me] = m.players;
    let n = 0;
    for (let i = 0; i < 10; i++) { bot.think(m, 0); m.step([idleCmd(), idleCmd()]); }
    const { x, z } = me.pos, floor = m.boxes.find((b) => b.kind === 'floor' && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z && Math.abs(b.max.y - me.pos.y) < 0.1)!;
    Object.assign(bot, { giveUp: () => n++, held: 2, last: { ...me.pos }, goal: { x: x + away, z, floor }, goalT: 1 });
    bot.think(m, 0);
    return n;
  });
  assert.deepEqual(gaveUp, [0, 1]);
});
