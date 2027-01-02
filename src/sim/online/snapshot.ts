// The state of a match as the host sends it, and how a guest takes it over.
import { ARENAS } from '../arenas/arenas.ts';
import { isCardId } from '../cards/cards.ts';
import type { CardId } from '../cards/cards.ts';
import { clamp, copy, v3 } from '../math.ts';
import type { V3 } from '../math.ts';
import { FX, noFx } from '../cards/powers.ts';
import type { Match } from '../match/match.ts';
import { inReach, MAX_CARDS, PHASES, MAX_BULLETS } from '../match/state.ts';
import type { MatchState, Player } from '../match/state.ts';

export function save(m: Match): MatchState {
  const { score, fights, phase, phaseT, clock, fight, arenaIndex, winner, opened, picks, panes } = m;
  return {
    score, fights, phase, phaseT, clock, fight, arenaIndex, winner, opened, picks, panes,
    players: m.players.map(({ stats: _s, prev: _p, team: _t, ...rest }) => ({ ...rest, fx: { ...rest.fx } })),
    bullets: m.bullets.map(({ prev: _p, first: _f, ...b }) => b),
  };
}

/** Takes over a state from the network. Everything is checked, because the other side could send anything. */
export function load(m: Match, s: MatchState): void {
  const num = (x: unknown): number => { if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error('bad state'); return x; };
  const vec = (a: V3): V3 => v3(num(a.x), num(a.y), num(a.z));
  const place = (a: V3): V3 => { if (!inReach(a)) throw new Error('bad place'); return vec(a); };
  const id = (x: unknown): number => { if (!Number.isInteger(x) || !m.players[x as number]) throw new Error('bad player'); return x as number; };
  const team = (x: unknown): number => (x === 1 ? 1 : 0);
  const cards = (a: unknown[]): CardId[] => a.slice(0, MAX_CARDS).filter(isCardId);
  m.score = m.score.map((_, i) => num(s.score[i]));
  m.fights = m.fights.map((_, i) => num(s.fights[i]));
  m.phase = PHASES.includes(s.phase) ? s.phase : 'countdown';
  m.phaseT = num(s.phaseT);
  m.clock = num(s.clock);
  m.late = 0;
  m.ahead = null;
  m.fight = num(s.fight);
  m.arenaIndex = clamp(Math.floor(num(s.arenaIndex)), 0, ARENAS.length - 1);
  m.winner = s.winner === null ? null : team(s.winner); // before the panes, because it can decide the arena
  m.opened = clamp(Math.floor(num(s.opened)), 0, m.rules.startCards);
  const panes = s.panes.slice(0, m.arena.boxes.length).filter(([i]) => m.arena.boxes[i]?.glass).map(([i, hp]): [number, number] => [i, num(hp)]);
  if (panes.join() !== m.panes.join()) m.panes = panes;
  m.picks = s.picks.slice(0, m.players.length).map((p) => {
    const offer = cards(p.offer).slice(0, 3);
    return { id: id(p.id), offer, box: cards(p.box).slice(0, 2), fallback: num(p.fallback), chosen: p.chosen === null || !offer[p.chosen] ? null : p.chosen };
  });
  m.players.forEach((p, i) => {
    const own = cards(s.players[i].cards);
    if (own.join() !== p.cards.join()) p.cards = own;
  });
  const dealt = `${m.fun}|${m.players.map((p) => p.cards.join()).join('|')}`;
  if (dealt !== m.dealt) for (const p of m.players) p.stats = m.statsOf(p);
  m.dealt = dealt;
  m.players.forEach((p, i) => {
    const n = s.players[i], pos = place(n.pos), fx = noFx();
    for (const k of FX) fx[k] = num(n.fx[k]);
    Object.assign(p, {
      fx, pos, prev: copy(pos), vel: vec(n.vel), yaw: num(n.yaw), pitch: num(n.pitch), hp: num(n.hp), alive: !!n.alive, grounded: !!n.grounded, jumpsLeft: num(n.jumpsLeft), coyote: num(n.coyote), jumpBuf: num(n.jumpBuf),
      ammo: num(n.ammo), reloadT: num(n.reloadT), fireCd: num(n.fireCd), blockT: num(n.blockT), blockCd: num(n.blockCd), seed: num(n.seed), shots: num(n.shots), dry: num(n.dry),
    } satisfies Omit<Player, 'id' | 'team' | 'cards' | 'stats'>); // the type-check names a new field that is missing
  });
  m.bullets = s.bullets.slice(0, MAX_BULLETS).map((b) => {
    const pos = place(b.pos);
    return {
      id: num(b.id), owner: id(b.owner), by: id(b.by), child: !!b.child, look: num(b.look), pos, prev: copy(pos), vel: vec(b.vel), damage: num(b.damage), size: num(b.size), bounces: num(b.bounces), homing: num(b.homing), blast: num(b.blast), life: num(b.life),
      pierce: num(b.pierce), skip: num(b.skip), back: num(b.back), mode: num(b.mode), thrown: num(b.thrown), turn: b.turn && { ...vec(b.turn), at: num(b.turn.at) },
    };
  });
}
