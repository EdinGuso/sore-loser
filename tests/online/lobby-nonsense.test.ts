// The lobby with messages that are old, broken, too long or too many.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../../src/sim/config.ts';
import { Limit } from '../../src/sim/online/limit.ts';
import { cleanName } from '../../src/sim/online/lobby.ts';
import { GuestLobby } from '../../src/sim/online/lobby-guest.ts';
import type { Play } from '../../src/sim/match/play.ts';
import type { Message } from '../../src/sim/online/sync.ts';
import { decode, encode } from '../../src/sim/online/wire.ts';
import { FakeConnection, FakePeer, openRoom } from '../helpers/net.ts';
import { screen, game } from '../helpers/lobby-game.ts';

test('whoever takes over a player does not get the sign for the bad connection from before', () => {
  const g = game({ rounds: 9, fights: 1 }, [2, 2]), tom = g.join('Tom');
  g.join('Ann');
  g.lobby.start();
  g.deliver();
  const { match, stutter } = g.host.play as unknown as { match: Play['match']; stutter: { until: number[]; waits: number[] } }, id = tom.s.play!.me, sign = (): boolean => g.lobby.state.seats.some((s) => s.stutters);
  g.run(() => match.phase === 'fight' && match.phaseT > 1);
  stutter.until[id] = 1e9;
  assert.ok(sign());
  stutter.waits[id] = 99;
  tom.leave();
  assert.ok(!sign(), 'a bot has no connection');
  const back = g.join('Tom');
  g.run(() => !!back.s.play);
  assert.ok(!sign());
  g.run(() => match.phase === 'fight' && match.phaseT > 1);
  assert.ok(!sign(), 'the steps from before count');
  back.info.gone = true; // silent now
  g.run(() => sign());
  assert.ok(g.lobby.state.seats.find((s) => s.name === 'Tom')!.stutters);
});

test('messages that overtake each other do no harm', () => {
  const on = screen(), g = new GuestLobby({ busy: false, silence: 0, ping: 0, send: () => {}, close: () => {} }, on.on);
  const list = (n: number, more: object = {}): Message => ({ t: 'lobby', n, seats: [{ name: 'Kim', team: 0, kind: 'host' }, { name: 'Mia', team: 1 }], me: 1, playing: false, ...more });
  g.receive(list(5));
  g.receive(list(4, { me: 0 }));
  assert.equal(g.state!.me, 1, 'an old list');
  const other = game({}), mia = other.join('Mia'), states: Message[] = [];
  other.lobby.start();
  mia.down.send = (m) => { const d = encode(m); if (typeof d !== 'string') states.push(decode(d.buffer)!); };
  for (let i = 0; i < 6; i++) other.host.play!.step(() => ({ moveX: 0, moveZ: 0, aim: { x: 0, y: 0, z: 0 }, fire: false, jump: false, block: false, reload: false }));
  for (const s of states) g.receive(s);
  const match = (n: number, name: string, kind = 'guest'): void => g.receive(list(n, { seats: [{ name, team: 0, kind }, { name: 'Mia', team: 1 }], playing: true, match: { g: 1, you: 1, rules: {}, names: [name, 'Mia'] } }));
  match(7, 'Kim');
  g.receive(list(6, { stopped: 1 }));
  assert.ok(g.play, 'an old list ended the match');
  match(9, 'Kim');
  match(8, 'Bot (Kim)', 'bot');
  assert.deepEqual([g.names[0], on.s.log], ['Kim', ['start']], 'an old list says that somebody has left');
  match(11, 'Bot (Zoe)', 'bot'); // the list in which Zoe has come is still on its way
  match(10, 'Zoe');
  match(12, 'Zoe');
  match(13, 'Tom');
  assert.deepEqual([g.names[0], on.s.log], ['Tom', ['start', 'left Zoe', 'back Zoe', 'new Tom']]);
  assert.ok(g.play.refresh(DT).some((e) => e.type === 'fightStart'), 'the first states are lost');
});

