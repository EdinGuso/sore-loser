import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../../src/sim/config.ts';
import { v3 } from '../../src/sim/math.ts';
import type { V3 } from '../../src/sim/math.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import type { Cmd, GameEvent } from '../../src/sim/match/match.ts';
import { FAR_ONE, MAT, RANGE, RangePlay } from '../../src/sim/match/range.ts';
import type { Task } from '../../src/sim/match/training.ts';

const still: Cmd = { moveX: 0, moveZ: 0, aim: v3(0.95, 0.85, 0), fire: false, jump: false, block: false, reload: false };
/** Runs so many seconds. what: what the player does, which can change with every step. */
const run = (play: RangePlay, seconds: number, what: Partial<Cmd> | (() => Partial<Cmd>) = {}): GameEvent[] =>
  Array.from({ length: Math.round(seconds / DT) }, () => play.step(() => ({ ...still, ...(typeof what === 'function' ? what() : what) }))).flat();
const start = (cards: CardId[] = []): RangePlay => { const play = new RangePlay(1); play.match.deal(cards); play.train(); return play; };
const at = (play: RangePlay, x: number, z: number): void => play.match.moveTo(play.match.players[0], v3(x, 0, z));
const above = (p: V3, y: number): V3 => v3(p.x, y, p.z);
const tasks = (play: RangePlay): string => play.training?.tasks.join() ?? 'none';
const done = (play: RangePlay): Task[] => [...play.training!.done];

const firstStep = (play: RangePlay): void => {
  run(play, 0.6, { moveX: 1 });
  let n = 0;
  run(play, 1, () => ({ jump: n++ % 20 === 0 }));
  at(play, RANGE.pads![0].x, RANGE.pads![0].z);
  run(play, 0.7);
};
const secondStep = (play: RangePlay): void => {
  at(play, 0, 10);
  run(play, 1, { fire: true });
  run(play, 1.5, { aim: above(play.match.players[FAR_ONE].pos, 1.8), fire: true });
  run(play, 0.7);
};
/** Somebody slow, who presses 0.5 seconds after the sign. */
const thirdStep = (play: RangePlay): void => {
  at(play, MAT.x, MAT.z);
  let was = false, press = -1;
  for (let n = 0; n < 6 / DT && tasks(play) === 'block'; n++) { if (play.warns && !was) press = n + 30; was = play.warns; play.step(() => ({ ...still, block: n === press })); }
};

test('the dummy shoots at somebody on the mat only in the third step, and gives time to read', () => {
  const play = start(), shots = (seconds: number): number => run(play, seconds).filter((e) => e.type === 'shoot' && e.id === 3).length;
  at(play, MAT.x, MAT.z);
  assert.equal(shots(5), 0);
  firstStep(play);
  secondStep(play);
  at(play, MAT.x, MAT.z);
  assert.deepEqual([shots(1.9), shots(0.2)], [0, 1]);
  thirdStep(play);
  play.pick(0);
  run(play, 2);
  assert.equal(tasks(play), 'again');
  assert.equal(shots(5), 0);
  play.endTraining();
  assert.ok(shots(3) > 0, 'without the training it shoots as always');
});

test('first step: running, jumping in the air and the lift pad, in any order', () => {
  const play = start();
  assert.equal(tasks(play), 'run,jump,pad');
  run(play, 1);
  assert.deepEqual(done(play), [], 'standing still is no task');
  run(play, 0.6, { moveX: 1 });
  assert.deepEqual(done(play), ['run']);
  let n = 0;
  run(play, 3, () => ({ jump: n++ % 80 === 0 }));
  assert.deepEqual(done(play), ['run'], 'two jumps from the floor are not enough');
  n = 0;
  run(play, 1, () => ({ jump: n++ % 20 === 0 }));
  assert.deepEqual(done(play), ['run', 'jump']);
  at(play, RANGE.pads![0].x, RANGE.pads![0].z);
  run(play, 0.1);
  assert.deepEqual(done(play), ['run', 'jump', 'pad']);
  assert.equal(tasks(play), 'run,jump,pad', 'the last tick stays for a moment');
  run(play, 0.6);
  assert.equal(tasks(play), 'hit,far');
});

