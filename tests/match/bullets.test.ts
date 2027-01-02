// How bullets fall, and that everything which aims by itself reckons with it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import '../helpers/no-intro.ts';
import { ARENAS, layouts } from '../../src/sim/arenas/arenas.ts';
import { Bot } from '../../src/sim/bots/bot.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { DT, GUN, ROUND } from '../../src/sim/config.ts';
import { add, around, copy, dist, len, lob, makeRng, norm, scale, segBoxes, sub, v3 } from '../../src/sim/math.ts';
import type { V3 } from '../../src/sim/math.ts';
import { ballsOf, glide, stepBullet } from '../../src/sim/match/bullets.ts';
import { centre, eye, Match } from '../../src/sim/match/match.ts';
import type { Cmd } from '../../src/sim/match/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { cover, glass } from '../../src/sim/arenas/kit.ts';
import * as place from '../helpers/fight.ts';

/** Two players high above everything, who hang still. Player 0 is at x = 0. */
function fight(x: number, y = 0, cards: CardId[] = [], rules: Partial<Rules> = {}): { m: Match; step: (...cmds: Partial<Cmd>[]) => void } {
  const m = new Match(cleanRules({ fights: 1, ...rules }), 1), s = m.save(), at = [v3(0, 20, 0), v3(x, 20 + y, 0)];
  s.arenaIndex = 0;
  s.players[0].cards = cards;
  m.load(s);
  const step = (...cmds: Partial<Cmd>[]): void => {
    m.players.forEach((p, i) => Object.assign(p, { pos: { ...at[i] }, prev: { ...at[i] }, vel: v3() }));
    m.step(m.players.map((_, i) => ({ ...idleCmd(), ...cmds[i] })));
  };
  for (let i = 0; i <= Math.ceil(ROUND.countdown / DT); i++) step();
  m.players[0].ammo = m.players[0].stats.ammo;
  return { m, step };
}
/** Fires once at a point far away and returns how far the bullet has fallen after this many metres. */
function drop(metres: number, cards: CardId[] = [], rules: Partial<Rules> = {}): number {
  const { m, step } = fight(0, 30, cards, rules), from = eye(m.players[0]);
  m.players[0].stats.spread = 0;
  step({ fire: true, aim: add(from, v3(100)) });
  assert.equal(m.bullets.length, 1);
  while (m.bullets[0].pos.x < metres) step();
  return from.y - m.bullets[0].pos.y;
}

test('a shot has full speed wherever somebody aims, also at the own eye', () => {
  for (const way of [v3(), v3(0, 1e-5), v3(0, 0, -5)]) {
    const { m, step } = fight(0, 30), [p] = m.players;
    Object.assign(p.stats, { spread: 0 });
    Object.assign(p, { yaw: 0, pitch: 0, pos: v3(0, 20) }); // where `step` puts them
    step({ fire: true, aim: add(eye(p), way) });
    assert.equal(m.bullets.length, 1);
    assert.ok(Math.abs(-m.bullets[0].vel.z / p.stats.bulletSpeed - 1) < 0.01, JSON.stringify([way, m.bullets[0].vel]));
  }
});

test('a bullet falls about 1.1 m on 20 m and hardly at all on 5 m, whatever the gravity for players is', () => {
  for (const rules of [{ fun: ['moon'] }, { gravity: 60 }, {}, { gravity: 120 }] as Partial<Rules>[]) {
    const far = drop(20, [], rules), near = drop(5, [], rules);
    assert.ok(far > 1 && far < 1.35 && near < 0.12, `${JSON.stringify(rules)}: ${far} m, ${near} m`);
  }
  for (const card of ['sniper', 'orbs', 'homing'] as const) assert.ok(Math.abs(drop(20, [card])) < 0.01, `${card}: ${drop(20, [card])} m`);
});

test('lob: what falls arrives, up and down, slow and fast', () => {
  for (const way of [v3(20), v3(12, 8, 9), v3(25, -10, 3), v3(0, 6, 0)]) for (const speed of [23, 46, 120]) {
    const vel = scale(norm(lob(way, speed, GUN.bulletGravity)), speed);
    let nearest = Infinity;
    for (let t = 0; t < 3; t += 0.001) nearest = Math.min(nearest, dist(way, add(scale(vel, t), v3(0, -GUN.bulletGravity / 2, 0), t * t)));
    assert.ok(nearest < 0.07, `${JSON.stringify(way)} at ${speed} m/s: ${nearest} m beside it`);
  }
  assert.deepEqual(lob(v3(3, 4, 5), 46, 0), v3(3, 4, 5));
  assert.ok(Number.isFinite(len(lob(v3(0, 500, 0), 10, GUN.bulletGravity))));
});

test('a blocked bullet still flies back to whoever fired it from far away', () => {
  const { m, step } = fight(28), [a, b] = m.players;
  a.stats.spread = 0;
  step({ fire: true, aim: add(eye(a), lob(sub(centre(b), eye(a)), a.stats.bulletSpeed, GUN.bulletGravity)) });
  while (m.bullets[0]?.owner === 0) { b.blockT = 0.2; step(); }
  assert.equal(m.bullets[0]?.owner, 1, 'the test did not block');
  for (let i = 0; i < 90 && m.bullets.length; i++) step();
  assert.ok(a.hp < a.stats.maxHp);
});

