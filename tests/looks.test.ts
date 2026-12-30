// The owner wants to see every card on the character, and more of it with every copy.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { CARD_IDS, CARDS, statsFor } from '../src/sim/cards.ts';
import type { CardId } from '../src/sim/cards.ts';
import { outfit } from '../src/view/character.ts';
import { Crowd, Piece } from '../src/view/crowd.ts';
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

test('a copied card that was just put on looks like paper and drops in, but not on the gun in the own hand', () => {
  /** Places, colours and shine of all parts of the gun with one card. time: null in the own hand. */
  const seen = (copied: boolean, time: number | null): string => {
    const crowd = new Crowd(new THREE.Scene()), out: string[] = [], w = outfit(['sniper'], statsFor(['sniper']), '#ff8a3c', new Set(copied ? ['sniper'] : []), 1, copied ? 'sniper' : null);
    crowd.put = (shape, m, color, glow, tier) => { out.push([shape, ...m.elements.map((x) => x.toFixed(3)), color.getHexString(), glow, tier].join()); };
    w.gun.updateMatrixWorld(true);
    crowd.draw(w.gun, time);
    return out.join('|');
  };
  const real = seen(false, 9);
  assert.equal(seen(true, null), real);
  assert.notEqual(seen(true, 9), real, 'no paper');
  assert.notEqual(seen(true, 1.1), seen(true, 9), 'does not drop in');
});
