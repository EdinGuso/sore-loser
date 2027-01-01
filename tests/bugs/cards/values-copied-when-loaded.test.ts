// Bug (2026-12-30): cards.ts copied the basic values of the gun and the shield when it was loaded, before a replay could switch config.ts to
// the recorded ones. So after a balance change no older recording replayed correctly. An arena did the same with the speed of the players.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as config from '../../../src/sim/config.ts';

test('nothing that a replay needs copies a value of config.ts when it is loaded', async () => {
  const read: string[] = [];
  for (const [name, values] of Object.entries(config)) {
    if (typeof values !== 'object') continue; // plain numbers cannot be switched, and replay says so
    for (const [k, v] of Object.entries(values)) Object.defineProperty(values, k, { enumerable: true, get: () => { read.push(`${name}.${k}`); return v as unknown; } });
  }
  const { statsFor } = await import('../../../src/sim/cards/cards.ts');
  await import('../../../src/sim/match/recording.ts');
  // Both are for LAST_WORD, a number that only stands on a ticket.
  assert.deepEqual(read, ['POWER.lastMore', 'GUN.ammo']);
  statsFor([]);
  assert.ok(read.includes('GUN.damage'), 'this test does not notice when a value is read');
});
