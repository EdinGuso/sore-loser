import { ROUND } from './config.ts';
import { makeRng } from './math.ts';
import { GuestPlay, HostPlay } from './play.ts';
import type { Guest, Play, Seed } from './play.ts';
import { cleanOptions, cleanRules, TEAM_SIZE } from './rules.ts';
import type { Options, Rules } from './rules.ts';
import type { Connection, Message } from './sync.ts';
import { cleanRows } from './tally.ts';
import type { Row } from './tally.ts';

/*
 * Who plays with whom, before and between matches. The host keeps the only true list and sends the whole of it
 * after every change. Guests only ask. A person alone with bots is a host without guests.
 */

/** Shown on the start screen. Which number to raise is in CLAUDE.md, under Version. */
export const VERSION = '0.27.3';
/** Pages of different age can play together while the first two numbers are the same. */
const fits = (v: unknown): boolean => typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v) && v.replace(/\d+$/, '') === VERSION.replace(/\d+$/, '');
export const MOST_PEOPLE = 2 * TEAM_SIZE;
const MOST_EARLY = 10; // a limit for what a guest accepts from a host
const NAME_LENGTH = 16, STAND_IN = NAME_LENGTH + 'Bot ()'.length;
const BOT_NAMES = ['Rusty', 'Bolt', 'Pixel', 'Noodle', 'Turnip', 'Biscuit', 'Gizmo', 'Waffle'];

/** Short and harmless: no control characters, nothing invisible, no towers of accents. Empty when nothing is left. */
export function cleanName(x: unknown, length = NAME_LENGTH): string {
  const s = (typeof x === 'string' ? x.slice(0, 200) : '').normalize('NFC')
    // The last ones look like nothing, but count as letters or signs.
    .replace(/\s+/gu, ' ').replace(/[\p{C}\p{Z}\u034f\u115f\u1160\u17b4\u17b5\u2800\u3164\uffa0]/gu, (c) => (c === ' ' ? c : '')).replace(/(\p{M}{2})\p{M}+/gu, '$1').trim();
  return [...s].slice(0, length).join('').trim();
}

/** One line of a team, as everybody sees it. stutters: this person's connection had gaps just now, only during a match. */
export interface Seat { name: string; team: number; kind: 'host' | 'guest' | 'bot'; ready: boolean; ping: number; stutters: boolean }
export interface LobbyState {
  seats: Seat[];
  /** The seat of the person at this screen, -1 while they wait. */
  me: number;
  options: Options;
  playing: boolean;
  /** The team of a person who was in the match before and is in it again from the next fight on, else null. */
  back: number | null;
  /** The same for somebody new who takes over a bot at the next fight. */
  joins: number | null;
  /** Who came during the match and plays only in the next one, because there is no bot. */
  waiting: string[];
  /** Rounds won so far, while a match is running. */
  score: number[];
}

/** What the screens show. */
export interface LobbyEvents {
  changed: () => void;
  start: (play: Play) => void;
  /** The match has ended before anybody won. */
  stopped: () => void;
  /** A bot plays on for this person. The names of the match have changed. */
  left: (name: string) => void;
  /** And these people have taken over from bots: who was in the match before, and who is new. */
  back: (names: string[], fresh: string[]) => void;
  /** What everybody did in the match, at its end. */
  rows: (rows: Row[]) => void;
}

/** Why the other side ended the connection. */
export type Why = 'left' | 'lost' | 'elsewhere' | 'full' | 'removed' | 'version' | 'flood';
export interface LobbyLink extends Connection {
  /** Round trip in milliseconds. */
  readonly ping: number;
  close(why?: Why): void;
}

/** wish: the name they want, without the number for a second one. */
interface Person extends Guest { link: LobbyLink; name: string; wish: string; token: string; browser: string; ready: boolean; asked: number; awaySince: number; namedSince: number }
/** person: null for a bot, and for the host, who is always the first. gone: who left during the match, so that a bot plays on. */
interface Place { team: number; name: string; person: Person | null; gone?: Person | undefined }

