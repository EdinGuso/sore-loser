// Bug (2026-12-29): whoever reloaded the page in the lobby went to the team with fewer people. A guest who played with the host
// against bots came back as an opponent.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VERSION } from '../../../../src/sim/online/lobby.ts';
import { HostLobby } from '../../../../src/sim/online/lobby-host.ts';
import type { LobbyLink } from '../../../../src/sim/online/lobby.ts';

const none = (): void => {}, link = (): LobbyLink => ({ busy: false, silence: 0, ping: 0, send: none, close: none });

test('who reloads the page in the lobby is in the same team again', () => {
  for (const alone of [true, false]) {
    const l = new HostLobby('Kim', {}, [2, 2], true, () => 1, { changed: none, start: none, stopped: none, left: none, back: none, rows: none });
    const hello = (name: string): LobbyLink => { const to = link(); l.receive({ t: 'hello', v: VERSION, name, token: `tab of ${name}` }, to); return to; };
    const team = (name: string): number | undefined => l.state.seats.find((s) => s.name === name)?.team;
    if (!alone) hello('Ann');
    const mia = hello('Mia');
    if (team('Mia') !== 0) l.receive({ t: 'set', k: 1, other: true }, mia);
    assert.equal(team('Mia'), 0);
    l.left(mia);
    assert.equal(team('Mia'), undefined);
    hello('Mia');
    assert.deepEqual([team('Mia'), l.sizes], [0, [2, 2]]);
  }
});
