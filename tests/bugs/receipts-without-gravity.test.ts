// Bug (2026-12-29): jump height and damage of a fall on the receipts ignored the options and the fun modifier Moon. The rules always counted them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas.ts';
import { FALL, ROUND } from '../../src/sim/config.ts';
import { Match } from '../../src/sim/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import { valuesOf } from '../../src/view/values.ts';
import '../no-intro.ts';

const shown = (m: Match, key: string): string => valuesOf(m, 0).find((v) => v.key === key)!.now;
/** How high player 0 really jumps in free air, and what a fall really costs. */
function real(rules: Partial<Rules>): { jump: number; fall: number; m: Match } {
  const m = new Match(cleanRules({ pickTime: 0, ...rules }), 1), [p] = m.players;
  m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === 'Crossing'), phase: 'countdown', phaseT: ROUND.countdown });
  m.step(m.players.map(idleCmd));
  assert.equal(m.phase, 'fight');
  Object.assign(p, { pos: v3(0, 20, 0), vel: v3(), grounded: true, coyote: 1 });
  do m.step([{ ...idleCmd(), jump: p.pos.y === 20 }, idleCmd()]); while (p.vel.y > 0);
  const { hp } = p, jump = p.pos.y - 20;
  m.events = [];
  Object.assign(p, { pos: v3(30, FALL.y + 0.1, 0), vel: v3(0, -5, 0) });
  while (!m.events.some((e) => e.type === 'fallBounce')) m.step(m.players.map(idleCmd));
  return { jump, fall: hp - p.hp, m };
}

test('jump height and damage of a fall are what the options make of them', () => {
  const normal = real({});
  assert.deepEqual([shown(normal.m, 'jump'), shown(normal.m, 'field')], ['100%', '100%']);
  for (const [rules, jump, field] of [[{ gravity: 60, fallDamage: 50 }, '167%', '167%'], [{ gravity: 120, fallDamage: 0 }, '83%', '0%'], [{ fun: ['moon'], fallDamage: 100 }, '250%', '333%']] as [Partial<Rules>, string, string][]) {
    const { m, ...is } = real(rules), what = JSON.stringify(rules);
    assert.ok(Math.abs(is.jump / normal.jump - parseInt(jump) / 100) < 0.1, `${what}: really ${is.jump / normal.jump}`);
    assert.equal(Math.round((is.fall / normal.fall) * 100), parseInt(field), what);
    assert.deepEqual([shown(m, 'jump'), shown(m, 'field')], [jump, field], what);
    assert.ok(valuesOf(m, 0).filter((v) => v.key === 'jump' || v.key === 'field').every((v) => !v.plain), 'it does not stand out');
  }
});

// Bug (2026-12-30): when a fall costs everything, the share was always the one for 100 health.
test('a fall that costs everything costs the health of the player', () => {
  for (const [health, share] of [[50, '167%'], [300, '10x']] as const) {
    const m = new Match(cleanRules({ fallDamage: 100, health }), 1), [p] = m.players;
    assert.equal(shown(m, 'field'), share);
    const more = valuesOf(m, 0, 'tank').find((v) => v.key === 'field')!;
    assert.ok(m.statsNext(p, 'tank').maxHp > p.stats.maxHp && more.then && more.better === undefined, 'more health is no worse');
  }
});

test('while choosing it is the gravity of the coming round', () => {
  const m = new Match(cleanRules({ pickTime: 0, fun: ['moon', 'ice'], fights: 1 }), 1);
  assert.equal(shown(m, 'jump'), '250%');
  m.load({ ...m.save(), phase: 'pick', score: [0, 1], winner: 1 });
  assert.equal(m.fun, 'moon', 'the last round had no Moon');
  assert.equal(shown(m, 'jump'), '100%');
});
