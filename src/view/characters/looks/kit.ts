import * as THREE from 'three';
import type { Worn, Wearer } from './looks.ts';

/*
 * What every card does to the character. Each one has its own place, so that all of them can be worn together:
 * hats pile up, things on the back fan out, the gun gets longer and thicker, and of the feet the highest level wins.
 * Level: 1 for each common card of a family, 2 rare, 3 epic, 5 legendary. A part has three forms, from level 1, 3 and 6.
 */

export type Vec = [number, number, number];
export const WHITE = '#f4efff', DARK = '#1b1526', METAL = '#4a4364', GOLD = '#ffc62e', WOOD = '#a8703c', RED = '#ff3d3d', GREEN = '#4fd36a', ICE = '#a8ecff';
export const { sin, cos, PI, max, min, random } = Math;
export const TAU = PI * 2;
export const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

/** A ring of things. */
export const around = (n: number, r: number, put: (x: number, z: number, a: number) => void): void => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; put(sin(a) * r, cos(a) * r, a); } };
/** Points spread evenly over a ball. */
export const over = (n: number, put: (at: Vec, i: number) => void): void => {
  for (let i = 0; i < n; i++) { const y = 1 - (2 * i + 1) / n, r = Math.sqrt(1 - y * y), a = i * 2.4; put([cos(a) * r, y, sin(a) * r], i); }
};

/** How a card looks: puts its parts onto the character. */
export type Look = (w: Wearer, c: Worn) => void;
