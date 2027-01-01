import { atLimit, statsFor } from '../../sim/cards/cards.ts';
import type { CardId, Stats } from '../../sim/cards/cards.ts';
import { FALL, MOVE } from '../../sim/config.ts';
import type { Match } from '../../sim/match/match.ts';
import { topSpeed } from '../../sim/cards/powers.ts';
import { DEADLY } from '../../sim/rules.ts';
import { t } from '../../words/words.ts';
import { PARTS, VALUES } from './chips.ts';
import type { SymbolId } from '../symbols.ts';

/** plain: as without any cards, options and modifiers. max: it stands at its limit, with the card if there is one. up: the number gets higher, whether that is good or not. better is missing when it changes, but not for better or worse. */
export interface Shown { part: (typeof PARTS)[number][number]; sign: SymbolId; words: string; key: keyof Stats; now: string; plain: boolean; then?: string; up?: boolean; better?: boolean; max: boolean }

/** All that a player has for the next fight, and what a card would make of it. All from the rules of the match. */
export function valuesOf(m: Match, id: number, card?: CardId): Shown[] {
  const p = m.players[id], old = m.statsNext(p), next = card && card !== 'box' ? m.statsNext(p, card) : old, base = statsFor([]);
  // What the options and the coming fun modifier change, but not as a value of the player.
  const shares: Partial<Record<keyof Stats, number>> = { speed: m.speed / MOVE.speed, jump: 1 / m.gravityNext, field: m.rules.fallDamage / FALL.damage };
  const share = (key: keyof Stats, s: Stats): number => (key === 'field' && m.rules.fallDamage >= DEADLY ? s.maxHp / FALL.damage : shares[key] ?? 1);
  return (Object.entries(VALUES) as [keyof Stats, (typeof VALUES)[keyof Stats]][]).flatMap(([key, row]): Shown[] => {
    if (!row.part) return [];
    const { part, sign, words, say, low } = row, from = old[key] * share(key, old), to = next[key] * share(key, next), now = say(from), then = say(to);
    const max = atLimit(next, key) || (key === 'speed' && m.speed * next.speed >= topSpeed(next.size)), shown = { key, part, sign, words: t(words), now, plain: now === say(base[key]), max };
    // At its limit, the time until the next block grows only because the block itself lasts longer. And a fall that costs everything costs more with more health.
    const flat = (key === 'blockCooldown' && max && next[key] > old[key]) || next[key] === old[key];
    const up = key === 'fireInterval' ? to < from : to > from; // shown as shots per second
    return [now === then ? shown : { ...shown, then, up, ...(flat ? {} : { better: next[key] > old[key] === !low }) }];
  });
}

/** For screen readers. */
export const inWords = ({ words, now, then, better, max }: Shown): string => [`${words}: ${now}`, ...(then === undefined ? [] : [t('then {value}', { value: then }), ...(better === undefined ? [] : [t(better ? 'better' : 'worse')])]), ...(max ? [t('its limit')] : [])].join(', ');
