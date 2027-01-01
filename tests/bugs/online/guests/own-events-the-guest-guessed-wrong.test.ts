// Bug (2026-12-28): what a guest had not guessed itself it never saw, and an explosion that it had guessed at a wall came again when the host said that it hit somebody.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../../../../src/sim/math.ts';
import { centre } from '../../../../src/sim/match/match.ts';
import type { GameEvent } from '../../../../src/sim/match/match.ts';
import { bullet } from '../../../helpers/fight.ts';
import { online, sent } from '../../../helpers/online.ts';

const DELAY = 5;
/** A fight that is on, with both players high up, where nothing is in the way. */
function begin(): ReturnType<typeof online> {
  const o = online(DELAY);
  while (o.guest.phase !== 'fight' || o.host.phase !== 'fight') o.step();
  for (let i = 0; i < 30; i++) o.step();
  o.host.players.forEach((p, i) => Object.assign(p, { pos: v3(0, 12, 6 * i), vel: v3() }));
  return o;
}
/** Runs on for a while and returns the keys of the own events of this type, those of the host and those that were shown. */
function watch(o: ReturnType<typeof online>, type: GameEvent['type'], steps: number, each: () => void = () => {}, check: (e: GameEvent) => void = () => {}): string[][] {
  const host: string[] = [], shown: string[] = [];
  for (let i = 0; i < steps; i++) {
    each();
    const e = o.step();
    e.host.forEach(check);
    for (const [list, all] of [[host, e.host], [shown, e.shown]] as const) for (const x of all) if (x.type === type && 'key' in x && ('owner' in x ? x.owner : x.id) === 1) list.push(x.key);
  }
  return [host, shown];
}

test('a guest sees that it threw a bullet back which was fired right in front of it', () => {
  const o = begin(), me = o.host.players[1], c = centre(me);
  me.blockT = 0.5;
  o.host.bullets = [bullet(v3(c.x, c.y, c.z - 2.5), v3(0, 0, 60))]; // thrown back in this step, so no message ever has it on its way
  const [host, shown] = watch(o, 'reflect', 40);
  assert.equal(host.length, 1, 'the host did not throw it back once');
  assert.deepEqual(shown, host);
});

test('a guest sees its explosion once, also when it guessed a wall and the host says it hit somebody', () => {
  const o = begin(), foe = o.host.players[0], { x, y: top, z } = o.host.arena.spawns[0][0];
  o.host.bullets = [bullet(v3(x, top + 8, z), v3(0, -30, 0), { owner: 1, by: 1, blast: 2 })];
  const [host, shown] = watch(o, 'explode', 60, () => {
    const b = o.host.bullets.find(({ id }) => id === 900), late = !!b && b.pos.y < top + 0.6; // only at the last moment somebody stands there
    Object.assign(foe, { pos: late ? v3(x, top, z) : v3(0, top + 20, 0), vel: v3() });
  }, (e) => { if (e.type === 'explode') assert.ok(e.direct, 'nobody was hit'); });
  assert.equal(host.length, 1, 'it did not explode once');
  assert.deepEqual(shown, host);
});

test('a key that is none does not reach the picture, which reads the pitch of a bounce from it', () => {
  const o = begin(), hop = (key: string): GameEvent => ({ type: 'bounce', owner: 0, pos: v3(), n: v3(0, 1, 0), size: 0.1, key });
  o.gs.receive(sent({ t: 'st', g: 1, n: 0, ack: 0, s: o.host.save(), e: [hop('b1:x'), hop('b1'), hop('b1:2:0'), hop('')] }));
  assert.deepEqual(o.step().shown.flatMap((e) => (e.type === 'bounce' ? [e.key] : [])), ['b1:2:0']);
});
