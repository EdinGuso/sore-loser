// Bug (2026-12-28): every guest who was turned away kept one of the 12 places for connections. After that nobody could join.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FakeConnection, FakePeer, openRoom } from '../../../helpers/net.ts';

test('guests who were turned away make room for others', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const heard: string[] = [];
  let ready = (): void => {};
  const open = new Promise<void>((ok) => { ready = ok; });
  const room = openRoom({
    code: () => ready(), failed: assert.fail, left: () => {},
    message: (m, link) => { heard.push(m.t); link.close('full'); }, // as the lobby does
  });
  t.after(() => room.close());
  await open;
  const peer = FakePeer.all.at(-1)!;
  for (let i = 1; i <= 30; i++) {
    const c = new FakeConnection();
    peer.emit('connection', c);
    c.opens();
    c.says({ t: 'hello' });
    assert.deepEqual([heard.length, c.bye], [i, 'full'], 'nobody answers any more');
    t.mock.timers.tick(200);
    assert.equal(c.open, false);
  }
});
