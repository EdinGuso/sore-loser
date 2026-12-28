// Bug (2026-12-29): with five Quick Guards, or four and an Umbrella Policy, the next block began before the last one was over.
// Whoever held the button could not be hit until the energy field no longer cared about blocks.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../src/sim/cards.ts';
import { BLOCK, DT, ROUND } from '../../src/sim/config.ts';
import { centre, Match } from '../../src/sim/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

test('there is a moment without a shield after every block, whatever the cards are', () => {
  for (const cards of [['guard.r', 'guard.r', 'guard.r', 'guard.r', 'guard.r'], ['guard.r', 'guard.r', 'guard.r', 'guard.r', 'brolly'], ['parry', 'guard.r', 'guard.r', 'swap', 'change', 'shove', 'brolly', 'brolly']] as CardId[][]) {
    const m = new Match(cleanRules({ timeLimit: 0, arenas: ['Crossing'] }), 1), start = m.save(), gaps: number[] = [];
    start.players[0].cards = cards;
    m.load({ ...start, phase: 'reveal', phaseT: 99 });
    for (let i = 0; i < ROUND.countdown / DT + 2; i++) m.step(m.players.map(idleCmd));
    const [p, q] = m.players;
    let gap = -1, caught = 0;
    for (let i = 0; i < 20 / DT; i++) {
      Object.assign(p, { pos: v3(0, 20, 0), vel: v3(), hp: p.stats.maxHp });
      Object.assign(q, { pos: v3(12, 20, 0), vel: v3(), hp: 100 });
      // A bullet right at the start of a block, for Perfect Timing.
      const c = centre(p);
      if (p.blockT === p.stats.blockTime) m.bullets = [{ id: i, owner: 1, by: 1, pos: v3(c.x + 3, c.y, c.z), prev: c, vel: v3(-60), damage: 1, size: 0.16, bounces: 0, homing: 0, blast: 0, life: 3, child: false, look: 0, pierce: 0, skip: -1, back: 0, mode: 0 }];
      m.step([{ ...idleCmd(), block: true }, idleCmd()]);
      caught += m.events.filter((e) => e.type === 'reflect').length;
      m.events = [];
      if (p.blockT > 0) { if (gap > 0) gaps.push(gap * DT); gap = 0; } else if (gap >= 0) gap++;
    }
    assert.ok(caught > 5 && gaps.length > 5, `${cards}: ${caught} caught, ${gaps.length} blocks`);
    assert.ok(Math.min(...gaps) > BLOCK.rest - 2.5 * DT, `${cards}: only ${Math.min(...gaps)} s without a shield`);
  }
});
