import * as THREE from 'three';
import { CARDS, TIERS, WORTH } from '../../../sim/cards/cards.ts';
import type { CardId, Family } from '../../../sim/cards/cards.ts';
import type { Player } from '../../../sim/match/match.ts';
import { POWER } from '../../../sim/config.ts';
import { beforeVacuum } from '../../../sim/cards/powers.ts';
import { Piece } from '../crowd.ts';
import type { Shape } from '../crowd.ts';
import { pairsOf } from '../../cards/pairs.ts';

/*
 * What every card does to the character. Each one has its own place, so that all of them can be worn together:
 * hats pile up, things on the back fan out, the gun gets longer and thicker, and of the feet the highest level wins.
 * Level: 1 for each common card of a family, 2 rare, 3 epic, 5 legendary. A part has three forms, from level 1, 3 and 6.
 */

export type Vec = [number, number, number];
const WHITE = '#f4efff', DARK = '#1b1526', METAL = '#4a4364', GOLD = '#ffc62e', WOOD = '#a8703c', RED = '#ff3d3d', GREEN = '#4fd36a', ICE = '#a8ecff';
const { sin, cos, PI, max, min, random } = Math;
const TAU = PI * 2;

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
const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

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

/** A ring of things. */
const around = (n: number, r: number, put: (x: number, z: number, a: number) => void): void => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; put(sin(a) * r, cos(a) * r, a); } };
/** Points spread evenly over a ball. */
const over = (n: number, put: (at: Vec, i: number) => void): void => {
  for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.4; put([cos(a) * r, y, sin(a) * r], i); }
};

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