export class HostLobby {
  readonly role = 'host';
  /** Whether friends can join. Everybody starts alone, and may invite them later. */
  online: boolean;
  options: Options;
  /** The names of the players in the current match, by their number. */
  names: string[] = [];
  play: HostPlay | null = null;
  playing = false;
  /** Whether bots keep the teams equal. */
  even: boolean;
  private places: Place[];
  private waiting: Person[] = [];
  private inMatch: Place[] = []; // by the number of the player
  private banned = new Set<string>();
  private wasIn = new Map<string, { team: number; browser: string }>(); // where somebody was who has left, by their token
  private game = 0; // number of the current match, so that late messages from the one before are ignored
  private sent = 0; // counts lists, starts and who left or is back, because messages can overtake each other
  private rulesSince = 0; // the first list with the current options
  private stoppedGame = 0; // the last match that ended before anybody won
  private seed: Seed;
  private on: LobbyEvents;

  /** sizes: players of both teams to begin with, filled up with bots. */
  constructor(name: string, options: Options, sizes: [number, number], online: boolean, seed: Seed, on: LobbyEvents) {
    this.online = online;
    this.options = options;
    this.seed = seed;
    this.on = on;
    this.places = [{ team: 0, name: cleanName(name) || 'Host', person: null }];
    this.even = sizes[0] === sizes[1];
    sizes.forEach((n, team) => { while (this.size(team) < n) this.seatBot(team); });
  }

  get state(): LobbyState { return this.stateFor(null); }
  get people(): Person[] { return this.places.flatMap((p) => p.person ?? []); }
  /** Whether anybody else is here, also somebody who waits. */
  get hasGuests(): boolean { return this.people.length + this.waiting.length > 0; }
  size(team: number): number { return this.places.filter((p) => p.team === team).length; }
  get sizes(): [number, number] { return [this.size(0), this.size(1)]; }
  get canStart(): boolean { return !this.playing && this.sizes.every((n) => n > 0); }
  get allReady(): boolean { return this.people.every((p) => p.ready); }
  isBot(i: number): boolean { return i > 0 && !this.places[i].person; }

  // ---------- Guests ----------
  receive(m: Message, link: LobbyLink): void {
    const person = [...this.people, ...this.waiting].find((p) => p.link === link);
    if (m.t === 'hello') { if (!person) this.welcome(m, link); return; }
    if (!person) return;
    if (m.t === 'away') { if (Number(m.k) > person.awaySince) { person.awaySince = Number(m.k); person.away = m.v === true; this.play?.stutter.pause(); if (this.waiting.includes(person)) this.changed(); } }
    else if (m.t === 'name') { if (Number(m.k) > person.namedSince) { person.namedSince = Number(m.k); this.rename(m.name, person); } }
    else if (m.t !== 'set') this.play?.receive(m, link);
    else if (Number.isInteger(m.k) && (m.k as number) > person.asked) {
      person.asked = m.k as number;
      const place = this.places.find((p) => p.person === person);
      if (!place || this.playing) return;
      if (m.other === true) this.switchTeam(this.places.indexOf(place));
      // Ready counts only for the options the guest has seen.
      if (typeof m.ready === 'boolean') person.ready = m.ready && Number(m.seen) >= this.rulesSince;
      this.changed();
    }
  }

  private welcome(m: Message, link: LobbyLink): void {
    if (!fits(m.v)) { link.close('version'); return; }
    const [token, browser] = [m.token, m.browser].map((x) => (typeof x === 'string' ? x.slice(0, 40) : ''));
    if (token && this.banned.has(token)) { link.close('removed'); return; }
    // The page was loaded again before the old connection has noticed its end, or the tab was copied. The newest one counts.
    // Another tab of the same browser is another player, unless the one before has crashed: that says no goodbye, but is silent.
    const here = [...this.people, ...this.waiting], other = token && browser && !this.wasIn.has(token);
    const old = token && here.find((p) => p.token === token) || other && here.find((p) => p.browser === browser && p.link.silence > 3);
    if (old) { this.left(old.link); old.link.close('elsewhere'); }
    // When another tab of this browser already waits for a place, the start of the next fight decides, see next.
    if (token && browser && !this.wasIn.has(token) && !this.waiting.some((p) => p.browser === browser && !this.placeOf(p))) this.follow(token, browser);
    // Whoever has a place in the match gets it in any case. When it ends, there may be one person too many, see finish.
    if (!this.placeOf({ token }) && this.people.length + this.waiting.length >= MOST_PEOPLE - 1) { link.close('full'); return; }
    const person: Person = { link, away: m.away === true, name: '', wish: cleanName(m.name) || 'Friend', token, browser, ready: false, asked: 0, awaySince: 0, namedSince: 0 }, back = this.placeOf(person);
    person.name = this.free(person.wish, back, back?.gone);
    if (this.playing) this.waiting.push(person); else this.seat(person);
    this.changed();
  }

