import { clamp } from './math.ts';

/**
 * The settings of one match as plain data. The match gets them once, a recording keeps them, and the host sends
 * them to the guests before the start. A new setting needs a line here and one in cleanRules.
 */
export interface Rules {
  /** Rounds that win the match. */
  rounds: number;
  /** Fights that win a round. */
  fights: number;
  /** Team of each player, 0 or 1. The place in this list is the number of the player. */
  teams: number[];
  /** Whether bullets and blasts reach teammates. */
  friendlyFire: boolean;
  /** Whether the smaller team gets more health. */
  help: boolean;
  /** Seconds to pick a card, 0 for no limit. */
  pickTime: number;
  /** Seconds until the energy field rises and ends the fight, 0 for never. */
  timeLimit: number;
}

export const TEAM_SIZE = 4;

/** Players of both teams in turn, so that neither team always moves first. */
export const teamsOf = (a: number, b: number): number[] =>
  Array.from({ length: Math.max(a, b) }, (_, i) => [0, 1].filter((t) => i < (t ? b : a))).flat();

/** Fills in what is missing and corrects what is wrong. For settings from input fields, files and the network. */
export function cleanRules(x: unknown): Rules {
  const r = (x ?? {}) as Partial<Record<keyof Rules, unknown>>;
  const num = (v: unknown, normal: number, min: number, max: number): number =>
    (v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? normal : clamp(Math.floor(Number(v)), min, max));
  const t = r.teams, size = (team: number): number => (t as unknown[]).filter((v) => v === team).length;
  const teams = Array.isArray(t) && t.length <= 2 * TEAM_SIZE && size(0) + size(1) === t.length && [0, 1].every((v) => size(v) >= 1 && size(v) <= TEAM_SIZE)
    ? [...t] as number[] : [0, 1];
  return {
    rounds: num(r.rounds, 5, 1, 999),
    fights: num(r.fights, 2, 1, 5),
    teams,
    friendlyFire: r.friendlyFire === true,
    help: r.help !== false,
    pickTime: num(r.pickTime, 20, 0, 600),
    timeLimit: num(r.timeLimit, teams.length > 2 ? 90 : 180, 0, 600),
  };
}
