// Bug (2026-12-27): one malformed message from the other browser froze the guest for the rest of the match.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { online } from '../../../helpers/online.ts';

test('the guest ignores broken states and goes on with the next good one', () => {
  const o = online(0);
  for (let i = 0; i < 10; i++) o.step();
  const good = o.host.save(), msg = { t: 'st', g: 1, n: 50, ack: 0, s: good, e: [] };
  const bad = [
    { e: [null, { type: 'hit', id: 7 }, { type: 'x' }] }, { s: null }, { s: {} }, { n: 1e300 }, { n: 'a' },
    { s: { ...good, players: [] } }, { s: { ...good, score: ['<b>', 0] } }, { s: { ...good, players: good.players.map((p) => ({ ...p, hp: 'full' })) } },
  ];
  for (const [i, b] of bad.entries()) {
    o.gs.receive({ ...msg, n: 50 + i, ...b } as never); // rising numbers, or it would be dropped as an old message
    assert.doesNotThrow(() => o.gs.apply(o.guest, 1 / 60), JSON.stringify(b).slice(0, 60));
    assert.ok(o.guest.score.every(Number.isFinite), 'a text got into the score');
  }
  o.gs.receive({ ...msg, n: 90, s: { ...good, fight: 4 } } as never);
  o.gs.apply(o.guest, 1 / 60);
  assert.equal(o.guest.fight, 4, 'the guest is frozen');
});

test('the host ignores broken commands', () => {
  const o = online(0);
  for (const b of [{}, { n: 1, c: [null, [1], ['a', 0, 0, 0, 0, 0, 0]] }, { n: NaN, c: [] }, { n: 1, c: 'x' }]) {
    assert.doesNotThrow(() => o.hs.receive({ t: 'in', g: 1, ...b } as never));
  }
  assert.equal(o.hs.next(o.host).moveX, 0);
});
