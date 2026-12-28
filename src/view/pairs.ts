import type { Family } from '../sim/cards.ts';
import type { Worn } from './looks.ts';

/** Cards that look special together. Only the picture changes. The first time in a match, a banner shows the name. */
export const PAIRS = {
  bees: ['Bee Season', 'homing', 'buck'],
  popcorn: ['Popcorn', 'boom', 'bounce'],
  planets: ['Solar System', 'orbs', 'bloom'],
  line: ['Final Statement', 'sniper', 'last'],
  ice: ['Ice Sculpture', 'chill', 'glass'],
  redMoon: ['Full Moon', 'vampire', 'moon'],
  money: ['Inflation', 'rapid', 'cheque'],
  dice: ['High Roller', 'one', 'coin'],
  stones: ['Tectonics', 'tank', 'stomp'],
  ribbon: ['Marathon', 'shoes', 'retreat'],
  ballet: ['Bullet Ballet', 'rush', 'small'],
  holy: ['Holy Geometry', 'angle', 'parry'],
  rocket: ['Rocket Poultry', 'recoil', 'jump'],
  burning: ['Unfinished Business', 'sore', ''],
} satisfies Record<string, [string, Family, Family | '']>;
export type Pair = keyof typeof PAIRS;

const LEGENDS: Family[] = ['one', 'angle', 'rush', 'moon', 'cheque', 'copy'];
export function pairsOf(worn: Map<Family, Worn>): Set<Pair> {
  const found = new Set<Pair>();
  for (const [pair, [, a, b]] of Object.entries(PAIRS) as [Pair, [string, Family, Family | '']][]) {
    if (worn.has(a) && (b ? worn.has(b) : LEGENDS.some((f) => worn.has(f)))) found.add(pair);
  }
  return found;
}
