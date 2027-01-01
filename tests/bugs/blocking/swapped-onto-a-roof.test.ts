// Bug (2026-12-30): Switcheroo put whoever did not fit into the new place on top of what was in the way. With only one Big Boy that was the roof of
// Going Up, 17 m above. And a small one who took the place of a giant at an edge had nothing below them and fell.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { BODY, MOVE } from '../../../src/sim/config.ts';
import { cos, dist, hypot, segBoxes, sin, sub, v3 } from '../../../src/sim/math.ts';
import type { Box, V3 } from '../../../src/sim/math.ts';
import { centre } from '../../../src/sim/match/match.ts';
import type { Match } from '../../../src/sim/match/match.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import { online } from '../../helpers/online.ts';
import { bullet, fight, inside, put } from '../../helpers/fight.ts';

/** Whether there is a block below somebody so large, at most so many metres. */
const ground = (m: Match, { x, y, z }: V3, size: number, deep = 0.01): boolean => {
  const h = BODY.half * size;
  return m.boxes.some(({ min, max }) => max.y < y + 0.01 && max.y > y - deep && x + h > min.x && x - h < max.x && z + h > min.z && z - h < max.z);
};

test('who blocks with Switcheroo and is a little larger than the other one stays on the ground', () => {
  let swapped = 0;
  for (const [name, at] of [['Going Up', v3(-5.25, 0, -0.62)], ['Going Up', v3(5.25, 0, 0.62)]] as const) for (let k = 0; k < 16; k++) {
    const m = fight(name, [['swap'], []]), [me, foe] = m.players;
    me.stats = { ...me.stats, size: 1.06 };
    put(m, v3(at.x + cos(k * 0.3927) * 4, at.y, at.z + sin(k * 0.3927) * 4), at);
    if (inside(m, me) || inside(m, foe) || segBoxes(centre(foe), sub(centre(me), centre(foe)), m.boxes)) continue;
    me.blockT = 0.3;
    m.bullets = [bullet(centre(foe), v3((me.pos.x - at.x) * 11, 0, (me.pos.z - at.z) * 11), { owner: 1, by: 1 })];
    for (let s = 0; s < 12; s++) m.step(m.players.map(idleCmd));
    if (!m.events.some((e) => e.type === 'effect' && e.card === 'swap')) continue;
    swapped++;
    assert.ok(dist(me.pos, at) < 0.5, `${name}: put at ${JSON.stringify(me.pos)} instead of ${JSON.stringify(at)}`);
  }
  assert.ok(swapped > 2, `only ${swapped} changed places`);
});

test('beside every block of every arena, whoever takes the place of a smaller one goes aside', () => {
  const jump = (MOVE.jump * MOVE.jump) / (2 * MOVE.gravity);
  let aside = 0;
  for (const a of ARENAS.flatMap(layouts)) {
    const m = fight(a), [me] = m.players, walls = m.boxes.filter((b) => b.max.y > MOVE.ceiling && b.min.y < 0);
    for (const { min, max, kind } of m.boxes as Box[]) for (const small of [0.35, 1]) for (const [x, z] of [[min.x, 0], [max.x, 0], [0, min.z], [0, max.z]]) {
      const r = BODY.half * small + 0.01, at = v3(x ? x + (x === min.x ? -r : r) : (min.x + max.x) / 2, min.y, z ? z + (z === min.z ? -r : r) : (min.z + max.z) / 2);
      me.stats = { ...me.stats, size: small };
      put(m, at);
      if (kind !== 'cover' || inside(m, me) || !ground(m, at, small) || walls.some((b) => segBoxes(v3(0, at.y + 0.1, 0), v3(at.x, 0, at.z), [b]))) continue;
      for (const size of [small, 1.06, 1.7, 3]) {
        me.stats = { ...me.stats, size };
        m.moveTo(me, at);
        const what = `${a.name} for ${a.fits}, ${small} to ${size}: from ${JSON.stringify(at)} to ${JSON.stringify(me.pos)}`;
        if (size === small) assert.deepEqual(me.pos, at, what);
        assert.ok(!inside(m, me), `${what}, in a block`);
        assert.ok(me.pos.y - at.y < jump, `${what}, onto a roof`);
        assert.ok(!segBoxes(v3(at.x, at.y + 0.1, at.z), v3(me.pos.x - at.x, 0, me.pos.z - at.z), walls), `${what}, out of the room`);
        assert.ok(ground(m, me.pos, size, 99), `${what}, over the edge`);
        if (hypot(me.pos.x - at.x, me.pos.z - at.z) > 0.01 && me.pos.y === at.y) aside++;
      }
    }
  }
  assert.ok(aside > 2000, `only ${aside} went aside`);
});

test('a small one in the place of a giant at an edge stands on the ground', () => {
  let edges = 0;
  for (const a of ARENAS.flatMap(layouts)) {
    const m = fight(a), [me] = m.players;
    for (const { min, max, kind } of m.boxes) for (const side of [-1, 1]) {
      if (kind !== 'floor') continue;
      const at = v3(side < 0 ? min.x - 1.4 : max.x + 1.4, max.y, (min.z + max.z) / 2);
      me.stats = { ...me.stats, size: 3 };
      put(m, at);
      if (inside(m, me) || ground(m, at, 0.5, 99)) continue;
      me.stats = { ...me.stats, size: 0.5 };
      m.moveTo(me, at);
      assert.ok(!inside(m, me) && ground(m, me.pos, 0.5) && dist(me.pos, at) < 3, `${a.name} for ${a.fits}: from ${JSON.stringify(at)} to ${JSON.stringify(me.pos)}`);
      edges++;
    }
  }
  assert.ok(edges > 100, `only ${edges}`);
});

test('a larger guest who changes places at a wall ends where the host says', () => {
  for (const delay of [3, 8]) {
    const o = online(delay), at = v3(-5.25, 0, -0.62), from = v3(-5.25, 0, 3.4);
    o.host.load({ ...o.host.save(), arenaIndex: ARENAS.findIndex((a) => a.name === 'Going Up') });
    while (o.host.phase !== 'fight') o.step();
    const give = (m: Match): void => { m.players[1].stats = { ...m.players[1].stats, size: 1.06, swap: 1 }; };
    for (let s = 0; s < 60; s++) { put(o.host, at, from); give(o.host); give(o.guest); o.step(); }
    o.host.players[1].blockT = 0.3;
    o.host.bullets = [bullet(centre(o.host.players[0]), v3(0, 0, 40))];
    let swapped = false;
    for (let s = 0; s < 60; s++) swapped = o.step().host.some((e) => e.type === 'effect' && e.card === 'swap') || swapped;
    const [a, b] = [o.host.players[1].pos, o.guest.players[1].pos];
    assert.ok(swapped, 'the test did not swap');
    assert.ok(dist(a, at) < 0.5 && dist(a, b) < 0.02, `delay ${delay}: ${JSON.stringify([a, b])}`);
  }
});
