// Bug (2026-12-28): since bullets fall more, the one that Switcheroo sends back from the new place hit the floor in front of an enemy
// far away, or with slow bullets also a near one. A blocked bullet without the card already reckoned with the fall.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, GUN, ROUND } from '../../src/sim/config.ts';
import { add, dist, lob, sub, v3 } from '../../src/sim/math.ts';
import { centre, eye, Match } from '../../src/sim/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

test('the bullet of Switcheroo still hits from far away and when it is slow', () => {
  for (const [far, bulletSpeed] of [[26, 100], [14, 50]]) {
    const m = new Match(cleanRules({ bulletSpeed }), 1), start = m.save(), [a, b] = m.players;
    start.players[1].cards = ['swap'];
    m.load({ ...start, arenaIndex: 0, phase: 'reveal', phaseT: 99 });
    for (let i = 0; i < ROUND.countdown / DT + 2; i++) m.step(m.players.map(idleCmd));
    m.events = [];
    let at = [v3(0, 20, 0), v3(far, 20, 0)], swapped = false;
    const step = (fire = false): void => {
      m.players.forEach((p, i) => Object.assign(p, { pos: { ...at[i] }, vel: v3() }));
      m.step([{ ...idleCmd(), fire, aim: add(eye(a), lob(sub(centre(b), eye(a)), a.stats.bulletSpeed, GUN.bulletGravity)) }, idleCmd()]);
    };
    a.stats.spread = 0;
    step(true);
    for (let i = 0; i < 150 && m.bullets.length; i++) {
      if (!swapped) b.blockT = 0.2;
      step();
      if (!swapped && dist(a.pos, at[0]) > 5) { swapped = true; at = at.reverse(); }
    }
    assert.ok(swapped, 'the test did not swap');
    assert.ok(a.hp < a.stats.maxHp, `missed on ${far} m with ${bulletSpeed}% bullet speed`);
  }
});
