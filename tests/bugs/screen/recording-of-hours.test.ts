// Bug (2027-01-01): F8 put the whole recording into one text. With 8 players that is more than a browser can hold after about
// 3.5 hours, and then nothing was saved, without a word. Now it is written and read in lines.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromLines, linesOf, Recorder, replay } from '../../../src/sim/match/recording.ts';
import type { Recording } from '../../../src/sim/match/recording.ts';
import { cleanRules, teamsOf } from '../../../src/sim/rules.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';

const rec = new Recorder(cleanRules({ teams: teamsOf(4, 4) }), 7);
const go = (steps: number): void => { for (let i = 0; i < steps; i++) rec.step(rec.match.players.map((_, id) => ({ ...idleCmd(), moveX: id % 2, jump: i % 50 === 0 }))); };
go(1500);
const early = rec.save(), json = JSON.stringify(early);

test('no line of a file gets longer with the match', () => {
  const longest = (r: Recording): number => Math.max(...[...linesOf(r)].map((l) => l.length));
  const long = { ...early, cmds: Array.from({ length: 50_000 }, (_, i) => early.cmds[i % 1500]) };
  assert.ok(longest(long) <= longest(early) + 1, `${longest(long)}, not ${longest(early)}`); // a comma
});

test('a file holds the whole recording, and an older one in a single line can still be read', async () => {
  for (const cmds of [early.cmds, early.cmds.slice(0, 1000), []]) {
    const r = { ...early, cmds }, text = [...linesOf(r)].join('');
    assert.deepEqual(JSON.parse(text), JSON.parse(JSON.stringify(r)), 'the lines together are no JSON of it');
    assert.deepEqual(await fromLines(text.trimEnd().split('\n')), JSON.parse(text));
  }
  assert.deepEqual(await fromLines([json]), JSON.parse(json));
});

test('a match that goes on while its file is written does not change it', async () => {
  const lines: string[] = [];
  for (const line of linesOf(early)) { lines.push(line.trimEnd()); go(100); }
  assert.ok(rec.save().cmds.length > early.cmds.length, 'the match did not go on');
  assert.equal(JSON.stringify(early), json);
  assert.ok(replay(await fromLines(lines)).exact);
});
