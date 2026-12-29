// Bug (2026-12-29): whoever fell off beside a block that reaches down close to the energy field stood on top of it one step later, up to 21 m higher.
// Meant was only the rising field, which leaves no room below the platforms. Seen at the edges of Pop-up Book,
// which is 7.8 m thick, of Baguette for the largest players, and in front of Snack Machine.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../src/sim/arenas.ts';
import type { Arena } from '../../src/sim/arenas.ts';
import { BODY, DT, FALL, ROUND } from '../../src/sim/config.ts';
import { makeRng, v3 } from '../../src/sim/math.ts';
import type { V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match.ts';
import type { Player } from '../../src/sim/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

/** The first fight in this version of an arena. Player 0 has this size, the other one is high above. */
function fightIn(arena: Arena, size: number, timeLimit = 0): Match {
  const m = new Match(cleanRules({ timeLimit }), 1), [me] = m.players;
  Object.defineProperty(m, 'arena', { value: arena });
  m.load({ ...m.save(), phase: 'countdown', phaseT: ROUND.countdown });
  m.step(m.players.map(idleCmd));
  me.stats = { ...me.stats, size };
  return m;
}
const inside = (m: Match, { pos: { x, y, z }, stats: { size } }: Player, by = 0): boolean => {
  const h = BODY.half * size - by;
  return m.boxes.some((b) => x + h > b.min.x && x - h < b.max.x && z + h > b.min.z && z - h < b.max.z && y + BODY.height * size - by > b.min.y && y + by < b.max.y);
};
const step = (m: Match): boolean => { m.events = []; m.players[1].pos = v3(0, 60, 0); m.step(m.players.map(idleCmd)); return m.events.some((e) => e.type === 'fallBounce' && e.id === 0); };

/** Falls from here onto the energy field. Whether they got there. It has to cost health and to throw them up from where they are, not to put them higher. */
function falls(m: Match, from: V3, what: string): boolean {
  const [me] = m.players;
  Object.assign(me, { pos: { ...from }, vel: v3(0, -10), hp: 100, grounded: false });
  if (inside(m, me)) return false;
  for (let i = 0; i < 60; i++) {
    const { hp } = me;
    if (step(m)) {
      assert.ok(me.pos.y === FALL.y && me.vel.y === FALL.bounce, `${what}: from ${JSON.stringify(from)} to ${JSON.stringify(me.pos)}`);
      assert.ok(Math.abs(hp - me.hp - FALL.damage) < 1e-9, `${what}: costs ${hp - me.hp}`);
      return true;
    }
  }
  return false; // landed on something
}

test('whoever falls off the edge of Pop-up Book is thrown back up from the field, and comes back', () => {
  for (const arena of layouts(ARENAS.find((a) => a.name === 'Pop-up Book')!)) for (const size of [1, 1.7, 3]) for (const seconds of [0, 10]) {
    const [{ min, max }] = arena.boxes, h = BODY.half * size + 0.3, m = fightIn(arena, size), [me] = m.players;
    assert.ok(min.y < FALL.y + BODY.height * size + 1, 'the ground is not so thick any more');
    for (const [x, z] of [[min.x - h, 2], [max.x + h, -2], [-5, min.z - h], [5, max.z + h]]) {
      const what = `size ${size}, ${seconds} s`;
      m.clock = seconds / DT;
      assert.ok(falls(m, v3(x, -3.5 - 1.5 * size, z), what), `${what}: no fall at ${x}, ${z}`);
      for (let i = 0; i < 120 && !me.grounded; i++) { m.players[1].pos = v3(0, 60, 0); m.step([{ ...idleCmd(), moveX: -Math.sign(x) * Number(z ** 2 < 9), moveZ: -Math.sign(z) * Number(z ** 2 > 9) }, idleCmd()]); }
      assert.ok(me.grounded && me.pos.y >= 0, `${what}: does not come back from ${x}, ${z}, is at ${JSON.stringify(me.pos)}`);
    }
  }
});

test('a fall costs health and throws people back up in every arena', () => {
  const r = makeRng(7);
  for (const arena of ARENAS.flatMap(layouts)) {
    const wide = Math.max(...arena.boxes.map((b) => b.max.x)) + 3, deep = Math.max(...arena.boxes.map((b) => b.max.z)) + 3;
    let tested = 0;
    for (const size of [1, 1.7, 3]) for (let i = 0, m = fightIn(arena, size); i < 20; i++) tested += Number(falls(m, v3((r() * 2 - 1) * wide, -4.5 - 1.5 * size, (r() * 2 - 1) * deep), `${arena.name}, size ${size}`));
    assert.ok(tested > 5, `${arena.name}: only ${tested} falls`);
  }
});

test('the rising field still lifts everybody through what is above them, and nobody out of a room with walls', () => {
  let lifted = 0;
  for (const name of ['Occupied', 'Say Aaah', 'Snack Machine']) for (const arena of layouts(ARENAS.find((a) => a.name === name)!)) for (const size of [1, 1.7, 3]) for (const from of [...arena.spawns[0], ...arena.boxes.filter((b) => b.kind === 'floor' && b.min.y > 1).map((b) => v3(b.min.x + 2.2, 0, 0.4))]) {
    const m = fightIn(arena, size, 60), [me] = m.players, what = `${name}, size ${size}, from ${JSON.stringify(from)}`;
    Object.assign(me, { pos: { ...from }, vel: v3(), grounded: true });
    if (inside(m, me)) continue; // too large for this place
    const wide = Math.max(...arena.boxes.map((b) => b.max.x)), deep = Math.max(...arena.boxes.map((b) => b.max.z));
    const over = arena.boxes.filter((b) => b.kind === 'floor' && b.min.y > from.y + 1 && from.x > b.min.x && from.x < b.max.x && from.z > b.min.z && from.z < b.max.z);
    let bounces = 0, top = -Infinity;
    for (m.clock = (60 + from.y - FALL.y) / DT; m.fieldY < from.y + 9;) {
      me.hp = 1e9;
      bounces += Number(step(m));
      top = Math.max(top, me.pos.y);
      assert.ok(!inside(m, me, 0.01), `${what}: inside a box at ${JSON.stringify(me.pos)}`);
      if (name !== 'Snack Machine') assert.ok(Math.abs(me.pos.x) < wide && Math.abs(me.pos.z) < deep, `${what}: out of the room at ${JSON.stringify(me.pos)}`);
    }
    assert.ok(bounces > 0, `${what}: the field did not reach them`);
    for (const b of over) { assert.ok(top >= b.max.y, `${what}: stays below ${JSON.stringify(b)}`); lifted++; }
  }
  assert.ok(lifted > 5, `only ${lifted} platforms above somebody`);
});
