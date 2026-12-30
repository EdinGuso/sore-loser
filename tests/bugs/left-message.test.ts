// Bug (2026-12-28): a wrong "left" message from the host broke the list of names, or made a name longer with every message.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GuestLobby } from '../../src/sim/lobby.ts';

test('a guest believes only once, and only about players, that a bot plays on', () => {
  const left: string[] = [], none = (): void => {};
  const g = new GuestLobby({ busy: false, silence: 0, ping: 0, send: none, close: none }, { changed: none, start: none, stopped: none, left: (name) => left.push(name), back: none, rows: none });
  g.receive({ t: 'start', n: 1, g: 1, you: 1, rules: {}, names: ['Kim', 'Mia'] });
  for (const id of ['length', 'push', '0', 5, -1, 0.5, null, [0], 1]) g.receive({ t: 'left', g: 1, id });
  for (let i = 0; i < 50; i++) g.receive({ t: 'left', g: 1, id: 0 });
  assert.deepEqual([g.names, left, g.names.push], [['Bot (Kim)', 'Mia'], ['Kim'], Array.prototype.push]);
  g.receive({ t: 'start', n: 2, g: 2, you: 1, rules: {}, names: ['Kim', 'Mia'] });
  g.receive({ t: 'left', g: 2, id: 0 });
  assert.equal(g.names[0], 'Bot (Kim)', 'the next match');
});
