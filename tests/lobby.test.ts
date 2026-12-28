// Host and guest from the first hello to a rematch, without a page or a real connection.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../src/sim/config.ts';
import { Lobby } from '../src/sim/lobby.ts';
import { botSeat } from '../src/sim/play.ts';
import type { Play } from '../src/sim/play.ts';
import { replay } from '../src/sim/recording.ts';
import { cleanRules } from '../src/sim/rules.ts';
import { decode, encode } from '../src/sim/wire.ts';

/** Two lobbies. Messages wait until deliver is called. */
function pair() {
  const wire: (() => void)[] = [], log: string[] = [];
  const side = (role: 'host' | 'guest', rounds: number, other: () => { lobby: Lobby }) => {
    const me = {
      play: null as Play | null,
      lobby: new Lobby(role, cleanRules({ rounds }), { busy: false, silence: 0, send: (m) => { const data = encode(m); wire.push(() => other().lobby.receive(decode(typeof data === 'string' ? data : data.buffer)!)); } }, () => 5, {
        met: () => log.push(`${role} met`), otherVersion: () => log.push(`${role} other version`), readyChanged: () => {},
        start: (p) => { me.play = p; },
      }),
    };
    return me;
  };
  const host: ReturnType<typeof side> = side('host', 2, () => guest), guest: ReturnType<typeof side> = side('guest', 5, () => host);
  const deliver = (): void => { for (const run of wire.splice(0)) run(); };
  return { host, guest, log, deliver };
}

test('host and guest meet, play a match to the end and start a rematch', () => {
  const { host, guest, log, deliver } = pair(), sides = [host, guest], bots = [botSeat(0, 1), botSeat(1, 2)];
  const step = (): void => {
    sides.forEach(({ play }, k) => {
      play?.refresh(DT);
      play?.step((m) => bots[k].next(m));
    });
    deliver();
  };
  for (const s of sides) s.lobby.hello();
  deliver();
  assert.deepEqual(log, ['guest met', 'host met']);
  assert.equal(guest.lobby.rules.rounds, 2, 'the host decides how long the match is');

  host.lobby.ready();
  deliver();
  assert.equal(host.play, null, 'started before both were ready');
  guest.lobby.ready();
  deliver();
  let picks = 0;
  for (let i = 0; guest.play?.match.phase !== 'matchOver'; i++) {
    assert.ok(i < 60 * 600, 'the match does not end');
    for (const { play } of sides) {
      if (play?.match.phase !== 'pick' || play.match.phaseT < 0.5 || !play.pick(1)) continue;
      picks++;
      assert.ok(!play.pick(1), 'took two cards');
    }
    step();
  }
  const h = host.play!, g = guest.play!;
  assert.deepEqual([h.me, g.me], [0, 1]);
  assert.ok(picks > 0, 'nobody took a card');
  assert.equal(Math.max(...h.match.score), 2);
  assert.deepEqual(g.match.score, h.match.score);
  assert.deepEqual(g.match.players.map((p) => p.cards), h.match.players.map((p) => p.cards));
  assert.ok(replay(JSON.parse(JSON.stringify(h.recorder!.save()))).exact, 'the recording is not exact');

  for (const s of sides) s.lobby.ready();
  for (let i = 0; i < 10; i++) step();
  for (const [s, before] of [[host, h], [guest, g]] as const) {
    assert.notEqual(s.play, before, 'no rematch');
    assert.deepEqual([s.play!.match.fight, ...s.play!.match.score], [1, 0, 0]);
  }
});

test('pages of different age do not start a match', () => {
  const { host, log } = pair();
  host.lobby.receive({ t: 'hello', v: 1, rules: {} });
  assert.deepEqual(log, ['host other version']);
  assert.ok(!host.lobby.met);
});
