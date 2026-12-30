// Bug (2026-12-30): when the host stopped a match right after its start and the messages overtook each other, the guest sat in a match that was over.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GuestLobby, HostLobby } from '../../src/sim/lobby.ts';
import type { LobbyEvents, LobbyLink } from '../../src/sim/lobby.ts';
import type { Message } from '../../src/sim/sync.ts';

/** A host and a guest. The messages to the guest wait in wire. */
function pair() {
  const none = (): void => {}, on: LobbyEvents = { changed: none, start: none, stopped: none, left: none, back: none, rows: none }, wire: Message[] = [];
  const link: LobbyLink = { busy: false, silence: 0, ping: 0, close: none, send: (m) => wire.push(JSON.parse(JSON.stringify(m)) as Message) };
  const host = new HostLobby('Kim', {}, [1, 1], true, () => 1, on), guest = new GuestLobby({ ...link, send: (m) => host.receive(m as Message, link) }, on);
  guest.hello('Mia', 'tab');
  wire.splice(0).forEach((m) => guest.receive(m));
  return { host, guest, wire };
}

test('a match that the host has stopped does not begin at a guest, in whatever order the messages arrive', () => {
  const { host, guest, wire } = pair();
  host.start();
  const started = [...wire];
  host.stop();
  for (const m of [...wire].reverse()) guest.receive(m);
  assert.deepEqual([guest.play, guest.state!.playing], [null, false]);

  host.start();
  started.forEach((m) => guest.receive(m)); // again, much too late
  assert.equal(guest.play, null, 'an old message starts a match');
  guest.receive(wire.at(-1)!);
  assert.ok(guest.play, 'the next match does not begin');
});

test('a guest leaves a stopped match, also when the news comes only after the next match', () => {
  const { host, guest, wire } = pair();
  host.start();
  wire.splice(0).forEach((m) => guest.receive(m));
  assert.ok(guest.play);
  host.stop();
  host.start();
  host.play!.over();
  guest.receive(wire.at(-1)!); // it has overtaken all others
  assert.equal(guest.play, null);
});
