// Plughole: the water does what its text says. Whoever stands still in it goes down the drain.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { ROUND, TICK_RATE } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import { Match } from '../../../src/sim/match/match.ts';
import { cleanRules } from '../../../src/sim/rules.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import '../../helpers/no-intro.ts';

test('from most places in the water, somebody who stands still goes down the drain', () => {
  const index = ARENAS.findIndex((a) => a.name === 'Plughole');
  for (const arena of layouts(ARENAS[index])) for (const size of [0.55, 1, 1.7]) {
    const wide = Math.max(...arena.belts!.map((b) => b.x + b.w / 2)), deep = Math.max(...arena.belts!.map((b) => b.z + b.d / 2)), dry: string[] = [];
    let tried = 0, longest = 0;
    for (let x = 1.5 - wide; x < wide; x += 3) for (let z = 1.5 - deep; z < deep; z += 3) {
      const m = new Match(cleanRules({ timeLimit: 0 }), 1), [me, foe] = m.players, h = size / 2;
      if (arena.boxes.some((b) => b.max.y > 0 && x + h > b.min.x && x - h < b.max.x && z + h > b.min.z && z - h < b.max.z) || !arena.boxes.some((b) => b.max.y === 0 && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z)) continue;
      m.load({ ...m.save(), arenaIndex: index, phase: 'countdown', phaseT: ROUND.countdown });
      Object.defineProperty(m, 'arena', { value: arena });
      m.step(m.players.map(idleCmd));
      Object.assign(me, { pos: v3(x, 0, z), vel: v3(), grounded: true });
      me.stats = { ...me.stats, size };
      let i = 0;
      for (; i < 25 * TICK_RATE && me.pos.y > -2; i++) { foe.pos = v3(0, 60, 0); m.step(m.players.map(idleCmd)); }
      tried++;
      longest = Math.max(longest, me.pos.y > -2 ? 0 : i / TICK_RATE);
      if (me.pos.y > -2) dry.push(`${x},${z} to ${me.pos.x.toFixed(1)},${me.pos.z.toFixed(1)}`);
    }
    if (process.env.SHOW) console.log(arena.fits, size, tried, dry.length, longest, dry.join(' | '));
    assert.ok(tried > 60 && dry.length < tried * 0.3, `for ${arena.fits}, size ${size}: ${dry.length} of ${tried} stay: ${dry.join(' | ')}`);
  }
});
