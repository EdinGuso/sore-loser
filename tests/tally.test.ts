// The numbers and awards on the end screen.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../src/sim/bot.ts';
import { Match } from '../src/sim/match.ts';
import { cleanRules, teamsOf } from '../src/sim/rules.ts';
import { awards, cleanRows, hitRate, Tally } from '../src/sim/tally.ts';

test('counting a match of bots adds up', () => {
  const m = new Match(cleanRules({ arenas: ['Springs', 'Two Castles'], rounds: 2, teams: teamsOf(2, 2) }), 4), bots = m.players.map((p) => new Bot(p.id)), t = new Tally(4);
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
  assert.ok(t.rows.every((r) => r.hits <= r.shots * 2 && hitRate(r) <= 1));
  assert.deepEqual(cleanRows(JSON.parse(JSON.stringify(t.rows)), 4), t.rows);
});

test('awards: at most one per player, and the most cards always win one', () => {
  const none = cleanRows(null, 4);
  assert.deepEqual(awards(none, [0, 0, 0, 0]), []);
  const rows = none.map((r, i) => ({ ...r, falls: i === 1 ? 9 : 0, reflects: i === 1 ? 6 : 5, taken: 600 }));
  assert.deepEqual(awards(rows, [1, 0, 7, 0]).map((a) => [a.title, a.id]), [['Return to Sender', 1], ['Sponge', 0], ['Sore Loser', 2]]);
  assert.equal(awards(rows.slice(0, 2), [1, 0]).length, 2);
});

test('numbers from the network are checked', () => {
  for (const x of [null, 'x', [null, 5], [{ damage: 'x', taken: -1, outs: Infinity, shots: NaN, __proto__: 1 }]]) {
    assert.ok(cleanRows(x, 2).every((r) => Object.values(r).every((v) => v === 0)), JSON.stringify(x));
  }
});
