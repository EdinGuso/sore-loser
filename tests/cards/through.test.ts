// Through and Through: what stops a bullet, and what it leaves at each thing that it goes through.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { flightOf } from '../../src/sim/cards/powers.ts';
import { DT, POWER } from '../../src/sim/config.ts';
import { ARENAS, layouts } from '../../src/sim/arenas/arenas.ts';
import { floor } from '../../src/sim/arenas/kit.ts';
import { add, scale, v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import { LOOK, MODE } from '../../src/sim/match/match.ts';
import type { Bullet, GameEvent, Match } from '../../src/sim/match/match.ts';
import { opens } from '../../src/sim/match/bullets.ts';
import { bullet, fight, put, step } from '../helpers/fight.ts';

const SIDES = { top: v3(0, 1), bottom: v3(0, -1), x: v3(1), z: v3(0, 0, 1) };
const middle = ({ min, max }: Box): V3 => v3((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2);
/** Everybody far above, where no bullet gets. */
function far(m: Match, steps: number): GameEvent[] {
  const all: GameEvent[] = [];
  for (let i = 0; i < steps; i++) { put(m, v3(0, 60, -5), v3(0, 60, 5)); all.push(...step(m)); }
  return all;
}
function shot(m: Match, pos: V3, vel: V3, more: Partial<Bullet> = {}): Bullet {
  const s = m.players[0].stats, b = bullet(pos, vel, { damage: s.damage, size: s.bulletSize, blast: s.blast, bounces: s.bounces, pierce: s.pierce, back: s.back, homing: s.homing, life: flightOf(s.bulletSpeed), ...more });
  m.bullets.push(b);
  return b;
}
/** A bullet half a metre before the middle of this side of a block, after so many steps with 40 m/s. */
function into(m: Match, box: Box, side: V3, steps = 1, more: Partial<Bullet> = {}): { b: Bullet; all: GameEvent[] } {
  const c = middle(box), half = scale(add(box.max, box.min, -1), 0.5), out = side.x ? half.x : side.y ? half.y : half.z;
  const b = shot(m, add(c, side, out + 0.5), scale(side, -40), more);
  return { b, all: far(m, steps) };
}
const of = (all: GameEvent[], type: string): GameEvent[] => all.filter((e) => e.type === type);
const slimes = (m: Match): Bullet[] => m.bullets.filter((b) => b.mode === MODE.stuck), kids = (m: Match): Bullet[] => m.bullets.filter((b) => b.look === LOOK.kid);
const boxOf = (m: Match, what: (b: Box) => boolean): Box => { const b = m.boxes.find(what); assert.ok(b, 'the arena has no such block any more'); return b; };

test('it goes through what stands up and through thin upper floors, but not through the ground or the walls around a room', () => {
  const tall = (b: Box): number => b.max.y - b.min.y;
  const all: [string, string, (b: Box) => boolean, [boolean, boolean, boolean, boolean]][] = [
    // from above, from below, along x, along z
    ['Domino Effect', 'a domino', (b) => b.skin === 'domino', [true, false, true, true]],
    ['Domino Effect', 'the ground', (b) => b.max.y === 0 && b.max.x - b.min.x > 8, [false, false, false, false]],
    ['Sock Drawer', 'the chest', (b) => b.skin === 'chest', [true, true, true, false]],
    ['Sock Drawer', 'an upper drawer', (b) => b.skin === 'drawer' && b.min.y > 3, [true, true, false, true]],
    ['Cheese', 'a slice', (b) => b.skin === 'slice', [true, true, false, true]],
    ['Cheese', 'the board', (b) => b.skin === 'board', [false, false, false, false]],
    ['Snack Machine', 'a rack', (b) => b.skin === 'rack', [true, true, false, false]],
    ['Hourglass', 'the rock beside the hole', (b) => b.min.y > 10 && b.max.x - b.min.x === 7, [false, false, false, false]],
    ['Hourglass', 'the glass of the bulb', (b) => b.max.y > 100, [false, false, false, false]],
    ['Occupied', 'the outer wall', (b) => b.skin === 'wall', [false, false, false, false]],
    ['Crossing', 'a crate', (b) => b.kind === 'cover', [true, true, true, true]],
    ['Glass House', 'a pane', (b) => !!b.glass && tall(b) > 1, [true, true, true, true]],
  ];
  for (const [arena, name, what, want] of all) {
    const boxes = ARENAS.find((a) => a.name === arena)!.boxes, box = boxes.find(what);
    assert.ok(box, `${arena} has no ${name} any more`);
    assert.deepEqual(Object.values(SIDES).map((n) => opens(boxes, { n, box })), want, `${arena}, ${name}`);
  }
});

test('an upper floor is open up to 2 m and closed when it is thicker', () => {
  for (const [thick, open] of [[2, true], [2.5, false]] as const) {
    const box = floor(0, 10, 0, 20, 20, thick), boxes = [floor(0, 0, 0, 60, 60, 3), box];
    assert.deepEqual([SIDES.top, SIDES.bottom].map((n) => opens(boxes, { n, box })), [open, open], `${thick} m`);
  }
});

test('a bullet that bounces off closed ground does not turn any more', () => {
  const m = fight('Domino Effect', [['pierce', 'bounce']]), { b, all } = into(m, boxOf(m, (x) => x.max.y === 0 && x.max.x - x.min.x > 8), SIDES.top, 2, { turn: { x: 0.5, y: 0, z: 0, at: 0 } });
  assert.deepEqual([of(all, 'bounce').length, b.turn], [1, null]);
});

test('the lowest floor of every arena stays closed from above, if it is no narrow thing', () => {
  let floors = 0;
  for (const a of ARENAS) for (const { boxes } of layouts(a)) {
    const low = boxes.filter((b) => b.kind === 'floor' && !b.glass && Math.min(b.max.x - b.min.x, b.max.z - b.min.z) > 6.1 && !boxes.some((o) => o.max.y <= b.min.y && o.min.x < b.max.x && o.max.x > b.min.x && o.min.z < b.max.z && o.max.z > b.min.z));
    for (const box of low) assert.ok(!opens(boxes, { n: SIDES.top, box }), `${a.name}: ${JSON.stringify(box)}`);
    floors += low.length;
  }
  assert.ok(floors > 100, `only ${floors} floors`);
});

test('a real shot does the same, also into something that moves, and is thrown back by a bouncy wall', () => {
  const on = (arena: string, what: (b: Box) => boolean, side: V3, steps: number, cards: CardId[] = ['pierce']): [boolean, number] => {
    const m = fight(arena, [cards]), { b } = into(m, boxOf(m, what), side, steps);
    return [m.bullets.includes(b), b.pierce];
  };
  assert.deepEqual(on('Domino Effect', (b) => b.skin === 'domino', SIDES.x, 4), [true, 1]);
  assert.deepEqual(on('Cheese', (b) => b.skin === 'slice', SIDES.bottom, 1), [true, 1]);
  assert.deepEqual(on('Cheese', (b) => b.skin === 'slice', SIDES.bottom, 3, []), [false, 0]);
  assert.deepEqual(on('Cheese', (b) => b.skin === 'board', SIDES.top, 3), [false, 2]);
  assert.deepEqual(on('Occupied', (b) => b.skin === 'wall', SIDES.x, 3), [false, 2]);
  assert.deepEqual(on('Last Bus', (b) => b.src !== undefined, SIDES.x, 5), [true, 1]);
  const m = fight('Lemon Jelly', [['pierce']]), { b } = into(m, boxOf(m, (x) => !!x.bouncy), SIDES.x, 2);
  assert.deepEqual([b.vel.x, b.pierce], [40, 2]);
});

test('at each thing that it goes through it leaves its blast, slime and small ones, and flies on', () => {
  const at = (...cards: CardId[]): number[] => {
    const m = fight('Domino Effect', [['pierce', ...cards]]), { b, all } = into(m, boxOf(m, (x) => x.skin === 'domino'), SIDES.x, 2);
    return [of(all, 'explode').length, slimes(m).length, kids(m).length, of(all, 'impact').length, m.bullets.includes(b) ? 1 + b.back : 0, m.bullets.length];
  };
  const { pack } = fight('Crossing', [['pack']]).players[0].stats;
  // Blasts, slimes, small ones, impacts (slime makes one too), the bullet itself (2: with Boomerang Tax, on its way out), and all bullets.
  assert.deepEqual(at(), [0, 0, 0, 1, 1, 1]);
  assert.deepEqual(at('boom'), [1, 0, 0, 0, 1, 1]);
  assert.deepEqual(at('cling'), [0, 1, 0, 1, 1, 2]);
  assert.deepEqual(at('pack'), [0, 0, pack, 1, 1, 1 + pack]);
  assert.deepEqual(at('boom', 'cling', 'pack', 'back'), [1, 1, pack, 1, 2, 2 + pack]);
  assert.deepEqual(at('boom', 'cling', 'pack', 'bounce'), [1, 1, pack, 1, 1, 3 + pack], 'the one that bounces off leaves everything, and only once');
});

test('two dominoes: each gets a blast of its own, and the one behind is weaker', () => {
  const m = fight('Domino Effect', [['pierce', 'boom']]), all: GameEvent[] = [], row = m.boxes.filter((b) => b.skin === 'domino' && b.max.z < 0), box = row[0];
  const b = shot(m, v3(box.min.x - 0.5, box.max.y - 0.5, (box.min.z + box.max.z) / 2), v3(40)), was = b.damage;
  for (let i = 0; i < 60 && b.pierce; i++) { all.push(...far(m, 1)); b.vel.y = 0; }
  const blasts = all.filter((e) => e.type === 'explode');
  assert.equal(blasts.length, 2);
  assert.equal(new Set(blasts.map((e) => e.key)).size, 2, 'a guest would show only one');
  assert.ok(Math.abs(b.damage - was * POWER.pierceDamage ** 2) < 1e-9);
});

test('a bullet that a bouncy wall has thrown back, or that flies home, has no turn any more', () => {
  const turn = { ...v3(0, 0, 0.5), at: 0 };
  const m = fight('Lemon Jelly', [['pierce']]), box = m.boxes.find((b) => b.bouncy)!;
  const b = bullet(v3(box.max.x + 0.5, (box.min.y + box.max.y) / 2, (box.min.z + box.max.z) / 2), v3(-40), { pierce: 2, turn });
  m.bullets.push(b);
  for (let i = 0; i < 2; i++) { put(m, v3(0, 60, -5), v3(0, 60, 5)); step(m); }
  assert.deepEqual([b.vel.x, b.turn], [40, null]);
  const n = fight('Crossing', [['pierce', 'back'] as CardId[]]), s = n.players[0].stats, c = bullet(v3(0, 40, 0), v3(40), { pierce: 2, back: 1, turn, life: flightOf(s.bulletSpeed) });
  n.bullets.push(c);
  for (let i = 0; i < 2 / DT && c.back !== 2; i++) { put(n, v3(0, 60, -5), v3(0, 60, 5)); step(n); }
  assert.deepEqual([c.back, c.turn], [2, null]);
});

test('with Boomerang Tax only one bullet comes home', () => {
  const m = fight('Domino Effect', [['pierce', 'back', 'cling', 'boom']]), { b } = into(m, boxOf(m, (x) => x.skin === 'domino'), SIDES.x, 2);
  let most = 0;
  for (let i = 0; i < 2 / DT; i++) { far(m, 1); most = Math.max(most, m.bullets.filter((x) => x.back === 2).length); }
  assert.equal(most, 1);
  assert.equal(b.back, 2, 'it did not turn');
  const n = fight('Domino Effect', [['pierce', 'cling', 'boom', 'pack', 'back']]), home = into(n, boxOf(n, (x) => x.skin === 'domino'), SIDES.x, 1, { back: 2 });
  assert.deepEqual([of(home.all, 'explode').length, slimes(n).length, kids(n).length], [1, 0, 0], 'on its way home it leaves only the blast');
});

test('where two blocks touch, the hidden side of the second one counts, but nothing is left inside the first', () => {
  const m = fight('Crossing', [['pierce', 'cling', 'boom', 'pack']]), crate = boxOf(m, (b) => b.kind === 'cover' && b.min.y === 0);
  const { b, all } = into(m, crate, SIDES.top, 1);
  assert.deepEqual([slimes(m).length, of(all, 'explode').length, b.pierce], [1, 1, 1]);
  const more = far(m, 8); // down to the ground below the crate
  assert.ok(!m.bullets.includes(b), 'it went through the ground');
  assert.deepEqual([slimes(m).length, of(more, 'explode').length, kids(m).filter((k) => k.pos.y < crate.max.y - 0.3 && k.pos.x > crate.min.x && k.pos.x < crate.max.x && k.pos.z > crate.min.z && k.pos.z < crate.max.z).length], [1, 0, 0]);
  const two = fight('Cheese', [['pierce', 'cling']]), slices = two.boxes.filter((x) => x.skin === 'slice'), pair = slices.flatMap((x) => slices.filter((y) => y !== x && Math.abs(y.min.z - x.max.z) < 1e-9 && y.min.y === x.min.y && y.min.x === x.min.x).map((y) => [x, y]))[0];
  assert.ok(pair, 'no two slices touch any more');
  const first = shot(two, v3(pair[0].min.x + 1, middle(pair[0]).y, pair[0].min.z - 0.5), v3(0, 0, 40));
  far(two, 7);
  assert.deepEqual([first.pierce, slimes(two).length], [0, 1]);
});
