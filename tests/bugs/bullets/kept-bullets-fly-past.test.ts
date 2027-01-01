// Bug (2026-12-29): every bullet kept by Keep the Change made the fan of the next shot wider. Of 25 only 11 arrived 3.5 m away, although all were aimed at the middle.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { POWER } from '../../../src/sim/config.ts';
import { len, v3 } from '../../../src/sim/math.ts';
import { LOOK } from '../../../src/sim/match/match.ts';
import { fight, put, step } from '../../helpers/fight.ts';

/** Throws n kept bullets at the middle of somebody this far away, who does not move. arrived: the part of their damage that came through. */
function thrown(n: number, far: number): { arrived: number; angles: number[] } {
  const m = fight('Crossing', [['change'], []]), [p, q] = m.players, hold = (): void => put(m, v3(0, 60, 0), v3(far, 60, 0)); // high above everything
  q.hp = q.stats.maxHp = 1e6;
  Object.assign(p.fx, { kept: n, keep: 2 });
  hold();
  step(m, { fire: true, aim: v3(far, 60.75 + 6 * (far / p.stats.bulletSpeed) ** 2, 0) }); // so much higher as they fall on the way
  m.bullets = m.bullets.filter((b) => b.look === LOOK.kept);
  const angles = m.bullets.map((b) => b.vel.z / len(b.vel));
  for (let i = 0; i < 40 && m.bullets.length; i++) { hold(); step(m); }
  return { arrived: (1e6 - q.hp) / (2 * n), angles };
}

test('Keep the Change: all kept bullets reach whoever they are aimed at, few and many', () => {
  for (const n of [1, 3, 8, 15, 25, 45, POWER.bulletsEach - 1]) for (const far of [2, 3.5, 6, 10, 12]) { // the shot itself takes one place
    const { arrived } = thrown(n, far);
    assert.ok(Math.abs(arrived - 1) < 1e-6, `${Math.round(arrived * 100)}% of ${n} bullets arrived ${far} m away`);
  }
});

test('Keep the Change: they still fly side by side, and three as far apart as ever', () => {
  const { angles } = thrown(3, 6);
  assert.deepEqual(angles.map((a) => Math.round(a * 1000)), [-50, 0, 50]);
  for (const n of [8, 45]) assert.equal(new Set(thrown(n, 6).angles).size, n, `some of ${n} fly the same way`);
});
