// Cards for what a bullet does in the air and when it hits: one small test for each special effect.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { DT, GUN, MOVE, POWER } from '../../src/sim/config.ts';
import { centre, LOOK, Match, MODE } from '../../src/sim/match/match.ts';
import { len, v3 } from '../../src/sim/math.ts';
import { flightOf, pace, topSpeed } from '../../src/sim/cards/powers.ts';
import { teamsOf } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import '../helpers/no-intro.ts';
import { wait, phase, place, fight, hit, lost, seen, still, modes } from '../helpers/card-fight.ts';

// ---------- Bullets ----------
test('every bullet flies as far as a normal one, but the slowest not for minutes and the fastest across every arena', () => {
  const far = (cards: CardId[], rules: Partial<Rules> = {}): [number, number] => {
    const m = fight([cards], rules);
    place(m, v3(0, 20, 0), v3(0, 20, 30));
    wait(m, 1, { fire: true, aim: v3(0, 900, 0) });
    let [b] = m.bullets, steps = 1;
    const from = 21.02; // the eyes
    for (; m.bullets.length; steps++) { [b] = m.bullets; m.players[0].pos.y = m.players[1].pos.y = 20; m.players[0].vel.y = m.players[1].vel.y = 0; m.phase = 'fight'; m.clock = 0; wait(m); }
    return [b.pos.y - from, steps * DT];
  };
  for (const [cards, rules] of [[['sniper'], {}], [['orbs'], {}], [['orbs', 'orbs'], {}], [['orbs', 'sniper'], {}], [['orbs'], { bulletSpeed: 50 }], [['sniper'], { bulletSpeed: 200 }]] as [CardId[], Partial<Rules>][]) {
    const [m] = far(cards, rules);
    assert.ok(m > 130 && m < 138.1, `${cards}: ${m} m`);
  }
  for (let n = 3; n < 9; n++) {
    assert.ok(far(Array(n).fill('orbs'))[1] <= GUN.longestLife);
    const [m] = far(Array(n).fill('sniper'));
    assert.ok(m > 80, `${n} Straight Answers: ${m} m`); // from corner to corner it is less in every arena
  }
});

test('a blocked bullet gets back to whoever fired it, however fast it was', () => {
  const m = fight([[], Array(3).fill('sniper')]);
  place(m, v3(-30, 20, 0), v3(30, 20, 0));
  hit(m, 1, { pos: v3(-26, 20.8, 0), vel: v3(-m.players[1].stats.bulletSpeed) });
  m.players[0].blockT = 0.3;
  for (let i = 0; i < 90 && !lost(m, 1); i++) { m.players[1].pos.y = 20; m.players[1].vel.y = 0; wait(m); }
  assert.ok(lost(m, 1) > 0);
});

test('Straight Answer and Slow News fly straight, everything else falls', () => {
  for (const [cards, falls] of [[[], true], [['sniper'], false], [['orbs'], false]] as [CardId[], boolean][]) {
    const m = fight([cards]);
    place(m, v3(0, 20, 0), v3(0, 20, 30));
    wait(m, 1, { fire: true, aim: v3(30, 21.02, 0) });
    const y = m.bullets[0].vel.y;
    wait(m, 10);
    assert.equal(m.bullets[0].vel.y < y - 0.1, falls, cards.join());
  }
});

test('Late Bloomer: the longer the flight, the more damage', () => {
  const done = (age: number): number => { const m = fight([['bloom']], { health: 300 }); hit(m, 0, { life: flightOf(m.players[0].stats.bulletSpeed) - age }); wait(m, 3); return lost(m, 1); };
  assert.ok(done(0) < 25 && done(0.3) > 32 && done(2) > 100);
  assert.ok(Math.abs(done(2) - done(1) - GUN.damage * 0.85 * POWER.bloomMore) < 0.2, 'every second gives the same');
});

test('Through and Through: goes through cover and players, and gets weaker', () => {
  const m = fight([['pierce'], [], [], []], { teams: teamsOf(1, 3) });
  place(m, v3(0, 20, 0), v3(10, 20, 0), v3(13, 20, 0), v3(16, 20, 0));
  const b = hit(m);
  wait(m, 20);
  const [first, second, third] = [1, 2, 3].map((id) => lost(m, id));
  assert.ok(first > second && second > third && third > 0, `${first}, ${second}, ${third}`);
  assert.equal(b.pierce, 0);
  // Through the block beside the middle of Crossing, but not through the platform below.
  for (const [cards, x, y, through] of [[['pierce'], 1, 0, true], [[], 1, 0, false], [['pierce'], 0, -1, false]] as [CardId[], number, number, boolean][]) {
    const n = fight([cards]);
    place(n, v3(-20, 20, -20), v3(-20, 20, 20));
    hit(n, 0, { pos: x ? v3(1, 1.2, 3) : v3(0, 1, 0), vel: v3(x * 40, y * 40, 0) });
    wait(n, 12);
    assert.equal(n.bullets.length > 0 && (n.bullets[0].pos.x > 6 || n.bullets[0].pos.y < -2), through, `${cards.join()} ${x} ${y}`);
  }
});

