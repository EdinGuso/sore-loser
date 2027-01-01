// Bug (2027-01-01): the damage on the end screen also counted what went beyond the health that somebody had left. A shot with 250 damage
// at the last 10 health counted 250, for whoever shot and for the award of whoever was hit.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { FALL, POWER } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import { Tally } from '../../../src/sim/match/tally.ts';
import type { Match } from '../../../src/sim/match/match.ts';
import type { Rules } from '../../../src/sim/rules.ts';
import { fight, put, step } from '../../helpers/fight.ts';

/** A fight with its tally. go: some steps in which player 0 may fire at player 1, high up where nothing is in the way. Returns the damage that flies up at each hit. */
function counted(cards: CardId[][] = [], rules: Partial<Rules> = {}): { m: Match; t: Tally; go: (steps: number, fire?: boolean) => number[] } {
  const m = fight('Crossing', cards, { help: false, ...rules }), t = new Tally(m.players.length);
  const go = (steps: number, fire = false): number[] => Array.from({ length: steps }, (_, i) => {
    put(m, ...m.players.map((_, k) => v3(3 * k, 20, 0)));
    const events = step(m, { aim: v3(9, 21, 0), fire: fire && !i });
    t.add(m, events);
    return events.flatMap((e) => (e.type === 'hit' ? [e.damage] : []));
  }).flat();
  return { m, t, go };
}

test('a shot counts the health that it took, and its whole number still flies up', () => {
  for (const left of [10, 0.25]) {
    const { m, t, go } = counted();
    m.players[1].hp = left;
    assert.deepEqual(go(20, true), [m.players[0].stats.damage], 'not hit once');
    assert.ok(!m.players[1].alive, 'still up');
    assert.deepEqual([t.rows[0].damage, t.rows[1].taken, t.rows[0].outs], [left, left, 1]);
  }
});

test('a shot that leaves some health counts in full', () => {
  const { m, t, go } = counted();
  go(20, true);
  assert.ok(m.players[1].alive);
  assert.deepEqual([t.rows[0].damage, t.rows[1].taken], [m.players[0].stats.damage, m.players[0].stats.damage]);
});

test('fire counts no more than there was to burn', () => {
  const { m, t, go } = counted([['spicy']]), { damage } = m.players[0].stats;
  m.players[1].hp = damage + 1;
  const hits = go(80, true);
  assert.ok(hits.length > 1 && hits.at(-1)! > 1 && !m.players[1].alive, 'the fire has not knocked anybody out');
  assert.deepEqual([t.rows[0].damage, t.rows[1].taken], [damage + 1, damage + 1]);
});

test('a ghost loses nothing, and after it has come back its new health counts', () => {
  const { m, t, go } = counted([[], ['sore']]), [a, b] = m.players;
  const hurt = (damage: number): void => { m.events = []; m.hurt(b, damage, v3(), a); t.add(m, m.events); };
  b.hp = 10;
  hurt(1000);
  assert.ok(b.alive && b.fx.ghost > 0, 'no ghost');
  hurt(1000);
  assert.equal(t.rows[0].damage, 10);
  b.hp = b.stats.maxHp * POWER.ghostBack;
  go(1);
  assert.ok(!b.fx.ghost, 'still a ghost');
  hurt(1000);
  assert.equal(t.rows[0].damage, 10 + b.stats.maxHp * POWER.ghostBack);
});

test('a teammate and the energy field take only what is left, and nobody gets it as damage', () => {
  const { m, t } = counted([], { teams: [0, 0, 1], friendlyFire: true }), [a, b, c] = m.players;
  b.hp = 5;
  c.hp = 7;
  m.events = [];
  m.hurt(b, 1000, v3(), a);
  t.add(m, m.events);
  assert.deepEqual([t.rows[0].damage, t.rows[1].taken], [0, 5]);
  put(m, v3(0, 20, 0), v3(9, 20, 0), v3(60, FALL.y - 1, 60));
  t.add(m, step(m));
  assert.ok(t.rows[2].falls === 1 && !c.alive, 'not fallen');
  assert.equal(t.rows[2].taken, 7);
});
