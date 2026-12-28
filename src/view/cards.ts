import * as THREE from 'three';
import type { CardId } from '../sim/cards.ts';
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

/** Picture and look of every card. n is how many copies the player has, color is the color of the card. */
export const CARD_VIEW: Record<CardId, { icon: string; look: Look }> = {
  big: {
    icon: '<circle cx="32" cy="32" r="21" fill="currentColor"/><circle cx="25" cy="25" r="6" fill="#fff8"/>',
    look: { shape: (g, n) => { g.width *= Math.min(2.2, 1 + n * 0.4); } },
  },
  rapid: {
    icon: '<path d="M8 20h30M8 32h40M8 44h30" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><circle cx="48" cy="20" r="5" fill="#fff"/><circle cx="57" cy="32" r="5" fill="#fff"/><circle cx="48" cy="44" r="5" fill="#fff"/>',
    look: { gun: (g, _n, color) => { part(g, tube, std(color, 0.4), [0.13, 0.09, 0.13], [0, -0.17, -0.1]).rotation.z = Math.PI / 2; } },
  },
  buck: {
    icon: '<path d="M10 32 52 12M10 32h46M10 32l42 20" stroke="currentColor" stroke-width="4"/><circle cx="52" cy="12" r="7" fill="currentColor"/><circle cx="56" cy="32" r="7" fill="currentColor"/><circle cx="52" cy="52" r="7" fill="currentColor"/>',
    look: { shape: (g, n) => { g.barrels = Math.min(7, 1 + n * 2); } },
  },
  bounce: {
    icon: '<path d="M6 14 22 50 38 18 52 46" fill="none" stroke="currentColor" stroke-width="5" stroke-linejoin="round"/><circle cx="54" cy="48" r="7" fill="#fff"/><path d="M6 57h52" stroke="currentColor" stroke-width="4"/>',
    look: {
      gun: (g, n, color, { width }) => {
        for (let i = 0; i < Math.min(3, n); i++) part(g, new THREE.TorusGeometry(width * 1.9, 0.025, 8, 18), std(color, 0.9), [1, 1, 1], [0, 0, -0.18 - i * 0.12]);
      },
    },
  },
  homing: {
    icon: '<circle cx="32" cy="32" r="20" fill="none" stroke="currentColor" stroke-width="5"/><path d="M32 4v16M32 44v16M4 32h16M44 32h16" stroke="currentColor" stroke-width="5"/><circle cx="32" cy="32" r="5" fill="#fff"/>',
    look: {
      gun: (g, _n, color) => {
        part(g, small, std(color, 1.4), [0.06, 0.06, 0.06], [0, 0.24, 0]);
        part(g, tube, METAL, [0.015, 0.16, 0.015], [0, 0.15, 0]);
      },
    },
  },
  boom: {
    icon: '<path d="m32 3 7 16 17-7-7 17 13 7-16 6 5 17-15-9-9 13-4-17-17 3 9-14L3 25l17-3z" fill="currentColor"/><circle cx="32" cy="32" r="8" fill="#fff"/>',
    look: {
      body: ({ body }, n, color) => {
        const spikes = Math.min(9, n * 3);
        for (let i = 0; i < spikes; i++) {
          const a = (i / spikes) * Math.PI * 2;
          part(body, cone, std(color, 0.5), [0.1, 0.32, 0.1], [Math.cos(a) * 0.34, 0.6, Math.sin(a) * 0.34]).rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
        }
      },
    },
  },
  vampire: {
    icon: '<path d="M8 18h48c0 12-6 20-12 20l-5 18-7-16-7 16-5-18C14 38 8 30 8 18z" fill="currentColor"/>',
    look: { body: ({ face }) => { for (const x of [-0.08, 0.08]) part(face, cone, WHITE, [0.035, 0.13, 0.035], [x, -0.2, -0.6]).rotation.x = Math.PI; } },
  },
  tank: {
    icon: '<circle cx="32" cy="34" r="24" fill="currentColor"/><circle cx="24" cy="28" r="5" fill="#fff"/><circle cx="40" cy="28" r="5" fill="#fff"/><path d="M8 40h48" stroke="#0006" stroke-width="5"/>',
    look: { body: ({ body }, _n, color) => { part(body, new THREE.TorusGeometry(0.63, 0.07, 10, 32), std(color, 0.3), [1, 1, 1], [0, -0.12, 0]).rotation.x = Math.PI / 2; } },
  },
  reload: {
    icon: '<path d="M50 20A22 22 0 1 0 54 36" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M56 8v18H38z" fill="currentColor"/>',
    look: { body: ({ body }, _n, color) => { for (const x of [-0.6, 0.6]) part(body, small, std(color, 0.7), [0.13, 0.13, 0.13], [x, 0.02, 0.18]); } },
  },
  guard: {
    icon: '<path d="M32 4 56 13v18c0 15-10 24-24 30C18 55 8 46 8 31V13z" fill="currentColor"/><path d="m21 31 8 9 15-18" fill="none" stroke="#fff" stroke-width="6"/>',
    look: {
      body: ({ orbit }, n, color) => {
        const shards = Math.min(8, n * 2);
        for (let i = 0; i < shards; i++) {
          const a = (i / shards) * Math.PI * 2;
          part(orbit, new THREE.OctahedronGeometry(1), std(color, 1.1), [0.07, 0.2, 0.07], [Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05]).castShadow = false;
        }
      },
    },
  },
};

export function countCards(cards: CardId[]): Map<CardId, number> {
  const counts = new Map<CardId, number>();
  for (const c of cards) counts.set(c, (counts.get(c) ?? 0) + 1);
  return counts;
}
