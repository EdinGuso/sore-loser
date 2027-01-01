// Bug (2026-12-28): one message with 2000 cards for each player kept a guest busy for 17 seconds.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARD_IDS } from '../../../../src/sim/cards/cards.ts';
import { MAX_CARDS } from '../../../../src/sim/match/match.ts';
import { online } from '../../../helpers/online.ts';

test('a guest reads only as many cards as somebody can really have', () => {
  const o = online(0), state = structuredClone(o.host.save());
  for (const p of state.players) p.cards = Array.from({ length: 2000 }, (_, i) => CARD_IDS[i % CARD_IDS.length]);
  o.guest.load(state);
  for (const p of o.guest.players) assert.equal(p.cards.length, MAX_CARDS);
});
