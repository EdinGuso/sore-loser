// Cards for moving, for the body and with a risk: one small test for each special effect.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS } from '../../src/sim/cards/cards.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { DT, MOVE, POWER } from '../../src/sim/config.ts';
import { v3 } from '../../src/sim/math.ts';
import { bonus, pace } from '../../src/sim/cards/powers.ts';
import { chipsOf } from '../../src/view/cards/chips.ts';
import '../helpers/no-intro.ts';
import { wait, phase, place, fight, hit, lost } from '../helpers/card-fight.ts';

// ---------- Movement ----------
test('New Shoes and Bad Mood make faster, Fun Size too', () => {
  const m = fight([['shoes.r']]);
  assert.ok(Math.abs(pace(m, m.players[0]) - MOVE.speed * 1.24) < 1e-9);
  const n = fight([['mood']]);
  n.players[0].hp = 49;
  assert.ok(Math.abs(pace(n, n.players[0]) - MOVE.speed * 1.2) < 1e-9);
  assert.equal(bonus(n.players[0]), 1.4);
});

test('Spring Chicken gives one more jump in the air', () => {
  for (const [cards, jumps] of [[[], 1], [['jump'], 2], [Array(7).fill('jump'), 8]] as [CardId[], number][]) {
    const m = fight([cards]);
    place(m, v3(0, 0, 0));
    wait(m, 5);
    for (let i = 0; i < 200; i++) wait(m, 1, { jump: i % 8 === 0 });
    m.events.length = 0;
    place(m, v3(0, 0, 0));
    wait(m, 3);
    for (let i = 0; i < 6; i++) wait(m, 6, { jump: true });
    assert.equal(m.events.filter((e) => e.type === 'doubleJump' && e.id === 0).length, jumps, cards.join());
  }
});

test('Heavy Landing hurts opponents nearby, more from higher up, but not through a block', () => {
  const land = (y: number, block = 0): number => {
    const m = fight([['stomp']]);
    place(m, v3(3.2, y, -2), v3(5.2, 0, -2)); // beside the roof in the middle, not inside it
    m.players[1].blockT = block;
    wait(m, 60);
    return lost(m, 1);
  };
  assert.equal(land(0.5), 0);
  const low = land(2), high = land(5);
  assert.ok(low >= 8 && high > low && high <= 35, `${low}, ${high}`);
  assert.equal(land(5, 5), 0);
});

test('Frequent Flyer: a fall costs little and makes the next shots stronger', () => {
  const m = fight([['flyer']]), p = m.players[0];
  place(m, v3(24, -8, 24));
  wait(m, 40);
  assert.equal(lost(m, 0), 9);
  assert.equal(bonus(p), 1.3);
});

test('Tactical Retreat: clearly faster while reloading, with each copy again, and a reload gives no jump', () => {
  for (const cards of [['retreat'], ['retreat', 'retreat']] as CardId[][]) for (const left of [0, 1]) {
    const m = fight([cards]), p = m.players[0], walks = pace(m, p);
    Object.assign(p, { jumpsLeft: left, ammo: 2 });
    wait(m, 1, { reload: true });
    assert.ok(p.reloadT > 0, 'no reload');
    assert.ok(Math.abs(pace(m, p) / walks - (1 + POWER.retreatMore) ** cards.length) < 1e-9);
    assert.equal(p.jumpsLeft, left);
  }
  assert.ok(POWER.retreatMore >= 0.5, 'nobody notices that it runs faster');
});

// ---------- Body, risk ----------
test('Bubble Wrap softens the first two real hits', () => {
  const m = fight([[], ['wrap']]), after: number[] = [];
  for (const damage of [5, 20, 20, 20]) { hit(m, 0, { damage }); wait(m, 5); after.push(lost(m, 1)); }
  assert.deepEqual(after, [5, 17, 29, 49]);
});

test('Victory Lap: a knock-out heals and reloads, and a won fight helps in the next one', () => {
  const m = fight([['lap']], { rounds: 9, fights: 2 }), p = m.players[0];
  p.hp = 20;
  p.ammo = 1;
  m.players[1].hp = 1;
  hit(m);
  wait(m, 3);
  assert.deepEqual([p.hp, p.ammo], [50, 6]);
  while (phase(m) !== 'countdown') wait(m);
  assert.equal(bonus(p), 1.3);
  const n = fight([['lap', 'one', 'loyal']]), q = n.players[0];
  q.ammo = 2;
  n.hurt(n.players[1], 999, v3(0, 1, 0), q);
  assert.equal(q.ammo, 2, 'it takes away the bullet of Loyalty Card');
});

test('Power Nap: heals who stands still, only so much per fight', () => {
  const m = fight([['nap']]), p = m.players[0];
  place(m, v3(), v3(7, 0, 0));
  p.hp = 10;
  wait(m, Math.floor(POWER.napAfter / DT) - 10);
  assert.equal(p.hp, 10);
  wait(m, 60, { moveX: 1 });
  assert.equal(p.hp, 10);
  place(m, v3(), v3(7, 0, 0));
  wait(m, 10 / DT);
  assert.ok(Math.abs(p.hp - 60) < 1e-6, `${p.hp}`);
});

test('a second Power Nap heals twice as fast, and twice as much', () => {
  const healed = (n: number, seconds: number): number => {
    const m = fight([Array<CardId>(n).fill('nap')], { health: 300 }), p = m.players[0];
    place(m, v3(), v3(7, 0, 0));
    p.hp = 1;
    wait(m, seconds / DT);
    return p.hp - 1;
  };
  assert.ok(Math.abs(healed(1, 3) - 24) < 1, `${healed(1, 3)}`);
  for (const [seconds, what] of [[3, 'as fast'], [9, 'as much']] as [number, string][]) assert.ok(Math.abs(healed(2, seconds) / healed(1, seconds) - 2) < 1e-6, what);
});

test('Excuse Me: running into somebody hurts and throws them, a block stops it', () => {
  for (const block of [0, 9]) {
    const m = fight([['ram'], []]), [p, q] = m.players;
    place(m, v3(), v3(1.6, 0, 0));
    p.vel = v3(9);
    q.blockT = block;
    let back = 0;
    for (let i = 0; i < 12; i++) { wait(m, 1, { moveX: 1 }); back = Math.min(back, p.vel.x); }
    assert.equal(lost(m, 1), block ? 0 : 35);
    assert.ok(block ? back < -3 : q.pos.x > 2.5, `${back} ${q.pos.x}`);
  }
  assert.match(chipsOf(CARDS.ram).map((c) => c.words).join(), /block/, 'the ticket does not say it');
});
