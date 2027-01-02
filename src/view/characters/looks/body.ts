// How the cards for the body change a character, and those of the group Risk and reward.
import * as THREE from 'three';
import type { Family } from '../../../sim/cards/cards.ts';
import { POWER } from '../../../sim/config.ts';
import { Piece } from '../crowd.ts';
import { WHITE, DARK, GOLD, WOOD, RED, GREEN, sin, PI, max, min, TAU, group, around, over } from './kit.ts';
import type { Look } from './kit.ts';

export const BODY_LOOKS = {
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
      let wave = 0;
      w.moves.push((s) => {
        const busy = s.p.reloadT > 0;
        wave += s.dt * (busy ? 16 : 5);
        pole.rotation.z = busy ? sin(s.time * 15) * 0.55 : 0.12;
        cloth.forEach((part, i) => { part.rotation.y = sin(wave - i * 1.1) * 0.35; });
      });
    });
    for (let i = 0; i < c.n; i++) w.add(w.body, 'box', [0.13, 0.17, 0.03], [-0.08 + i * 0.16, -0.38, -0.55], { color: i ? RED : '#4dabff', turn: [-0.7, 0, 0], glow: 0.4 });
  },
  box: () => {}, // never worn: the two cards inside take its place
} satisfies Partial<Record<Family, Look>>;
