// Bug (2026-12-28): every hit with Spicy Rounds started the three seconds of the fire again. Whoever was hit more than once
// per second did not burn at all until the hits stopped.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, POWER, ROUND } from '../../src/sim/config.ts';
import { centre, Match } from '../../src/sim/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

test('the fire of Spicy Rounds goes on burning while more hits follow', () => {
  const m = new Match(cleanRules({ arenas: ['Crossing'], timeLimit: 0, health: 300 }), 1), start = m.save();
  start.players[0].cards = ['spicy'];
  m.load({ ...start, phase: 'reveal', phaseT: 99 });
  for (let i = 0; i < ROUND.countdown / DT + 2; i++) m.step(m.players.map(idleCmd));
  const [p, q] = m.players;
  let shots = 0, direct = 0, burnt = 0, early = 0;
  for (let i = 0; i < 8 / DT; i++) {
    Object.assign(p, { pos: v3(0, 20, 0), vel: v3(), ammo: 6 });
    Object.assign(q, { pos: v3(6, 20, 0), vel: v3() });
    m.step([{ ...idleCmd(), aim: centre(q), fire: shots < 8 }, idleCmd()]);
    for (const e of m.events) {
      if (e.type === 'shoot') shots++;
      if (e.type !== 'hit') continue;
      if (e.dir.y === 1) { burnt += e.damage; if (direct < 8 * p.stats.damage) early += e.damage; } else direct += e.damage;
    }
    m.events = [];
  }
  assert.ok(Math.abs(direct - 8 * p.stats.damage) < 1e-6, `${direct} from direct hits`);
  assert.ok(early > 0, 'nothing burnt between the hits');
  assert.ok(Math.abs(burnt - direct * p.stats.spicy) < 1e-6, `${burnt} from the fire, over ${POWER.burnTime} s`);
});