test('second step: a near dummy, and the far one only from afar', () => {
  const play = start();
  firstStep(play);
  const far = play.match.players[FAR_ONE].pos;
  at(play, 5, -2);
  run(play, 1, { aim: above(far, 0.9), fire: true });
  assert.deepEqual([done(play), play.training!.near], [['run', 'jump', 'pad', 'hit'], true], 'from 10 m it is only a hit');
  at(play, 0, 10);
  run(play, 0.1);
  assert.equal(play.training!.near, false, 'whoever goes back has understood');
  run(play, 1.5, { aim: above(far, 1.8), fire: true });
  assert.ok(done(play).includes('far'));
  run(play, 0.6);
  assert.equal(tasks(play), 'block');
});

// Aiming higher is the wrong advice from near, and most people land there after the lift pad.
test('second step: it sends back whoever stands too near, also without a hit, and does not flicker at the line', () => {
  const play = start(), far = play.match.players[FAR_ONE].pos, near = (metres: number): boolean => { at(play, far.x, far.z + metres); run(play, DT); return play.training!.near; };
  firstStep(play);
  assert.equal(tasks(play), 'hit,far');
  assert.deepEqual([15, 19.85, 20.1, 19.85, 19.6, 19.85, 20.1].map(near), [true, true, false, false, true, true, false]);
  // The corner at the left of the back wall is hardly further away, and nobody can go back from there.
  assert.equal(near(15), true);
  at(play, -13, -10);
  run(play, 1, { moveX: -1, moveZ: -1 });
  assert.equal(play.training!.near, false, 'the corner');
  // Nobody reads to aim higher where it does not count.
  near(20.1);
  assert.equal(near(19.75), false);
  run(play, 1.5, { aim: above(far, 1.6), fire: true });
  assert.ok(done(play).includes('far'));
});

test('third step: a sign 0.4 s before each shot that can be blocked, and whoever reacts to it sends the bullet back', () => {
  const play = start();
  firstStep(play);
  secondStep(play);
  at(play, MAT.x, MAT.z);
  let warned = 0, shots = 0;
  const times: number[] = [];
  for (let n = 0; n < 4 / DT; n++) {
    const events = play.step(() => still);
    if (events.some((e) => e.type === 'shoot' && e.id === 3)) { times.push(warned); warned = 0; shots++; }
    if (play.warns) warned++;
  }
  assert.ok(shots >= 2);
  assert.ok(times.every((n) => Math.abs(n * DT - 0.4) < 0.04), `steps with the sign before each shot: ${times.join()}`);
  // While the shield loads, pressing would do nothing. It loads for 3.5 s, and a shot comes every 1.5 s.
  run(play, DT, { block: true });
  let signs = 0;
  run(play, 3, () => { signs += Number(play.warns); return {}; });
  assert.equal(signs, 0);
  thirdStep(play);
  assert.ok(done(play).includes('block'));
});

// Whoever needs 0.55 s or more never managed it with 0.4 s.
test('third step: after three late presses in a row the sign comes earlier, until somebody presses too early', () => {
  /** Stands on the mat and presses so many steps after each sign, or never. Gives how long the signs stood there: a press ends them. */
  const signs = (play: RangePlay, seconds: number, after: number): number[] => {
    const all: number[] = [], [me] = play.match.players;
    for (let n = 0, seen = -1e9, was = false; n < seconds / DT && !done(play).includes('block'); n++) {
      if (me.alive && !play.match.onMat) at(play, MAT.x, MAT.z); // back after a knock-out: three misses cost 90 health
      play.step(() => ({ ...still, block: seen === after }));
      assert.ok(!play.warns || me.blockCd <= 0, 'pressing would do nothing');
      if (play.warns && !was) { all.push(0); seen = 0; }
      if (play.warns) all[all.length - 1]++;
      seen++;
      was = play.warns;
    }
    return all;
  };
  const onMat = (): RangePlay => { const play = start(); firstStep(play); secondStep(play); at(play, MAT.x, MAT.z); return play; };
  const slow = onMat();
  assert.deepEqual(signs(slow, 20, 39), [24, 24, 24, 36]);
  assert.ok(done(slow).includes('block'), 'somebody who needs 0.65 s');
  // Whoever is quick again presses too early for the long sign, and gets the normal one back.
  const quick = onMat();
  assert.deepEqual(signs(quick, 12, 39), [24, 24, 24]);
  assert.deepEqual([signs(quick, 12, 15).length, done(quick).includes('block')], [2, true]);
  // Somebody who has only looked on has missed nothing.
  const looks = onMat();
  assert.deepEqual(signs(looks, 8, Infinity), [24, 24, 24, 24, 24]);
  assert.deepEqual([signs(looks, 3, 15).length, done(looks).includes('block')], [1, true]);
});

