// Bug (2026-12-28): when nobody did anything at all, both sides fell in the same step at the time limit. That is a draw, so the fight was
// played again, and again, for good.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, ROUND } from '../../../../src/sim/config.ts';
import type { Cmd, Match } from '../../../../src/sim/match/match.ts';
import { HostPlay } from '../../../../src/sim/match/play.ts';
import type { Guest } from '../../../../src/sim/match/play.ts';
import { replay } from '../../../../src/sim/match/recording.ts';
import { cleanRules, teamsOf } from '../../../../src/sim/rules.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';
import '../../../helpers/no-intro.ts';
import { online } from '../../../helpers/online.ts';

const guest = (): Guest => ({ away: false, link: { send: () => {}, busy: false, silence: 0 } });
/** Everybody is a person who does nothing. Runs until the first fight is a draw, and then so many seconds more. */
function left(seconds: number, size = 1, first = idleCmd()): HostPlay {
  const teams = teamsOf(size, size), play = new HostPlay(cleanRules({ teams, arenas: ['Crossing'], timeLimit: 5 }), 1, () => 1, teams.slice(1).map(guest)), { match } = play;
  while (match.phase !== 'fight') play.step(idleCmd);
  play.step(() => first);
  while (match.phase === 'fight') play.step(idleCmd);
  assert.deepEqual([match.phase, match.winner], ['fightOver', null], 'no draw, so this test shows nothing');
  wait(play, seconds);
  return play;
}
const wait = (play: HostPlay, seconds: number, cmd = idleCmd()): void => { for (let t = 0; t < seconds; t += DT) play.step(() => cmd); };
const at = ({ phase, fight, score, fights }: Match): unknown => ({ phase, fight, score, fights });
const DRAW = { phase: 'fightOver', fight: 1, score: [0, 0], fights: [0, 0] }, NEXT = { ...DRAW, phase: 'countdown', fight: 2 };

test('a draw in which nobody did anything stays until somebody does something', () => {
  for (const size of [1, 4]) {
    const play = left(600, size), { match } = play, before = JSON.stringify({ ...match.save(), phaseT: 0 });
    assert.deepEqual(at(match), DRAW, 'the next fight has begun without anybody');
    wait(play, 60);
    assert.equal(JSON.stringify({ ...match.save(), phaseT: 0 }), before, 'something goes on although nobody is there');
    wait(play, 0.1, { ...idleCmd(), aim: { x: 5, y: 5, z: 5 } });
    assert.deepEqual(at(match), DRAW, 'a bumped mouse is nobody who plays');
    wait(play, 0.1, { ...idleCmd(), moveX: 1 });
    assert.deepEqual(at(match), NEXT);
    assert.ok(match.players.every((p) => p.alive && p.hp === p.stats.maxHp));
  }
});

test('each thing that somebody can do counts', () => {
  const all: Partial<Cmd>[] = [{ moveX: -1 }, { moveZ: 1 }, { fire: true }, { jump: true }, { block: true }, { reload: true }];
  for (const does of all) {
    const play = left(ROUND.overTime + 5);
    assert.deepEqual(at(play.match), DRAW);
    wait(play, 0.1, { ...idleCmd(), ...does });
    assert.deepEqual(at(play.match), NEXT, JSON.stringify(does));
  }
});

test('a draw in which somebody did something goes on by itself', () => {
  assert.deepEqual(at(left(ROUND.overTime + 0.1, 1, { ...idleCmd(), reload: true }).match), NEXT);
});

test('nobody waits for a certain person: a bot that takes a place goes on', () => {
  const teams = teamsOf(1, 1), g = guest(), play = new HostPlay(cleanRules({ teams, arenas: ['Crossing'], timeLimit: 5 }), 1, () => 1, [g]), { match } = play;
  while (match.phase !== 'fightOver') play.step(idleCmd);
  wait(play, 60);
  assert.deepEqual(at(match), DRAW);
  play.leave(g.link);
  wait(play, 0.1);
  assert.deepEqual(at(match), NEXT);
});

test('a guest sees the same, and can go on too, also when both have played before', () => {
  const o = online(6), seen = new Set<number>(), does = { ...idleCmd(), reload: true };
  while (o.host.fight < 2) o.step(does, does);
  while (o.host.phase !== 'fightOver') o.step();
  assert.equal(o.host.winner, null, 'no draw, so this test shows nothing');
  for (let i = 0; i < 10 / DT; i++) o.step();
  for (let i = 0; i < 60 / DT; i++) { o.step(); seen.add(o.guest.clock); assert.ok(o.host.waits && o.guest.waits); }
  assert.equal(seen.size, 1, 'what moves in the arena trembles for the guest');
  o.step({ ...idleCmd(), jump: true });
  for (let i = 0; i < 20; i++) o.step();
  assert.deepEqual([at(o.host), at(o.guest)], [{ ...NEXT, fight: 3 }, { ...NEXT, fight: 3 }]);
  assert.ok(!o.host.waits && !o.guest.waits);
});

test('a recording of it replays exactly', () => {
  const play = left(5), steps = (): number => play.recorder!.save().cmds.length, before = steps();
  assert.ok(play.match.waits);
  wait(play, 60);
  assert.equal(steps(), before, 'the recording grows for as long as nobody is there');
  wait(play, 5, { ...idleCmd(), moveX: 1 });
  assert.equal(play.match.fight, 2);
  const r = JSON.parse(JSON.stringify(play.recorder!.save()));
  assert.equal(replay(r).exact, true);
});
