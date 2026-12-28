import * as THREE from 'three';
import { CARDS } from '../sim/cards.ts';
import type { CardId, Family } from '../sim/cards.ts';
import { cone, METAL, part, small, std, tube, WHITE } from './parts.ts';

export interface GunShape { width: number; barrels: number }

interface Looks {
  /** Changes the gun before it is built. */
  shape: (gun: GunShape, n: number) => void;
  /** Adds parts to the gun, which points along -Z. */
  gun: (gun: THREE.Group, n: number, color: string, shape: GunShape) => void;
  /** Adds parts to the body, to the face (turns with the view) or to what circles around the player. */
  body: (at: { body: THREE.Group; face: THREE.Group; orbit: THREE.Group }, n: number, color: string) => void;
}
/** At least one of them, so that every card shows on the character. */
type Look = { [K in keyof Looks]: Pick<Looks, K> & Partial<Looks> }[keyof Looks];

/** Look of every card. n is how many copies the player has, color is the color of the card. */
export const LOOKS: Partial<Record<Family, Look>> = {
  big: { shape: (g, n) => { g.width *= Math.min(2.2, 1 + n * 0.4); } },
  rapid: { gun: (g, _n, color) => { part(g, tube, std(color, 0.4), [0.13, 0.09, 0.13], [0, -0.17, -0.1]).rotation.z = Math.PI / 2; } },
  buck: { shape: (g, n) => { g.barrels = Math.min(7, 1 + n * 2); } },
  bounce: {
      gun: (g, n, color, { width }) => {
        for (let i = 0; i < Math.min(3, n); i++) part(g, new THREE.TorusGeometry(width * 1.9, 0.025, 8, 18), std(color, 0.9), [1, 1, 1], [0, 0, -0.18 - i * 0.12]);
      },
    },
  homing: {
      gun: (g, _n, color) => {
        part(g, small, std(color, 1.4), [0.06, 0.06, 0.06], [0, 0.24, 0]);
        part(g, tube, METAL, [0.015, 0.16, 0.015], [0, 0.15, 0]);
      },
    },
  boom: {
      body: ({ body }, n, color) => {
        const spikes = Math.min(9, n * 3);
        for (let i = 0; i < spikes; i++) {
          const a = (i / spikes) * Math.PI * 2;
          part(body, cone, std(color, 0.5), [0.1, 0.32, 0.1], [Math.cos(a) * 0.34, 0.6, Math.sin(a) * 0.34]).rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
        }
      },
    },
  vampire: { body: ({ face }) => { for (const x of [-0.08, 0.08]) part(face, cone, WHITE, [0.035, 0.13, 0.035], [x, -0.2, -0.6]).rotation.x = Math.PI; } },
  tank: { body: ({ body }, _n, color) => { part(body, new THREE.TorusGeometry(0.63, 0.07, 10, 32), std(color, 0.3), [1, 1, 1], [0, -0.12, 0]).rotation.x = Math.PI / 2; } },
  reload: { body: ({ body }, _n, color) => { for (const x of [-0.6, 0.6]) part(body, small, std(color, 0.7), [0.13, 0.13, 0.13], [x, 0.02, 0.18]); } },
  guard: {
      body: ({ orbit }, n, color) => {
        const shards = Math.min(8, n * 2);
        for (let i = 0; i < shards; i++) {
          const a = (i / shards) * Math.PI * 2;
          part(orbit, new THREE.OctahedronGeometry(1), std(color, 1.1), [0.07, 0.2, 0.07], [Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05]).castShadow = false;
        }
      },
    },
};

/** How many of each family, in the order they were picked. */
export function countCards(cards: CardId[]): Map<Family, number> {
  const counts = new Map<Family, number>();
  for (const id of cards) counts.set(CARDS[id].family, (counts.get(CARDS[id].family) ?? 0) + 1);
  return counts;
}
