// Bug (2026-12-29): on Chessboard, a rook that slid over a hole pushed whoever was falling through it sideways into the board, and
// they came out up to 17 m away in one step. Only their head had touched it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BODY } from '../../../src/sim/config.ts';
import { dist, v3 } from '../../../src/sim/math.ts';
import { fight, inside, put, step } from '../../helpers/fight.ts';

test('who falls through a hole is not thrown away by a rook that slides over it', () => {
  for (const size of [0.6, 1, 2]) {
    let touched = 0;
    for (let i = 0; i < 400; i++) {
      const m = fight('Chessboard'), [p] = m.players;
      m.clock = 100 + (i % 80) * 2; // on its way over the hole
      p.stats = { ...p.stats, size };
      const rook = m.boxes.find((b) => b.src !== undefined && b.min.x < 0)!, half = BODY.half * size, tall = BODY.height * size;
      // Right in front of it, with the head higher than its underside.
      put(m, v3(rook.max.x + half + 0.01, rook.min.y - tall * (0.15 + 0.2 * (i % 5)), -2.7 + ((i % 7) - 3) * 0.4), v3(0, 60));
      p.grounded = false;
      if (inside(m, p)) continue;
      const from = { ...p.pos };
      step(m);
      const now = m.boxes.find((b) => b.src === rook.src)!;
      if (now.max.x <= from.x - half) continue; // it stood still
      touched++;
      assert.ok(dist(p.pos, from) < tall + 0.1, `size ${size}: from ${JSON.stringify(from)} to ${JSON.stringify(p.pos)}`);
      assert.ok(!inside(m, p), `size ${size}: inside a block at ${JSON.stringify(p.pos)}`);
    }
    assert.ok(touched > 10, `size ${size}: the rook touched somebody only ${touched} times`);
  }
});
