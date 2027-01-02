// The rules of team matches and of rounds that take several fights.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../src/sim/arenas/arenas.ts';
import { BODY, DT, FALL, ROUND } from '../../src/sim/config.ts';
import { Match } from '../../src/sim/match/match.ts';
import type { Bullet } from '../../src/sim/match/match.ts';
import { segBoxes, v3 } from '../../src/sim/math.ts';
import { Boxes } from '../../src/sim/mechanics.ts';
import type { V3 } from '../../src/sim/math.ts';
import { cleanRules, teamsOf } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { decode } from '../../src/sim/online/wire.ts';
import '../helpers/no-intro.ts';

const wait = (m: Match, steps = 1): void => { for (let i = 0; i < steps; i++) m.step(m.players.map(idleCmd)); };
/** The phase now. Reading it through a function keeps the type-check from assuming that it cannot have changed. */
const phase = (m: Match): string => m.phase;
/** A match in the first fight, in the arena Crossing, with the players 0, 2, .. against 1, 3, .. */
function fighting(rules: Partial<Rules> = {}, a = 2, b = 2): Match {
  const m = new Match(cleanRules({ teams: teamsOf(a, b), ...rules }), 1);
  wait(m, Math.ceil(ROUND.countdown / DT) + 1);
  assert.equal(m.phase, 'fight');
  m.arenaIndex = 0;
  place(m, m.players.map((p, i) => ({ ...m.arena.spawns[p.team][i >> 1] })));
  return m;
}
const place = (m: Match, at: V3[]): void => at.forEach((pos, i) => Object.assign(m.players[i], { pos, prev: pos, vel: v3(), grounded: false }));
const bullet = (from: V3, vel: V3, more: Partial<Bullet> = {}): Bullet =>
  ({ id: 999, owner: 0, pos: from, prev: from, vel, damage: 10, size: 0.16, bounces: 0, homing: 0, blast: 0, life: 3, by: 0, child: false, look: 0, pierce: 0, skip: -1, back: 0, mode: 0, thrown: 0, turn: null, ...more });
const lost = (m: Match): number[] => m.players.map((p) => Math.round(p.stats.maxHp - p.hp));
const down = (m: Match, ...ids: number[]): void => { for (const id of ids) Object.assign(m.players[id], { alive: false, hp: 0 }); };
/** Lets a team win the current fight and goes on until something else than the end of a fight is on. */
function win(m: Match, team: number): void {
  while (phase(m) !== 'fight') wait(m);
  down(m, ...m.players.filter((p) => p.team !== team).map((p) => p.id));
  do wait(m); while (phase(m) === 'fightOver');
}

test('shots and blasts reach teammates only with friendly fire', () => {
  for (const friendlyFire of [false, true]) {
    for (const blast of [0, 4]) {
      const m = fighting({ friendlyFire });
      // In the free air above everything: the shooter 0, the teammate 2 in front of the opponent 1, and 3 far away.
      place(m, [v3(-10, 20, 0), v3(8, 20, 0), v3(0, 20, 0), v3(0, 20, 30)]);
      m.bullets = [bullet(v3(-9, 20.7, 0), v3(200, 0, 0), { blast })];
      wait(m, 10);
      const hurt = lost(m);
      assert.equal(hurt[2] > 0, friendlyFire, `friendly fire ${friendlyFire}, blast ${blast}`);
      assert.equal(hurt[1] > 0, !friendlyFire, 'the shot flies on to the opponent only without friendly fire');
      assert.equal(hurt[0] + hurt[3], 0);
      if (!friendlyFire) assert.equal(m.players[2].vel.x, 0, 'the teammate was pushed');
    }
  }
});

test('a seeker follows the opponent closest to its direction, never a teammate', () => {
  const m = fighting({ friendlyFire: true });
  place(m, [v3(-20, 20, 0), v3(5, 20, 9), v3(5, 20, 0), v3(5, 20, -6)]);
  m.bullets = [bullet(v3(-10, 20.7, 0), v3(20, 0, 0), { homing: 1 })];
  wait(m, 5);
  assert.ok(m.bullets[0].vel.z < -0.5, 'it does not fly towards player 3');
});

