// Who gets which place from a bot: somebody new, and whoever comes back.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARD_IDS } from '../../src/sim/cards/cards.ts';
import type { Play } from '../../src/sim/match/play.ts';
import { replay } from '../../src/sim/match/recording.ts';
import { game } from '../helpers/lobby-game.ts';
import type { GuestSide } from '../helpers/lobby-game.ts';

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
