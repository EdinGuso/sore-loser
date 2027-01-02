// What the tests of the arenas begin with: a match in a certain arena, time that passes, and every version of every arena.
import assert from 'node:assert/strict';
import { ARENAS, layouts } from '../../src/sim/arenas/arenas.ts';
import type { Arena } from '../../src/sim/arenas/arenas.ts';
import { ROUND } from '../../src/sim/config.ts';
import type { V3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import type { Bullet, Cmd, GameEvent } from '../../src/sim/match/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';

/** A match in the first fight, in the arena with this name or in one of its versions, with the players at these places. */
export function fightIn(where: string | Arena, at: V3[] = [], rules: Partial<Rules> = {}): Match {
  const m = new Match(cleanRules(rules), 1), name = typeof where === 'string' ? where : where.name;
  if (typeof where !== 'string') Object.defineProperty(m, 'arena', { value: where }); // two players are enough to try the large version
  m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === name), phase: 'countdown', phaseT: ROUND.countdown });
  m.players.forEach((p, i) => { p.pos = { ...(at[i] ?? m.arena.spawns[p.team][i >> 1]) }; });
  wait(m);
  assert.equal(m.phase, 'fight');
  m.events = [];
  return m;
}
/** Lets time pass. Player 0 does what mine says. */
export const wait = (m: Match, steps = 1, mine: Partial<Cmd> = {}): GameEvent[] => {
  const from = m.events.length;
  for (let i = 0; i < steps; i++) m.step(m.players.map((_, id) => ({ ...idleCmd(), ...(id ? {} : mine) })));
  return m.events.slice(from);
};
/** Every version of every arena. */
export const each = (run: (a: Arena) => void): void => ARENAS.flatMap(layouts).forEach(run);

export const bullet = (pos: V3, vel: V3, more: Partial<Bullet> = {}): Bullet => ({ id: 9, owner: 0, pos, prev: pos, vel, damage: 25, size: 0.16, bounces: 0, homing: 0, blast: 0, life: 3, by: 0, child: false, look: 0, pierce: 0, skip: -1, back: 0, mode: 0, thrown: 0, turn: null, ...more });
