// Bug (2026-12-29): a bullet of Late Bloomer grows while it flies, also after a block. Since all bullets fly equally far, very fast ones get more time
// when a block sends them back slower. That time counted as not flown yet, so they came back without growing.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { v3 } from '../../../src/sim/math.ts';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { fight, put, step } from '../../helpers/fight.ts';

/** How much harder than fired a bullet hits its own shooter, who stands 20 m from the one who blocks it. */
function back(cards: CardId[], bulletSpeed: number): { grown: number; time: number } {
  const m = fight('Crossing', [cards], { bulletSpeed, health: 300 }), [a, b] = m.players;
  let caught = -1;
  for (let i = 0; i < 90; i++) {
    put(m, v3(0, 20), v3(0, 20, -20));
    b.blockT = 0.2;
    const events = step(m, { aim: v3(0, 21, -20), fire: i === 0 }), hit = events.find((e) => e.type === 'hit');
    if (events.some((e) => e.type === 'reflect')) caught = i;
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
