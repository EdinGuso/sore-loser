// Bug (2026-12-28): Power Nap could leave a tiny rest that no longer changed the health. The player looked asleep for the
// rest of the fight, and a bot that nobody saw stood still for good.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../../../src/sim/config.ts';
import { fight, step } from '../../helpers/fight.ts';

test('Power Nap is used up exactly, whatever the health was', () => {
  const m = fight('Crossing', [['nap']]), [p] = m.players;
  while (!p.grounded) step(m);
  for (const hp of [1, 10, 20.7, 33.3, 47.1]) {
    Object.assign(p, { hp });
    p.fx.nap = p.stats.nap;
    for (let i = 0; i < 6 / DT; i++) step(m);
    assert.equal(p.fx.nap, 0);
    assert.ok(Math.abs(p.hp - hp - p.stats.nap) < 1e-6, `${hp} ${p.hp}`);
  }
});
