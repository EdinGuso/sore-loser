// Bug (2026-12-29): two cards were offered although an important part of them did nothing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { statsFor } from '../../../src/sim/cards/cards.ts';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { useful } from '../../../src/sim/cards/offer.ts';

test('Last Word is not offered to somebody with one bullet, because there is no other one that makes it stronger', () => {
  const own: CardId[] = ['sniper', 'sniper'], few: CardId[] = [...own, 'sniper'];
  assert.deepEqual([own, few].map((x) => statsFor(x).ammo), [2, 1]);
  assert.deepEqual([own, few].map((x) => useful(x, 'last')), [true, false]);
});

test('Big Boy is not offered when its size hardly grows any more', () => {
  const big = (n: number): CardId[] => Array(n).fill('tank.e');
  assert.ok(statsFor(big(6)).size > 2.9 && statsFor(big(6)).size < 3);
  assert.deepEqual([5, 6, 7].map((n) => useful(big(n), 'tank.e')), [true, false, false]);
  assert.ok(useful(Array(8).fill('mag.r'), 'sniper'), 'two bullets less are a price, also with many of them');
});
