// Host and guests from the first hello to a rematch, without a page or a real connection.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { VERSION } from '../../src/sim/online/lobby.ts';
import type { LobbyLink } from '../../src/sim/online/lobby.ts';
import { replay } from '../../src/sim/match/recording.ts';
import { awards } from '../../src/sim/match/tally.ts';
import { game } from '../helpers/lobby-game.ts';
import type { GuestSide, Screen } from '../helpers/lobby-game.ts';

const won = ({ did, play }: Screen): unknown[] => { const { rules, score, fight } = play!.match; return awards(did, rules.teams, score, fight); };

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
    assert.deepEqual([s.did, won(s)], [g.host.did, won(g.host)], 'other awards at a guest');
  }
  assert.ok(won(g.host).length > 1, 'no awards');
  assert.deepEqual(g.host.did.map((r) => r.bot), [0, 0, 1, 0]);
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
  for (const s of [g.host, tom.s, next.s]) assert.deepEqual(s.did.map((r) => r.bot), [0, 1, 0, 0], 'who is a bot at the end');
  assert.ok(replay(JSON.parse(JSON.stringify(g.host.play!.recorder!.save()))).exact, 'the recording is not exact');
  g.deliver();
  assert.deepEqual(g.seats(), ['Kim0', 'Rusty1*', 'Tom1', 'Mia0'], 'a number stays although the name is free');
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
