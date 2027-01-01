// Bug (2026-12-28): messages can overtake each other. When "back" overtook "away", a bot kept playing for the guest, or a
// match of one against one never went on. A guest who joined in a hidden tab was not known to be away at all.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GuestLobby } from '../../../../src/sim/online/lobby-guest.ts';
import { HostLobby } from '../../../../src/sim/online/lobby-host.ts';
import type { LobbyEvents, LobbyLink } from '../../../../src/sim/online/lobby.ts';
import type { Message } from '../../../../src/sim/online/sync.ts';

const none = (): void => {}, on: LobbyEvents = { changed: none, start: none, stopped: none, left: none, back: none, rows: none };
/** Keeps what is sent, so that the test can deliver it in any order. */
const link = (): LobbyLink & { out: Message[] } => { const out: Message[] = []; return { out, busy: false, silence: 0, ping: 0, close: none, send: (m) => out.push(structuredClone(m) as Message) }; };

test('the newest message about being away counts', () => {
  const down = link(), up = link(), host = new HostLobby('Kim', {}, [1, 1], true, () => 1, on), guest = new GuestLobby(up, on);
  guest.hello('Mia', '', true);
  host.receive(up.out.pop()!, down);
  host.start();
  assert.equal(host.waitFor, 'away', 'joined in a hidden tab');
  for (const v of [true, false]) guest.away(v);
  for (const m of up.out.reverse()) host.receive(m, down);
  assert.equal(host.waitFor, null);

  down.out.length = 0;
  for (const v of [true, false]) host.away(v);
  for (const m of down.out.reverse()) guest.receive(m);
  assert.equal(guest.waitFor, null);
  host.away(true);
  guest.receive(down.out.at(-1)!);
  assert.equal(guest.waitFor, 'away');
});
