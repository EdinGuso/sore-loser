import * as THREE from 'three';
import { cone, part, small, std, tube } from './parts.ts';

const PALE = std('#f4efff', 0.25), GOLD = std('#ffd83d', 0.5), RED = std('#ff5dc8', 0.4), GREEN = std('#5dff8f', 0.4);

/** Something on the head for each place in a match, so that players can be told apart without their colours. */
const HEADS: ((g: THREE.Group) => void)[] = [
  // antenna
  (g) => { part(g, tube, PALE, [0.025, 0.4, 0.025], [0, 0.75, 0]); part(g, small, GOLD, [0.09, 0.09, 0.09], [0, 0.98, 0]); },
  // horns
  (g) => { for (const x of [-1, 1]) part(g, cone, PALE, [0.11, 0.38, 0.11], [x * 0.33, 0.68, 0]).rotation.z = -x * 0.5; },
  // cap
  (g) => { part(g, small, RED, [0.42, 0.24, 0.42], [0, 0.5, 0.02]); part(g, tube, RED, [0.3, 0.04, 0.3], [0, 0.5, -0.4]); },
  // bow
  (g) => {
    for (const x of [-1, 1]) part(g, cone, RED, [0.16, 0.28, 0.1], [x * 0.17, 0.7, 0]).rotation.z = x * Math.PI / 2;
    part(g, small, PALE, [0.08, 0.08, 0.08], [0, 0.7, 0]);
  },
  // bolt
  (g) => {
    part(g, cone, GOLD, [0.12, 0.36, 0.07], [0.05, 0.98, 0]);
    part(g, cone, GOLD, [0.12, 0.36, 0.07], [-0.05, 0.74, 0]).rotation.z = Math.PI;
  },
  // leaf
  (g) => {
    part(g, tube, GREEN, [0.025, 0.24, 0.025], [0, 0.7, 0]);
    for (const x of [-1, 1]) part(g, small, GREEN, [0.2, 0.05, 0.11], [x * 0.18, 0.84, 0]).rotation.z = x * 0.45;
  },
  // crown
  (g) => {
    part(g, tube, GOLD, [0.27, 0.12, 0.27], [0, 0.62, 0]);
    for (let i = 0; i < 5; i++) part(g, cone, GOLD, [0.07, 0.2, 0.07], [Math.cos(i * 1.257) * 0.22, 0.75, Math.sin(i * 1.257) * 0.22]);
  },
  // propeller
  (g) => { part(g, tube, PALE, [0.03, 0.26, 0.03], [0, 0.72, 0]); part(g, small, RED, [0.42, 0.03, 0.07], [0, 0.86, 0]); },
];

export function head(place: number): THREE.Group {
  const g = new THREE.Group();
  HEADS[place % HEADS.length](g);
  return g;
}
