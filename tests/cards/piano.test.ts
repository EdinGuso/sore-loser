// The card Special Delivery: when the piano comes, where it hangs and whom it hits.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { DT, GUN, MOVE, POWER } from '../../src/sim/config.ts';
import { centre, LOOK, Match, MODE } from '../../src/sim/match/match.ts';
import type { Bullet, MatchState } from '../../src/sim/match/match.ts';
import { add, dist, segBoxes, v3 } from '../../src/sim/math.ts';
import type { V3 } from '../../src/sim/math.ts';
import { teamsOf } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import '../helpers/no-intro.ts';
import { online, sent } from '../helpers/online.ts';
import { wait, fight, hit, still } from '../helpers/card-fight.ts';

/** The state of a match as it reaches a guest. */
const over = (m: Match): MatchState => sent({ t: 'st', g: 0, n: 0, ack: 0, e: [], s: m.save() }).s;
/** Player 0 has the piano, and the others stay where they are until it has landed. */
function falls(m: Match, ...at: V3[]): void {
  for (let i = 0; i < 1 / DT; i++) { still(m, ...at); wait(m); if (!m.bullets.length) return; }
  assert.fail('it never lands');
}
const pianos = (m: Match): Bullet[] => m.bullets.filter((b) => b.look === LOOK.piano);

test('Special Delivery: one piano when an enemy drops below half health, however that happens, and not again in this fight', () => {
  const m = fight([['piano']]), [, q] = m.players, at = [v3(-15, 25, 0), v3(7, 0, 0)];
  still(m, ...at);
  q.hp = 50;
  wait(m, 9);
  assert.equal(m.bullets.length, 0, 'half is not below half');

  q.stats.maxHp = 1000;
  q.hp = 499;
  still(m, ...at);
  wait(m);
  const [b] = pianos(m);
  assert.deepEqual([m.bullets.length, b.damage, b.size, b.owner], [1, GUN.damage * POWER.pianoDamage, POWER.pianoSize, 0]);
  assert.ok(b.mode === MODE.hang && b.pos.y > POWER.pianoHeight, `${b.pos.y} m high`);
  falls(m, ...at);
  assert.equal(q.hp, 444);
  q.hp = 1000;
  wait(m);
  q.hp = 100;
  for (let i = 0; i < 1 / DT; i++) { still(m, ...at); wait(m); assert.equal(m.bullets.length, 0, 'a second one'); }
});

test('Special Delivery: it hits whoever runs at a wall, and does not land on top of the wall', () => {
  const m = fight([['piano']]), [, q] = m.players;
  m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === 'Two Castles') });
  const wall = m.boxes.find((b) => b.min.x === 15.5 && b.min.z > 0)!; // its side at x = 16.9 looks to where the player comes from
  for (const away of [0.6, 1, 1.4]) {
    still(m, v3(0, 60, 0), v3(wall.max.x + away, wall.min.y, 5));
    Object.assign(q, { hp: 400, vel: v3(-MOVE.speed) });
    q.stats.maxHp = 1000;
    q.fx.piano = 0;
    const { pos } = q;
    for (let i = 0; i < 70 && q.hp === 400; i++) {
      if (m.bullets[0]?.mode !== MODE.fly) Object.assign(q, { pos: { ...pos }, vel: v3(-MOVE.speed) }); // runs on when it lets go
      m.step([idleCmd(), { ...idleCmd(), moveX: -1 }]);
    }
    assert.ok(q.pos.x < wall.max.x + 0.52, `${away}: the player is ${q.pos.x - wall.max.x} m from the wall`);
    assert.ok(q.hp < 400, `${away} m before the wall it did not hit`);
    m.bullets = [];
  }
});

/** Player 1 runs along x, far above everything, and has just dropped below half health. */
function chased(cards: CardId[][] = [['piano']], rules: Partial<Rules> = {}): { m: Match; b: Bullet; go: (steps?: number) => void } {
  const m = fight(cards, rules), q = m.players[1];
  let x = 10;
  const go = (steps = 1): void => { for (let i = 0; i < steps; i++) { still(m, v3(0, 20, 0), v3(x += 0.1, 20, 0), v3(0, 20, 9), v3(10, 20, 9)); q.vel = v3(6); wait(m); } };
  q.hp = 40;
  go();
  const [b] = pianos(m);
  assert.equal(b?.mode, MODE.hang, 'no piano');
  return { m, b, go };
}
const HANGS = Math.round(POWER.pianoHang / DT);

