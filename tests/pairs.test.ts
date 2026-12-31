// Rules of the joined card pairs, above all where three cards meet.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../src/sim/cards.ts';
import { DT, GUN, POWER } from '../src/sim/config.ts';
import { LOOK, MODE } from '../src/sim/match.ts';
import type { Match } from '../src/sim/match.ts';
import { v3 } from '../src/sim/math.ts';
import { flightOf, ripe } from '../src/sim/powers.ts';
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

test('Personal Space pushes away from the shooter, wherever the hit comes from', () => {
  const push = (cards: CardId[], x: number, more: Parameters<typeof bullet>[2]): number => {
    const m = fight('Crossing', [cards], { health: 300 }), s = m.players[0].stats, at = [v3(-10, 20), v3(0, 20)];
    m.bullets = [bullet(v3(x, 20.8), v3(Math.sign(-x) * 40), { damage: s.damage, blast: s.blast, ...more })];
    put(m, ...at);
    for (let i = 0; i < 6; i++) { step(m); if (m.players[1].vel.x) break; }
    return m.players[1].vel.x;
  };
  const home = { back: 2 }, slime = { mode: MODE.stuck, vel: v3(), life: DT };
  assert.ok(push(['back'], 2, home) < -1 && push(['back', 'boom'], 2, home) < -1, 'the test did not hit from behind');
  // From behind, from the front while a bullet turns, with a blast, and slime behind them.
  for (const [cards, x, more] of [[['back', 'knock'], 2, home], [['back', 'knock', 'boom'], 2, home], [['back', 'knock'], -2, home], [['back', 'knock', 'boom'], -2, home], [['bounce', 'knock'], 2, {}]] as [CardId[], number, object][]) assert.ok(push(cards, x, more) > 1, `${cards} ${x}: ${push(cards, x, more)}`);
  const m = fight('Crossing', [['cling', 'knock']], { health: 300 });
  put(m, v3(-10, 0, 7), v3(0, 0, 7));
  m.bullets = [bullet(v3(1.5, 0.8, 7), v3(), { ...slime, blast: 3 })];
  for (let i = 0; i < 3; i++) step(m);
  assert.ok(m.players[1].vel.x > 1, `slime: ${m.players[1].vel.x}`);
});

test('Personal Space multiplies only the part of the push that comes from the damage of a blast', () => {
  const own = (cards: CardId[]): number => { const s = fight('Crossing', [cards]).players[0].stats; return 5 + s.damage * 0.15 * s.knock; }, two: CardId[] = ['boom', 'knock', 'knock'];
  assert.ok(Math.abs(beside(two).push / beside(['boom']).push - own(two) / own(['boom'])) < 0.05, `${beside(two).push / beside(['boom']).push} ${own(two) / own(['boom'])}`);
});

test('One and Done with Blank Cheque: a small paid bullet that comes home does not load the big one', () => {
  const left = (look: number): number => {
    const m = fight('Crossing', [['one', 'cheque', 'back']]), p = m.players[0];
    put(m, v3(0, 20), v3(20, 20, 20));
    Object.assign(p, { ammo: 0, reloadT: 0.8 });
    m.bullets = [bullet(v3(3, 20.8), v3(-46), { back: 2, look })];
    for (let i = 0; i < 6; i++) { step(m); put(m, v3(0, 20), v3(20, 20, 20)); }
    assert.equal(m.bullets.length, 0, 'it did not come home');
    return p.reloadT;
  };
  assert.ok(left(LOOK.normal) === 0 && left(LOOK.paid) > 0.6);
});

test('One and Done with Last Word: every shot is golden, also the first of two with Loyalty Card', () => {
  const m = fight('Crossing', [['one', 'last', 'loyal']]), p = m.players[0];
  put(m, v3(0, 20), v3(20, 20, 20));
  p.ammo = 2;
  const looks: number[] = [];
  for (let i = 0; i < 30; i++) for (const e of step(m, { fire: true, aim: v3(0, 90) })) if (e.type === 'shoot' && e.id === 0) looks.push(e.look);
  assert.deepEqual(looks, [LOOK.last, LOOK.last]);
});

test('Late Bloomer with Straight Answer and Boomerang Tax: the bullet keeps what it has grown when it turns', () => {
  const m = fight('Crossing', [['bloom', 'sniper', 'back']]), s = m.players[0].stats, b = bullet(v3(1.5, 6, 7), v3(0, -s.bulletSpeed), { damage: s.damage, back: 1, life: flightOf(s.bulletSpeed) - 20 / s.bulletSpeed });
  m.bullets = [b];
  const was = ripe(m, b);
  put(m, v3(0, 25, -20), v3(0, 25, 20));
  for (let i = 0; i < 10 && b.back === 1; i++) { step(m); put(m, v3(0, 25, -20), v3(0, 25, 20)); }
  assert.equal(b.back, 2, 'it did not turn');
  assert.ok(was > 1.5 * s.damage && ripe(m, b) >= was * POWER.backDamage, `${was} ${ripe(m, b)}`);
});

test('Rush Hour does not keep an echo that waits', () => {
  const m = fight('Crossing', [['echo'], ['rush']]);
  put(m, v3(0, 25, -20), v3(0, 0, 7));
  const b = bullet(v3(3, 1, 7), v3(0, 0, 46), { mode: MODE.wait, life: flightOf(GUN.bulletSpeed) + POWER.echoAfter }), was = b.life;
  m.bullets = [b];
  for (let i = 0; i < 6; i++) step(m);
  assert.ok(b.mode === MODE.wait && Math.abs(was - b.life - 6 * DT) < 1e-9, `${was - b.life}`);
});
