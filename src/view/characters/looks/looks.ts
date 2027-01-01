// How the cards change a character: the places on it, and the table of all looks. The looks themselves are in the files beside it, by group.
import * as THREE from 'three';
import { CARDS, TIERS, WORTH } from '../../../sim/cards/cards.ts';
import type { CardId, Family } from '../../../sim/cards/cards.ts';
import type { Player } from '../../../sim/match/match.ts';
import { Piece } from '../crowd.ts';
import type { Shape } from '../crowd.ts';
import { pairsOf } from '../../cards/pairs.ts';
import { WHITE, DARK, GOLD, sin, PI, max, min, group } from './kit.ts';
import type { Vec } from './kit.ts';
import { GUN_LOOKS } from './gun.ts';
import { BULLETS_LOOKS } from './bullets.ts';
import { HITS_LOOKS } from './hits.ts';
import { BLOCK_LOOKS } from './block.ts';
import { MOVE_LOOKS } from './move.ts';
import { BODY_LOOKS } from './body.ts';
import { LEGENDARY_LOOKS } from './legendary.ts';
export type { Vec } from './kit.ts';

/** What the moving parts need to know, new in every picture. */
export interface Now {
  p: Player; time: number; dt: number;
  speed: number; // on the ground, 0 standing to 1 running
  up: number; // speed upwards
  kick: number; // 1 right after a shot
  shield: number; // 1 right after the start of a block, then down to 0
  far: number; // distance to the nearest opponent
  way: number; // direction to that opponent, seen from the character
  hp: number; // share of the health
  followed: boolean; // the camera looks over this one's shoulder
  low: number; // how much lower the helper floats, below a roof
}

export interface Worn { n: number; level: number; form: 0 | 1 | 2; tier: number }
/** Family, copies and level of everything a player has, in the order it was picked. */
export function wornBy(cards: CardId[]): Map<Family, Worn> {
  const all = new Map<Family, Worn>();
  for (const id of cards) {
    const { family, tier } = CARDS[id], w = all.get(family) ?? { n: 0, level: 0, form: 0, tier: 0 };
    w.n++;
    w.level += WORTH[tier];
    w.form = w.level >= 6 ? 2 : w.level >= 3 ? 1 : 0;
    w.tier = max(w.tier, TIERS.indexOf(tier));
    all.set(family, w);
  }
  return all;
}
/** How much a player has collected. After four rounds usually 6 to 10. */
export const powerOf = (cards: CardId[]): number => cards.reduce((sum, id) => sum + WORTH[CARDS[id].tier], 0);

interface More { color?: THREE.ColorRepresentation; glow?: number; turn?: Vec; tier?: number; fade?: number }

const BIG = 1.25; // things on the head and on the back, so that they can be told apart from afar
const scaled = (parent: THREE.Object3D): THREE.Group => { const g = group(parent); g.scale.setScalar(BIG); return g; };

/** The places on a character where cards put something. All of them face -Z. */
export class Wearer {
  readonly body = new THREE.Group(); // its centre is the centre of the ball, which has a radius of 0.62
  readonly face = group(this.body); // turns with the view
  readonly back = group(this.body);
  readonly ground = new THREE.Group(); // under the feet
  readonly orbit = new THREE.Group(); // turns around the player
  readonly above = new THREE.Group(); // over the hats
  readonly feet = [new THREE.Group(), new THREE.Group()];
  readonly hand = new THREE.Group(); // the free one
  readonly gun = new THREE.Group();
  readonly tip = group(this.gun); // where the bullets come out
  /** How far the barrel reaches, and how thick it is. */
  length = 0.65;
  width = 0.085;
  /** Height of all hats together. */
  tower = 0;
  eyes = 1; lean = 0; jelly = 0; glass = 0; gunScale = 1;
  gunColor: string | null = null;
  readonly hats: THREE.Group[] = [];
  readonly moves: ((now: Now) => void)[] = [];
  private things = 0;
  private shoes = { level: 0, build: (_g: THREE.Group, _side: number): void => {} };
  // What the look that is being added uses when it says nothing else.
  private color = WHITE;
  private tier = 0;
  private born = -9;
  private paper = false;
  private grown = 1; // every further copy and higher tier makes all parts of a card larger

  constructor() { this.back.position.set(0, 0.02, 0); }

  add(parent: THREE.Object3D, shape: Shape, size: Vec | number, at: Vec, more: More = {}): Piece {
    const o = new Piece(shape, more.color ?? this.color);
    if (typeof size === 'number') o.scale.setScalar(size); else o.scale.set(...size);
    o.scale.multiplyScalar(this.grown);
    o.position.set(...at);
    if (more.turn) o.rotation.set(...more.turn);
    o.glow = more.glow ?? 0.12;
    o.tier = more.tier ?? (more.color ? min(this.tier, 1) : this.tier);
    if (this.paper) { o.real = { color: o.color.clone(), tier: o.tier }; o.color.lerp(new THREE.Color('#c9a878'), 0.75); o.tier = 0; }
    o.fade = more.fade ?? 1;
    o.born = this.born;
    parent.add(o);
    return o;
  }

