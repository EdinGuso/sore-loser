// Bug (2027-01-02): when the connection service took the first request and never answered, nothing tried again. The host waited for a code without end,
// and the guest was told after 20 seconds that a network blocks the connection.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TestContext } from 'node:test';
import { FakePeer, joinRoom, openRoom } from '../../../helpers/net.ts';

const soon = (): Promise<void> => new Promise((ok) => { setImmediate(() => setImmediate(ok)); });
/** A service that says nothing by itself. Returns what lets seconds go by, and the requests since then. */
function silence(t: TestContext): { wait: (s: number) => Promise<void>; asked: () => FakePeer[] } {
  const before = FakePeer.all.length;
  FakePeer.silent = true;
  t.after(() => { FakePeer.silent = false; });
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  return { wait: async (s) => { for (let i = 0; i < s; i++) { await soon(); t.mock.timers.tick(1000); } await soon(); }, asked: () => FakePeer.all.slice(before) };
}

test('a host gets a code although the first request is never answered', async (t) => {
  const { wait, asked } = silence(t), codes: string[] = [];
  const room = openRoom({ code: (c) => codes.push(c), failed: assert.fail, message: () => {}, left: () => {} });
  await wait(6);
  assert.equal(asked().length, 2, 'nobody asked again');
  const [slow, second] = asked();
  assert.equal(slow.destroyed, false, 'a slow service may still answer');
  second.emit('open');
  await wait(20);
  assert.deepEqual([codes.length, slow.destroyed, second.destroyed, asked().length], [1, true, false, 2]);
  room.close();
});

test('a slow answer still counts, and the second request ends', async (t) => {
  const { wait, asked } = silence(t), codes: string[] = [];
  const room = openRoom({ code: (c) => codes.push(c), failed: assert.fail, message: () => {}, left: () => {} });
  await wait(6);
  asked()[0].emit('open');
  await wait(20);
  assert.deepEqual([codes.length, asked().map((p) => p.destroyed)], [1, [false, true]]);
  room.close();
});

test('a request that is refused ends nothing while another one still waits', async (t) => {
  const { wait, asked } = silence(t), codes: string[] = [];
  const room = openRoom({ code: (c) => codes.push(c), failed: assert.fail, message: () => {}, left: () => {} });
  await wait(6);
  asked()[1].emit('error', { type: 'network' });
  await wait(1);
  asked()[0].emit('open');
  await wait(20);
  assert.equal(codes.length, 1);
  room.close();
});

// A browser opens one socket to the service at a time. A silent one would keep all later ones waiting.
test('requests without an answer are given up before the third one, but not a guest who has one', async (t) => {
  const { wait, asked } = silence(t), room = openRoom({ code: () => {}, failed: assert.fail, message: () => {}, left: () => {} });
  await wait(11);
  assert.deepEqual(asked().map((p) => p.destroyed), [true, true, false]);
  room.close();
  await wait(1);
  const line = joinRoom('bcdfgh', { open: assert.fail, message: () => {}, closed: assert.fail });
  await wait(1);
  asked()[3].emit('open');
  await wait(10);
  assert.deepEqual(asked().slice(3).map((p) => p.destroyed), [false, true, false], 'its connection may still open');
  line.close();
});

test('a host is told when the service never answers', async (t) => {
  const { wait, asked } = silence(t), reasons: string[] = [];
  openRoom({ code: assert.fail, failed: (r) => reasons.push(r), message: () => {}, left: () => {} });
  await wait(60);
  assert.deepEqual([reasons, asked().every((p) => p.destroyed)], [['The connection service could not be reached. Try again in a moment.'], true]);
});

test('a guest gets in although the first request is never answered', async (t) => {
  const { wait, asked } = silence(t), log: string[] = [];
  const line = joinRoom('bcdfgh', { open: () => log.push('open'), message: () => {}, closed: (why) => log.push(why) });
  await wait(6);
  assert.equal(asked().length, 2, 'nobody asked again');
  const [slow, second] = asked();
  second.emit('open');
  await soon();
  second.out[0].opens();
  await wait(1);
  // What the service says about a try that is not needed any more must not end the game.
  second.emit('error', { type: 'peer-unavailable' });
  await wait(30);
  assert.deepEqual([log, slow.destroyed, second.destroyed, asked().length], [['open'], true, false, 2], 'whoever is in asks no more');
  line.close();
});

test('a guest is told that it was the service', async (t) => {
  const { wait, asked } = silence(t), log: string[] = [];
  joinRoom('bcdfgh', { open: assert.fail, message: () => {}, closed: (why) => log.push(why) });
  await wait(60);
  assert.deepEqual([log, asked().every((p) => p.destroyed)], [['The connection service could not be reached. Try again in a moment.'], true]);
});
