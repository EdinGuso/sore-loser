import { Bot } from './bot.ts';
import { Match } from './match.ts';
import type { Cmd, GameEvent, MatchState } from './match.ts';
import { v3 } from './math.ts';
import type { V3 } from './math.ts';
import { Recorder } from './recording.ts';
import { cleanRules } from './rules.ts';
import type { Rules } from './rules.ts';
import { GuestSync, HostSync } from './sync.ts';
import type { Connection, InputMsg, Message, StateMsg } from './sync.ts';

/*
 * A match as one player takes part in it: behind the menu, solo, as host or as guest. They differ only in
 * who gives the commands and where the match runs. Nothing here needs a page, so tests and a later server
 * can use it. How host and guest find together is in lobby.ts.
 */
export interface Play {
  readonly match: Match;
  /** The player who sits here. */
  readonly me: number;
  /** Null when this match is not recorded here. */
  readonly recorder: Recorder | null;
  /** Added to the drawn position of each player, to hide small network corrections. */
  readonly offset: V3[];
  /** Takes over what has arrived. Call once per picture, before the steps. */
  refresh(dt: number): GameEvent[];
  /** Runs one step of the match. mine is only asked for a command when the step really happens. */
  step(mine: (m: Match) => Cmd): GameEvent[];
  /** Takes a card for the player who sits here. False when there is nothing to take. */
  pick(i: number): boolean;
}

/** Gives the commands of one player: a bot, or a guest over the network. */
export interface Seat {
  next(match: Match): Cmd;
  /** The card a bot takes, or null while it thinks. A guest's choice arrives as a message instead. */
  pick?(match: Match): number | null;
}
export type Seed = () => number;

export function botSeat(id: number, seed: number): Seat {
  const bot = new Bot(seed);
  return { next: (m) => bot.think(m, id), pick: (m) => bot.pick(m) };
}

/** A match that runs here. The person here is player 0, the seats are the players from 1 on. */
export class LocalPlay implements Play {
  readonly me = 0;
  readonly offset: V3[];
  readonly match: Match;
  readonly recorder: Recorder | null;
  private seats: Seat[];

  constructor(run: Match | Recorder, seats: Seat[]) {
    this.recorder = run instanceof Recorder ? run : null;
    this.match = run instanceof Recorder ? run.match : run;
    this.seats = seats;
    this.offset = this.match.players.map(() => v3());
  }

  refresh(): GameEvent[] { return []; }

  step(mine: (m: Match) => Cmd): GameEvent[] {
    const { match } = this, run = this.recorder ?? match;
    if (match.phase === 'pick') {
      for (const { id, chosen } of match.picks) {
        const i = chosen === null ? this.seats[id - 1]?.pick?.(match) ?? null : null;
        if (i !== null) run.pick(id, i);
      }
    }
    run.step([mine(match), ...this.seats.map((s) => s.next(match))]);
    const { events } = match;
    match.events = [];
    return events;
  }

  pick(i: number): boolean { return this.pickFor(this.me, i); }

  protected pickFor(id: number, i: number): boolean { return (this.recorder ?? this.match).pick(id, i); }
}

const bots = (rules: Rules, seed: Seed): Seat[] => rules.teams.slice(1).map((_, i) => botSeat(i + 1, seed()));
/** The fight behind the menu. Not recorded, because it never ends. */
export function menuPlay(seed: Seed): Play {
  const rules = cleanRules({ rounds: 999, fights: 1 });
  return new LocalPlay(new Match(rules, seed()), bots(rules, seed));
}
/** One person against bots. Nobody waits for them, so they can take their time to pick. */
export const soloPlay = (rules: Rules, seed: Seed): Play => new LocalPlay(new Recorder({ ...rules, pickTime: 0 }, seed()), bots(rules, seed));

/** A match that runs here, against or with guests who get to see it. Guests are the players from 1 on, then come bots. */
export class HostPlay extends LocalPlay {
  private game: number;
  private guests: { link: Connection; sync: HostSync }[];

  constructor(rules: Rules, game: number, seed: Seed, links: Connection[]) {
    const guests = links.map((link) => ({ link, sync: new HostSync(game) }));
    super(new Recorder(rules, seed()), bots(rules, seed).map((bot, i) => guests[i]?.sync ?? bot));
    this.game = game;
    this.guests = guests;
  }

  override step(mine: (m: Match) => Cmd): GameEvent[] {
    const events = super.step(mine);
    let state: MatchState | null = null; // the same object for all guests, so it is packed only once
    for (const { link, sync } of this.guests) {
      const msg = sync.after(() => state ??= this.match.save(), events, link.busy && this.match.phase !== 'matchOver');
      if (msg) link.send(msg);
    }
    return events;
  }

  /** from: the connection the message came through. The message itself cannot say who sent it. */
  receive(m: Message, from: Connection): void {
    const i = this.guests.findIndex((g) => g.link === from);
    if (i < 0) return;
    if (m.t === 'in') this.guests[i].sync.receive(m as unknown as InputMsg);
    else if (m.t === 'pick' && m.g === this.game && m.fight === this.match.fight) this.pickFor(i + 1, Number(m.i));
  }
}

/** A match that runs at the host. Here it is only predicted. */
export class GuestPlay implements Play {
  readonly me: number;
  readonly recorder = null;
  readonly match: Match;
  private game: number;
  private link: Connection;
  private sync: GuestSync;
  private picked = 0; // the last fight after which a card was taken

  constructor(rules: Rules, me: number, game: number, link: Connection) {
    this.match = new Match(rules, 1);
    this.match.predict = true;
    this.match.events = [];
    this.me = me;
    this.game = game;
    this.link = link;
    this.sync = new GuestSync(game, me, rules.teams.length);
  }

  /** Others are shown a moment late, but the lift under them is not: keep their feet on it. */
  get offset(): V3[] { return this.sync.offset.map((o, i) => v3(o.x, o.y + this.match.liftOf(this.match.players[i]), o.z)); }

  receive(m: Message): void { if (m.t === 'st') this.sync.receive(m as unknown as StateMsg); }

  refresh(dt: number): GameEvent[] { return this.sync.apply(this.match, dt); }

  step(mine: (m: Match) => Cmd): GameEvent[] {
    if (this.sync.blocked) return [];
    const { msg, events } = this.sync.step(this.match, mine(this.match));
    if (msg) this.link.send(msg);
    return events;
  }

  pick(i: number): boolean {
    const { phase, picks, fight } = this.match;
    if (phase !== 'pick' || this.picked === fight || !picks.some((p) => p.id === this.me && p.chosen === null)) return false;
    this.picked = fight;
    this.link.send({ t: 'pick', g: this.game, i, fight });
    return true;
  }
}
