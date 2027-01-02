import type { Arena } from '../arenas/arenas.ts';
import { CARD_IDS } from '../cards/cards.ts';
import type { CardId } from '../cards/cards.ts';
import { misfit, whyNot } from '../cards/offer.ts';
import type { Why } from '../cards/offer.ts';
import { flightOf } from '../cards/powers.ts';
import { DT, FALL, GUN, POWER } from '../config.ts';
import { add, copy, hypot, lob, norm, scale, sub, v3 } from '../math.ts';
import type { Box, V3 } from '../math.ts';
import { centre, eye, Match, MAX_CARDS, solid } from './match.ts';
import type { Bullet, Cmd, GameEvent, Player } from './match.ts';
import { LocalPlay } from './play.ts';
import { Training, TRAINING_CARDS } from './training.ts';
import { cleanRules } from '../rules.ts';

/*
 * The shooting range: one player, four dummies and any cards at any time. It runs on the rules of a match, but is never
 * recorded, sent or offered as an arena. So the player may change cards in the middle of a fight, which a match does not know.
 */

const box = (kind: Box['kind'], x: number, y: number, z: number, w: number, h: number, d: number): Box => ({ min: v3(x - w / 2, y, z - d / 2), max: v3(x + w / 2, y + h, z + d / 2), kind });
/** x and z: the middle, y: the lower side. The player starts at the front. The first dummy stands where the crosshair is then: right of the player, because the camera is there too. */
export const RANGE: Arena = {
  name: 'Anger Management', fits: [1, 1], text: '',
  palette: { sky: '#1c0a5c', low: '#a02ab0', body: '#3a1a78', top: '#7a34c8', cover: '#d94fe0', glow: '#ffd0f4', accent: '#eaff5a', field: '#2ee68a' },
  boxes: [
    box('floor', 0, -1.8, 0, 34, 1.8, 28),
    box('cover', 0, 0, -13.4, 34, 4.6, 1.2), box('cover', -16.3, 0, -5, 1.4, 1.5, 14), box('cover', 16.3, 0, -5, 1.4, 1.5, 14),
    box('cover', 8, 0, -2.5, 3, 0.5, 3), // below the dummy that shoots
    box('cover', -13.5, 0, 8, 4, 1.6, 5), box('cover', -13.5, 0, 12, 4, 3.4, 3), box('cover', 13, 0, 9, 5, 1.6, 5), // to jump on
  ],
  // The places of a team are turned by one, see placePlayers: the first is that of the last dummy.
  spawns: [[v3(5, 0, -11.8), v3(0.95, 0, 0), v3(-7.5, 0, -1.5), v3(8, 0.5, -2.5)], [v3(0, 0, 10)]],
  pads: [{ x: -5, y: 0, z: 4, w: 2, d: 2, up: 20 }], // up to the highest block, and far enough from the edge for somebody who keeps running
};

/** The round mat to practise blocks on, in front of the dummy that shoots. x and z: its middle, w: how wide. Clear of the way from the start to that dummy, so that nobody is shot at by accident. */
export const MAT = { x: 5.5, z: 4.5, w: 2.8 };

/** Without the box, which only holds other cards, and Plagiarism: the dummies have nothing to copy. */
export const RANGE_CARDS = CARD_IDS.filter((id) => id !== 'box' && id !== 'copy');
/** Seconds over which the damage is measured. */
const MEASURE = 3;
/** One stands, one moves, one shoots, and FAR_ONE stands so far away that a shot at its middle falls short. */
const [MOVES, SHOOTS] = [2, 3];
export const FAR_ONE = 4;
/** Metres that a bullet has flown at least when it was fired from 19.7 m away, where the training sends nobody back. Counted in whole steps of 0.77 m. */
export const FAR_SHOT = 19;
/** Metres to each side, steps for the whole way there and back, steps between two shots, and steps on the mat before the first one. */
const WAY = 4, WAY_STEPS = 260, SHOT_STEPS = 90, FIRST_SHOT = 60;
/** Of a bullet of the dummy that shoots. With the normal 25 it knocked out whoever tried something every 6 seconds. */
const SHOT_DAMAGE = 10;
/** Steps before a shot at which the training says that it comes. Whoever presses only when they see the bullet is always too late. */
const WARN = 24;
/** After so many presses in a row that were too late, the sign comes so many steps before the shot. */
const LATE = 3, EARLY = 36;
/** Steps more on the mat before the first shot, so that somebody in the training can read what to do. */
const READ = 60;
/** Seconds that the card chosen in the training is shown. */
const SHOWN = 1.5;
/** Steps that the player lies there after a knock-out. Without them, a strong Boom at the own feet knocked out 30 times a second. */
const OUT_STEPS = 60;

/** No rounds: a dummy that is knocked out is full again at once, the player after a second, and nobody ever wins. */
export class RangeMatch extends Match {
  private homes: V3[];
  /** Steps until the player is back. */
  private out = 0;
  /** How far the last bullet that hit FAR_ONE had flown, so whoever runs on meanwhile has still aimed from afar. */
  flown = 0;

