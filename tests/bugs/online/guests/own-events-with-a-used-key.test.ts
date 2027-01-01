// Bug (2026-12-28): a guest did not see or hear many of its own reflections, and sometimes not its first shot of a fight.
// Each happening has a key, so that it is shown only once, and different ones had the same key.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../../../../src/sim/math.ts';
import { centre } from '../../../../src/sim/match/match.ts';
import type { GameEvent } from '../../../../src/sim/match/match.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';
import { bullet, fight, step } from '../../../helpers/fight.ts';
import { online } from '../../../helpers/online.ts';

const own = (list: GameEvent[], type: 'reflect' | 'shoot'): string[] => list.flatMap((e) => (e.type === type && e.id === 1 ? [e.key] : []));
/** A fight that both sides are in, without walls between the two. */
function begin(delay: number): ReturnType<typeof online> {
  const o = online(delay);
  while (o.guest.phase !== 'fight' || o.host.phase !== 'fight') o.step();
  for (let i = 0; i < 30; i++) o.step();
  return o;
}

test('a guest sees each time that it throws the same bullet back', () => {
  for (const delay of [0, 2, 5]) {
    const o = begin(delay), [a, b] = o.host.players;
    a.pos = v3(0, 12, 0);
    b.pos = v3(0, 12, 6); // both in the air, where nothing is in the way
    const thrown: string[] = [], shown: string[] = [];
    const c = centre(a);
    o.host.bullets = [bullet(v3(c.x, c.y, c.z + 2), v3(0, 0, 20), { homing: 1 })];
    for (let i = 0; i < 90; i++) {
      for (const p of [a, b]) Object.assign(p, { vel: v3(), blockT: i < 60 ? 0.5 : 0 }); // two shields that stay up
      a.pos = v3(0, 12, 0);
      b.pos = v3(0, 12, 6);
      if (i === 60) o.host.bullets = [];
      const e = o.step();
      thrown.push(...own(e.host, 'reflect'));
      shown.push(...own(e.shown, 'reflect'));
    }
    assert.ok(thrown.length >= 3, `the guest threw it back only ${thrown.length} times`);
    assert.deepEqual(shown.slice(0, thrown.length), thrown, `delay ${delay}`); // the guest is ahead, so it guesses a few more before the bullet is taken away
    assert.equal(new Set(shown).size, shown.length, `delay ${delay}: one was shown twice`);
  }
});

test('a last shot that did not count does not hide the first one of the next fight', () => {
  let left = 0;
  for (let more = 0; more < 20; more += 3) {
    const o = begin(5), cmd = { ...idleCmd(), aim: v3(0, 40, 0), fire: true };
    let fired = 0, seen = 0;
    const steps = (n: number): void => { for (let i = 0; i < n; i++) { const e = o.step(cmd); fired += own(e.host, 'shoot').length; seen += own(e.shown, 'shoot').length; } };
    steps(20 + more);
    Object.assign(o.host, { phase: 'fightOver', phaseT: 99, winner: null }); // a draw, so the next fight begins at once
    steps(20);
    left += seen - fired;
    fired = seen = 0;
    while (o.host.phase !== 'fight') steps(1);
    steps(60);
    assert.ok(fired > 1, 'no shot in the next fight');
    assert.ok(seen >= fired, `${seen} of ${fired} shown`);
  }
  assert.ok(left > 0, 'the guest had no shot that did not count');
});

test('the bounce at which a bullet of Boomerang Tax turns around has a key of its own', () => {
  const m = fight('Shoebox', [['back', 'bounce']]), { x, y, z } = m.players[0].pos, keys: string[] = [];
  m.bullets = [bullet(v3(x, y + 0.3, z), v3(0, -1, 0), { bounces: 1, back: 1 })]; // hops on the floor
  for (let i = 0; i < 60; i++) keys.push(...step(m).flatMap((e) => (e.type === 'bounce' ? [e.key] : [])));
  assert.ok(keys.length >= 2, 'the bullet did not bounce and turn around');
  assert.equal(new Set(keys).size, keys.length, keys.join(' '));
});
