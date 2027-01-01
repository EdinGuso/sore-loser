// What a guest takes from the lists of a host: seats, rules, names and the table at the end. States and events are in limits-state.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import { cleanName, MOST_PEOPLE, STAND_IN } from '../../src/sim/online/lobby.ts';
import type { LobbyState } from '../../src/sim/online/lobby.ts';
import { GuestLobby } from '../../src/sim/online/lobby-guest.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { screen } from '../helpers/lobby-game.ts';

/** A guest who gets lists with rising numbers. */
function guest() {
  const { s, on } = screen(), lobby = new GuestLobby({ busy: false, silence: 0, ping: 0, send: () => {}, close: () => {} }, on);
  let n = 0;
  const list = (m: object): LobbyState => { lobby.receive({ t: 'lobby', n: ++n, seats: [], ...m }); return lobby.state!; };
  return { s, lobby, list, match: (m: object): LobbyState => list({ playing: true, match: { g: 1, you: 1, rules: {}, names: ['Kim', 'Mia'], ...m } }) };
}

test('each part of a list of the host is corrected', () => {
  const { list, lobby } = guest(), seat = (s: unknown): unknown => list({ seats: [s] }).seats[0], empty = { name: 'Player', team: 0, kind: 'guest', ready: false, ping: 0, stutters: false };
  for (const wrong of [null, 5, {}, { name: 5, team: 2, kind: 'x', ready: 1, ping: 'x', stutters: 1 }, { name: '\u200b', team: '1', kind: 'map', ping: -5 }]) assert.deepEqual(seat(wrong), empty, JSON.stringify(wrong));
  const right = { name: 'n'.repeat(STAND_IN), team: 1, kind: 'bot', ready: true, ping: 9999, stutters: true };
  assert.deepEqual(seat({ ...right, name: 'n'.repeat(99), ping: 1e9, more: 1 }), right);
  const normal: LobbyState = { seats: [], me: -1, options: {}, playing: false, back: null, joins: null, waiting: [], score: [0, 0], away: false };
  assert.deepEqual(list({}), normal);
  assert.deepEqual(list({ me: 0, options: 5, playing: 1, back: 2, joins: '0', waiting: { length: 2 }, score: ['1', 0.5], away: 1 }), normal);
  for (const me of [-1, 1, 0.5, '0', 'length']) assert.equal(list({ seats: [{}], me }).me, -1, String(me));
  const { waiting, score, back, joins } = list({ waiting: ['a'.repeat(99), 5, '\u200b', ...Array(99).fill('Zoe')], score: [3, 4, 5], back: 1, joins: 0 });
  assert.deepEqual([waiting.length, waiting.slice(0, 4), score, back, joins], [MOST_PEOPLE, ['a'.repeat(16), 'Player', 'Player', 'Zoe'], [3, 4], 1, 0]);
  for (const n of [1e9 + 0.5, '1000000000', Infinity]) list({ n, away: true });
  assert.equal(lobby.state!.away, false, 'a list without a real number counts');
});

test('a guest begins only real matches, and hears only the end of its own', () => {
  const { lobby, s, match } = guest(), end = (g: unknown): void => lobby.receive({ t: 'end', g, rows: [{}, {}] });
  s.rows = -1;
  end(0);
  assert.equal(s.rows, -1, 'the end of a match that never began');
  for (const g of [0, -1, '1', 1.5]) { match({ g }); assert.equal(lobby.play, null, String(g)); }
  match({ names: ['\u200b', 5] });
  assert.deepEqual(lobby.names, ['Player', 'Player']);
  match({ g: 0, names: ['A', 'B'] });
  assert.deepEqual([lobby.names, s.log], [['Player', 'Player'], ['start']], 'names of another match');
  for (const g of [0, 2, '1']) end(g);
  assert.equal(s.rows, -1);
  end(1);
  assert.equal(s.rows, 2);
  lobby.receive({ t: 'end', g: 1, rows: Array(500).fill({ damage: 1 }) });
  assert.equal(s.rows, 2, 'one row for each player');
});

test('states of a match that is over are not kept', () => {
  const { lobby, match } = guest();
  match({ g: 5 });
  for (const g of [4, 'x', undefined, null]) lobby.receive({ t: 'st', g, n: 1 });
  assert.equal((lobby as unknown as { early: unknown[] }).early.length, 0);
});

test('the rules of a host stay within what can be played', () => {
  const normal = cleanRules({}), limits: Partial<Record<keyof typeof normal, [number, number]>> = {
    rounds: [1, 100], fights: [1, 5], pickTime: [0, 600], timeLimit: [0, 600], bots: [0, 2], health: [50, 300], speed: [70, 150], gravity: [60, 120], bulletSpeed: [50, 200], fallDamage: [0, 100], startCards: [0, 5], quality: [0, 4],
  };
  for (const [k, x] of Object.entries(normal)) {
    const [least, most] = limits[k as keyof typeof normal] ?? [], get = (v: unknown): unknown => cleanRules({ [k]: v })[k as keyof typeof normal];
    if (typeof x === 'number') assert.deepEqual([-1e9, 1e9, 1.7, 'x', {}, Infinity, null].map(get), [least, most, Math.max(1, least!), x, x, x, x], k);
    else for (const wrong of [null, 5, 'x', {}, ['x', 2], { length: 1 }]) assert.deepEqual(get(wrong), x, `${k}: ${JSON.stringify(wrong)}`);
  }
  for (const teams of [[], [0], [0, 0], [0, 1, 2], [0, '1'], [0, 1, 1, 1, 1, 1], [0, 1, 0, 1, 0, 1, 0, 1, 1], { length: 2, 0: 0, 1: 1 }]) assert.deepEqual(cleanRules({ teams }).teams, [0, 1], JSON.stringify(teams));
  const { name } = ARENAS[0];
  assert.deepEqual(cleanRules({ arenas: [name, 'x', name], fun: ['ice', 'ice', 'map'] }), { ...normal, arenas: [name], fun: ['ice'] });
  assert.deepEqual(cleanRules({ fun: [...Array(99).fill('x'), 'ice'] }).fun, [], 'a list without end is read only at its beginning');
  assert.equal(cleanName('\u200b'.repeat(200) + 'Kim'), '', 'and so is a name');
});
