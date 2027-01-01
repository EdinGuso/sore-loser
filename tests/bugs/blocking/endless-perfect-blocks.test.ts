// Bug (2026-12-28): between two shields that are close to each other, a bullet flies back and forth many times per second.
// With Perfect Timing on both sides, each time doubled its damage, up to billions, and halved the cooldown again.
// Since 0.15.0 it doubles without a limit, as the card says, but only while both blocks are perfect, and the cooldown is halved once.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GUN, POWER } from '../../../src/sim/config.ts';
import { centre } from '../../../src/sim/match/match.ts';
import { v3 } from '../../../src/sim/math.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import { bullet, fight, put } from '../../helpers/fight.ts';

test('a bullet between two perfect blocks gets stronger only while they are perfect, and the wait is halved once', () => {
  const m = fight('Crossing', [['parry'], ['parry']]), [a] = m.players;
  put(m, v3(0, 20), v3(3.6, 20));
  m.step(m.players.map(() => ({ ...idleCmd(), block: true })));
  const c = centre(a), cooldown = a.blockCd;
  m.bullets = [bullet(v3(c.x + 1.8, c.y), v3(60))];
  m.events = [];
  for (let i = 0; i < 8; i++) m.step(m.players.map(idleCmd));
  const blocked = m.events.filter((e) => e.type === 'reflect').length;
  assert.ok(blocked >= 5, `only ${blocked} perfect blocks`);
  assert.equal(m.events.filter((e) => e.type === 'effect' && e.card === 'parry').length, 2, 'one message for each player');
  assert.equal(m.bullets[0].damage, GUN.damage * POWER.parryDamage ** blocked);
  assert.ok(a.blockCd > cooldown * POWER.parryCooldown - 0.2, `${a.blockCd} s left of ${cooldown} s`);
  const { damage } = m.bullets[0];
  for (let i = 0; i < 8; i++) m.step(m.players.map(idleCmd));
  assert.ok(m.events.filter((e) => e.type === 'reflect').length > blocked, 'no block after the perfect time');
  assert.ok(m.bullets[0].damage <= damage * POWER.parryDamage, `${m.bullets[0].damage}`);
});
