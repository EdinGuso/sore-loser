// Bug (2026-12-30): in Bad Neighbours, players above 227% could not leave the street any more, or only through the energy field: the rooms are too low
// for them, and the planks and the roofs too high for two jumps. slow: how many copies of Cold Feet have hit them.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { DT } from '../../../src/sim/config.ts';
import { makeRng, v3 } from '../../../src/sim/math.ts';
import { fight, step } from '../../helpers/fight.ts';

/** Runs and jumps about from the middle of the street, 10 s for each try. Returns the tries it took to stand in or on a house, without a fall. */
function tries(version: number, size: number, gravity: number, slow: number, most = 100): number {
  const layout = layouts(ARENAS.find((a) => a.name === 'Bad Neighbours')!)[version], edge = Math.min(...layout.boxes.filter((b) => b.skin === 'lawn').map((b) => Math.max(b.min.x, -b.max.x)));
  const m = fight(layout, [], { gravity }), [p, other] = m.players, rng = makeRng(1);
  p.stats = { ...p.stats, size };
  for (let n = 1; n <= most; n++) {
    let x = 0, z = 0, hop = 0;
    Object.assign(p, { pos: v3(0, 0.5), vel: v3(), hp: 1e9 });
    for (let i = 0; i < 10 / DT; i++) {
      if (i % 20 === 0) [x, z, hop] = [Math.floor(rng() * 3) - 1, Math.floor(rng() * 3) - 1, Math.floor(rng() * 3)];
      Object.assign(other, { pos: v3(0, 200), vel: v3() });
      Object.assign(p.fx, { slow, slowT: 1 });
      if (step(m, { moveX: x, moveZ: z, jump: !!hop && i % 20 === 0 }).some((e) => e.type === 'fallBounce' && e.id === 0)) break;
      assert.equal(m.phase, 'fight');
      if (p.grounded && Math.abs(p.pos.x) > edge) return n;
    }
  }
  return Infinity;
}

test('everybody gets out of the street, however large, slow or heavy', () => {
  for (const version of [0, 1]) for (const size of [1, 2.35, 2.45, 3]) for (const [gravity, slow] of [[100, 0], [120, 0], [100, 3]]) {
    assert.ok(tries(version, size, gravity, slow) < Infinity, `version ${version}, size ${size}, gravity ${gravity}, ${slow} times slowed down`);
  }
});
