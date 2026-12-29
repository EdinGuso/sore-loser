// Bug (2026-12-29, never published): Switcheroo puts whoever does not fit on top of what is in the way. In a closed room that was the outer wall,
// 27 m high, and from there people fell outside and never came back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas.ts';
import { BODY } from '../../src/sim/config.ts';
import { v3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match.ts';
import { cleanRules, teamsOf } from '../../src/sim/rules.ts';

test('who swaps with somebody at the wall of a closed room stays in the room', () => {
  let touched = 0;
  for (const team of [1, 3]) for (const size of [0.5, 1.06, 1.7, 3]) for (const [sx, sz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const m = new Match(cleanRules({ teams: teamsOf(team, team) }), 1);
    m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === 'Occupied'), phase: 'fight' });
    const walls = m.arena.boxes.filter((b) => b.skin === 'wall'), wide = Math.max(...walls.map((b) => (b.min.x < 0 && b.max.x < 0 ? -b.max.x : 0))), deep = Math.max(...walls.map((b) => (b.min.z < 0 && b.max.z < 0 ? -b.max.z : 0)));
    for (let t = -0.8; t < 0.9; t += 0.2) {
      const me = m.players[0], half = BODY.half, at = v3(sx ? sx * (wide - half) : t * wide, 0, sz ? sz * (deep - half) : t * deep);
      me.stats = { ...me.stats, size };
      if (at.x + half * size > wide || at.x - half * size < -wide || at.z + half * size > deep || at.z - half * size < -deep) touched++;
      m.moveTo(me, at);
      const r = half * size, { x, y, z } = me.pos;
      assert.ok(Math.abs(x) <= wide - r && Math.abs(z) <= deep - r && y < 6, `size ${size} from ${JSON.stringify(at)} to ${JSON.stringify(me.pos)}`);
      assert.ok(m.boxes.every((b) => x + r <= b.min.x || x - r >= b.max.x || z + r <= b.min.z || z - r >= b.max.z || y + BODY.height * size <= b.min.y || y >= b.max.y), 'in a box');
    }
  }
  assert.ok(touched > 100, 'the test never put anybody into a wall');
});
