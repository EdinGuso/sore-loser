// Bug (2026-12-29): whoever stood still on something that slides, and was carried against a wall, was on the other side of the wall in the next step. The
// drawers of Sock Drawer threw people 6 to 8 m through the chest.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas.ts';
import { BODY } from '../../src/sim/config.ts';
import { v3 } from '../../src/sim/math.ts';
import type { Box } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

test('whoever is carried against a wall stops in front of it, in all directions and sizes', () => {
  for (const k of ['x', 'z'] as const) for (const way of [1, -1]) for (const size of [0.5, 1, 1.5, 3]) {
    const at = (a: number, b: number, low: number, high: number, wide: number): Pick<Box, 'min' | 'max'> => ({ min: k === 'x' ? v3(a, low, -wide) : v3(-wide, low, a), max: k === 'x' ? v3(b, high, wide) : v3(wide, high, b) });
    // The board slides 8 m, below a wall that is 4 m thick.
    const slides: Box = { ...at(-3, 3, 1, 2, 2), kind: 'floor', move: { x: k === 'x' ? way * 8 : 0, y: 0, z: k === 'z' ? way * 8 : 0, period: 10, phase: 0, rest: 0.1 } }, wall: Box = { ...at(way > 0 ? 4 : -8, way > 0 ? 8 : -4, 2.1, 12, 3), kind: 'cover' };
    const m = new Match(cleanRules({ timeLimit: 0 }), 1), s = m.save(), [me] = m.players;
    Object.defineProperty(m, 'arena', { value: { ...ARENAS[0], pads: undefined, boxes: [{ ...at(-20, 20, -1, 0, 20), kind: 'floor' }, slides, wall] } });
    m.load({ ...s, phase: 'fight' });
    me.stats = { ...me.stats, size };
    Object.assign(me, { pos: v3(0, 2, 0), vel: v3(), grounded: true });
    m.players[1].pos = v3(0, 60, 0);
    let held = false;
    for (let i = 0; i < 60 * 5; i++) {
      const before = me.pos[k];
      m.players[1].pos = v3(0, 60, 0);
      m.step(m.players.map(idleCmd));
      assert.ok(Math.abs(me.pos[k] - before) < 0.1, `${k}, size ${size}: ${before} to ${me.pos[k]} in one step`);
      held ||= Math.abs(way * me.pos[k] - (4 - BODY.half * size)) < 0.01;
    }
    assert.ok(held, `${k}, size ${size}: never came to the wall, at ${JSON.stringify(me.pos)}`);
  }
});