test('a fight ends with the last one of a team, and a draw gives nothing', () => {
  const m = fighting();
  down(m, 1);
  wait(m, 5);
  assert.equal(m.phase, 'fight', 'over although two against one is left');
  assert.ok(!m.players[1].alive, 'came back during the fight');
  m.step(m.players.map(() => ({ ...idleCmd(), reload: true }))); // or it would wait for somebody, see tests/bugs/online/lobby/nobody-plays.test.ts
  down(m, 0, 2, 3);
  wait(m);
  assert.deepEqual([m.phase, m.winner, m.fights, m.score], ['fightOver', null, [0, 0], [0, 0]]);
  while (phase(m) === 'fightOver') wait(m);
  assert.deepEqual([m.phase, m.fight], ['countdown', 2], 'cards after a draw');
  assert.ok(m.players.every((p) => p.alive));
});

test('fights win rounds, rounds win the match, and the whole losing team picks', () => {
  const m = fighting({ rounds: 2, fights: 2 });
  win(m, 0);
  assert.deepEqual([m.phase, m.fights, m.score], ['countdown', [1, 0], [0, 0]], 'one fight is not a round');
  win(m, 1);
  win(m, 0);
  assert.deepEqual([m.phase, m.fights, m.score], ['pick', [0, 0], [1, 0]]);
  assert.deepEqual(m.picks.map((p) => p.id), [1, 3]);
  const { picks } = m, taken = (id: number, i: number): number => (picks.find((p) => p.id === id)!.offer[i] === 'box' ? 2 : 1); // a Mystery Box holds two
  assert.ok(!m.pick(0, 0) && !m.pick(1, 3) && !m.pick(1, -1), 'a pick that is not allowed');
  assert.ok(m.pick(3, 2) && !m.pick(3, 1), 'two cards');
  wait(m, 60);
  assert.equal(m.phase, 'pick', 'does not wait for the second one');
  assert.ok(m.pick(1, 0));
  wait(m, Math.ceil(ROUND.reveal / DT) + 1);
  assert.equal(m.phase, 'countdown');
  assert.deepEqual(m.players.map((p) => p.cards.length), [0, taken(1, 0), 0, taken(3, 2)]);
  win(m, 0);
  win(m, 0);
  assert.deepEqual([m.phase, m.score], ['matchOver', [2, 0]]);
});

test('who clicks first does not change what comes next', () => {
  const play = (order: number[]): string => {
    const m = fighting({ fights: 1 }, 3, 3);
    win(m, 1);
    for (const id of order) m.pick(id, 1);
    win(m, 1);
    return JSON.stringify([m.picks, m.players.map((p) => p.cards)]);
  };
  assert.equal(play([0, 2, 4]), play([4, 0, 2]));
});

test('the time to pick is limited, or not', () => {
  for (const pickTime of [10, 0]) {
    const m = fighting({ fights: 1, pickTime });
    win(m, 1);
    const { offer, fallback } = m.picks[1];
    m.pick(0, 0);
    wait(m, 9.9 / DT);
    assert.equal(m.phase, 'pick');
    wait(m, 0.2 / DT);
    assert.equal(m.phase, pickTime ? 'reveal' : 'pick');
    assert.deepEqual(m.players[2].cards, pickTime ? [offer[fallback]] : []);
  }
});

test('after the time limit the field rises until the fight is over', () => {
  const m = fighting({ timeLimit: 5, fights: 5 });
  wait(m, 4.9 / DT - m.clock);
  assert.equal(m.fieldY, FALL.y);
  let steps = 0;
  for (; m.phase === 'fight'; steps++) {
    assert.ok(steps < 60 / DT, 'the fight does not end');
    wait(m);
  }
  assert.ok(m.fieldY > FALL.y + 5, 'the fight was over before the field got anywhere');
  assert.equal(new Match(cleanRules({ timeLimit: 0 }), 1).overtime, -1, '0 means no limit');
});

