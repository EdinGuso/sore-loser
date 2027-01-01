// The page that turns in Pop-up Book is short, comes from both sides in turn, is announced, and what is printed on the ground fits what stands there.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../../src/sim/arenas/arenas.ts';
import { DT } from '../../../src/sim/config.ts';
import { Boxes } from '../../../src/sim/mechanics.ts';
import { ArenaView } from '../../../src/view/arenas/arena.ts';
import { Leaf } from '../../../src/view/arenas/leaf.ts';
import { shared } from '../../../src/view/arenas/surfaces.ts';

const book = ARENAS.find((a) => a.name === 'Pop-up Book')!;

test('the page turns for about a second, after a sign, and not at all with calm effects', () => {
  for (const calm of [false, true]) {
    const view = new ArenaView(), leaf = view.group.children.find((o) => o.renderOrder === 4)!, turns: number[] = [], signs: number[] = [], alarms: [number, number][] = [];
    view.build(book);
    for (let i = 0; i < 20 / DT; i++) {
      view.follow(i, [], calm);
      const { value } = shared.page, moves = Math.abs(value) < 22.0999;
      if (leaf.visible) (moves ? turns : signs).push(i * DT);
      for (const { x } of view.alarms) alarms.push([Math.round(i * DT), Math.sign(x)]);
      assert.equal(view.kicks.length, 0);
    }
    const [first, second] = [turns.filter((t) => t < 10), turns.filter((t) => t > 10)];
    if (calm) assert.deepEqual(turns, []);
    else for (const part of [first, second]) assert.ok(part.length * DT > 0.8 && part.length * DT < 1.2, `${part.length * DT} s`);
    assert.ok(signs.every((t) => (t > 6.5 && t < 8.5) || (t > 16.5 && t < 18.5)) && signs.length * DT > 2, 'no sign before a turn');
    assert.deepEqual(alarms.map(([t]) => t), [7, 8, 17, 18]);
    assert.deepEqual(alarms.map(([, side]) => side), [1, 1, -1, -1]);
  }
});

test('the castle stands on land and the ship in the sea', () => {
  const boxes = new Boxes(), leaf = new Leaf(), top = (skin: string, clock: number): number => Math.max(...boxes.at(book, [], clock).filter((b) => b.skin === skin).map((b) => b.max.y));
  for (const [seconds, land] of [[1, true], [7, true], [11, false], [17, false], [21, true]] as const) {
    const clock = seconds / DT, castle = top('tower', clock), ship = top('sail', clock);
    leaf.follow(castle > 0 ? 0 : 1, 5, false);
    assert.ok(land ? castle > 4 && ship < 0 && shared.page.value > 21 : castle < 0 && ship > 4 && shared.page.value < -21, `after ${seconds} s: ${castle}, ${ship}`);
  }
});

test('no piece of the castle folds down where one of the sea comes up', () => {
  const [castle, sea] = [true, false].map((up) => book.boxes.filter((b) => b.move && b.move.y < 0 === up));
  assert.ok(castle.length > 20 && sea.length > 10);
  for (const a of castle) for (const b of sea) assert.ok(a.max.x <= b.min.x || a.min.x >= b.max.x || a.max.z <= b.min.z || a.min.z >= b.max.z, `${a.skin} and ${b.skin}`);
});
