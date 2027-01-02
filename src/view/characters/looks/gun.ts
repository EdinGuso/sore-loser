// How the cards for the gun change a character.
import * as THREE from 'three';
import type { Family } from '../../../sim/cards/cards.ts';
import { POWER } from '../../../sim/config.ts';
import { WHITE, DARK, GOLD, WOOD, sin, cos, PI, max, min, group, around } from './kit.ts';
import type { Look } from './kit.ts';

export const GUN_LOOKS = {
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
    let turn = 0;
    w.moves.push((s) => {
      const busy = s.p.reloadT > 0 ? 1 : 0;
      turn += s.dt * (busy ? 16 : 2.4);
      hands.forEach((g, i) => {
        const home = g.userData.home as THREE.Vector3, a = turn + i * 2.1;
        g.position.set(home.x + cos(a) * 0.12 * busy, home.y + sin(a) * (0.02 + 0.2 * busy), home.z + sin(a * 0.7) * 0.05);
        g.rotation.z = sin(a) * (0.15 + busy);
      });
    });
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
      shine.visible = s.p.ammo === 1 && s.p.reloadT <= 0 && (!s.p.fx.again || s.p.stats.ammo === 1);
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
} satisfies Partial<Record<Family, Look>>;
