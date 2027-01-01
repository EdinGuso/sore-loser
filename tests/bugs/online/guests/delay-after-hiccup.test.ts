// Bug (2026-12-27): after a short stall of the connection, the guest's controls stayed slow for about 20 seconds.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { online } from '../../../helpers/online.ts';

test('the delay goes back to normal within 10 seconds after a stall', () => {
  const o = online(3);
  for (let i = 0; i < 300; i++) o.step();
  const normal = o.gs.ahead;
  const receive = o.hs.receive.bind(o.hs), held: Parameters<typeof receive>[0][] = [];
  o.hs.receive = (m) => { held.push(m); };
  for (let i = 0; i < 15; i++) o.step(); // 250 ms without messages
  o.hs.receive = receive;
  held.forEach(receive);
  for (let i = 0; i < 10; i++) o.step();
  assert.ok(o.gs.ahead > normal + 5, 'the test did not cause a delay');
  for (let i = 0; i < 600; i++) o.step();
  assert.ok(o.gs.ahead <= normal + 3, `${o.gs.ahead} steps, normal are ${normal}`);
});
