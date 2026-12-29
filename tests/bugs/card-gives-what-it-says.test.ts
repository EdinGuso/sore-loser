// Bug (2026-12-28): a card gave less than it said to somebody who already had cards. "+100% damage" counted from the starting value,
// so for a player with Big Shot, Glass Jaw was only +50%. Limits for almost every value cut off the rest.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { atLimit, CARD_IDS, CARDS, LAST_WORD, statsFor } from '../../src/sim/cards.ts';
import type { CardId, Stats } from '../../src/sim/cards.ts';
import { BLOCK, DT, GUN, MOVE, POWER } from '../../src/sim/config.ts';
import { Match } from '../../src/sim/match.ts';
import type { Player } from '../../src/sim/match.ts';
import { useful } from '../../src/sim/offer.ts';
import { bonus, pace, times } from '../../src/sim/powers.ts';
import { cleanRules } from '../../src/sim/rules.ts';

const DECKS: CardId[][] = [
  [], ['big'], ['big.e', 'glass', 'rapid.e', 'reload.r'], ['bounce', 'bounce', 'mag.r', 'loyal', 'sale'], ['tank.e', 'tank.r', 'tank', 'vampire.r', 'snack.r', 'nap', 'wrap'],
  ['guard.r', 'guard', 'brolly', 'parry', 'pep', 'shove', 'swap', 'angle'], ['shoes.r', 'shoes.r', 'jump.e', 'ram', 'small', 'small', 'hang'], ['buck.e', 'buck', 'echo', 'pack', 'homing', 'orbs', 'sniper'], ['buck.e', 'buck.e', 'buck'],
  ['chill', 'chill', 'mark', 'spicy', 'early', 'mood', 'lap', 'flyer', 'retreat', 'last', 'bloom'], ['big.e', 'big.e', 'glass', 'glass', 'orbs', 'boom.e', 'recoil', 'recoil', 'bounce.r', 'bounce.r', 'cheque', 'sore'],
];
const near = (a: number, b: number, text: string): void => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), `${text}: ${a} instead of ${b}`);

test('every number on a card is what it gives, whatever somebody already has', () => {
  let checked = 0;
  for (const own of DECKS) {
    const now = statsFor(own);
    for (const id of CARD_IDS) {
      if (!useful(own, id)) continue;
      const { plus, more, less } = CARDS[id], next = statsFor([...own, id]);
      if (next.one) continue; // One and Done says that only 1 bullet is left, and how long the reload takes at least
      const full = atLimit(next, 'pellets'); // one shot has at most so many bullets. Then each deals more
      const say = (k: keyof Stats, want: number): void => {
        if (full && (k === 'pellets' || k === 'damage')) return;
        // There are only whole points of health and whole bullets, at least one bullet, and at least 0.7 s between two blocks.
        if (k === 'maxHp') assert.ok(Math.abs(next.maxHp - want) <= 1.5, `${id} for ${own}: ${next.maxHp} health instead of ${want}`);
        else near(next[k], k === 'ammo' ? Math.max(1, want) : k === 'blockCooldown' ? Math.max(next.blockTime + BLOCK.rest, want) : want, `${id} for ${own}, ${k}`);
        checked++;
      };
      for (const [k, v] of Object.entries(plus ?? {})) say(k as keyof Stats, now[k as keyof Stats] + v);
      for (const [k, v] of Object.entries(more ?? {})) say(k as keyof Stats, now[k as keyof Stats] * (1 + v));
      for (const [k, v] of Object.entries(less ?? {})) say(k as keyof Stats, now[k as keyof Stats] * v);
      near(next.pellets * next.damage, now.pellets * now.damage * (1 + (more?.pellets ?? 0)) * (1 + (more?.damage ?? 0)) * (less?.damage ?? 1), `${id} for ${own}, damage of a whole shot`);
      near(next.fireInterval * next.rate, now.fireInterval * now.rate, `${id} for ${own}, time between shots`);
    }
  }
  assert.ok(checked > 900, `only ${checked} numbers`);
});

test('a value has either whole amounts or percentages, because both together cannot be exact in any order', () => {
  const kinds = new Map<string, Set<string>>();
  for (const id of CARD_IDS) for (const kind of ['plus', 'more', 'less'] as const) for (const k of Object.keys(CARDS[id][kind] ?? {})) kinds.set(k, (kinds.get(k) ?? new Set()).add(kind === 'plus' ? 'amount' : 'percentage'));
  for (const [k, found] of kinds) assert.equal(found.size, 1, k);
});

test('bonuses that come and go also give exactly what the card says', () => {
  const m = new Match(cleanRules({}), 1), [p] = m.players;
  /** In a state in which every such card works. */
  const all = (cards: CardId[]): Player => {
    p.stats = statsFor(cards);
    p.hp = 1;
    Object.assign(p.fx, { early: 1, lap: 1, fly: 1, pep: p.stats.pep, pepT: 1 });
    p.reloadT = DT;
    return p;
  };
  const says: [CardId, number, number][] = [['mood', POWER.moodMore, POWER.moodMore / 2], ['lap', POWER.lapMore, POWER.lapMore / 2], ['early', POWER.earlyMore, POWER.earlyMore / 2],
    ['flyer', POWER.flyMore, 0], ['pep', POWER.pepMore, 0], ['retreat', 0, POWER.retreatMore], ['shoes.r', 0, 0.24]];
  for (const own of DECKS) {
    for (const [id, damage, speed] of says) {
      const before = [bonus(all(own)), pace(m, p)], after = [bonus(all([...own, id])), pace(m, p)];
      near(after[0], before[0] * (1 + damage), `${id} for ${own}, damage`);
      near(after[1], before[1] * (1 + speed), `${id} for ${own}, speed`);
    }
  }
  near(LAST_WORD, times(POWER.lastMore * (GUN.ammo - 1), 1), 'Last Word with a normal magazine');
  all([]);
  p.reloadT = 0;
  Object.assign(p.fx, { slow: 3, slowT: 1 });
  near(pace(m, p), MOVE.speed * (1 - POWER.chillSlow) ** 3, 'three times Cold Feet');
});
