import type { Object3D } from 'three';
import type { Wearer } from './looks/looks.ts';

const PALE = '#f4efff', GOLD = '#ffd83d', PINK = '#ff5dc8', GREEN = '#5dff8f';

/** Something on the head for each place in a match, so that players can be told apart without their colours. */
const HEADS: ((w: Wearer, g: Object3D) => void)[] = [
  // antenna
  (w, g) => { w.add(g, 'tube', [0.025, 0.4, 0.025], [0, 0.2, 0], { color: PALE }); w.add(g, 'ball', 0.09, [0, 0.43, 0], { color: GOLD, glow: 0.5 }); },
  // horns
  (w, g) => { for (const x of [-1, 1]) w.add(g, 'cone', [0.11, 0.38, 0.11], [x * 0.3, 0.12, 0], { color: PALE, turn: [0, 0, -x * 0.5] }); },
  // cap
  (w, g) => { w.add(g, 'half', [0.42, 0.26, 0.42], [0, -0.05, 0.02], { color: PINK, glow: 0.3 }); w.add(g, 'tube', [0.3, 0.04, 0.3], [0, -0.04, -0.36], { color: PINK, glow: 0.3 }); },
  // bow
  (w, g) => {
    for (const x of [-1, 1]) w.add(g, 'cone', [0.16, 0.28, 0.1], [x * 0.17, 0.12, 0], { color: PINK, glow: 0.3, turn: [0, 0, x * Math.PI / 2] });
    w.add(g, 'ball', 0.08, [0, 0.12, 0], { color: PALE });
  },
  // bolt
  (w, g) => {
    w.add(g, 'cone', [0.12, 0.36, 0.07], [0.05, 0.42, 0], { color: GOLD, glow: 0.5 });
    w.add(g, 'cone', [0.12, 0.36, 0.07], [-0.05, 0.18, 0], { color: GOLD, glow: 0.5, turn: [0, 0, Math.PI] });
  },
  // leaf
  (w, g) => {
    w.add(g, 'tube', [0.025, 0.24, 0.025], [0, 0.12, 0], { color: GREEN });
    for (const x of [-1, 1]) w.add(g, 'ball', [0.2, 0.05, 0.11], [x * 0.18, 0.28, 0], { color: GREEN, glow: 0.3, turn: [0, 0, x * 0.45] });
  },
  // crown
  (w, g) => {
    w.add(g, 'tube', [0.27, 0.12, 0.27], [0, 0.06, 0], { color: GOLD, glow: 0.4 });
    for (let i = 0; i < 5; i++) w.add(g, 'cone', [0.07, 0.2, 0.07], [Math.cos(i * 1.257) * 0.22, 0.2, Math.sin(i * 1.257) * 0.22], { color: GOLD, glow: 0.4 });
  },
  // propeller
  (w, g) => { w.add(g, 'tube', [0.03, 0.26, 0.03], [0, 0.14, 0], { color: PALE }); w.add(g, 'ball', [0.42, 0.03, 0.07], [0, 0.28, 0], { color: PINK, glow: 0.4 }); },
];

/** On top of all other hats. */
export const head = (w: Wearer, place: number): void => w.hat(0.3, (g) => HEADS[place % HEADS.length](w, g));
