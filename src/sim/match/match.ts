// A match: who takes part, and what happens in one step. The parts of a step are in rounds.ts, player.ts, body.ts and bullets.ts.
import { ARENAS, layoutOf } from '../arenas/arenas.ts';
import type { Arena } from '../arenas/arenas.ts';
import { statsFor } from '../cards/cards.ts';
import type { CardId, Family, Stats } from '../cards/cards.ts';
import { BODY, DT, FALL, MAX_LAG, MOVE, POWER, ROUND } from '../config.ts';
import { add, clamp, copy, hypot, makeRng, rand, v3 } from '../math.ts';
import type { Box, V3 } from '../math.ts';
import { Boxes, carry, gravityAt, poses } from '../mechanics.ts';
import type { Panes } from '../mechanics.ts';
import { copied } from '../cards/offer.ts';
import { counts, noFx, onDown, soften, swapPlaces } from '../cards/powers.ts';
import { applyRules } from '../rules.ts';
import type { FunId, Rules } from '../rules.ts';
import { scoreBefore, underWay, does, solid, centre } from './state.ts';
import type { Player, Bullet, GameEvent, Phase, CardPick, Cmd, MatchState } from './state.ts';
export { LOOK, MODE, MAX_BULLETS, inReach, MAX_CARDS, PHASES, underWay, scoreBefore, solid, centre, eye, does } from './state.ts';
export type { Cmd, Player, Bullet, CardPick, Phase, GameEvent, MatchState } from './state.ts';
import { startFight, offerCards, afterPicks, placePlayers as placePlayersOf, pick as pickOf } from './rounds.ts';
import { moveTo as moveToOf } from './body.ts';
import { stepPlayer } from './player.ts';
import { stepBullets, explode as explodeOf } from './bullets.ts';
import { save as saveOf, load as loadOf } from '../online/snapshot.ts';

export class Match {
  readonly rules: Rules;
  largest: number; // players in the larger team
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
  ground = new Boxes();
  /** On the guest: this player has gone through so many more steps than the others, who are shown later. */
  ahead: number | null = null;
  late = 0;
  /** Set on the guest: moves everything, but leaves damage, deaths and match flow to the host. */
  predict = false;
  /** The arenas of the next fights. */
  arenas: number[] = [];
  /** Switcheroo: who changes places at the end of the step, with the caught bullets. */
  swaps: [Player, Player, Bullet[]][] = [];
  /** Bullets that others have broken into. They fly from the next step on. */
  born: Bullet[] = [];
  lag: number[];
  /** Whether anybody has done something since the start of this fight. */
  played = false;
  dealt = ''; // the cards of everybody and the fun modifier when the values were worked out
  /** Where the players were after each of the last steps, newest last. Not kept on the guest. */
  past: Pick<Player, 'pos' | 'blockT'>[][] = [];

  constructor(rules: Rules, seed: number) {
    this.rules = rules;
    this.largest = Math.max(...[0, 1].map((t) => rules.teams.filter((x) => x === t).length));
    this.rng = makeRng(seed);
    this.players = rules.teams.map((team, id) => this.makePlayer(id, team));
    this.lag = this.players.map(() => 0);
    startFight(this);
    if (rules.startCards) offerCards(this, this.players);
  }

  /** The arena of this fight, in the version for the larger team or for the score. A round that was just won changes only the next one. */
  get arena(): Arena { return layoutOf(ARENAS[this.arenaIndex], this.largest, scoreBefore(this)); }

  /** The boxes of the arena as they are now. */
  get boxes(): Box[] { return this.boxesAt(this.clock); }
  boxesAt(clock: number): Box[] { return this.ground.at(this.arena, this.panes, clock); }

  /** The steps of the fight that this player has gone through. */
  clockOf(p: Player): number { return p.id === this.ahead ? this.clock : this.clock - this.late; }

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
  get funNext(): FunId | null { return this.funOf(this.score[0] + this.score[1]); }
  funOf(round: number): FunId | null { return this.rules.fun[round % this.rules.fun.length] ?? null; }

  /** Everybody picks cards before the first fight. */
  get opening(): boolean { return this.score[0] + this.score[1] === 0; }

  /** Running speed, and gravity as a share of the normal one. */
  get speed(): number { return (MOVE.speed * this.rules.speed) / 100; }
  get gravity(): number { return this.gravityOf(this.fun); }
  /** In the next fight, like statsNext. */
  get gravityNext(): number { return this.gravityOf(this.funNext); }
  gravityOf(fun: FunId | null): number { return fun === 'moon' ? 0.4 : this.rules.gravity / 100; }
  /** The same for a player at this place, also with the light air of an arena. */
  gravityAt(pos: V3): number { return this.gravity * gravityAt(this.arena, pos); }

