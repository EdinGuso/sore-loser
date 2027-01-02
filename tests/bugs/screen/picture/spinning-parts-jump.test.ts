import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENAS } from '../../../../src/sim/arenas/arenas.ts';
import { statsFor } from '../../../../src/sim/cards/cards.ts';
import type { CardId } from '../../../../src/sim/cards/cards.ts';
import { v3 } from '../../../../src/sim/math.ts';
import { Cat } from '../../../../src/view/arenas/cat.ts';
import { outfit } from '../../../../src/view/characters/character.ts';
import type { Now } from '../../../../src/view/characters/looks/looks.ts';

// Bug (2027-01-02): what turns or swings faster for a while, such as the drill of Through and Through after a shot, jumped to a random place in every picture of
// the change, and further the longer the page was open: the speed of now was multiplied with the whole time since the start.
const PICTURE = 1 / 60, STARTS = Array.from({ length: 20 }, (_, i) => 300 + i * 0.37); // seconds that the page has been open, several against chance

/** What changes the speed of a part, from 0 (slow) to 1 (fast). read: what moves. most: how far it may go in one picture. */
const PARTS: { cards: CardId[]; now: (fast: number) => object; read: (o: THREE.Object3D) => number; most: number }[] = [
  { cards: ['pierce'], now: (kick) => ({ kick }), read: (o) => o.rotation.z, most: 45 * PICTURE },
  { cards: ['pack'], now: (speed) => ({ speed }), read: (o) => o.position.y, most: 10 * PICTURE * 0.15 + 0.1 / 30 },
  { cards: ['back'], now: (fast) => ({ p: { grounded: fast < 0.5 } }), read: (o) => o.rotation.y, most: 12 * PICTURE * 0.25 },
  { cards: ['flyer', 'flyer'], now: (fast) => ({ p: { grounded: fast < 0.5 } }), read: (o) => o.rotation.y, most: 32 * PICTURE },
  { cards: ['parry'], now: (fast) => ({ p: { blockT: fast < 0.5 ? 0 : 0.3 } }), read: (o) => o.rotation.y, most: 30 * PICTURE },
  { cards: ['retreat'], now: (fast) => ({ p: { reloadT: fast < 0.5 ? 0 : 1 } }), read: (o) => o.rotation.y, most: 16 * PICTURE * 0.35 },
  { cards: ['reload'], now: (fast) => ({ p: { reloadT: fast < 0.5 ? 0 : 1 } }), read: (o) => o.position.z, most: 16 * PICTURE * 0.7 * 0.05 },
];

test('no part of a character jumps when it begins to move faster or slower', () => {
  for (const { cards, now, read, most } of PARTS) {
    let far = 0;
    for (const start of STARTS) {
      const w = outfit(cards, statsFor(cards), '#ff8a3c'), parts: THREE.Object3D[] = [];
      for (const g of [w.body, w.hand, w.gun]) g.traverse((o) => parts.push(o));
      let before: number[] = [];
      for (let i = 0; i < 90; i++) {
        const fast = Math.min(1, Math.max(0, i < 60 ? (i - 15) / 30 : (90 - i) / 30)), { p, ...rest } = now(fast) as Partial<Now>;
        const all = { time: start + i * PICTURE, dt: PICTURE, speed: 0, up: 0, kick: 0, shield: 0, far: 9, way: 0, hp: 1, followed: false, low: 0, ...rest, p: { stats: statsFor(cards), grounded: true, blockT: 0, reloadT: 0, ...p } } as Now;
        for (const move of w.moves) move(all);
        const places = parts.map(read);
        if (i) far = Math.max(far, ...places.map((x, k) => Math.abs(x - before[k])));
        before = places;
      }
    }
    assert.ok(far > most / 2, `${cards[0]}: only ${far} in one picture, so nothing was fast`);
    assert.ok(far < most + 1e-6, `${cards[0]}: ${far} in one picture, at most ${most}`);
  }
});

test('the tail of The Cat does not jump when she lifts her paws', () => {
  const arena = ARENAS.find((a) => a.name === 'The Cat')!;
  let far = 0;
  for (const start of STARTS) {
    const cat = new Cat(new THREE.Scene());
    cat.build(arena);
    const { tail } = cat as unknown as { tail: { bend: (points: THREE.Vector3[]) => void } };
    let end = NaN;
    tail.bend = (points) => { const { x } = points.at(-1)!; if (x !== end) far = Math.max(far, Math.abs(x - end) || 0); end = x; };
    for (let i = 0; i < 600; i++) cat.update(i, v3(), () => false, v3(0, 3, 5), start + i * PICTURE, PICTURE, false);
  }
  const most = 6 * PICTURE * 3.4;
  assert.ok(far > most / 2, `only ${far} in one picture, so she was never tense`);
  assert.ok(far < most, `${far} in one picture, at most ${most}`);
});
