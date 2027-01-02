// What the tests of the lobby begin with: a host and guests with real messages between them.
import assert from 'node:assert/strict';
import { DT } from '../../src/sim/config.ts';
import { GuestLobby } from '../../src/sim/online/lobby-guest.ts';
import { HostLobby } from '../../src/sim/online/lobby-host.ts';
import type { LobbyEvents, LobbyLink } from '../../src/sim/online/lobby.ts';
import type { Row } from '../../src/sim/match/tally.ts';
import { botSeat } from '../../src/sim/match/play.ts';
import type { Play } from '../../src/sim/match/play.ts';
import type { Options } from '../../src/sim/rules.ts';
import type { Message } from '../../src/sim/online/sync.ts';
import { decode, encode } from '../../src/sim/online/wire.ts';

export interface Screen { play: Play | null; log: string[]; rows: number; did: Row[] }
export interface GuestSide { lobby: GuestLobby; s: Screen; info: { closed: string; gone: boolean }; down: LobbyLink; up: LobbyLink; leave: () => void }
export const screen = (): { s: Screen; on: LobbyEvents } => {
  const s: Screen = { play: null, log: [], rows: 0, did: [] };
  return { s, on: { changed: () => {}, start: (p) => { s.play = p; s.log.push('start'); }, stopped: () => s.log.push('stopped'), left: (n) => s.log.push(`left ${n}`), back: (n, fresh) => s.log.push(...n.map((x) => `back ${x}`), ...fresh.map((x) => `new ${x}`)), rows: (r) => { s.rows = r.length; s.did = r; } } };
};

/** A game with real messages between host and guests. They wait until deliver is called. */
export function game(options: Options = {}, sizes: [number, number] = [1, 1]) {
  let seed = 5;
  const host = screen(), lobby = new HostLobby('Kim', options, sizes, true, () => seed++, host.on);
  const wire: (() => void)[] = [];
  const pass = (m: object, to: (m: Message) => void): void => { const data = encode(m); wire.push(() => to(decode(typeof data === 'string' ? data : data.buffer)!)); };
  const guests: GuestSide[] = [];
  function join(name: string, token = name, browser = ''): GuestSide {
    const side = screen(), info = { closed: '', gone: false };
    const down: LobbyLink = { busy: false, silence: 0, ping: 40, send: (m) => pass(m, (x) => { if (!info.gone) guest.receive(x); }), close: (why = 'left') => { wire.push(() => { info.closed ||= why; }); } };
    const up: LobbyLink = { busy: false, silence: 0, ping: 40, send: (m) => pass(m, (x) => { if (!info.closed) lobby.receive(x, down); }), close: () => {} };
    const guest = new GuestLobby(up, side.on), g = { lobby: guest, s: side.s, info, down, up, leave: () => { info.gone = true; lobby.left(down); deliver(); } };
    guests.push(g);
    guest.hello(name, token, false, browser);
    deliver();
    return g;
  }
  const deliver = (): void => { while (wire.length) wire.splice(0).forEach((run) => run()); };
  const bots = Array.from({ length: 8 }, (_, i) => botSeat(i, i + 1));
  const sides = (): Screen[] => [host.s, ...guests.filter((g) => !g.info.gone && g.s.play).map((g) => g.s)];
  /** Everybody plays for a while. pick: whether the people take cards. */
  const run = (until: () => boolean, seconds = 900): void => {
    for (let i = 0; !until(); i++) {
      assert.ok(i < 60 * seconds, 'this does not end');
      for (const { play } of sides()) {
        if (!play || play.match.phase === 'matchOver') continue;
        play.refresh(DT);
        if (play.match.phase === 'pick' && play.match.phaseT > 0.5) play.pick(1);
        play.step((m) => bots[play.me].next(m));
      }
      wire.splice(0).forEach((go) => go());
    }
  };
  const seats = (): string[] => lobby.state.seats.map((x) => `${x.name}${x.team}${x.kind === 'bot' ? '*' : ''}`);
  return { lobby, host: host.s, join, deliver, run, seats, done: () => sides().every(({ play }) => play!.match.phase === 'matchOver') };
}
