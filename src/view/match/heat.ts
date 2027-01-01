import { scoreBefore, underWay } from '../../sim/match/match.ts';
import type { Match } from '../../sim/match/match.ts';
import type { Rules } from '../../sim/rules.ts';

/** From this share of the match on, it can get as wild as it gets. */
const FULL = 0.8;
/** A new round starts this much calmer, and has caught up after half of it. */
const BREATH = 0.18;
/** Seconds after which a fight is as wild as it gets. Half of the fights are over after 10. */
const CLIMB = 12;

/** How far two scores have come, in wins of the one in front. Halfway to the next win when both are level. */
const way = ([a, b]: number[]): number => Math.max(a, b) + (a || b ? Math.min(a, b) / Math.max(a, b) / 2 : 0);

/**
 * How wild the match is, from 0 (clean) to 1 (chaos), for pictures and sound, never for rules. It follows the share of the
 * match that is played, so a match to 30 gets there as late as one to 3.
 * Everybody works it out from the same score and time, so all screens show the same and nothing is sent.
 * breathe: false leaves out that a new round starts calmer.
 */
export function heatOf({ rules, score, fights, winner, roundWon, phase, phaseT }: Pick<Match, 'score' | 'fights' | 'winner' | 'roundWon' | 'phase' | 'phaseT'> & { rules: Pick<Rules, 'rounds' | 'fights'> }, breathe = true): number {
  const over = roundWon && !underWay(phase); // the score already counts this round, until the next one starts
  const before = scoreBefore({ score, winner, roundWon, phase });
  const inRound = over ? 1 : Math.min(1, (way(fights) + (phase === 'fight' ? Math.min(1, phaseT / CLIMB) : 0)) / rules.fights);
  // A round climbs three quarters of the way to the next win of the team in front. With the breath, the next one always starts calmer.
  const from = way(before), to = way([Math.max(...before) + 1, Math.min(...before)]);
  const played = (from + 0.75 * inRound * (to - from)) / rules.rounds;
  return Math.max(0, Math.min(1, played / FULL) - (breathe ? BREATH * Math.max(0, 1 - 2 * inRound) : 0));
}
