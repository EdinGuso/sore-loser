// Bug (2026-12-31): everything that starts or stops to move gives sparks like a machine. In The Wave that were 56 times a second from the bodies of the fans, so many that they
// took the place of other effects, and also with calm effects.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layoutOf } from '../../../src/sim/arenas/arenas.ts';
import { ArenaView } from '../../../src/view/arenas/arena.ts';

test('machines give sparks when they start or stop, people and animals do not', () => {
  /** How many things start or stop in 10 seconds, and from how many places dust comes. */
  const run = (name: string): number[] => {
    const view = new ArenaView();
    let sparks = 0, dust = 0;
    view.build(layoutOf(ARENAS.find((a) => a.name === name)!, 4));
    for (let clock = 0; clock < 600; clock++) { view.follow(clock, []); sparks += view.kicks.length; dust += view.wakes.length; }
    return [sparks, dust];
  };
  for (const name of ['The Wave', 'Flamingo Crossing']) assert.deepEqual(run(name), [0, 0], name);
  assert.ok(run('Pistons').every((n) => n > 50));
});
