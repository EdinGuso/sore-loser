// Whoever pressed jump around the moment the energy field or a lift pad threw them up lost most of that speed, and fell again.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas.ts';
import { v3 } from '../../src/sim/math.ts';
import type { V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';

/** How high somebody gets who falls from here and presses jump so many steps after being thrown up, or never. */
function height(arena: string, pos: V3, by: 'fallBounce' | 'pad', press: number | null): number {
  const run = (at: number): { thrown: number; top: number } => {
    const m = new Match(cleanRules({ arenas: [arena] }), 1), [p] = m.players;
    m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === arena), phase: 'fight' });
    Object.assign(p, { pos: { ...pos }, prev: { ...pos }, vel: v3(0, -10), grounded: false, jumpsLeft: 0 });
    let thrown = -1, top = -Infinity;
    for (let i = 0; i < 150 && (thrown < 0 || p.vel.y > 0 || i < at + 2); i++) {
      const cmds = m.players.map(idleCmd);
      cmds[0].jump = i === at;
      m.events = [];
      m.step(cmds);
      if (thrown < 0 && m.events.some((e) => e.type === by && e.id === 0)) thrown = i;
      if (thrown >= 0) top = Math.max(top, p.pos.y);
    }
    assert.ok(thrown > 8, `${by} did not happen in ${arena}`);
    return { thrown, top };
  };
  const free = run(-1);
  return press === null ? free.top : run(free.thrown + press).top;
}

const pad = ARENAS.find((a) => a.name === 'Springs')!.pads![2];
for (const [name, arena, pos, by] of [
  ['the energy field', 'Shoebox', v3(30, -3), 'fallBounce'],
  ['a lift pad', 'Springs', v3(pad.x, pad.y + 3, pad.z), 'pad'],
] as const) {
  test(`pressing jump never makes the throw of ${name} lower`, () => {
    const free = height(arena, pos, by, null);
    for (const press of [-6, -3, 0, 1, 6, 12, 24, 40]) {
      const top = height(arena, pos, by, press);
      assert.ok(top > free - 0.05, `jump ${press} steps after: ${top.toFixed(1)} m instead of ${free.toFixed(1)} m`);
    }
    assert.ok(height(arena, pos, by, 48) > free + 1, 'the jump that is left still helps near the top');
  });
}