test('bots aim higher the farther away and the slower the bullet, but not with a gun that shoots straight', () => {
  const aim = (x: number, cards: CardId[] = [], bulletSpeed = 100): V3 => {
    const { m, step } = fight(x, 0, cards, { bulletSpeed }), bot = new Bot(3), all = v3();
    for (let i = 0; i < 1800; i++) { step(); all.y += bot.think(m, 0).aim.y / 1800; }
    return sub(all, centre(m.players[1]));
  };
  const near = aim(10).y, far = aim(30).y, slow = aim(20, [], 50).y, straight = aim(30, ['sniper']).y;
  assert.ok(near < 0.4 && far > 1 && slow > 1.5 && Math.abs(straight) < 0.4, `${near}, ${far}, ${slow}, ${straight}`);
});

test('a bullet that looks only at the boxes near it hits the same one as with all of them', () => {
  const r = makeRng(1), any = (n: number): number => (r() - 0.5) * n;
  let hits = 0, less = 0;
  for (const { boxes } of ARENAS.flatMap(layouts)) for (let i = 0; i < 1500; i++) {
    const from = v3(any(60), any(20), any(60)), way = v3(any(5.4), any(5.4), any(5.4)), near = around(from, way, boxes), hit = segBoxes(from, way, boxes, 0.35);
    assert.deepEqual(segBoxes(from, way, near, 0.35), hit);
    hits += Number(!!hit); less += Number(near.length < boxes.length / 2);
  }
  assert.ok(hits > 5000 && less > 50000, `${hits} hits, ${less} times less than half of the boxes`);
});

test('fired bullets and those from a message have their fields in the same order', () => {
  const { m, step } = fight(3, 0, ['echo']), fields = new Set<string>(), note = (): void => { for (const b of m.bullets) fields.add(Object.keys(b).join()); };
  step({ fire: true });
  note();
  assert.ok(m.bullets.length > 1, 'no echo');
  m.load(m.save());
  note();
  assert.equal(fields.size, 1, [...fields].join('\n'));
});

test('the quick step of a bullet gives exactly what the full one gives, or leaves it to that one', () => {
  const r = makeRng(2), any = (n: number): number => (r() - 0.5) * n;
  let quick = 0, left = 0;
  for (const cards of [[], ['rush'], ['buck', 'moon'], ['cling', 'boom', 'pierce', 'bounce']] as CardId[][]) {
    const { m, step } = fight(3, 0, cards), [me, foe] = m.players, s = m.save();
    step({ fire: true, aim: v3(0, 99, 0) });
    const [shot] = m.bullets;
    ARENAS.forEach((_, arenaIndex) => {
      m.load({ ...s, arenaIndex, clock: Math.floor(r() * 2000) });
      for (let i = 0; i < 400; i++) {
        foe.pos = v3(any(20), any(20), any(20));
        me.pos = add(foe.pos, v3(any(20), any(20), any(20)));
        foe.blockT = r() < 0.3 ? 0.2 : 0;
        const pos = add(foe.pos, v3(any(14), any(14), any(14))), owner = r() < 0.5 ? me.id : foe.id;
        const given = { ...shot, owner, pos, prev: v3(any(9)), vel: v3(any(150), any(150), any(150)), life: r() < 0.1 ? DT : 2, homing: r() < 0.2 ? 1 : 0, size: r() < 0.5 ? 0.16 : 1 };
        const one = structuredClone(given), two = structuredClone(given), push = copy(foe.vel), where = `${ARENAS[arenaIndex].name}: ${JSON.stringify(given)}`;
        m.events = [];
        if (!glide(m, one, m.boxes, ballsOf(m, owner))) { assert.deepEqual(one, given, where); left++; continue; }
        assert.ok(stepBullet(m, two), where);
        assert.deepEqual(one, two, where);
        assert.ok(!m.events.length && !m.born.length, where);
        assert.deepEqual(foe.vel, push, where);
        quick++;
      }
    });
  }
  assert.ok(quick > 20000 && left > 20000, `${quick} quick, ${left} left to the full one`);
});

/** A pane that the first bullet breaks. The second one comes through the hole in the same step. */
test('right behind the bullet that breaks a glass, the next one flies on through the hole', () => {
  const m = place.fight({ ...ARENAS[0], boxes: [glass(cover(0, 20, 0, 6, 6, 0.4))], large: undefined, pads: undefined });
  place.put(m, v3(20, 0, 20), v3(-20, 0, 20));
  m.bullets = [1, 2].map((id) => place.bullet(v3(0, 23, 0.5), v3(0, 0, -60), { id, damage: 1000 }));
  const events = place.step(m);
  assert.ok(events.some((e) => e.type === 'glass' && e.broken), 'the glass did not break');
  assert.deepEqual(m.bullets.map((b) => b.id), [2]);
  assert.ok(m.bullets[0].pos.z < -0.2, `it is still at ${m.bullets[0].pos.z}`);
});
