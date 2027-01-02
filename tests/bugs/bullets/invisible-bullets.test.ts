// Bug (2026-12-28): with more than 400 bullets in the air, some were invisible but still hit.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../../../src/sim/math.ts';
import { Match, MAX_BULLETS } from '../../../src/sim/match/match.ts';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { POWER } from '../../../src/sim/config.ts';
import { cleanRules, teamsOf } from '../../../src/sim/rules.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';

test('the most bullets that can fly are all drawn and all reach the guest', () => {
  const rules = cleanRules({ teams: teamsOf(4, 4), arenas: ['Market Day'] }), m = new Match(rules, 1), guest = new Match(rules, 2), start = m.save();
  const cards: [CardId, number][] = [['buck', 6], ['rapid', 30], ['reload', 5], ['orbs', 1]]; // as many and as fast as the limits allow
  for (const p of start.players) { p.cards = cards.flatMap(([id, n]) => Array<CardId>(n).fill(id)); p.ammo = 999; p.hp = 999; }
  m.load(start);
  // Under the open sky: a roof would stop the bullets early.
  const cmd = { ...idleCmd(), aim: v3(0, 60, 0), fire: true };
  let most = 0;
  for (let i = 0; i < 600; i++) {
    m.step(m.players.map(() => cmd));
    if (m.bullets.length <= most) continue;
    most = m.bullets.length;
    guest.load(m.save());
    assert.equal(guest.bullets.length, most, 'the guest does not get all bullets');
  }
  assert.ok(most > 1000, `only ${most} bullets, the test does not reach the limits`);
  assert.equal(most, 8 * POWER.bulletsEach, 'not everybody has as many as fit'); // all eight play here
  assert.ok(most * 1.5 <= MAX_BULLETS, `${most} bullets, no room for those that never make room, such as open vacuum cleaners`);
});
