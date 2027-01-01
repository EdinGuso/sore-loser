// The lobby as a guest sees it: takes over the list of the host and asks for changes.
import { GuestPlay } from '../match/play.ts';
import { cleanOptions, cleanRules } from '../rules.ts';
import type { Message } from './sync.ts';
import { cleanRows } from '../match/tally.ts';
import { VERSION, cleanName, MOST_PEOPLE, STAND_IN } from './lobby.ts';
import type { LobbyState, LobbyLink, LobbyEvents, Seat } from './lobby.ts';
import type { Running } from './lobby-host.ts';

const MOST_EARLY = 10; // a limit for what a guest accepts from a host

export class GuestLobby {
  readonly role = 'guest';
  readonly online = true;
  /** Null until the host has answered. */
  state: LobbyState | null = null;
  names: string[] = [];
  play: GuestPlay | null = null;
  private game = 0;
  private seen = 0; // number of the newest list
  private asked = 0;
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

  get waitFor(): 'away' | 'silent' | null { return this.state?.away ? 'away' : this.link.silence > 3 ? 'silent' : null; }

  receive(m: Message): void {
    if (m.t === 'st') {
      if (m.g === this.game) this.play?.receive(m);
      // Of many, the first one, because the fight starts in it, and the newest. They can overtake each other.
      else if (Number(m.g) > this.game && !(Number(m.g) < Number(this.early[0]?.g))) {
        if (m.g !== this.early[0]?.g) this.early = []; // the match before never began here
        if (this.early.push(m) > MOST_EARLY) this.early.sort((a, b) => Number(a.n) - Number(b.n)).splice(1, 1);
      }
    } else if (m.t === 'lobby') this.update(m);
    else if (m.t === 'end' && m.g === this.game && this.play) this.on.rows(cleanRows(m.rows, this.names.length));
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
      score: [0, 1].map((i) => (Array.isArray(m.score) && Number.isInteger(m.score[i]) ? m.score[i] as number : 0)), away: m.away === true,
    };
    if (this.play && !this.state.playing && Number(m.stopped) >= this.game) { this.play = null; this.on.stopped(); }
    if (m.match) this.running(m.match);
    this.on.changed();
  }

  /** Begins a match, or finds out for whom a bot plays on and who has taken over from one. */
  private running({ g, you, rules: r, names: n }: Partial<Record<keyof Running, unknown>>): void {
    const begins = (g as number) > this.game, rules = begins ? cleanRules(r) : this.play?.match.rules, before = this.names;
    if (!Number.isInteger(g) || (!begins && g !== this.game) || !Number.isInteger(you) || rules?.teams[you as number] === undefined) return;
    this.names = rules.teams.map((_, i) => cleanName(Array.isArray(n) ? n[i] : '', STAND_IN) || 'Player');
    if (begins) {
      this.game = g as number;
      this.play = new GuestPlay(rules, you as number, this.game, this.link);
      if (this.early[0]?.g === this.game) for (const s of this.early.splice(0)) this.play.receive(s);
      this.on.start(this.play);
      return;
    }
    const people = this.state!.seats.filter((x) => x.kind !== 'bot').map((x) => x.name), news: [string[], string[]] = [[], []];
    this.names.forEach((name, i) => {
      if (name === before[i]) return;
      if (people.includes(name) && name !== `Bot (${before[i]})`) news[Number(before[i] !== `Bot (${name})`)].push(name);
      else this.on.left(name.replace(/^Bot \((.*)\)$/, '$1'));
    });
    if (news.flat().length) this.on.back(...news);
  }
}
