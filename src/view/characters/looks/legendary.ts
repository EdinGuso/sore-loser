// How the legendary cards change a character. They are of all groups.
import * as THREE from 'three';
import type { Family } from '../../../sim/cards/cards.ts';
import { POWER } from '../../../sim/config.ts';
import { beforeVacuum, pays } from '../../../sim/cards/powers.ts';
import { Piece } from '../crowd.ts';
import { WHITE, DARK, GOLD, WOOD, RED, GREEN, sin, cos, PI, max, min, TAU, group, around, over } from './kit.ts';
import type { Look } from './kit.ts';

export const LEGENDARY_LOOKS = {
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
      if (s.p.ammo > 0) paid = max(0, paid - s.dt * 6);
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
      const on = !beforeVacuum(s.p) && (s.p.reloadT <= 0 || pays(s.p));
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
} satisfies Partial<Record<Family, Look>>;
