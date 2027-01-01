// Bug (2026-12-27): a guest holding fire at the start of a fight did not see or hear the first shot.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../../../../src/sim/math.ts';
import type { GameEvent } from '../../../../src/sim/match/match.ts';
import { idleCmd } from '../../../../src/sim/online/sync.ts';
import { online } from '../../../helpers/online.ts';
import '../../../helpers/no-intro.ts';

const shots = (list: GameEvent[]): string[] => list.flatMap((e) => (e.type === 'shoot' && e.id === 1 ? [e.key] : []));

test('the guest sees each of its own shots exactly once, from the first one on', () => {
  for (const delay of [0, 2, 5]) {
    const o = online(delay), fired: string[] = [], shown: string[] = [];
    const cmd = { ...idleCmd(), aim: v3(0, 20, 0), fire: true };
    for (let i = 0; i < 420; i++) {
      const e = o.step(cmd);
      if (i < 380) fired.push(...shots(e.host));
      shown.push(...shots(e.shown));
    }
    assert.ok(fired.length > 5, 'the test did not shoot');
    assert.deepEqual(shown.slice(0, fired.length), fired, `delay ${delay}`);
    assert.equal(new Set(shown).size, shown.length, `delay ${delay}: a shot was shown twice`);
  }
});
