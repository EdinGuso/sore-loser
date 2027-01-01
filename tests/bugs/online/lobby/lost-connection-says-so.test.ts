// Bug (2026-12-29): when the page of a guest stood still for so long that the host gave up, the guest read "The host has left the game".
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FakeConnection, FakePeer, joinRoom, openRoom } from '../../../helpers/net.ts';

test('a guest reads that the connection was lost, and not that the host has left', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  let now = 0, lost = 0;
  t.mock.method(performance, 'now', () => now);
  const soon = (): Promise<void> => new Promise((ok) => { setImmediate(() => setImmediate(ok)); });
  const room = openRoom({ code: () => {}, failed: assert.fail, message: () => {}, left: () => { lost++; } });
  t.after(() => room.close());
  await soon();
  const c = new FakeConnection();
  FakePeer.all.at(-1)!.emit('connection', c);
  c.opens();
  c.says({ t: 'hello' });
  for (; now < 15_000; now += 1000) t.mock.timers.tick(1000);
  assert.deepEqual([lost, c.bye], [1, 'lost'], 'the host has not given up');

  const reasons: string[] = [];
  joinRoom('bcdfgh', { open: () => {}, message: () => {}, closed: (why) => reasons.push(why) });
  await soon();
  const [mine] = FakePeer.all.at(-1)!.out;
  mine.opens();
  mine.says({ t: 'bye', why: c.bye });
  assert.match(reasons.join(), /connection to the host was lost/);
});
