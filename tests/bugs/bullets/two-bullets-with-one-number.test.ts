// Bug (2027-01-01): a bullet of Boomerang Tax that was blocked on its way home left things at the next wall that had the same numbers as those from the wall before.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { BLOCK, GUN, POWER } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import { LOOK, MODE } from '../../../src/sim/match/match.ts';
import { bullet, fight, put, step } from '../../helpers/fight.ts';

test('what a bullet leaves at a wall before and after a block has numbers of its own', () => {
  const m = fight('Crossing', [['back', 'pack', 'cling']]), b = bullet(v3(0, 3, 7), v3(0, -40), { back: 1, life: GUN.bulletLife }), ids = new Set<number>();
  m.bullets.push(b);
  const until = (done: () => boolean, them = v3(0, 35, 20)): void => { for (let i = 0; !done(); i++) { assert.ok(i < 60, 'it did not come to that'); put(m, v3(0, 35, 7), them); step(m); for (const x of m.bullets) ids.add(x.id); } };
  until(() => b.back === 2); // at the floor it turns round
  const first = ids.size;
  m.players[1].blockT = BLOCK.active;
  until(() => b.thrown === 1, v3(0, 4, 7)); // and is blocked on its way up
  assert.equal(b.back, 0);
  Object.assign(b, { pos: v3(0, 3, 7), vel: v3(0, -40) });
  until(() => b.mode === MODE.stuck || !m.bullets.includes(b));
  const { pack } = m.players[0].stats; // small ones at each wall. The bullet is the second slime itself
  assert.deepEqual([first, ids.size], [2 + pack, 2 + 2 * pack]);
  assert.equal(new Set(m.bullets.map((x) => x.id)).size, m.bullets.length);
});

// Found 2027-01-02, before the limit in the air went from 140 to 400: the bullets of Clearance Sale counted on from 400, those of Keep the Change from 200.
test('with the most bullets in the air, no two that cards have made have one number', () => {
  POWER.changeMost = POWER.bulletsEach; // as many as could ever be in the air, or they would not meet, whatever their numbers
  const m = fight('Crossing', [['change', 'sale', 'mag.r', ...Array<CardId>(9).fill('reload.r')]]), [p] = m.players;
  const go = (mine = {}): void => { put(m, v3(0, 40), v3(0, 40, 30)); step(m, { aim: v3(0, 60, 0), ...mine }); };
  while (p.ammo) go({ fire: true }); // now it reloads, and the sale flies out
  while (!p.ammo) go();
  const sale = m.bullets.filter((b) => b.look === LOOK.sale).length;
  p.fx.kept = POWER.bulletsEach - sale - 1;
  while (p.fx.kept) go({ fire: true });
  assert.ok(sale > 20 && m.bullets.filter((b) => b.look === LOOK.kept).length > 200, 'both are in the air');
  assert.equal(new Set(m.bullets.map((b) => b.id)).size, m.bullets.length);
});
