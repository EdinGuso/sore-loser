// What a guest gets has to be what the host has sent.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Match } from '../../src/sim/match/match.ts';
import type { MatchState } from '../../src/sim/match/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { sent } from '../helpers/online.ts';

type NetBullet = MatchState['bullets'][0];

// What many bullets have in common is sent only once for all of them, see bullets in wire.ts. The type-check names a new field of a bullet that is missing here.
test('bullets that differ in only one thing do not arrive as the same', () => {
  const one: NetBullet = { id: 1, owner: 0, by: 0, child: false, look: 1, pierce: 1, skip: 1, back: 1, mode: 1, thrown: 1, turn: { ...v3(1, 2, 3), at: 1 }, pos: v3(1, 2, 3), vel: v3(4, 5, 6), damage: 1, size: 1, bounces: 1, homing: 1, blast: 1, life: 1 };
  const s = new Match(cleanRules({}), 1).save();
  for (const k of Object.keys(one) as (keyof NetBullet)[]) {
    const x = one[k], other = { ...one, [k]: typeof x === 'number' ? x + 1 : typeof x === 'boolean' ? !x : k === 'turn' ? { ...v3(1, 2, 3), at: 2 } : v3(7, 8, 9) };
    s.bullets = [one, other, other, one];
    assert.deepEqual(sent({ t: 'st', g: 1, n: 1, ack: 1, s: { ...s }, e: [] }).s.bullets, s.bullets, k);
  }
});