  constructor(seed: number) {
    super({ ...cleanRules({ teams: [0, 1, 1, 1, 1], help: false, timeLimit: 0, pickTime: 0 }), rounds: 1e9, fights: 1e9 }, seed);
    this.homes = this.players.map((p) => copy(p.pos));
    this.phase = 'fight';
    this.players[SHOOTS].stats.damage = SHOT_DAMAGE;
    for (const p of this.players) this.ready(p);
  }

  override get arena(): Arena { return RANGE; }

  /** Whether the player is on the mat and not knocked out. A jump there counts too, or it would start the wait for the next shot again. */
  get onMat(): boolean { const [{ alive, pos }] = this.players; return alive && hypot(pos.x - MAT.x, pos.z - MAT.z) < MAT.w / 2; }

  /** Where a player belongs now. */
  spot(id: number): V3 {
    const at = copy(this.homes[id]);
    if (id === MOVES) at.x += WAY * (Math.abs(((this.clock / WAY_STEPS) % 1) * 4 - 2) - 1);
    return at;
  }

  /** Cards that need a won fight or its start work from the beginning. */
  override ready(p: Player): void {
    super.ready(p);
    p.fx.lap = Math.min(1, p.stats.lap);
    p.fx.early = p.stats.early ? POWER.earlyTime : 0;
  }

  /** The player is alone, and nothing ends when they lie there. */
  override stands(p: Player): boolean { return !p.id || solid(p); }

  override step(cmds: Cmd[]): void {
    if (this.out && !--this.out) this.comeBack();
    if (this.phase === 'reveal' && this.phaseT > SHOWN) this.resume(this.players[0].cards); // after the picks of a match, a new fight would begin
    super.step(cmds);
    this.players[SHOOTS].ammo = GUN.ammo; // it never reloads, so the first shot always comes in time
    for (const p of this.players) if (p.id && p.pos.y < FALL.y / 2) this.die(p, null); // a dummy would never find the way up again
  }

  override hurt(p: Player, damage: number, dir: V3, from: Player | null, shot?: Bullet): void {
    if (p.id === FAR_ONE && shot) { const { bulletSpeed } = this.players[shot.by].stats; this.flown = (flightOf(bulletSpeed) - shot.life) * bulletSpeed; }
    super.hurt(p, damage, dir, from, shot);
  }

  /**
   * Everything that belongs to a knock-out happens, but a dummy is never away: while one was out, strong shots did hardly more damage per
   * second than weak ones. It keeps its burns and marks, but gets a new piano, and the other bullets of the same shot still hit it.
   */
  override die(p: Player, from: Player | null): void {
    super.die(p, from);
    if (!p.id) { this.out = OUT_STEPS; return; }
    p.alive = true;
    p.hp = p.stats.maxHp;
    p.fx.piano = 0;
    this.moveTo(p, this.spot(p.id));
  }

  /** The player keeps what the cards have collected, and what counts once in a fight is there again. */
  private comeBack(): void {
    const [p] = this.players, { kept, keep, vacs, pep, pepT } = p.fx;
    this.deal(p.cards);
    Object.assign(p.fx, { kept, keep, vacs, pep, pepT });
  }

  /** The card pick of a match, in the middle of the training. */
  offer(): void {
    this.bullets = []; // one that hits later would count as a shot with the new card
    this.picks = [{ id: 0, offer: TRAINING_CARDS, box: [], fallback: 0, chosen: null }];
    this.setPhase('pick');
  }

  /** Goes on with these cards, also out of the card pick. */
  resume(cards: CardId[]): void {
    this.picks = [];
    this.setPhase('fight');
    this.deal(cards);
  }

  /** Puts the player back at the start, without cards. */
  restart(): void {
    const [p] = this.players;
    this.bullets = [];
    p.alive = false; // so that `deal` does it
    this.resume([]);
    p.yaw = p.pitch = 0;
  }

  /** Gives the player these cards. They count at once, with full health, also for somebody who lies there: that one is back at the start. */
  deal(cards: CardId[]): void {
    const [p] = this.players;
    p.cards = cards;
    p.stats = this.statsNext(p);
    this.ready(p);
    this.moveTo(p, p.alive ? p.pos : this.spot(0)); // whoever has grown in a narrow place goes aside
    p.alive = true;
    this.out = 0;
  }
}

export class RangePlay extends LocalPlay {
  declare readonly match: RangeMatch;
  /** While the player chooses cards, nobody shoots at them. */
  quiet = false;
  /** Null when it does not run. */
  training: Training | null = null;
  /** In the training: the next shot comes in a moment and can be blocked. */
  warns = false;
  /** The cards of before the training, until they are back. */
  private own: CardId[] = [];
  /** For how many steps the player has been on the mat. */
  private waited = 0;
  /** Whether the button is still held since a knock-out. Until it is let go, the gun rests, or a shot at the own feet would go on and on. */
  private held = false;
  private hits: [step: number, damage: number, far: boolean][] = [];