  /** On top of all other hats. */
  hat(height: number, build: (g: THREE.Group) => void): void {
    const under = this.hats.at(-1), g = group(under ?? this.body, 0, under ? under.userData.height as number : 0.55, 0);
    g.userData.height = height * BIG;
    this.hats.push(g);
    this.tower += height * BIG;
    build(scaled(g));
  }

  /** On the back, left and right in turn. */
  pack(build: (g: THREE.Group) => void): void {
    const i = this.things++, side = i % 2 ? 1 : -1, g = group(this.back);
    g.rotation.y = side * Math.ceil(i / 2) * 0.62;
    build(scaled(group(g, 0, 0, 0.6)));
  }

  /** Only the shoes with the highest level are worn. */
  wear(level: number, build: (g: THREE.Group, side: number) => void): void { if (level > this.shoes.level) this.shoes = { level, build }; }

  /** Dresses the character. born: when the families in `fresh` drop in. paper: a card that is only copied. */
  dress(worn: Map<Family, Worn>, fresh: Set<Family>, born: number, paper: Family | null): void {
    let late = 0;
    for (const [family, w] of worn) {
      this.color = CARDS[family].color;
      this.tier = w.tier;
      this.born = fresh.has(family) ? born + 0.25 * late++ : -9;
      this.paper = family === paper;
      this.grown = 1 + 0.07 * min(6, w.level - WORTH[CARDS[family].tier]);
      LOOKS[family](this, w);
    }
    this.color = '#55406a';
    this.tier = 0;
    this.paper = false;
    this.grown = 1;
    if (pairsOf(worn).has('ice')) { this.born = fresh.has('chill') || fresh.has('glass') ? born + 0.25 * late : -9; swan(this); }
    this.born = -9;
    this.feet.forEach((g, i) => { this.shoes.build(g, i ? 1 : -1); });
  }
}

/** Ice Sculpture: a swan from a cold buffet, which melts with the health. Whoever carries it looks through it, because it stands where they aim. */
function swan(w: Wearer): void {
  const all: Piece[] = [], ice: More = { color: '#c4f4ff', glow: 0.4, tier: 1 };
  w.hat(0.66, (g) => {
    all.push(w.add(g, 'tube', [0.34, 0.05, 0.34], [0, 0.02, 0], { color: WHITE }), w.add(g, 'ring', [0.34, 0.34, 0.3], [0, 0.04, 0], { color: GOLD, glow: 0.5, turn: [PI / 2, 0, 0] }));
    const bird = group(g, 0, 0.04, 0);
    all.push(w.add(bird, 'ball', [0.17, 0.12, 0.23], [0, 0.11, 0.05], ice), w.add(bird, 'cone', [0.07, 0.17, 0.05], [0, 0.18, 0.28], { ...ice, turn: [0.9, 0, 0] }));
    for (const x of [-1, 1]) for (let i = 0; i < 3; i++) all.push(w.add(bird, 'ball', [0.035, 0.14 - i * 0.025, 0.085], [x * (0.14 + i * 0.02), 0.21 - i * 0.015, i * 0.09], { ...ice, turn: [0.6 + i * 0.25, 0, -x * 0.35] }));
    for (let i = 0; i < 9; i++) { const t = i / 8; all.push(w.add(bird, 'ball', 0.085 - 0.03 * t, [0, 0.14 + 0.42 * t, -0.13 - 0.12 * sin(t * PI * 1.25)], ice)); }
    all.push(w.add(bird, 'ball', [0.075, 0.07, 0.1], [0, 0.58, -0.1], ice), w.add(bird, 'cone', [0.035, 0.13, 0.035], [0, 0.56, -0.24], { color: '#ffb02e', glow: 0.5, turn: [-PI / 2 - 0.25, 0, 0] }));
    for (const x of [-1, 1]) all.push(w.add(bird, 'ball', 0.016, [x * 0.065, 0.6, -0.15], { color: DARK, glow: 0 }));
    w.moves.push((s) => {
      bird.scale.set(1.15 - 0.15 * s.hp, 0.35 + 0.65 * s.hp, 1.15 - 0.15 * s.hp);
      bird.rotation.z = (1 - s.hp) * 0.25;
      for (const o of all) o.fade = s.followed ? 0.5 : 1;
    });
  });
  const puddle = group(w.ground);
  for (const [x, z, r] of [[0, 0, 0.8], [0.6, 0.3, 0.42], [-0.62, -0.25, 0.46], [-0.2, 0.68, 0.36], [0.3, -0.66, 0.38]]) w.add(puddle, 'tube', [r, 0.02, r], [x, 0.03, z], { color: '#6fc4e0', glow: 0.02 });
  w.moves.push((s) => { puddle.visible = s.p.grounded; const k = 0.6 + 0.4 * (1 - s.hp); puddle.scale.set(k, 1, k); });
}

export const LOOKS: Record<Family, (w: Wearer, c: Worn) => void> = { ...GUN_LOOKS, ...BULLETS_LOOKS, ...HITS_LOOKS, ...BLOCK_LOOKS, ...MOVE_LOOKS, ...BODY_LOOKS, ...LEGENDARY_LOOKS };
