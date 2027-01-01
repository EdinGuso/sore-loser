// Bug (2026-12-28): every hit with Spicy Rounds started the three seconds of the fire again. Whoever was hit more than once
// per second did not burn at all until the hits stopped.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, POWER } from '../../../src/sim/config.ts';
import { centre } from '../../../src/sim/match/match.ts';
import { v3 } from '../../../src/sim/math.ts';
import { fight, put, step } from '../../helpers/fight.ts';

test('the fire of Spicy Rounds goes on burning while more hits follow', () => {
  const m = fight('Crossing', [['spicy']], { health: 300 }), [p, q] = m.players;
  let shots = 0, direct = 0, burnt = 0, early = 0;
  for (let i = 0; i < 8 / DT; i++) {
    put(m, v3(0, 20), v3(6, 20));
    p.ammo = 6;
    for (const e of step(m, { aim: centre(q), fire: shots < 8 })) {
      if (e.type === 'shoot') shots++;
      if (e.type !== 'hit') continue;
      if (e.dir.y === 1) { burnt += e.damage; if (direct < 8 * p.stats.damage) early += e.damage; } else direct += e.damage;
    }
  }
  assert.ok(Math.abs(direct - 8 * p.stats.damage) < 1e-6, `${direct} from direct hits`);
  assert.ok(early > 0, 'nothing burnt between the hits');
  assert.ok(Math.abs(burnt - direct * p.stats.spicy) < 1e-6, `${burnt} from the fire, over ${POWER.burnTime} s`);
});
