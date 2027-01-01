// Bug (2026-12-28): a name could be invisible, and a bot could get the name of somebody who waited for the next match.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanName, VERSION } from '../../../../src/sim/online/lobby.ts';
import { HostLobby } from '../../../../src/sim/online/lobby-host.ts';
import type { LobbyLink } from '../../../../src/sim/online/lobby.ts';

test('a name that shows nothing is no name', () => {
  for (const c of ['\u3164', '\u115f\u1160', '\uffa0', '\u2800', '\u200b\u2060', '\u034f']) assert.equal(cleanName(`${c} ${c}`), '', c.codePointAt(0)!.toString(16));
  assert.equal(cleanName('\ud55c\uae00 Zo\u00eb'), '\ud55c\uae00 Zo\u00eb');
});

test('no bot is called like somebody who waits', () => {
  const none = (): void => {}, link = (): LobbyLink => ({ busy: false, silence: 0, ping: 0, send: none, close: none });
  const l = new HostLobby('Kim', {}, [1, 1], true, () => 1, { changed: none, start: none, stopped: none, left: none, back: none, rows: none });
  const hello = (name: string): LobbyLink => { const to = link(); l.receive({ t: 'hello', v: VERSION, name }, to); return to; };
  const mia = hello('Mia');
  hello('Tom');
  l.switchTeam(1);
  l.start();
  const next = 'Rusty Bolt Pixel Noodle'.split(' ').find((n) => !l.names.includes(n))!; // the next name for a bot
  hello(next);
  l.left(mia);
  l.stop();
  const names = l.state.seats.map((s) => s.name);
  assert.ok(names.includes(next), 'did not get a place');
  assert.equal(new Set(names).size, names.length, names.join());
});
