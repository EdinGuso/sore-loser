// Bug (2026-12-29): the ways of bots only had places in the middle of a square metre. A large body fits between two blocks only beside that, so there was
// hardly any way for bots above 190% in Snack Machine and some other arenas, and their fights lasted until the energy field rose.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../src/sim/arenas.ts';
import { Bot } from '../../src/sim/bot.ts';
import { BODY, DT } from '../../src/sim/config.ts';
import { hypot, v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import { Paths } from '../../src/sim/paths.ts';
import { fight, put } from '../fight.ts';

const block = (x: number, z: number, w: number, d: number, high: number): Box => ({ kind: 'cover', min: v3(x - w / 2, 0, z - d / 2), max: v3(x + w / 2, high, z + d / 2) });
const floor: Box = { kind: 'floor', min: v3(-14, -1, -6), max: v3(14, 0, 6) };

/** The places on the way to somebody, up to the end. */
function walk(paths: Paths, from: V3, to: V3): V3[] {
  const way = [from];
  for (let step = paths.next(from, to); step; step = paths.next(way.at(-1)!, to)) {
    way.push(v3(step.x, step.floor.max.y, step.z));
    assert.ok(way.length < 90, 'the way does not end');
  }
  return way;
}
const arrives = (way: V3[], to: V3): boolean => hypot(way.at(-1)!.x - to.x, way.at(-1)!.z - to.z) < 2 && Math.abs(way.at(-1)!.y - to.y) < 0.1;

test('a large body finds the way through a gap that is just wide enough, wherever it is, and none through a smaller one', () => {
  for (const size of [1.5, 1.9, 2.4, 3]) for (let at = -1; at <= 1; at += 0.13) {
    const from = v3(-6, 0, 0), to = v3(6, 0, 0);
    for (const [more, open] of [[0.06, true], [-0.06, false]] as const) {
      const gap = size * 2 * BODY.half + more, wall = [block(0, at - gap / 2 - 10, 1, 20, 9), block(0, at + gap / 2 + 10, 1, 20, 9)];
      assert.equal(arrives(walk(new Paths({ ...ARENAS[0], boxes: [floor, ...wall], pads: undefined }, size), from, to), to), open, `size ${size}, a gap of ${gap.toFixed(2)} m at ${at.toFixed(2)}`);
    }
  }
});

test('there are ways in Snack Machine and Overpacked for bots of 190 and 240%', () => {
  for (const name of ['Snack Machine', 'Overpacked']) for (const size of [1.9, 2.4]) for (const a of layouts(ARENAS.find((b) => b.name === name)!)) {
    const paths = new Paths(a, size), [[one], [two]] = a.spawns;
    assert.ok(arrives(walk(paths, one, two), two), `${name} for ${a.fits}, size ${size}`);
  }
});

test('large bots meet in Snack Machine', () => {
  for (const size of [1.9, 2.4]) for (let seed = 1; seed <= 8; seed++) {
    const m = fight('Snack Machine'), bots = [new Bot(seed), new Bot(seed + 50)];
    for (const p of m.players) p.stats = { ...p.stats, size };
    put(m, ...m.arena.spawns.map(([a]) => a));
    while (m.phase === 'fight') {
      assert.ok(m.clock * DT < 60, `size ${size}, seed ${seed}: no end`);
      m.step(bots.map((b, id) => b.think(m, id)));
      m.events = [];
      assert.equal(m.players[0].stats.size, size);
    }
  }
});

test('a large body that does not fit on the middle of a lift pad goes to where it still stands on the pad', () => {
  // Bad Neighbours: a gnome beside the pad in the garden. The way led to the rim, where the pad does not throw anybody up.
  const yard = v3(12, 0, -1.4), roof = v3(7, 8, 0), [arena] = layouts(ARENAS.find((a) => a.name === 'Bad Neighbours')!), paths = new Paths(arena, 2.4);
  let step = paths.next(yard, roof);
  for (let i = 0; step && step.how !== 'pad' && i < 20; i++) step = paths.next(v3(step.x, step.floor.max.y, step.z), roof);
  assert.ok(step?.pad, 'the way to the roof has no pad');
  const pads = arena.pads!.filter((p) => Math.abs(p.x - step.pad!.x) < p.w / 2 - 0.04 && Math.abs(p.z - step.pad!.z) < p.d / 2 - 0.04);
  assert.equal(pads.length, 1, `it goes to ${step.pad.x}, ${step.pad.z}`);
});
