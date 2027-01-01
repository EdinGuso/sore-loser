// How the cards for the block change a character.
import type { Family } from '../../../sim/cards/cards.ts';
import { Piece } from '../crowd.ts';
import { WHITE, DARK, METAL, GOLD, WOOD, RED, GREEN, sin, cos, PI, max, min, group, around, over } from './kit.ts';
import type { Look } from './kit.ts';

export const BLOCK_LOOKS = {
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
} satisfies Partial<Record<Family, Look>>;
