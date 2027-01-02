// What most tests of the rules begin with: a fight that is already on, a bullet in the air, and whether somebody is inside a block.
import type { Arena } from '../../src/sim/arenas/arenas.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { BODY, GUN, ROUND } from '../../src/sim/config.ts';
import { v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import type { Bullet, Cmd, GameEvent, Player } from '../../src/sim/match/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import './no-intro.ts';

/** The first step of a fight without a time limit, in the arena with this name or in just this version of one. cards: those of each player. */
export function fight(where: string | Arena, cards: CardId[][] = [], rules: Partial<Rules> = {}): Match {
  const name = typeof where === 'string' ? where : where.name, m = new Match(cleanRules({ timeLimit: 0, arenas: [name], ...rules }), 1), s = m.save();
  if (typeof where !== 'string') Object.defineProperty(m, 'arena', { value: where });
  s.players.forEach((p, i) => { p.cards = cards[i] ?? []; });
  m.load({ ...s, phase: 'reveal', phaseT: 99 });
  step(m); // everybody gets a place, full health and all that the cards give at the start
  m.phaseT = ROUND.countdown;
  step(m);
  if (m.phase !== 'fight') throw new Error('the fight has not begun');
  if (m.arena.name !== name) throw new Error(`the fight is in ${m.arena.name}, not in ${name}`); // the rules drop a name that they do not know
  m.events = [];
  return m;
}
/** Player 0 does what `mine` says, all others nothing. Returns what has happened. */
export function step(m: Match, mine: Partial<Cmd> = {}): GameEvent[] {
  m.events = [];
  m.step(m.players.map((_, i) => ({ ...idleCmd(), ...(i ? {} : mine) })));
  return m.events;
}
/** Puts players somewhere, without any speed. */
export const put = (m: Match, ...at: V3[]): void => at.forEach((pos, i) => Object.assign(m.players[i], { pos: { ...pos }, prev: { ...pos }, vel: v3() }));
/** The block in which a player is, if any. by: how deep at least. */
export function inside(m: Match, { pos: { x, y, z }, stats: { size } }: Player, by = 0): Box | undefined {
  const h = BODY.half * size - by, tall = BODY.height * size - by;
  return m.boxes.find((b) => x + h > b.min.x && x - h < b.max.x && z + h > b.min.z && z - h < b.max.z && y + tall > b.min.y && y + by < b.max.y);
}
/** Player 0 has fired it, unless `more` says something else. */
export const bullet = (pos: V3, vel: V3, more: Partial<Bullet> = {}): Bullet => ({
  id: 900, owner: 0, by: 0, pos, prev: { ...pos }, vel, damage: GUN.damage, size: 0.16, bounces: 0, homing: 0, blast: 0, life: 3, child: false, look: 0, pierce: 0, skip: -1, back: 0, mode: 0, thrown: 0, turn: null, ...more,
});
