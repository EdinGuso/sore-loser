// The numbers and awards on the end screen.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../../src/sim/bots/bot.ts';
import { v3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import type { GameEvent } from '../../src/sim/match/match.ts';
import { cleanRules, teamsOf } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { awards, cleanRows, hitRate, Tally } from '../../src/sim/match/tally.ts';
import type { Row } from '../../src/sim/match/tally.ts';

test('counting a match of bots adds up', () => {
  const m = new Match(cleanRules({ arenas: ['Springs'], rounds: 2, teams: teamsOf(2, 2) }), 4), bots = m.players.map((p) => new Bot(p.id)), t = new Tally(4);
  let deaths = 0, falls = 0;
  while (m.phase !== 'matchOver') {
    for (const p of m.picks) m.pick(p.id, 0);
    m.step(bots.map((b, id) => b.think(m, id)));
    deaths += m.events.filter((e) => e.type === 'death' && e.by !== null && m.players[e.by].team !== m.players[e.id].team).length;
    falls += m.events.filter((e) => e.type === 'fallBounce').length;
    t.add(m, m.events);
    m.events = [];
  }
  const sum = (k: 'outs' | 'falls' | 'damage' | 'taken'): number => t.rows.reduce((a, r) => a + r[k], 0);
  assert.ok(deaths > 0 && falls > 0);
  assert.deepEqual([sum('outs'), sum('falls')], [deaths, falls]);
  assert.ok(sum('damage') > 0 && sum('taken') >= sum('damage'), 'more damage dealt than taken');
  assert.ok(t.rows.every((r) => r.hits > 0 && r.hits <= r.shots));
  assert.deepEqual(cleanRows(JSON.parse(JSON.stringify(t.rows)), 4), t.rows);
});

/** The awards of a match in which everybody did the same ordinary things, but for what is named here. Teams in turn, 10 fights, the first team has won 5 : 3. */
const given = (rows: Partial<Row>[], score = [5, 3], rules: Partial<Rules> = {}): ReturnType<typeof awards> => awards(cleanRows(rows.map((r) => ({ damage: 1000, taken: 900, shots: 300, hits: 30, punch: 40, ...r })), rows.length), cleanRules({ teams: rows.map((_, i) => i % 2), ...rules }), score, 10);
const names = (all: ReturnType<typeof awards>): unknown[] => all.map((a) => [a.title, a.id]);

test('awards: those furthest above normal win, one in a duel and two in teams, and nobody gets two', () => {
  // Far more falls than usual beat a few bullets sent back more than usual, wherever they stand in the list.
  assert.deepEqual(names(given([{ reflects: 90 }, { falls: 20 }])), [["Gravity's Friend", 1]]);
  assert.deepEqual(names(given([{ reflects: 90 }, { falls: 11 }])), [['Return to Sender', 0]]);
  // Player 1 is the Sore Loser, so the falls count for nobody, not even for player 0, who has fewer.
  assert.deepEqual(names(given([{ falls: 20, reflects: 70 }, { damage: 1100, falls: 30 }])), [['Sore Loser', 1], ['Return to Sender', 0]]);
  assert.deepEqual(names(given([{ falls: 90, clutch: 5 }, { damage: 1100 }, { reflects: 200 }, { shots: 9000, hits: 900 }])), [['Sore Loser', 1], ["Gravity's Friend", 0], ['Bullet Rain', 3]]);
});

test('the Sore Loser did the most damage in the team that lost, in a duel more than the winner', () => {
  const sore = (damage: number[], score?: number[]): unknown[] => given(damage.map((d) => ({ damage: d })), score).filter((a) => a.title === 'Sore Loser').map((a) => [a.id, a.value]);
  assert.deepEqual(sore([1000, 1001]), [[1, 1001]]);
  assert.deepEqual(sore([1001, 1000], [3, 5]), [[0, 1001]]);
  assert.deepEqual([sore([1000, 1000]), sore([1001, 1000])], [[], []]);
  assert.deepEqual(sore([5000, 300, 5000, 400]), [[3, 400]]);
  assert.deepEqual(sore([5000, 400, 5000, 400]), [[1, 400]], 'a tie does not go to the lowest number');
  assert.deepEqual(sore([5000, 0, 5000, 0]), []);
});

test('Own Goal from 100 damage on, Pacifist below a third of the average, and both never for a bot', () => {
  for (const [title, yes, no] of [['Own Goal', { own: 100 }, { own: 99 }], ['Pacifist', { damage: 270 }, { damage: 275 }]] as const) {
    const who = (r: Partial<Row>): unknown[] => given([r, {}, {}, {}]).filter((a) => a.title === title).map((a) => a.id);
    assert.deepEqual([who(yes), who(no), who({ ...yes, bot: 1 })], [[0], [], []], title);
  }
  // A bot with more own damage stands in the way, or somebody with less would get it.
  assert.ok(!given([{ own: 300 }, { own: 400, bot: 1 }, {}, {}]).some((a) => a.title === 'Own Goal'));
  assert.ok(!given([{ damage: 1 }, { damage: 90 }, { damage: 90 }, { damage: 90 }]).some((a) => a.title === 'Pacifist'), 'hardly anybody did anything');
});

test('Sharp Eye needs 30 bullets, and every tenth has to hit', () => {
  const eye = (shots: number, hits: number): boolean => given([{ shots, hits }, ...Array.from({ length: 3 }, () => ({ hits: 0 }))]).some((a) => a.title === 'Sharp Eye');
  assert.deepEqual([eye(30, 3), eye(29, 29), eye(200, 20), eye(200, 19)], [true, false, true, false]);
});

test('a long match is no reason for One Punch: with more rounds the hits have to be stronger', () => {
  const punch = (rounds: number): string => given([{ punch: 300, reflects: 90 }, {}], [rounds, 0])[0].title;
  assert.deepEqual([punch(5), punch(20)], ['One Punch', 'Return to Sender']);
  // In a match of one round nobody has cards, and everybody hits for 25.
  const short = (punch: number): unknown[] => given([{ punch }, { punch }, { punch }, { punch }], [1, 0]).filter((a) => a.title === 'One Punch');
  assert.deepEqual([short(49).length, short(50).length], [0, 1]);
});

// Found in review (2027-01-02): with 200 health Sponge won 93 of 100 duels, and the smaller team got it nearly always.
test('more health is no reason for an award, whether the host chose it or the smaller team gets it', () => {
  const sponge = (rows: Partial<Row>[], rules: Partial<Rules>): boolean => given(rows, [5, 3], rules).some((a) => a.title === 'Sponge');
  const duel = (taken: number, reflects = 60): Partial<Row>[] => [{ taken, reflects }, { taken: 10 }], uneven = (taken: number): Partial<Row>[] => [{ taken, reflects: 120, shots: 3000 }, { shots: 2900, falls: 15 }, {}];
  assert.deepEqual([sponge(duel(1000), {}), sponge(duel(900), {}), sponge(duel(1800, 120), { health: 200 }), sponge(duel(2000, 120), { health: 200 }), sponge(duel(900, 120), { health: 200 })], [true, false, false, true, false]);
  assert.deepEqual([sponge(uneven(2000), { teams: [0, 1, 1] }), sponge(uneven(2000), { teams: [0, 1, 1], help: false })], [false, true]);
});

// Found in review (2027-01-02): a bullet sent back does the same damage, so every fifth One Punch was a tie, and the host has the lowest number.
test('a tie goes to whoever did more damage in the match, then to the lowest number', () => {
  const punch = (damage: number): number => given([{ punch: 900, damage: 1000 }, { punch: 900, damage }, {}, {}]).find((a) => a.title === 'One Punch')!.id;
  const duel = (damage: number): unknown[] => names(given([{ punch: 900 }, { punch: 900, damage }], [3, 5]));
  assert.deepEqual([punch(900), duel(1000), duel(1001)], [0, [['One Punch', 0]], [['One Punch', 1]]]);
});

test('own damage and the strongest hit are counted, the hit with all of its damage', () => {
  const m = new Match(cleanRules({ teams: teamsOf(2, 1) }), 1), t = new Tally(3), hit = (id: number, by: number | null, damage: number, cost = damage): GameEvent => ({ type: 'hit', id, by, pos: v3(), dir: v3(), damage, cost });
  const [a, mate, foe] = [m.players[0], ...m.players.slice(1).sort((p, q) => p.team - q.team)].map((p) => p.id);
  t.add(m, [hit(foe, a, 50), hit(foe, a, 250, 10), hit(foe, a, 70), hit(a, a, 30), hit(a, a, 20, 5), hit(mate, a, 900), hit(a, null, 800)]);
  assert.deepEqual([t.rows[a].punch, t.rows[a].own, t.rows[a].damage], [250, 35, 130]);
  assert.deepEqual([t.rows[mate], t.rows[foe]].map((r) => [r.punch, r.own]), [[0, 0], [0, 0]]);
  t.add(m, [hit(foe, a, 5e9, 10)]);
  assert.equal(cleanRows(t.rows, 3)[a].punch, t.rows[a].punch, 'a guest sees another number');
});

test('numbers from the network are checked', () => {
  for (const x of [null, 'x', [null, 5], [{ damage: 'x', taken: -1, outs: Infinity, shots: NaN, __proto__: 1 }], [{ damage: '5', taken: 1e9 }], { length: 1, 0: { damage: 5 } }]) {
    assert.ok(cleanRows(x, 2).every((r) => Object.values(r).every((v) => v === 0)), JSON.stringify(x));
  }
  const [row, ...more] = cleanRows(Array(9).fill({ hits: 9, shots: 3 }), 2);
  assert.deepEqual([row.hits, more.length, hitRate(row), hitRate({ ...row, hits: 1 })], [9, 1, 1, 1 / 3], 'more rows than players, or more hits than shots');
});
