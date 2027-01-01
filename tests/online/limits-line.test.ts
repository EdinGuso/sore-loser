// What a connection lets through, before anything looks at what a message says. How much a guest may send is in lobby-nonsense.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { Limit } from '../../src/sim/online/limit.ts';
import { MOST_PEOPLE } from '../../src/sim/online/lobby.ts';
import { FakeConnection, FakePeer, joinRoom, openRoom } from '../helpers/net.ts';

const soon = (): Promise<void> => new Promise((ok) => { setImmediate(() => setImmediate(ok)); });
type Line = Parameters<Parameters<typeof openRoom>[0]['message']>[1] & { ping: number; silence: number };

/** A host with an open game. come: somebody connects. */
async function host(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const heard: string[] = [], lines: Line[] = [], room = openRoom({ code: () => {}, failed: assert.fail, left: () => {}, message: (m, line) => { heard.push(m.t); lines.push(line as Line); } });
  t.after(() => room.close());
  await soon();
  return { heard, lines, come: (): FakeConnection => { const c = new FakeConnection(); FakePeer.all.at(-1)!.emit('connection', c); c.opens(); return c; } };
}
/** A guest whose connection has just opened. */
async function guest(t: TestContext) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  const heard = { messages: 0, closed: '' }, line = joinRoom('bcdfgh', { open: () => {}, message: () => { heard.messages++; }, closed: (why) => { heard.closed = why; } });
  t.after(() => line.close());
  await soon();
  const [c] = FakePeer.all.at(-1)!.out;
  c.opens();
  return { heard, c };
}

test('a host that sends without end, or far too much at once, is left', async (t) => {
  const a = await guest(t);
  for (let i = 0; i < 1500; i++) a.c.says({ t: 'lobby' });
  assert.deepEqual([a.heard.messages, a.heard.closed], [1500, ''], 'a hiccup is no flood');
  for (let i = 0; i < 5000; i++) a.c.says({ t: 'lobby' });
  assert.ok(a.heard.messages < 4000 && a.c.bye === 'flood', `${a.heard.messages}, ${String(a.c.bye)}`);
  t.mock.timers.reset();
  const b = await guest(t);
  b.c.says({ t: 'lobby', more: 'x'.repeat(19_000) });
  assert.deepEqual([b.heard.messages, b.heard.closed], [1, '']);
  b.c.says({ t: 'lobby', more: 'x'.repeat(20_000) });
  assert.deepEqual([b.heard.messages, b.c.bye], [1, 'flood']);
});

test('a guest shows only reasons of its own', async (t) => {
  for (const [why, text] of [['full', /full/], ['<b>', /has left/], ['constructor', /has left/], [undefined, /has left/]] as const) {
    const { heard, c } = await guest(t);
    c.says({ t: 'bye', why });
    assert.match(heard.closed, text, String(why));
    t.mock.timers.reset();
  }
});

test('only the host may send packed messages, and nothing counts after the end', async (t) => {
  const { heard, come } = await host(t), c = come();
  c.says({ t: 'hello' });
  c.emit('data', new ArrayBuffer(50));
  assert.equal(c.bye, 'flood');
  c.says({ t: 'name' });
  assert.deepEqual(heard, ['hello']);
});

test('the delay is a number, and rubbish is no sign of life', async (t) => {
  let now = 1000;
  t.mock.method(performance, 'now', () => now);
  const { heard, lines, come } = await host(t), c = come();
  c.says({ t: 'hello' });
  const ping = (at: unknown): number => { lines[0].ping = 0; c.says({ t: 'pong', at }); return lines[0].ping; };
  assert.deepEqual([960, '5', null, {}, -1e9, 1e9].map(ping), [40, 0, 0, 0, 9999, 0]);
  now += 5000;
  for (const x of ['', '{', 'null', '5']) c.emit('data', x);
  assert.deepEqual([heard, lines[0].silence], [['hello'], 5]);
});

test('only so many can connect at once, and who says nothing has to go', async (t) => {
  const { come } = await host(t), all = Array.from({ length: 2 * MOST_PEOPLE + 5 }, come);
  const taken = all.map((c) => c.listenerCount('data') > 0); // nobody listens to the one that is too many
  assert.deepEqual([taken.indexOf(false), taken.length], [2 * MOST_PEOPLE + 4, 2 * MOST_PEOPLE + 5]);
  all[0].says({ t: 'hello' });
  all[1].says({ t: 'name' });
  for (let s = 0; s < 21; s++) { all[0].says({ t: 'ping' }); all[1].says({ t: 'ping' }); t.mock.timers.tick(1000); }
  assert.deepEqual(all.slice(0, 20).map((c) => c.open), [true, ...Array<boolean>(19).fill(false)]);
});

test('a limit forgets what was too much, and does not mind a clock that goes back', () => {
  const l = new Limit(10, 5), many = (now: number): number => Array.from({ length: 50 }, () => l.allows(now)).filter(Boolean).length;
  assert.deepEqual([many(10), many(10.25), many(99)], [5, 2, 5]);
  const back = new Limit(10, 5);
  assert.ok(back.allows(10) && back.allows(5));
});
