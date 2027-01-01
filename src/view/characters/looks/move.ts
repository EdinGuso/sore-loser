// How the cards for moving change a character.
import * as THREE from 'three';
import { CARDS } from '../../../sim/cards/cards.ts';
import type { Family } from '../../../sim/cards/cards.ts';
import { Piece } from '../crowd.ts';
import { WHITE, DARK, GOLD, WOOD, RED, sin, PI, max, min, random, group, around } from './kit.ts';
import type { Look } from './kit.ts';

export const MOVE_LOOKS = {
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
} satisfies Partial<Record<Family, Look>>;
