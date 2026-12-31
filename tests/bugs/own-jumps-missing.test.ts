// Bug (2026-12-28): a guest did not hear some of its own jumps, above all the first one of a fight, and some landings.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ROUND } from '../../src/sim/config.ts';
import type { GameEvent } from '../../src/sim/match.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import { online } from '../online.ts';
import '../no-intro.ts';

ROUND.countdown = 0.5;
const DELAYS = [0, 2, 5, 9]; // steps each way
type Online = ReturnType<typeof online>;

/** Jumps once, and gives what the guest had to hear of itself and what it heard. change: what only the host knows, before each of its steps. */
function play(delay: number, press: number, change: (o: Online) => void = () => {}) {
  const o = online(delay), host: string[] = [], shown: string[] = [], at: Record<string, number> = {};
  const own = (list: GameEvent[]): string[] => list.flatMap((e) => (e.type === 'go' || ('id' in e && e.id === 1 && !('key' in e)) ? [e.type] : []));
  for (let i = 0; i < 115; i++) {
    change(o);
    const e = o.step({ ...idleCmd(), jump: i === press });
    for (const type of own(e.host)) at[type] = o.host.clock;
    host.push(...own(e.host));
    shown.push(...own(e.shown));
  }
  return { host: host.sort(), shown: shown.sort(), at };
}

test('a guest hears its first jump of a fight once, however early it comes', () => {
  for (const delay of DELAYS) {
    const first: number[] = [];
    for (let press = 10; press < 40; press++) {
      const { host, shown, at } = play(delay, press);
      if (at.jump) first.push(at.jump);
      assert.deepEqual(shown, host, `delay ${delay}, jump at step ${press}`);
    }
    assert.equal(Math.min(...first), 1, `delay ${delay}: nobody jumped in the first step of the fight`);
  }
});

for (const [name, push] of [['earlier', -3], ['later', 1.5]] as const) test(`a guest hears a landing once that comes ${name} than expected, because the host knows of a push`, () => {
  let moved = 0;
  for (const delay of DELAYS) {
    const usual = play(delay, 45).at.land;
    for (let before = 1; before < 25; before++) {
      const { host, shown, at } = play(delay, 45, (o) => { if (o.host.clock === usual - before) o.host.players[1].vel.y += push; });
      assert.deepEqual(host, ['go', 'jump', 'land'], 'the test did not jump and land once');
      assert.deepEqual(shown, host, `delay ${delay}, pushed ${before} steps before`);
      if (Math.sign(at.land - usual) === Math.sign(push)) moved++;
    }
  }
  assert.ok(moved > 40, 'the landing did not move');
});
