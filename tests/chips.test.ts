// The symbols on a card must say the same as its words in src/sim/cards.ts, for every tier.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARD_IDS, CARDS } from '../src/sim/cards.ts';
import { POWER } from '../src/sim/config.ts';
import { chipsOf } from '../src/view/chips.ts';
import type { Chip } from '../src/view/chips.ts';

const numbers = (text: string): string[] => text.match(/\d+(\.\d+)?/g) ?? [];
const shown = (chips: Chip[]): string[] => chips.flatMap((c) => numbers(`${c.parts.map(([, n]) => n ?? '').join(' ')} ${c.words}`));

test('every number of a card is on its ticket, good and bad on the right side', () => {
  for (const id of CARD_IDS) {
    const card = CARDS[id], chips = chipsOf(card), side = (kind: Chip['kind']): string[] => shown(chips.filter((c) => c.kind === kind || c.kind === 'flat'));
    assert.ok(chips.length, `${id} says nothing`);
    for (const [kind, lines] of [['good', card.good], ['bad', card.bad]] as const) {
      const have = side(kind);
      for (const line of lines) for (const n of numbers(line)) assert.ok(have.includes(n), `${id}: "${line}" is not on the ticket: ${have.join(' ')}`);
    }
    const known = numbers([...card.good, ...card.bad, ...Object.values(card.plus ?? {}), POWER.coin[0]].join(' '));
    for (const n of shown(chips)) assert.ok(known.includes(n), `${id} shows ${n}, but its words do not`);
  }
});
