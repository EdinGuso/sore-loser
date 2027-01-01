// The numbers and awards on the end screen.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../../src/sim/bots/bot.ts';
import { Match } from '../../src/sim/match/match.ts';
import { cleanRules, teamsOf } from '../../src/sim/rules.ts';
import { awards, cleanRows, hitRate, Tally } from '../../src/sim/match/tally.ts';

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

test('awards: at most one per player, and the most cards always win one', () => {
  const none = cleanRows(null, 4);
  assert.deepEqual(awards(none, [0, 0, 0, 0], []), []);
  const rows = none.map((r, i) => ({ ...r, falls: i === 1 ? 9 : 0, reflects: i === 1 ? 6 : 5, taken: 600 }));
  assert.deepEqual(awards(rows, [1, 0, 7, 0], []).map((a) => [a.title, a.id]), [['Return to Sender', 1], ['Sponge', 0], ['Sore Loser', 2]]);
  assert.equal(awards(rows.slice(0, 2), [1, 0], []).length, 2);
});

// Bug (2026-12-31): nobody gets two awards, so whoever had won another one could not be the Sore Loser. In 30 of 150 matches "most cards" stood at somebody with fewer.
test('the Sore Loser has the most cards, and with a tie is in the team that lost', () => {
  const sore = (cards: number[], lost: boolean[]): unknown[] => {
    const rows = cleanRows([{ reflects: 9 }, { falls: 9 }], cards.length), all = awards(rows, cards, lost), last = all.at(-1)!;
    assert.ok(all.length > 1, 'nobody else has won anything');
    assert.equal(new Set(all.map((a) => a.id)).size, all.length);
    return [last.title, last.id, last.value];
  };
  assert.deepEqual(sore([4, 2], [false, true]), ['Sore Loser', 0, 4]);
  assert.deepEqual(sore([2, 4], [false, true]), ['Sore Loser', 1, 4]);
  assert.deepEqual(sore([4, 4], [true, false]), ['Sore Loser', 0, 4]);
  assert.deepEqual(sore([4, 4], [false, true]), ['Sore Loser', 1, 4]);
  assert.deepEqual(sore([3, 5, 5, 5], [false, false, true, true]), ['Sore Loser', 2, 5]);
});

test('numbers from the network are checked', () => {
  for (const x of [null, 'x', [null, 5], [{ damage: 'x', taken: -1, outs: Infinity, shots: NaN, __proto__: 1 }], [{ damage: '5', taken: 1e9 }], { length: 1, 0: { damage: 5 } }]) {
    assert.ok(cleanRows(x, 2).every((r) => Object.values(r).every((v) => v === 0)), JSON.stringify(x));
  }
  const [row, ...more] = cleanRows(Array(9).fill({ hits: 9, shots: 3 }), 2);
  assert.deepEqual([row.hits, more.length, hitRate(row), hitRate({ ...row, hits: 1 })], [9, 1, 1, 1 / 3], 'more rows than players, or more hits than shots');
});
