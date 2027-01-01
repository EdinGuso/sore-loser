// Bug (2026-12-30): Vacuum Cleaner, Special Delivery and Clearance Sale did not give the surprise of Sore Loser with a legendary card, because a list by hand had been forgotten.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARD_IDS, CARDS } from '../../../src/sim/cards/cards.ts';
import { wornBy } from '../../../src/view/characters/looks/looks.ts';
import { pairsOf } from '../../../src/view/cards/pairs.ts';

test('Sore Loser and any legendary card are a pair, other cards are not', () => {
  assert.ok(CARD_IDS.some((id) => CARDS[id].tier === 'legendary'));
  for (const id of CARD_IDS) assert.equal(pairsOf(wornBy(['sore', id])).has('burning'), id !== 'sore' && CARDS[id].tier === 'legendary', id);
});