  /** Hands over what is kept for a tab that is gone to another tab of the same browser. A place in the match goes before a team in the lobby. */
  private follow(token: string, browser: string): void {
    const here = [...this.people, ...this.waiting].map((p) => p.token);
    const gone = [...this.wasIn].filter(([t, was]) => was.browser === browser && !here.includes(t)).reverse();
    const found = gone.find(([t]) => this.placeOf({ token: t })) ?? gone[0];
    if (found) this.hand(found[0], token);
  }
  private hand(before: string, token: string): void {
    const was = this.wasIn.get(before), place = this.placeOf({ token: before });
    if (place) place.gone!.token = token;
    this.wasIn.delete(before);
    if (was) this.wasIn.set(token, was);
  }
  /** Other tabs that get back the place of a tab that is gone go on with its team, and may have the name that was kept for it. */
  private settle(next: Map<Person, Place>): void {
    for (const [person, place] of next) if (place.gone && this.owns(person, place.gone)) { this.hand(place.gone.token, person.token); person.name = this.free(person.wish, person, place, place.gone); }
  }

  /** Call when a connection has ended. */
  left(link: LobbyLink): void {
    const place = this.places.find((p) => p.person?.link === link);
    this.waiting = this.waiting.filter((p) => p.link !== link);
    if (place) {
      const id = this.playing ? this.inMatch.indexOf(place) : -1, { name, team } = place, person = place.person!;
      this.wasIn.delete(person.token); // so that the newest is always the last
      if (person.token) this.wasIn.set(person.token, { team, browser: person.browser });
      place.person = null;
      if (id >= 0) {
        this.play!.leave(link);
        this.names[id] = place.name = `Bot (${name})`;
        place.gone = person;
        person.name = name; // the one of this match, also when they have changed it since the start
        this.sent++;
        for (const p of this.people) p.link.send({ t: 'left', n: this.sent, g: this.game, id });
      } else if (this.even) place.name = this.botName(); else this.places.splice(this.places.indexOf(place), 1);
      this.on.left(name);
    }
    this.changed();
  }

  /** The place in the match that is kept for this person. Only the token tells, so it never goes to other guests. */
  private placeOf({ token }: { token: string }): Place | undefined { return token ? this.places.find((p) => p.gone?.token === token) : undefined; }

  /** Whether a place is kept for this tab, or for another one of the same browser. */
  private owns({ token, browser }: Person, gone: Person): boolean { return !!token && !!gone.token && (gone.token === token || !!browser && gone.browser === browser); }

  /**
   * Who of those who wait takes over which bot at the next fight: first the same tab again, then another tab of the same browser, then new people
   * in the order they came. kept: whether places that are kept may go to anybody but the same tab.
   */
  private next(kept = true): Map<Person, Place> {
    const next = new Map<Person, Place>();
    for (const p of this.waiting) { const own = this.placeOf(p); if (own) next.set(p, own); }
    if (kept) for (const p of this.waiting) {
      const own = !next.has(p) && this.places.find((x) => x.gone && this.owns(p, x.gone) && ![...next.values()].includes(x));
      if (own) next.set(p, own);
    }
    for (const p of this.waiting) {
      // A match of two would stand still for somebody new who looks at another window.
      if (next.has(p) || p.away && this.inMatch.length === 2) continue;
      const taken = [...next.values()], bots = this.teamsFor(p, taken).flatMap((t) => this.botsIn(t, taken));
      // A place that is kept for somebody only when there is no other bot.
      const bot = bots.find((b) => !b.gone) ?? (kept ? bots[0] : undefined);
      if (bot) next.set(p, bot);
    }
    return next;
  }

