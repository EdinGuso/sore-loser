// Bug (2026-12-29): bots took a floor above them for one they can jump to in a slanting line, straight through its boards. In a tall shelf they jumped against
// it for ever, and the fight lasted until the energy field rose.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { Bot } from '../../../src/sim/bots/bot.ts';
import { dist, hypot, v3 } from '../../../src/sim/math.ts';
import type { Box, V3 } from '../../../src/sim/math.ts';
import { Match } from '../../../src/sim/match/match.ts';
import { Paths } from '../../../src/sim/bots/paths.ts';
import { cleanRules } from '../../../src/sim/rules.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import '../../helpers/no-intro.ts';

const floor = (from: number, to: number, top: number): Box => ({ kind: 'floor', min: v3(from, top - 0.6, -3.3), max: v3(to, top, 3.3) });
const block = (x: number, y: number, z: number): Box => ({ kind: 'cover', min: v3(x - 0.85, y, z - 0.85), max: v3(x + 0.85, y + 2.1, z + 0.85) });
/** A tall shelf of which each board covers the gaps of the one below. */
const boxes = [floor(-22, 22, -3.3), floor(-5, 5, 0), floor(-17, -9, 0), floor(9, 17, 0), floor(-13, -2, 3.3), floor(2, 13, 3.3), block(11.4, 0, -1.4), block(4.4, 3.3, -1.6)];

test('a bot in a tall shelf goes round to the board above it', () => {
  const four = (p: V3): V3[] => Array<V3>(4).fill(p);
  for (const [from, to] of [[v3(9.6, 0, 0.5), v3(-8, 3.3, 1.9)], [v3(4.4, 0, 2), v3(-8, 3.3, 1.9)]]) {
    const arenaIndex = ARENAS.push({ ...ARENAS[0], name: 'Test', boxes, pads: undefined, spawns: [four(from), four(to)] }) - 1;
    try {
      for (let seed = 1; seed <= 4; seed++) {
        const m = new Match(cleanRules({ timeLimit: 0 }), seed), bot = new Bot(seed), start = m.save(), [me] = m.players;
        m.load({ ...start, arenaIndex, phase: 'fight', players: start.players.map((p, i) => ({ ...p, pos: i ? to : from, grounded: true })) });
        let at = { ...me.pos }, since = 0;
        for (let i = 0; i < 60 * 8; i++) {
          for (const p of m.players) p.hp = 100;
          m.events = [];
          m.step([{ ...bot.think(m, 0), fire: false }, idleCmd()]);
          if (hypot(me.pos.x - at.x, me.pos.z - at.z) > 1.5 || dist(me.pos, to) < 3) { at = { ...me.pos }; since = i; }
          assert.ok(i - since < 60 * 4, `seed ${seed}: 4 s in the same place, at ${JSON.stringify(me.pos)}`);
        }
      }
    } finally { ARENAS.pop(); }
  }
});

test('no way leads straight up through a floor, but one through the gap beside it', () => {
  const boxes = [floor(-22, 22, -3.3), floor(-17, -9, 0), floor(1, 6, 0), floor(-13, -2, 3.3)], paths = new Paths({ ...ARENAS[0], boxes, pads: undefined }, 1), to = v3(-7, 3.3, 0);
  const ups = (x: number, z: number): number => {
    let at = v3(x, 0, z), n = 0;
    for (let step = paths.next(at, to); step; step = paths.next(at, to)) {
      const rise = step.floor.max.y - at.y;
      if (rise > 1) { n++; assert.ok(hypot(step.x - at.x, step.z - at.z) >= rise, `from ${JSON.stringify(at)} straight up to ${step.x}, ${step.z}`); }
      at = v3(step.x, step.floor.max.y, step.z);
    }
    return n;
  };
  for (let z = -2; z <= 2; z++) { ups(-10, z); assert.equal(ups(3, z), 1); }
});
