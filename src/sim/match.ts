import { ARENAS, arenasFor, layoutOf } from './arenas.ts';
import type { Arena } from './arenas.ts';
import { isCardId, LIMITS, statsFor } from './cards.ts';
import type { CardId, Family, Stats } from './cards.ts';
import { BLOCK, BODY, BOUNCY, DT, FALL, GUN, HEALTH, MAX_LAG, MOVE, POWER, ROUND } from './config.ts';
import { add, asin, atan2, clamp, copy, cos, dist, dot, hypot, len, lob, makeRng, norm, rand, scale, segBoxes, segSphere, sin, sub, v3 } from './math.ts';
import type { Box, V3 } from './math.ts';
import { Boxes, carry, gravityAt, onIce, poses, SMASH, standsOn } from './mechanics.ts';
import type { Panes } from './mechanics.ts';
import { copied, makeOffer } from './offer.ts';
import { bonus, clearance, comeBack, echoOf, fallOf, flightOf, flow, FX, hang, keep, kin, moonShot, nap, noFx, onCatch, onDown, onHit, onLand, openHole, pace, pianoDrop, ram, ripe, runTimers, shove, soften, split, stay, stick, swapPlaces, throwKept, times, topSpeed, turnBack, wind } from './powers.ts';
import type { Fx } from './powers.ts';
import { applyRules, DEADLY } from './rules.ts';
import type { FunId, Rules } from './rules.ts';

/** Everything a player can ask for in one tick. Human, bot or (later) network input all use this. */
export interface Cmd {
  moveX: number; moveZ: number; // wanted world direction, length 0..1
  aim: V3; // world point being aimed at
  fire: boolean; jump: boolean; block: boolean; reload: boolean;
  lag?: number; // how many steps old the opponent was on this player's screen, 0 when left out
}

export interface Player {
  id: number; team: number; pos: V3; prev: V3; vel: V3; yaw: number; pitch: number;
  hp: number; alive: boolean; grounded: boolean; jumpsLeft: number;
  coyote: number; jumpBuf: number; ammo: number; reloadT: number; fireCd: number;
  blockT: number; blockCd: number; cards: CardId[]; stats: Stats; fx: Fx;
  dry: number; // offers in a row without an epic card
  seed: number; shots: number; // own random sequence and bullet counter, so a guest can predict its own shots exactly
}

export interface Bullet {
  id: number; owner: number; pos: V3; prev: V3; vel: V3; damage: number; size: number;
  bounces: number; homing: number; blast: number; life: number;
  by: number; // who fired it. owner changes when it is blocked
  child: boolean; // made by a card, and triggers no other card
  look: number; // what kind of shot it was, only for the picture
  pierce: number; skip: number; // things it can still go through, and the player it went through last or -1. Of a piano that hangs: the player below it
  back: number; // Boomerang Tax: 0 off, 1 on, 2 on the way back
  mode: number; // whether it flies at all, see MODE
  thrown: number; // how often a shield has thrown it back
}
/** Values of Bullet.look. */
export const LOOK = { normal: 0, lucky: 1, unlucky: 2, last: 3, paid: 4, kept: 5, kid: 6, piano: 7, sale: 8 };
/** Values of Bullet.mode. stuck: on a wall, Clingy. hole and hoover: Vacuum Cleaner, open and on the way. wait: Echo Chamber. hang: Special Delivery, before it falls. */
export const MODE = { fly: 0, stuck: 1, hole: 2, wait: 3, hoover: 4, hang: 5 };

/** A player who lost the round and what they may choose from. box: what is in the Mystery Box. chosen is a place in offer. */
export interface CardPick { id: number; offer: CardId[]; box: CardId[]; fallback: number; chosen: number | null }

export type Phase = 'intro' | 'countdown' | 'fight' | 'fightOver' | 'pick' | 'reveal' | 'matchOver';

export type GameEvent =
  | { type: 'shoot'; id: number; pos: V3; look: number; key: string }
  | { type: 'jump' | 'doubleJump' | 'land' | 'block' | 'reload' | 'reloaded' | 'pad'; id: number; pos: V3 }
  // by: the player who did it, null for the energy field. shot: the number of the bullet if that player fired it, only for the tally and not sent
  | { type: 'hit'; id: number; by: number | null; pos: V3; dir: V3; damage: number; shot?: number }
  // key: the same for the same happening on host and guest, so it is shown only once
  | { type: 'reflect'; id: number; pos: V3; key: string }
  | { type: 'impact' | 'bounce'; owner: number; pos: V3; n: V3; size: number; key: string }
  | { type: 'explode'; owner: number; pos: V3; radius: number; direct: boolean; key: string }
  | { type: 'fallBounce'; id: number; pos: V3; saved: boolean }
  | { type: 'death'; id: number; by: number | null; pos: V3 }
  // Thrown back by a bouncy wall. pos: the place on the wall
  | { type: 'bump'; id: number; pos: V3; n: V3 }
  | { type: 'picked'; id: number; card: CardId }
  // i: place of the pane in the boxes of the arena
  | { type: 'glass'; i: number; pos: V3; broken: boolean }
  // A special card has done its work. to: a second place, where there is one
  | { type: 'effect'; id: number; card: Family; pos: V3; to: V3 }
  | { type: 'fightStart' | 'go' | 'fightOver' | 'matchOver' };

/** What changes during a match as plain data, as sent from host to guest. The rules are sent only once. */
export interface MatchState {
  score: number[]; fights: number[]; phase: Phase; phaseT: number; clock: number; fight: number; arenaIndex: number;
  winner: number | null; opened: number; picks: CardPick[]; panes: Panes;
  players: Omit<Player, 'stats' | 'prev' | 'team'>[]; bullets: Omit<Bullet, 'prev'>[];
}

/**
 * No match has more bullets than this. They all have to be drawn and to reach the guest, or they hit without
 * being seen. One player can have POWER.bulletsEach in the air.
 */
export const MAX_BULLETS = 5000;
/** Metres from the middle where a bullet is gone for good. A message can hold twice as much. */
const FAR = 4000;
/** Whether a place from the network can be real. */
export const inReach = (p: V3): boolean => [p.x, p.y, p.z].every((x) => Math.abs(x) <= 2 * FAR);
/** Cards of one player that are read from the network. More than anybody gets in 100 rounds, and still quick to draw. */
export const MAX_CARDS = 500;
export const PHASES: Phase[] = ['intro', 'countdown', 'fight', 'fightOver', 'pick', 'reveal', 'matchOver'];

/** Whether the next fight has begun or is about to, so that everything about the last one is over. */
export const underWay = (p: Phase): boolean => p === 'intro' || p === 'countdown' || p === 'fight';

/** Rounds won by each team before this fight. The score already counts the round of a fight that is over. */
export const scoreBefore = ({ score, winner, roundWon, phase }: Pick<Match, 'score' | 'winner' | 'roundWon' | 'phase'>): number[] =>
  (roundWon && !underWay(phase) ? score.map((s, team) => s - Number(team === winner)) : score);

/** Whether somebody can be hit at all: alive and no ghost. */
export const solid = ({ alive, fx }: Player): boolean => alive && !fx.ghost;
export const centre = (p: Player): V3 => v3(p.pos.x, p.pos.y + (BODY.height * p.stats.size) / 2, p.pos.z);
export const eye = (p: Player): V3 => v3(p.pos.x, p.pos.y + BODY.height * p.stats.size * 0.68, p.pos.z);
const hitRadius = (p: Player): number => BODY.height * p.stats.size * 0.5;

