// Host and guests from the first hello to a rematch, without a page or a real connection.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARD_IDS } from '../../src/sim/cards/cards.ts';
import { DT } from '../../src/sim/config.ts';
import { Limit } from '../../src/sim/online/limit.ts';
import { cleanName, GuestLobby, HostLobby, VERSION } from '../../src/sim/online/lobby.ts';
import type { LobbyEvents, LobbyLink } from '../../src/sim/online/lobby.ts';
import { botSeat } from '../../src/sim/match/play.ts';
import type { Play } from '../../src/sim/match/play.ts';
import { replay } from '../../src/sim/match/recording.ts';
import type { Options } from '../../src/sim/rules.ts';
import type { Message } from '../../src/sim/online/sync.ts';
import { decode, encode } from '../../src/sim/online/wire.ts';
import { FakeConnection, FakePeer, openRoom } from '../helpers/net.ts';

interface Screen { play: Play | null; log: string[]; rows: number }
interface GuestSide { lobby: GuestLobby; s: Screen; info: { closed: string; gone: boolean }; down: LobbyLink; up: LobbyLink; leave: () => void }
const screen = (): { s: Screen; on: LobbyEvents } => {
  const s: Screen = { play: null, log: [], rows: 0 };
  return { s, on: { changed: () => {}, start: (p) => { s.play = p; s.log.push('start'); }, stopped: () => s.log.push('stopped'), left: (n) => s.log.push(`left ${n}`), back: (n, fresh) => s.log.push(...n.map((x) => `back ${x}`), ...fresh.map((x) => `new ${x}`)), rows: (r) => { s.rows = r.length; } } };
};

