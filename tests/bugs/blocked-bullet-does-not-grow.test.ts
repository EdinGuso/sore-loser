// Bug (2026-12-29): a bullet of Late Bloomer grows while it flies, also after a block. Since all bullets fly equally far, very fast ones get more time
// when a block sends them back slower. That time counted as not flown yet, so they came back without growing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match.ts';
import type { CardId } from '../../src/sim/cards.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/sync.ts';
import '../no-intro.ts';

/** How much harder than fired a bullet hits its own shooter, who stands 20 m from the one who blocks it. */
function back(cards: CardId[], bulletSpeed: number): { grown: number; time: number } {
  const m = new Match(cleanRules({ arenas: ['Crossing'], bulletSpeed, health: 300 }), 1), start = m.save();
  start.players[0].cards = cards;
  m.load({ ...start, phase: 'reveal', phaseT: 99 });
  while (m.phase !== 'fight') m.step(m.players.map(idleCmd));
  const [a, b] = m.players;
  let caught = -1;
  for (let i = 0; i < 90; i++) {
    Object.assign(a, { pos: v3(0, 20, 0), vel: v3() });
    Object.assign(b, { pos: v3(0, 20, -20), vel: v3(), blockT: 0.2 });
    m.events = [];
    m.step([{ ...idleCmd(), aim: v3(0, 21, -20), fire: i === 0 }, idleCmd()]);
    if (m.events.some((e) => e.type === 'reflect')) caught = i;
    const hit = m.events.find((e) => e.type === 'hit');
    if (hit?.type === 'hit' && hit.id === 0) return { grown: hit.damage / a.stats.damage, time: (i - caught) / 60 };
  }
  throw new Error('the bullet did not come back');
}

test('a blocked bullet of Late Bloomer grows on its way back, however fast it was', () => {
  for (const [cards, speed] of [[['bloom'], 100], [['bloom'], 200], [['bloom', 'sniper'], 100], [['bloom', 'sniper', 'sniper'], 100]] as [CardId[], number][]) {
    const { grown, time } = back(cards, speed);
    assert.ok(time > 0.1, 'it came back at once');
    assert.ok(Math.abs(grown - (1 + 2 * time)) < 0.1, `${cards.join()} at ${speed}%: ${grown.toFixed(2)}x after ${time.toFixed(2)} s`);
  }
});
