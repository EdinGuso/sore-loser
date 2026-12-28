// The owner wants to see every card on the character, and more of it with every copy.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARD_IDS, CARDS, statsFor } from '../src/sim/cards.ts';
import type { CardId } from '../src/sim/cards.ts';
import { outfit } from '../src/view/character.ts';
import { Piece } from '../src/view/crowd.ts';
import { styleOf } from '../src/view/shots.ts';

/** Everything that is drawn, as text: shape, place and size of each piece. */
function drawn(cards: CardId[]): string[] {
  const w = outfit(cards, statsFor(cards), '#ff8a3c'), all: string[] = [];
  for (const g of [w.body, w.orbit, w.above, w.ground, w.hand, w.gun, ...w.feet]) {
    g.updateMatrixWorld(true);
    g.traverse((o) => { if (o instanceof Piece) all.push([o.shape, ...o.matrixWorld.elements.map((x) => x.toFixed(2)), w.eyes, w.gunScale, w.glass].join()); });
  }
  return all;
}
const differs = (a: string[], b: string[]): boolean => a.slice().sort().join('|') !== b.slice().sort().join('|');

test('every card shows on the character, and higher tiers and second copies show more', () => {
  const plain = drawn([]);
  for (const id of CARD_IDS) {
    if (id === 'box') continue; // never worn: the two cards inside take its place
    const one = drawn([id]);
    assert.ok(differs(one, plain), `${id} cannot be seen`);
    const { family, max } = CARDS[id];
    if (id !== family) assert.ok(differs(one, drawn([family])), `${id} looks like ${family}`);
    if (max > 1) assert.ok(differs(drawn([id, id]), one), `a second ${id} cannot be seen`);
  }
});

test('all cards together can be worn, and the bullets take their colours', () => {
  const all = CARD_IDS.filter((id) => id !== 'box');
  assert.ok(drawn(all).length < 1200, 'too many pieces');
  const { colors, patterns, form } = styleOf(['homing', 'chill', 'vampire'], '#ff8a3c');
  assert.deepEqual([colors.length, patterns, form], [4, ['wave', 'snow'], 'ball']);
});
