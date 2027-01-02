// Cards for blocking: one small test for each special effect.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { DT, GUN, MOVE, POWER } from '../../src/sim/config.ts';
import { centre, LOOK } from '../../src/sim/match/match.ts';
import type { Bullet } from '../../src/sim/match/match.ts';
import { dist, v3 } from '../../src/sim/math.ts';
import { bonus, pace } from '../../src/sim/cards/powers.ts';
import { teamsOf } from '../../src/sim/rules.ts';
import '../helpers/no-intro.ts';
import { wait, place, fight, hit, lost, caught, seen } from '../helpers/card-fight.ts';

// ---------- Block ----------
test('Free Lunch heals once per block', () => {
  const m = fight([['snack']]);
  m.players[0].hp = 50;
  wait(m, 1, { block: true });
  hit(m, 1);
  hit(m, 1);
  wait(m, 2);
  assert.equal(m.players[0].hp, 60);
});

test('Perfect Timing: early blocks double the damage and halve the wait, late ones do not', () => {
  const early = caught(['parry']), late = caught(['parry'], true);
  assert.equal(early.bullets[0].damage, 2 * GUN.damage);
  assert.ok(early.players[0].blockCd < 1.8);
  assert.equal(late.bullets[0].damage, GUN.damage);
});

test('Umbrella Policy blocks longer and further', () => {
  const m = fight([['brolly']]);
  wait(m, 1, { block: true });
  assert.equal(m.players[0].blockT, 0.5);
  assert.equal(m.players[0].stats.reach, 1.2);
});

test('Switcheroo: both change places, and the bullet flies at the one who fired it', () => {
  const m = caught(['swap']), [a, b] = m.players;
  assert.ok(Math.abs(a.pos.x - 10) < 0.5 && Math.abs(b.pos.x) < 0.5, `${a.pos.x}, ${b.pos.x}`);
  assert.ok(m.bullets[0].vel.x < 0 && dist(m.bullets[0].pos, centre(a)) < 4);
  wait(m, 40);
  assert.ok(lost(m, 1) > 0);
});

test('Switcheroo sends all bullets of a shot back from the new place, side by side', () => {
  for (const n of [3, 20]) {
    const m = fight([['swap']], { health: 300 }), [a, b] = m.players;
    wait(m, 1, { block: true });
    for (let i = 0; i < n; i++) hit(m, 1, { damage: 2 });
    for (let i = 0; i < 5 && !seen(m, 'swap'); i++) wait(m);
    assert.ok(a.pos.x > 9 && b.pos.x < 1, 'the test did not swap');
    assert.ok(m.bullets.length === n && m.bullets.every((x) => x.owner === 0 && x.vel.x < 0 && dist(x.pos, centre(a)) < 1.3));
    assert.equal(new Set(m.bullets.map((x) => x.pos.z)).size, n, 'they look like one');
    wait(m, 40);
    assert.equal(lost(m, 1), 2 * n);
  }
});

test('Switcheroo with two enemies: changes places with the first one, and the other one gets the bullet back', () => {
  const m = fight([['swap']], { teams: [0, 1, 1], help: false }), [a, b, c] = m.players;
  place(m, v3(0, 20, 0), v3(10, 20, 0), v3(0, 20, 10));
  wait(m, 1, { block: true });
  hit(m, 1);
  hit(m, 1, { owner: 2, by: 2, pos: v3(0, 20.75, 2.6), vel: v3(0, 0, -40) });
  wait(m, 2);
  assert.ok(a.pos.x > 9 && b.pos.x < 1 && c.pos.z > 9, 'changed places with the wrong one');
  assert.equal(m.events.filter((e) => e.type === 'effect' && e.card === 'swap').length, 1);
  wait(m, 40);
  assert.deepEqual([lost(m, 0), lost(m, 1), lost(m, 2)], [0, GUN.damage, GUN.damage]);
});

test('Switcheroo: nobody ends up inside a wall, however large they are', () => {
  const m = fight([['swap', 'tank.e', 'tank.e', 'tank.e']]), { boxes } = m.arena, wall = boxes[1];
  place(m, v3(10, 20, 0), v3(wall.min.x - 0.51, 0, wall.min.z + 1));
  m.swaps.push([m.players[0], m.players[1], [hit(m)]]);
  wait(m);
  const p = m.players[0], h = 0.5 * p.stats.size;
  assert.ok(!boxes.some((b) => p.pos.x + h > b.min.x && p.pos.x - h < b.max.x && p.pos.z + h > b.min.z && p.pos.z - h < b.max.z && p.pos.y + 1.5 * p.stats.size > b.min.y && p.pos.y < b.max.y - 0.01));
});

test('Pep Talk helps the whole team nearby, and all bonuses multiply', () => {
  const m = fight([['pep', 'mood', 'mood', 'lap', 'lap', 'flyer'], [], [], []], { teams: teamsOf(2, 2) }), [a, b, c] = m.players;
  a.blockT = 0.3;
  hit(m, 1);
  wait(m, 2);
  assert.deepEqual([bonus(a), bonus(b), bonus(c)], [1.35, 1, 1.35]);
  Object.assign(a, { hp: 20 });
  a.fx.lap = 1;
  a.fx.fly = 1;
  const near = (x: number, y: number): void => assert.ok(Math.abs(x - y) < 1e-9, `${x} instead of ${y}`);
  near(bonus(a), 1.4 * 1.4 * 1.3 * 1.3 * 1.3 * 1.35);
  near(pace(m, a), MOVE.speed * 1.2 * 1.2 * 1.15 * 1.15);
});

