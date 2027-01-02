// Bug (2027-01-02): Last Word with Loyalty Card. Whoever hit with the last bullet from very near got it back in the same step, before
// the gun began to reload, and it was the last one again: every shot was a huge one, without end. What comes back into an empty gun
// is a normal bullet now, until the gun is loaded again. With a magazine of one bullet every loaded one stays huge.
// The same with Boomerang Tax, only for guests: their shots begin with the steps of the delay, so a bullet that turns at a near wall
// was back before the reload began.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { POWER } from '../../../src/sim/config.ts';
import { LOOK } from '../../../src/sim/match/match.ts';
import type { Match } from '../../../src/sim/match/match.ts';
import { v3 } from '../../../src/sim/math.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import '../../helpers/no-intro.ts';
import { fight, hit, seen, still, wait } from '../../helpers/card-fight.ts';
import { online } from '../../helpers/online.ts';

/** The looks of the next shots at somebody this far away, who never runs out of health. */
function shots(m: Match, far: number, many: number): number[] {
  const looks: number[] = [], [p, q] = m.players;
  for (let i = 0; i < 2000 && looks.length < many; i++) {
    still(m, v3(0, 20, 0), v3(far, 20, 0));
    q.hp = 1e6; // or the first huge one ends the fight
    m.events = [];
    wait(m, 1, { fire: true, aim: v3(far, 20 + p.stats.size * 0.9, 0) });
    for (const e of m.events) if (e.type === 'shoot' && e.id === 0) looks.push(e.look);
  }
  assert.equal(looks.length, many, 'too few shots');
  return looks;
}

test('a bullet that Loyalty Card puts into an empty gun is no Last Word', () => {
  for (const [cards, far] of [[['last', 'loyal'], 1], [['last', 'loyal', 'sniper', 'sniper'], 5], [['last', 'last', 'loyal', 'loyal'], 1]] as [CardId[], number][]) {
    const m = fight([cards]), [p] = m.players;
    p.ammo = 1;
    const looks = shots(m, far, 12);
    assert.deepEqual([looks[0], looks.slice(1).includes(LOOK.last), p.fx.again], [LOOK.last, false, 1], `${cards}: ${looks}`);
    p.ammo = 0;
    still(m, v3(0, 20, 0), v3(90, 20, 0));
    for (let i = 0; i < 2000 && (p.reloadT > 0 || p.ammo <= 0); i++) wait(m);
    assert.deepEqual([p.ammo, p.fx.again], [p.stats.ammo, 0], `${cards}: after a reload the last one is huge again`);
  }
});

test('a bullet that comes back while others are in the gun changes nothing', () => {
  const m = fight([['last', 'loyal']]), [p] = m.players;
  p.ammo = 2;
  hit(m);
  wait(m, 3);
  assert.ok(seen(m, 'loyal') && p.ammo === 3, 'nothing came back');
  assert.equal(p.fx.again, 0);
});

test('a bullet of Boomerang Tax that is caught while others are in the gun changes nothing', () => {
  const m = fight([['last', 'back']]), [p] = m.players;
  p.ammo = 2;
  hit(m, 0, { pos: v3(0, 20, 1), back: 2 });
  wait(m);
  assert.deepEqual([p.ammo, p.fx.again], [3, 0]);
});

test('a knock-out with Victory Lap and the way back as a ghost load the gun anew', () => {
  for (const [cards, out] of [[['last', 'loyal', 'lap'], 1], [['last', 'loyal', 'sore'], 0]] as [CardId[], number][]) {
    const m = fight([cards, []], { teams: [0, 1, 1] }), [p] = m.players;
    Object.assign(p, { ammo: 1 });
    p.fx.again = 1;
    m.hurt(m.players[out], 999, v3(0, 1, 0), m.players[1 - out]);
    assert.ok(p.ammo === p.stats.ammo && p.stats.ammo > 1, `${cards}: the gun is not loaded`);
    assert.equal(p.fx.again, 0, cards.join());
  }
});

test('with a magazine of one bullet every loaded one stays a Last Word, both of Loyalty Card too', () => {
  for (const cards of [['one', 'last', 'loyal'], ['sniper', 'sniper', 'sniper', 'last', 'loyal']] as CardId[][]) {
    const m = fight([cards]), [p] = m.players;
    assert.equal(p.stats.ammo, 1);
    p.ammo = 1;
    assert.ok(shots(m, 1, 3).every((look) => look === LOOK.last), cards.join());
    assert.ok(m.bullets.every((b) => b.size === p.stats.bulletSize) && p.stats.bulletSize >= 0.16 * POWER.lastSize);
  }
});

test('a guest who stands right before somebody has no endless Last Word either', () => {
  for (const delay of [0, 3, 6]) {
    const o = online(delay), start = o.host.save(), looks: number[] = [];
    start.players[1].cards = ['last', 'loyal'];
    o.host.load(start);
    const near = (m: Match): void => { m.players[0].hp = 1e6; still(m, v3(1, 20, 0), v3(0, 20, 0)); };
    for (let i = 0; i < 1500 && looks.length < 30; i++) {
      near(o.host);
      near(o.guest);
      if (!looks.length && o.host.players[1].ammo > 1) o.host.players[1].ammo = 1;
      const e = o.step({ ...idleCmd(), aim: v3(1, 20.9, 0), fire: o.host.phase === 'fight' && i % 40 > 20 });
      for (const x of e.host) if (x.type === 'shoot' && x.id === 1) looks.push(x.look);
    }
    assert.deepEqual([looks.length, looks[0], looks.slice(1).includes(LOOK.last)], [30, LOOK.last, false], `delay ${delay}: ${looks}`);
    assert.equal(o.guest.players[1].fx.again, 1, `delay ${delay}: the guest still sees a golden dot`);
  }
});

test('a guest who catches the bullet of Boomerang Tax at once has no endless Last Word', () => {
  for (const [cards, normal] of [[['last', 'back'], true], [['last', 'back', 'one'], false]] as [CardId[], boolean][]) for (const delay of [3, 6]) {
    const o = online(delay), start = o.host.save(), looks: number[] = [];
    start.players[1].cards = cards;
    start.arenaIndex = 0; // with ground at both places
    o.host.load(start);
    for (let i = 0; i < 1500 && looks.length < 12; i++) {
      for (const m of [o.host, o.guest]) still(m, v3(0, 0, -7), v3(0, 0, 7));
      if (i === 300) o.host.players[1].ammo = 1;
      const e = o.step({ ...idleCmd(), aim: v3(0, -5, 7), fire: i > 300 });
      for (const x of e.host) if (x.type === 'shoot' && x.id === 1) looks.push(x.look);
    }
    assert.equal(o.host.phase, 'fight');
    assert.ok(looks.length === 12 && looks[0] === LOOK.last && o.host.players[1].reloadT <= 0, `${cards}, delay ${delay}: nothing came back`);
    assert.ok(looks.slice(1).every((look) => (look === LOOK.last) !== normal), `${cards}, delay ${delay}: ${looks}`);
  }
});
