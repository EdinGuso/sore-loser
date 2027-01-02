// What a guest gets has to be what the host has sent.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Match } from '../../src/sim/match/match.ts';
import type { MatchState } from '../../src/sim/match/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { encode } from '../../src/sim/online/wire.ts';
import { sent } from '../helpers/online.ts';

type NetBullet = MatchState['bullets'][0];
const plain: NetBullet = { id: 1, owner: 0, by: 0, child: false, look: 0, pierce: 0, skip: -1, back: 0, mode: 0, thrown: 0, turn: null, pos: v3(1, 2, 3), vel: v3(4, 5, 6), damage: 1, size: 1, bounces: 0, homing: 0, blast: 0, life: 3 };
const empty = new Match(cleanRules({}), 1).save(), message = (bullets: NetBullet[]): object => ({ t: 'st', g: 1, n: 1, ack: 1, s: { ...empty, bullets }, e: [] });
const arrive = (bullets: NetBullet[]): NetBullet[] => (sent(message(bullets)) as { s: MatchState }).s.bullets;
const bytes = (bullets: NetBullet[]): number => (encode(message(bullets)) as Uint8Array).byteLength;

// What many bullets have in common is sent only once for all of them, see bullets in wire.ts. The type-check names a new field of a bullet that is missing here.
test('bullets that differ in only one thing do not arrive as the same', () => {
  const one: NetBullet = { id: 1, owner: 0, by: 0, child: false, look: 1, pierce: 1, skip: 1, back: 1, mode: 1, thrown: 1, turn: { ...v3(1, 2, 3), at: 1 }, pos: v3(1, 2, 3), vel: v3(4, 5, 6), damage: 1, size: 1, bounces: 1, homing: 1, blast: 1, life: 1 };
  const s = { ...empty };
  for (const k of Object.keys(one) as (keyof NetBullet)[]) {
    const x = one[k], other = { ...one, [k]: typeof x === 'number' ? x + 1 : typeof x === 'boolean' ? !x : k === 'turn' ? { ...v3(1, 2, 3), at: 2 } : v3(7, 8, 9) };
    s.bullets = [one, other, other, one];
    assert.deepEqual(sent({ t: 'st', g: 1, n: 1, ack: 1, s: { ...s }, e: [] }).s.bullets, s.bullets, k);
  }
});

// Nearly all bullets travel in a short form. What does not fit into it must not be cut off.
test('a bullet arrives as it was, in the short and in the long form', () => {
  const near = (got: number, was: number, by: number, what: string): void => assert.ok(Math.abs(got - was) <= by, `${what}: ${was} arrived as ${got}`);
  const check = (b: NetBullet, size: number, what: string): void => {
    const [x] = arrive([b]);
    for (const k of ['x', 'y', 'z'] as const) { near(x.pos[k], b.pos[k], 0.0041, `${what}, place ${k}`); near(x.vel[k], b.vel[k], 0.016, `${what}, speed ${k}`); }
    near(x.life, b.life, 0.0002, `${what}, life`);
    assert.equal(x.bounces, b.bounces, what);
    assert.equal(bytes([b, b]) - bytes([b]), size, `${what}: bytes`);
  };
  for (const s of [1, -1]) for (const k of ['x', 'y', 'z'] as const) {
    const at = (x: number): typeof plain.pos => ({ ...v3(1.2345, -2.3456, 3.4567), [k]: s * x });
    for (const [place, size] of [[0, 20], [0.0039, 20], [259.999, 20], [260, 28], [261, 28], [3999, 28]]) check({ ...plain, pos: at(place) }, size, `${k} ${s * place} m`);
    for (const [speed, size] of [[999.99, 20], [1000, 28], [1001, 28], [4000, 28]]) check({ ...plain, vel: at(speed) }, size, `${k} ${s * speed} m/s`);
  }
  for (const [bounces, size] of [[255, 20], [256, 28], [900, 28]]) check({ ...plain, bounces }, size, `${bounces} bounces`);
  for (const [life, size] of [[0, 20], [20.9999, 20], [21, 28], [60, 28], [-0.01, 28]]) check({ ...plain, life }, size, `${life} s`);
});

test('a life of whole steps stays exact', () => {
  // The step of a bounce stands in its name, and both sides have to come to the same one.
  for (let n = 0; n <= 1200; n++) assert.ok(Math.abs(arrive([{ ...plain, life: n / 60 }])[0].life - n / 60) < 1e-9, `${n} steps`);
});

test('both forms and many kinds of bullets go together in one message', () => {
  for (const kinds of [1, 127, 128, 255, 256, 400]) {
    const all = Array.from({ length: 2 * kinds }, (_, i) => ({ ...plain, id: i, damage: 1 + (i >> 1), pos: v3(i % 2 ? 300 : 30) })); // the two of a kind have different forms
    assert.deepEqual(arrive(all), all, `${kinds} kinds`);
  }
});
