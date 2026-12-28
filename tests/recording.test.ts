// A recording must replay a match exactly, also after tuning values have changed. All bug reports rest on this.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../src/sim/bot.ts';
import { GUN } from '../src/sim/config.ts';
import { Recorder, replay } from '../src/sim/recording.ts';
import type { Recording } from '../src/sim/recording.ts';

function record(isBot: [boolean, boolean], seed: number): Recording {
  const rec = new Recorder(2, isBot, seed), m = rec.match, bots = [new Bot(seed + 1), new Bot(seed + 2)];
  while (m.phase !== 'matchOver') {
    if (m.phase === 'pick' && !m.isBot[m.picker] && m.phaseT > 0.5) rec.pick(1);
    else rec.step([bots[0].think(m, 0), { ...bots[1].think(m, 1), lag: seed % 7 }]);
    m.events = [];
  }
  return JSON.parse(JSON.stringify(rec.save())) as Recording;
}

test('solo and online matches replay exactly', () => {
  for (let seed = 1; seed <= 6; seed++) assert.ok(replay(record([false, seed % 2 === 0], seed)).exact, `seed ${seed}`);
});

test('an old recording still replays after a balance change', () => {
  const r = record([false, true], 9);
  GUN.damage--;
  assert.ok(replay(r).exact);
});

test('a replay with other commands is noticed', () => {
  const r = record([false, true], 9);
  r.cmds = r.cmds.slice(60);
  assert.ok(!replay(r).exact);
});

// Bug (2026-12-28): only the end was compared, but each round starts fresh and hides a difference in the one before.
test('a difference in an early round is noticed, although the end is the same', () => {
  const r = record([false, true], 9);
  r.cmds[20][0][2] += 5; // looks elsewhere for one step of the first countdown
  const { match, exact, round } = replay(r);
  assert.deepEqual(JSON.parse(JSON.stringify(match.save())), r.end, 'the test changed the end');
  assert.ok(!exact);
  assert.equal(round, 1);
});
