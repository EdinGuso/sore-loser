// Bug (2026-12-29): only 140 bullets of one player could be in the air then, and the oldest one makes room. An open Vacuum Cleaner waits for 1.5 s, so it was
// the oldest. With 45 bullets a shot and a quick gun, all of them vanished without a burst, and with Echo Chamber and 25 bullets every third one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { DT, POWER } from '../../../src/sim/config.ts';
import { centre, MODE } from '../../../src/sim/match/match.ts';
import { v3 } from '../../../src/sim/math.ts';
import { fight, put, step } from '../../helpers/fight.ts';

test('every Vacuum Cleaner that opens also bursts, however many bullets are in the air', () => {
  for (const more of [['buck.e', 'buck.e', 'buck.e', 'rapid.e'], ['buck.e', 'buck.e', 'buck', 'echo']] as CardId[][]) {
    const m = fight('Crossing', [['vacuum', ...more]]), [, q] = m.players, open = new Set<number>();
    let most = 0, bursts = 0;
    q.stats.maxHp = q.hp = 1e9;
    for (let i = 0; i < 20 / DT; i++) {
      put(m, v3(0, 40), v3(10, 40));
      step(m, { fire: true, aim: centre(q) });
      const now = new Set(m.bullets.filter((b) => b.mode === MODE.hole).map((b) => b.id));
      for (const id of open) {
        if (now.has(id)) continue;
        assert.ok(m.events.some((e) => e.type === 'explode' && e.key.startsWith(`e${id}:`)), `${more}: one vanished without a burst`);
        open.delete(id);
        bursts++;
      }
      for (const id of now) open.add(id);
      most = Math.max(most, m.bullets.filter((b) => b.by === 0).length);
    }
    assert.ok(bursts > 5, `only ${bursts} opened`);
    assert.equal(most, POWER.bulletsEach, 'there was room for all bullets');
  }
});
