// Bug (2026-12-30): the helper of Unpaid Intern floats 2.4 m above the feet, so below a low ceiling its shots began on the floor above.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { statsFor } from '../../../src/sim/cards/cards.ts';
import { BODY } from '../../../src/sim/config.ts';
import { segBoxes, sub, v3 } from '../../../src/sim/math.ts';
import type { V3 } from '../../../src/sim/math.ts';
import { centre } from '../../../src/sim/match/match.ts';
import type { Match } from '../../../src/sim/match/match.ts';
import { moonUp } from '../../../src/sim/cards/powers-bullets.ts';
import { outfit } from '../../../src/view/characters/character.ts';
import type { Now } from '../../../src/view/characters/looks/looks.ts';
import { fight, put, step } from '../../helpers/fight.ts';
import { online } from '../../helpers/online.ts';

/** Where the helper of player 0 shoots from in the next step, if it sees player 1. */
function shot(m: Match, at: V3, foe: V3, size = 1): V3 | undefined {
  const [p] = m.players;
  p.stats = { ...p.stats, size };
  p.fx.moon = 0;
  m.bullets = [];
  put(m, at, foe);
  const e = step(m).find((x) => x.type === 'effect' && x.card === 'moon');
  return e?.type === 'effect' ? e.pos : undefined;
}

test('the helper does not see or shoot anybody on the floor above', () => {
  const m = fight('Bad Neighbours', [['moon']]), at = v3(-8, 1.85, 3), roof = segBoxes(at, v3(0, 2.3, 0), m.boxes)?.box; // in a jump
  assert.ok(roof && roof.max.y < at.y + 2.3, 'no low ceiling here');
  assert.equal(shot(m, at, v3(-8, roof.max.y, 0.5)), undefined);
  const from = shot(m, at, v3(-8, 0, 0.5));
  assert.ok(from && from.y < roof.min.y, `from ${from?.y}, the ceiling is at ${roof.min.y}`);
});

test('in every arena and with every size, its shots begin below whatever is above the head', () => {
  const below = { solid: 0, glass: 0, moving: 0 };
  for (const a of ARENAS.flatMap(layouts)) {
    const m = fight(a, [['moon']]);
    for (const clock of a.boxes.some((b) => b.move) ? [100, 400, 700] : [100]) for (const size of [0.35, 1, 3]) for (const i of a.boxes.keys()) {
      m.clock = clock;
      const roof = m.boxes[i], x = (roof.min.x + roof.max.x) / 2, z = (roof.min.z + roof.max.z) / 2, floor = Math.max(...m.boxes.filter((b) => b.max.y < roof.min.y && x > b.min.x && x < b.max.x && z > b.min.z && z < b.max.z).map((b) => b.max.y));
      if (roof.min.y - floor < BODY.height * size + 0.05 || roof.min.y - floor > 2.4 * size) continue;
      for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) {
        const from = shot(m, v3(x, floor, z), v3(x + dx * size, floor, z + dz * size), size), c = centre(m.players[0]);
        if (!from) continue;
        const through = segBoxes(c, sub(from, c), m.boxes);
        assert.ok(!through, `${a.name}, size ${size}: from ${from.y}, but something begins at ${through?.box.min.y}`);
        if (segBoxes(c, v3(0, 2.4 * size, 0), m.boxes)) below[roof.glass ? 'glass' : a.boxes[i].move ? 'moving' : 'solid']++;
      }
    }
  }
  assert.ok(Math.min(...Object.values(below)) > 2, `hardly any shots below something: ${JSON.stringify(below)}`);
});

test('with nothing above the head it floats where it always did', () => {
  const m = fight('Crossing', [['moon']]);
  for (const size of [0.35, 1, 3]) {
    const from = shot(m, v3(0, 20, 0), v3(5, 20, 0), size);
    assert.equal(from?.y, m.players[0].pos.y + 2.4 * size);
  }
});

test('a guest works out the same place for the helper as the host, and sees it there', () => {
  const o = online(4), { host, guest } = o, start = host.save(), at = [v3(-8, 0, 3), v3(-8, 0, -1.6)];
  start.arenaIndex = ARENAS.findIndex((a) => a.name === 'Bad Neighbours');
  for (const p of start.players) p.cards = ['moon', 'tank', 'tank', 'tank', 'tank', 'tank', 'tank', 'tank', 'tank'];
  host.load(start);
  while (host.phase !== 'fight') o.step();
  put(host, ...at);
  const seen = [0, 0];
  for (let i = 0; i < 150; i++) for (const e of o.step().shown) {
    if (e.type !== 'effect' || e.card !== 'moon' || i < 30) continue; // the guest is where the host has put them by then
    const p = guest.players[e.id], up = moonUp(guest, p);
    assert.ok(up < 2.3, `no low ceiling above ${e.id}`);
    assert.ok(Math.abs(p.pos.y + up * p.stats.size - e.pos.y) < 0.01, `player ${e.id}: drawn at ${p.pos.y + up * p.stats.size}, shot from ${e.pos.y}`);
    seen[e.id]++;
  }
  assert.ok(Math.min(...seen) > 0, `shots: ${seen}`);
});

test('it is drawn lower by as much', () => {
  const w = outfit(['moon'], statsFor(['moon']), '#ff8a3c'), high = (low: number): number => {
    for (let i = 0; i < 9; i++) for (const move of w.moves) move({ low, dt: 1, time: 0, way: 0, p: { stats: statsFor(['moon']) } } as unknown as Now);
    return w.above.children[0].position.y;
  };
  assert.ok(Math.abs(high(0) - high(0.7) - 0.7) < 1e-9);
});