/** A game with real messages between host and guests. They wait until deliver is called. */
function game(options: Options = {}, sizes: [number, number] = [1, 1]) {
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

test('friends take the places of bots, and bots keep the teams equal', () => {
  const g = game();
  assert.deepEqual(g.seats(), ['Kim0', 'Rusty1*']);
  const mia = g.join('Mia');
  assert.deepEqual(g.seats(), ['Kim0', 'Mia1']);
  g.join('Tom');
  assert.deepEqual(g.seats(), ['Kim0', 'Mia1', 'Tom1', 'Rusty0*']);
  g.join('Tom', 'another Tom');
  assert.deepEqual(g.seats(), ['Kim0', 'Mia1', 'Tom1', 'Tom 20'], 'the same name twice');
  assert.deepEqual(mia.lobby.state!.seats.map((s) => s.name), ['Kim', 'Mia', 'Tom', 'Tom 2']);
  assert.deepEqual([mia.lobby.state!.me, mia.lobby.state!.seats[1].ping], [1, 40]);
  mia.leave();
  assert.deepEqual(g.seats(), ['Kim0', 'Rusty1*', 'Tom1', 'Tom 20']);
  assert.deepEqual(g.host.log, ['left Mia']);
});

test('eight people fit, the ninth is turned away', () => {
  const g = game(), all = Array.from({ length: 7 }, (_, i) => g.join(`P${i}`));
  assert.deepEqual([g.lobby.sizes, g.lobby.people.length], [[4, 4], 7]);
  assert.equal(g.join('late').info.closed, 'full');
  all[3].lobby.switchTeam();
  g.deliver();
  assert.deepEqual(g.lobby.sizes, [4, 4], 'a full team took another one');
});

test('guests decide only about themselves, the host about everybody', () => {
  const g = game(), mia = g.join('Mia'), tom = g.join('Tom');
  mia.lobby.ready(true);
  tom.lobby.ready(true);
  g.deliver();
  assert.ok(g.lobby.allReady);
  tom.lobby.switchTeam();
  g.deliver();
  assert.deepEqual(g.seats(), ['Kim0', 'Mia1', 'Tom0', 'Rusty1*'], 'the bot fills the gap');
  (mia.lobby as unknown as { ask(what: object): void }).ask({ options: { health: 50 }, team: 0, seats: [], ready: 'yes' });
  mia.up.send({ t: 'lobby', n: 99, match: { g: 9 } });
  g.deliver();
  assert.deepEqual([g.lobby.options, g.lobby.playing, g.seats()[1]], [{}, false, 'Mia1']);

  // Ready for other options does not count, not even when the message crosses with the change.
  mia.lobby.ready(false);
  g.deliver();
  mia.lobby.ready(true);
  g.lobby.setOptions({ health: 200 });
  g.deliver();
  assert.deepEqual([g.lobby.allReady, mia.lobby.state!.seats[1].ready, mia.lobby.state!.options], [false, false, { health: 200 }]);
  mia.lobby.ready(true);
  g.deliver();
  assert.equal(mia.lobby.state!.seats[1].ready, true);

  g.lobby.switchTeam(1);
  assert.equal(g.lobby.state.seats[1].team, 0);
  g.lobby.remove(1);
  g.deliver();
  assert.equal(mia.info.closed, 'removed');
  assert.equal(g.join('Mia').info.closed, 'removed', 'came back after being removed');
  assert.ok(!g.seats().some((s) => s.startsWith('Mia')));
});

test('bots: add, move, remove, fill up and shuffle', () => {
  const { lobby, seats } = game();
  lobby.fill(4);
  assert.deepEqual([lobby.sizes, new Set(seats()).size], [[4, 4], 8]);
  lobby.addBot(0);
  assert.equal(lobby.size(0), 4);
  lobby.fill(2);
  assert.deepEqual(lobby.sizes, [2, 2]);
  lobby.remove(lobby.state.seats.findIndex((s) => s.team === 1));
  assert.deepEqual([lobby.sizes, lobby.even], [[2, 1], false]);
  lobby.switchTeam(0);
  lobby.shuffle();
  assert.deepEqual([...lobby.sizes].sort(), [1, 2]);
  lobby.remove(0);
  assert.equal(seats()[0].slice(0, 3), 'Kim', 'the host was removed');
  while (lobby.state.seats.length > 1) lobby.remove(1);
  assert.ok(!lobby.canStart && !lobby.start(), 'a match without opponents');
});

test('a host and two guests play a match to the end and start a rematch', () => {
  const g = game({ rounds: 2, startCards: 2 }), mia = g.join('Mia'), tom = g.join('Tom');
  mia.lobby.ready(true);
  tom.lobby.ready(true);
  g.deliver();
  g.lobby.start();
  g.deliver();
  assert.deepEqual(g.lobby.names, ['Kim', 'Mia', 'Rusty', 'Tom']);
  for (const [i, s] of [[1, mia], [3, tom]] as const) assert.deepEqual([s.s.play!.me, s.lobby.names, s.s.play!.match.rules.rounds], [i, g.lobby.names, 2]);
  g.run(g.done);
  const { match, recorder } = g.host.play!;
  assert.ok(match.players.every((p) => p.cards.length >= 2), 'starting cards');
  for (const { s } of [mia, tom]) {
    assert.deepEqual([s.play!.match.score, s.play!.match.players.map((p) => p.cards)], [match.score, match.players.map((p) => p.cards)]);
    assert.equal(s.rows, 4);
  }
  assert.ok(replay(JSON.parse(JSON.stringify(recorder!.save()))).exact, 'the recording is not exact');
  assert.deepEqual([g.lobby.playing, g.lobby.allReady, tom.lobby.state!.playing], [false, false, false]);

  mia.lobby.ready(true);
  tom.lobby.ready(true);
  g.deliver();
  assert.ok(g.lobby.allReady && g.lobby.start());
  g.deliver();
  g.run(() => g.host.play!.match.phase === 'countdown' && g.host.play!.match.players[0].cards.length === 2);
  for (const s of [g.host, mia.s, tom.s]) assert.deepEqual([s.log, s.play!.match.fight, ...s.play!.match.score], [['start', 'start'], 1, 0, 0]);
});

test('a bot plays on for a guest who leaves, and somebody new takes over another bot at the next fight', () => {
  const g = game({ rounds: 2, fights: 1 }), mia = g.join('Mia'), tom = g.join('Tom');
  g.lobby.start();
  g.deliver();
  g.run(() => g.host.play!.match.phase === 'fight');
  const before = structuredClone(g.host.play!.match.players[1]);
  mia.leave();
  assert.deepEqual([g.lobby.names[1], tom.lobby.names[1], g.host.log.at(-1), tom.s.log.at(-1)], ['Bot (Mia)', 'Bot (Mia)', 'left Mia', 'left Mia']);
  g.run(() => g.host.play!.match.phaseT > 1);
  const now = g.host.play!.match.players[1];
  assert.ok(now.team === before.team && Math.hypot(now.pos.x - before.pos.x, now.pos.z - before.pos.z) > 0.5, 'the bot stands still');

  const next = g.join('Mia', 'another person'), { state } = next.lobby;
  assert.deepEqual([state!.playing, state!.me, state!.back, state!.joins, state!.waiting, next.s.play], [true, -1, null, 0, [], null]);
  g.run(g.done);
  assert.deepEqual([g.host.play!.match.score.includes(2), next.s.play!.me, g.lobby.names], [true, 2, ['Kim', 'Bot (Mia)', 'Mia 2', 'Tom']]);
  for (const s of [g.host, tom.s]) assert.equal(s.log.at(-1), 'new Mia 2');
  assert.ok(replay(JSON.parse(JSON.stringify(g.host.play!.recorder!.save()))).exact, 'the recording is not exact');
  g.deliver();
  assert.deepEqual(g.seats(), ['Kim0', 'Rusty1*', 'Tom1', 'Mia0'], 'a number stays although the name is free');
});

test('somebody new gets everything the bot has, also when the host has started alone', () => {
  for (const size of [1, 2]) {
    const what = `${size} against ${size}`, g = game({ rounds: 9, fights: 1, startCards: 1, cardsForAll: true }, [size, size]);
    g.lobby.start();
    const { match, recorder } = g.host.play!;
    assert.equal(match.rules.pickTime, 20, 'whoever joins would wait without an end');
    g.run(() => match.phase === 'fight' && match.score.includes(1));
    const zoe = g.join('Zoe'), { fight } = match, had = match.players[1].cards.length;
    assert.deepEqual([zoe.lobby.state!.joins, zoe.lobby.state!.waiting, zoe.s.play], [1, [], null], what);
    g.run(() => !!zoe.s.play && match.phase === 'fight' && match.fight > fight);
    const { me, match: seen } = zoe.s.play!;
    assert.deepEqual([me, match.players[me].team, g.lobby.names[me], g.host.log.at(-1)], [1, 1, 'Zoe', 'new Zoe'], what);
    assert.ok(had > 0 && match.players[me].cards.length >= had, what);
    assert.deepEqual([seen.players.map((p) => p.cards), seen.score], [match.players.map((p) => p.cards), match.score], what);
    zoe.leave();
    assert.deepEqual([g.lobby.names[me], g.host.log.at(-1)], ['Bot (Zoe)', 'left Zoe'], what);
    g.run(() => match.phase === 'fightOver');
    assert.ok(replay(JSON.parse(JSON.stringify(recorder!.save()))).exact, `${what}: the recording is not exact`);
  }
});

test('whoever comes back goes first, and a place that is kept is only taken when there is no other bot', () => {
  const g = game({ rounds: 9, fights: 1 }, [2, 2]), mia = g.join('Mia'), tom = g.join('Tom');
  g.lobby.start();
  g.deliver();
  const { match } = g.host.play!, id = (name: string): number => g.lobby.names.indexOf(name), next = (): void => { const { fight } = match; g.run(() => match.fight > fight && match.phase === 'countdown'); };
  const [mias, toms] = [id('Mia'), id('Tom')], bots = [0, 1, 2, 3].filter((i) => i && i !== mias && i !== toms);
  g.run(() => match.phase === 'fight');
  mia.leave();
  tom.leave();
  const ann = g.join('Ann'), zoe = g.join('Zoe'), told = (x: GuestSide): unknown[] => [x.lobby.state!.back, x.lobby.state!.joins, x.lobby.state!.waiting];
  assert.deepEqual([told(ann), told(zoe)], [[null, match.players[bots[0]].team, []], [null, 1, []]]);
  // Both come back before the next fight. Then one bot is left for the two who are new.
  const both = [g.join('Tom'), g.join('Mia')];
  assert.deepEqual([told(ann), told(zoe), told(both[0])], [[null, 0, ['Zoe']], [null, null, ['Zoe']], [1, null, ['Zoe']]]);
  next();
  assert.deepEqual([both[0].s.play!.me, both[1].s.play!.me, ann.s.play!.me, zoe.s.play], [toms, mias, bots[0], null]);
  assert.deepEqual(g.host.log.slice(-3), ['back Tom', 'back Mia', 'new Ann']);
  g.run(() => match.phase === 'fight');
  both[0].leave();
  assert.deepEqual(told(zoe), [null, 1, []], 'the only bot now');
  next();
  assert.equal(zoe.s.play!.me, toms);
  const late = g.join('Tom');
  assert.deepEqual([told(late), g.lobby.hasGuests], [[null, null, ['Tom']], true], 'is somebody new now');
  ann.leave();
  assert.deepEqual(told(late), [null, 0, []]);
  g.lobby.stop();
  g.deliver();
  assert.deepEqual(new Set(g.seats()), new Set(['Kim0', 'Zoe1', 'Mia1', 'Tom0']));
});

test('who drops out gets the place back from the bot before the next fight, in every phase and team size', () => {
  for (const [size, phases] of [[1, ['intro', 'fightOver', 'pick', 'fight']], [2, ['pick', 'reveal', 'countdown', 'fight']], [4, ['fight']]] as const) {
    for (const phase of phases) {
      const what = `${size} against ${size}, ${phase}`, g = game({ rounds: 2, fights: 1, startCards: 1, cardsForAll: true }, [size, size]), mia = g.join('Mia'), tom = size > 1 ? g.join('Tom') : null;
      g.lobby.start();
      g.deliver();
      const { match, recorder } = g.host.play!, id = mia.s.play!.me;
      g.run(() => match.phase === phase && match.phaseT > 0.1);
      mia.leave();
      const { fight } = match, same = phase === 'intro' || match.opening && (phase === 'pick' || phase === 'reveal'), back = g.join('Mia');
      assert.deepEqual([back.lobby.state!.me, back.lobby.state!.back, back.lobby.state!.waiting, back.s.play], [-1, match.players[id].team, [], null], what);
      assert.equal(g.lobby.waitFor, null, 'the match waits');
      g.run(() => !!back.s.play);
      assert.deepEqual([back.s.play!.me, back.s.play!.match.rules, match.fight], [id, match.rules, same ? fight : fight + 1], what);
      assert.ok(match.phase === 'intro' && match.phaseT < (same ? 1 : 0.1), `${what}: too late to look around`);
      const seen = back.s.play!.refresh.bind(back.s.play!), events: string[] = [];
      back.s.play!.refresh = (dt) => { const all = seen(dt); events.push(...all.map((e) => e.type)); return all; };
      g.run(() => match.phase === 'fight' && match.phaseT > 0.5);
      const [there, here] = [match, back.s.play!.match].map((m) => m.players[id]);
      assert.equal(events.filter((e) => e === 'fightStart').length, 1, `${what}: the camera needs to know where the fight begins`);
      assert.deepEqual(here.cards, there.cards, what);
      assert.ok(there.cards.length > 0 && Math.hypot(here.pos.x - there.pos.x, here.pos.z - there.pos.z) < 1, `${what}: not where the host sees them`);
      for (const side of [g.lobby, back.lobby, ...(tom ? [tom.lobby] : [])]) assert.equal(side.names[id], 'Mia', what);
      for (const s of [g.host, ...(tom ? [tom.s] : [])]) assert.deepEqual(s.log.slice(-2), ['left Mia', 'back Mia'], what);
      if (phase !== phases.at(-1)) continue; // to the end once for each size
      g.run(g.done);
      assert.deepEqual([back.s.play!.match.score, back.s.rows], [match.score, 2 * size], what);
      assert.ok(replay(JSON.parse(JSON.stringify(recorder!.save()))).exact, `${what}: the recording is not exact`);
    }
  }
});

test('the bot really hands over: only the guest moves the player after that', () => {
  const g = game({ rounds: 3, fights: 1 }), mia = g.join('Mia');
  g.lobby.start();
  g.deliver();
  const { match } = g.host.play!;
  g.run(() => match.phase === 'fight');
  mia.leave();
  const back = g.join('Mia');
  g.run(() => !!back.s.play);
  back.info.gone = true; // sends nothing, but is still connected
  g.run(() => match.phase === 'fight');
  const { x, z } = match.players[1].pos;
  g.run(() => match.phaseT > 1 || match.phase !== 'fight');
  assert.ok(Math.hypot(match.players[1].pos.x - x, match.players[1].pos.z - z) < 0.1, 'the bot plays, too');
});

test('two drop out and come back in the other order, somebody new waits', () => {
  const g = game({ rounds: 3, fights: 1 }), mia = g.join('Mia', 'secret of Mia'), tom = g.join('Tom', 'secret of Tom'), ann = g.join('Ann', 'secret of Ann');
  const heard: string[] = [], { send } = ann.down;
  ann.down.send = (m) => { heard.push(JSON.stringify(m)); send(m); };
  g.lobby.start();
  g.deliver();
  const { match } = g.host.play!, ids = [mia, tom].map((x) => x.s.play!.me);
  g.run(() => match.phase === 'fight');
  mia.leave();
  tom.leave();
  const thief = g.join('Tom', 'Tom'), tom2 = g.join('Bob', 'secret of Tom'), mia2 = g.join('Mia', 'secret of Mia');
  assert.deepEqual([thief, tom2, mia2].map((x) => x.lobby.state!.back), [null, match.players[ids[1]].team, match.players[ids[0]].team], 'a name is no key');
  g.run(() => !!mia2.s.play && !!tom2.s.play);
  assert.deepEqual([mia2, tom2].map((x) => x.s.play!.me), ids);
  for (const { names } of [g.lobby, ann.lobby, mia2.lobby, tom2.lobby]) assert.deepEqual(ids.map((id) => names[id]), ['Mia', 'Tom']);
  assert.deepEqual([thief.s.play, g.lobby.state.waiting], [null, ['Tom 2']]);
  assert.ok(heard.some((m) => m.includes('"back"')) && !heard.some((m) => m.includes('secret')), 'the others learn the token');
  g.run(g.done);
  assert.equal(g.lobby.people.length, 4);
});

test('the same tab again replaces the old connection, also when that has not noticed its end', () => {
  const g = game({ rounds: 3, fights: 1 }), mia = g.join('Mia');
  g.lobby.start();
  g.deliver();
  mia.info.gone = true;
  assert.ok(g.lobby.hasGuests);
  let back = g.join('Mia');
  assert.ok(g.lobby.hasGuests && !g.lobby.state.waiting.length, 'the host has to be asked before the match ends for somebody who is coming back');
  assert.deepEqual([mia.info.closed, back.lobby.state!.back, g.lobby.people.length, g.host.log.at(-1)], ['elsewhere', 1, 0, 'left Mia']);
  back.info.gone = true;
  back = g.join('Mia'); // once more, while waiting
  g.run(() => !!back.s.play);
  assert.deepEqual([back.s.play!.me, g.lobby.people.length, g.lobby.names[1]], [1, 1, 'Mia']);
  g.lobby.stop();
  g.deliver();
  assert.deepEqual([g.seats(), back.s.log], [['Kim0', 'Mia1'], ['start', 'stopped']]);
  g.lobby.remove(1);
  g.lobby.start();
  g.deliver();
  assert.equal(g.join('Mia').info.closed, 'removed', 'came back after being removed');
});

// Bug (2026-12-30): somebody new who had joined first took the place of the friend who was coming back, and the match grew to 3 against one and two bots.
test('who was in the match gets the place after it before somebody new', () => {
  const g = game({ rounds: 1, fights: 1 }, [2, 2]);
  g.join('Mia');
  const tom = g.join('Tom');
  assert.deepEqual(g.seats(), ['Kim0', 'Rusty0*', 'Mia1', 'Tom1']);
  g.lobby.start();
  g.deliver();
  tom.leave();
  g.join('Ann');
  g.join('Tom');
  g.lobby.stop();
  g.deliver();
  assert.deepEqual(g.seats(), ['Kim0', 'Ann0', 'Mia1', 'Tom1']);
});

// Bug (2026-12-30): somebody new took over the only bot while looking at another window, and the match stood still for the host.
test('in a match of two, somebody new comes in only when they look at the game', () => {
  const g = game({ rounds: 9, fights: 1 });
  g.lobby.start();
  const { match } = g.host.play!;
  g.run(() => match.phase === 'fight');
  const zoe = g.join('Zoe'), told = (): unknown[] => [zoe.lobby.state!.joins, zoe.lobby.state!.waiting];
  assert.deepEqual(told(), [1, []]);
  zoe.lobby.away(true);
  g.deliver();
  assert.deepEqual(told(), [null, ['Zoe']]);
  g.run(() => match.fight === 2 && match.phase === 'fight');
  assert.deepEqual([zoe.s.play, g.lobby.waitFor], [null, null]);
  zoe.lobby.away(false);
  g.deliver();
  assert.deepEqual(told(), [1, []]);
  g.run(() => !!zoe.s.play);
  // Whoever comes back is not passed over.
  zoe.leave();
  const back = g.join('Zoe');
  back.lobby.away(true);
  g.deliver();
  assert.equal(back.lobby.state!.back, 1);
});

test('several new people at once go to both teams', () => {
  const g = game({ rounds: 9, fights: 1 }, [3, 3]);
  g.lobby.start();
  const { match } = g.host.play!, all = ['A', 'B', 'C'].map((name) => g.join(name));
  assert.deepEqual(all.map((x) => x.lobby.state!.joins), [1, 1, 0]);
  g.run(() => all.every((x) => x.s.play));
  assert.deepEqual(all.map((x) => match.players[x.s.play!.me].team), [1, 1, 0]);
});

// Bug (2026-12-30): whoever loaded the page again during the introduction lost the place at once to somebody new who waited.
test('a place that is kept goes to somebody new only when a fight begins', () => {
  const g = game({ rounds: 9, fights: 1 }), mia = g.join('Mia');
  g.lobby.start();
  g.deliver();
  const { match } = g.host.play!;
  g.run(() => match.phase === 'intro' && match.phaseT > 1);
  const ann = g.join('Ann');
  mia.leave();
  g.run(() => match.phase === 'countdown' && match.phaseT > 0.1);
  assert.deepEqual([g.lobby.names[1], ann.s.play, ann.lobby.state!.joins, match.fight], ['Bot (Mia)', null, 1, 1]);
  const back = g.join('Mia');
  assert.deepEqual([back.lobby.state!.back, ann.lobby.state!.joins], [1, null]);
  back.leave();
  g.run(() => !!ann.s.play);
  assert.deepEqual([g.lobby.names[1], match.fight, match.phase], ['Ann', 2, 'intro']);
});

test('nobody gets a place without a token', () => {
  const g = game({ rounds: 3, fights: 1 }), mia = g.join('Mia', '');
  g.lobby.start();
  g.deliver();
  const { match } = g.host.play!, { fight } = match;
  mia.leave();
  assert.ok(!g.lobby.hasGuests);
  const next = g.join('Mia', '');
  assert.deepEqual([next.lobby.state!.back, next.lobby.state!.joins], [null, 1]);
  g.run(() => match.fight > fight && match.phase === 'fight');
  assert.deepEqual([next.s.play!.me, g.lobby.names[1]], [1, 'Mia 2'], 'somebody new, although the name is the same');
});

test('the news that somebody is back comes with the list that shows them as a person, and a wild state arrives whole', () => {
  const g = game({ fights: 9 }, [4, 4]), mia = g.join('Mia'), tom = g.join('Tom'), heard: string[] = [];
  g.lobby.start();
  g.deliver();
  const { match } = g.host.play!, { id } = match.players[mia.s.play!.me];
  match.players.forEach((p, i) => { p.cards = Array.from({ length: 30 }, (_, k) => CARD_IDS[(i + 7 * k) % CARD_IDS.length]); });
  g.run(() => match.phase === 'fight');
  mia.leave();
  const back = g.join('Mia');
  for (const x of [tom, back]) x.s.log.push = (what) => heard.push(`${what} ${x.lobby.state!.seats.find((s) => s.name === 'Mia')?.kind}`);
  g.run(() => !!back.lobby.play?.started);
  assert.deepEqual(heard.sort(), ['back Mia guest', 'start guest']);
  const cards = (p: Play): string[][] => p.match.players.map((x) => x.cards);
  assert.equal(match.players[id].cards.length, 30);
  assert.deepEqual([cards(back.s.play!), back.s.play!.match.arenaIndex, back.s.play!.match.fight], [cards(g.host.play!), match.arenaIndex, match.fight]);
  let most = 0;
  g.run(() => { most = Math.max(most, back.s.play!.match.bullets.length); return match.phase === 'fight' && match.phaseT > 1; });
  assert.ok(most > 50, `only ${most} bullets`);
});

test('who waits for the next fight is in the lobby when the match ends before that', () => {
  for (const stop of [true, false]) {
    const g = game({ rounds: 1, fights: 1 }, [2, 2]), mia = g.join('Mia');
    mia.lobby.switchTeam();
    g.deliver();
    g.lobby.start();
    g.deliver();
    const { match } = g.host.play!;
    g.run(() => match.phase === 'fight');
    mia.leave();
    const back = g.join('Mia');
    if (stop) g.lobby.stop(); else g.run(() => match.phase === 'matchOver');
    g.deliver();
    const { me, back: again, playing, seats } = back.lobby.state!;
    assert.deepEqual([seats[me].name, seats[me].team, again, playing, back.s.play], ['Mia', 0, null, false, null]);
    assert.ok(!g.seats().some((s) => s.includes('(')), 'a bot still stands in');
  }
});

test('everybody can leave in every phase, and the match goes on', () => {
  for (const phase of ['intro', 'countdown', 'fight', 'fightOver', 'pick', 'reveal'] as const) {
    const g = game({ rounds: 2, fights: 1, pickTime: 0, cardsForAll: true }), all = [g.join('A'), g.join('B'), g.join('C')];
    g.lobby.start();
    g.deliver();
    g.run(() => g.host.play!.match.phase === phase);
    for (const x of all) x.leave();
    g.run(g.done);
    assert.equal(g.lobby.people.length, 0);
  }
});

test('while a guest is away a bot helps out, but one against one waits', () => {
  const g = game({ fights: 1 }), mia = g.join('Mia');
  g.lobby.start();
  g.deliver();
  mia.lobby.away(true);
  g.deliver();
  assert.equal(g.lobby.waitFor, 'away');
  g.lobby.stop();
  g.deliver();
  assert.deepEqual([mia.s.log, mia.lobby.play], [['start', 'stopped'], null]);

  g.join('Tom');
  g.lobby.start();
  g.deliver();
  assert.equal(g.lobby.waitFor, null);
  g.run(() => g.host.play!.match.phase === 'fight');
  mia.info.gone = true; // sends nothing any more, but is still connected
  const { match } = g.host.play!;
  g.run(() => match.phaseT > 0.5); // until then a player without a bot only slides on
  const start = { ...match.players[1].pos };
  g.run(() => match.phaseT > 1 || match.phase !== 'fight');
  assert.ok(Math.hypot(match.players[1].pos.x - start.x, match.players[1].pos.z - start.z) > 0.5, 'nobody helps out');
});

test('pages of different age do not play together', () => {
  const g = game(), old = g.join('x');
  const link: LobbyLink = { ...old.down, close: (why) => log.push(why!) }, log: string[] = [];
  const [first, middle, last] = VERSION.split('.').map(Number), others = [9, undefined, '', `${first}.${middle}`, `${first}.${middle + 1}.${last}`, `${first + 1}.${middle}.${last}`, `${VERSION}x`];
  for (const v of others) g.lobby.receive({ t: 'hello', v, name: 'Old' }, link);
  assert.deepEqual([log, g.lobby.people.length], [others.map(() => 'version'), 1]);
  g.lobby.receive({ t: 'hello', v: `${first}.${middle}.${last + 1}`, name: 'Newer looks' }, link);
  assert.deepEqual([log.length, g.lobby.people.length], [others.length, 2]);
});

test('everybody can change their own name in the lobby, and everybody sees it', () => {
  const g = game(), mia = g.join('Mia'), tom = g.join('Tom'), call = (who: GuestSide, name: string): string => { who.lobby.rename(name); g.deliver(); return who.lobby.state!.seats[who.lobby.state!.me].name; };
  assert.equal(call(mia, ' Zo\u202ee '), 'Zoe');
  assert.deepEqual([g.seats(), tom.lobby.state!.seats.map((s) => s.name)], [['Kim0', 'Zoe1', 'Tom1', 'Rusty0*'], ['Kim', 'Zoe', 'Tom', 'Rusty']]);
  assert.deepEqual([call(tom, 'Zoe'), call(tom, 'Zoe'), call(mia, 'Zoe'), call(mia, ' \u200b')], ['Zoe 2', 'Zoe 2', 'Zoe', 'Zoe'], 'the same name twice, the own one again, and none');
  mia.up.send({ t: 'set', k: 50 }); // a later wish of another kind, which overtakes the name
  mia.up.send({ t: 'name', name: 'Pia', k: 49 });
  mia.up.send({ t: 'name', name: 'Old', k: 1 });
  for (const m of [{ k: 99 }, { k: 100, name: {} }, { name: 'x' }]) mia.up.send({ t: 'name', ...m });
  assert.deepEqual([call(tom, 'Tom'), g.seats()[1], g.lobby.allReady], ['Tom', 'Pia1', false], 'an old or a broken message counts');
  g.lobby.rename('Pia');
  assert.equal(g.seats()[0], 'Pia 20', 'the host');
});

test('a match keeps the names it has started with, also for whoever comes back, and the new ones count after it', () => {
  const g = game({}, [3, 3]), [mia, tom, bob, ann] = ['Mia', 'Tom', 'Bob', 'Ann'].map((n) => g.join(n));
  g.lobby.start();
  g.deliver();
  const { match } = g.host.play!, ids = [mia, tom].map((x) => x.s.play!.me), names = [...g.lobby.names], bot = ['Rusty', 'Bolt', 'Pixel', 'Noodle', 'Turnip', 'Biscuit'].find((n) => !names.includes(n))!;
  const same = (when: string): void => { for (const l of [g.lobby, ann.lobby]) assert.deepEqual(l.names, names, when); };
  g.run(() => match.phase === 'fight');
  mia.lobby.rename('Zoe');
  ann.lobby.rename(bot); // the next name for a bot
  g.deliver();
  same('during the fight');
  assert.ok(g.seats().some((s) => s.startsWith('Mia')) && !g.seats().some((s) => s.startsWith('Zoe')), 'the list and the match do not fit together');
  mia.leave();
  tom.leave();
  assert.deepEqual(ids.map((id) => ann.lobby.names[id]), ['Bot (Mia)', 'Bot (Tom)']);
  const zoe = g.join('Zoe', 'Mia'), tim = g.join('Tim', 'Tom');
  tim.lobby.rename('Tom'); // the own old name is free for them
  g.run(() => !!zoe.s.play && !!tim.s.play);
  same('after coming back');
  assert.deepEqual([zoe.lobby.names, ...g.host.log.slice(-2)], [names, 'back Mia', 'back Tom']);
  bob.leave(); // so that a bot needs a name
  g.lobby.stop();
  g.deliver();
  const now = zoe.lobby.state!.seats.map((s) => s.name);
  assert.ok(['Zoe', 'Tom', bot].every((n) => now.includes(n)) && new Set(now).size === now.length, now.join());
});

test('coming back, somebody new and changed names fit together', () => {
  const g = game({}, [3, 3]), [mia, tom, ann] = ['Mia', 'Tom', 'Ann'].map((n) => g.join(n, `tab of ${n}`, `pc of ${n}`));
  g.lobby.start();
  g.deliver();
  const { match } = g.host.play!, [mias, toms] = [mia, tom].map((x) => x.s.play!.me), sees = (): string[] => { assert.deepEqual(ann.lobby.names, g.lobby.names); return ann.lobby.names; };
  g.run(() => match.phase === 'fight');
  mia.lobby.rename('Max'); // counts only after the match
  g.deliver();
  const early = g.join('Mia', 'new tab', 'pc of Mia'), zoe = g.join('Zoe'), told = (x: GuestSide): unknown[] => [x.lobby.state!.back !== null, x.lobby.state!.joins !== null];
  mia.leave();
  tom.leave();
  const tim = g.join('Tim', 'tab of Tom'); // another name in the same tab
  zoe.lobby.rename('Tom'); // taken by the bot that keeps the place
  g.deliver();
  assert.deepEqual([told(early), told(zoe), told(tim)], [[true, false], [false, true], [true, false]]);
  zoe.lobby.rename('Max');
  g.deliver();
  g.run(() => [early, zoe, tim].every((x) => x.s.play));
  assert.deepEqual([early.s.play!.me, tim.s.play!.me, sees()[mias], sees()[toms], sees()[zoe.s.play!.me]], [mias, toms, 'Mia', 'Tom', 'Max']);
  assert.deepEqual(ann.s.log.slice(-3), ['back Mia', 'back Tom', 'new Max']);
  assert.equal(new Set(sees()).size, 6);
  zoe.lobby.rename('Zoe');
  g.deliver();
  assert.equal(sees()[zoe.s.play!.me], 'Max', 'a running match keeps the names');
  g.lobby.stop();
  g.deliver();
  const seat = (x: GuestSide): string => x.lobby.state!.seats[x.lobby.state!.me].name;
  assert.deepEqual([early, tim, zoe, ann].map(seat), ['Mia', 'Tim', 'Zoe', 'Ann'], 'the names after the match');
});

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
