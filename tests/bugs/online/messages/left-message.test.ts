// Bug (2026-12-28): a wrong "left" message from the host broke the list of names, or made a name longer with every message.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GuestLobby } from '../../../../src/sim/online/lobby-guest.ts';

test('a guest believes only once, and only about players, that a bot plays on', () => {
  const left: string[] = [], none = (): void => {};
  const g = new GuestLobby({ busy: false, silence: 0, ping: 0, send: none, close: none }, { changed: none, start: none, stopped: none, left: (name) => left.push(name), back: none, rows: none });
  let n = 0;
  const list = (names: unknown, match = 1): void => g.receive({ t: 'lobby', n: ++n, seats: [], playing: true, match: { g: match, you: 1, rules: {}, names } });
  list(['Kim', 'Mia']);
  for (let i = 0; i < 50; i++) list(['Bot (Kim)', 'Mia', 'length', {}]);
  assert.deepEqual([g.names, left, g.names.push], [['Bot (Kim)', 'Mia'], ['Kim'], Array.prototype.push]);
  for (const wrong of ['push', null, 5, { length: 9 }, [[0], {}], ['Bot ('.repeat(99)]]) {
    list(wrong);
    assert.ok(g.names.length === 2 && g.names.every((x) => typeof x === 'string' && x.length <= 22), JSON.stringify(g.names));
  }
  left.length = 0;
  list(['Kim', 'Mia'], 2);
  list(['Bot (Kim)', 'Mia'], 2);
  assert.deepEqual([g.names[0], left], ['Bot (Kim)', ['Kim']], 'the next match');
});
