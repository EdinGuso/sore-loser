// Bug (2026-12-28): with Straight Answer the last bullet of Vacuum Cleaner flew so far in one step that it often hit like
// a normal one and did not open: 1 of 6 shots with one copy, 1 of 3 with two. Today it is every sixth shot instead.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, POWER, ROUND } from '../../src/sim/config.ts';
import { centre, Match, MODE } from '../../src/sim/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

test('the bullet of Vacuum Cleaner opens at an enemy, however fast it is', () => {
  const m = new Match(cleanRules({ arenas: ['Crossing'] }), 1), start = m.save();
  start.players[0].cards = ['vacuum', 'sniper', 'sniper'];
  m.load({ ...start, phase: 'reveal', phaseT: 99 });
  for (let i = 0; i < ROUND.countdown / DT + 2; i++) m.step(m.players.map(idleCmd));
  const [p, q] = m.players;
  assert.ok(p.stats.bulletSpeed >= 180);
  let near = 0;
  for (let k = 0; k < 20; k++) {
    Object.assign(p, { pos: v3(-10 - k * 0.15, 20, 0), vel: v3(), ammo: 1, fireCd: 0, reloadT: 0 });
    p.fx.vacs = POWER.vacuumEvery - 1;
    Object.assign(q, { pos: v3(8, 20, 0), vel: v3(), hp: 100 });
    m.bullets = [];
    m.step([{ ...idleCmd(), aim: centre(q), fire: true }, idleCmd()]);
    const b = m.bullets.at(-1)!;
    assert.equal(b.mode, MODE.hoover);
    for (let i = 0; i < 10 && b.mode === MODE.hoover; i++) {
      // Whether the next step reaches the player before the bullet was ever close enough to open by itself.
      if (centre(q).x - b.pos.x > POWER.vacuumOpens && centre(q).x - b.pos.x - b.vel.x * DT < 0.75) near++;
      m.step(m.players.map(idleCmd));
    }
    assert.equal(b.mode, MODE.hole, `from ${p.pos.x}`);
    assert.equal(q.hp, 100);
  }
  assert.ok(near > 2, 'every bullet stopped close before the player');
});