  /** Height of the energy field. It rises when the time limit of a fight is over. */
  get fieldY(): number { return FALL.y + Math.max(0, this.overtime) * FALL.rise; }

  /** Seconds since the time limit of the fight, below 0 before. */
  get overtime(): number { return this.rules.timeLimit ? this.clock * DT - this.rules.timeLimit : -1; }

  /** Whether the last fight has also decided the round. */
  get roundWon(): boolean { return this.winner !== null && !this.fights[this.winner]; }

  /**
   * Whether everything stands still until somebody does something. After a draw in which nobody has done anything the next fight would go
   * the same way, and so on for good. A guest knows it from the time: any other draw is long over by then.
   */
  get waits(): boolean { return this.phase === 'fightOver' && this.winner === null && this.phaseT > ROUND.overTime + 1.5; }

  enemies(p: Player): Player[] { return this.players.filter((q) => q.team !== p.team); }

  /** Whether shots of player a can reach player p. */
  canHit(a: number, p: Player): boolean {
    return p.id !== a && (this.rules.friendlyFire || p.team !== this.players[a].team);
  }

  makePlayer(id: number, team: number): Player {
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
  statsOf(p: Player, fun = this.fun): Stats {
    const s = statsFor(this.cardsOf(p));
    applyRules(s, this.rules, fun);
    if (this.rules.help) {
      const own = this.rules.teams.filter((t) => t === p.team).length, others = this.rules.teams.length - own;
      if (own < others) s.maxHp = Math.round((s.maxHp * others) / own);
    }
    return s;
  }

  /** Full health and ammo, and all cards as at the start of a fight. */
  ready(p: Player): void {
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

  setPhase(p: Phase): void { this.phase = p; this.phaseT = 0; }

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
        if (this.phaseT >= (this.opening && this.opened + 1 < this.rules.startCards ? ROUND.revealNext : all)) afterPicks(this);
        return;
      }
      if (this.rules.pickTime && this.phaseT >= this.rules.pickTime) for (const p of this.picks) this.pick(p.id, p.fallback);
      return;
    }
    if (this.phase === 'matchOver') return;

    const live = this.phase !== 'countdown';
    if (live) {
      this.played ||= cmds.some(does);
      if (this.waits && (this.predict || !this.played)) return;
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
      stepPlayer(this, p, cmds[p.id], live, boxes);
    }
    this.separate(only);
    stepBullets(this, only);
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
      const up = new Set(this.players.filter((p) => this.stands(p)).map((p) => p.team));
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
    } else if (this.phase === 'fightOver' && this.phaseT >= ROUND.overTime && (this.played || this.winner !== null)) {
      this.bullets = [];
      if (!this.roundWon) startFight(this);
      else if (this.score[this.winner!] >= this.rules.rounds) {
        this.setPhase('matchOver');
        this.events.push({ type: 'matchOver' });
      } else {
        offerCards(this, this.players.filter((p) => this.rules.cardsForAll || p.team !== this.winner));
      }
    }
  }

  /** shot: the bullet that did it. The lifesteal of whoever sent it counts, unless it is no hit for their cards. */
  hurt(p: Player, damage: number, dir: V3, from: Player | null, shot?: Bullet): void {
    if (!solid(p) || this.phase !== 'fight' || this.predict) return;
    damage = soften(this, p, damage, from);
    const cost = Math.min(damage, p.hp);
    p.hp -= damage;
    if (poses(this.arena, p)) p.fx.still = 0; // also when it does not push
    if (shot && counts(shot) && from && from.team !== p.team) this.heal(from, damage * from.stats.lifesteal);
    this.events.push({ type: 'hit', id: p.id, by: from ? from.id : null, pos: centre(p), dir, damage, cost, ...(shot && !shot.child && shot.by === shot.owner ? { shot: shot.first ?? shot.id } : {}) });
    if (p.hp > 0) return;
    p.hp = 0;
    if (!onDown(this, p, from)) this.die(p, from);
  }

  /** Whether this player keeps the own team in the fight. */
  stands(p: Player): boolean { return solid(p); }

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

  separate(only: number | null): void {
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

  placePlayers(): void { placePlayersOf(this); }
  pick(id: number, i: number): boolean { return pickOf(this, id, i); }
  moveTo(p: Player, pos: V3): void { moveToOf(this, p, pos); }
  explode(b: Bullet, damage: number, direct: Player | null, sure = !!direct): void { explodeOf(this, b, damage, direct, sure); }
  save(): MatchState { return saveOf(this); }
  load(s: MatchState): void { loadOf(this, s); }
}
