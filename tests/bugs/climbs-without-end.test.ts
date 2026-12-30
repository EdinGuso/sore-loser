// Bug (2026-12-28): Tactical Retreat with a very fast reload climbed without end, 522 m at the lowest gravity. Each reload gives
// a jump back, and nothing limited the height. With many Spring Chickens the same happened without a reload.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../src/sim/arenas.ts';
import type { CardId } from '../../src/sim/cards.ts';
import { DT, MOVE, ROUND } from '../../src/sim/config.ts';
import { Match } from '../../src/sim/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

/** Jumps again whenever it no longer rises, above the middle of Crossing, and reloads all the time. */
function climb(cards: CardId[], rules: Partial<Rules>, seconds = 20): { top: number; jumps: number } {
  const m = new Match(cleanRules({ arenas: ['Crossing'], timeLimit: 0, ...rules }), 1), start = m.save();
  start.players[0].cards = cards;
  m.load({ ...start, phase: 'reveal', phaseT: 99 });
  for (let i = 0; i < ROUND.countdown / DT + 2; i++) m.step(m.players.map(idleCmd));
  const [p] = m.players;
  Object.assign(p, { pos: v3(0, 8, 0), vel: v3() });
  if (rules.fun) assert.equal(m.gravity, 0.4);
  m.events = [];
  let top = 0;
  for (let i = 0; i < seconds / DT; i++) {
    Object.assign(p.pos, { x: 0, z: 0 });
    m.step([{ ...idleCmd(), aim: v3(0, 900, 1), jump: p.vel.y < 1, fire: true, reload: p.ammo < p.stats.ammo }, idleCmd()]);
    top = Math.max(top, p.pos.y);
  }
  return { top, jumps: m.events.filter((e) => e.type === 'doubleJump' && e.id === 0).length };
}

test('nobody climbs without end by jumping in the air', () => {
  for (const cards of [['retreat', 'reload.r', 'reload.r', 'reload.r'], ['jump.e', 'jump.e', 'jump.e', 'jump.e', 'jump.e']] as CardId[][]) {
    for (const rules of [{ fun: ['moon'] }, { gravity: 60 }, {}] as Partial<Rules>[]) {
      const { top, jumps } = climb(cards, rules);
      // The last jump right below the ceiling still goes its whole way.
      assert.ok(jumps > 5 && top > MOVE.ceiling - 3 && top < MOVE.ceiling + 26, `${cards} with ${JSON.stringify(rules)}: ${top} m, ${jumps} jumps`);
    }
  }
});

test('the ceiling is far above everything that somebody can stand on', () => {
  // Nobody can stand on the wall or the roof of a closed room: they are far above everything that anybody can reach.
  for (const { name, boxes } of ARENAS.flatMap(layouts)) for (const b of boxes) if (['wall', 'flesh', 'cheek', 'palate', 'bulb'].includes(b.skin!)) assert.ok(b.max.y > MOVE.ceiling + 90, name); else assert.ok(b.max.y + Math.max(0, b.move?.y ?? 0) < MOVE.ceiling - 8, name);
});
