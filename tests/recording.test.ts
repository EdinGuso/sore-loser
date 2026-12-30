// A recording must replay a match exactly, also after tuning values have changed. All bug reports rest on this.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../src/sim/bot.ts';
import { DT, GUN, ROUND } from '../src/sim/config.ts';
import { Recorder, replay } from '../src/sim/recording.ts';
import type { Recording } from '../src/sim/recording.ts';
import { cleanRules, teamsOf } from '../src/sim/rules.ts';
import type { Rules } from '../src/sim/rules.ts';

function record(rules: Partial<Rules>, seed: number): Recording {
  const rec = new Recorder(cleanRules(rules), seed), m = rec.match, bots = m.players.map((p) => new Bot(seed + p.id + 1));
  while (m.phase !== 'matchOver') {
    // Some never choose, so that the time limit takes a card for them.
    for (const { id, chosen } of m.phase === 'pick' ? m.picks : []) if (chosen === null && m.phaseT > 0.5 * id && id !== 2) rec.pick(id, 1);
    rec.step(bots.map((b, id) => ({ ...b.think(m, id), lag: id && seed % 7 })));
    m.events = [];
  }
  return JSON.parse(JSON.stringify(rec.save())) as Recording;
}
const DUEL = { rounds: 2 };

test('matches of two replay exactly', () => {
  for (let seed = 1; seed <= 4; seed++) assert.ok(replay(record(DUEL, seed)).exact, `seed ${seed}`);
});

test('matches in teams replay exactly', () => {
  for (const [a, b] of [[4, 4], [3, 1]]) {
    const r = record({ rounds: 2, fights: 1, teams: teamsOf(a, b), pickTime: 5, friendlyFire: a === 3 }, a);
    assert.equal(r.cmds[0].length, a + b);
    assert.ok(replay(r).exact, `${a} against ${b}`);
  }
});

test('an old recording still replays after a balance change', () => {
  const r = record(DUEL, 9);
  GUN.damage--;
  assert.ok(replay(r).exact);
});

test('a replay with other commands is noticed', () => {
  const r = record(DUEL, 9);
  r.cmds = r.cmds.slice(60);
  assert.ok(!replay(r).exact);
});

// Bug (2026-12-28): only the end was compared, but each fight starts fresh and hides a difference in the one before.
test('a difference in an early fight is noticed, although the end is the same', () => {
  const r = record(DUEL, 9);
  r.cmds[Math.round(ROUND.intro / DT) + 20][0][2] += 5; // looks elsewhere for one step of the first countdown
  const { match, exact, fight } = replay(r);
  assert.deepEqual(JSON.parse(JSON.stringify(match.save())), r.end, 'the test changed the end');
  assert.ok(!exact);
  assert.equal(fight, 1);
});
