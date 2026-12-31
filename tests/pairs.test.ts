// Rules of the joined card pairs, above all where three cards meet.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../src/sim/cards.ts';
import { DT, POWER } from '../src/sim/config.ts';
import { MODE } from '../src/sim/match.ts';
import type { Match } from '../src/sim/match.ts';
import { v3 } from '../src/sim/math.ts';
import { flightOf } from '../src/sim/powers.ts';
import { bullet, fight, put, step } from './fight.ts';

/** Player 1 floats beside a floor and player 0 far above. A bullet of player 0, that is `age` seconds old, hits the floor 1.5 m away. */
function beside(cards: CardId[], age = 0, more = {}): { m: Match; hurt: number; push: number } {
  const m = fight('Crossing', [cards], { health: 300 }), s = m.players[0].stats, at = [v3(0, 25, -20), v3(0, 0.1, 7)];
  m.bullets = [bullet(v3(1.5, 0.4, 7), v3(0, -46), { damage: s.damage, blast: s.blast, bounces: s.bounces, back: s.back, life: flightOf(s.bulletSpeed) - age, ...more })];
  put(m, ...at);
  let hurt = 0, push = 0;
  for (let i = 0; i < 3; i++) { for (const e of step(m)) if (e.type === 'hit' && e.id === 1) hurt += e.damage; push = Math.min(push, m.players[1].vel.x); put(m, ...at); }
  return { m, hurt, push };
}

test('Late Bloomer grows the blast, the small ones and the burst of the Vacuum Cleaner, not only slime', () => {
  const grown = 1 + POWER.bloomMore;
  assert.ok(beside(['boom', 'bloom']).hurt > 3, 'the blast did not reach');
  assert.ok(Math.abs(beside(['boom', 'bloom'], 1).hurt / beside(['boom', 'bloom']).hurt - grown) < 0.1);
  const kid = (age: number): number => beside(['pack', 'bloom'], age).m.bullets.filter((b) => b.child)[0].damage, burst = (age: number): number => beside(['vacuum', 'bloom'], age, { mode: MODE.hoover }).m.bullets[0].damage;
  for (const part of [kid, burst]) assert.ok(Math.abs(part(1) / part(0) - grown) < 0.1, `${part(1)} ${part(0)}`);
});

test('Personal Space also pushes harder with a blast', () => {
  assert.ok(beside(['boom']).push < -1 && beside(['boom', 'knock']).push < 1.3 * beside(['boom']).push, `${beside(['boom']).push} ${beside(['boom', 'knock']).push}`);
});

test('slime and the burst of the Vacuum Cleaner are hits, too', () => {
  for (const [card, mode] of [['cling', MODE.stuck], ['vacuum', MODE.hole]] as [CardId, number][]) {
    const m = fight('Crossing', [[card, 'mark', 'chill']]), q = m.players[1];
    put(m, v3(0, 25, -20), v3(0, 0, 7));
    m.bullets = [bullet(v3(1.2, 0.6, 7), v3(), { mode, blast: 3, life: 2 * DT })];
    for (let i = 0; i < 4; i++) step(m);
    assert.ok(q.hp < 100, 'it did not go off');
    assert.ok(q.fx.mark > 0 && q.fx.slow > 0, card);
  }
});

test('Hang Time with One and Done: floats until the gun is loaded again', () => {
  const m = fight('Crossing', [['hang', 'one']]), p = m.players[0];
  put(m, v3(0, 25), v3(0, 0, 7));
  let slow = 0;
  for (let i = 0; i < 90; i++) { step(m, { fire: i === 0, aim: v3(0, 90) }); if (i > 25 && p.reloadT > 0) slow = Math.max(slow, -p.vel.y); }
  assert.ok(p.stats.reload > 0.9 && slow > 1, 'the test did not fall during the reload');
  assert.ok(slow <= POWER.hangFall + 0.01, `${slow}`);
});

test('Clingy with the rare Rubber Rounds leaves slime only at the first wall', () => {
  const slimes = (bounces: number): number => {
    const m = fight('Crossing', [['cling', 'bounce.r']]);
    put(m, v3(0, 25, -20), v3(0, 25, 20));
    m.bullets = [bullet(v3(1.5, 0.4, 7), v3(0, -46), { bounces })];
    for (let i = 0; i < 3; i++) step(m);
    return m.bullets.filter((b) => b.mode === MODE.stuck).length;
  };
  assert.deepEqual([slimes(3), slimes(2), slimes(0)], [1, 0, 0]);
});
