// Bug (2026-12-28): Power Nap could leave a tiny rest that no longer changed the health. The player looked asleep for the
// rest of the fight, and a bot that nobody saw stood still for good.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT, ROUND } from '../../src/sim/config.ts';
import { Match } from '../../src/sim/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

test('Power Nap is used up exactly, whatever the health was', () => {
  const m = new Match(cleanRules({ arenas: ['Crossing'], timeLimit: 0 }), 1), start = m.save();
  start.players[0].cards = ['nap'];
  m.load({ ...start, phase: 'reveal', phaseT: 99 });
  for (let i = 0; i < (ROUND.countdown + 0.5) / DT; i++) m.step(m.players.map(idleCmd));
  const p = m.players[0];
  for (const hp of [1, 10, 20.7, 33.3, 47.1]) {
    Object.assign(p, { hp });
    p.fx.nap = p.stats.nap;
    for (let i = 0; i < 6 / DT; i++) m.step(m.players.map(idleCmd));
    assert.equal(p.fx.nap, 0);
    assert.ok(Math.abs(p.hp - hp - p.stats.nap) < 1e-6, `${hp} ${p.hp}`);
  }
});