test('Boomerang Tax: a miss comes back and fills the magazine, a blocked one does not', () => {
  const m = fight([['back']]), p = m.players[0];
  p.ammo = 3;
  wait(m, 1, { fire: true, aim: v3(0, 30, -40) });
  assert.equal(p.ammo, 2);
  for (let i = 0; i < 180 && m.bullets.length; i++) { Object.assign(p, { pos: v3(0, 20, 0), vel: v3() }); wait(m); }
  assert.deepEqual([p.ammo, m.bullets.length], [3, 0]);
  assert.ok(seen(m, 'back'));
  const n = fight([['back']]);
  n.players[1].blockT = 0.3;
  hit(n);
  wait(n, 2);
  assert.deepEqual([n.bullets[0].owner, n.bullets[0].back], [1, 0]);
});

test('Boomerang Tax with One and Done: the only bullet is back, so the reload ends', () => {
  const m = fight([['one', 'back']]), p = m.players[0];
  p.ammo = 0;
  p.reloadT = 0.5;
  hit(m, 0, { back: 2, pos: v3(p.pos.x + 1.8, p.pos.y + 1, 0), vel: v3(-40, 0, 0) });
  wait(m, 2);
  assert.deepEqual([p.ammo, p.reloadT, m.bullets.length], [1, 0, 0]);
});

test('Rush Hour: only bullets of opponents near you are slower, with the same speed afterwards', () => {
  const m = fight([[], ['rush']]);
  hit(m, 0, { pos: v3(7, 24, 0), vel: v3(20, 0, 0), size: 0.1 });
  hit(m, 0, { pos: v3(-7, 24, 0), vel: v3(20, 0, 0) });
  hit(m, 0, { pos: v3(7, 24, 0), vel: v3(20, 0, 0), owner: 1, by: 1 });
  wait(m);
  const way = m.bullets.map((b) => (b.pos.x - b.prev.x) / DT / 20);
  assert.ok(Math.abs(way[0] - POWER.rushSpeed) < 0.01 && Math.abs(way[1] - 1) < 0.01 && Math.abs(way[2] - 1) < 0.01, way.join());
  assert.ok(Math.abs(m.bullets[0].vel.x - 20) < 0.01);
});

// ---------- On hit ----------
test('Cold Feet: a hit slows for a while, and whoever has the most of them counts', () => {
  const m = fight([['chill', 'chill']]), q = m.players[1];
  q.fx.slow = 1;
  q.fx.slowT = 1;
  hit(m);
  wait(m, 3);
  assert.ok(Math.abs(pace(m, q) - MOVE.speed * 0.7 * 0.7) < 1e-9);
  wait(m, Math.ceil(POWER.chillTime / DT));
  assert.equal(pace(m, q), MOVE.speed);
});

test('Highlighter: more damage for you, a little more for your team', () => {
  const m = fight([['mark'], [], [], []], { teams: teamsOf(2, 2) });
  hit(m);
  wait(m, 5);
  assert.equal(lost(m, 1), 25);
  hit(m, 0, { owner: 2, by: 2 });
  wait(m, 5);
  assert.equal(lost(m, 1), 25 + 30);
  hit(m);
  wait(m, 5);
  assert.equal(lost(m, 1), 25 + 30 + 37.5);
});

test('Vampire heals from shots, but not from the moon', () => {
  for (const child of [false, true]) {
    const m = fight([['vampire']]);
    m.players[0].hp = 50;
    hit(m, 0, { child });
    wait(m, 3);
    assert.equal(m.players[0].hp, child ? 50 : 54.5);
  }
});

test('Vampire does not heal from teammates, whom only friendly fire can hit', () => {
  const m = fight([['vampire']], { teams: teamsOf(2, 2), friendlyFire: true }), [me, , mate] = m.players, { x, y, z } = centre(mate);
  assert.equal(mate.team, me.team);
  me.hp = 50;
  hit(m, 0, { pos: v3(x, y, z - 2.6), vel: v3(0, 0, 40) });
  wait(m, 3);
  assert.ok(lost(m, 2) > 0, 'the test did not hit');
  assert.equal(me.hp, 50);
});

test('Personal Space pushes further, but nobody gets so fast that a wall does not stop them', () => {
  const push = (cards: CardId[]): number => { const m = fight([cards]); hit(m); wait(m, 4); return m.players[1].vel.x; };
  assert.ok(push(['knock']) > 1.8 * push([]));
  const most = push(Array(9).fill('knock') as CardId[]);
  assert.ok(most > 26 && most <= topSpeed(1), `${most} m/s`);
});

