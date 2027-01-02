// Bug (2026-12-28): Tactical Retreat with a very fast reload climbed without end, 522 m at the lowest gravity. Each reload gave
// a jump back, and nothing limited the height. With many Spring Chickens the same happened without a reload. Since 2027-01-02 a
// reload gives no jump at all, so nobody stays in the air with it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { DT, MOVE } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import type { Rules } from '../../../src/sim/rules.ts';
import { fight, put, step } from '../../helpers/fight.ts';

const worlds: Partial<Rules>[] = [{ fun: ['moon'] }, { gravity: 60 }, {}];

/** Jumps again whenever it no longer rises, above the middle of Crossing, and reloads all the time. most: jumps in the air without landing. */
function climb(cards: CardId[], rules: Partial<Rules>, seconds = 20): { top: number; jumps: number; reloads: number; most: number } {
  const m = fight('Crossing', [cards], rules), [p] = m.players;
  put(m, v3(0, 8));
  if (rules.fun) assert.equal(m.gravity, 0.4);
  let top = 0, jumps = 0, reloads = 0, row = 0, most = 0;
  for (let i = 0; i < seconds / DT; i++) {
    Object.assign(p.pos, { x: 0, z: 0 });
    const was = jumps;
    for (const e of step(m, { aim: v3(0, 900, 1), jump: p.vel.y < 1, fire: true, reload: p.ammo < p.stats.ammo })) if ('id' in e && e.id === 0) { jumps += Number(e.type === 'doubleJump'); reloads += Number(e.type === 'reload'); }
    row = p.grounded || p.pos.y < 0 ? 0 : row + jumps - was;
    most = Math.max(most, row);
    top = Math.max(top, p.pos.y);
  }
  return { top, jumps, reloads, most };
}

test('nobody climbs without end by jumping in the air', () => {
  const cards: CardId[] = ['jump.e', 'jump.e', 'jump.e', 'jump.e', 'jump.e'];
  for (const rules of worlds) {
    const { top, jumps } = climb(cards, rules);
    // The last jump right below the ceiling still goes its whole way.
    assert.ok(jumps > 5 && top > MOVE.ceiling - 3 && top < MOVE.ceiling + 26, `${cards} with ${JSON.stringify(rules)}: ${top} m, ${jumps} jumps`);
  }
});

test('a reload gives no jump, whatever one has of Tactical Retreat and fast reloads', () => {
  for (const cards of [['retreat', 'reload.r', 'reload.r', 'reload.r'], ['retreat', 'retreat'], ['retreat', 'one', 'rapid.e', 'reload.r']] as CardId[][]) for (const rules of worlds) {
    const { most, reloads } = climb(cards, rules);
    assert.ok(reloads > 5, `${cards}: only ${reloads} reloads`);
    assert.equal(most, 1, `${cards} with ${JSON.stringify(rules)}: more than the one in the air that everybody has`);
  }
});

test('the ceiling is far above everything that somebody can stand on', () => {
  // Nobody can stand on the wall or the roof of a closed room: they are far above everything that anybody can reach.
  for (const { name, boxes } of ARENAS.flatMap(layouts)) for (const b of boxes) if (['wall', 'flesh', 'cheek', 'palate', 'bulb'].includes(b.skin!)) assert.ok(b.max.y > MOVE.ceiling + 90, name); else assert.ok(b.max.y + Math.max(0, b.move?.y ?? 0) < MOVE.ceiling - 8, name);
});