test('Special Delivery: it hangs above the enemy for 0.65 seconds, follows, touches nobody, and then falls ahead of them', () => {
  assert.equal(HANGS, 39);
  const { m, b, go } = chased(), q = m.players[1];
  q.blockT = 9; // a block does not reach it yet
  for (let i = 1; i < HANGS; i++) {
    assert.equal(b.mode, MODE.hang, `it falls after ${i} steps`);
    assert.ok(dist(b.pos, add(centre(q), v3(0, POWER.pianoHeight, 0))) < 1e-9, `after ${i} steps it is not above them`);
    b.pos.y = centre(q).y; // even right in front of somebody it does nothing
    go();
  }
  assert.deepEqual([q.hp, b.owner, b.mode, b.skip, b.damage, b.size], [40, 0, MODE.fly, -1, GUN.damage * POWER.pianoDamage, POWER.pianoSize]);
  const ahead = b.pos.x - q.pos.x, falls = m.events.filter((e) => e.type === 'effect' && e.card === 'piano' && e.to.y < e.pos.y);
  assert.ok(Math.abs(ahead - (q.vel.x * 0.8 * POWER.pianoHeight) / POWER.pianoSpeed + 0.4) < 1e-9 && ahead > 0, `${ahead} m ahead`);
  assert.deepEqual([falls.length, b.vel], [1, v3(0, -POWER.pianoSpeed, 0)]);
  for (let i = 0; i < 30 && b.owner === 0; i++) go();
  assert.deepEqual([q.hp, b.owner], [40, 1], 'when it falls, a block sends it back');
});

test('Special Delivery: it falls also without its sender and on whoever is healed, and not on somebody who is out or a ghost', () => {
  const later = (change: (m: Match) => void, cards: CardId[][] = [['piano']]): { m: Match; hurt: boolean } => {
    const { m, go } = chased(cards, { teams: teamsOf(2, 2) });
    go(9);
    change(m);
    m.events = [];
    go();
    const gone = !pianos(m).length;
    go(50);
    const hurt = m.events.some((e) => e.type === 'hit' && e.id === 1 && e.damage === GUN.damage * POWER.pianoDamage);
    assert.equal(gone, !hurt);
    assert.equal(m.phase, 'fight');
    return { m, hurt };
  };
  assert.ok(later((m) => m.hurt(m.players[0], 999, v3(), null)).hurt, 'the sender is out');
  assert.ok(later((m) => { m.players[1].hp = 100; }).hurt, 'healed');
  assert.ok(!later((m) => m.hurt(m.players[1], 999, v3(), null)).hurt, 'out');
  const ghost = later((m) => m.hurt(m.players[1], 999, v3(), null), [['piano'], ['sore']]);
  assert.ok(ghost.m.players[1].fx.ghosted && !ghost.hurt, 'a ghost');
  const { m, go } = chased();
  m.hurt(m.players[0], 999, v3(), null);
  go(2);
  assert.deepEqual([m.phase, m.bullets.length], ['fightOver', 0]);
});

test('Special Delivery: it hangs right below a roof, also of glass, and finds its height again when they run on', () => {
  const { m, b, go } = chased(), q = m.players[1], open = ({ x, y, z }: V3): boolean => !segBoxes(v3(x, y, z), v3(0, POWER.pianoHeight, 0), m.boxes);
  const at = (pos: V3): number => { still(m, v3(0, 60, 0), pos); wait(m); return b.pos.y - centre(q).y; };
  go();
  m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === 'Dirty Dishes') });
  [m.bullets[0]] = [b];
  const roof = m.arena.boxes.findIndex((x) => x.glass && x.max.y - x.min.y < 1 && x.min.y > 3), { min, max } = m.arena.boxes[roof], below = v3((min.x + max.x) / 2, min.y - 2.5, (min.z + max.z) / 2);
  assert.ok(open(v3(0, 60, 0)) && !open(below), 'no glass above');
  assert.ok(at(below) > 0 && b.pos.y < min.y, `${b.pos.y} is not below the glass at ${min.y}`);
  assert.equal(at(v3(0, 60, 9)), POWER.pianoHeight);
  assert.ok(at(below) < 3);
  m.panes = [[roof, 0]];
  at(below);
  assert.ok(b.pos.y > max.y, 'the glass is broken');
  assert.equal(b.mode, MODE.hang);
});

test('Special Delivery: a match that is saved and sent while it hangs goes on in the same way', () => {
  const { m, b, go } = chased(), copy = new Match(m.rules, 1);
  go(12);
  copy.load(over(m));
  assert.deepEqual([pianos(copy)[0]?.mode, pianos(copy)[0]?.skip], [MODE.hang, 1]);
  let fell = 0;
  for (let i = 0; i < 60 && m.players[1].hp === 40; i++) {
    const [c] = pianos(copy);
    assert.ok(c.mode === b.mode && dist(c.pos, b.pos) < 0.01, `after ${i} steps it is somewhere else`);
    fell += Number(b.mode === MODE.fly);
    for (const x of [m, copy]) { still(x, v3(0, 20, 0), v3(20, 20, 0)); wait(x); }
  }
  assert.ok(fell > 2);
  assert.deepEqual([m.players[1].hp, copy.players[1].hp], [0, 0]);
});

test('Special Delivery: other bullets of the sender do not push it out of the air', () => {
  const { m, b, go } = chased(), many = POWER.bulletsEach + 20;
  for (const mode of [MODE.hang, MODE.fly]) {
    while (b.mode !== mode) go();
    for (let i = 0; i < many; i++) hit(m, 0, { id: 5000 + i, pos: v3(0, 40, i), vel: v3(0, 1, 0) });
    wait(m);
    assert.ok(m.bullets.length <= POWER.bulletsEach + 1 && m.bullets.includes(b) && b.mode === mode, `${m.bullets.length} bullets`);
  }
});