test('rubbish from guests and hosts', () => {
  const g = game(), mia = g.join('Mia');
  for (const m of [{}, { k: 'x' }, { k: 1.5 }, { k: 5, other: 'x', ready: 1, seen: {} }, { k: 6, name: '<b>', team: 0 }]) mia.up.send({ t: 'set', ...m });
  for (const t of ['pick', 'in', 'away', 'lobby', 'x', '__proto__']) mia.up.send({ t, id: 0, i: [], c: 5, n: -1 });
  g.deliver();
  assert.deepEqual([g.seats(), g.lobby.allReady], [['Kim0', 'Mia1'], false]);
  g.join('<img src=x onerror=alert(1)>');
  assert.equal(g.lobby.state.seats[2].name, '<img src=x onerr', 'shortened, and shown as text');
  const { lobby } = mia, before = JSON.stringify(lobby.state);
  for (const m of [{}, { n: 'x' }, { n: 1e9, seats: 'x' }, { n: null, seats: [] }]) lobby.receive({ t: 'lobby', ...m });
  assert.equal(JSON.stringify(lobby.state), before);
  lobby.receive({ t: 'lobby', n: 1e6, seats: Array(500).fill({ name: 'a'.repeat(9999), ping: -5, team: 'x' }), me: 499, waiting: [{}, 5], options: { health: 1e9, arenas: ['<b>'] } });
  assert.deepEqual([lobby.state!.seats.length, lobby.state!.seats[0], lobby.state!.me, lobby.state!.options], [8, { name: 'a'.repeat(22), team: 0, kind: 'guest', ready: false, ping: 0, stutters: false }, -1, { health: 300 }]);
  [5, 'x', [], {}, { g: 1, you: 9, rules: {} }, { g: 'x', you: 0 }, { g: 0, you: 0 }, { g: 0.5, you: 0 }].forEach((match, i) => { lobby.receive({ t: 'lobby', n: 1e6 + 1 + i, seats: [], playing: true, match }); });
  assert.deepEqual([mia.s.play, mia.s.log], [null, []]);
  lobby.receive({ t: 'end', g: 0, rows: 5 });
});

test('names are short and harmless', () => {
  const cases: [unknown, string][] = [
    ['  Kim  ', 'Kim'], ['a\u0000b\u200b\u202ec', 'abc'], ['a\n\tb', 'a b'], ['Zo\u0065\u0308', 'Zo\u00eb'], ['x'.repeat(99), 'x'.repeat(16)],
    ['e' + '\u0316'.repeat(50), 'e\u0316\u0316'], [' \u3164 '.repeat(3), ''], [null, ''], [{ toString: 1 }, ''], ['\u{1f600}'.repeat(20), '\u{1f600}'.repeat(16)],
  ];
  for (const [from, to] of cases) assert.equal(cleanName(from).replace(/\u3164/g, '').trim(), to, JSON.stringify(from));
});

test('who sends too much is noticed', () => {
  const l = new Limit(60, 100);
  for (let i = 0; i < 6000; i++) assert.ok(l.allows(i / 60), 'the normal rate');
  let n = 0;
  while (l.allows(100)) n++;
  assert.ok(n >= 98 && n <= 100, `${n} at once`);
  assert.ok(l.allows(101) && !new Limit(5, 0).allows(0));
});

test('a guest who changes the name without end is sent away, because everybody hears of each one', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  let heard = 0;
  const room = openRoom({ code: () => {}, failed: assert.fail, left: () => {}, message: () => { heard++; } }), c = new FakeConnection();
  await new Promise((ok) => { setImmediate(() => setImmediate(ok)); });
  FakePeer.all.at(-1)!.emit('connection', c);
  c.opens();
  for (let k = 0; k < 100; k++) c.says({ t: 'name', name: `Mia ${k}`, k });
  room.close();
  assert.ok(heard >= 30 && heard < 40 && c.bye === 'flood', `${heard} names, ${c.bye}`);
});

test('a guest who sends steps without end, or one that is far too long, is sent away', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  let heard = 0;
  const room = openRoom({ code: () => {}, failed: assert.fail, left: () => {}, message: () => { heard++; } });
  t.after(() => room.close());
  await new Promise((ok) => { setImmediate(() => setImmediate(ok)); });
  const sends = (times: number, more = ''): unknown => {
    const c = new FakeConnection();
    heard = 0;
    FakePeer.all.at(-1)!.emit('connection', c);
    c.opens();
    for (let k = 0; k < times; k++) c.says({ t: 'in', more });
    return c.bye;
  };
  assert.deepEqual([sends(300), heard], [undefined, 300], 'five seconds of steps at once are a hiccup and no flood');
  assert.equal(sends(3000), 'flood');
  assert.ok(heard >= 600 && heard < 1000, `${heard} steps`);
  assert.deepEqual([sends(1, 'x'.repeat(5000)), heard], ['flood', 0]);
});