test('fourth step: the card pick of a match without a time limit, then a hit with the card', () => {
  const play = start(), { match } = play;
  firstStep(play);
  secondStep(play);
  thirdStep(play);
  assert.deepEqual([tasks(play), match.phase, match.picks[0].offer.length], ['pick', 'pick', 3]);
  const { clock } = match;
  run(play, 60);
  assert.deepEqual([match.phase, match.clock], ['pick', clock], 'it waits for as long as somebody reads');
  assert.ok(play.pick(1));
  run(play, 2);
  assert.deepEqual([match.phase, match.picks.length, tasks(play), play.cards.length], ['fight', 0, 'again', 1]);
  assert.ok(match.clock > clock);
  at(play, 0, 10);
  run(play, 1, { fire: true });
  run(play, 0.5);
  assert.ok(play.training!.over);
  assert.equal(play.cards.length, 1, 'whoever had no cards keeps this one');
  run(play, 3.1);
  assert.equal(play.training, null);
});

const whole = (play: RangePlay): void => { firstStep(play); secondStep(play); thirdStep(play); play.pick(0); run(play, 2); at(play, 0, 10); run(play, 1, { fire: true }); run(play, 0.6); };

test('it begins without cards, and the own ones come back: at the end, and whenever it is ended', () => {
  const own: CardId[] = ['tank', 'moon'], play = start(own);
  assert.deepEqual(play.cards, []);
  whole(play);
  assert.ok(play.training!.over);
  assert.deepEqual(play.cards, own);
  play.endTraining(); // while the praise still stands there
  assert.deepEqual([play.training, play.cards], [null, own]);

  play.train();
  play.train(); // from the start again: these are still the own ones
  firstStep(play);
  play.endTraining();
  assert.deepEqual([play.training, play.cards, play.match.phase], [null, own, 'fight']);

  for (const taken of [false, true]) {
    const other = start([]);
    firstStep(other);
    secondStep(other);
    thirdStep(other);
    if (taken) other.pick(0);
    other.endTraining();
    const { clock } = other.match;
    run(other, 1);
    assert.deepEqual([other.cards, other.match.phase, other.match.clock - clock], [[], 'fight', Math.round(1 / DT)], 'also out of the card pick');
  }
  play.endTraining(); // none runs
  assert.deepEqual(play.cards, own);
});

test('it starts at the start, also for somebody who lies there, and a knock-out does not end a step', () => {
  const play = new RangePlay(1), { match } = play, [me] = match.players;
  at(play, MAT.x, MAT.z);
  match.hurt(me, 500, v3(), null);
  play.train();
  assert.deepEqual([me.alive, me.pos.x, me.pos.z, match.bullets.length], [true, 0, 10, 0]);
  run(play, 0.6, { moveX: 1 });
  match.hurt(me, 500, v3(), null);
  run(play, 1.5);
  assert.deepEqual([me.alive, done(play)], [true, ['run']]);
});

test('what the dummies do is no task', () => {
  const play = start(), { match } = play, training = play.training!;
  const pos = v3(), dir = v3();
  training.next(match, [{ type: 'doubleJump', id: 2, pos }, { type: 'pad', id: 1, pos }, { type: 'hit', id: 0, by: 3, pos, dir, damage: 1 }, { type: 'hit', id: 1, by: null, pos, dir, damage: 1 }]);
  assert.deepEqual(done(play), []);
});
