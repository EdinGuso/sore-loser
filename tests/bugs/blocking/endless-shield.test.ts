// Bug (2026-12-29): with five Quick Guards, or four and an Umbrella Policy, the next block began before the last one was over.
// Whoever held the button could not be hit until the energy field no longer cared about blocks.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { BLOCK, DT } from '../../../src/sim/config.ts';
import { centre } from '../../../src/sim/match/match.ts';
import { v3 } from '../../../src/sim/math.ts';
import { bullet, fight, put, step } from '../../helpers/fight.ts';

test('there is a moment without a shield after every block, whatever the cards are', () => {
  for (const cards of [['guard.r', 'guard.r', 'guard.r', 'guard.r', 'guard.r'], ['guard.r', 'guard.r', 'guard.r', 'guard.r', 'brolly'], ['parry', 'guard.r', 'guard.r', 'swap', 'change', 'shove', 'brolly', 'brolly']] as CardId[][]) {
    const m = fight('Crossing', [cards]), gaps: number[] = [], [p, q] = m.players;
    let gap = -1, caught = 0;
    for (let i = 0; i < 20 / DT; i++) {
      put(m, v3(0, 20), v3(12, 20));
      p.hp = p.stats.maxHp;
      q.hp = 100;
      // A bullet right at the start of a block, for Perfect Timing.
      const c = centre(p);
      if (p.blockT === p.stats.blockTime) m.bullets = [bullet(v3(c.x + 3, c.y, c.z), v3(-60), { id: i, owner: 1, by: 1, damage: 1 })];
      caught += step(m, { block: true }).filter((e) => e.type === 'reflect').length;
      if (p.blockT > 0) { if (gap > 0) gaps.push(gap * DT); gap = 0; } else if (gap >= 0) gap++;
    }
    assert.ok(caught > 5 && gaps.length > 5, `${cards}: ${caught} caught, ${gaps.length} blocks`);
    assert.ok(Math.min(...gaps) > BLOCK.rest - 2.5 * DT, `${cards}: only ${Math.min(...gaps)} s without a shield`);
  }
});
