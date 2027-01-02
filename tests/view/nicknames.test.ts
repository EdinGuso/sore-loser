// The nicknames at the end of a match. Everybody gets one, and everybody another one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARD_IDS } from '../../src/sim/cards/cards.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { PAIRS } from '../../src/view/cards/pairs.ts';
import { nicknames } from '../../src/view/menus/nicknames.ts';
import { NAMES } from '../../src/words/tr-names.ts';

const one = (...cards: CardId[]): string => nicknames([cards])[0];

test('first a pair, then the card somebody has most of, then its group', () => {
  assert.equal(one('big', 'boom', 'bounce'), 'Popcorn Machine');
  assert.equal(one('sore', 'piano'), 'Ghost With a Lawyer');
  assert.equal(one('big', 'mag', 'mag'), 'Hamster Cheeks', 'two copies count more than one');
  assert.equal(one('mag', 'mag', 'big.e'), 'Meatball Cannon', 'an epic one counts three');
  assert.equal(one('big', 'mag'), 'Meatball Cannon', 'the first one, when they count the same');
  assert.equal(one('shove', 'big'), 'Grumpy Doorman', 'Do Not Disturb has no name of its own');
  assert.equal(one('big', 'copy'), 'Sad Photocopier', 'what Plagiarism copies does not count');
});

test('of two same ones, the second gets the next best', () => {
  assert.deepEqual(nicknames([['boom', 'bounce'], ['boom', 'bounce'], ['boom', 'bounce'], ['boom', 'bounce']]), ['Popcorn Machine', 'Fireworks Salesman', 'Gumball Machine', 'Escaped Pinball']);
});

test('everybody gets one and no two the same, also eight people without cards', () => {
  const eight = (cards: CardId[]): CardId[][] => Array.from({ length: 8 }, () => cards);
  for (const cards of [[], ...CARD_IDS.map((id) => [id]), ...Object.values(PAIRS).map(([, a, b]) => [a, b || 'piano'] as CardId[])]) {
    const all = nicknames(eight(cards));
    assert.ok(all.every(Boolean) && new Set(all).size === 8, cards.join());
  }
});

test('every one is short and there once in each language', () => {
  for (const list of [Object.keys(NAMES), Object.values(NAMES)]) {
    assert.equal(new Set(list).size, list.length);
    assert.deepEqual(list.filter((x) => x.length > 20), []);
  }
});
