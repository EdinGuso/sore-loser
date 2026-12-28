import type { Match } from '../sim/match.ts';
import type { Rules } from '../sim/rules.ts';

/**
 * How wild the match looks, from 0 (clean) to 1 (chaos). Only for pictures and sound, never for rules.
 * Everybody works it out from the same score and cards, so all screens show the same and nothing is sent.
 */
export function heatOf({ rules, score, fight, players }: Pick<Match, 'score' | 'fight'> & { rules: Pick<Rules, 'rounds' | 'fights'>; players: { cards: unknown[] }[] }): number {
  if (rules.rounds < 2) return 0;
  // A round has at most 2 * fights - 1 fights. Counting them includes draws.
  const played = Math.max((fight - 1) / (2 * rules.fights - 1), score[0] + score[1]);
  const cards = players.reduce((sum, p) => sum + p.cards.length, 0) / players.length;
  return Math.min(1, Math.max(played / Math.min(6, 2 * rules.rounds - 2), Math.max(...score) / (rules.rounds - 1), cards / 4));
}