  /** People who wait take over from bots, with everything that these players have by now. */
  private giveBack(): void {
    // Later in the introduction a kept place stays kept, so that whoever loads the page again has at least until the next fight.
    const { phase, phaseT } = this.play!.match, begins = !phaseT && (phase === 'intro' || ROUND.intro <= 0), here = this.people, next = this.next(begins);
    if (!next.size) return;
    this.settle(next);
    this.waiting = this.waiting.filter((p) => !next.has(p));
    const all = [...next].map(([person, place]) => {
      const id = this.inMatch.indexOf(place), fresh = this.placeOf(person) !== place;
      if (fresh && place.gone) this.wasIn.delete(place.gone.token); // whose place this was is somebody new from now on
      const name = fresh ? person.name : place.gone!.name; // the one of this match, also when they have another one now
      Object.assign(place, { person, name, gone: undefined });
      this.names[id] = name;
      this.play!.join(id, person);
      return { person, id, fresh };
    });
    this.changed(); // first, so that the others already know that this is no bot
    this.sent++;
    for (const { person, id, fresh } of all) {
      this.sendStart(person, id);
      for (const p of here) p.link.send({ t: 'back', n: this.sent, g: this.game, id, name: this.names[id], fresh });
    }
    const [back, fresh] = [false, true].map((x) => all.filter((a) => a.fresh === x).map((a) => this.names[a.id]));
    this.on.back(back, fresh);
  }
  private sendStart(to: Person, you: number): void { to.link.send({ t: 'start', n: this.sent, g: this.game, you, rules: this.play!.match.rules, names: this.names }); }

  /**
   * Changes the name of a guest, or of the host. A match keeps the names it has started with, also for whoever comes back:
   * then the new one counts from the next lobby on.
   */
  rename(to: unknown, person: Person | null = null): void {
    const name = cleanName(to), place = person ? this.places.find((p) => p.person === person) : this.places[0], back = person ? this.placeOf(person) : undefined;
    if (!name) return;
    const free = this.free(name, person, place, back, back?.gone);
    if (person) Object.assign(person, { name: free, wish: name });
    if (place && !this.playing) place.name = free;
    this.changed();
  }

  /** Everything with a name: somebody can have another one in the match than afterwards. */
  private get named(): { name: string }[] { return [...this.places, ...this.waiting, ...this.people, ...this.places.flatMap((p) => p.gone ?? [])]; }
  /** The same name twice gets a number. own: what belongs to the same person, and does not count. */
  private free(name: string, ...own: ({ name: string } | null | undefined)[]): string {
    const taken = this.named.filter((p) => !own.includes(p)).map((p) => p.name);
    let free = name;
    for (let n = 2; taken.includes(free); n++) free = `${[...name].slice(0, NAME_LENGTH - 2).join('')} ${n}`;
    return free;
  }

  /** The bots of a team, without those that somebody is about to take over. */
  private botsIn(team: number, taken: Place[] = []): Place[] { return this.places.filter((p, i) => p.team === team && this.isBot(i) && !taken.includes(p)); }
  /** Both teams, first the one that this person had before, or else the one with fewer people. */
  private teamsFor({ token }: Person, taken?: Place[]): number[] {
    const before = this.wasIn.get(token)?.team, humans = (team: number): number => this.size(team) - this.botsIn(team, taken).length;
    return [1, 0].sort((a, b) => Number(b === before) - Number(a === before) || humans(a) - humans(b) || this.size(a) - this.size(b));
  }

  /** In the place of a bot if there is one. False when both teams are full of people. */
  private seat(person: Person): boolean {
    const team = this.teamsFor(person).find((t) => this.botsIn(t).length || this.size(t) < TEAM_SIZE);
    if (team === undefined) return false;
    const [place] = this.botsIn(team);
    if (place) Object.assign(place, { person, name: person.name }); else this.places.push({ team, name: person.name, person });
    if (this.even) this.level();
    return true;
  }

  // ---------- What the host can change ----------
  setOptions(o: Options): void {
    this.options = cleanOptions(o);
    this.rulesSince = this.sent + 1;
    for (const p of this.people) p.ready = false;
    this.changed();
  }

