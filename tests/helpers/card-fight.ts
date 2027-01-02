// What the tests of the cards begin with: a fight high above everything, a bullet right before somebody, and what came of it.
import assert from 'node:assert/strict';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { DT, ROUND } from '../../src/sim/config.ts';
import { centre, Match } from '../../src/sim/match/match.ts';
import type { Bullet, Cmd } from '../../src/sim/match/match.ts';
import { v3 } from '../../src/sim/math.ts';
import type { V3 } from '../../src/sim/math.ts';
import { flightOf } from '../../src/sim/cards/powers.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';

export const wait = (m: Match, steps = 1, mine: Partial<Cmd> = {}): void => { for (let i = 0; i < steps; i++) m.step(m.players.map((_, id) => ({ ...idleCmd(), ...(id ? {} : mine) }))); };
export const phase = (m: Match): string => m.phase;
export const place = (m: Match, ...at: V3[]): void => at.slice(0, m.players.length).forEach((pos, i) => Object.assign(m.players[i], { pos, prev: { ...pos }, vel: v3(), grounded: false }));
/** The first fight in the arena Crossing, high above everything. Player 0 is at x = 0, player 1 at x = 10. */
export function fight(cards: CardId[][], rules: Partial<Rules> = {}): Match {
  const m = new Match(cleanRules({ fights: 1, ...rules }), 1), start = m.save();
  start.arenaIndex = 0;
  start.players.forEach((p, i) => { p.cards = cards[i] ?? []; });
  m.load(start);
  for (const p of m.players) Object.assign(p, { hp: p.stats.maxHp, ammo: p.stats.ammo });
  wait(m, Math.ceil(ROUND.countdown / DT) + 1);
  for (const p of m.players) Object.assign(p.fx, { wrap: p.stats.wrap, nap: p.stats.nap, fly: 0 }); // the places to start belong to another arena
  assert.equal(m.phase, 'fight');
  place(m, v3(0, 20, 0), v3(10, 20, 0), v3(0, 20, 5), v3(10, 20, 5));
  m.events = [];
  return m;
}
/** A bullet that player 0 has fired, right before the body of player 1, or the other way round. */
export function hit(m: Match, from = 0, more: Partial<Bullet> = {}): Bullet {
  const s = m.players[from].stats, to = centre(m.players[1 - from]), way = from ? 1 : -1;
  const b: Bullet = {
    id: 900 + m.bullets.length, owner: from, by: from, pos: v3(to.x + way * 2.6, to.y, to.z), prev: v3(), vel: v3(-way * 40, 0, 0), damage: s.damage, size: s.bulletSize,
    bounces: s.bounces, homing: s.homing, blast: s.blast, life: flightOf(s.bulletSpeed), child: false, look: 0, pierce: s.pierce, skip: -1, back: s.back, mode: 0, thrown: 0, turn: null, ...more,
  };
  m.bullets.push(b);
  return b;
}
export const lost = (m: Match, id: number): number => Math.round((m.players[id].stats.maxHp - m.players[id].hp) * 10) / 10;
export const seen = (m: Match, card: string): boolean => m.events.some((e) => e.type === 'effect' && e.card === card);
/** Player 1 shoots at player 0, who blocks right before the bullet arrives. */
export function caught(cards: CardId[], late = false): Match {
  const m = fight([cards]);
  m.players[0].hp = 50;
  if (late) { m.players[0].blockT = 0.1; m.players[0].blockCd = 3; } else wait(m, 1, { block: true });
  hit(m, 1);
  wait(m, 2);
  assert.equal(m.bullets[0]?.owner ?? 0, 0, 'the test did not block');
  return m;
}

export const still = (m: Match, ...at: V3[]): void => m.players.forEach((p, i) => { if (at[i]) Object.assign(p, { pos: { ...at[i] }, vel: v3() }); });
export const modes = (m: Match): number[] => m.bullets.map((b) => b.mode);