test('nothing heals any more while the field rises, or a fight with healing cards might not end', () => {
  const m = fighting({ timeLimit: 5, fights: 5 }), [p] = m.players, healed = (): number => { p.hp = 50; m.heal(p, 20); return p.hp; };
  wait(m, 4.9 / DT - m.clock);
  assert.equal(healed(), 70);
  wait(m, 0.2 / DT);
  assert.equal(m.phase, 'fight');
  assert.equal(healed(), 50);
});

test('the smaller team gets more health, if wanted', () => {
  const health = (rules: Partial<Rules>): number[] => new Match(cleanRules({ teams: teamsOf(1, 2), ...rules }), 1).players.map((p) => p.hp);
  assert.deepEqual(health({}), [200, 100, 100]);
  assert.deepEqual(health({ help: false }), [100, 100, 100]);
});

test('every place to start stands on the ground with room around it', () => {
  for (const arena of ARENAS.flatMap(layouts)) {
    const { name, spawns } = arena, boxes = new Boxes().at(arena, [], 0);
    assert.deepEqual(spawns.map((s) => s.length), [4, 4]);
    for (const p of spawns.flat()) {
      const at = `${name} ${JSON.stringify(p)}`, big = 1.7, h = BODY.half * big;
      assert.ok(boxes.some((b) => b.max.y === p.y && p.x - 0.5 > b.min.x && p.x + 0.5 < b.max.x && p.z - 0.5 > b.min.z && p.z + 0.5 < b.max.z), `${at} has no ground`);
      assert.ok(!boxes.some((b) => p.x + h > b.min.x && p.x - h < b.max.x && p.z + h > b.min.z && p.z - h < b.max.z && p.y + BODY.height * big > b.min.y && p.y < b.max.y), `${at} is blocked`);
    }
    const [a, b] = spawns.map((s) => v3(s[0].x, s[0].y + 1, s[0].z));
    assert.ok(segBoxes(a, v3(b.x - a.x, b.y - a.y, b.z - a.z), boxes), `${name}: the first two see each other`);
  }
});

test('settings from outside are always usable', () => {
  const normal = cleanRules({});
  assert.deepEqual([normal.rounds, normal.fights, normal.teams, normal.friendlyFire, normal.timeLimit], [5, 2, [0, 1], false, 180]);
  assert.equal(cleanRules({ teams: teamsOf(2, 1) }).timeLimit, 90);
  assert.deepEqual(teamsOf(3, 1), [0, 1, 0, 0]);
  const rubbish = [null, 5, 'x', [], { rounds: 'x', fights: -3, teams: 'ab' }, { teams: [0, 0] }, { teams: [0, 1, 2] }, { teams: [0, 1, 'map'] }, { teams: Array(9).fill(0) }, { teams: [1, 0, 0, 0, 0, 0] }, { rounds: Infinity, timeLimit: NaN, pickTime: 1e9 }];
  for (const x of rubbish) {
    const r = cleanRules(x);
    assert.deepEqual(r.teams, [0, 1], JSON.stringify(x));
    assert.ok([r.rounds, r.fights, r.pickTime, r.timeLimit].every(Number.isFinite) && r.rounds >= 1 && r.fights >= 1);
    assert.doesNotThrow(() => wait(new Match(r, 1)));
  }
  assert.deepEqual(cleanRules(JSON.parse(JSON.stringify(normal))), normal);
});

test('a state that is cut off, random or not packed is not a message', () => {
  for (const data of [new ArrayBuffer(0), new Uint8Array(40).fill(255).buffer, new Uint8Array(9).buffer, '{"t":"st","s":{}}', 'x', 'null', 7]) assert.equal(decode(data), null);
});

