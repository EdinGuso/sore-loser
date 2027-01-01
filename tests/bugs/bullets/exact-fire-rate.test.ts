// Bug (2026-12-28): the time between two shots and the reload were rounded up to whole steps. With an epic Trigger Happy the bar
// said 7.5 shots a second, and the gun gave 6.7.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CardId, Stats } from '../../../src/sim/cards/cards.ts';
import { DT } from '../../../src/sim/config.ts';
import { v3 } from '../../../src/sim/math.ts';
import { fight, step } from '../../helpers/fight.ts';

/** The steps in which player 0 shoots. holds: whether the button is down in this step. */
function shots(cards: CardId[], seconds: number, endless: boolean, holds: (step: number) => boolean = () => true): { at: number[]; stats: Stats } {
  const m = fight('Crossing', [cards]), at: number[] = [], [p] = m.players;
  for (let i = 0; i < seconds / DT; i++) {
    if (endless) p.ammo = p.stats.ammo;
    at.push(...step(m, { aim: v3(0, 90, 0), fire: holds(i) }).filter((e) => e.type === 'shoot').map(() => i));
  }
  return { at, stats: p.stats };
}

test('whoever holds the button shoots exactly as often as the bar says', () => {
  for (const cards of [[], ['rapid'], ['rapid.e'], ['rapid.r', 'rapid.r'], ['boom'], ['rapid.e', 'rapid.e', 'rapid.e']] as CardId[][]) {
    const { at, stats } = shots(cards, 60, true), want = 60 / stats.fireInterval;
    assert.ok(Math.abs(at.length - want) <= 1.01, `${cards}: ${at.length} shots in a minute instead of ${want}`);
  }
});

test('never more than one shot in a step, also with more than 60 a second', () => {
  const { at, stats } = shots(Array<CardId>(6).fill('rapid.e'), 5, true);
  assert.equal(stats.fireInterval, DT);
  assert.equal(new Set(at).size, at.length);
  assert.ok(at.length >= 299, `${at.length}`);
});

test('a reload takes exactly as long as the bar says', () => {
  for (const cards of [[], ['reload'], ['reload.r', 'reload.r'], ['rapid.e', 'reload.r', 'reload.r', 'reload.r'], ['big.e']] as CardId[][]) {
    const { at, stats: { ammo, fireInterval, reload } } = shots(cards, 120, false), one = (ammo - 1) * fireInterval + Math.max(reload, fireInterval);
    // From the first shot of a magazine to the first one of the next.
    const many = Math.floor((at.length - 1) / ammo), took = ((at[many * ammo] - at[0]) * DT) / many;
    assert.ok(many > 20 && Math.abs(took - one) < DT / 10, `${cards}: ${took} s for a magazine instead of ${one}`);
  }
});

test('nobody saves up shots by waiting', () => {
  for (const pause of [0, 7, 33, 100]) {
    const { at, stats } = shots(['rapid.e'], 10, true, (i) => i % 170 >= pause);
    for (let i = 1; i < at.length; i++) {
      assert.ok((at[i] - at[i - 1]) * DT > stats.fireInterval - DT);
      // No three shots closer together than for somebody who never lets go.
      if (i > 1) assert.ok((at[i] - at[i - 2]) * DT > 2 * stats.fireInterval - DT);
    }
  }
});

// Bug (2026-12-29): with Blank Cheque, the time since the last shot counted for the reload, although the player had held the button and not reloaded.
test('a reload takes its whole time also after holding the button with Blank Cheque', () => {
  const m = fight('Crossing', [['cheque', 'sniper', 'sniper']]), [p] = m.players;
  p.ammo = 0;
  assert.ok(p.stats.fireInterval > 0.8);
  let took = 0;
  for (let i = 0; i < 200; i++) {
    step(m, { aim: v3(0, 90, 0), fire: i < 40 });
    if (p.ammo === 0) took++; // the reload runs while the paid shots go on
  }
  assert.ok(p.hp < p.stats.maxHp, 'nobody paid');
  assert.ok(Math.abs(took * DT - p.stats.reload) < 1.01 * DT, `${took * DT} s instead of ${p.stats.reload}`);
});
