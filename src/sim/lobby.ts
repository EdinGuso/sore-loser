import { GuestPlay, HostPlay } from './play.ts';
import type { Play, Seed } from './play.ts';
import { cleanRules } from './rules.ts';
import type { Rules } from './rules.ts';
import type { Connection, Message } from './sync.ts';

export const VERSION = 5; // raise when host and guest pages of different age no longer fit together

/** What the screens show. */
export interface LobbyEvents {
  met: () => void;
  otherVersion: () => void;
  readyChanged: () => void;
  start: (play: Play) => void;
}

/**
 * Host and guest from the first hello on: agree on the rules, wait until both are ready, start a match, and
 * the same again for a rematch. The host runs the match as player 0, the guest is player 1.
 */
export class Lobby {
  readonly role: 'host' | 'guest';
  rules: Rules;
  met = false;
  meReady = false;
  foeReady = false;
  private foeAway = false;
  private game = 0; // number of the current match, so that late messages from the one before are ignored
  private play: HostPlay | GuestPlay | null = null;
  private link: Connection;
  private seed: Seed;
  private on: LobbyEvents;

  constructor(role: 'host' | 'guest', rules: Rules, link: Connection, seed: Seed, on: LobbyEvents) {
    this.role = role;
    this.rules = rules;
    this.link = link;
    this.seed = seed;
    this.on = on;
  }

  /** Call when the connection is open. */
  hello(): void { this.link.send({ t: 'hello', v: VERSION, rules: this.rules }); }

  /** Tells the other side that this player has switched to another window, or is back. */
  away(v: boolean): void { this.link.send({ t: 'away', v }); }

  /** Why the match has to wait for the other side, or null. */
  get waiting(): 'away' | 'silent' | null { return this.foeAway ? 'away' : this.link.silence > 3 ? 'silent' : null; }

  ready(): void {
    if (this.meReady) return;
    this.meReady = true;
    this.link.send({ t: 'ready', g: this.game + 1 });
    this.on.readyChanged();
    this.hostStart();
  }

  receive(m: Message): void {
    if (m.t === 'hello') {
      if (this.met) return;
      if (m.v !== VERSION) { this.on.otherVersion(); return; }
      this.met = true;
      if (this.role === 'guest') this.rules = cleanRules(m.rules);
      this.on.met();
    } else if (m.t === 'ready') {
      if (m.g !== this.game + 1) return;
      this.foeReady = true;
      this.on.readyChanged();
      this.hostStart();
    } else if (m.t === 'away') this.foeAway = m.v === true;
    else {
      // The first state of a new match is also the signal that it has started.
      if (this.role === 'guest' && m.t === 'st' && m.g === this.game + 1 && this.meReady) this.start(new GuestPlay(this.rules, 1, m.g, this.link));
      this.play?.receive(m, this.link);
    }
  }

  private hostStart(): void {
    if (this.role === 'host' && this.meReady && this.foeReady) this.start(new HostPlay(this.rules, this.game + 1, this.seed, [this.link]));
  }

  private start(play: HostPlay | GuestPlay): void {
    this.game++;
    this.meReady = this.foeReady = false;
    this.play = play;
    this.on.start(play);
  }
}