export class Match {
  readonly rules: Rules;
  private largest: number; // players in the larger team
  rng: () => number;
  players: Player[];
  bullets: Bullet[] = [];
  events: GameEvent[] = [];
  /** Rounds won by each team, and fights won by each team in the current round. */
  score = [0, 0];
  fights = [0, 0];
  phase: Phase = 'countdown';
  phaseT = 0;
  /** Steps since the start of the fight. Stands still in the countdown. */
  clock = 0;
  /** Counts every fight of the match, from 1 on. */
  fight = 0;
  arenaIndex = -1;
  /** The team that won the last fight, null for a draw. */
  winner: number | null = null;
  /** Picks before the first fight that are done. The cards do not tell, because a Mystery Box is two. */
  opened = 0;
  /** One entry for each player of the team that lost the round. */
  picks: CardPick[] = [];
  /** Glass that was hit in this fight. */
  panes: Panes = [];
  private ground = new Boxes();
  /** On the guest: this player has gone through so many more steps than the others, who are shown later. */
  private ahead: number | null = null;
  private late = 0;
  /** Set on the guest: moves everything, but leaves damage, deaths and match flow to the host. */
  predict = false;
  /** The arenas of the next fights. */
  private arenas: number[] = [];
  /** Switcheroo: who changes places at the end of the step, with the caught bullets. */
  swaps: [Player, Player, Bullet[]][] = [];
  /** Bullets that others have broken into. They fly from the next step on. */
  born: Bullet[] = [];
  private lag: number[];
  private dealt = ''; // the cards of everybody and the fun modifier when the values were worked out
  /** Where the players were after each of the last steps, newest last. Not kept on the guest. */
  private past: Pick<Player, 'pos' | 'blockT'>[][] = [];

  constructor(rules: Rules, seed: number) {
    this.rules = rules;
    this.largest = Math.max(...[0, 1].map((t) => rules.teams.filter((x) => x === t).length));
    this.rng = makeRng(seed);
    this.players = rules.teams.map((team, id) => this.makePlayer(id, team));
    this.lag = this.players.map(() => 0);
    this.startFight();
    if (rules.startCards) this.offerCards(this.players);
  }

  /** The arena of this fight, in the version for the larger team or for the score. A round that was just won changes only the next one. */
  get arena(): Arena { return layoutOf(ARENAS[this.arenaIndex], this.largest, scoreBefore(this)); }

  /** The boxes of the arena as they are now. */
  get boxes(): Box[] { return this.boxesAt(this.clock); }
  private boxesAt(clock: number): Box[] { return this.ground.at(this.arena, this.panes, clock); }

  /** The steps of the fight that this player has gone through. */
  private clockOf(p: Player): number { return p.id === this.ahead ? this.clock : this.clock - this.late; }

  /** On the guest: how much higher the lift under another player is now than when that player stood there. */
  liftOf(p: Player): number {
    if (!this.late || !p.grounded) return 0;
    const clock = this.clockOf(p), i = this.boxesAt(clock).findIndex((b) => b.src !== undefined && Math.abs(b.max.y - p.pos.y) < 0.02 &&
      p.pos.x > b.min.x && p.pos.x < b.max.x && p.pos.z > b.min.z && p.pos.z < b.max.z);
    return i < 0 ? 0 : this.boxes[i].max.y - this.boxesAt(clock)[i].max.y;
  }
  /** The number of this round, from 0 on. It lasts until the cards are taken. */
  get round(): number { return this.score[0] + this.score[1] - Number(this.roundWon && !underWay(this.phase)); }

  /** The fun modifier of this round, if any. */
  get fun(): FunId | null { return this.funOf(this.round); }
  private get funNext(): FunId | null { return this.funOf(this.score[0] + this.score[1]); }
  private funOf(round: number): FunId | null { return this.rules.fun[round % this.rules.fun.length] ?? null; }

  /** Everybody picks cards before the first fight. */
  get opening(): boolean { return this.score[0] + this.score[1] === 0; }

  /** Running speed, and gravity as a share of the normal one. */
  get speed(): number { return (MOVE.speed * this.rules.speed) / 100; }
  get gravity(): number { return this.gravityOf(this.fun); }
  /** In the next fight, like statsNext. */
  get gravityNext(): number { return this.gravityOf(this.funNext); }
  private gravityOf(fun: FunId | null): number { return fun === 'moon' ? 0.4 : this.rules.gravity / 100; }
  /** The same for a player at this place, also with the light air of an arena. */
  gravityAt(pos: V3): number { return this.gravity * gravityAt(this.arena, pos); }

  /** Height of the energy field. It rises when the time limit of a fight is over. */
  get fieldY(): number { return FALL.y + Math.max(0, this.overtime) * FALL.rise; }

  /** Seconds since the time limit of the fight, below 0 before. */
  get overtime(): number { return this.rules.timeLimit ? this.clock * DT - this.rules.timeLimit : -1; }

  /** Whether the last fight has also decided the round. */
  get roundWon(): boolean { return this.winner !== null && !this.fights[this.winner]; }

  enemies(p: Player): Player[] { return this.players.filter((q) => q.team !== p.team); }

  /** Whether shots of player a can reach player p. */
  canHit(a: number, p: Player): boolean {
    return p.id !== a && (this.rules.friendlyFire || p.team !== this.players[a].team);
  }

  private makePlayer(id: number, team: number): Player {
    return {
      id, team, pos: v3(), prev: v3(), vel: v3(), yaw: 0, pitch: 0, hp: 0, alive: true, grounded: false,
      jumpsLeft: 2, coyote: 0, jumpBuf: 0, ammo: 0, reloadT: 0, fireCd: 0, blockT: 0, blockCd: 0,
      cards: [], stats: statsFor([]), fx: noFx(), dry: 0, seed: Math.floor(this.rng() * 2 ** 32), shots: 0,
    };
  }

  /** The cards that count for a player: the own ones, and what Plagiarism copies. */
  cardsOf(p: Player): CardId[] {
    const extra = copied(p.cards, this.enemies(p).map((q) => q.cards));
    return extra ? [...p.cards, extra] : p.cards;
  }

  /** What a player will have in the next fight, also with one more card. */
  statsNext(p: Player, card?: CardId): Stats {
    return this.statsOf(card ? { ...p, cards: [...p.cards, card] } : p, this.funNext);
  }

  /** The values of a player. The smaller team can get more health. */
  private statsOf(p: Player, fun = this.fun): Stats {
    const s = statsFor(this.cardsOf(p));
    applyRules(s, this.rules, fun);
    if (this.rules.help) {
      const own = this.rules.teams.filter((t) => t === p.team).length, others = this.rules.teams.length - own;
      if (own < others) s.maxHp = Math.round((s.maxHp * others) / own);
    }
    return s;
  }

  /** The arenas for this match take turns in a random order. None comes twice in a row, unless there is only one. */
  private nextArena(): number {
    if (!this.arenas.length) {
      const { arenas } = this.rules, left = arenasFor(this.largest, arenas);
      while (left.length) this.arenas.push(left.splice(Math.floor(this.rng() * left.length), 1)[0]);
      if (this.arenas[0] === this.arenaIndex) this.arenas.push(this.arenas.shift()!);
    }
    return this.arenas.shift()!;
  }

  private startFight(): void {
    this.fight++;
    this.arenaIndex = this.nextArena();
    this.placePlayers();
  }

