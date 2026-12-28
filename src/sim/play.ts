import { Bot } from './bot.ts';
import { Match } from './match.ts';
import type { Cmd, GameEvent } from './match.ts';
import { v3 } from './math.ts';
import type { V3 } from './math.ts';
import { Recorder } from './recording.ts';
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
  readonly me: 0 | 1;
  /** Null when this match is not recorded here. */
  readonly recorder: Recorder | null;
  /** Added to the drawn position of each player, to hide small network corrections. */
  readonly offset: [V3, V3];
  /** Takes over what has arrived. Call once per picture, before the steps. */
  refresh(dt: number): GameEvent[];
  /** Runs one step of the match. mine is only asked for a command when the step really happens. */
  step(mine: (m: Match) => Cmd): GameEvent[];
  /** Takes a card for the player who sits here. False when it is not their turn. */
  pick(i: number): boolean;
}

/** Gives the commands of one player: a bot, or a guest over the network. */
export interface Seat { next(match: Match): Cmd }
export type Seed = () => number;

export function botSeat(id: 0 | 1, seed: number): Seat {
  const bot = new Bot(seed);
  return { next: (m) => bot.think(m, id) };
}

/** A match that runs here. */
export class LocalPlay implements Play {
  readonly me = 0;
  readonly offset: [V3, V3] = [v3(), v3()];
  readonly match: Match;
  readonly recorder: Recorder | null;
  private foe: Seat;

  constructor(run: Match | Recorder, foe: Seat) {
    this.recorder = run instanceof Recorder ? run : null;
    this.match = run instanceof Recorder ? run.match : run;
    this.foe = foe;
  }

  refresh(): GameEvent[] { return []; }

  step(mine: (m: Match) => Cmd): GameEvent[] {
    (this.recorder ?? this.match).step([mine(this.match), this.foe.next(this.match)]);
    const { events } = this.match;
    this.match.events = [];
    return events;
  }

  pick(i: number): boolean { return this.pickFor(this.me, i); }

  protected pickFor(id: 0 | 1, i: number): boolean {
    if (this.match.phase !== 'pick' || this.match.picker !== id) return false;
    (this.recorder ?? this.match).pick(i);
    return true;
  }
}

/** Two bots who fight behind the menu. Not recorded, because it never ends. */
export const menuPlay = (seed: Seed): Play => new LocalPlay(new Match(999, [true, true], seed()), botSeat(1, seed()));
export const soloPlay = (target: number, seed: Seed): Play => new LocalPlay(new Recorder(target, [false, true], seed()), botSeat(1, seed()));

/** A match that runs here, against a guest who gets to see it. */
export class HostPlay extends LocalPlay {
  private game: number;
  private link: Connection;
  private sync: HostSync;

  constructor(target: number, game: number, seed: number, link: Connection) {
    const sync = new HostSync(game);
    super(new Recorder(target, [false, false], seed), sync);
    this.game = game;
    this.link = link;
    this.sync = sync;
  }

  override step(mine: (m: Match) => Cmd): GameEvent[] {
    const events = super.step(mine);
    const msg = this.sync.after(this.match, events, this.link.busy && this.match.phase !== 'matchOver');
    if (msg) this.link.send(msg);
    return events;
  }

  receive(m: Message): void {
    if (m.t === 'in') this.sync.receive(m as unknown as InputMsg);
    else if (m.t === 'pick' && m.g === this.game && m.round === this.match.round) this.pickFor(1, Number(m.i));
  }
}

/** A match that runs at the host. Here it is only predicted. */
export class GuestPlay implements Play {
  readonly me = 1;
  readonly recorder = null;
  readonly match: Match;
  private game: number;
  private link: Connection;
  private sync: GuestSync;
  private picked = 0; // the last round in which a card was taken

  constructor(target: number, game: number, link: Connection) {
    this.match = new Match(target, [false, false], 1);
    this.match.predict = true;
    this.match.events = [];
    this.game = game;
    this.link = link;
    this.sync = new GuestSync(game);
  }

  get offset(): [V3, V3] { return this.sync.offset; }

  receive(m: Message): void { if (m.t === 'st') this.sync.receive(m as unknown as StateMsg); }

  refresh(dt: number): GameEvent[] { return this.sync.apply(this.match, dt); }

  step(mine: (m: Match) => Cmd): GameEvent[] {
    if (this.sync.blocked) return [];
    const { msg, events } = this.sync.step(this.match, mine(this.match));
    if (msg) this.link.send(msg);
    return events;
  }

  pick(i: number): boolean {
    const { phase, picker, round } = this.match;
    if (phase !== 'pick' || picker !== this.me || this.picked === round) return false;
    this.picked = round;
    this.link.send({ t: 'pick', g: this.game, i, round });
    return true;
  }
}
