// Bug (2026-12-29): a third epic Scatterbrain made 125 bullets a shot. Only 140 of one player could be in the air then, so each shot pushed the last one out,
// and somebody 20 m away was hardly ever hit: 6 damage a second instead of 57 with two of them. The card said nothing about it.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atLimit, CARD_IDS, CARDS, statsFor } from '../../../src/sim/cards/cards.ts';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { GUN, POWER } from '../../../src/sim/config.ts';
import { makeRng } from '../../../src/sim/math.ts';
import { copied, makeOffer, useful } from '../../../src/sim/cards/offer.ts';

const more = CARD_IDS.filter((id) => CARDS[id].more?.pellets);

test('a card for more bullets a shot is only offered while all of them fit', () => {
  assert.deepEqual(more, ['buck', 'buck.e']);
  const seen = new Set<string>(), decks: CardId[][] = [[]];
  for (const own of decks) {
    for (const id of more) {
      const next = [...own, id].sort(), want = statsFor(own).pellets * (1 + CARDS[id].more!.pellets!);
      assert.equal(useful(own, id), want <= POWER.pelletsMost, `${id} for ${own}`);
      if (!useful(own, id) || seen.has(next.join())) continue;
      assert.equal(statsFor(next).pellets, want, 'it gives what it says');
      seen.add(next.join());
      decks.push(next);
    }
  }
  assert.deepEqual([...seen].sort(), ['buck', 'buck,buck', 'buck,buck,buck', 'buck,buck,buck,buck', 'buck,buck,buck.e', 'buck,buck.e', 'buck,buck.e,buck.e', 'buck.e', 'buck.e,buck.e', 'buck.e,buck.e,buck.e']);
});

test('the bullets of a normal gun reach the far side of an arena before later shots push them out', () => {
  const shots = Math.floor(POWER.bulletsEach / POWER.pelletsMost); // that are in the air at the same time
  assert.ok(shots * GUN.fireInterval * GUN.bulletSpeed > 35);
});

// The echoes are in the air too. With 45 bullets a shot, somebody with Echo Chamber did less damage on 20 m than without it.
test('with Echo Chamber a shot has less room, whichever card comes first', () => {
  const three: CardId[] = ['buck', 'buck', 'buck'], much: CardId[] = ['buck.e', 'buck.e', 'buck'], full: CardId[] = ['buck.e', 'buck.e', 'buck.e'];
  for (const own of [[], ['buck'], three, much] as CardId[][]) assert.ok(useful(own, 'echo'), `Echo Chamber for ${own}`);
  assert.ok(!useful(full, 'echo'), 'Echo Chamber for 125 bullets');
  assert.ok(useful(['buck.e', 'echo'], 'buck.e') && !useful(['buck.e', 'buck.e', 'echo'], 'buck.e') && useful(['buck.e', 'buck.e'], 'buck.e'));
  assert.deepEqual([much, [...much, 'echo'], three, [...three, 'echo']].map((x) => atLimit(statsFor(x as CardId[]), 'pellets')), [true, true, false, true]);
});

test('the copy of Plagiarism counts for the room that Echo Chamber leaves', () => {
  const own: CardId[] = ['buck.e', 'buck.e', 'copy'], foes: CardId[][] = [['buck.e']];
  assert.equal(copied(own, foes), 'buck.e');
  for (let seed = 1; seed <= 400; seed++) assert.ok(!makeOffer(makeRng(seed), own, foes, 3, 9).offer.includes('echo'), `seed ${seed}`);
});
