// How the cards for bullets change a character.
import type { Family } from '../../../sim/cards/cards.ts';
import { Piece } from '../crowd.ts';
import { WHITE, DARK, WOOD, RED, GREEN, sin, cos, PI, min, random, group, around } from './kit.ts';
import type { Look } from './kit.ts';

export const BULLETS_LOOKS = {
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
    w.moves.push((s) => { drill.rotation.z += s.dt * (5 + 40 * s.kick); });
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
      let flap = 0;
      w.add(wing, 'box', [0.5, 0.1, 0.05], [x * 0.2, 0.14, 0], { turn: [0, 0, x * 0.75], tier: 2 });
      w.add(wing, 'box', [0.5, 0.1, 0.05], [x * 0.2, -0.12, 0], { turn: [0, 0, -x * 0.6], tier: 2 });
      w.moves.push((s) => { flap += s.dt * (s.p.grounded ? 3 : 12); wing.rotation.y = x * (0.35 + 0.25 * sin(flap)); });
    }
  },
  pack: (w, c) => {
    // The kids ride on the shoulders: three with one card, and two more with each further one. The odd one sits left, because the right ones come close to the crosshair of their player.
    for (let i = 0; i <= 2 * c.n; i++) {
      const x = i % 2 ? 1 : -1, kid = group(w.body, x * (0.6 + 0.14 * (i >> 1)), 0.34 + 0.34 * (i >> 1), 0.08);
      w.add(kid, 'ball', 0.23, [0, 0, 0], { glow: 0.3 });
      for (const e of [-1, 1]) { w.add(kid, 'ball', [0.075, 0.095, 0.05], [e * 0.09, 0.05, -0.19], { color: WHITE, glow: 0.3 }); w.add(kid, 'ball', [0.034, 0.045, 0.03], [e * 0.085, 0.045, -0.235], { color: DARK, glow: 0 }); }
      w.add(kid, 'cone', [0.1, 0.17, 0.1], [0, 0.26, 0], { color: ['#ffd83d', '#4dabff', '#5dff8f', '#c77dff'][i % 4], glow: 0.4 });
      let hop = i * 1.3;
      w.moves.push((s) => { hop += s.dt * (4 + 6 * s.speed); kid.position.y = 0.34 + 0.34 * (i >> 1) + Math.abs(sin(hop)) * (0.05 + 0.1 * s.speed); kid.rotation.y = s.way + sin(s.time * 1.7 + i * 2) * 0.4; });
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
} satisfies Partial<Record<Family, Look>>;
