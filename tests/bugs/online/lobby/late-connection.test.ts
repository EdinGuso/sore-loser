// Bug (2026-12-28): a connection that opened just after "Cancel" still started a game as guest, over whatever was open by then.
// And after a failed start, the page went on calling the connection service every 3 seconds until it was closed.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FakeConnection, FakePeer, joinRoom, openRoom } from '../../../helpers/net.ts';

const soon = (): Promise<void> => new Promise((ok) => { setImmediate(() => setImmediate(ok)); });

test('a connection that opens after giving up is ignored', async () => {
  const log: string[] = [], line = joinRoom('bcdfgh', { open: () => log.push('open'), message: () => log.push('message'), closed: (why) => log.push(why) });
  await soon();
  const [c] = FakePeer.all.at(-1)!.out;
  line.close();
  c.opens();
  c.says({ t: 'lobby' });
  assert.deepEqual(log, []);
});

test('nothing goes on after the connection service could not be reached', async (t) => {
  FakePeer.fail = 'network';
  t.after(() => { FakePeer.fail = ''; });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const reasons: string[] = [], no = (): void => assert.fail();
  openRoom({ code: no, failed: (r) => reasons.push(r), message: no, left: no });
  await soon();
  await soon();
  t.mock.timers.tick(60_000);
  const peer = FakePeer.all.at(-1)!;
  assert.deepEqual([reasons.length, peer.reconnects, peer.destroyed], [1, 0, true]);
});

test('only connections of the kind the game uses are taken', async (t) => {
  const heard: string[] = [];
  const room = openRoom({ code: () => {}, failed: assert.fail, left: () => {}, message: (m) => heard.push(m.t) });
  t.after(() => room.close());
  await soon();
  const c = new FakeConnection('binary');
  c.open = true;
  FakePeer.all.at(-1)!.emit('connection', c);
  c.emit('data', { t: 'hello' });
  assert.deepEqual([heard, c.open], [[], false]);
});
