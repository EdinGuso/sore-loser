// All sounds of the game in one table.
import type { Recipe } from './kit.ts';
import { FIGHT_SOUNDS } from './fight.ts';
import { WORLD_SOUNDS } from './world.ts';
import { CARDS_SOUNDS } from './cards.ts';
import { GREAT_SOUNDS } from './great.ts';
import { HIT_SOUNDS } from './hits.ts';
export type { Recipe } from './kit.ts';

/** Each one is built from layers: click, body, weight below, noise, and what makes it silly. */
export const SOUNDS = { ...FIGHT_SOUNDS, ...WORLD_SOUNDS, ...CARDS_SOUNDS, ...GREAT_SOUNDS, ...HIT_SOUNDS } satisfies Record<string, Recipe>;
export type SoundName = keyof typeof SOUNDS;
