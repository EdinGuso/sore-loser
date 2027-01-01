// Bug (2026-12-28): since bullets fall more, the one that Switcheroo sends back from the new place hit the floor in front of an enemy
// far away, or with slow bullets also a near one. A blocked bullet without the card already reckoned with the fall.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GUN } from '../../../src/sim/config.ts';
import { add, dist, lob, sub, v3 } from '../../../src/sim/math.ts';
import { centre, eye } from '../../../src/sim/match/match.ts';
import { fight, put, step } from '../../helpers/fight.ts';

test('the bullet of Switcheroo still hits from far away and when it is slow', () => {
  for (const [far, bulletSpeed] of [[26, 100], [14, 50]]) {
    const m = fight('Crossing', [[], ['swap']], { bulletSpeed }), [a, b] = m.players;
    let at = [v3(0, 20, 0), v3(far, 20, 0)], swapped = false;
    const go = (fire = false): void => {
      put(m, ...at);
      step(m, { fire, aim: add(eye(a), lob(sub(centre(b), eye(a)), a.stats.bulletSpeed, GUN.bulletGravity)) });
    };
    a.stats.spread = 0;
    go(true);
    for (let i = 0; i < 150 && m.bullets.length; i++) {
      if (!swapped) b.blockT = 0.2;
      go();
      if (!swapped && dist(a.pos, at[0]) > 5) { swapped = true; at = at.reverse(); }
    }
    assert.ok(swapped, 'the test did not swap');
    assert.ok(a.hp < a.stats.maxHp, `missed on ${far} m with ${bulletSpeed}% bullet speed`);
  }
});