  /** Moves a player to the other team, if there is room. */
  switchTeam(i: number): boolean {
    const p = this.places[i], team = 1 - p.team;
    // A bot in a full team makes room.
    const swap = this.size(team) < TEAM_SIZE ? null : this.places.find((q, k) => q.team === team && this.isBot(k));
    if (swap === undefined) return false;
    if (swap) swap.team = p.team;
    p.team = team;
    if (this.isBot(i)) this.even = false; else if (this.even) this.level();
    this.changed();
    return true;
  }

  /** Adds a bot to a team. Then the host decides about the size of the teams. */
  addBot(team: number): void {
    if (this.size(team) >= TEAM_SIZE) return;
    this.even = false;
    this.seatBot(team);
    this.changed();
  }

  /** Takes a bot away, or sends a guest away for good. */
  remove(i: number): void {
    const { person } = this.places[i];
    if (person) {
      if (person.token) this.banned.add(person.token);
      person.browser = ''; // whoever comes in another tab after that is somebody new
      this.left(person.link);
      person.link.close('removed');
    } else if (i > 0) {
      this.even = false;
      this.places.splice(i, 1);
      this.changed();
    }
  }

  /** Brings both teams to this size with bots. People stay. */
  fill(size: number): void {
    for (const team of [0, 1]) {
      for (let i = this.places.length - 1; i > 0 && this.size(team) > size; i--) if (this.places[i].team === team && this.isBot(i)) this.places.splice(i, 1);
      while (this.size(team) < size) this.seatBot(team);
    }
    this.even = true;
    this.level();
    this.changed();
  }

  shuffle(): void {
    const rng = makeRng(this.seed()), teams = this.places.map((p) => p.team);
    for (const p of this.places) [p.team] = teams.splice(Math.floor(rng() * teams.length), 1);
    this.changed();
  }

  private botName(): string { return BOT_NAMES.find((n) => !this.named.some((p) => p.name === n)) ?? 'Bot'; }
  private seatBot(team: number): void { this.places.push({ team, name: this.botName(), person: null }); }

  /** Makes the teams equal: moves a bot, takes one away or adds one. */
  private level(): void {
    for (const big of [0, 1]) {
      const people = (team: number): number => this.places.filter((p, i) => p.team === team && !this.isBot(i)).length;
      while (this.size(big) > this.size(1 - big)) {
        const i = this.places.reduce((last, p, k) => (p.team === big && this.isBot(k) ? k : last), 0);
        if (i > 0 && this.size(big) > this.size(1 - big) + 1) this.places[i].team = 1 - big;
        else if (i > 0 && this.size(1 - big) >= Math.max(1, people(big))) this.places.splice(i, 1); else this.seatBot(1 - big);
      }
    }
  }

  // ---------- The match ----------
  start(): boolean {
    if (!this.canStart) return false;
    // The host first, then the teams in turn, so that neither team always moves first.
    const own = this.places.filter((p) => p.team === this.places[0].team), others = this.places.filter((p) => !own.includes(p));
    this.inMatch = Array.from({ length: TEAM_SIZE }, (_, i) => [own[i], others[i]]).flat().filter((p) => p);
    this.names = this.inMatch.map((p) => p.name);
    // With several fun modifiers the order is a surprise.
    const rng = makeRng(this.seed()), left = [...this.options.fun ?? []], fun = [...left].map(() => left.splice(Math.floor(rng() * left.length), 1)[0]);
    // Alone nobody waits, so there is all the time in the world to pick. Online somebody can join during the match.
    const rules = cleanRules({ ...(this.online ? {} : { pickTime: 0 }), ...this.options, fun, teams: this.inMatch.map((p) => p.team) });
    this.game++;
    this.sent++;
    this.playing = true;
    for (const p of this.people) p.ready = false;
    const play = new HostPlay(rules, this.game, this.seed, this.inMatch.slice(1).map((p) => p.person));
    play.open = () => this.giveBack();
    play.over = () => {
      for (const p of this.people) p.link.send({ t: 'end', g: this.game, rows: play.tally.rows });
      this.finish();
      this.on.rows(play.tally.rows);
    };
    play.stutters = () => this.changed();
    this.play = play;
    this.inMatch.forEach(({ person }, you) => { if (person) this.sendStart(person, you); });
    this.on.start(play);
    this.changed();
    return true;
  }

