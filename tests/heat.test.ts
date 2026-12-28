import assert from 'node:assert/strict';
import { test } from 'node:test';
import { heatOf } from '../src/view/heat.ts';

const heat = (rounds: number, a: number, b: number, cards = [0, 0], fight = a + b + 1): number =>
  heatOf({ rules: { rounds, fights: 1 }, score: [a, b], fight, players: cards.map((n) => ({ cards: Array(n).fill('big') })) });

test('heat starts at 0, never falls during a match and is 1 at match point', () => {
  assert.equal(heat(5, 0, 0), 0);
  let last = 0;
  for (const [a, b] of [[1, 0], [1, 1], [2, 1], [2, 2], [3, 2]]) {
    const now = heat(5, a, b, [b, a]);
    assert.ok(now >= last && now <= 1, `${a}:${b} gives ${now} after ${last}`);
    last = now;
  }
  assert.equal(heat(5, 4, 0), 1);
  assert.equal(heat(5, 3, 3), 1);
  assert.equal(heat(1, 0, 0), 0);
  assert.equal(heat(20, 0, 0, [4, 4]), 1); // many cards from the start
  assert.ok(heat(5, 0, 0, [0, 0], 3) > 0); // draws count
});
