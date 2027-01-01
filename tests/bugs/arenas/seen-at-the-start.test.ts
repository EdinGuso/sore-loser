// Bug (2026-12-30): at two against two in Occupied, two opponents began in open stalls right across from each other, with nothing between them.
// Bots hit somebody within the first second in 6 of 10 of these fights.
// Bug (2026-12-31): at two against two in Thin Ice, two opponents began in opposite corners with nothing between them. There it was 4 of 10.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BODY } from '../../../src/sim/config.ts';
import { segBoxes, sub, v3 } from '../../../src/sim/math.ts';
import type { V3 } from '../../../src/sim/math.ts';
import { eye } from '../../../src/sim/match/match.ts';
import type { Match, Player } from '../../../src/sim/match/match.ts';
import { teamsOf } from '../../../src/sim/rules.ts';
import { fight, put, step } from '../../helpers/fight.ts';

/** Whether a straight shot reaches any part of somebody. Doors are no cover: they end above the floor, and two shots break them. */
function inReach(m: Match, from: Player, { pos, stats: { size } }: Player): boolean {
  const walls = m.boxes.filter((b) => !b.glass), e = eye(from), side = [-0.98, 0, 0.98].map((k) => k * BODY.half * size);
  const parts: V3[] = side.flatMap((x) => side.flatMap((z) => [0.05, 0.5, 0.97].map((h) => v3(pos.x + x, pos.y + h * BODY.height * size, pos.z + z))));
  return parts.some((p) => !segBoxes(e, sub(p, e), walls));
}

for (const [name, sizes, teams] of [
  ['Occupied', [0.5, 1, 1.7], [[1, 1], [1, 2], [2, 2], [2, 3], [3, 3], [1, 4], [4, 4]]],
  ['Thin Ice', [0.5, 1, 1.35], [[1, 1], [1, 2], [2, 2]]], // larger ones see each other above the block in the middle
] as const) test(`nobody in ${name} is in the line of fire of an opponent when a fight begins`, () => {
  for (const [a, b] of teams) {
    const m = fight(name, [], { teams: teamsOf(a, b) }), places = new Set<string>(), pairs = new Set<string>();
    for (let n = 0; n < 24; n++) { // sides and places take turns
      for (const size of sizes) {
        for (const p of m.players) p.stats = { ...p.stats, size };
        for (const p of m.players) for (const q of m.players) if (p.team !== q.team) {
          const way = `from ${p.pos.x} | ${p.pos.z} to ${q.pos.x} | ${q.pos.z}`;
          pairs.add(way);
          assert.ok(!inReach(m, p, q), `${a} against ${b}, size ${size}: ${way}`);
        }
      }
      for (const p of m.players) { places.add(`${p.pos.x} ${p.pos.z}`); Object.assign(p, { alive: false, hp: 0 }); } // a draw, so the next fight begins without cards
      const { fight: before } = m;
      while (m.fight === before || m.phase !== 'fight') step(m, { reload: true }); // or it would wait for somebody, see nobody-plays.test.ts
    }
    assert.ok(places.size === 2 * Math.max(a, b) && pairs.size >= 2 * a * b, `only ${places.size} places and ${pairs.size} pairs at ${a} against ${b}`);
  }
});

test('the test above would notice the two who saw each other', () => {
  const m = fight('Occupied', [], { teams: teamsOf(2, 2) });
  put(m, v3(-1.8, 0, -5.5), v3(1.8, 0, 5.5));
  assert.ok(inReach(m, m.players[0], m.players[1]) && inReach(m, m.players[1], m.players[0]), 'the test does not notice two who see each other');
});