  /** Ends the match for everybody before it is decided. */
  stop(): void {
    if (!this.playing) return;
    this.play = null;
    this.finish(this.game);
    this.on.stopped();
  }

  private finish(stopped = 0): void {
    this.playing = false;
    this.stoppedGame = stopped;
    // Whoever still has a place goes first, then who was here before, or somebody new could take the place in their team.
    this.settle(this.next());
    const first = new Map(this.waiting.map((p) => [p, this.placeOf(p) ? 2 : Number(this.wasIn.has(p.token))]));
    // Bots that played on for somebody are normal bots again, and who has waited gets a place.
    for (const p of this.places) {
      if (p.gone) Object.assign(p, { name: this.botName(), gone: undefined });
      if (p.person) p.name = p.person.name;
    }
    for (const p of [...this.people, ...this.waiting]) this.rename(p.wish, p); // a number is only needed while the name is taken
    for (const p of this.waiting.splice(0).sort((a, b) => first.get(b)! - first.get(a)!)) if (!this.seat(p)) p.link.close('full');
    this.changed();
  }

  /** Why the match has to wait, or null. In larger matches a bot plays until the guest is back. */
  get waitFor(): 'away' | 'silent' | null {
    const people = this.inMatch.flatMap((p) => p.person ?? []);
    if (people.length !== 1 || this.inMatch.length > 2) return null;
    return people[0].away ? 'away' : people[0].link.silence > 3 ? 'silent' : null;
  }

  /** Tells the guests that the host looks at another window, or is back. */
  away(v: boolean): void {
    this.play?.stutter.pause();
    this.sent++;
    for (const p of this.people) p.link.send({ t: 'away', v, n: this.sent });
  }

  private stateFor(to: Person | null): LobbyState {
    const bad = (i: number): boolean => this.playing && !this.isBot(i) && !!this.play?.stutter.has(this.inMatch.indexOf(this.places[i]));
    const seats = this.places.map(({ team, name, person }, i): Seat => ({ name, team, kind: i ? (person ? 'guest' : 'bot') : 'host', ready: !!person?.ready, ping: person?.link.ping ?? 0, stutters: bad(i) }));
    const next = this.next(), place = to ? next.get(to) : undefined, again = !!to && !!place?.gone && this.owns(to, place.gone), team = place?.team ?? null, [back, joins] = again ? [team, null] : [null, team];
    return { seats, me: to ? this.places.findIndex((p) => p.person === to) : 0, options: this.options, playing: this.playing, back, joins, waiting: this.waiting.filter((p) => !next.has(p)).map((p) => p.name), score: this.play?.match.score ?? [0, 0] };
  }

  /** Sends the list to everybody. Call now and then, so that the delays on it are fresh. */
  changed(): void {
    this.sent++;
    for (const p of [...this.people, ...this.waiting]) p.link.send({ t: 'lobby', n: this.sent, stopped: this.stoppedGame, ...this.stateFor(p) });
    this.on.changed();
  }
}

export class GuestLobby {
  readonly role = 'guest';
  readonly online = true;
  /** Null until the host has answered. */
  state: LobbyState | null = null;
  names: string[] = [];
  play: GuestPlay | null = null;
  private game = 0;
  private seen = 0; // number of the newest list or start
  private asked = 0;
  private hostAway = false;
  private awaySince = 0; // number of the newest message about that
  private told = new Map<number, number>(); // number of the newest message about who plays there, by player
  private early: Message[] = []; // states that have overtaken the start of their match
  private link: LobbyLink;
  private on: LobbyEvents;

  constructor(link: LobbyLink, on: LobbyEvents) { this.link = link; this.on = on; }

  /**
   * Call when the connection is open. token: tells the host after a while that it is the same person again.
   * away: whether this person looks at another window right now. browser: the same in every tab, for whoever comes back in another one.
   */
  hello(name: string, token: string, away = false, browser = ''): void { this.link.send({ t: 'hello', v: VERSION, name: cleanName(name), token, browser, away }); }

