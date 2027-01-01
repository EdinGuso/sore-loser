import type { Play } from '../match/play.ts';
import { TEAM_SIZE } from '../rules.ts';
import type { Options } from '../rules.ts';
import type { Connection } from './sync.ts';
import type { Row } from '../match/tally.ts';
export { HostLobby } from './lobby-host.ts';
export { GuestLobby } from './lobby-guest.ts';

/*
 * Who plays with whom, before and between matches. The host keeps the only true list and sends the whole of it
 * after every change. Guests only ask. A person alone with bots is a host without guests.
 */

/** Shown on the start screen. Which number to raise is in CLAUDE.md, under Version. */
export const VERSION = '0.35.0';
/** Pages of different age can play together while the first two numbers are the same. */
export const fits = (v: unknown): boolean => typeof v === 'string' && /^\d+\.\d+\.\d+$/.test(v) && v.replace(/\d+$/, '') === VERSION.replace(/\d+$/, '');
export const MOST_PEOPLE = 2 * TEAM_SIZE;
export const NAME_LENGTH = 16, STAND_IN = NAME_LENGTH + 'Bot ()'.length;
export const BOT_NAMES = ['Rusty', 'Bolt', 'Pixel', 'Noodle', 'Turnip', 'Biscuit', 'Gizmo', 'Waffle'];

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
  /** Whether the host looks at another window. */
  away: boolean;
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
