// What happens between two fights: the next arena, the places to start, and the card pick.
import { arenasFor } from '../arenas/arenas.ts';
import { BODY, ROUND } from '../config.ts';
import { atan2, copy, hypot, v3 } from '../math.ts';
import type { V3 } from '../math.ts';
import { makeOffer } from '../cards/offer.ts';
import type { Match } from './match.ts';
import type { Player } from './state.ts';
import { isIn } from './body.ts';

/** The arenas for this match take turns in a random order. None comes twice in a row, unless there is only one. */
export function nextArena(m: Match): number {
  if (!m.arenas.length) {
    const { arenas } = m.rules, left = arenasFor(m.largest, arenas);
    while (left.length) m.arenas.push(left.splice(Math.floor(m.rng() * left.length), 1)[0]);
    if (m.arenas[0] === m.arenaIndex) m.arenas.push(m.arenas.shift()!);
  }
  return m.arenas.shift()!;
}

export function startFight(m: Match): void {
  m.fight++;
  m.arenaIndex = nextArena(m);
  m.placePlayers();
}

/**
 * Puts a player there, or where that place is not free for somebody so large, at the nearest one that is on the same platform.
 * side: 1 or -1, so that both teams search the same way.
 */
export function settle(m: Match, p: Player, spot: V3, side: number, mates: Player[]): void {
  const { boxes } = m, r = BODY.half * p.stats.size;
  const free = (x: number, z: number): boolean => {
    p.pos = v3(x, spot.y, z);
    return !boxes.some((b) => isIn(m, p, b)) && !mates.some((q) => hypot(q.pos.x - x, q.pos.z - z) < r + BODY.half * q.stats.size);
  };
  const floor = boxes.find((b) => b.max.y === spot.y && spot.x > b.min.x && spot.x < b.max.x && spot.z > b.min.z && spot.z < b.max.z);
  if (free(spot.x, spot.z) || !floor) return;
  let best = Infinity, at = spot;
  for (let i = -40; i <= 40; i++) for (let k = -40; k <= 40; k++) { // up to 10 m away
    const x = spot.x + (i * side) / 4, z = spot.z + (k * side) / 4, d = i * i + k * k;
    if (d >= best || x < floor.min.x || x > floor.max.x || z < floor.min.z || z > floor.max.z || !free(x, z)) continue;
    best = d;
    at = v3(x, spot.y, z);
  }
  p.pos = copy(at);
}

/** Puts everybody at their place. */
export function placePlayers(m: Match): void {
  m.setPhase(ROUND.intro > 0 ? 'intro' : 'countdown');
  m.clock = 0;
  m.played = false;
  m.bullets = [];
  m.past = [];
  m.picks = [];
  m.panes = [];
  m.swaps = [];
  m.born = [];
  m.dealt = '';
  const placed = [0, 0];
  for (const p of m.players) p.stats = m.statsOf(p);
  for (const p of m.players) {
    // Sides change with every fight, and so do the places within a team.
    const size = m.rules.teams.filter((t) => t === p.team).length;
    const side = (p.team + m.fight) % 2, mates = m.players.slice(0, p.id).filter((q) => q.team === p.team);
    settle(m, p, m.arena.spawns[side][(placed[p.team]++ + m.fight) % size], side ? -1 : 1, mates);
    p.prev = copy(p.pos);
    p.vel = v3();
    p.yaw = atan2(p.pos.x, p.pos.z);
    p.pitch = 0;
    p.alive = true;
    p.grounded = true;
    m.ready(p);
  }
  m.events.push({ type: 'fightStart' });
}

export function offerCards(m: Match, to: Player[]): void {
  // Everything random is drawn now, so the order of the clicks does not change what comes next.
  const most = Math.max(...m.score);
  m.picks = to.map(({ id }) => {
    const p = m.players[id];
    const { offer, box, dry } = makeOffer(m.rng, p.cards, m.enemies(p).map((q) => q.cards), most - m.score[p.team], p.dry, m.rules.quality);
    p.dry = dry;
    return { id, offer, box, fallback: Math.floor(m.rng() * 3), chosen: null };
  });
  m.setPhase('pick');
}

export function afterPicks(m: Match): void {
  if (!m.opening) startFight(m);
  else if (++m.opened < m.rules.startCards) offerCards(m, m.players);
  else m.placePlayers();
}

/** Takes card i for a player. False when this player has nothing to pick or no such card. */
export function pick(m: Match, id: number, i: number): boolean {
  const p = m.phase === 'pick' && m.picks.find((x) => x.id === id);
  if (!p || p.chosen !== null || !p.offer[i]) return false;
  p.chosen = i;
  for (const card of p.offer[i] === 'box' ? p.box : [p.offer[i]]) {
    m.players[id].cards.push(card);
    m.events.push({ type: 'picked', id, card });
  }
  if (m.picks.every((x) => x.chosen !== null)) m.setPhase('reveal');
  return true;
}
