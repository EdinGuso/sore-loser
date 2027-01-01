// Bug (2026-12-28): "Surprise" took modifiers out of the list while it went through it, so only 4 of the 7 were played.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HostLobby } from '../../../src/sim/online/lobby-host.ts';
import { FUN_IDS } from '../../../src/sim/rules.ts';

test('a surprise plays every fun modifier once before one comes again', () => {
  const orders = new Set<string>();
  for (let seed = 1; seed <= 10; seed++) {
    let fun: string[] = [];
    const on = { changed: () => {}, start: (p: { match: { rules: { fun: string[] } } }) => { ({ fun } = p.match.rules); }, stopped: () => {}, left: () => {}, back: () => {}, rows: () => {} };
    new HostLobby('Kim', { fun: FUN_IDS }, [1, 1], false, () => seed, on).start();
    assert.deepEqual([...fun].sort(), [...FUN_IDS].sort());
    orders.add(fun.join());
  }
  assert.ok(orders.size > 1, 'always the same order');
});
