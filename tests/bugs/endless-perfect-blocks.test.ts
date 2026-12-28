// Bug (2026-12-28): between two shields that are close to each other, a bullet flies back and forth many times per second.
// With Perfect Timing on both sides, each time doubled its damage, up to billions, and halved the cooldown again.
// Since 0.15.0 it doubles without a limit, as the card says, but only while both blocks are perfect, and the cooldown is halved once.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, GUN, POWER, ROUND } from '../../src/sim/config.ts';
import { centre, Match } from '../../src/sim/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

test('a bullet between two perfect blocks gets stronger only while they are perfect, and the wait is halved once', () => {
  const m = new Match(cleanRules({ fights: 1, arenas: ['Crossing'] }), 1), start = m.save();
  for (const p of start.players) p.cards = ['parry'];
  m.load(start);
  for (const p of m.players) p.hp = p.stats.maxHp;
  while (m.phase !== 'fight' || m.phaseT < DT) { assert.ok(m.phaseT <= ROUND.countdown + 1); m.step(m.players.map(idleCmd)); }
  const [a, b] = m.players;
  [a, b].forEach((p, i) => Object.assign(p, { pos: v3(i * 3.6, 20, 0), prev: v3(i * 3.6, 20, 0), vel: v3(), grounded: false }));
  m.step(m.players.map(() => ({ ...idleCmd(), block: true })));
  const c = centre(a), cooldown = a.blockCd;
  m.bullets = [{ id: 1, owner: 0, by: 0, pos: v3(c.x + 1.8, c.y, 0), prev: c, vel: v3(60), damage: GUN.damage, size: 0.16, bounces: 0, homing: 0, blast: 0, life: 3, child: false, look: 0, pierce: 0, skip: -1, back: 0, mode: 0 }];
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
