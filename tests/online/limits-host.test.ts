// What a host takes from a guest: commands, cards and wishes in the lobby, each limit on its own.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAX_LAG } from '../../src/sim/config.ts';
import { HostPlay } from '../../src/sim/match/play.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { VERSION } from '../../src/sim/online/lobby.ts';
import type { LobbyLink } from '../../src/sim/online/lobby.ts';
import { HostSync, idleCmd } from '../../src/sim/online/sync.ts';
import type { Message, Wire } from '../../src/sim/online/sync.ts';
import { game } from '../helpers/lobby-game.ts';
import { online } from '../helpers/online.ts';
import '../helpers/no-intro.ts';

/** A command to walk, with another value at place i. */
const walk = (i = 0, x = 1): Wire => { const w: Wire = [1, 0, 5, 5, 5, 0, 0]; w[i] = x; return w; };
const nobody: LobbyLink = { busy: false, silence: 0, ping: 0, send: () => {}, close: () => {} };

test('a command counts only for this match, with a real number, and not from far ahead', () => {
  const { host } = online(0);
  const moves = (m: object): number => { const sync = new HostSync(1); sync.receive({ t: 'in', g: 1, n: 1, c: [walk()], ...m }); return sync.next(host).moveX; };
  assert.deepEqual([{}, { n: 600 }].map(moves), [1, 1]);
  for (const wrong of [{ g: 2 }, { g: undefined }, { n: NaN }, { n: 1.5 }, { n: '1' }, { n: 0 }, { n: 601 }]) assert.equal(moves(wrong), 0, JSON.stringify(wrong));
  // Nobody can aim that far.
  for (const x of [1e5, -1e200]) for (const i of [2, 3, 4]) assert.equal(moves({ c: [walk(i, x)] }), 0, `aims at ${x}`);
});

test('where a guest looks arrives, stays when a command is lost, and has to be a real angle', () => {
  const { host } = online(0), got = (...view: unknown[]) => { const sync = new HostSync(1); sync.receive({ t: 'in', g: 1, n: 1, c: [[...walk(), ...view] as Wire] }); return [sync.next(host), sync.next(host)]; };
  for (const c of got(3, -1.5)) assert.deepEqual(c.view, [3, -1.5]);
  for (const c of got()) assert.deepEqual([c.moveX, c.view], [1, undefined]); // along the shot, as a bot
  for (const wrong of [[1], [1, 1, 1], ['1', 1], [1, null], [NaN, 1], [1e9, 0], [0, 1e9], [0, 2]]) assert.equal(got(...wrong)[0].moveX, 0, JSON.stringify(wrong));
});

test('a host keeps only some commands of a message, and believes only small delays', () => {
  const sync = new HostSync(1), { host } = online(0), waiting = (sync as unknown as { queue: Map<number, unknown> }).queue;
  sync.receive({ t: 'in', g: 1, n: 1, c: Array<Wire>(500).fill(walk()) });
  assert.equal(waiting.size, 20);
  const lag = (seen: number): number => { const s = new HostSync(1); s.receive({ t: 'in', g: 1, n: 1, c: [walk(6, seen)] }); return s.next(host).lag!; };
  assert.deepEqual([-1e9, 1e9].map(lag), [MAX_LAG, 0]);
  host.step([-99, 1e9].map((x) => ({ ...idleCmd(), lag: x })));
  assert.deepEqual(host.lag, [0, MAX_LAG], 'the match itself');
  for (const late of ['x', 0.5, {}, NaN, -5]) sync.receive({ t: 'in', g: 1, n: 1, c: [], late } as never);
  assert.equal(sync.late, 0);
});

test('nobody walks faster by asking for more', () => {
  const walks = (moveX: number): number => {
    const { host } = online(0);
    host.phase = 'fight';
    for (let i = 0; i < 8; i++) host.step([idleCmd(), { ...idleCmd(), moveX }]);
    return Math.abs(host.players[1].vel.x);
  };
  assert.ok(walks(1) > 1 && walks(0.5) < walks(1));
  for (const x of [5, 1e9, 1e300]) assert.ok(walks(x) <= walks(1), `${x}`);
});

test('a guest takes only a card of their own offer, once and at the right time', () => {
  const play = new HostPlay(cleanRules({ startCards: 2 }), 7, () => 1, [{ link: nobody, away: false }]), { match } = play, [, me] = match.players;
  const pick = (m: object, from = nobody): number => { play.receive({ t: 'pick', g: 7, i: 0, fight: match.fight, have: 0, ...m }, from); return me.cards.length; };
  assert.equal(match.phase, 'pick');
  for (const wrong of [{ g: 6 }, { fight: match.fight + 1 }, { have: 1 }, { have: '0' }, { i: 3 }, { i: -1 }, { i: 0.5 }, { i: 'length' }, { i: undefined }]) assert.equal(pick(wrong), 0, JSON.stringify(wrong));
  assert.equal(pick({}, { ...nobody }), 0, 'somebody else');
  match.phase = 'fight';
  assert.equal(pick({}), 0, 'not in a fight');
  match.phase = 'pick';
  const got = pick({});
  assert.ok(got > 0);
  assert.equal(pick({ i: 1, have: got }), got, 'a second card');
});

test('only who has said hello is in the lobby, and only once', () => {
  const { lobby } = game(), hello = { t: 'hello', v: VERSION, name: 'Mia' }, says = (m: Message, link = nobody): string[] => { lobby.receive(m, link); return lobby.people.map((p) => p.name); };
  for (const t of ['set', 'name', 'away', 'in', 'pick']) assert.deepEqual(says({ t, k: 1, name: 'x', other: true }), []);
  assert.deepEqual([says({ ...hello, away: 1 }), says(hello)], [['Mia'], ['Mia']]);
  assert.equal(lobby.people[0].away, false);
  const names = ['n'.repeat(99), 5, '\u200b'].map((name) => says({ ...hello, name, token: {}, browser: 5 }, { ...nobody }).at(-1));
  assert.deepEqual(names, ['n'.repeat(16), 'Friend', 'Friend 2']);
  assert.deepEqual(says({ ...hello, v: [VERSION] }, { ...nobody }).length, 4, 'a version that is no text');
});

test('a guest changes nothing with a wrong wish, and nothing but the name while a match runs', () => {
  const g = game({}, [1, 1]), mia = g.join('Mia'), { lobby } = g;
  let k = 50;
  const wish = (m: object, t = 'set'): void => { mia.up.send({ t, k: ++k, ...m }); g.deliver(); };
  wish({ ready: 1, seen: 1e9 });
  assert.equal(lobby.allReady, false);
  lobby.start();
  wish({ v: 1 }, 'away');
  assert.equal(lobby.waitFor, null);
  const before = g.seats();
  wish({ other: true, ready: true, seen: 1e9 });
  assert.deepEqual([g.seats(), lobby.allReady], [before, false]);
  const tom = g.join('Tom'); // has to wait, without a place
  tom.up.send({ t: 'set', k: 1, other: true, ready: true, seen: 1e9 });
  assert.doesNotThrow(g.deliver);
  assert.deepEqual([g.seats(), lobby.state.waiting], [before, ['Tom']]);
});
