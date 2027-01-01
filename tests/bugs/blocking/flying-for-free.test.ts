// Bug (2027-01-01): with cards for jumps or a quick shield, somebody could live on the energy field for nothing. The shield was ready
// again before the next touch, so every one was blocked, and hardly any shot hit them up there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { DT, FALL } from '../../../src/sim/config.ts';
import type { Match } from '../../../src/sim/match/match.ts';
import { v3 } from '../../../src/sim/math.ts';
import type { Rules } from '../../../src/sim/rules.ts';
import { fight, put, step } from '../../helpers/fight.ts';

/** Beside the arena, all jumps used as late as possible, a block right before each touch that `block` names. What each touch cost. */
function fly(cards: CardId[], touches: number, block = (_touch: number): boolean => true, rules: Partial<Rules> = {}): { m: Match; lost: number[] } {
  const m = fight('Crossing', [cards], rules), [me] = m.players, lost: number[] = [];
  put(m, v3(31, 0, 0));
  for (let i = 0; lost.length < touches; i++) {
    assert.ok(i < 3000, 'never touched the field');
    const hp = me.hp = me.stats.maxHp, late = me.pos.y + me.vel.y * 0.1 < FALL.y && me.vel.y < 0;
    me.pos.x = 31;
    if (step(m, { block: late && !me.jumpsLeft && block(lost.length), jump: late && me.jumpsLeft > 0 }).some((e) => e.type === 'fallBounce')) lost.push(hp - me.hp);
  }
  return { m, lost };
}
/** Lets player 0 drop from just above this place, and stops at the first step on which the time until the next block may run. */
function land(m: Match, x: number, y: number, z: number): void {
  const [me] = m.players;
  put(m, v3(x, y + 0.05, z));
  for (let i = 0; me.fx.fried; i++) { assert.ok(i < 20, 'did not land'); step(m); }
}

test('only one touch of the energy field is free until the player stands on something again', () => {
  for (const cards of [['jump.e'], ['guard.r', 'guard.r'], ['swap'], ['hang']] as CardId[][]) assert.deepEqual(fly(cards, 4).lost, [0, 30, 30, 30], cards.join());
});

test('paying for a touch first, or for every second one, does not give a second free one', () => {
  assert.deepEqual(fly(['jump.e'], 6, (n) => n % 2 === 1).lost, [30, 0, 30, 30, 30, 30]);
});

test('a touch without a block leaves the shield alone: it loads on in the air', () => {
  const { m } = fly([], 1, () => false), [me] = m.players;
  me.blockCd = 1;
  for (let i = 0; i < 30; i++) step(m);
  assert.ok(!me.grounded && Math.abs(me.blockCd - 0.5) < DT, String(me.blockCd));
});

test('after a blocked touch the shield stands still in the air, and loads again after one step on the ground', () => {
  const { m } = fly(['jump.e'], 1), [me] = m.players;
  while (me.blockT > 0) step(m);
  const left = me.blockCd;
  assert.ok(left > 2, String(left));
  for (let i = 0; i < 30; i++) step(m);
  assert.equal(me.blockCd, left);
  const { x, y, z } = m.arena.spawns[0][0];
  land(m, x, y, z);
  for (let i = 0; i < 10; i++) step(m, { jump: !i });
  assert.ok(!me.grounded && me.blockCd < left - 9 * DT, 'still stands still after the next jump');
});

test('a block that saves nothing does not stop the shield: falls cost nothing, or the player is a ghost', () => {
  const free = fly([], 1, undefined, { fallDamage: 0 });
  assert.equal(free.m.players[0].fx.fried, 0, 'falls cost nothing');
  const ghost = fight('Crossing'), [me] = ghost.players;
  put(ghost, v3(31, FALL.y + 0.1, 0));
  me.vel.y = -20;
  me.fx.ghost = 2;
  assert.ok(step(ghost, { block: true }).some((e) => e.type === 'fallBounce' && e.saved), 'no blocked touch');
  assert.equal(me.fx.fried, 0, 'ghost');
  // Above the time limit the field hurts also then, and a block still helps for a while.
  const late = fight('Crossing', [], { fallDamage: 0, timeLimit: 30 }), [p] = late.players;
  late.clock = Math.round(31 / DT);
  put(late, v3(31, late.fieldY + 0.1, 0));
  p.vel.y = -20;
  assert.ok(step(late, { block: true }).some((e) => e.type === 'fallBounce' && e.saved) && late.overtime > 0, 'no blocked touch in overtime');
  assert.equal(p.fx.fried, 1, 'overtime');
});

test('a lift pad is ground too', () => {
  const m = fight('Springs', [['jump.e']]), [me] = m.players, [pad] = m.arena.pads!;
  me.fx.fried = 1;
  me.blockCd = 2;
  land(m, pad.x, pad.y, pad.z);
  assert.ok(m.events.some((e) => e.type === 'pad'), 'not on the pad');
  for (let i = 0; i < 10; i++) step(m);
  assert.ok(!me.grounded && me.blockCd < 2 - 9 * DT, String(me.blockCd));
});