  /**
   * Puts a player there, or where that place is not free for somebody so large, at the nearest one that is on the same platform.
   * side: 1 or -1, so that both teams search the same way.
   */
  private settle(p: Player, spot: V3, side: number, mates: Player[]): void {
    const { boxes } = this, r = BODY.half * p.stats.size;
    const free = (x: number, z: number): boolean => {
      p.pos = v3(x, spot.y, z);
      return !boxes.some((b) => this.isIn(p, b)) && !mates.some((q) => hypot(q.pos.x - x, q.pos.z - z) < r + BODY.half * q.stats.size);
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
  private placePlayers(): void {
    this.setPhase(ROUND.intro > 0 ? 'intro' : 'countdown');
    this.clock = 0;
    this.bullets = [];
    this.past = [];
    this.picks = [];
    this.panes = [];
    this.swaps = [];
    this.born = [];
    this.dealt = '';
    const placed = [0, 0];
    for (const p of this.players) p.stats = this.statsOf(p);
    for (const p of this.players) {
      // Sides change with every fight, and so do the places within a team.
      const size = this.rules.teams.filter((t) => t === p.team).length;
      const side = (p.team + this.fight) % 2, mates = this.players.slice(0, p.id).filter((q) => q.team === p.team);
      this.settle(p, this.arena.spawns[side][(placed[p.team]++ + this.fight) % size], side ? -1 : 1, mates);
      p.prev = copy(p.pos);
      p.vel = v3();
      p.yaw = atan2(p.pos.x, p.pos.z);
      p.pitch = 0;
      p.alive = true;
      p.grounded = true;
      this.ready(p);
    }
    this.events.push({ type: 'fightStart' });
  }

  /** Full health and ammo, and all cards as at the start of a fight. */
  protected ready(p: Player): void {
    p.hp = p.stats.maxHp;
    p.jumpsLeft = 1 + p.stats.airJumps;
    p.ammo = p.stats.ammo;
    p.fx = noFx();
    p.fx.wrap = p.stats.wrap;
    p.fx.lap = p.stats.lap && this.winner === p.team ? 1 : 0;
    p.fx.moon = POWER.moonEvery;
    p.fx.nap = p.stats.nap;
    if (p.stats.coin) p.fx.coin = Number(rand(p) < 0.5);
    p.reloadT = p.fireCd = p.blockT = p.blockCd = p.coyote = p.jumpBuf = 0;
  }

  private setPhase(p: Phase): void { this.phase = p; this.phaseT = 0; }

  /**
   * Advances the game by one fixed step, with one command per player. The guest can move only itself and
   * the shots that can hit it, because it sees everything else later than itself.
   */
  step(cmds: Cmd[], only: number | null = null): void {
    this.phaseT += DT;
    if (this.phase === 'intro') { if (!this.predict && this.phaseT >= ROUND.intro) this.setPhase('countdown'); return; }
    if (this.phase === 'pick' || this.phase === 'reveal') {
      if (this.predict) return;
      if (this.phase === 'reveal') {
        const n = this.picks.length, all = ROUND.reveal + ROUND.revealMore * (n > 4 ? 2 : n > 2 ? 1 : 0);
        if (this.phaseT >= (this.opening && this.opened + 1 < this.rules.startCards ? ROUND.revealNext : all)) this.afterPicks();
        return;
      }
      if (this.rules.pickTime && this.phaseT >= this.rules.pickTime) for (const p of this.picks) this.pick(p.id, p.fallback);
      return;
    }
    if (this.phase === 'matchOver') return;

    const live = this.phase !== 'countdown';
    if (live) {
      this.clock++;
      if (only !== null) { this.ahead = only; this.late++; }
    }
    for (const p of this.players) p.prev = copy(p.pos);
    if (!this.predict) this.past = [...this.past, this.players.map((p) => ({ pos: p.prev, blockT: p.blockT }))].slice(-MAX_LAG);
    for (const p of this.players) {
      this.lag[p.id] = clamp(cmds[p.id].lag ?? 0, 0, MAX_LAG);
      if (!p.alive || (only !== null && p.id !== only)) continue;
      const clock = this.clockOf(p), boxes = this.boxesAt(clock);
      if (live) carry(p, this.boxesAt(clock - 1), boxes);
      this.stepPlayer(p, cmds[p.id], live, boxes);
    }
    this.separate(only);
    this.stepBullets(only);
    for (const [a, b, bullets] of this.swaps) swapPlaces(this, a, b, bullets);
    this.swaps = [];
    // The guest does this by itself too. Otherwise it would show its first jump only after the host has told of the start, or never.
    if (this.phase === 'countdown' && this.phaseT >= ROUND.countdown) {
      this.setPhase('fight');
      this.past = []; // no shot reaches back to before the fight
      for (const p of this.players) if (p.stats.early) p.fx.early = POWER.earlyTime;
      this.events.push({ type: 'go' });
    }
    if (this.predict) return;
    for (const p of this.players) if (p.hp > 0) p.fx.ghost = 0; // back alive, see onDown. Only now, so that the order of the players does not matter

    if (this.phase === 'fight') {
      const up = new Set(this.players.filter(solid).map((p) => p.team));
      // A ghost counts as down, but the fight waits for it: it may still knock somebody out and come back.
      if (!up.size || (up.size < 2 && !this.players.some((p) => p.alive && !up.has(p.team)))) {
        // The last players of both teams going down in the same step is a draw: no point, no card, new fight.
        this.winner = up.size ? [...up][0] : null;
        if (this.winner !== null && ++this.fights[this.winner] >= this.rules.fights) {
          this.score[this.winner]++;
          this.fights = this.fights.map(() => 0);
        }
        this.setPhase('fightOver');
        this.events.push({ type: 'fightOver' });
      }
    } else if (this.phase === 'fightOver' && this.phaseT >= ROUND.overTime) {
      this.bullets = [];
      if (!this.roundWon) this.startFight();
      else if (this.score[this.winner!] >= this.rules.rounds) {
        this.setPhase('matchOver');
        this.events.push({ type: 'matchOver' });
      } else {
        this.offerCards(this.players.filter((p) => this.rules.cardsForAll || p.team !== this.winner));
      }
    }
  }

  private offerCards(to: Player[]): void {
    // Everything random is drawn now, so the order of the clicks does not change what comes next.
    const most = Math.max(...this.score);
    this.picks = to.map(({ id }) => {
      const p = this.players[id];
      const { offer, box, dry } = makeOffer(this.rng, p.cards, this.enemies(p).map((q) => q.cards), most - this.score[p.team], p.dry, this.rules.quality);
      p.dry = dry;
      return { id, offer, box, fallback: Math.floor(this.rng() * 3), chosen: null };
    });
    this.setPhase('pick');
  }

  private afterPicks(): void {
    if (!this.opening) this.startFight();
    else if (++this.opened < this.rules.startCards) this.offerCards(this.players);
    else this.placePlayers();
  }

  /** Takes card i for a player. False when this player has nothing to pick or no such card. */
  pick(id: number, i: number): boolean {
    const p = this.phase === 'pick' && this.picks.find((x) => x.id === id);
    if (!p || p.chosen !== null || !p.offer[i]) return false;
    p.chosen = i;
    for (const card of p.offer[i] === 'box' ? p.box : [p.offer[i]]) {
      this.players[id].cards.push(card);
      this.events.push({ type: 'picked', id, card });
    }
    if (this.picks.every((x) => x.chosen !== null)) this.setPhase('reveal');
    return true;
  }

  save(): MatchState {
    const { score, fights, phase, phaseT, clock, fight, arenaIndex, winner, opened, picks, panes } = this;
    return {
      score, fights, phase, phaseT, clock, fight, arenaIndex, winner, opened, picks, panes,
      players: this.players.map(({ stats: _s, prev: _p, team: _t, ...rest }) => ({ ...rest, fx: { ...rest.fx } })),
      bullets: this.bullets.map(({ prev: _p, ...b }) => b),
    };
  }

  /** Takes over a state from the network. Everything is checked, because the other side could send anything. */
  load(s: MatchState): void {
    const num = (x: unknown): number => { if (typeof x !== 'number' || !Number.isFinite(x)) throw new Error('bad state'); return x; };
    const vec = (a: V3): V3 => v3(num(a.x), num(a.y), num(a.z));
    const place = (a: V3): V3 => { if (!inReach(a)) throw new Error('bad place'); return vec(a); };
    const id = (x: unknown): number => { if (!Number.isInteger(x) || !this.players[x as number]) throw new Error('bad player'); return x as number; };
    const team = (x: unknown): number => (x === 1 ? 1 : 0);
    const cards = (a: unknown[]): CardId[] => a.slice(0, MAX_CARDS).filter(isCardId);
    this.score = this.score.map((_, i) => num(s.score[i]));
    this.fights = this.fights.map((_, i) => num(s.fights[i]));
    this.phase = PHASES.includes(s.phase) ? s.phase : 'countdown';
    this.phaseT = num(s.phaseT);
    this.clock = num(s.clock);
    this.late = 0;
    this.ahead = null;
    this.fight = num(s.fight);
    this.arenaIndex = clamp(Math.floor(num(s.arenaIndex)), 0, ARENAS.length - 1);
    this.winner = s.winner === null ? null : team(s.winner); // before the panes, because it can decide the arena
    this.opened = clamp(Math.floor(num(s.opened)), 0, this.rules.startCards);
    const panes = s.panes.slice(0, this.arena.boxes.length).filter(([i]) => this.arena.boxes[i]?.glass).map(([i, hp]): [number, number] => [i, num(hp)]);
    if (panes.join() !== this.panes.join()) this.panes = panes;
    this.picks = s.picks.slice(0, this.players.length).map((p) => {
      const offer = cards(p.offer).slice(0, 3);
      return { id: id(p.id), offer, box: cards(p.box).slice(0, 2), fallback: num(p.fallback), chosen: p.chosen === null || !offer[p.chosen] ? null : p.chosen };
    });
    this.players.forEach((p, i) => {
      const own = cards(s.players[i].cards);
      if (own.join() !== p.cards.join()) p.cards = own;
    });
    const dealt = `${this.fun}|${this.players.map((p) => p.cards.join()).join('|')}`;
    if (dealt !== this.dealt) for (const p of this.players) p.stats = this.statsOf(p);
    this.dealt = dealt;
    this.players.forEach((p, i) => {
      const n = s.players[i], pos = place(n.pos), fx = noFx();
      for (const k of FX) fx[k] = num(n.fx[k]);
      Object.assign(p, {
        fx, pos, prev: copy(pos), vel: vec(n.vel), yaw: num(n.yaw), pitch: num(n.pitch), hp: num(n.hp), alive: !!n.alive, grounded: !!n.grounded, jumpsLeft: num(n.jumpsLeft), coyote: num(n.coyote), jumpBuf: num(n.jumpBuf),
        ammo: num(n.ammo), reloadT: num(n.reloadT), fireCd: num(n.fireCd), blockT: num(n.blockT), blockCd: num(n.blockCd), seed: num(n.seed), shots: num(n.shots), dry: num(n.dry),
      } satisfies Omit<Player, 'id' | 'team' | 'cards' | 'stats'>); // the type-check names a new field that is missing
    });
    this.bullets = s.bullets.slice(0, MAX_BULLETS).map((b) => {
      const pos = place(b.pos);
      return {
        id: num(b.id), owner: id(b.owner), by: id(b.by), child: !!b.child, look: num(b.look), pierce: num(b.pierce), skip: num(b.skip), back: num(b.back), mode: num(b.mode), thrown: num(b.thrown), pos, prev: copy(pos), vel: vec(b.vel), damage: num(b.damage), size: num(b.size),
        bounces: num(b.bounces), homing: num(b.homing), blast: num(b.blast), life: num(b.life),
      };
    });
  }

  private stepPlayer(p: Player, c: Cmd, live: boolean, boxes: Box[]): void {
    const s = p.stats;
    if (!runTimers(this, p)) return;
    const dir = norm(sub(c.aim, eye(p)));
    p.yaw = atan2(-dir.x, -dir.z);
    p.pitch = asin(clamp(dir.y, -1, 1));

    // Horizontal movement
    let mx = live ? c.moveX : 0, mz = live ? c.moveZ : 0;
    const ml = hypot(mx, mz);
    if (ml > 1) { mx /= ml; mz /= ml; }
    const speed = hypot(p.vel.x, p.vel.z), top = pace(this, p), ice = p.grounded && (this.fun === 'ice' || onIce(boxes, p));
    let accel = p.grounded ? MOVE.groundAccel : ml > 0.05 ? MOVE.airAccel : 12;
    if (speed > top * 1.15) accel = p.grounded ? 45 : 22; // let knockback carry
    if (ice) accel = MOVE.iceAccel;
    const belt = live ? standsOn(this.arena.belts, p) : undefined, pull = wind(this, p);
    if (pull && !p.grounded) accel = MOVE.airAccel;
    const tx = mx * top + (belt?.vx ?? 0) + (pull?.x ?? 0) - p.vel.x, tz = mz * top + (belt?.vz ?? 0) + (pull?.z ?? 0) - p.vel.z;
    const tl = hypot(tx, tz);
    if (tl > 1e-6) {
      const k = Math.min(1, (accel * DT) / tl);
      p.vel.x += tx * k;
      p.vel.z += tz * k;
    }

    // Jumping
    p.coyote = p.grounded ? MOVE.coyote : p.coyote - DT;
    p.jumpBuf = live && c.jump ? MOVE.jumpBuffer : p.jumpBuf - DT;
    const first = p.coyote > 0, up = (first ? MOVE.jump : MOVE.doubleJump) * Math.sqrt(s.jump); // the height grows with the square of the speed
    // Whoever is thrown up faster than that keeps the speed, and the jump for later.
    if (p.jumpBuf > 0 && p.vel.y < up && (first || (p.jumpsLeft > 0 && p.pos.y < MOVE.ceiling))) {
      p.vel.y = up;
      p.jumpsLeft = first ? s.airJumps : p.jumpsLeft - 1;
      p.coyote = p.jumpBuf = 0;
      this.events.push({ type: first ? 'jump' : 'doubleJump', id: p.id, pos: copy(p.pos) });
    }
    if (p.grounded || p.vel.y >= 0) p.fx.top = p.pos.y;
    // The limit upwards is the same height with any gravity. Without it, blasts on a moon throw players out of sight.
    p.vel.y = clamp(p.vel.y - MOVE.gravity * this.gravityAt(p.pos) * DT, -MOVE.maxFall, MOVE.maxFall * Math.sqrt(this.gravity));
    if (s.hang && (p.fireCd > 0 || (s.one && p.reloadT > 0)) && !p.grounded) p.vel.y = Math.max(p.vel.y, -POWER.hangFall / s.hang);
    this.moveBody(p, boxes);

    // Block
    p.blockT = Math.max(0, p.blockT - DT);
    p.blockCd = Math.max(0, p.blockCd - DT);
    if (live && c.block && p.blockCd <= 0) {
      p.blockT = s.blockTime;
      p.fx.fed = p.fx.swapped = p.fx.burn = 0;
      p.blockCd = s.blockCooldown;
      if (s.shove) shove(this, p);
      this.events.push({ type: 'block', id: p.id, pos: centre(p) });
    }

    this.fallCheck(p, boxes);

    // Gun. Neither the time between two shots nor a reload is a whole number of steps. What is left of a step, a time below 0,
    // counts for the next shot if that comes at once. So whoever holds the button shoots exactly as often as the values say.
    if (p.fireCd > 0) p.fireCd -= DT;
    if (p.reloadT > 0 && (p.reloadT -= DT) <= 0) {
      if (p.fireCd <= 0) p.fireCd = p.reloadT;
      p.reloadT = 0;
      p.ammo = s.ammo;
      this.events.push({ type: 'reloaded', id: p.id, pos: copy(p.pos) });
    }
    const loaded = p.reloadT <= 0, pays = s.cheque > 0 && p.ammo <= 0 && p.hp > POWER.chequeStop; // Blank Cheque shoots on during the reload of an empty gun
    if (loaded && live && (p.ammo <= 0 || (c.reload && p.ammo < s.ammo))) {
      // An empty gun has been reloading since its last shot, if that was in the last step.
      const since = s.fireInterval - p.fireCd;
      p.reloadT = Math.max(1e-6, s.reload - (p.ammo <= 0 && since < 2 * DT ? since : 0));
      if (s.sale && this.phase === 'fight') clearance(this, p);
      if (s.retreat) p.jumpsLeft = Math.max(s.retreat, p.jumpsLeft);
      this.events.push({ type: 'reload', id: p.id, pos: copy(p.pos) });
    } else if ((loaded || pays) && this.phase === 'fight' && c.fire && p.fireCd <= 0 && p.alive) {
      this.shoot(p, dir);
    }
    p.fireCd = Math.max(0, p.fireCd); // nobody saves up shots by waiting
    moonShot(this, p);
    pianoDrop(this, p);
    if (s.ram) ram(this, p);
    nap(this, p);

    const pad = live && standsOn(this.arena.pads, p);
    if (pad) {
      p.vel.y = pad.up * Math.sqrt(this.gravity); // always the same height
      p.grounded = false;
      p.jumpsLeft = s.airJumps;
      p.coyote = 0;
      this.events.push({ type: 'pad', id: p.id, pos: v3(pad.x, pad.y, pad.z) });
    }
  }

  private shoot(p: Player, dir: V3): void {
    const s = p.stats, from = eye(p);
    let power = s.damage * bonus(p), look = LOOK.normal;
    if (s.vacuum) p.fx.vacs = (p.fx.vacs + 1) % POWER.vacuumEvery;
    const hoover = s.vacuum > 0 && !p.fx.vacs;
    if (s.coin) {
      power *= POWER.coin[p.fx.coin ? 1 : 0];
      look = p.fx.coin ? LOOK.lucky : LOOK.unlucky;
      p.fx.coin = Number(rand(p) < 0.5); // thrown now, so that the next result can be seen
    }
    if (s.last && (s.one ? p.ammo > 0 : p.ammo === 1 && s.ammo > 1)) {
      power *= times(POWER.lastMore * Math.max(1, s.ammo - 1), s.last); // each bullet of One and Done counts like the last of two
      look = LOOK.last;
    }
    if (p.ammo > 0) p.ammo--;
    else { // Blank Cheque
      p.hp = Math.max(POWER.chequeStop, p.hp - POWER.chequeCost);
      if (s.one) power /= POWER.oneDamage; // only the one bullet is loud
      look = LOOK.paid;
    }
    p.fireCd += s.fireInterval;
    const right = norm(v3(-dir.z, 0, dir.x));
    if (p.fx.kept) throwKept(this, p, from, dir, right); // before the others: whatever comes first makes room first
    const up = v3(right.y * dir.z - right.z * dir.y, right.z * dir.x - right.x * dir.z, right.x * dir.y - right.y * dir.x);
    for (let i = 0; i < s.pellets; i++) {
      const a = rand(p) * Math.PI * 2, r = Math.sqrt(rand(p)) * s.spread;
      const d = norm(add(add(dir, right, cos(a) * r), up, sin(a) * r));
      const b: Bullet = {
        id: ++p.shots * this.players.length + p.id, owner: p.id, pos: copy(from), prev: copy(from), vel: scale(d, s.bulletSpeed),
        damage: power, size: s.bulletSize, bounces: s.bounces, homing: s.homing, blast: s.blast, life: flightOf(s.bulletSpeed),
        by: p.id, child: false, look, pierce: s.pierce, skip: -1, back: s.back, mode: MODE.fly, thrown: 0,
      };
      const all = s.echo ? [b, echoOf(b, s)] : [b];
      if (hoover && !i) Object.assign(b, { mode: MODE.hoover, back: 0, size: Math.max(b.size, 0.35) });
      for (const x of all) if (this.catchUp(x)) this.bullets.push(x);
    }
    if (s.recoil && p.pos.y < MOVE.ceiling) { // the same push per second for every gun
      const up = p.vel.y;
      p.vel = add(p.vel, dir, -s.recoil * (p.grounded ? 0.5 : 1) * Math.min(1, s.fireInterval / GUN.fireInterval));
      if (p.vel.y > up) p.vel.y = Math.max(up, Math.min(POWER.recoilUp * Math.sqrt(this.gravity), p.vel.y));
    }
    this.events.push({ type: 'shoot', id: p.id, pos: from, look, key: `s${p.shots}` });
  }

  private isIn(p: Player, b: Box): boolean {
    const h = BODY.half * p.stats.size, tall = BODY.height * p.stats.size;
    return p.pos.x + h > b.min.x && p.pos.x - h < b.max.x && p.pos.z + h > b.min.z && p.pos.z - h < b.max.z &&
      p.pos.y + tall > b.min.y && p.pos.y < b.max.y;
  }

  /**
   * Whoever is inside a box, because something came to them or carried them there, takes the shortest way to a free place: straight out of
   * that box, and out of the next one if there is one, at most three times. A step up below 0.3 m counts as nothing, so what comes up
   * from below lifts them. If there is no such way, see roomNear.
   */
  private getOut(p: Player, boxes: Box[]): void {
    const h = BODY.half * p.stats.size + 1e-4, tall = BODY.height * p.stats.size + 1e-4, from = p.pos;
    let best = Infinity, to: V3 | null = null;
    const search = (at: V3, far: number, left: number): void => {
      if (far >= best) return;
      p.pos = at;
      const b = boxes.find((o) => this.isIn(p, o)), { x, y, z } = at;
      if (!b) { best = far; to = at; }
      if (!b || !left) return;
      const { min, max } = b, up = max.y - y;
      if (max.y <= MOVE.ceiling) search(v3(x, max.y, z), far + (up < 0.3 ? 0 : up), left - 1); // never onto the wall of a closed room
      for (const way of [min.x - h, max.x + h]) search(v3(way, y, z), far + Math.abs(way - x), left - 1);
      for (const way of [min.z - h, max.z + h]) search(v3(x, y, way), far + Math.abs(way - z), left - 1);
      search(v3(x, min.y - tall, z), far + y + tall - min.y, left - 1);
    };
    search(from, 0, 3);
    if (to) p.pos = to; else this.moveTo(p, from);
  }

  /** Moves the player's box one axis at a time and stops it at arena boxes. */
  private moveBody(p: Player, boxes: Box[]): void {
    const h = BODY.half * p.stats.size, tall = BODY.height * p.stats.size, top = topSpeed(p.stats.size);
    for (const k of ['x', 'y', 'z'] as const) p.vel[k] = clamp(p.vel[k], -top, top);
    const wasGrounded = p.grounded, fallSpeed = -p.vel.y;
    p.grounded = false;
    // On a guest, glass stays until the host says that it broke. Whoever is already in it goes on.
    const reach = top * DT + 0.01; // nobody gets further in one step, so most boxes do not matter
    const nearby = (): Box[] => boxes.filter(({ min, max }) => p.pos.x + h + reach > min.x && p.pos.x - h - reach < max.x &&
      p.pos.z + h + reach > min.z && p.pos.z - h - reach < max.z && p.pos.y + tall + reach > min.y && p.pos.y - reach < max.y);
    let near = nearby();
    const smash = SMASH * Math.sqrt(this.gravity), within = near.filter((b) => this.isIn(p, b)), broken = within.filter((b) => b.glass);
    // Below, the direction of the speed decides the side of a box. That is right only for boxes they were not in before.
    if (within.length > broken.length) {
      this.getOut(p, boxes.filter((b) => !broken.includes(b)));
      near = nearby();
    }
    for (const k of ['x', 'z', 'y'] as const) {
      const speed = p.vel[k]; // also decides the side for a second box, after the first one has stopped the player
      let bouncy = false;
      const was = p.pos[k];
      p.pos[k] += speed * DT;
      for (const b of near) {
        if (!this.isIn(p, b)) continue;
        if (broken.includes(b)) continue;
        if (b.glass && k === 'y' && p.vel.y > smash) { this.chip(b, b.glass, p.pos); continue; }
        if (k === 'y') {
          if (speed <= 0) { p.pos.y = b.max.y; p.grounded = true; } else p.pos.y = Math.max(was, b.min.y - tall - 1e-4); // never back into what is behind
        } else {
          p.pos[k] = speed > 0 ? Math.max(was, b.min[k] - h - 1e-4) : Math.min(was, b.max[k] + h + 1e-4);
          bouncy ||= !!b.bouncy;
        }
        p.vel[k] = 0;
      }
      if (bouncy && k !== 'y') this.throwBack(p, k, speed, wasGrounded);
    }
    if (p.grounded) {
      p.jumpsLeft = 1 + p.stats.airJumps;
      if (!wasGrounded && fallSpeed > 4) this.events.push({ type: 'land', id: p.id, pos: copy(p.pos) });
      if (!wasGrounded) onLand(this, p, fallSpeed);
    } else if (wasGrounded && p.jumpsLeft > p.stats.airJumps && p.vel.y <= 0) {
      p.jumpsLeft = p.stats.airJumps; // walked off an edge: the ground jump is only left during coyote time
    }
    const r = hypot(p.pos.x, p.pos.z);
    if (r > FALL.maxRadius) {
      p.pos.x *= FALL.maxRadius / r;
      p.pos.z *= FALL.maxRadius / r;
    }
  }

  /** A bouncy wall has stopped a player who came with this speed along one axis. */
  private throwBack(p: Player, k: 'x' | 'z', speed: number, fromGround: boolean): void {
    const n = v3(), pos = centre(p);
    n[k] = speed > 0 ? -1 : 1;
    pos[k] -= n[k] * BODY.half * p.stats.size;
    p.vel[k] = n[k] * clamp(Math.abs(speed) * BOUNCY.more, BOUNCY.least, BOUNCY.most);
    p.vel.y = Math.max(p.vel.y, BOUNCY.up * Math.sqrt(this.gravity)); // always the same height
    if (fromGround) p.jumpsLeft = Math.min(p.jumpsLeft, p.stats.airJumps);
    this.events.push({ type: 'bump', id: p.id, pos, n });
  }

  /** The energy field under the arena hurts and throws the player back up. A block prevents the damage. */
  private fallCheck(p: Player, boxes: Box[]): void {
    const y = this.fieldY;
    if (p.pos.y > y || p.vel.y > 0) return;
    const saved = p.blockT > 0 && this.overtime < FALL.noBlock;
    p.pos.y = y;
    // In a closed room the rising field reaches the roof at last. Nobody gets into it, or its side would throw them out.
    const lid = boxes.find((b) => b.min.y > 0 && b.max.y > MOVE.ceiling && this.isIn(p, b));
    if (lid) p.pos.y = lid.min.y - BODY.height * p.stats.size - 1e-4;
    p.vel.y = FALL.bounce * Math.sqrt(this.gravity); // always the same height
    p.jumpsLeft = p.stats.airJumps;
    if (p.stats.flyer) p.fx.fly = POWER.flyTime;
    // If a platform is right above, push the player out from under it.
    const h = BODY.half * p.stats.size + 0.6;
    const roof = boxes.find((b) => b.kind === 'floor' && b.max.y > y &&
      !b.glass && p.pos.x > b.min.x - h && p.pos.x < b.max.x + h && p.pos.z > b.min.z - h && p.pos.z < b.max.z + h);
    if (roof && this.overtime >= 0 && roof.min.y < y + BODY.height * p.stats.size + 1) {
      // The rising field leaves no room below the platform: throw the player through it.
      p.pos.y = roof.max.y;
      for (let b; (b = boxes.find((x) => this.isIn(p, x))); ) p.pos.y = b.max.y;
    } else if (roof) {
      const exits = [
        { d: p.pos.x - roof.min.x, x: -1, z: 0 }, { d: roof.max.x - p.pos.x, x: 1, z: 0 },
        { d: p.pos.z - roof.min.z, x: 0, z: -1 }, { d: roof.max.z - p.pos.z, x: 0, z: 1 },
      ].sort((a, b) => a.d - b.d)[0];
      const push = 7 + Math.max(0, exits.d) * 4;
      if (exits.x) p.vel.x = exits.x * push; else p.vel.z = exits.z * push;
    }
    this.events.push({ type: 'fallBounce', id: p.id, pos: copy(p.pos), saved });
    if (saved) return;
    const { fallDamage } = this.rules, { maxHp, field } = p.stats, cost = fallDamage >= DEADLY ? maxHp : fallDamage;
    // The rising field has to end every fight, so no card helps then, and much health only a little.
    const damage = this.overtime < 0 ? cost * field : Math.max(cost, (maxHp * FALL.damage) / HEALTH);
    if (damage) this.hurt(p, damage, v3(0, 1, 0), null);
  }

  /** Glass loses health. Only the host decides, so a guest sees it break a moment later. */
  private chip(pane: Box, damage: number, pos: V3): void {
    if (!pane.glass || this.predict) return;
    const i = this.arena.boxes.indexOf(pane), hp = (this.panes.find(([k]) => k === i)?.[1] ?? pane.glass) - damage;
    this.panes = [...this.panes.filter(([k]) => k !== i), [i, hp]];
    this.events.push({ type: 'glass', i, pos: copy(pos), broken: hp <= 0 });
  }

  /** shot: the bullet that did it. The lifesteal of whoever sent it counts, unless a card made it. */
  hurt(p: Player, damage: number, dir: V3, from: Player | null, shot?: Bullet): void {
    if (!solid(p) || this.phase !== 'fight' || this.predict) return;
    damage = soften(this, p, damage, from);
    p.hp -= damage;
    if (poses(this.arena, p)) p.fx.still = 0; // also when it does not push
    if (shot && !shot.child && from && from.team !== p.team) this.heal(from, damage * from.stats.lifesteal);
    this.events.push({ type: 'hit', id: p.id, by: from ? from.id : null, pos: centre(p), dir, damage, ...(shot && !shot.child && shot.by === shot.owner ? { shot: shot.id } : {}) });
    if (p.hp > 0) return;
    p.hp = 0;
    if (!onDown(this, p, from)) this.die(p, from);
  }

  die(p: Player, from: Player | null): void {
    p.alive = false;
    p.fx.ghost = 0;
    this.events.push({ type: 'death', id: p.id, by: from ? from.id : null, pos: centre(p) });
  }

  heal(p: Player, amount: number): void {
    if (p.alive && p.hp > 0 && !this.predict && this.overtime < 0) p.hp = Math.min(p.stats.maxHp, p.hp + amount);
  }

  /** Tells the picture that a special card has done its work. Only the host knows that for certain. */
  effect(card: Family, p: Player, pos: V3, to = pos): void {
    if (!this.predict) this.events.push({ type: 'effect', id: p.id, card, pos: copy(pos), to: copy(to) });
  }

  push(p: Player, dir: V3, amount: number): void {
    p.vel = add(p.vel, dir, amount / p.stats.size);
  }

  /**
   * The nearest place where this player has room: aside, out of one box after the other. The fall from there is part of the way, so nobody
   * is put over an edge when there is ground near. Up only onto what stands beside them and a jump would reach, never onto what is overhead.
   */
  private roomNear(p: Player, from: V3): V3 {
    const { boxes } = this, half = BODY.half * p.stats.size, h = half + 1e-4, tall = BODY.height * p.stats.size + 1e-4;
    const walls = boxes.filter((b) => b.max.y > MOVE.ceiling), seen = new Set<string>(), open: { at: V3; far: number; free?: true }[] = [];
    const go = (x: number, y: number, z: number, far: number): void => { open.push({ at: v3(x, y, z), far }); };
    /** The height of the ground below somebody so wide, or of the energy field. */
    const ground = ({ x, y, z }: V3, r: number): number => boxes.reduce((top, { min, max }) =>
      (max.y < y + 0.01 && x + r > min.x && x - r < max.x && z + r > min.z && z - r < max.z ? Math.max(top, max.y) : top), Math.min(y, this.fieldY));
    // Whoever stood here may have been larger, with only a foot on the ground. So ground counts as far as the largest foot reaches.
    // Whoever was in the air has the same fall for nothing. Only over the abyss it is worth a short way to get onto something.
    const reach = BODY.half * LIMITS.size![1]!, below = ground(from, reach), before = from.y - below - (below > this.fieldY ? 0 : 2 * reach);
    go(from.x, from.y, from.z, 0);
    while (open.length) {
      const next = open.reduce((a, b) => (b.far < a.far ? b : a)), { at, far, free } = next, { x, y, z } = at, key = `${x},${y},${z}`;
      if (free) return at;
      open.splice(open.indexOf(next), 1);
      if (seen.has(key)) continue;
      seen.add(key);
      p.pos = at;
      const b = boxes.find((o) => this.isIn(p, o));
      if (!b) {
        if (segBoxes(v3(from.x, from.y + 0.1, from.z), v3(x - from.x, 0, z - from.z), walls)) continue; // outside the room
        const deeper = Math.max(0, y - ground(at, half) - before);
        open.push({ at, far: far + deeper, free: true });
        if (deeper) for (const { min, max } of boxes) if (Math.abs(max.y - y) < 0.01) {
          const nx = clamp(x, min.x - half / 2, max.x + half / 2), nz = clamp(z, min.z - half / 2, max.z + half / 2), way = Math.max(Math.abs(nx - x), Math.abs(nz - z));
          if (way < reach) go(nx, y, nz, far + Math.abs(nx - x) + Math.abs(nz - z));
        }
        continue;
      }
      const { min, max } = b;
      for (const way of [min.x - h, max.x + h]) go(way, y, z, far + Math.abs(way - x));
      for (const way of [min.z - h, max.z + h]) go(x, y, way, far + Math.abs(way - z));
      if (min.y > from.y) go(x, min.y - tall, z, far + y + tall - min.y);
      else if (max.y - from.y < (MOVE.jump * MOVE.jump) / (2 * MOVE.gravity)) go(x, max.y, z, far + max.y - y);
    }
    return from;
  }

  /** Puts a player somewhere else at once, or where they do not fit there, as near as they do. */
  moveTo(p: Player, pos: V3): void {
    p.pos = copy(this.roomNear(p, pos));
    p.prev = copy(p.pos);
    p.vel = v3();
    // Shots of delayed players must not count at the old place.
    this.past = this.past.map((all) => all.map((q, id) => (id === p.id ? { ...q, pos: p.prev } : q)));
  }

  private separate(only: number | null): void {
    this.players.forEach((a, i) => {
      for (const b of this.players.slice(i + 1)) {
        if (!a.alive || !b.alive) continue;
        const min = BODY.half * (a.stats.size + b.stats.size);
        const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = hypot(dx, dz);
        if (d >= min || Math.abs(a.pos.y - b.pos.y) > BODY.height) continue;
        const nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0, k = (min - d) * 12;
        if (only === null || only === a.id) { a.vel.x -= nx * k; a.vel.z -= nz * k; }
        if (only === null || only === b.id) { b.vel.x += nx * k; b.vel.z += nz * k; }
      }
    });
  }

  private stepBullets(only: number | null): void {
    const keep: Bullet[] = [];
    for (const b of this.bullets) {
      const by = b.owner;
      const waits = only !== null && !this.canHit(by, this.players[only]);
      // A bullet with a new owner was just reflected.
      if (waits || (this.stepBullet(b) && (b.owner === by || this.catchUp(b)))) keep.push(b);
    }
    this.bullets = [...this.born, ...keep];
    this.born = [];
    // The first ones make room: the small ones of Family Pack, then the oldest. A Vacuum Cleaner stays, because it waits for its burst, and a piano, because there are few.
    if (this.bullets.length <= POWER.bulletsEach) return;
    const spare = this.players.map((p) => this.bullets.filter((b) => b.by === p.id).length - POWER.bulletsEach);
    this.bullets = this.bullets.filter((b) => b.mode === MODE.hoover || b.mode === MODE.hole || b.look === LOOK.piano || spare[b.by]-- <= 0);
  }

  /**
   * A delayed player shoots at others from a moment ago. So the bullet starts at that moment and flies
   * through the real past of everything else up to now: what was hit on the shooter's screen is hit.
   * The others then see the bullet already on its way, just as the delayed player sees theirs.
   */
  private catchUp(b: Bullet): boolean {
    const by = b.owner, steps = this.predict ? this.lag[by] : Math.min(this.lag[by], this.past.length);
    if (!steps) return true;
    const others = this.players.filter((p) => p.id !== by), now = others.map(({ pos, blockT }) => ({ pos, blockT }));
    let flying = true;
    for (let i = steps; i > 0 && flying && b.owner === by; i--) {
      for (const p of others) Object.assign(p, this.past.at(-i)?.[p.id]);
      flying = this.stepBullet(b, this.clock - i);
    }
    others.forEach((p, i) => Object.assign(p, now[i]));
    return flying;
  }

  private stepBullet(b: Bullet, clock = this.clock): boolean {
    const maker = this.players[b.by].stats, flight = flightOf(maker.bulletSpeed), boxes = this.boxesAt(clock), part = flow(this, b);
    b.prev = copy(b.pos);
    if (b.mode === MODE.hang) return hang(this, b, boxes);
    b.life -= DT * part;
    if (b.mode === MODE.stuck || b.mode === MODE.hole) return stay(this, b, this.boxesAt(clock - 1), boxes);
    if (b.mode === MODE.wait) {
      if (b.life > flight) return true;
      b.mode = MODE.fly;
    }
    if (b.mode === MODE.hoover && this.players.some((p) => solid(p) && p.blockT <= 0 && this.canHit(b.owner, p) && dist(centre(p), b.pos) < POWER.vacuumOpens)) return openHole(this, b);
    if (b.life <= 0 || b.pos.y < FALL.y - 1 || len(b.pos) > FAR) return false;

    if (b.back === 1 && flight - b.life > Math.max(1, flight / GUN.bulletLife) * POWER.backAfter) turnBack(this, b); // slow ones get as far as a normal one
    if (b.back === 2) {
      if (comeBack(this, b)) return false;
    } else if (b.homing > 0) {
      const speed = len(b.vel), cur = scale(b.vel, 1 / speed);
      // Curves towards the enemy closest to its direction, and only when that one is roughly ahead.
      let best = 0.2, want: V3 | null = null;
      for (const p of this.players) {
        if (!solid(p) || p.team === this.players[b.owner].team) continue;
        const to = norm(sub(centre(p), b.pos)), ahead = dot(to, cur);
        if (ahead > best) { best = ahead; want = to; }
      }
      if (want) b.vel = scale(norm(add(cur, want, 2.6 * b.homing * DT * part)), speed);
    } else b.vel.y -= fallOf(this, b) * DT * part;

    let left = part;
    for (let guard = 0; guard < 4 && left > 1e-3; guard++) {
      const d = scale(b.vel, DT * left);
      const wall = segBoxes(b.pos, d, boxes, Math.min(0.35, b.size * 0.6));
      const wallT = wall ? wall.t : 1.0001;

      // The first one on the way counts. A shield is larger than its player, so it always comes first.
      let foe: Player | null = null, first = wallT, shield = false;
      for (const p of this.players) {
        if (!solid(p) || p.id === b.skip || !this.canHit(b.owner, p)) continue;
        const blocks = p.blockT > 0 || (p.stats.angle > 0 && p.fx.angle <= 0);
        const t = segSphere(b.pos, d, centre(p), hitRadius(p) + (blocks ? (p.blockT > 0 ? p.stats.reach : 0.2) + b.size : b.size * 0.6));
        if (t >= 0 && (t < first || (!foe && t <= wallT))) { foe = p; first = t; shield = blocks; }
      }
      if (foe) {
        b.pos = add(b.pos, d, first);
        if (shield) {
          const from = this.players[b.owner], speed = Math.min(BLOCK.fastest, len(b.vel) * BLOCK.reflectSpeed);
          b.owner = foe.id;
          b.life = b.child ? GUN.bulletLife : Math.max(flight, flightOf(speed)); // very fast ones come back slower
          b.back = 0;
          b.thrown++;
          b.vel = scale(norm(lob(sub(centre(from), b.pos), speed, fallOf(this, b))), speed);
          b.skip = -1;
          if (foe.blockT <= 0) { // Guardian Angle, which triggers none of the cards for blocking
            foe.fx.angle = POWER.angleEvery;
            this.effect('angle', foe, b.pos);
          } else if (!this.predict) onCatch(this, foe, b, from);
          this.events.push({ type: 'reflect', id: foe.id, pos: copy(b.pos), key: `r${b.id}:${b.thrown}` });
          if (foe.blockT > 0) keep(foe, b);
          return true;
        }
        if (b.mode === MODE.hoover) return openHole(this, b); // so fast that it was never near before
        const dir = norm(b.vel), damage = ripe(this, b);
        this.push(foe, this.away(b, foe, dir), damage * GUN.knockback * (b.child ? 1 : maker.knock));
        this.hurt(foe, damage, dir, this.players[b.owner], b);
        onHit(this, foe, b, damage);
        if (b.blast > 0) this.explode(b, damage, foe);
        if (b.pierce <= 0) return false;
        b.pierce--;
        b.damage *= POWER.pierceDamage;
        b.skip = foe.id;
        left *= 1 - first;
        continue;
      }

      if (!wall) { b.pos = add(b.pos, d); return true; }
      b.pos = add(add(b.pos, d, wall.t), wall.n, 0.002);
      left *= 1 - wall.t;
      this.chip(wall.box, b.damage, b.pos);
      if (wall.box.bouncy && !wall.n.y) { // costs no bounce, and no card gets a bullet through
        b.vel = add(b.vel, wall.n, -2 * dot(b.vel, wall.n));
        this.events.push({ type: 'bounce', owner: b.owner, pos: copy(b.pos), n: wall.n, size: b.size, key: `b${b.id}:${b.bounces}:${Math.round(b.life / DT)}` });
        continue;
      }
      if (b.mode === MODE.hoover) return openHole(this, b, wall.n);
      if (b.pierce > 0 && (wall.box.kind === 'cover' || wall.box.glass)) {
        this.events.push({ type: 'impact', owner: b.owner, pos: copy(b.pos), n: wall.n, size: b.size, key: `p${b.id}:${b.pierce}` });
        // It does both: one goes through, and another one bounces off.
        const twin: Bullet = { ...b, id: kin(b.id, 601 + b.pierce), pos: copy(b.pos), prev: copy(b.pos), pierce: 0 };
        if (b.bounces > 0 && this.born.length < MAX_BULLETS && this.atWall(twin, wall.n)) this.born.push(twin);
        b.pierce--;
        b.damage *= POWER.pierceDamage;
        b.pos = add(b.pos, wall.n, -0.01); // a block that holds the start of the way is not hit
        continue;
      }
      if (!this.atWall(b, wall.n)) return false;
      if (b.mode === MODE.stuck) return true;
    }
    return true;
  }

  /** A wall that the bullet does not pass. First everything that it leaves there, then how it goes on. False when it is gone. */
  private atWall(b: Bullet, n: V3): boolean {
    const maker = this.players[b.by].stats, fresh = !b.child && b.back !== 2 && b.bounces === maker.bounces; // the first wall
    const slime = maker.cling > 0 && fresh, goes = b.bounces > 0 || b.back === 1;
    if (maker.pack && fresh) split(this, b, n);
    if (b.blast > 0) this.explode(b, ripe(this, b), null);
    else if (!goes && !slime) this.events.push({ type: 'impact', owner: b.owner, pos: copy(b.pos), n, size: b.size, key: `i${b.id}` });
    if (slime) stick(this, b, n, goes);
    if (b.bounces > 0) {
      b.bounces--;
      b.blast = b.blast * POWER.popLess < POWER.popLeast ? 0 : b.blast * POWER.popLess;
    } else if (goes) turnBack(this, b);
    else {
      if (b.look === LOOK.piano) this.effect('piano', this.players[b.by], b.pos);
      return slime;
    }
    b.vel = add(b.vel, n, -2 * dot(b.vel, n));
    this.events.push({ type: 'bounce', owner: b.owner, pos: copy(b.pos), n, size: b.size, key: `b${b.id}:${b.bounces}:${b.back}` });
    return true;
  }

  /** Personal Space pushes away from the shooter, also what comes from behind. */
  private away(b: Bullet, p: Player, dir: V3): V3 {
    const { pos, stats } = this.players[b.by];
    return stats.knock > 1 && b.by === b.owner && dir.x * (p.pos.x - pos.x) + dir.z * (p.pos.z - pos.z) < 0 ? v3(-dir.x, dir.y, -dir.z) : dir;
  }

  /** Blast damage fades with distance. It pushes everyone, hurts the shooter only a little, and is a hit for the cards of whoever sent it. sure: whether only the host can know that it happened. */
  explode(b: Bullet, damage: number, direct: Player | null, sure = !!direct): void {
    for (const pane of this.boxes) {
      if (!pane.glass) continue;
      const near = v3(clamp(b.pos.x, pane.min.x, pane.max.x), clamp(b.pos.y, pane.min.y, pane.max.y), clamp(b.pos.z, pane.min.z, pane.max.z)), d = dist(near, b.pos);
      if (d < b.blast) this.chip(pane, damage * (1 - (d / b.blast) * 0.7) * 0.6, near);
    }
    this.events.push({ type: 'explode', owner: b.owner, pos: copy(b.pos), radius: b.blast, direct: sure, key: `e${b.id}:${b.pierce}:${b.bounces}:${b.back}:${b.mode}` });
    for (const p of this.players) {
      const own = p.id === b.owner;
      if (!solid(p) || p.blockT > 0 || (!own && !this.canHit(b.owner, p))) continue;
      const c = centre(p);
      const d = Math.max(0, dist(c, b.pos) - hitRadius(p));
      if (d > b.blast) continue;
      const f = 1 - (d / b.blast) * 0.7;
      const dir = norm(add(sub(c, b.pos), v3(0, 0.6, 0)));
      this.push(p, this.away(b, p, dir), (5 + damage * 0.15 * (own ? 1 : this.players[b.by].stats.knock)) * f);
      if (p === direct) continue;
      const part = damage * f * (own ? 0.15 : POWER.splash);
      this.hurt(p, part, dir, this.players[b.owner], b);
      if (!own) onHit(this, p, b, part);
    }
  }
}
