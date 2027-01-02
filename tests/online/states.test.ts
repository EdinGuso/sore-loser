// When a host sends its state: seldom enough for its upload, and never so that a guest misses something.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, ROUND } from '../../src/sim/config.ts';
import type { GameEvent } from '../../src/sim/match/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { online, sent } from '../helpers/online.ts';

test('events wait for the next state, and none is lost', () => {
  const { hs, host } = online(0), got: number[] = [];
  let states = 0;
  for (let i = 0; i < 60; i++) {
    hs.next(host);
    const m = hs.after(() => host.save(), [{ type: 'hit', id: 0, by: 1, pos: v3(), dir: v3(), damage: i }]);
    if (m) { states++; got.push(...m.e.map((e) => (e as Extract<GameEvent, { type: 'hit' }>).damage)); }
  }
  assert.equal(states, 30, 'states in a second in which something happens in every step');
  assert.deepEqual(got, Array.from({ length: 60 }, (_, i) => i));
});

test('the end of a match reaches the guest in whichever step it comes', () => {
  for (const before of [0, 1, 2, 3, 4, 5]) {
    const { host, guest, hs, gs } = online(0), shown: GameEvent[] = [];
    host.load({ ...host.save(), phase: 'fightOver', phaseT: ROUND.overTime - 0.05, score: [host.rules.rounds, 0], winner: 0 });
    for (let i = 0; i < before; i++) hs.next(host); // so that the end comes in another step of the count
    for (let i = 0; host.phase !== 'matchOver'; i++) {
      assert.ok(i < 20, 'the match does not end');
      host.step([idleCmd(), hs.next(host)]);
      const m = hs.after(() => host.save(), host.events);
      host.events = [];
      if (m) gs.receive(sent(m));
      shown.push(...gs.apply(guest, DT));
    }
    // From here on the page of the host stands still, and nothing more is sent.
    assert.deepEqual([guest.phase, shown.filter((e) => e.type === 'matchOver').length], ['matchOver', 1], `after ${before} steps`);
  }
});