  constructor(seed: number) {
    super(new RangeMatch(seed), []);
    this.seats = this.match.players.slice(1).map(({ id }) => ({ next: () => this.dummy(id) }));
  }

  /**
   * Damage to the dummies per second. A hit counts in full, also beyond the health that was left. What the field below does to them is not the player's.
   * FAR_ONE counts for itself and the larger number stands: added up, stray pellets and blasts that reach it would make the same gun a third stronger.
   */
  get perSecond(): number {
    const sum = (at: boolean): number => this.hits.reduce((s, [, damage, far]) => (far === at ? s + damage : s), 0);
    return Math.max(sum(false), sum(true)) / MEASURE;
  }

  override step(mine: (m: Match) => Cmd): GameEvent[] {
    // In the training the dummy shoots only in the step about blocking, or it would hit whoever reads something else there.
    this.waited = this.match.onMat && !this.quiet && (this.training?.tasks.includes('block') ?? true) ? this.waited + 1 : this.training ? -READ : 0;
    const events = super.step((m) => {
      const cmd = mine(m);
      this.held = cmd.fire && (this.held || !m.players[this.me].alive);
      return { ...cmd, fire: cmd.fire && !this.held };
    }), { clock } = this.match;
    for (const e of events) if (e.type === 'hit' && e.by === this.me && e.id !== this.me) this.hits.push([clock, e.damage, e.id === FAR_ONE]);
    this.hits = this.hits.filter(([at]) => (clock - at) * DT < MEASURE);
    if (this.training) this.teach(this.training, events);
    return events;
  }

  /** Starts the training from its first step, also when it runs already. */
  train(): void {
    if (!this.training || this.training.over) this.own = this.cards;
    this.training = new Training();
    this.warns = false;
    this.match.restart();
  }

  /** Ends the training at any time. The cards of before come back. */
  endTraining(): void {
    if (this.training && !this.training.over) this.match.resume(this.own);
    this.training = null;
    this.warns = false;
  }

  private teach(training: Training, events: GameEvent[]): void {
    const { match } = this, [me] = match.players;
    if (training.next(match, events)) {
      if (training.tasks.includes('pick')) match.offer();
      else if (training.over) { if (this.own.length) match.deal(this.own); } // whoever had none keeps the new card
      else if (!training.tasks.length) this.training = null;
    }
    const left = (FIRST_SHOT - (this.waited % SHOT_STEPS) + SHOT_STEPS) % SHOT_STEPS;
    const mine = (type: 'hit' | 'block'): boolean => events.some((e) => e.type === type && !e.id);
    if (training.told === 'sign' && mine('hit')) {
      if (me.blockCd > 0) training.late = 0; // pressed too early, so the normal sign is right
      training.told = me.blockCd > 0 ? null : 'hit';
    }
    if (training.told === 'hit' && mine('block')) { training.late++; training.told = null; }
    const sign = training.late < LATE ? WARN : EARLY;
    if (left === sign && me.blockCd <= 0) { this.warns = true; training.told = 'sign'; } // while the shield loads, pressing would do nothing
    this.warns &&= this.waited > 0 && !!left && left <= sign && me.blockCd <= 0 && training.tasks.includes('block');
  }

  get cards(): CardId[] { return this.match.players[this.me].cards; }

  /** Why this card cannot be taken now: as in a match, where it would not be offered. Only luck and the tiers do not count here. */
  whyNot(id: CardId): Why | null { return this.cards.length < MAX_CARDS ? whyNot(this.cards, id) : 'little'; }
  /** A card that no match could have given together with the others, which can happen when one was taken off. */
  get misfit(): ReturnType<typeof misfit> { return misfit(this.cards); }
  take(id: CardId): boolean {
    if (this.whyNot(id)) return false;
    this.match.deal([...this.cards, id]);
    return true;
  }
  /** Takes away the newest copy of this card, or all cards. */
  drop(id?: CardId): void {
    const at = id ? this.cards.lastIndexOf(id) : -1;
    if (!id || at >= 0) this.match.deal(id ? this.cards.filter((_, i) => i !== at) : []);
  }

  /** Dummies look at the player, and walk back when something has pushed them away. */
  private dummy(id: number): Cmd {
    const { match } = this, [me] = match.players, p = match.players[id], from = eye(p), spot = match.spot(id);
    const x = spot.x - p.pos.x, z = spot.z - p.pos.z, far = hypot(x, z), pace = far < 0.1 ? 0 : Math.min(0.6, far) / far;
    const stuck = far > 1 && hypot(p.vel.x, p.vel.z) < 1; // something is in the way
    return {
      moveX: x * pace, moveZ: z * pace, jump: p.grounded && (stuck || (spot.y > p.pos.y + 0.1 && far < 2.5)), block: false, reload: false,
      aim: add(from, scale(norm(lob(sub(centre(me), from), GUN.bulletSpeed, GUN.bulletGravity)), 20)),
      fire: id === SHOOTS && this.waited % SHOT_STEPS === FIRST_SHOT,
    };
  }
}
