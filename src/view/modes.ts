import { DEADLY, FUN_IDS } from '../sim/rules.ts';
import type { Options } from '../sim/rules.ts';
import type { Plain } from '../words/words.ts';

export interface Mode { name: Plain & ('Classic' | 'Quick' | 'Sniper' | 'Hockey' | 'Chaos'); text: Plain; options: Options }
/** The five modes in the lobby. Each is a set of options, and its face is in who.ts. */
export const MODES: Mode[] = [
  { name: 'Classic', text: 'The normal game', options: {} },
  { name: 'Quick', text: 'Over in a few minutes', options: { rounds: 3, fights: 1 } },
  { name: 'Sniper', text: 'One hit is enough', options: { fun: ['glass'], bulletSpeed: 200, fallDamage: 15, help: false } },
  { name: 'Hockey', text: 'Ice, and falling off is the end', options: { fun: ['ice'], speed: 130, fallDamage: DEADLY } },
  { name: 'Chaos', text: 'Another surprise every round', options: { fun: FUN_IDS, startCards: 3, cardsForAll: true, quality: 3 } },
];

/** What no mode says anything about, so it stays as the host has chosen it. */
const kept = ({ arenas, bots }: Options): Options => ({ ...(arenas && { arenas }), ...(bots !== undefined && { bots }) });
const text = (o: Options): string => JSON.stringify(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));

/** The options after somebody has chosen a mode. */
export const withMode = (mode: Mode, before: Options): Options => ({ ...mode.options, ...kept(before) });
/** The mode that these options belong to, or null for own rules. */
export const modeOf = (o: Options): Mode | null => MODES.find((m) => text(withMode(m, o)) === text(o)) ?? null;
