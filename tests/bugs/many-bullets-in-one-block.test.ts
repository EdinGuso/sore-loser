// A block that caught several bullets at once ran its cards once per bullet. Five bullets of Scatterbrain left a
// Perfect Timing block with no cooldown at all, and with two, Switcheroo changed places twice: nothing happened.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../src/sim/cards.ts';
import { DT, POWER, ROUND } from '../../src/sim/config.ts';
import { centre, Match } from '../../src/sim/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

/** Player 0 at x = 0 starts a block, and bullets of player 1 at x = 10 arrive in the same step. */
function caught(card: CardId, bullets: number): Match {
  const m = new Match(cleanRules({ fights: 1, arenas: ['Crossing'] }), 1), start = m.save(), idle = m.players.map(idleCmd);
  start.players[0].cards = [card];
  m.load(start);
  for (const p of m.players) p.hp = p.stats.maxHp;
  for (let i = 0; i < ROUND.countdown / DT + 1; i++) m.step(idle);
  assert.equal(m.phase, 'fight');
  m.players.forEach((p, i) => Object.assign(p, { pos: v3(i * 10, 20, 0), prev: v3(i * 10, 20, 0), vel: v3() }));
  m.step([{ ...idleCmd(), block: true }, idleCmd()]);
  const { x, y, z } = centre(m.players[0]);
  for (let i = 0; i < bullets; i++) {
    m.bullets.push({
      id: 900 + i, owner: 1, by: 1, pos: v3(x + 2.6, y + i * 0.05, z), prev: v3(), vel: v3(-40, 0, 0), damage: 10, size: 0.16, bounces: 0, homing: 0,
      blast: 0, life: 3, child: false, look: 0, pierce: 0, skip: -1, back: 0, mode: 0,
    });
  }
  m.step(idle);
  m.step(idle);
  assert.ok(m.bullets.length === bullets && m.bullets.every((b) => b.owner === 0), 'the test did not block all of them');
  return m;
}

test('Perfect Timing halves the cooldown once for each block', () => {
  for (const n of [1, 2, 5]) {
    const { stats, blockCd } = caught('parry', n).players[0];
    assert.ok(blockCd > stats.blockCooldown * POWER.parryCooldown - 0.1, `${blockCd} s left after ${n} bullets`);
  }
});

test('Switcheroo changes places once, however many bullets are caught', () => {
  for (const n of [1, 2, 4, 5]) assert.ok(Math.abs(caught('swap', n).players[0].pos.x - 10) < 0.5, `${n} bullets`);
});
