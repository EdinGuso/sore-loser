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

test('a file from before the arenas were introduced replays exactly', () => {
  const now = { ...ROUND };
  // Bug (2026-12-28): with several starting cards it waited for the new, longer time between them.
  for (const rules of [DUEL, { ...DUEL, startCards: 3 }]) {
    Object.assign(ROUND, { intro: 0, reveal: 0.8, revealNext: 0.8 });
    const r = record(rules, 9), then = r.config.ROUND as Partial<typeof ROUND>;
    delete then.intro;
    delete then.revealNext;
    delete then.revealMore;
    Object.assign(ROUND, now);
    const { exact } = replay(r);
    Object.assign(ROUND, now);
    assert.ok(exact);
  }
});

test('a file from before many cards stayed for longer replays exactly', () => {
  const now = { ...ROUND };
  ROUND.revealMore = 0;
  const r = record({ rounds: 1, fights: 1, startCards: 1, teams: teamsOf(4, 4), pickTime: 5 }, 9);
  delete (r.config.ROUND as Partial<typeof ROUND>).revealMore;
  Object.assign(ROUND, now);
  const { exact } = replay(r);
  Object.assign(ROUND, now);
  assert.ok(exact);
});

// Last, because it changes config.ts for good.
test('a file from before there were teams replays exactly', () => {
  // The same match, written down as it was then: two players, one fight per round, and a bot that took the
  // fallback card after 3 seconds, which was not in the file.
  const reveal = ROUND.reveal, rules = cleanRules({ rounds: 3, fights: 1, pickTime: 0 });
  ROUND.reveal = ROUND.intro = 0;
  const play = (seed: number) => {
    const rec = new Recorder(rules, seed), m = rec.match, bots = [new Bot(1), new Bot(2)], picks: [number, number][] = [];
    let steps = 0;
    while (m.phase !== 'matchOver') {
      if (m.phase === 'pick' && m.picks[0].id === 0 && m.phaseT > 0.5) { rec.pick(0, 2); picks.push([steps, 2]); }
      rec.step(bots.map((b, id) => b.think(m, id)));
      steps++;
      if (m.phase === 'pick' && m.picks[0].id === 1 && m.phaseT >= 3) m.pick(1, m.picks[0].fallback);
    }
    return { rec, m, picks };
  };
  // Which match it is depends on the cards and arenas there are. Both players have to lose a round.
  let first = 1;
  while (first < 50 && !play(first).m.players.every((p) => p.cards.length)) first++;
  const { rec, m, picks } = play(first);
  ROUND.reveal = reveal;
  const { cmds, date, seed, config } = rec.save();
  const old = { format: 1 as const, date, seed, target: 3, isBot: [false, true] as [boolean, boolean], config: { ...config, ROUND: { countdown: 2.4, overTime: 2.2, botPickTime: 3 } }, picks, cmds };
  const { match } = replay(JSON.parse(JSON.stringify(old)) as typeof old);
  assert.ok(m.players.every((p) => p.cards.length), 'the test needs a pick of both players');
  assert.deepEqual(match.save(), m.save());
});
