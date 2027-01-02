import { Bot } from '../bots/bot.ts';
import { Match } from './match.ts';
import type { Cmd, GameEvent, MatchState } from './match.ts';
import { v3 } from '../math.ts';
import type { V3 } from '../math.ts';
import { Recorder } from './recording.ts';
import { cleanRules } from '../rules.ts';
import type { Rules } from '../rules.ts';
import { Stutter } from '../online/stutter.ts';
import { Tally } from './tally.ts';
import { GuestSync, HostSync } from '../online/sync.ts';
import type { Connection, InputMsg, Message, StateMsg } from '../online/sync.ts';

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
  return { next: (m) => bot.think(m, id), pick: (m) => bot.pick(m, id) };
}

/** A match that runs here. The person here is player 0, the seats are the players from 1 on. */
export class LocalPlay implements Play {
  readonly me = 0;
  readonly offset: V3[];
  readonly match: Match;
  readonly recorder: Recorder | null;
  readonly tally: Tally;
  protected seats: Seat[];

  constructor(run: Match | Recorder, seats: Seat[]) {
    this.recorder = run instanceof Recorder ? run : null;
    this.match = run instanceof Recorder ? run.match : run;
    this.seats = seats;
    this.tally = new Tally(this.match.players.length);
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
    this.tally.add(match, events);
    return events;
  }

  pick(i: number): boolean { return this.pickFor(this.me, i); }

  protected pickFor(id: number, i: number): boolean { return (this.recorder ?? this.match).pick(id, i); }
}

/** Nobody watches the arena or the cards behind the menu, so it goes straight on to the next fight. */
class MenuPlay extends LocalPlay {
  override step(mine: (m: Match) => Cmd): GameEvent[] {
    const events = super.step(mine);
    while (this.match.phase === 'intro' || this.match.phase === 'reveal') events.push(...super.step(mine));
    return events;
  }
}

const bots = (rules: Rules, seed: Seed): Seat[] => rules.teams.slice(1).map((_, i) => botSeat(i + 1, seed()));
/** The fight behind the menu. Not recorded, because it never ends. */
export function menuPlay(seed: Seed): Play {
  const rules = { ...cleanRules({ fights: 1 }), rounds: 1e9 };
  return new MenuPlay(new Match(rules, seed()), bots(rules, seed));
}

const PATIENCE = 20; // seconds until a bot also picks the card of a guest who is away

/** The connection to a guest, and whether they look at another window. */
export interface Guest { link: Connection; away: boolean }

/** A match that runs here, with bots and with guests who get to see it. */
export class HostPlay extends LocalPlay {
  /** Called when the match is decided. */
  over = (): void => {};
  /** Called before every step during the introduction of a fight, or before the first step of the 3, 2, 1. Then somebody can take over from a bot. */
  open = (): void => {};
  private game: number;
  private guests: { id: number; guest: Guest; sync: HostSync }[] = [];
  private seed: Seed;
  /** Called when the sign for a bad connection comes or goes, see stutter.has. */
  stutters = (): void => {};
  readonly stutter = new Stutter();

  /** others: who plays from player 1 on, null for a bot. */
  constructor(rules: Rules, game: number, seed: Seed, others: (Guest | null)[]) {
    super(new Recorder(rules, seed()), bots(rules, seed));
    this.game = game;
    this.seed = seed;
    others.forEach((guest, i) => { if (guest) this.seat(i + 1, guest); });
  }

  private seat(id: number, guest: Guest, missed: GameEvent[] = []): void {
    const bot = this.seats[id - 1], sync = new HostSync(this.game, missed);
    this.guests.push({ id, guest, sync });
    // A bot helps out while the guest cannot play. The commands are used up all the same.
    const gone = (): boolean => guest.away || guest.link.silence > 3;
    this.seats[id - 1] = {
      next: (m) => { const cmd = sync.next(m); return gone() ? bot.next(m) : cmd; },
      // With a time limit, nobody waits for long anyway.
      pick: (m) => (gone() && !m.rules.pickTime && m.phaseT > PATIENCE ? bot.pick!(m) : null),
    };
  }

  /** A guest takes over from the bot, and gets to see the fight from its start. */
  join(id: number, guest: Guest): void { this.stutter.begin(id); this.seat(id, guest, [{ type: 'fightStart' }]); }

  override step(mine: (m: Match) => Cmd): GameEvent[] {
    const { phase, phaseT } = this.match;
    if (phase === 'intro' || (phase === 'countdown' && !phaseT)) this.open();
    const events = super.step(mine);
    let state: MatchState | null = null; // the same object for all guests, so it is packed only once. link.send packs at once, so nothing in it needs a copy of its own
    for (const { guest: { link }, sync } of this.guests) {
      const msg = sync.after(() => state ??= { ...this.match }, events, link.busy && this.match.phase !== 'matchOver');
      if (msg) link.send(msg);
    }
    // Only in a fight: before it, some computers need a moment for the new arena.
    const heard = this.guests.filter((g) => !g.guest.away).map(({ id, sync }) => ({ id, missing: sync.missing, late: sync.late }));
    for (const { sync } of this.guests) sync.late = 0;
    if (this.stutter.update(this.match.phase === 'fight' ? heard : [])) this.stutters();
    if (events.some((e) => e.type === 'matchOver')) {
      this.tally.rows.forEach((r, id) => { r.bot = Number(id !== this.me && !this.guests.some((g) => g.id === id)); });
      this.over();
    }
    return events;
  }

  /** from: the connection the message came through. The message itself cannot say who sent it. */
  receive(m: Message, from: Connection): void {
    const g = this.guests.find((x) => x.guest.link === from);
    if (!g) return;
    if (m.t === 'in') g.sync.receive(m as unknown as InputMsg);
    else if (m.t === 'pick' && m.g === this.game && m.fight === this.match.fight && m.have === this.match.players[g.id].cards.length) this.pickFor(g.id, Number(m.i));
  }

  /** A bot plays on for a guest who has left. */
  leave(link: Connection): void {
    const k = this.guests.findIndex((x) => x.guest.link === link);
    if (k < 0) return;
    const [{ id }] = this.guests.splice(k, 1);
    this.seats[id - 1] = botSeat(id, this.seed());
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
  private picked = ''; // the last choice that was sent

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

  /** Whether anything has arrived from the host. Before that, cards and arena are only made up. */
  get started(): boolean { return this.sync.started; }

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
    // Before the first fight there can be several choices in a row. The number of own cards tells them apart.
    const have = this.match.players[this.me].cards.length, now = `${fight} ${have}`;
    if (phase !== 'pick' || this.picked === now || !picks.some((p) => p.id === this.me && p.chosen === null)) return false;
    this.picked = now;
    this.link.send({ t: 'pick', g: this.game, i, fight, have });
    return true;
  }
}
