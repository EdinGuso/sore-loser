// The numbers of a card in src/sim/cards/cards.ts must be on its ticket, for every tier, good ones and bad ones on the right side.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARD_IDS, CARDS } from '../../src/sim/cards/cards.ts';
import { chipsOf } from '../../src/view/cards/chips.ts';
import type { Chip } from '../../src/view/cards/chips.ts';

const LESS_IS_BETTER = ['reload', 'size', 'blockCooldown', 'field'];
/** Their numbers are not on the ticket: a switch, more spread, bullets that fly straight or home in, and recoil. */
const WORDS_ONLY = ['spread', 'gravity', 'homing', 'recoil'];
const shown = (chips: Chip[]): string[] => chips.flatMap((c) => `${c.parts.map(([, n]) => n ?? '').join(' ')} ${c.words}`.match(/\d+(\.\d+)?/g) ?? []);

test('every number of a card is on its ticket, good and bad on the right side', () => {
  for (const id of CARD_IDS) {
    const card = CARDS[id], chips = chipsOf(card);
    assert.ok(chips.length, `${id} says nothing`);
    assert.doesNotMatch(JSON.stringify(chips) + chips.map((c) => c.words).join(), /undefined|NaN|Infinity/, id);
    for (const [kind, part] of [['plus', card.plus], ['more', card.more], ['less', card.less]] as const) for (const [key, v] of Object.entries(part ?? {})) {
      const change = kind === 'less' ? v - 1 : v, side = change > 0 === !LESS_IS_BETTER.includes(key) ? 'good' : 'bad';
      if (WORDS_ONLY.includes(key) || (v === 1 && kind === 'plus' && !['bounces', 'airJumps', 'loyal'].includes(key))) continue;
      // A plus of 0.2 can be a length or a share: 0.2 m, 20%.
      const either = (key === 'pellets' ? [1 + v] : kind === 'plus' ? [Math.abs(v), Math.round(Math.abs(v) * 100)] : [Math.round(Math.abs(change) * 100)]).map(String);
      const have = shown(chips.filter((c) => c.kind === side || c.kind === 'flat'));
      assert.ok(either.some((n) => have.includes(n)), `${id}: ${key} ${either.join(' or ')} is not on the ${side} side of the ticket: ${have.join(' ')}`);
    }
  }
});