  ready(ready: boolean): void { this.ask({ ready, seen: this.seen }); }
  switchTeam(): void { this.ask({ other: true }); }
  rename(name: string): void { this.link.send({ t: 'name', name: cleanName(name), k: ++this.asked }); }
  private ask(what: object): void { this.link.send({ t: 'set', k: ++this.asked, ...what }); }

  /** Tells the host that this person looks at another window, or is back. */
  away(v: boolean): void { this.link.send({ t: 'away', v, k: ++this.asked }); }

  get waitFor(): 'away' | 'silent' | null { return this.hostAway ? 'away' : this.link.silence > 3 ? 'silent' : null; }

  receive(m: Message): void {
    if (m.t === 'away') { if (Number(m.n) > this.awaySince) { this.awaySince = Number(m.n); this.hostAway = m.v === true; } }
    else if (m.t === 'st') {
      if (m.g === this.game) this.play?.receive(m);
      // Of many, the first one, because the fight starts in it, and the newest. They can overtake each other.
      else if (Number(m.g) > this.game && this.early.push(m) > MOST_EARLY) this.early.sort((a, b) => Number(a.n) - Number(b.n)).splice(1, 1);
    } else if (m.t === 'start') this.start(m);
    else if (m.t === 'lobby') this.update(m);
    else if ((m.t === 'left' || m.t === 'back') && m.g === this.game && this.names.some((_, i) => i === m.id) && m.id !== this.play?.me) {
      const id = m.id as number, name = this.names[id], n = Number(m.n) || 0;
      if (n <= (this.told.get(id) ?? -1)) return;
      this.told.set(id, n);
      this.names[id] = m.t === 'back' ? cleanName(m.name) || 'Player' : cleanName(`Bot (${name})`, STAND_IN);
      if (m.t === 'left') this.on.left(name); else if (m.fresh === true) this.on.back([], [this.names[id]]); else this.on.back([this.names[id]], []);
    } else if (m.t === 'end' && m.g === this.game && this.play) this.on.rows(cleanRows(m.rows, this.names.length));
  }

  /** Everything in a list is checked, because the host could send anything. */
  private update(m: Message): void {
    if (!Number.isInteger(m.n) || (m.n as number) <= this.seen || !Array.isArray(m.seats)) return;
    this.seen = m.n as number;
    const kinds = ['host', 'guest', 'bot'] as const;
    const team = (x: unknown): number | null => (x === 0 || x === 1 ? x : null);
    const seats = (m.seats as Partial<Seat>[]).slice(0, MOST_PEOPLE).map((s): Seat => ({
      name: cleanName(s?.name, STAND_IN) || 'Player', team: s?.team === 1 ? 1 : 0, kind: kinds.find((k) => k === s?.kind) ?? 'guest', ready: s?.ready === true, ping: Math.min(9999, Math.max(0, Math.round(Number(s?.ping)) || 0)), stutters: s?.stutters === true,
    }));
    this.state = {
      seats, me: Number.isInteger(m.me) && seats[m.me as number] ? m.me as number : -1, options: cleanOptions(m.options), playing: m.playing === true, back: team(m.back), joins: team(m.joins),
      waiting: (Array.isArray(m.waiting) ? m.waiting : []).slice(0, MOST_PEOPLE).map((n) => cleanName(n) || 'Player'),
      score: [0, 1].map((i) => (Array.isArray(m.score) && Number.isInteger(m.score[i]) ? m.score[i] as number : 0)),
    };
    if (this.play && !this.state.playing && m.stopped === this.game) { this.play = null; this.on.stopped(); }
    this.on.changed();
  }

  private start(m: Message): void {
    const rules: Rules = cleanRules(m.rules), { you } = m;
    if (!Number.isInteger(m.g) || (m.g as number) <= this.game || !Number.isInteger(m.n) || rules.teams[you as number] === undefined) return;
    this.game = m.g as number;
    this.seen = Math.max(this.seen, m.n as number);
    this.told.clear();
    this.names = rules.teams.map((_, i) => cleanName(Array.isArray(m.names) ? m.names[i] : '', STAND_IN) || 'Player');
    this.play = new GuestPlay(rules, you as number, this.game, this.link);
    for (const s of this.early.splice(0)) if (s.g === this.game) this.play.receive(s);
    this.on.start(this.play);
  }
}
