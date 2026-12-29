// Bug (2026-12-29): only 140 bullets of one player can be in the air, and the oldest one makes room. An open Vacuum Cleaner waits for 1.5 s, so it was
// the oldest. With 45 bullets a shot and a quick gun, all of them vanished without a burst, and with Echo Chamber and 25 bullets every third one.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../src/sim/cards.ts';
import { DT, POWER, ROUND } from '../../src/sim/config.ts';
import { centre, Match, MODE } from '../../src/sim/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

test('every Vacuum Cleaner that opens also bursts, however many bullets are in the air', () => {
  for (const more of [['buck', 'buck', 'buck.e', 'rapid.e'], ['buck.e', 'buck.e', 'echo']] as CardId[][]) {
    const m = new Match(cleanRules({ arenas: ['Crossing'] }), 1), start = m.save();
    start.players[0].cards = ['vacuum', ...more];
    m.load({ ...start, phase: 'reveal', phaseT: 99 });
    for (let i = 0; i < ROUND.countdown / DT + 2; i++) m.step(m.players.map(idleCmd));
    const [p, q] = m.players, open = new Set<number>();
    let most = 0, bursts = 0;
    q.stats.maxHp = q.hp = 1e9;
    for (let i = 0; i < 20 / DT; i++) {
      Object.assign(p, { pos: v3(0, 40, 0), vel: v3() });
      Object.assign(q, { pos: v3(10, 40, 0), vel: v3() });
      m.events = [];
      m.step([{ ...idleCmd(), fire: true, aim: centre(q) }, idleCmd()]);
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