test('a blocked bullet does not slow or mark its own maker', () => {
  const m = fight([['chill', 'mark']]);
  m.players[1].blockT = 0.3;
  hit(m);
  wait(m, 40);
  assert.ok(lost(m, 0) > 0, 'the test did not hit');
  assert.deepEqual([m.players[0].fx.slowT, m.players[0].fx.mark], [0, 0]);
});

test('only so many bullets of one player are in the air, the oldest make room', () => {
  const m = fight([['buck.e', 'buck.e', 'rapid.e', 'rapid.e', 'rapid.e', 'orbs']]), p = m.players[0];
  let last = 0;
  for (let i = 0; i < 300; i++) { p.ammo = 20; wait(m, 1, { fire: true, aim: v3(0, 90, 0) }); last = Math.max(last, m.bullets.length); }
  assert.equal(last, POWER.bulletsEach);
  assert.ok(len(m.bullets.at(-1)!.vel) > 0);
});

test('Spicy Rounds: the rest of the damage comes in three parts, and a block puts it out', () => {
  for (const block of [false, true]) {
    const m = fight([['spicy'], []]);
    hit(m);
    wait(m, 3);
    assert.equal(lost(m, 1), 25);
    if (block) m.step(m.players.map((_, id) => ({ ...idleCmd(), block: id === 1 })));
    let parts = 0;
    for (let i = 0; i < 4 / DT; i++) { still(m, v3(0, 20, 0), v3(10, 20, 0)); m.events = []; wait(m); parts += m.events.filter((e) => e.type === 'hit').length; }
    assert.deepEqual([lost(m, 1), parts], block ? [25, 0] : [37.5, 3]);
  }
});

test('Spicy Rounds can knock out, and the one who lit the fire gets the point', () => {
  const m = fight([['spicy'], []]);
  m.players[1].hp = 27;
  hit(m);
  for (let i = 0; i < 4 / DT && phase(m) === 'fight'; i++) { still(m, v3(0, 20, 0), v3(10, 20, 0)); wait(m); }
  assert.equal(m.winner, 0);
  assert.ok(m.events.some((e) => e.type === 'death' && e.by === 0));
});

/** Player 0 shoots at the floor of Crossing from high above, player 1 is far away. */
function atFloor(cards: CardId[], steps = 6): Match {
  const m = fight([cards]);
  hit(m, 0, { pos: v3(0, 3, 0), vel: v3(0, -40, 0) });
  for (let i = 0; i < steps; i++) { still(m, v3(0, 25, 0), v3(20, 25, 0)); wait(m); }
  return m;
}

test('Family Pack: five small ones at a wall, half as strong, which bounce and explode like the large one but pierce nothing and do not come back', () => {
  const m = atFloor(['pack', 'bounce', 'boom', 'pierce', 'back']), small = m.bullets.filter((b) => b.child);
  assert.deepEqual([small.length, m.bullets.length], [5, 6]);
  const s = m.players[0].stats;
  assert.ok(small.every((b) => b.look === LOOK.kid && b.blast === s.blast && b.bounces === 1 && !b.pierce && !b.back && b.vel.y > 0 && Math.abs(b.damage - s.damage / 2) < 1e-9));
  assert.ok(m.events.some((e) => e.type === 'explode'));
  assert.equal(new Set(m.bullets.map((b) => b.id)).size, 6);
  assert.equal(atFloor(['pack', 'pack']).bullets.length, 10);
});

test('Clingy: sticks, waits for an opponent, and goes off at the end, however many there are', () => {
  const m = atFloor(['cling']), [, q] = m.players;
  assert.deepEqual(modes(m), [MODE.stuck]);
  q.pos = v3(1.5, 0, 0);
  wait(m);
  assert.equal(m.bullets.length, 0);
  assert.ok(lost(m, 1) > 5 && m.events.some((e) => e.type === 'explode' && e.direct));
  const late = atFloor(['cling'], POWER.clingTime / DT + 10);
  assert.ok(!late.bullets.length && late.events.some((e) => e.type === 'explode' && !e.direct));
  const many = atFloor(['cling']);
  for (let i = 0; i < 20; i++) { hit(many, 0, { id: 2000 + i, pos: v3(i % 3, 3, 0), vel: v3(0, -40, 0) }); still(many, v3(0, 25, 0), v3(20, 25, 0)); wait(many); }
  for (let i = 0; i < 8; i++) { still(many, v3(0, 25, 0), v3(20, 25, 0)); wait(many); }
  assert.equal(many.bullets.length, 21);
});
