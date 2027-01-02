// Bug (2026-12-29): a shot had at most 45 bullets then, and a Scatterbrain that has no room is not offered. The one that Plagiarism copies did not count. Whoever
// had 25 bullets with it was offered 5 times as many and got 25, or even 15, because the copy then had no room itself.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS, statsFor } from '../../../src/sim/cards/cards.ts';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { makeRng } from '../../../src/sim/math.ts';
import { copied, makeOffer } from '../../../src/sim/cards/offer.ts';

test('a Scatterbrain gives all of its bullets, also to somebody who copies one', () => {
  const rng = makeRng(1), after = (own: CardId[], foe: CardId[]): number => statsFor([...own, copied(own, [foe]) ?? own[0]]).pellets;
  let offered = 0, full = 0;
  for (const own of [['copy'], ['copy', 'buck'], ['copy', 'buck.e'], ['copy', 'buck', 'buck']] as CardId[][]) for (const foe of [['buck'], ['buck.e']] as CardId[][]) {
    const now = after(own, foe);
    if (now * 3 > 45) full++;
    for (let i = 0; i < 300; i++) for (const id of makeOffer(rng, own, [foe], 1, 0).offer) {
      const { pellets } = CARDS[id].more ?? {};
      if (!pellets) continue;
      offered++;
      assert.equal(after([...own, id], foe), now * (1 + pellets), `${id} for ${own} against ${foe}`);
    }
  }
  assert.ok(offered > 20 && full > 0, 'the test shows nothing');
});