test('Special Delivery: a guest sees it for half a second and more, right above whoever it is for', () => {
  for (const victim of [0, 1]) for (const delay of [0, 5]) { // steps for one way: 5 are 167 ms there and back
    const o = online(delay), { host, guest } = o, start = host.save(), at = [v3(8, 0, -0.5), v3(-2, 0, -7)], where = `${victim ? 'the guest' : 'the host'}, ${delay} steps`;
    start.arenaIndex = 0;
    start.players[1 - victim].cards = ['piano'];
    host.load(start);
    while (host.phase !== 'fight') o.step();
    host.players.forEach((p, i) => Object.assign(p, { pos: { ...at[i] }, prev: { ...at[i] }, vel: v3() }));
    for (let i = 0; i < 30; i++) o.step();
    host.players[victim].hp = 40;
    let steps = 0, high = 99;
    for (let k = 1; k < 150; k++) {
      o.step();
      const [b] = pianos(guest);
      if (!b) continue;
      steps++;
      assert.ok(b.pos.y < high + 0.3, `${where}: it goes up`);
      high = b.pos.y;
      if (b.mode === MODE.hang) assert.ok(Math.hypot(b.pos.x - guest.players[victim].pos.x, b.pos.z - guest.players[victim].pos.z) < 0.01, `${where}: not above them`);
    }
    assert.ok(host.players[victim].hp <= 0, `${where}: it did not hit`);
    assert.ok(steps * DT >= 0.5, `${where}: seen for ${(steps * DT).toFixed(2)} s`);
  }
});

test('Special Delivery: a block sends it back, and everybody gets an own one from everybody', () => {
  const m = fight([['piano']]), [, q] = m.players;
  Object.assign(q, { hp: 40, blockT: 9 });
  for (let i = 0; i < 1 / DT && m.bullets[0]?.owner !== 1; i++) { still(m, v3(-15, 25, 0), v3(7, 0, 0)); wait(m); }
  assert.deepEqual([q.hp, m.bullets[0]?.owner], [40, 1]);
  const n = fight([['piano'], ['piano'], ['piano']], { teams: teamsOf(2, 2) }), up = n.players.map((_, i) => v3(i * 9 - 14, 20, 0));
  for (const p of n.players) p.hp = 40;
  still(n, ...up);
  wait(n);
  const from = (id: number): number => pianos(n).filter((b) => b.by === id).length;
  assert.deepEqual(n.players.map((p) => from(p.id)), n.players.map((p) => (p.stats.piano ? 2 : 0)));
  assert.equal(new Set(n.bullets.map((b) => b.id)).size, 6);
  wait(n);
  assert.equal(pianos(n).length, 6);
});

test('Special Delivery: who already had one is saved, sent and forgotten in the next fight', () => {
  const m = fight([['piano']], { fights: 2 }), [p, q] = m.players;
  q.hp = 40;
  wait(m);
  assert.equal(pianos(m).length, 1);
  const copy = new Match(m.rules, 1);
  copy.load(over(m));
  assert.equal(copy.players[1].fx.piano, 1);
  copy.bullets = [];
  copy.players[1].hp = 40;
  wait(copy, 9);
  assert.equal(copy.bullets.length, 0, 'forgotten after a message');
  m.hurt(q, 99, v3(), p);
  while (m.fight === 1) wait(m);
  assert.equal(q.fx.piano, 0);
});

test('Special Delivery: below a roof, for giants and for dwarfs it starts in the open and arrives', () => {
  const m = fight([['piano']]), [p, q] = m.players, start = m.save();
  let roofs = 0;
  for (const [i, a] of ARENAS.entries()) {
    for (const size of [0.4, 1, 1.8]) for (const spot of a.spawns.flat()) {
      m.load({ ...start, arenaIndex: i, clock: 0 });
      q.stats.size = size;
      Object.assign(p, { pos: v3(0, 60, 0), prev: v3(0, 60, 0) });
      m.moveTo(q, spot);
      q.hp = 40;
      m.events = [];
      wait(m);
      const [b] = pianos(m), c = centre(q), where = `${a.name}, size ${size}`;
      assert.ok(b?.mode === MODE.hang && b.pos.y > c.y, `${where}: no piano`);
      if (b.pos.y - c.y < POWER.pianoHeight - 0.01) roofs++;
      const { pos } = q;
      for (let k = 0; k < 70 && q.hp === 40; k++) {
        assert.ok(b.mode !== MODE.hang || !m.boxes.some(({ min, max }) => b.pos.x > min.x && b.pos.x < max.x && b.pos.y > min.y && b.pos.y < max.y && b.pos.z > min.z && b.pos.z < max.z), `${where}: it hangs inside a block`);
        q.pos = { ...pos }; q.vel = v3(); wait(m);
      }
      assert.ok(q.hp < 40, `${where}: it did not arrive`);
    }
  }
  assert.ok(roofs > 20, `only ${roofs} times below a roof`);
});