test('Guardian Angle blocks one bullet by itself, without the other cards for blocking', () => {
  const m = fight([['angle', 'snack', 'parry']]), p = m.players[0];
  place(m, v3(0, 0, 0), v3(7, 0, 0));
  p.hp = 50;
  hit(m, 1);
  wait(m, 3);
  assert.deepEqual([p.hp, m.bullets[0].owner, m.bullets[0].damage], [50, 0, GUN.damage]);
  m.bullets = [];
  hit(m, 1);
  wait(m, 3);
  assert.equal(p.hp, 25, 'a second bullet right after');
  wait(m, POWER.angleEvery / DT);
  assert.equal(p.fx.angle, 0);
});

test('Do Not Disturb: a block throws opponents nearby away, others not', () => {
  const m = fight([['shove'], []]), [p, q] = m.players;
  place(m, v3(0, 20, 0), v3(3, 20, 0));
  wait(m, 1, { block: true });
  assert.ok(q.vel.x > 10 && q.vel.y > 3 && p.vel.x === 0, `${q.vel.x}`);
  assert.equal(lost(m, 1), 0.5 * GUN.damage);
  const n = fight([['shove'], []]);
  wait(n, 1, { block: true });
  assert.equal(n.players[1].vel.x, 0);
  const b = fight([['shove'], []]);
  place(b, v3(0, 20, 0), v3(3, 20, 0));
  b.players[1].blockT = 0.3;
  wait(b, 1, { block: true });
  assert.deepEqual([b.players[1].vel.x, lost(b, 1)], [0, 0], 'a block helps, as against blasts');
});

test('Do Not Disturb with Switcheroo: whoever has changed places flies on, away from the new place', () => {
  const gap = (cards: CardId[], at = 3, run = 0): { speed: number; up: number; away: number } => {
    const m = fight([cards]), [p, q] = m.players;
    place(m, v3(0, 20, 0), v3(at, 20, 0));
    wait(m, 1, { block: true });
    if (run) q.vel = v3(run);
    hit(m, 1);
    for (let i = 0; i < 5 && !seen(m, 'swap'); i++) wait(m);
    assert.ok(q.pos.x < p.pos.x && !p.vel.x, 'the test did not swap');
    const speed = q.vel.x, up = q.vel.y;
    wait(m, 60);
    return { speed, up, away: p.pos.x - q.pos.x };
  };
  const both = gap(['shove', 'swap']), one = gap(['swap']), far = gap(['shove', 'swap'], 8, MOVE.speed);
  assert.ok(both.speed < -10 && both.up > 3 && both.away > 8, `${both.speed} ${both.up} ${both.away}`);
  assert.ok(!one.speed && !far.speed, 'whoever only runs has not been thrown, and stops');
});

test('Keep the Change: blocked bullets fly out with the next shot, with their damage and without other cards', () => {
  const m = fight([['change', 'boom', 'parry']]), p = m.players[0];
  wait(m, 1, { block: true });
  hit(m, 1);
  hit(m, 1);
  wait(m, 2);
  assert.deepEqual([p.fx.kept, p.fx.keep, m.bullets.map((b) => b.owner)], [2, 2 * GUN.damage, [0, 0]]);
  m.bullets = [];
  wait(m, 1, { fire: true, aim: v3(0, 90, 0) });
  const kept = m.bullets.filter((b) => b.look === LOOK.kept);
  assert.deepEqual([kept.length, kept[0].damage, kept[0].blast, kept[0].child, p.fx.kept], [2, 2 * GUN.damage, 0, true, 0]);
  assert.equal(new Set(m.bullets.map((b) => b.id)).size, 3);
});

test('Keep the Change holds 140 bullets and throws all of them. The next one flies back, but is not kept', () => {
  const m = fight([['change']]), p = m.players[0];
  Object.assign(p.fx, { kept: 139, keep: GUN.damage });
  for (const kept of [140, 140]) {
    m.bullets = [];
    p.blockT = 0.3;
    hit(m, 1);
    wait(m, 2);
    assert.ok(m.bullets.some((b) => b.by === 1 && b.owner === 0), 'nothing was blocked');
    assert.equal(p.fx.kept, kept);
  }
  m.bullets = [];
  wait(m, 1, { fire: true, aim: v3(0, 90, 0) });
  assert.equal(m.bullets.filter((b) => b.look === LOOK.kept).length, 140);
});

test('Keep the Change: what was kept flies like the own shot, with Slow News, Seeker and Pep Talk', () => {
  const thrown = (cards: CardId[], fx = {}): { m: ReturnType<typeof fight>; kept: Bullet } => {
    const m = fight([['change', ...cards]]);
    Object.assign(m.players[0].fx, { kept: 1, keep: 20, ...fx });
    wait(m, 1, { fire: true, aim: v3(0, 90, 0) });
    return { m, kept: m.bullets.find((b) => b.look === LOOK.kept)! };
  };
  const fall = (...cards: CardId[]): number[] => { const { m } = thrown(cards), was = m.bullets.map((b) => b.vel.y); wait(m); return m.bullets.map((b, i) => was[i] - b.vel.y); };
  assert.deepEqual(fall('orbs'), [0, 0]);
  assert.ok(fall()[0] > 0.1, 'without cards it falls');
  assert.equal(thrown(['pep'], { pep: 1, pepT: 1 }).kept.damage, 20 * (1 + POWER.pepMore));
  const { kept } = thrown(['homing', 'boom', 'bounce', 'pierce', 'back', 'cling']);
  assert.deepEqual([kept.homing, kept.blast, kept.bounces, kept.pierce, kept.back, kept.child], [1, 0, 0, 0, 0, true]);
});
