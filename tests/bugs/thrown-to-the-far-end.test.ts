// Bugs (2026-12-29): whoever reached a little into a box was put to its far end, because the side was taken from the direction of
// their speed, and who stands still has none. Three ways into it: a ceiling with 0 to 0.1 mm of room above the head (the feet went
// into the floor), a platform that carries somebody against a wall, and a sliding block that presses a giant against the board of Slap Shot.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layoutOf } from '../../src/sim/arenas.ts';
import type { Arena } from '../../src/sim/arenas.ts';
import { BODY, DT, ROUND } from '../../src/sim/config.ts';
import { v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

const box = (x: number, y: number, z: number, w: number, h: number, d: number, kind: Box['kind'] = 'floor'): Box => ({ kind, min: v3(x - w / 2, y, z - d / 2), max: v3(x + w / 2, y + h, z + d / 2) });
const inside = (m: Match, { x, y, z }: V3, size: number): Box | undefined => {
  const h = BODY.half * size;
  return m.boxes.find((b) => x + h > b.min.x && x - h < b.max.x && z + h > b.min.z && z - h < b.max.z && y + BODY.height * size > b.min.y && y < b.max.y);
};
/** Player 0 stands at a place in this arena, the other one is high above. Fails when they ever get further in one step than they and all around them move. */
function watch(arena: Arena, size: number, at: V3, steps: number, what: string, jumps = false, clock = 0): Match {
  const m = new Match(cleanRules({ timeLimit: 0 }), 1), [me, other] = m.players;
  Object.defineProperty(m, 'arena', { value: arena });
  m.load({ ...m.save(), phase: 'countdown', phaseT: ROUND.countdown });
  m.step(m.players.map(idleCmd));
  me.stats = { ...me.stats, size };
  m.clock = clock;
  Object.assign(me, { pos: { ...at }, prev: { ...at }, vel: v3(), grounded: true });
  assert.ok(!inside(m, at, size), `${what}: starts inside a box`);
  for (let i = 0; i < steps; i++) {
    const was = { ...me.pos };
    other.pos = v3(0, 60, 0);
    m.step([{ ...idleCmd(), moveX: jumps ? 0.1 : 0, jump: jumps && i % 40 === 5 }, idleCmd()]);
    assert.ok(Math.hypot(me.pos.x - was.x, me.pos.z - was.z) < 10 * DT, `${what}, step ${i}: from ${JSON.stringify(was)} to ${JSON.stringify(me.pos)}`);
    assert.ok(me.pos.y > was.y - 0.7 && me.pos.y < was.y + 0.5, `${what}, step ${i}: from ${JSON.stringify(was)} to ${JSON.stringify(me.pos)}`);
    assert.ok(!inside(m, me.pos, size), `${what}, step ${i}: inside a box at ${JSON.stringify(me.pos)}`);
  }
  return m;
}

test('who jumps where the ceiling is just as high as they are stays there', () => {
  for (const size of [0.35, 1, 2, 3]) for (const room of [0, 0.00003, 0.0001, 0.0002, 0.01]) for (const first of [true, false]) {
    const floor = box(0, -1, 0, 30, 1, 30), roof = box(0, BODY.height * size + room, 0, 12, 1, 12), what = `size ${size}, ${room} m of room`;
    const m = watch({ ...ARENAS[0], boxes: first ? [floor, roof] : [roof, floor] }, size, v3(-1, 0, 1), 120, what, true);
    assert.ok(m.players[0].grounded && m.players[0].pos.x < 3, what);
  }
});

test('who is carried against a wall stays on their side of it', () => {
  for (const size of [0.35, 1, 3]) for (const k of ['x', 'z'] as const) for (const way of [1, -1]) for (const thick of [0.4, 6]) {
    const far = way * 9, on = box(0, -1, 0, 8, 1, 8), wall = way * (8 + thick / 2), what = `size ${size}, ${way > 0 ? '+' : '-'}${k}, wall of ${thick} m`;
    const boxes = [{ ...on, move: { x: 0, y: 0, z: 0, [k]: far, period: 8, phase: 0, rest: 0.1 } }, k === 'x' ? box(wall, 0.01, 0, thick, 6, 20, 'cover') : box(0, 0.01, wall, 20, 6, thick, 'cover')];
    const m = watch({ ...ARENAS[0], boxes }, size, v3(), 260, what), at = m.players[0].pos[k] * way; // the platform has arrived and waits there
    assert.ok(Math.abs(at - (8 - BODY.half * size)) < 0.01, `${what}: ends at ${JSON.stringify(m.players[0].pos)}`);
  }
});

test('the sliding blocks of Slap Shot leave room for the largest players', () => {
  const arena = layoutOf(ARENAS.find((a) => a.name === 'Slap Shot')!, 3), block = arena.boxes.find((b) => b.move && b.min.x < 0)!, board = arena.boxes.find((b) => b.bouncy && b.max.z < -5)!;
  for (const size of [1, 2.6, 2.7, 2.8, 3]) for (const x of [block.min.x, (block.min.x + block.max.x) / 2, block.max.x]) {
    watch(arena, size, v3(x, 0, board.max.z + BODY.half * size + 0.01), 720, `size ${size} at x ${x}`, false, 300); // the block is at the other end
  }
});