export const LOOKS: Record<Family, (w: Wearer, c: Worn) => void> = {
  // ---------- Gun ----------
  big: (w, c) => {
    w.add(w.gun, 'tube', [w.width * 1.7, 0.16, w.width * 1.7], [0, 0, -w.length + 0.1], { turn: [PI / 2, 0, 0] });
    w.add(w.gun, 'tube', [w.width * 1.35, 0.06, w.width * 1.35], [0, 0, -w.length + 0.24], { turn: [PI / 2, 0, 0], color: DARK });
    if (c.form > 0) w.add(w.body, 'ring', [0.65, 0.65, 0.9], [0, 0, 0], { turn: [0.25, PI / 2 - 0.35, 0.7], color: WOOD });
    if (c.form < 2) return;
    w.lean = 0.16;
    const mouth = w.add(w.tip, 'ball', [w.width * 1.1, w.width * 1.1, 0.05], [0, 0, 0.03], { glow: 1.5 });
    w.moves.push((s) => { mouth.glow = 1 + 2 * s.kick + 0.4 * sin(s.time * 5); });
  },
  rapid: (w, c) => {
    const r = 0.15 + 0.035 * c.form, drum = group(w.gun, 0, -0.1 - r, -0.12);
    w.add(drum, 'tube', [r, 0.13, r], [0, 0, 0], { turn: [0, 0, PI / 2] });
    around(6, r * 0.72, (x, z) => w.add(drum, 'tube', [r * 0.2, 0.15, r * 0.2], [0, x, z], { turn: [0, 0, PI / 2], color: DARK }));
    let spin = 0, hot = 0;
    const glow = c.level >= 5 ? w.add(w.gun, 'tube', [w.width * 1.18, 0.16, w.width * 1.18], [0, 0, -w.length + 0.12], { turn: [PI / 2, 0, 0], color: '#ff4a1c' }) : null;
    if (c.form > 0) for (let i = 0; i < 9; i++) {
      const t = i / 8, x = -0.1 - 0.5 * t, y = -0.3 - 0.35 * sin(t * PI) + 0.25 * t; // from the drum over the belly
      w.add(w.gun, 'tube', [0.035, 0.15, 0.035], [x, y, -0.1 + 0.28 * t], { color: GOLD, glow: 0.25, turn: [PI / 2, 0, 0.3] });
    }
    if (c.form > 0) { // and a second one around the body
      const belt = group(w.body);
      belt.rotation.set(0, 0, 0.75);
      around(18, 0.66, (x, z, a) => w.add(belt, 'tube', [0.035, 0.17, 0.035], [x, 0, z], { color: GOLD, glow: 0.2, turn: [0, a, 0] }));
      w.add(belt, 'ring', [0.645, 0.645, 0.7], [0, 0, 0], { turn: [PI / 2, 0, 0], color: WOOD });
    }
    w.moves.push((s) => {
      hot = min(1, max(0, hot - s.dt * 0.6) + (s.kick > 0.9 ? 0.14 : 0));
      spin += s.kick * s.dt * 40;
      drum.rotation.x = spin;
      if (glow) glow.glow = 0.1 + hot * 2.4;
    });
  },
  reload: (w, c) => {
    const hands: THREE.Group[] = [];
    for (let i = 0; i < min(3, c.n); i++) for (const x of [-1, 1]) {
      const g = group(w.gun, x * 0.32, 0.08 - i * 0.24, -0.12 + i * 0.18);
      w.add(g, 'ball', [0.12, 0.1, 0.14], [0, 0, 0], { color: WHITE });
      w.add(g, 'ball', [0.045, 0.045, 0.085], [-x * 0.1, 0.04, -0.04], { color: WHITE });
      w.add(g, 'tube', [0.095, 0.07, 0.095], [0, 0, 0.14], { turn: [PI / 2, 0, 0], glow: 0.4 });
      g.userData.home = g.position.clone();
      hands.push(g);
    }
    w.moves.push((s) => hands.forEach((g, i) => {
      const home = g.userData.home as THREE.Vector3, busy = s.p.reloadT > 0 ? 1 : 0, a = s.time * (busy ? 16 : 2.4) + i * 2.1;
      g.position.set(home.x + cos(a) * 0.12 * busy, home.y + sin(a) * (0.02 + 0.2 * busy), home.z + sin(a * 0.7) * 0.05);
      g.rotation.z = sin(a) * (0.15 + busy);
    }));
  },
  mag: (w, c) => {
    const n = 5 + c.form * 2;
    for (let i = 0; i < n; i++) {
      const a = PI * (-0.75 + (1.5 * i) / (n - 1)), x = -sin(a) * 0.62, z = -cos(a) * 0.62;
      w.add(w.body, 'box', [0.19, 0.2, 0.13], [x, -0.2, z], { turn: [0, a, 0] });
      w.add(w.body, 'cone', [0.05, 0.17, 0.05], [x * 1.02, -0.04, z * 1.02], { color: GOLD, glow: 0.3 });
    }
    w.pack((g) => {
      const k = 0.65 + 0.3 * c.form;
      w.add(g, 'box', [0.46 * k, 0.5 * k, 0.26 * k], [0, 0.02, 0.08]);
      w.add(g, 'box', [0.34 * k, 0.2 * k, 0.1], [0, -0.06, 0.08 + 0.15 * k], { color: WOOD });
      for (let i = 0; i < 4 + 2 * c.form; i++) w.add(g, 'cone', [0.045, 0.26, 0.045], [(i - 1.5 - c.form) * 0.09 * k, 0.34 * k, 0.08 + (i % 2) * 0.08], { color: GOLD, glow: 0.35, turn: [0.15, 0, (i - 3) * -0.12] });
    });
  },
  buck: (w, c) => {
    const horn = w.add(w.tip, 'cone', [w.width * (1.7 + 0.35 * c.form), 0.2, w.width * (1.7 + 0.35 * c.form)], [0, 0, 0.06], { turn: [PI / 2, 0, 0] });
    w.moves.push((s) => { horn.scale.y = 0.2 * (1 - 0.35 * s.kick); });
  },
  sniper: (w, c) => {
    w.add(w.gun, 'tube', [0.045, 0.34, 0.045], [0, w.width + 0.09, -0.12], { turn: [PI / 2, 0, 0], color: DARK });
    w.add(w.gun, 'tube', [0.065, 0.06, 0.065], [0, w.width + 0.09, -0.31], { turn: [PI / 2, 0, 0], glow: 0.8, color: '#6ad8ff' });
    w.add(w.gun, 'ring', [w.width * 1.3, w.width * 1.3, 0.2], [0, 0, -w.length * 0.75], {});
    w.add(w.face, 'ring', [0.17, 0.2, 0.2], [0.21, 0.14, -0.66], { color: GOLD, glow: 0.4 });
    for (let i = 0; i < 4; i++) w.add(w.face, 'ball', 0.018, [0.37 + i * 0.03, 0.02 - i * 0.07, -0.58 + i * 0.05], { color: GOLD });
    if (c.n < 2) return;
    const legs = [-1, 1].map((x) => w.add(w.gun, 'tube', [0.018, 0.5, 0.018], [x * 0.08, -0.22, -w.length * 0.8], { color: DARK }));
    w.moves.push((s) => legs.forEach((l, i) => { l.rotation.set(s.speed > 0.2 ? PI / 2 : 0, 0, (i ? 1 : -1) * 0.35); }));
  },
  last: (w, c) => {
    w.add(w.body, 'ring', [0.42, 0.42, 0.5], [0, 0.12, -0.24], { turn: [PI / 2 - 0.75, 0, 0], color: GOLD });
    const k = 1.5 + 0.35 * (c.n - 1), hang = group(w.body, 0, -0.17, -0.66);
    w.add(hang, 'tube', [0.06 * k, 0.16 * k, 0.06 * k], [0, -0.06, 0], { color: GOLD, glow: 0.35 });
    w.add(hang, 'cone', [0.06 * k, 0.12 * k, 0.06 * k], [0, -0.2 * k, 0], { turn: [PI, 0, 0], color: '#ffe89a', glow: 0.35 });
    const shine = w.add(w.gun, 'tube', [w.width * 1.7, 0.5, w.width * 1.7], [0, 0, -0.1], { turn: [PI / 2, 0, 0], color: GOLD, glow: 1.6 });
    w.moves.push((s) => {
      hang.rotation.x = -s.speed * 0.5 + sin(s.time * 3) * 0.08;
      shine.visible = s.p.ammo === 1 && s.p.reloadT <= 0;
      if (shine.visible) w.gun.position.x += sin(s.time * 70) * 0.012;
    });
  },
  echo: (w, c) => {
    // A pale second gun above the first one, which kicks a moment later.
    for (let i = 1; i <= c.n; i++) {
      const twin = group(w.gun, 0, 0.3 * i, 0), fade = 0.65 - 0.15 * i;
      w.add(twin, 'tube', [w.width * 1.5, 0.42, w.width * 1.5], [0, 0, 0], { turn: [PI / 2, 0, 0], glow: 0.9, fade });
      w.add(twin, 'tube', [w.width, w.length - 0.15, w.width], [0, 0, -0.15 - (w.length - 0.15) / 2], { turn: [PI / 2, 0, 0], glow: 0.9, fade });
      let late = 9;
      w.moves.push((s) => { late = s.kick > 0.95 ? 0 : late + s.dt; twin.position.z = 0.24 * Math.exp(-14 * Math.abs(late - POWER.echoAfter)); });
    }
    const rings = [0, 1, 2].map((i) => w.add(w.tip, 'ring', [0.13 + i * 0.05, 0.13 + i * 0.05, 0.3], [0, 0, -0.1 - i * 0.12], { glow: 0.7, fade: 0.8 - i * 0.2 }));
    w.moves.push((s) => rings.forEach((o, i) => { o.position.z = -0.1 - ((s.time * 0.5 + i / 3) % 1) * 0.4; }));
  },
  // ---------- Bullets ----------
  bounce: (w, c) => {
    for (let i = 0; i < min(4, c.level + 1); i++) w.add(w.gun, 'ring', [w.width * 1.7, w.width * 1.7, 0.35], [0, 0, -0.24 - i * 0.1], { glow: 0.5 });
    if (c.level >= 4) w.jelly = 1;
    if (c.form > 0) w.wear(c.level, (g) => {
      for (let i = 0; i < 4; i++) w.add(g, 'ring', [0.13, 0.13, 0.35], [0, 0.03 + i * 0.075, 0], { turn: [PI / 2, 0.2, 0], color: '#5dff8f', glow: 0.5 });
      w.add(g, 'ball', [0.17, 0.05, 0.22], [0, 0.0, 0], { color: DARK });
    });
    else w.add(w.body, 'ring', [0.56, 0.56, 0.5], [0, -0.28, 0], { turn: [PI / 2, 0, 0] });
  },
  homing: (w, c) => w.hat(0.42, (g) => {
    for (const x of c.n > 1 ? [-1, 1] : [0]) {
      w.add(g, 'tube', [0.028, 0.32, 0.028], [x * 0.12, 0.13, 0], { turn: [0, 0, -x * 0.5] });
      const eye = group(g, x * 0.2, 0.34, 0);
      w.add(eye, 'ball', 0.13, [0, 0, 0], { color: WHITE, glow: 0.3 });
      w.add(eye, 'ball', [0.075, 0.075, 0.04], [0, 0, -0.105], { glow: 1.2 });
      w.add(eye, 'ball', [0.035, 0.035, 0.03], [0, 0, -0.135], { color: DARK, glow: 0 });
      w.moves.push((s) => { eye.rotation.y = s.way; });
    }
    if (c.n < 2) return;
    const dish = group(g, 0, 0.12, 0.2);
    w.add(dish, 'half', [0.17, 0.07, 0.17], [0, 0.1, 0], { turn: [PI / 2 + 0.5, 0, 0], color: WHITE });
    w.moves.push((s) => { dish.rotation.y = s.time * 3; });
  }),
  boom: (w, c) => w.hat(0.3, (g) => {
    if (c.form === 0) {
      around(5, 0.3, (x, z) => w.add(g, 'cone', [0.09, 0.32, 0.09], [x, 0.07, z], { turn: [z * 1.7, 0, -x * 1.7], glow: 0.45 }));
      return;
    }
    const n = 4 + c.form * 2, sparks: Piece[] = [];
    around(n, 0.23, (x, z) => {
      w.add(g, 'tube', [0.075, 0.36, 0.075], [x, 0.13, z], { color: RED, turn: [z * 0.5, 0, -x * 0.5], glow: 0.25 });
      sparks.push(w.add(g, 'ball', 0.05, [x * 1.1, 0.4, z * 1.1], { color: '#ffd86a', glow: 2.5 }));
    });
    w.add(g, 'ring', [0.3, 0.3, 0.7], [0, 0.12, 0], { turn: [PI / 2, 0, 0], color: DARK });
    w.moves.push((s) => sparks.forEach((o, i) => { o.scale.setScalar(0.035 + random() * 0.045); o.position.y = 0.32 + 0.14 * s.hp + 0.02 * sin(i * 9); }));
  }),
  pierce: (w, c) => {
    const drill = group(w.tip), k = w.width * (1.35 + 0.12 * c.level), l = 0.3 + 0.06 * c.level;
    w.add(drill, 'cone', [k, l, k], [0, 0, -l / 2], { turn: [-PI / 2, 0, 0], tier: 1 });
    for (let i = 0; i < 4; i++) w.add(drill, 'box', [k * (1.9 - i * 0.42), 0.025, 0.035], [0, 0, -l * (0.1 + i * 0.2)], { turn: [0, 0, i * 0.8], color: '#ffd86a', glow: 0.4 });
    w.moves.push((s) => { drill.rotation.z = s.time * (5 + 40 * s.kick); });
    if (c.n > 1) w.hat(0.34, (g) => {
      w.add(g, 'half', [0.42, 0.26, 0.42], [0, -0.02, 0], { color: '#ffb02e' });
      const top = w.add(g, 'cone', [0.12, 0.3, 0.12], [0, 0.36, 0], { tier: 1 });
      w.moves.push((s) => { top.rotation.y = s.time * 9; });
    });
  },
  bloom: (w) => w.hat(0.62, (g) => {
    w.add(g, 'tube', [0.2, 0.2, 0.2], [0, 0.08, 0], { color: '#c8643c' });
    w.add(g, 'tube', [0.24, 0.06, 0.24], [0, 0.19, 0], { color: '#d97848' });
    w.add(g, 'tube', [0.022, 0.3, 0.022], [0, 0.34, 0], { color: GREEN });
    w.add(g, 'ball', [0.14, 0.03, 0.06], [0.12, 0.3, 0], { color: GREEN, turn: [0, 0, 0.5] });
    const flower = group(g, 0, 0.5, 0);
    flower.rotation.x = -0.5;
    around(7, 0.13, (x, z, a) => w.add(flower, 'ball', [0.075, 0.03, 0.11], [x, 0, z], { turn: [0, a, 0], glow: 0.4 }));
    w.add(flower, 'ball', [0.085, 0.06, 0.085], [0, 0.02, 0], { color: '#ffe066', glow: 0.7 });
    w.moves.push((s) => { const open = 0.35 + 0.85 * min(1, s.far / 24); flower.scale.set(open, 1.6 - open * 0.6, open); });
  }),
  orbs: (w) => {
    w.add(w.tip, 'ring', [0.24, 0.24, 0.35], [0, 0, -0.12], { glow: 0.6 });
    const film = w.add(w.tip, 'ball', [0.22, 0.22, 0.02], [0, 0, -0.12], { glow: 0.5, fade: 0.4 });
    w.moves.push((s) => { film.scale.z = 0.02 + s.kick * 0.35; });
    for (let i = 0; i < 5; i++) {
      const o = w.add(w.body, 'ball', 0.07, [0, 0, 0], { fade: 0.55, glow: 0.7, color: ['#7de3ff', '#ffb3f0', '#c8ffb8'][i % 3] });
      w.moves.push((s) => { const t = (s.time * 0.35 + i / 5) % 1; o.position.set(sin(i * 4 + t * 5) * 0.4, 0.5 + t * 1.3, cos(i * 7 + t * 4) * 0.35); o.scale.setScalar(0.09 * sin(t * PI) + 0.01); });
    }
  },
  back: (w) => {
    w.add(w.hand, 'ball', [0.2, 0.24, 0.14], [0, 0.03, -0.02], { color: WOOD });
    for (let i = 0; i < 4; i++) w.add(w.hand, 'ball', [0.055, 0.13, 0.06], [-0.13 + i * 0.09, 0.24, -0.02], { color: WOOD });
    for (const x of [-1, 1]) {
      const wing = group(w.back, x * 0.36, 0.22, 0.5);
      w.add(wing, 'box', [0.5, 0.1, 0.05], [x * 0.2, 0.14, 0], { turn: [0, 0, x * 0.75], tier: 2 });
      w.add(wing, 'box', [0.5, 0.1, 0.05], [x * 0.2, -0.12, 0], { turn: [0, 0, -x * 0.6], tier: 2 });
      w.moves.push((s) => { wing.rotation.y = x * (0.35 + 0.25 * sin(s.time * (3 + 9 * Number(!s.p.grounded)))); });
    }
  },
  pack: (w, c) => {
    // The kids ride on the shoulders.
    for (let i = 0; i < 2 * c.n; i++) {
      const x = i % 2 ? 1 : -1, kid = group(w.body, x * (0.6 + 0.14 * (i >> 1)), 0.34 + 0.34 * (i >> 1), 0.08);
      w.add(kid, 'ball', 0.23, [0, 0, 0], { glow: 0.3 });
      for (const e of [-1, 1]) { w.add(kid, 'ball', [0.075, 0.095, 0.05], [e * 0.09, 0.05, -0.19], { color: WHITE, glow: 0.3 }); w.add(kid, 'ball', [0.034, 0.045, 0.03], [e * 0.085, 0.045, -0.235], { color: DARK, glow: 0 }); }
      w.add(kid, 'cone', [0.1, 0.17, 0.1], [0, 0.26, 0], { color: ['#ffd83d', '#4dabff', '#5dff8f', '#c77dff'][i % 4], glow: 0.4 });
      w.moves.push((s) => { kid.position.y = 0.34 + 0.34 * (i >> 1) + Math.abs(sin(s.time * (4 + 6 * s.speed) + i * 1.3)) * (0.05 + 0.1 * s.speed); kid.rotation.y = s.way + sin(s.time * 1.7 + i * 2) * 0.4; });
    }
  },
  cling: (w) => {
    // A plunger, and slime wherever it holds on.
    w.hat(0.7, (g) => {
      w.add(g, 'half', [0.28, 0.24, 0.28], [0, -0.03, 0], { color: '#d8403a', tier: 1 });
      w.add(g, 'ring', [0.28, 0.28, 0.4], [0, -0.02, 0], { color: '#8a1f1c', turn: [PI / 2, 0, 0] });
      w.add(g, 'tube', [0.035, 0.5, 0.035], [0, 0.4, 0], { color: WOOD });
    });
    around(9, 0.6, (x, z, a) => {
      if (z < -0.5) return; // the mouth stays free
      const l = 0.12 + 0.07 * (Math.round(a * 5) % 3), drip = w.add(w.body, 'ball', [0.11, l, 0.07], [x, -0.12 - l, z], { glow: 0.15, turn: [0, a, 0] });
      w.add(w.body, 'ball', [0.17, 0.08, 0.09], [x, -0.1, z], { glow: 0.15, turn: [0, a, 0] });
      w.moves.push((s) => { drip.scale.y = l * (1 + 0.25 * sin(s.time * 2.2 + a * 3)); });
    });
    for (let i = 0; i < 3; i++) w.add(w.gun, 'ball', [0.05, 0.1 + 0.03 * i, 0.05], [0, -w.width - 0.08, -0.2 - i * 0.14], { glow: 0.2 });
  },
  // ---------- On hit ----------
  vampire: (w, c) => {
    const l = 0.13 + 0.03 * min(5, c.level);
    for (const x of [-0.08, 0.08]) w.add(w.face, 'cone', [0.036, l, 0.036], [x, -0.13 - l / 2, -0.61], { color: WHITE, glow: 0.35, turn: [PI, 0, 0] });
    w.pack((g) => {
      const cloth: THREE.Group[] = [];
      let at: THREE.Object3D = group(g, 0, 0.32, -0.02);
      for (let i = 0; i < 6; i++) {
        const part = group(at, 0, i ? -0.135 : 0, 0), wide = (0.42 + i * 0.065) * (1 + 0.13 * c.form);
        w.add(part, 'box', [wide, 0.15, 0.03], [0, -0.07, 0], { color: '#a3112f', glow: 0.15 });
        w.add(part, 'box', [wide * 0.94, 0.15, 0.01], [0, -0.07, -0.015], { color: '#ffb02e', glow: 0.2 });
        cloth.push(part);
        at = part;
      }
      for (const x of [-1, 1]) w.add(g, 'cone', [0.1, 0.3, 0.05], [x * 0.24, 0.42, -0.06], { color: '#8a0f30', turn: [0, 0, -x * 0.3] });
      w.moves.push((s) => cloth.forEach((part, i) => { part.rotation.x = (i ? -0.02 : -0.12) - s.speed * (i ? 0.1 : 0.4) - 0.07 * sin(s.time * 7 - i * 0.7) * (0.4 + s.speed) + min(0.12, max(-0.2, s.up * 0.012)); }));
    });
    for (let i = 0; i < (c.level >= 4 ? 2 + c.form * 2 : 0); i++) {
      const bat = group(w.above), wings = [-1, 1].map((x) => {
        const g = group(bat);
        w.add(g, 'box', [0.2, 0.02, 0.12], [x * 0.13, 0, 0], { color: '#5a1a4a', glow: 0.5 });
        return g;
      });
      w.add(bat, 'ball', [0.05, 0.05, 0.075], [0, 0, 0], { color: '#7a1f4a', glow: 0.6 });
      w.moves.push((s) => {
        const a = s.time * 2.4 + i * 1.7;
        bat.position.set(cos(a) * (0.8 + 0.1 * i), -0.4 + sin(s.time * 3 + i * 2) * 0.35, sin(a) * (0.8 + 0.1 * i));
        bat.rotation.y = -a;
        wings.forEach((g, k) => { g.rotation.z = (k ? 1 : -1) * sin(s.time * 24 + i) * 0.7; });
      });
    }
  },
  chill: (w, c) => {
    for (let i = 0; i < 5; i++) w.add(w.gun, 'cone', [0.03, 0.12 + 0.07 * ((i * 2) % 3), 0.03], [0, -w.width - 0.07, -0.15 - i * (w.length - 0.2) / 5], { color: ICE, turn: [PI, 0, 0], glow: 0.55 });
    for (const x of [-1, 1]) w.add(w.face, 'ball', [0.09, 0.06, 0.04], [x * 0.36, -0.03, -0.48], { color: '#d8f8ff', glow: 0.5 });
    w.add(w.body, 'half', [0.55, 0.32, 0.55], [0, 0.36, 0], { color: '#dff4ff', glow: 0.1 }); // snow on the head
    around(7, 0.53, (x, z, a) => w.add(w.body, 'ball', [0.13, 0.06 + 0.05 * (Math.round(a * 3) % 3), 0.09], [x, 0.36, z], { color: '#dff4ff', glow: 0.1, turn: [0, a, 0] }));
    if (c.n < 2) return;
    for (const x of [-1, 1]) for (let i = 0; i < 3; i++) w.add(w.body, 'cone', [0.1 - i * 0.022, 0.26, 0.1 - i * 0.022], [x * (0.42 + i * 0.11), 0.38 + i * 0.17, 0], { color: ICE, turn: [0, 0, -x * (0.9 - i * 0.35)], glow: 0.6 });
    const breath = w.add(w.face, 'ball', 0.1, [0, -0.15, -0.8], { color: '#e8fbff', fade: 0.4, glow: 0.4 });
    w.moves.push((s) => { const t = (s.time * 0.5) % 1; breath.position.z = -0.65 - t * 0.5; breath.scale.setScalar(0.05 + t * 0.14); breath.fade = 0.55 * (1 - t); });
  },
  knock: (w, c) => {
    const k = 0.17 + 0.035 * min(4, c.n), glove = group(w.tip, 0, 0, -0.08);
    w.add(glove, 'ball', [k, k * 0.95, k * 1.15], [0, 0, -k * 0.6], { tier: 1 });
    w.add(glove, 'ball', [k * 0.4, k * 0.45, k * 0.6], [-k * 0.85, k * 0.25, -k * 0.4], { tier: 1 });
    w.add(glove, 'tube', [k * 0.72, 0.09, k * 0.72], [0, 0, 0.05], { turn: [PI / 2, 0, 0], color: WHITE });
    if (c.n > 1) {
      w.add(w.hand, 'ball', [0.22, 0.21, 0.24], [0, 0.02, -0.06], { tier: 1 });
      w.add(w.hand, 'tube', [0.15, 0.08, 0.15], [0, 0.02, 0.15], { turn: [PI / 2, 0, 0], color: WHITE });
    }
    const coil = c.n > 2 ? [0, 1, 2, 3].map(() => w.add(w.tip, 'ring', [0.08, 0.08, 0.3], [0, 0, 0], { color: METAL })) : [];
    w.moves.push((s) => {
      glove.position.z = -0.08 - s.kick * (c.n > 2 ? 0.9 : 0.18);
      coil.forEach((o, i) => { o.position.z = glove.position.z * ((i + 0.5) / 4); });
    });
  },
  mark: (w) => w.hat(0.78, (g) => {
    w.add(g, 'tube', [0.17, 0.5, 0.17], [0, 0.24, 0], { glow: 0.4 });
    w.add(g, 'tube', [0.18, 0.09, 0.18], [0, 0.08, 0], { color: DARK });
    w.add(g, 'cone', [0.14, 0.18, 0.14], [0, 0.56, 0], { color: WHITE });
    w.add(g, 'box', [0.1, 0.1, 0.05], [0, 0.66, 0], { glow: 1.4 });
  }),
  loyal: (w, c) => {
    // The card hangs on a ribbon at the side. One stamp for each bullet in the gun.
    for (let k = 0; k < c.n; k++) {
      const x = k ? -1 : 1, card = group(w.body, x * 0.43, -0.2, -0.6), stamps: Piece[] = [];
      card.scale.setScalar(1.45);
      card.rotation.set(0.1, -x * 0.5, x * 0.12);
      w.add(card, 'box', [0.42, 0.3, 0.025], [0, 0, 0], { color: WHITE, glow: 0.2 });
      w.add(card, 'box', [0.42, 0.06, 0.03], [0, 0.12, 0], { glow: 0.5 });
      w.add(w.body, 'ring', [0.63, 0.63, 0.55], [0, 0.02, 0], { turn: [PI / 2 - x * 0.12, 0.3 * x, 0] }); // the ribbon
      for (let i = 0; i < 8; i++) stamps.push(w.add(card, 'tube', [0.036, 0.03, 0.036], [(i % 4 - 1.5) * 0.095, 0.03 - (i >> 2) * 0.1, -0.012], { color: RED, glow: 0.4, turn: [PI / 2, 0, 0] }));
      w.moves.push((s) => stamps.forEach((o, i) => { o.visible = i < Math.ceil((8 * s.p.ammo) / s.p.stats.ammo); }));
    }
  },
  spicy: (w, c) => {
    w.hat(0.42, (g) => {
      for (let i = 0; i < 7; i++) { const t = i / 6; w.add(g, 'ball', [0.17 - 0.12 * t * t, 0.15 - 0.09 * t, 0.17 - 0.12 * t * t], [-0.3 + 0.62 * t, 0.12 + 0.24 * sin(t * 2.6), 0], { color: '#ff2f1a', glow: 0.35, tier: 1 }); }
      w.add(g, 'cone', [0.12, 0.13, 0.12], [-0.42, 0.1, 0], { color: GREEN, turn: [0, 0, 1.2] });
      w.add(g, 'tube', [0.03, 0.18, 0.03], [-0.52, 0.16, 0], { color: GREEN, turn: [0, 0, 0.7] });
    });
    const flames = [0, 1, 2, 3].slice(0, 2 + c.n).map((i) => w.add(w.gun, 'cone', [0.05, 0.2, 0.05], [0, w.width + 0.08, -0.25 - i * 0.12], { color: i % 2 ? '#ffc02e' : '#ff6a1f', glow: 2 }));
    w.moves.push((s) => flames.forEach((o, i) => { o.scale.y = 0.14 + 0.06 * sin(s.time * 13 + i * 2) + 0.2 * s.kick; o.position.y = w.width + o.scale.y / 2; }));
  },
  // ---------- Block ----------
  guard: (w, c) => {
    const rings = c.level >= 4 ? 2 : 1, all: Piece[] = [];
    for (let k = 0; k < rings; k++) {
      const g = group(w.orbit, 0, k * 0.4, 0);
      around(min(8, 2 + c.level), 1.02 + 0.12 * k, (x, z) => all.push(w.add(g, 'gem', [0.07, 0.17 + 0.02 * c.form, 0.07], [x, 0, z], { glow: 0.9 })));
      w.moves.push((s) => { g.rotation.y = s.time * (k ? -2.6 : 1.6); });
    }
    w.moves.push((s) => { for (const o of all) o.glow = s.p.blockCd <= 0 ? 1.1 + 0.4 * sin(s.time * 6) : 0.15; });
  },
  snack: (w, c) => {
    w.add(w.body, 'ball', [0.34, 0.32, 0.12], [0, -0.3, -0.47], { color: WHITE, turn: [-0.35, 0, 0] });
    w.add(w.body, 'ball', [0.09, 0.09, 0.03], [0.05, -0.33, -0.59], { color: RED, turn: [-0.35, 0, 0] });
    w.add(w.hand, 'tube', [0.02, 0.42, 0.02], [0, 0.12, -0.12], { color: '#dfe6f0' });
    for (const x of [-1, 0, 1]) w.add(w.hand, 'tube', [0.012, 0.15, 0.012], [x * 0.045, 0.4, -0.12], { color: '#dfe6f0' });
    if (c.level > 1) w.hat(0.5, (g) => {
      w.add(g, 'tube', [0.27, 0.22, 0.27], [0, 0.08, 0], { color: WHITE });
      around(5, 0.18, (x, z) => w.add(g, 'ball', 0.19, [x, 0.3, z], { color: WHITE }));
      w.add(g, 'tube', [0.275, 0.05, 0.275], [0, 0, 0], {});
    });
    if (c.level >= 4) w.pack((g) => {
      w.add(g, 'tube', [0.42, 0.05, 0.42], [0, 0.0, 0.32], { color: WOOD });
      w.add(g, 'ball', [0.18, 0.14, 0.18], [-0.15, 0.13, 0.32], { color: '#d98a3c' });
      w.add(g, 'cone', [0.12, 0.2, 0.12], [0.17, 0.13, 0.42], { color: '#ff8fc0' });
      w.add(g, 'ball', 0.09, [0.12, 0.1, 0.14], { color: GREEN });
    });
  },
  brolly: (w, c) => {
    for (let i = 0; i < min(2, c.n); i++) w.pack((g) => {
      const stick = group(g, 0, -0.1, 0.05);
      w.add(stick, 'tube', [0.025, 1, 0.025], [0, 0.35, 0], { color: DARK });
      w.add(stick, 'ring', [0.08, 0.08, 0.25], [0.08, -0.17, 0], { color: DARK });
      const cloth = group(stick, 0, 0.62, 0);
      const cone = w.add(cloth, 'cone', [1, 0.5, 1], [0, 0, 0], { glow: 0.25 });
      around(6, 0.8, (x, z, a) => w.add(cloth, 'box', [0.13, 0.4, 0.5], [x * 0.62, -0.02, z * 0.62], { turn: [0.95, a, 0], color: c.n > 1 ? WHITE : '#d8b0ff' }));
      let open = 0;
      w.moves.push((s) => {
        open += ((s.p.blockT > 0 ? 1 : 0) - open) * min(1, s.dt * 18);
        const wide = 0.09 + 1.15 * open;
        cloth.scale.set(wide, 1.35 - 0.6 * open, wide);
        cloth.position.y = 0.42 + 0.75 * open;
        stick.rotation.set(-0.35 * open - 0.1, 0, 0.3 * (1 - open) * (i ? 1 : -1));
        cone.glow = 0.25 + open;
      });
    });
  },
  parry: (w) => {
    const watch = group(w.body, -0.2, -0.12, -0.62);
    watch.rotation.set(PI / 2 - 0.15, 0, 0.3);
    w.add(watch, 'tube', [0.16, 0.06, 0.16], [0, 0, 0], { color: GOLD, tier: 2 });
    w.add(watch, 'tube', [0.13, 0.07, 0.13], [0, -0.005, 0], { color: WHITE, glow: 0.5 });
    const hand = w.add(watch, 'box', [0.02, 0.09, 0.11], [0, 0, 0], { color: RED, glow: 0.6 });
    w.add(w.body, 'ring', [0.64, 0.64, 1.1], [0, -0.22, 0], { turn: [PI / 2, 0, 0], color: DARK, tier: 0 });
    const ends = [-1, 1].map((x) => { const g = group(w.body, 0.2 + x * 0.05, -0.24, -0.62); w.add(g, 'box', [0.08, 0.3, 0.03], [0, -0.13, 0], { color: DARK }); w.add(g, 'box', [0.081, 0.05, 0.035], [0, -0.24, 0], { color: GOLD }); return g; });
    w.moves.push((s) => {
      hand.rotation.y = -s.time * (s.p.blockT > 0 ? 30 : 1.5);
      ends.forEach((g, i) => { g.rotation.set(-0.3 - s.speed * 0.8 + sin(s.time * 7 + i) * 0.12 * (0.3 + s.speed), 0, (i ? 1 : -1) * 0.3); });
    });
  },
  swap: (w) => {
    w.add(w.body, 'half', [0.632, 0.632, 0.632], [0, 0, 0], { turn: [0, 0, PI / 2], glow: 0.3, tier: 1 }).userData.foe = true;
    for (let i = 0; i < 13; i++) { const a = -0.55 + i * 0.25; w.add(w.body, 'box', [0.09, 0.035, 0.035], [0, sin(a) * 0.645, -cos(a) * 0.645], { turn: [a, 0, 0], color: GOLD, glow: 0.35 }); }
    w.add(w.body, 'box', [0.07, 0.15, 0.05], [0, -0.42, -0.53], { color: GOLD, glow: 0.5, turn: [-0.6, 0, 0] });
  },
  pep: (w, c) => {
    w.hat(0.38, (g) => {
      for (const x of c.n > 1 ? [-0.24, 0.24] : [0]) {
        w.add(g, 'cone', [0.23, 0.46, 0.23], [x, 0.13, -0.06], { turn: [PI / 2 + 0.2, 0, 0] });
        w.add(g, 'ring', [0.22, 0.22, 0.4], [x, 0.1, -0.3], { turn: [0.2, 0, 0], color: WHITE });
        w.add(g, 'tube', [0.06, 0.1, 0.06], [x, 0.17, 0.19], { turn: [PI / 2 + 0.2, 0, 0], color: DARK });
      }
    });
    if (c.n > 1) over(9, ([x, y, z]) => w.add(w.hand, 'gem', 0.1, [x * 0.13, y * 0.13, z * 0.13], { glow: 0.5 }));
  },
  shove: (w, c) => w.hat(0.5 + 0.12 * c.n, (g) => {
    // No entry.
    const sign = group(g, 0, 0.42, 0), r = 0.27 + 0.05 * c.n;
    w.add(g, 'tube', [0.03, 0.3, 0.03], [0, 0.1, 0], { color: METAL });
    w.add(sign, 'tube', [r, 0.05, r], [0, 0, 0], { color: '#e0284f', turn: [PI / 2, 0, 0], glow: 0.5, tier: 1 });
    for (const z of [-0.03, 0.03]) w.add(sign, 'box', [r * 1.3, 0.1, 0.02], [0, 0, z], { color: WHITE, glow: 0.6 });
    let spin = 0;
    w.moves.push((s) => { spin = s.shield > 0.9 ? 1 : max(0, spin - s.dt * 1.2); sign.rotation.y = spin * spin * 14; });
  }),
  change: (w) => {
    w.pack((g) => {
      w.add(g, 'ball', [0.3, 0.26, 0.24], [0, 0.12, 0.16], { color: '#ff9ac0', tier: 1 });
      w.add(g, 'tube', [0.11, 0.08, 0.11], [0, 0.1, 0.42], { color: '#ff7aa8', turn: [PI / 2, 0, 0] });
      for (const x of [-1, 1]) { w.add(g, 'cone', [0.07, 0.14, 0.05], [x * 0.17, 0.37, 0.2], { color: '#ff7aa8', turn: [0, 0, -x * 0.4] }); w.add(g, 'ball', 0.032, [x * 0.1, 0.2, 0.38], { color: DARK, glow: 0 }); w.add(g, 'ball', 0.022, [x * 0.045, 0.1, 0.465], { color: DARK, glow: 0 }); }
      w.add(g, 'box', [0.18, 0.03, 0.05], [0, 0.37, 0.14], { color: DARK, glow: 0 });
      w.add(g, 'tube', [0.1, 0.03, 0.1], [0, 0.45, 0.14], { color: GOLD, glow: 0.5, turn: [PI / 2, 0, 0], tier: 2 });
    });
    // What it holds turns around the player, up to 8 of them.
    const coins = group(w.orbit), all: Piece[] = [];
    around(8, 1.15, (x, z, a) => all.push(w.add(coins, 'tube', [0.13, 0.05, 0.13], [x, 0.15, z], { color: GOLD, glow: 1, turn: [PI / 2, a, 0], tier: 2 })));
    w.moves.push((s) => { coins.rotation.y = s.time * 3; all.forEach((o, i) => { o.visible = i < s.p.fx.kept; }); });
  },
  // ---------- Movement ----------
  shoes: (w, c) => {
    w.wear(c.level, (g, side) => {
      const sole = w.add(g, 'box', [0.27, 0.06, 0.52], [0, -0.05, -0.05], { color: WHITE, glow: 0.4 });
      w.add(g, 'ball', [0.16, 0.12, 0.27], [0, 0.04, -0.06], { color: CARDS.shoes.color, tier: c.tier });
      w.add(g, 'box', [0.06, 0.1, 0.18], [side * 0.12, 0.06, -0.02], { color: WHITE });
      w.moves.push((s) => { sole.glow = 0.3 + (c.form > 0 ? 1.6 : 0.8) * s.speed * (0.6 + 0.4 * sin(s.time * 14)); });
      if (c.form > 0) {
        const wing = group(g, side * 0.16, 0.12, 0.05);
        for (let i = 0; i < 3; i++) w.add(wing, 'cone', [0.045, 0.28 - i * 0.05, 0.03], [side * 0.05, 0.04 + i * 0.03, 0.05 + i * 0.09], { turn: [0.9, 0, -side * 0.6], color: WHITE, glow: 0.35 });
        w.moves.push((s) => { wing.rotation.z = side * (0.2 + 0.4 * sin(s.time * 13) * (0.3 + s.speed)); });
      }
      if (c.form > 1) for (const z of [-0.2, 0.12]) w.add(g, 'tube', [0.09, 0.3, 0.09], [0, -0.09, z], { turn: [0, 0, PI / 2], color: '#ffd23d', glow: 1 });
    });
    w.add(w.body, 'ring', [0.575, 0.575, 0.5], [0, 0.26, 0], { turn: [PI / 2, 0, 0], glow: 0.35 }); // a sweatband
  },
  jump: (w, c) => {
    w.hat(0.2, (g) => { for (let i = 0; i < 3; i++) w.add(g, 'ball', [0.07, 0.13 - 0.02 * i, 0.11], [0, 0.08 - i * 0.015, -0.15 + i * 0.15], { color: '#ff4a4a' }); });
    w.wear(c.level, (g) => {
      w.add(g, 'tube', [0.035, 0.26, 0.035], [0, 0.08, 0], { color: '#ff9a2e' });
      for (const a of [-0.6, 0, 0.6]) w.add(g, 'cone', [0.045, 0.24, 0.03], [sin(a) * 0.11, -0.06, -0.1], { turn: [-PI / 2, 0, -a], color: '#ff9a2e' });
      w.add(g, 'cone', [0.03, 0.12, 0.03], [0, -0.06, 0.08], { turn: [PI / 2, 0, 0], color: '#ff9a2e' });
    });
    if (c.n > 1 || c.tier > 1) for (const x of [-1, 1]) {
      const wing = group(w.body, x * 0.55, 0.12, 0.12);
      for (let i = 0; i < 4; i++) w.add(wing, 'ball', [0.3 - i * 0.045, 0.045, 0.1], [x * (0.22 - i * 0.03), -i * 0.05, i * 0.1], { color: i % 2 ? '#ffe9a0' : WHITE, turn: [0, 0, -x * 0.12 * i] });
      w.moves.push((s) => { wing.rotation.z = x * (s.p.grounded ? -0.7 + 0.1 * sin(s.time * 5) : 0.25 + 0.8 * sin(s.time * 26)); });
    }
    if (c.n > 2) w.pack((g) => { for (let i = 0; i < 5; i++) w.add(g, 'ball', [0.07, 0.34, 0.03], [(i - 2) * 0.13, 0.12, 0.1], { turn: [0.6, 0, (2 - i) * 0.32], color: ['#ff6a4a', '#ffd83d', '#5dff8f', '#4dabff', '#c77dff'][i], glow: 0.35 }); });
  },
  stomp: (w, c) => {
    w.wear(c.level + 0.5, (g) => {
      w.add(g, 'box', [0.34, 0.2, 0.46], [0, 0.02, -0.04], { color: '#7c7890', tier: 1 });
      w.add(g, 'box', [0.38, 0.08, 0.56], [0, -0.07, -0.05], { color: '#4f4b60', tier: 1 });
      w.add(g, 'tube', [0.14, 0.2, 0.14], [0, 0.17, 0.05], { color: '#7c7890' });
      for (const x of [-0.1, 0.1]) w.add(g, 'ball', 0.03, [x, 0.08, -0.27], { color: GOLD });
    });
    w.add(w.body, 'ring', [0.5, 0.5, 1], [0, -0.4, 0], { turn: [PI / 2, 0, 0], color: '#7c7890', tier: 1 });
    if (c.n > 1) w.pack((g) => {
      w.add(g, 'box', [0.6, 0.16, 0.26], [0, 0.24, 0.1], { color: '#5c586c', tier: 1 });
      w.add(g, 'cone', [0.1, 0.24, 0.1], [0.4, 0.25, 0.1], { color: '#5c586c', turn: [0, 0, -PI / 2], tier: 1 });
      w.add(g, 'box', [0.24, 0.22, 0.2], [0, 0.06, 0.1], { color: '#5c586c' });
      w.add(g, 'box', [0.46, 0.1, 0.28], [0, -0.09, 0.1], { color: '#5c586c' });
    });
  },
  recoil: (w, c) => {
    const flames: Piece[] = [];
    for (const x of [-1, 1]) {
      w.add(w.gun, 'tube', [0.045, 0.28, 0.045], [x * (w.width + 0.05), 0.02, 0.24], { turn: [PI / 2 + 0.25, 0, x * 0.2], color: '#b8b2cc', tier: 1 });
      flames.push(w.add(w.gun, 'cone', [0.05, 0.3, 0.05], [x * (w.width + 0.09), 0.06, 0.5], { turn: [PI / 2, 0, 0], glow: 2 }));
    }
    if (c.n > 1) w.pack((g) => {
      w.add(g, 'tube', [0.14, 0.5, 0.14], [0, 0.1, 0.12], { color: WHITE });
      w.add(g, 'cone', [0.14, 0.22, 0.14], [0, 0.46, 0.12], {});
      for (const x of [-1, 1]) w.add(g, 'cone', [0.12, 0.24, 0.03], [x * 0.18, -0.12, 0.12], {});
      flames.push(w.add(g, 'cone', [0.1, 0.4, 0.1], [0, -0.34, 0.12], { turn: [PI, 0, 0], color: '#ffc02e', glow: 2 }));
    });
    w.add(w.body, 'ring', [0.632, 0.632, 0.6], [0, -0.05, 0], { turn: [PI / 2, 0, 0], color: '#7a4a38' });
    w.moves.push((s) => flames.forEach((o) => { o.visible = s.kick > 0.08; o.scale.y = 0.15 + s.kick * (0.5 + random() * 0.2); }));
  },
  flyer: (w, c) => {
    for (const x of [-0.21, 0.21]) w.add(w.face, 'ring', [0.19, 0.2, 0.7], [x, 0.14, -0.6], { color: WOOD });
    w.add(w.body, 'ring', [0.61, 0.61, 0.45], [0, 0.16, 0], { turn: [PI / 2, 0, 0], color: WOOD });
    w.add(w.body, 'ring', [0.5, 0.5, 1], [0, -0.42, 0], { turn: [PI / 2, 0, 0], color: RED });
    let at: THREE.Object3D = group(w.back, 0.2, -0.34, 0.5);
    const tail: THREE.Group[] = [];
    for (let i = 0; i < 3; i++) { const g = group(at, 0, 0, i ? 0.22 : 0); w.add(g, 'box', [0.16, 0.035, 0.24], [0, 0, 0.11], { color: i % 2 ? WHITE : RED }); tail.push(g); at = g; }
    w.moves.push((s) => tail.forEach((g, i) => { g.rotation.x = (i ? 0.08 : 0.75 - 0.75 * s.speed) + sin(s.time * 9 - i) * 0.22 * (0.3 + s.speed) - max(-0.3, min(0.3, s.up * 0.03)); }));
    if (c.n < 2) return;
    w.hat(0.36, (g) => {
      w.add(g, 'half', [0.32, 0.2, 0.32], [0, -0.02, 0]);
      w.add(g, 'tube', [0.025, 0.16, 0.025], [0, 0.24, 0], { color: DARK });
      const blades = group(g, 0, 0.32, 0);
      for (const a of [0, PI / 2]) w.add(blades, 'box', [0.62, 0.02, 0.09], [0, 0, 0], { turn: [0.15, a, 0], color: a ? '#ffd83d' : RED });
      w.moves.push((s) => { blades.rotation.y = s.time * (s.p.grounded ? 3 : 32); });
    });
    w.pack((g) => [RED, '#ffd83d', '#4dabff'].forEach((color, i) => {
      w.add(g, 'tube', [0.008, 0.6, 0.008], [(i - 1) * 0.08, 0.4, 0.1], { color: WHITE, turn: [0, 0, (1 - i) * 0.3] });
      w.add(g, 'ball', [0.19, 0.23, 0.19], [(i - 1) * 0.3, 0.85 + (i % 2) * 0.16, 0.1], { color, tier: 1 });
    }));
  },
  hang: (w, c) => {
    // A folded parachute that opens with every shot in the air.
    w.pack((g) => {
      w.add(g, 'box', [0.38, 0.4, 0.2], [0, 0.08, 0.06], { color: '#2f9a6a' });
      w.add(g, 'box', [0.4, 0.07, 0.22], [0, 0.12, 0.06], { color: WHITE });
      w.add(g, 'ring', [0.07, 0.07, 0.3], [0.22, 0, 0.16], { color: GOLD });
    });
    for (const x of [-1, 1]) w.add(w.body, 'ring', [0.63, 0.63, 0.65], [x * 0.1, 0, 0], { color: '#2f9a6a', turn: [0, PI / 2 + x * 0.55, 0] }); // straps
    w.add(w.body, 'box', [0.16, 0.1, 0.05], [0, -0.34, -0.57], { color: GOLD, turn: [-0.5, 0, 0] });
    const sail = group(w.above, 0, 0.55, 0.1);
    for (let i = 0; i < c.n; i++) {
      const top = group(sail, 0, 0.45 * i, 0), k = 1 - 0.28 * i;
      w.add(top, 'half', [1.05 * k, 0.5 * k, 1.05 * k], [0, 0.25, 0], { glow: 0.3 });
      around(6, 0.98 * k, (x, z, a) => w.add(top, 'ball', [0.3 * k, 0.09, 0.12], [x, 0.26, z], { color: Math.round(a) % 2 ? WHITE : '#4fd39a', turn: [0, a, 0] }));
    }
    around(4, 0.5, (x, z) => w.add(sail, 'tube', [0.012, 1.1, 0.012], [x * 0.85, -0.25, z * 0.85], { color: WHITE, turn: [z * 0.9, 0, -x * 0.9] }));
    let open = 0;
    w.moves.push((s) => {
      open += ((!s.p.grounded && s.up < 0 && s.p.fireCd > 0 ? 1 : 0) - open) * min(1, s.dt * 9);
      sail.visible = open > 0.05;
      sail.scale.set(open, 0.4 + 0.6 * open, open);
      sail.rotation.z = sin(s.time * 3) * 0.1;
    });
  },
  ram: (w, c) => {
    const k = 1 + 0.25 * (c.n - 1), front = group(w.body, 0, -0.33, -0.62);
    for (const y of [-0.08, 0.08]) w.add(front, 'tube', [0.05, 0.95 * k, 0.05], [0, y, 0], { color: '#dfe6f0', turn: [0, 0, PI / 2], tier: 1 });
    for (const x of [-1, 1]) {
      w.add(front, 'tube', [0.055, 0.3, 0.055], [x * 0.3 * k, 0, -0.02], { color: '#dfe6f0', tier: 1 });
      w.add(front, 'ball', [0.1, 0.1, 0.05], [x * 0.17 * k, 0.17, -0.03], { color: '#fff2a0', glow: 0.8 });
      // Horns of a bull, in three pieces that bend upwards.
      let at: THREE.Object3D = group(w.body, x * 0.52, 0.34, -0.12);
      for (let i = 0; i < 4; i++) { const g = group(at, x * (i ? 0.15 : 0.05) * k, i ? 0.02 : 0, 0); g.rotation.z = x * (i ? 0.42 : 0.15); w.add(g, i === 3 ? 'cone' : 'tube', [(0.1 - i * 0.02) * k, 0.2 * k, (0.1 - i * 0.02) * k], [x * 0.07 * k, 0, 0], { color: i === 3 ? DARK : '#fff3dc', turn: [0, 0, -x * PI / 2] }); at = g; }
    }
    w.add(w.face, 'ring', [0.1, 0.1, 0.45], [0, -0.09, -0.67], { color: GOLD, glow: 0.6, tier: 2 });
    w.moves.push((s) => { w.lean = max(w.lean, 0.02); front.position.z = -0.62 - 0.14 * s.speed; front.rotation.x = 0.1 * sin(s.time * 20) * s.speed; });
  },
  // ---------- Body ----------
  tank: (w, c) => {
    w.add(w.body, 'ring', [0.635, 0.635, 0.9 + 0.3 * c.form], [0, -0.14, 0], { turn: [PI / 2, 0, 0] });
    w.add(w.body, 'box', [0.2 + 0.08 * c.form, 0.16 + 0.06 * c.form, 0.08], [0, -0.14, -0.66], { color: GOLD, glow: 0.4, tier: max(1, c.tier) });
    if (c.form > 0) {
      for (const x of [-1, 1]) w.add(w.body, 'tube', [0.11, 0.05, 0.11], [x * 0.33, -0.14, -0.57], { color: GOLD, glow: 0.35, turn: [PI / 2, 0, -x * 0.52], tier: c.tier });
      w.add(w.face, 'ball', [0.26, 0.09, 0.12], [0, -0.26, -0.54], { color: '#ffb3a0' });
    }
    if (c.form > 1) for (const x of [-1, 1]) w.add(w.body, 'ball', [0.24, 0.2, 0.24], [x * 0.6, 0.2, 0], { color: GOLD, tier: c.tier });
  },
  small: (w, c) => {
    w.eyes = 1.25 + 0.15 * c.n;
    w.gunScale = 1.15 + 0.15 * c.n;
    w.hat(0.2 + 0.06 * c.n, (g) => {
      w.add(g, 'tube', [0.02, 0.2, 0.02], [0, 0.08, 0], { color: GREEN });
      for (let i = 0; i < 1 + c.n; i++) { const leaf = group(g, 0, 0.17, 0); leaf.rotation.y = i * TAU / (1 + c.n); w.add(leaf, 'ball', [0.24, 0.035, 0.13], [0.2, 0.03, 0], { turn: [0, 0, 0.3] }); }
    });
  },
  wrap: (w, c) => {
    const n = 16 + 7 * min(3, c.n), all: Piece[] = [];
    over(n, ([x, y, z]) => { if (z > -0.72 || Math.abs(y - 0.1) > 0.45) all.push(w.add(w.body, 'ball', 0.12 + 0.012 * c.n, [x * 0.63, y * 0.63, z * 0.63], { fade: 0.55, glow: 0.35, tier: 1 })); });
    w.add(w.body, 'box', [0.3, 0.17, 0.02], [0.24, -0.36, -0.55], { color: RED, turn: [-0.6, -0.4, 0.15], glow: 0.3 });
    w.add(w.body, 'box', [0.2, 0.04, 0.025], [0.24, -0.355, -0.555], { color: WHITE, turn: [-0.6, -0.4, 0.15], glow: 0.4 });
    w.moves.push((s) => { const left = s.p.stats.wrap ? s.p.fx.wrap / s.p.stats.wrap : 1; all.forEach((o, i) => { o.visible = i % 8 < left * 8; }); });
  },
  nap: (w, c) => {
    w.hat(0.36, (g) => {
      w.add(g, 'tube', [0.4, 0.13, 0.4], [0, -0.02, 0], { color: WHITE });
      let at: THREE.Object3D = group(g, 0, 0.08, 0);
      const cap: THREE.Group[] = [], n = 5 + c.n;
      for (let i = 0; i < n; i++) { const part = group(at, 0, i ? 0.13 : 0, 0), r = 0.36 * (1 - i / (n + 1)); w.add(part, 'tube', [r, 0.15, r], [0, 0.05, 0], { color: i % 2 ? '#5a6aff' : '#c8d0ff' }); cap.push(part); at = part; }
      w.add(at, 'ball', 0.12, [0, 0.17, 0], { color: WHITE, glow: 0.4 });
      w.moves.push((s) => cap.forEach((part, i) => { part.rotation.set(i ? 0.06 + 0.05 * sin(s.time * 2 - i) : 0, 0, i ? -0.34 - 0.06 * sin(s.time * 1.6 - i * 0.5) : 0); }));
    });
    const zs = [0, 1, 2].map((i) => {
      const z = group(w.above);
      for (const y of [-0.12, 0.12]) w.add(z, 'box', [0.24, 0.055, 0.05], [0, y, 0], { color: WHITE, glow: 0.6 });
      w.add(z, 'box', [0.3, 0.055, 0.05], [0, 0, 0], { color: WHITE, glow: 0.6, turn: [0, 0, 0.85] });
      return { z, i };
    });
    w.moves.push((s) => {
      const asleep = s.p.fx.still > POWER.napAfter && s.p.fx.nap > 0 && s.hp < 1;
      for (const { z, i } of zs) { const t = (s.time * 0.45 + i / 3) % 1; z.visible = asleep; z.position.set(0.3 + t * 0.5 + 0.1 * sin(t * 9), 0.1 + t * 1.1, 0); z.scale.setScalar(0.5 + t); }
    });
  },
  // ---------- Risk and reward ----------
  early: (w, c) => w.hat(0.36, (g) => {
    // A nest. While the bonus lasts, the bird is awake.
    for (let i = 0; i < 3; i++) w.add(g, 'ring', [0.34 - i * 0.02, 0.34 - i * 0.02, 1], [0, 0.0 + i * 0.07, 0], { color: i % 2 ? '#c89058' : WOOD, turn: [PI / 2 + 0.06 * (i - 1), 0, 0] });
    around(7, 0.36, (x, z, a) => w.add(g, 'tube', [0.012, 0.3, 0.012], [x, 0.08, z], { color: '#d8a868', turn: [0.5, a, 1.2] }));
    for (let i = 0; i < c.n; i++) {
      const bird = group(g, c.n > 1 ? (i - 0.5) * 0.28 : 0, 0.2, 0);
      w.add(bird, 'ball', [0.21, 0.22, 0.21], [0, 0, 0], { color: '#ff6a5a', glow: 0.3 });
      w.add(bird, 'cone', [0.07, 0.18, 0.07], [0, 0.0, -0.26], { color: '#ffb02e', turn: [-PI / 2, 0, 0], glow: 0.5 });
      for (const x of [-1, 1]) { w.add(bird, 'ball', 0.065, [x * 0.09, 0.1, -0.15], { color: WHITE, glow: 0.3 }); w.add(bird, 'ball', 0.032, [x * 0.09, 0.1, -0.205], { color: DARK, glow: 0 }); }
      w.add(bird, 'cone', [0.06, 0.16, 0.06], [0, 0.27, 0.02], { color: '#c8302a', turn: [0.4, 0, 0] });
      w.moves.push((s) => { const awake = s.p.fx.early > 0 ? 1 : 0; bird.position.y = 0.24 + 0.06 * awake + awake * Math.abs(sin(s.time * 9 + i)) * 0.16; bird.rotation.y = s.way * awake; });
    }
  }),
  mood: (w, c) => {
    for (const x of [-1, 1]) w.add(w.face, 'box', [0.27, 0.07, 0.07], [x * 0.2, 0.37, -0.57], { color: DARK, turn: [0, 0, x * 0.42], glow: 0 });
    const cloud = group(w.above, 0, 0.15, 0), puffs: Piece[] = [], bolts: Piece[] = [];
    for (let i = 0; i < 5; i++) puffs.push(w.add(cloud, 'ball', [0.24, 0.16, 0.2], [(i - 2) * 0.17, (i % 2) * 0.09, (i % 3) * 0.08 - 0.08], { color: '#6a6480' }));
    for (let i = 0; i < c.n; i++) bolts.push(w.add(cloud, 'cone', [0.05, 0.36, 0.05], [(i - (c.n - 1) / 2) * 0.3, -0.24, 0], { turn: [PI, 0, 0.2], color: '#ffe83d', glow: 2 }));
    if (c.n > 1) for (const x of [-1, 1]) w.add(w.body, 'cone', [0.1, 0.32, 0.1], [x * 0.4, 0.54, -0.1], { turn: [0, 0, -x * 0.5], color: '#ff2a1c', glow: 0.4 });
    w.moves.push((s) => {
      const angry = s.hp < POWER.moodBelow;
      cloud.visible = angry;
      cloud.position.x = sin(s.time * 3) * 0.05;
      bolts.forEach((b, i) => { b.visible = sin(s.time * 9 + i * 2) > 0.55; });
    });
  },
  glass: (w, c) => {
    w.glass = c.n;
    w.add(w.body, 'ball', [0.13, 0.2, 0.06], [-0.32, 0.36, -0.42], { color: '#ffffff', glow: 1, turn: [0.5, 0.6, 0.5] });
    w.add(w.body, 'ball', [0.05, 0.07, 0.03], [-0.45, 0.16, -0.42], { color: '#ffffff', glow: 1, turn: [0, 0.8, 0.3] });
    const cracks: Piece[] = [];
    over(16, ([x, y, z], i) => {
      const g = group(w.body);
      g.position.set(x * 0.615, y * 0.615, z * 0.615);
      g.lookAt(x * 9, y * 9, z * 9);
      for (let k = 0; k < 3; k++) { const o = w.add(g, 'box', [0.02, 0.2 - k * 0.04, 0.03], [k * 0.05 - 0.05, k * 0.09 - 0.05, 0], { turn: [0, 0, i + k * 1.3], color: '#134a58', glow: 0 }); o.userData.at = i / 16; cracks.push(o); }
    });
    w.moves.push((s) => { const broken = max((c.n - 1) * 0.35, 1 - s.hp); for (const o of cracks) o.visible = (o.userData.at as number) < broken * 1.1 - 0.05; });
  },
  coin: (w) => {
    const coin = group(w.above, 0, 0.12, 0);
    coin.scale.setScalar(1.15);
    const face = w.add(coin, 'tube', [0.2, 0.05, 0.2], [0, 0, 0], { turn: [PI / 2, 0, 0], tier: 1 });
    const mark = w.add(coin, 'gem', [0.1, 0.1, 0.05], [0, 0, 0], { color: WHITE });
    const lucky = new THREE.Color(GOLD), sad = new THREE.Color('#7a7888');
    let thrown = 0;
    w.moves.push((s) => {
      const good = s.p.fx.coin > 0;
      if (s.kick > 0.95) thrown = 1;
      thrown = max(0, thrown - s.dt * 2.5);
      face.color.copy(good ? lucky : sad);
      face.glow = good ? 0.8 : 0.05;
      mark.glow = good ? 1.6 : 0;
      mark.scale.set(0.1, good ? 0.1 : 0.03, 0.05);
      coin.rotation.set(thrown * 25, s.time * 2.2, 0);
      coin.position.y = 0.12 + sin(thrown * PI) * 0.45;
    });
  },
  lap: (w, c) => {
    around(12, 0.52, (x, z, a) => w.add(w.body, 'ball', [0.17, 0.045, 0.1], [x, 0.4, z], { color: a < PI ? GREEN : '#7be06a', turn: [0.4, a + PI / 2, 0.5] }));
    const crown = group(w.above, 0, -0.06, 0);
    w.add(crown, 'tube', [0.25, 0.13, 0.25], [0, 0, 0], { color: GOLD, glow: 0.8, tier: 3 });
    around(6, 0.22, (x, z) => { w.add(crown, 'cone', [0.07, 0.22, 0.07], [x, 0.16, z], { color: GOLD, glow: 0.8, tier: 3 }); w.add(crown, 'ball', 0.035, [x, 0.29, z], { color: '#ff5dc8', glow: 1.2 }); });
    w.moves.push((s) => { crown.visible = s.p.fx.lap > 0; crown.rotation.y = s.time; });
    if (c.n > 1) w.pack((g) => {
      w.add(g, 'half', [0.24, 0.32, 0.24], [0, 0.34, 0.14], { color: GOLD, turn: [PI, 0, 0], tier: 2 });
      w.add(g, 'tube', [0.045, 0.2, 0.045], [0, -0.06, 0.14], { color: GOLD });
      w.add(g, 'box', [0.28, 0.1, 0.28], [0, -0.2, 0.14], { color: DARK });
      for (const x of [-1, 1]) w.add(g, 'ring', [0.1, 0.12, 0.3], [x * 0.27, 0.22, 0.14], { color: GOLD });
    });
  },
  retreat: (w, c) => {
    w.pack((g) => {
      const pole = group(g, 0, -0.1, 0.05), cloth: THREE.Group[] = [];
      w.add(pole, 'tube', [0.022, 1.25, 0.022], [0, 0.5, 0], { color: WOOD });
      let at: THREE.Object3D = group(pole, 0, 0.88, 0);
      for (let i = 0; i < 3; i++) { const part = group(at, i ? 0.2 : 0, 0, 0); w.add(part, 'box', [0.21, 0.36, 0.025], [0.1, 0, 0], { color: WHITE, glow: 0.35 }); cloth.push(part); at = part; }
      w.moves.push((s) => {
        const busy = s.p.reloadT > 0;
        pole.rotation.z = busy ? sin(s.time * 15) * 0.55 : 0.12;
        cloth.forEach((part, i) => { part.rotation.y = sin(s.time * (busy ? 16 : 5) - i * 1.1) * 0.35; });
      });
    });
    for (let i = 0; i < c.n; i++) w.add(w.body, 'box', [0.13, 0.17, 0.03], [-0.08 + i * 0.16, -0.38, -0.55], { color: i ? RED : '#4dabff', turn: [-0.7, 0, 0], glow: 0.4 });
  },
  box: () => {}, // never worn: the two cards inside take its place
  // ---------- Legendary ----------
  sore: (w) => {
    w.pack((g) => {
      w.add(g, 'box', [0.42, 0.42, 0.13], [0, 0.12, 0.08], { color: '#8a88a8', tier: 0 });
      w.add(g, 'tube', [0.21, 0.13, 0.21], [0, 0.33, 0.08], { color: '#8a88a8', turn: [PI / 2, 0, 0], tier: 0 });
      w.add(g, 'box', [0.05, 0.26, 0.03], [0, 0.24, 0.16], { glow: 0.9 });
      w.add(g, 'box', [0.18, 0.05, 0.03], [0, 0.29, 0.16], { glow: 0.9 });
      for (const x of [-0.2, 0.05, 0.22]) w.add(g, 'cone', [0.04, 0.14, 0.04], [x, -0.05, 0.17], { color: GREEN });
    });
    w.add(w.body, 'ring', [0.63, 0.63, 0.8], [0, 0, 0], { turn: [0, PI / 2, 0], color: '#d0d8f8', glow: 0.1, tier: 0 });
    const wisps = [0, 1, 2].map((i) => w.add(w.above, 'ball', [0.07, 0.1, 0.07], [0, 0, 0], { fade: 0.6, glow: 1.2, tier: i ? 1 : 3 }));
    w.moves.push((s) => wisps.forEach((o, i) => { const a = s.time * 1.8 + i * 2.1; o.position.set(cos(a) * 0.85, -0.7 + sin(a * 1.7) * 0.2, sin(a) * 0.85); }));
  },
  one: (w) => {
    w.gunColor = GOLD;
    w.add(w.gun, 'tube', [w.width * 0.8, 0.34, w.width * 0.8], [0, w.width + 0.05, -0.08], { turn: [PI / 2, 0, 0], color: '#ffe07a', glow: 0.3 });
    const round = w.add(w.gun, 'cone', [w.width * 0.8, 0.14, w.width * 0.8], [0, w.width + 0.05, -0.32], { turn: [-PI / 2, 0, 0], color: '#ffe07a', glow: 0.7 });
    around(3, 0, (_x, _z, a) => w.add(w.gun, 'ring', [w.width * 1.5, w.width * 1.5, 0.5], [0, 0, -w.length * (0.4 + a / 12)], { glow: 0.1 }));
    for (const x of [-0.21, 0.21]) w.add(w.face, 'box', [0.34, 0.2, 0.04], [x, 0.15, -0.66], { color: DARK, tier: 1, glow: 0, turn: [0, -x * 0.9, 0] });
    w.add(w.face, 'box', [0.8, 0.045, 0.045], [0, 0.26, -0.655], { color: GOLD, glow: 0.6 });
    w.add(w.hand, 'ball', 0.15, [0, 0, 0], { glow: 0.4 });
    w.add(w.gun, 'ball', 0.13, [0, -0.2, 0.12], { glow: 0.4 });
    w.moves.push((s) => { round.visible = s.p.ammo > 0; });
  },
  angle: (w) => {
    const all = group(w.orbit, 0, 0.15, 0), sides: Piece[] = [], a = 0.42;
    const frame = group(all, 0, 0, 1.25);
    for (let i = 0; i < 3; i++) {
      const g = group(frame);
      g.rotation.z = i * TAU / 3;
      sides.push(w.add(g, 'box', [a * 1.75, 0.1, 0.1], [0, -a * 0.5, 0], { glow: 0.8 }));
    }
    const eye = w.add(frame, 'ball', [0.12, 0.08, 0.06], [0, 0, 0], { color: WHITE, glow: 1.4 });
    const wing = group(frame, 0.4, 0.05, 0);
    for (let i = 0; i < 4; i++) w.add(wing, 'ball', [0.26 - i * 0.04, 0.05, 0.03], [0.18, 0.12 - i * 0.09, 0], { color: WHITE, turn: [0, 0, 0.5 - i * 0.2], glow: 0.5 });
    w.moves.push((s) => {
      const gone = s.p.fx.angle / POWER.angleEvery;
      all.rotation.y = s.time * 1.9;
      frame.position.y = sin(s.time * 2.4) * 0.1;
      sides.forEach((o, i) => { o.position.y = -a * (0.5 + gone * 1.6); o.rotation.z = gone * (4 + i); o.glow = gone ? 0.05 : 0.8 + 0.3 * sin(s.time * 5); o.scale.x = a * 1.75 * (1 - 0.6 * gone); });
      eye.visible = !gone;
      wing.rotation.y = sin(s.time * 7) * 0.5;
    });
  },
  rush: (w) => {
    const clock = group(w.ground, 0, 0.05, 0);
    w.add(clock, 'ring', [1.15, 1.15, 0.35], [0, 0, 0], { turn: [PI / 2, 0, 0], glow: 0.7 });
    around(12, 0.98, (x, z, a) => w.add(clock, 'box', [0.05, 0.02, Math.round(a / TAU * 12) % 3 ? 0.12 : 0.24], [x, 0, z], { turn: [0, a, 0], glow: 1 }));
    const hands = [0.8, 0.5].map((l, i) => { const g = group(clock); w.add(g, 'box', [0.06 + i * 0.03, 0.025, l], [0, 0.01, -l / 2], { glow: 1.1, color: i ? WHITE : RED }); return g; });
    const edge = group(w.ground, 0, 0.05, 0);
    around(24, POWER.rushReach, (x, z, a) => w.add(edge, 'box', [0.5, 0.03, 0.05], [x, 0, z], { turn: [0, a, 0], glow: 0.9 }));
    w.moves.push((s) => { hands[0].rotation.y = -s.time * 6; hands[1].rotation.y = -s.time * 0.5; edge.rotation.y = s.time * 0.12; edge.scale.setScalar(1 / s.p.stats.size); });
  },
  moon: (w) => {
    const moon = group(w.above, 0.75, 0.2, 0.2), k = 0.3;
    w.add(moon, 'orb', k, [0, 0, 0], { color: '#fff2c0', glow: 0.75 });
    for (const [x, y, z] of [[0.16, 0.12, 0.2], [-0.2, -0.05, 0.16], [0.05, -0.2, 0.18]]) w.add(moon, 'ball', [0.06, 0.06, 0.03], [x, y, z], { color: '#d8c890', glow: 0.4 });
    w.add(moon, 'ball', [0.075, 0.09, 0.04], [0.11, 0.03, -0.27], { color: WHITE, glow: 0.8 });
    w.add(moon, 'ball', [0.035, 0.045, 0.03], [0.11, 0.03, -0.31], { color: DARK, glow: 0 });
    w.add(moon, 'box', [0.11, 0.02, 0.03], [-0.11, 0.02, -0.285], { color: DARK, glow: 0 }); // the other eye sleeps
    w.add(moon, 'cone', [0.27, 0.4, 0.27], [0.08, 0.33, 0], { color: '#5a6aff', turn: [0, 0, -0.4] });
    w.add(moon, 'ball', 0.07, [0.18, 0.52, 0], { color: WHITE });
    const stars = group(moon);
    around(6, 0.55, (x, z) => w.add(stars, 'gem', 0.055, [x, sin(x * 9) * 0.2, z], { glow: 1.4, color: '#fff2a0' }));
    const all = moon.getObjectsByProperty('isObject3D', true).filter((o) => o instanceof Piece);
    let low = 0;
    w.moves.push((s) => {
      low += (s.low - low) * min(1, s.dt * 15);
      moon.rotation.y = s.way;
      moon.position.y = 0.2 - low + sin(s.time * 1.7) * 0.08;
      stars.rotation.y = s.time * 1.1;
      for (const o of all) o.fade = s.followed && low > 0.1 ? 0.5 : 1; // below a roof it is right beside the crosshair
    });
  },
  cheque: (w) => {
    w.add(w.gun, 'tube', [0.11, 0.22, 0.11], [0, w.width + 0.1, 0.08], { turn: [0, 0, PI / 2], color: WHITE });
    let at: THREE.Object3D = group(w.gun, 0, w.width + 0.2, 0.1), paid = 0;
    const strips: THREE.Group[] = [];
    for (let i = 0; i < 14; i++) {
      const g = group(at, 0, 0, i ? 0.26 : 0);
      w.add(g, 'box', [0.2, 0.012, 0.27], [0, 0, 0.13], { color: WHITE, glow: 0.3, tier: 0 });
      w.add(g, 'box', [0.13, 0.016, 0.035], [0, 0, 0.09], { color: RED, glow: 0.5 });
      w.add(g, 'box', [0.09, 0.016, 0.035], [0.02, 0, 0.19], { glow: 0.5 });
      strips.push(g);
      at = g;
    }
    for (const x of [-1, 1]) w.add(w.body, 'cone', [0.1, 0.26, 0.05], [x * 0.52, -0.32, -0.28], { color: WHITE, turn: [0.5, 0, x * 1.9] });
    over(5, ([x, y, z], i) => w.add(w.body, 'box', [0.13, 0.09, 0.02], [x * 0.62, y * 0.5, z * 0.62], { color: RED, turn: [0, Math.atan2(x, z), i], glow: 0.7 }));
    w.moves.push((s) => {
      if (s.p.ammo === 0 && s.kick > 0.95) paid = min(11, paid + 0.5);
      if (s.p.reloadT > 0) paid = max(0, paid - s.dt * 6);
      strips.forEach((g, i) => { g.visible = i < 3 + paid; g.rotation.x = (i ? 0.06 - 0.05 * s.speed : 0.5 - 0.35 * s.speed) + sin(s.time * 6 - i * 0.8) * 0.16; g.rotation.y = sin(s.time * 2.3 - i * 0.5) * 0.12; });
    });
  },
  vacuum: (w) => {
    w.pack((g) => {
      w.add(g, 'tube', [0.27, 0.55, 0.27], [0, 0.08, 0.16], { tier: 3 });
      w.add(g, 'half', [0.27, 0.2, 0.27], [0, 0.35, 0.16], { color: '#4a34b8' });
      w.add(g, 'ring', [0.28, 0.28, 0.6], [0, 0.02, 0.16], { color: WHITE, turn: [PI / 2, 0, 0], glow: 0.1 });
      w.add(g, 'tube', [0.11, 0.05, 0.11], [0, 0.16, 0.42], { color: '#7dffb0', turn: [PI / 2, 0, 0], glow: 0.7 });
      for (const x of [-1, 1]) w.add(g, 'tube', [0.12, 0.07, 0.12], [x * 0.24, -0.24, 0.16], { color: DARK, turn: [0, 0, PI / 2] });
    });
    // The hose runs from the back around the side to the gun, which ends in a wide mouth.
    for (let i = 0; i < 11; i++) { const t = i / 10; w.add(w.body, 'ring', [0.085, 0.085, 0.75], [0.2 + 0.56 * sin(t * 1.9), 0.3 - 0.35 * t, 0.62 - 0.85 * t], { color: i % 2 ? DARK : '#6a5a90', turn: [0, 0.5 - t * 1.2, 0] }); }
    const mouth = w.add(w.tip, 'cone', [w.width * 2.6, 0.26, w.width * 1.5], [0, 0, 0.02], { turn: [PI / 2, 0, 0], color: '#4a34b8', tier: 1 });
    const rings = [0, 1, 2].map(() => w.add(w.tip, 'ring', [0.2, 0.2, 0.3], [0, 0, 0], { glow: 1.6 }));
    w.moves.push((s) => {
      const on = !beforeVacuum(s.p) && s.p.reloadT <= 0;
      mouth.glow = on ? 0.8 : 0.1;
      rings.forEach((o, i) => { const t = 1 - ((s.time * 1.6 + i / 3) % 1); o.visible = on; o.position.z = -0.15 - t * 0.7; o.scale.set(0.1 + t * 0.35, 0.1 + t * 0.35, 0.3); });
    });
  },
  piano: (w) => w.hat(0.66, (g) => {
    const piano = group(g, 0, 0.14, 0), lid = group(piano, 0, 0.2, 0.22);
    w.add(piano, 'box', [0.8, 0.26, 0.5], [0, 0.05, 0], { color: '#3a2068', tier: 1 });
    w.add(piano, 'box', [0.74, 0.05, 0.17], [0, 0.03, -0.31], { color: WHITE, glow: 0.15 });
    for (const i of [0, 1, 3, 4, 5]) w.add(piano, 'box', [0.05, 0.06, 0.1], [-0.27 + i * 0.108, 0.05, -0.28], { color: DARK, glow: 0 });
    w.add(lid, 'box', [0.8, 0.03, 0.48], [0, 0.0, -0.22], { color: '#5a3a8a', tier: 3 });
    for (const x of [-0.33, 0.33]) w.add(piano, 'tube', [0.035, 0.2, 0.035], [x, -0.14, -0.16], { color: GOLD });
    w.add(piano, 'tube', [0.02, 0.4, 0.02], [0, 0.5, 0.05], { color: '#d8b08a' });
    w.moves.push((s) => {
      piano.rotation.z = sin(s.time * 2.5) * 0.06;
      lid.rotation.x = 0.45 + 0.15 * sin(s.time * 4);
    });
  }),
  sale: (w) => {
    // Price tags on a string, and a loud sign on the back.
    const colors = [RED, '#ffe03d', WHITE], tags = group(w.orbit, 0, -0.18, 0), all: THREE.Group[] = [];
    w.add(tags, 'ring', [0.98, 0.98, 0.16], [0, 0.14, 0], { color: WOOD, turn: [PI / 2, 0, 0], glow: 0.1 });
    around(12, 0.98, (x, z, a) => {
      const g = group(tags, x, 0.12, z), i = Math.round((a / TAU) * 12);
      g.rotation.y = a;
      w.add(g, 'box', [0.24, 0.2, 0.025], [0, -0.16, 0], { color: colors[i % 3], glow: 0.2, tier: 1 });
      w.add(g, 'cone', [0.12, 0.1, 0.02], [0, -0.01, 0], { color: colors[i % 3], glow: 0.2 });
      all.push(g);
    });
    w.pack((g) => {
      const sign = group(g, 0, 0.5, 0.06);
      w.add(g, 'tube', [0.025, 0.8, 0.025], [0, 0.1, 0.06], { color: WOOD });
      for (const a of [0, PI / 4]) w.add(sign, 'box', [0.5, 0.5, 0.05], [0, 0, 0], { color: RED, turn: [0, 0, a], glow: 0.3, tier: 1 });
      for (const z of [-0.035, 0.035]) { w.add(sign, 'tube', [0.035, 0.36, 0.015], [0, 0, z], { color: WHITE, turn: [0, 0, z > 0 ? -0.6 : 0.6], glow: 1 }); for (const s of [-1, 1]) w.add(sign, 'ball', [0.07, 0.07, 0.02], [s * 0.12 * (z > 0 ? -1 : 1) * -1, s * -0.1, z], { color: WHITE, glow: 1 }); }
      w.moves.push((s) => { sign.rotation.z = sin(s.time * 3) * 0.15; });
    });
    let fast = 0, turn = 0;
    w.moves.push((s) => {
      fast = s.p.reloadT > 0 ? 1 : max(0, fast - s.dt * 2);
      turn += s.dt * (1 + 11 * fast);
      tags.rotation.y = turn;
      all.forEach((g, i) => { g.rotation.x = -0.15 - fast * 1.1 + sin(s.time * 6 + i) * 0.1; });
    });
  },
  copy: (w) => {
    for (const x of [-0.21, 0.21]) w.add(w.face, 'ring', [0.19, 0.19, 0.45], [x, 0.14, -0.665], { color: DARK, tier: 1 });
    w.add(w.face, 'box', [0.1, 0.03, 0.03], [0, 0.17, -0.68], { color: DARK });
    w.add(w.face, 'ball', [0.1, 0.15, 0.13], [0, 0.0, -0.7], { color: '#ffb08a' });
    for (const x of [-1, 1]) w.add(w.face, 'ball', [0.16, 0.06, 0.06], [x * 0.12, -0.12, -0.66], { color: '#3a2418', turn: [0, 0, -x * 0.3] });
    for (const x of [-1, 1]) w.add(w.face, 'box', [0.2, 0.06, 0.05], [x * 0.21, 0.36, -0.62], { color: '#3a2418', turn: [0, 0, -x * 0.15] });
  },
};
