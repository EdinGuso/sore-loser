// The owner wants to see every card on the character, and more of it with every copy.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { CARD_IDS, CARDS, statsFor } from '../../src/sim/cards/cards.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { POWER } from '../../src/sim/config.ts';
import { v3 } from '../../src/sim/math.ts';
import { centre, Match } from '../../src/sim/match/match.ts';
import type { Bullet } from '../../src/sim/match/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { Character, outfit } from '../../src/view/characters/character.ts';
import { Crowd, Piece } from '../../src/view/characters/crowd.ts';
import type { Now } from '../../src/view/characters/looks/looks.ts';
import { Shots, styleOf } from '../../src/view/match/shots.ts';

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

test('every Big Shot makes the gun wider, until it is very wide', () => {
  const width = (n: number): number => outfit(Array<CardId>(n).fill('big'), statsFor([]), '#ff8a3c').width;
  assert.ok(width(0) < width(1) && width(1) < width(2) && width(2) < width(5), [0, 1, 2, 5].map(width).join());
  assert.equal(width(40), width(50));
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

test('whoever is hit again and again turns white at most three times a second, but closes the eyes at every hit', () => {
  const scene = new THREE.Scene(), m = new Match(cleanRules({}), 1), c = new Character(scene, '#ff8a3c', '#4dabff', false, null), seen = c as unknown as { skin: Piece; hurtT: number };
  c.dress(m.players[0], [], 0);
  m.players[0].alive = true;
  let white = 0, shut = 0, was = false;
  for (let i = 0; i < 120; i++) {
    if (i % 6 === 0) c.hurt(); // ten hits a second, for two seconds
    c.update(m.players[0], new THREE.Vector3(), 0, 0, 1 / 60, i / 60, new THREE.Camera(), null, false);
    const now = seen.skin.glow > 1;
    if (now && !was) white++;
    was = now;
    shut += Number(seen.hurtT > 0);
  }
  assert.ok(white >= 5 && white <= 6, `${white} times white`);
  assert.equal(shut, 120);
});

test('Ice Sculpture: the swan melts with the health, and whoever carries it looks through it', () => {
  const cards: CardId[] = ['chill', 'glass'], w = outfit(cards, statsFor(cards), '#ff8a3c'), swan = w.hats.at(-1)!;
  const seen = (hp: number, followed: boolean): [number, number] => {
    for (const move of w.moves) move({ hp, followed, p: { grounded: true, stats: statsFor(cards) } } as unknown as Now);
    swan.updateMatrixWorld(true);
    return [new THREE.Box3().setFromPoints(swan.getObjectsByProperty('isObject3D', true).map((o) => o.getWorldPosition(new THREE.Vector3()))).max.y, Math.max(...swan.getObjectsByProperty('isObject3D', true).flatMap((o) => (o instanceof Piece ? [o.fade] : [])))];
  };
  const [tall, solid] = seen(1, false), [low] = seen(0.1, false), [, through] = seen(1, true);
  assert.ok(low < tall - 0.2, `${tall} to ${low}`);
  assert.deepEqual([solid, through], [1, 0.5]);
});

test('Bullet Ballet: enemy bullets near this player dance in the colour of their owner, and nothing stays when they are gone', () => {
  const m = new Match(cleanRules({}), 1), put: string[] = [], scene = new THREE.Scene();
  const shots = new Shots(scene, { calm: false, put: (_shape: string, _m: object, color: THREE.Color) => put.push(color.getHexString()) } as never, { trail: () => {} } as never);
  const wear = (cards: CardId[]): void => { m.players[0].cards = cards; m.players[0].stats = statsFor(cards); chars[0].style = styleOf(cards, '#ff8a3c'); };
  const chars = ['#ff8a3c', '#3cc4ff'].map((color) => ({ color, muzzle: new THREE.Vector3(), style: styleOf([], color) }));
  const drawn = (owner: number, away: number, inside = false, size = 0.12): string[] => {
    const { x, y, z } = centre(m.players[0]), pos = v3(x + away, y, z);
    m.bullets = [{ id: 1, owner, by: owner, pos, prev: pos, vel: v3(1), size, life: 0.1, look: 0, mode: 0, back: 0 } as Bullet];
    put.length = 0;
    shots.update(m, 1, chars as never, 0, new THREE.Vector3(x, y, z), 0, 0.01, inside);
    return [...put];
  };
  wear(['rush', 'small']);
  const team = new THREE.Color('#3cc4ff').getHexString();
  assert.ok(drawn(1, 3).includes(team));
  assert.deepEqual([drawn(1, 3, true).length > 0, drawn(1, 3, true).includes(team)], [true, false], 'in first person, head and arms hide who has fired');
  assert.equal(shots.count, 1, 'the bright middle is gone');
  assert.deepEqual([drawn(1, POWER.rushReach + 0.1), drawn(0, 3)], [[], []], 'far away, and an own one');
  // The shapes are kept for each size, but not without an end.
  const { dancers } = shots as unknown as { dancers: Map<number, unknown> };
  for (let i = 1; i <= 999; i++) drawn(1, 3, false, i / 20);
  assert.ok(dancers.size > 1 && dancers.size <= 200, `${dancers.size} sizes`);
  wear(['rush']);
  assert.deepEqual(drawn(1, 3), [], 'one card alone');
});
