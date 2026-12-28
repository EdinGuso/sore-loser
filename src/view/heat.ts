import type { Match } from '../sim/match.ts';

/**
 * How wild the match looks, from 0 (clean) to 1 (chaos). Only for pictures and sound, never for rules.
 * Everybody works it out from the same score and cards, so all screens show the same and nothing is sent.
 */
export function heatOf({ score, target, round, players }: Pick<Match, 'score' | 'target' | 'round'> & { players: { cards: unknown[] }[] }): number {
  if (target < 2) return 0;
  const played = Math.max(round - 1, score[0] + score[1]); // draws count too
  const cards = players.reduce((sum, p) => sum + p.cards.length, 0) / players.length;
  return Math.min(1, Math.max(played / Math.min(6, 2 * target - 2), Math.max(...score) / (target - 1), cards / 4));
}
