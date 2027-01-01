// How the cards that do something on a hit change a character.
import * as THREE from 'three';
import type { Family } from '../../../sim/cards/cards.ts';
import { Piece } from '../crowd.ts';
import { WHITE, DARK, METAL, RED, GREEN, ICE, sin, cos, PI, max, min, group, around } from './kit.ts';
import type { Look } from './kit.ts';

export const HITS_LOOKS = {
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
} satisfies Partial<Record<Family, Look>>;
