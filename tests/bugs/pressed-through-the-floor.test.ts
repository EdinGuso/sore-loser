// Bugs (2026-12-29, never published): in Pop-up Book the bow of the ship hung 0.6 m over the page, and when it folded down, it pressed tiny players
// into the floor, which threw them up to 28 m away. And a jump in a gap exactly as high as the player left them 0.1 mm inside the floor: in Say Aaah
// the next step to the side put them outside of the closed room for good.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../src/sim/arenas.ts';
import type { Arena } from '../../src/sim/arenas.ts';
import { BODY, ROUND } from '../../src/sim/config.ts';
import { cos, hypot, sin, v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match.ts';
import type { Cmd } from '../../src/sim/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

const SIZES = [0.1, 0.2, 0.35, 0.4, 0.55, 1, 1.7, 3];
const named = (name: string): Arena => ARENAS.find((a) => a.name === name)!;
const box = (kind: Box['kind'], low: number, high: number, wide: number, more: Partial<Box> = {}): Box => ({ kind, min: v3(-wide, low, -wide), max: v3(wide, high, wide), ...more });

/** A fight in this arena, with player 0 of this size at this place and the other one far above. */
function put(arena: Arena, size: number, pos: V3, clock = 0): { m: Match; go: (mine?: Partial<Cmd>) => void } {
  const m = new Match(cleanRules({ timeLimit: 0 }), 1), [me, foe] = m.players;
  Object.defineProperty(m, 'arena', { value: arena });
  m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === arena.name), phase: 'countdown', phaseT: ROUND.countdown });
  m.step(m.players.map(idleCmd));
  assert.equal(m.phase, 'fight');
  m.clock = clock;
  me.stats = { ...me.stats, size };
  Object.assign(me, { pos: { ...pos }, prev: { ...pos }, vel: v3(), grounded: true });
  const go = (mine: Partial<Cmd> = {}): void => { Object.assign(foe, { pos: v3(0, 60, 0), vel: v3() }); me.hp = 1e9; m.step([{ ...idleCmd(), ...mine }, idleCmd()]); m.events = []; };
  return { m, go };
}

test('nobody of any size is thrown away when the ship folds down', () => {
  const arena = named('Pop-up Book');
  let tried = 0, near = 0;
  for (const size of SIZES) for (let z = -2.6; z <= 2.6; z += 0.4) for (const x of [-9.4, -8.6, -7.6, -6.6]) for (const moveX of [0, 1]) {
    const at = v3(x, 0, z), { m, go } = put(arena, size, at, 60 * 17.6), [me] = m.players, h = BODY.half * size;
    if (m.boxes.some((b) => x + h > b.min.x && x - h < b.max.x && z + h > b.min.z && z - h < b.max.z && b.max.y > 0 && b.min.y < BODY.height * size)) continue;
    tried++;
    for (let i = 0; i < 160; i++) {
      const from = { ...me.pos };
      go({ moveX });
      assert.ok(hypot(me.pos.x - from.x, me.pos.z - from.z) < 0.6 && me.pos.y > -0.01, `size ${size} from ${JSON.stringify(at)}, step ${i}: from ${JSON.stringify(from)} to ${JSON.stringify(me.pos)}`);
      if (Math.abs(me.pos.x + 7) < 1 && Math.abs(me.pos.z) < 1.3) near++;
    }
  }
  assert.ok(tried > 200 && near > 100, `${tried} tries, ${near} steps at the bow`);
});

test('what comes down pushes whoever has no room below it aside, no further than needed, and presses nobody into the floor', () => {
  for (const size of SIZES) for (const [x, z] of [[0, 0], [0.4, 0.1], [-0.2, 0.7], [0.9, -0.9]]) {
    // A block of 2 x 2 m comes down and leaves 5 cm above the floor.
    const h = BODY.half * size, tall = BODY.height * size, high = tall + 3, press = box('cover', high, high + 1.4, 1, { move: { x: 0, y: 0.05 - high, z: 0, period: 8, phase: 0, rest: 0.1 } });
    const arena = { ...ARENAS[0], pads: undefined, boxes: [box('floor', -1, 0, 9), press] }, what = `size ${size} at ${x}, ${z}`;
    const inside = (m: Match, { x, y, z }: V3): boolean => m.boxes.some((b) => x + h > b.min.x && x - h < b.max.x && z + h > b.min.z && z - h < b.max.z && y + tall > b.min.y && y < b.max.y);
    let aside = 0, down = 0;
    const { m, go } = put(arena, size, v3(x, 0, z)), [me] = m.players;
    for (let i = 0; i < 240; i++) {
      const from = { ...me.pos };
      go();
      const far = hypot(me.pos.x - from.x, me.pos.z - from.z);
      if (far) aside++;
      assert.ok(far < 1 + h - Math.max(Math.abs(x), Math.abs(z)) + 0.001, `${what}: ${far} m aside`);
      assert.ok(me.pos.y === 0 && !inside(m, me.pos), `${what}: ${JSON.stringify(me.pos)}`);
    }
    assert.equal(aside, 1, `${what}: pushed ${aside} times`);
    // In the air there is room, so they go down with it.
    const air = put(arena, size, v3(x, 0, z), 90), [you] = air.m.players, low = (): number => air.m.boxes.find((b) => b.src !== undefined)!.min.y;
    Object.assign(you, { pos: v3(x, low() - tall - 0.001, z), grounded: false });
    while (you.pos.y > 0.3) {
      const y = you.pos.y;
      air.go();
      down += Number(low() - tall < y); // it is lower than their head was
      assert.ok(you.pos.x === x && you.pos.z === z && you.pos.y < y && !inside(air.m, you.pos), `${what} in the air: ${JSON.stringify(you.pos)}`);
    }
    assert.ok(down, `${what}: the block did not touch them in the air`);
  }
});

test('a jump in a gap exactly as high as the player keeps the feet on the floor', () => {
  for (const [version, gaps] of [[0, [[2, 7.2, -8.8], [2.4, 7.2, -10.2]]], [1, [[2, 12, -11.7], [2.4, 6.6, -13.8]]]] as const) {
    const arena = layouts(named('Say Aaah'))[version], wide = Math.max(...arena.boxes.filter((b) => b.kind === 'floor').map((b) => b.max.x));
    for (const [size, x, z] of gaps) for (let k = 0; k < 8; k++) {
      const at = v3(x, 0, z), { m, go } = put(arena, size, at), [me] = m.players, h = BODY.half * size;
      const over = m.boxes.filter((b) => x + h > b.min.x && x - h < b.max.x && z + h > b.min.z && z - h < b.max.z && b.max.y > 0);
      assert.ok(Math.abs(Math.min(...over.map((b) => b.min.y)) - BODY.height * size) < 1e-9, 'the gap is not exactly as high as the player');
      for (let i = 0; i < 90; i++) {
        go({ moveX: cos(k * 0.7854), moveZ: sin(k * 0.7854), jump: i % 20 === 0 });
        assert.ok(me.pos.y >= 0 && Math.abs(me.pos.x) < wide && Math.abs(me.pos.z) < 16, `size ${size}, way ${k}, step ${i}: ${JSON.stringify(me.pos)}`);
      }
    }
  }
});
