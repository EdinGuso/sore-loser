import type { Arena } from './arenas.ts';
import { CARD_IDS, CARDS } from './cards.ts';
import type { CardId } from './cards.ts';
import { DT, FALL, GUN, POWER } from './config.ts';
import { add, copy, hypot, lob, norm, scale, sub, v3 } from './math.ts';
import type { Box, V3 } from './math.ts';
import { centre, eye, Match, MAX_CARDS } from './match.ts';
import type { Cmd, GameEvent, Player } from './match.ts';
import { LocalPlay } from './play.ts';
import { cleanRules } from './rules.ts';

/*
 * The shooting range: one player, three dummies and any cards at any time. It runs on the rules of a match, but is never
 * recorded, sent or offered as an arena. So the player may change cards in the middle of a fight, which a match does not know.
 */

const box = (kind: Box['kind'], x: number, y: number, z: number, w: number, h: number, d: number): Box => ({ min: v3(x - w / 2, y, z - d / 2), max: v3(x + w / 2, y + h, z + d / 2), kind });
/** x and z: the middle, y: the lower side. The player starts at the front and looks at the dummies and the high wall behind them. */
export const RANGE: Arena = {
  name: 'Anger Management', fits: [1, 1], text: '',
  palette: { sky: '#1c0a5c', low: '#a02ab0', body: '#3a1a78', top: '#7a34c8', cover: '#d94fe0', glow: '#ffd0f4', accent: '#eaff5a', field: '#2ee68a' },
  boxes: [
    box('floor', 0, -1.8, 0, 34, 1.8, 28),
    box('cover', 0, 0, -13.4, 34, 4.6, 1.2), box('cover', -16.3, 0, -5, 1.4, 1.5, 14), box('cover', 16.3, 0, -5, 1.4, 1.5, 14),
    box('cover', 0, 0, 0, 3, 0.5, 3), box('cover', 7.5, 0, -2.5, 3, 0.5, 3), // below two of the dummies
    box('cover', -13.5, 0, 8, 4, 1.6, 5), box('cover', -13.5, 0, 12, 4, 3.4, 3), box('cover', 13, 0, 9, 5, 1.6, 5), // to jump on
  ],
  spawns: [[v3(7.5, 0.5, -2.5), v3(0, 0.5, 0), v3(-8, 0, -1.5)], [v3(0, 0, 10)]],
};

/** Without the box, which only holds other cards, and Plagiarism: the dummies have nothing to copy. */
export const RANGE_CARDS = CARD_IDS.filter((id) => id !== 'box' && id !== 'copy');
/** Seconds until a dummy is back. */
const BACK = 1.5;
/** Seconds over which the damage is measured. */
const MEASURE = 3;
/** One stands, one moves, one shoots. */
const [MOVES, SHOOTS] = [2, 3];
/** Metres to each side, steps for the whole way there and back, and steps between two shots. */
const WAY = 4, WAY_STEPS = 260, SHOT_STEPS = 90;

/** No rounds: whoever is out comes back, and nobody ever wins. */
export class RangeMatch extends Match {
  readonly homes: V3[];
  private out: number[];

  constructor(seed: number) {
    super({ ...cleanRules({ teams: [0, 1, 1, 1], help: false, timeLimit: 0 }), rounds: 1e9, fights: 1e9 }, seed);
    this.homes = this.players.map((p) => copy(p.pos));
    this.out = this.players.map(() => 0);
    this.phase = 'fight';
    for (const p of this.players) this.ready(p);
  }

  override get arena(): Arena { return RANGE; }

  /** Cards that need a won fight or its start work from the beginning. */
  protected override ready(p: Player): void {
    super.ready(p);
    p.fx.lap = Math.min(1, p.stats.lap);
    p.fx.early = p.stats.early ? POWER.earlyTime : 0;
  }

  override step(cmds: Cmd[]): void {
    const { phaseT } = this;
    super.step(cmds);
    if (this.phase === 'fightOver') { // everybody in one team was out at once
      this.phase = 'fight';
      this.phaseT = phaseT + DT;
      this.winner = null;
      this.fights = [0, 0];
      this.events = this.events.filter((e) => e.type !== 'fightOver');
    }
    for (const p of this.players) {
      if (p.id && p.alive && p.pos.y < FALL.y / 2) this.die(p, null); // it would never find the way up again
      if (p.alive) { this.out[p.id] = 0; continue; }
      if ((this.out[p.id] += DT) < BACK && p.id) continue;
      p.alive = true;
      this.ready(p);
      this.moveTo(p, this.homes[p.id]);
    }
  }

  /** Gives the player these cards. They count at once, with full health. */
  deal(cards: CardId[]): void {
    const [p] = this.players;
    p.cards = cards;
    p.stats = this.statsNext(p);
    p.alive = true;
    this.ready(p);
    this.moveTo(p, p.pos); // whoever has grown in a narrow place goes up until there is room
  }
}

export class RangePlay extends LocalPlay {
  declare readonly match: RangeMatch;
  /** While the player chooses cards, nobody shoots at them. */
  quiet = false;
  private hits: [step: number, damage: number][] = [];

  constructor(seed: number) {
    super(new RangeMatch(seed), []);
    this.seats = this.match.players.slice(1).map(({ id }) => ({ next: () => this.dummy(id) }));
  }

  /** Damage to the dummies per second. A hit counts in full, also beyond the health that was left. What the field below does to them is not the player's. */
  get perSecond(): number { return this.hits.reduce((sum, [, damage]) => sum + damage, 0) / MEASURE; }

  override step(mine: (m: Match) => Cmd): GameEvent[] {
    const events = super.step(mine), { clock } = this.match;
    for (const e of events) if (e.type === 'hit' && e.by === this.me && e.id !== this.me) this.hits.push([clock, e.damage]);
    this.hits = this.hits.filter(([at]) => (clock - at) * DT < MEASURE);
    return events;
  }

  get cards(): CardId[] { return this.match.players[this.me].cards; }

  /** Whether one more of this card is possible. All that an offer would hide may be tried here. */
  fits(id: CardId): boolean {
    const { family, max } = CARDS[id];
    return this.cards.length < MAX_CARDS && this.cards.filter((c) => CARDS[c].family === family).length < max;
  }
  take(id: CardId): boolean {
    if (!this.fits(id)) return false;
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
    const { match } = this, { clock, homes } = match, [me] = match.players, p = match.players[id], from = eye(p), spot = copy(homes[id]);
    if (id === MOVES) spot.x += WAY * (Math.abs(((clock / WAY_STEPS) % 1) * 4 - 2) - 1);
    const x = spot.x - p.pos.x, z = spot.z - p.pos.z, far = hypot(x, z), pace = far < 0.1 ? 0 : Math.min(0.6, far) / far;
    return {
      moveX: x * pace, moveZ: z * pace, jump: p.grounded && spot.y > p.pos.y + 0.1 && far < 2.5, block: false, reload: false,
      aim: add(from, scale(norm(lob(sub(centre(me), from), GUN.bulletSpeed, GUN.bulletGravity)), 20)),
      fire: id === SHOOTS && !this.quiet && clock % SHOT_STEPS === 0,
    };
  }
}
