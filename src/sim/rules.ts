import { ARENAS } from './arenas/arenas.ts';
import { limit } from './cards/cards.ts';
import type { Stats } from './cards/cards.ts';
import { FALL } from './config.ts';
import { clamp } from './math.ts';

/**
 * The settings of one match as plain data. The match gets them once, a recording keeps them, and the host sends
 * them to the guests before the start. A new setting needs a line here and one in cleanRules, and to show up on the
 * options screen one in src/view/menus/options/options.ts. Numbers are for fine tuning, fun modifiers for extremes.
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
  /** Names of the arenas to play in. Empty for all. */
  arenas: string[];
  /** The fun modifier of each round, from the start again after the last one. Empty for none. */
  fun: FunId[];
  /** How good the bots are: 0 easy, 1 normal, 2 hard. */
  bots: number;
  /** Percent of the normal values. */
  health: number;
  speed: number;
  gravity: number;
  bulletSpeed: number;
  /** Health lost by falling off. DEADLY always takes all of it. */
  fallDamage: number;
  /** Cards everybody picks before the first fight. */
  startCards: number;
  /** Whether everybody gets a card after a round, not only the team that lost it. */
  cardsForAll: boolean;
  /** How good the cards are, 0 to 4, see QUALITY in offer.ts. 2 is normal. */
  quality: number;
}

export const TEAM_SIZE = 4;
export const DEADLY = 100;

/** Small changes of the rules that turn a round upside down. */
export const FUN = {
  moon: { name: 'Moon', text: 'Hardly any gravity' },
  ice: { name: 'Ice', text: 'Nobody can stop' },
  rubber: { name: 'Rubber', text: 'All bullets bounce' },
  boom: { name: 'Boom', text: 'All bullets explode' },
  glass: { name: 'Glass', text: '25% of the health. Do not fall' },
  tiny: { name: 'Tiny', text: 'Everybody is small' },
  vampires: { name: 'Vampires', text: 'Damage heals you' },
} as const;
export type FunId = keyof typeof FUN;
export const FUN_IDS = Object.keys(FUN) as FunId[];

/** Players of both teams in turn, so that neither team always moves first. */
export const teamsOf = (a: number, b: number): number[] =>
  Array.from({ length: Math.max(a, b) }, (_, i) => [0, 1].filter((t) => i < (t ? b : a))).flat();

/** Fills in what is missing and corrects what is wrong. For settings from input fields, files and the network. */
export function cleanRules(x: unknown): Rules {
  const r = (x ?? {}) as Partial<Record<keyof Rules, unknown>>;
  const num = (v: unknown, normal: number, min: number, max: number): number =>
    (v === undefined || v === null || v === '' || !Number.isFinite(Number(v)) ? normal : clamp(Math.floor(Number(v)), min, max));
  const some = <T extends string>(v: unknown, all: T[]): T[] => (Array.isArray(v) ? [...new Set(v.slice(0, 99))].filter((s) => all.includes(s)) : []);
  const t = r.teams, size = (team: number): number => (t as unknown[]).filter((v) => v === team).length;
  const names = ARENAS.map((a) => a.name), arenas = some(r.arenas, names);
  const teams = Array.isArray(t) && t.length <= 2 * TEAM_SIZE && size(0) + size(1) === t.length && [0, 1].every((v) => size(v) >= 1 && size(v) <= TEAM_SIZE)
    ? [...t] as number[] : [0, 1];
  return {
    rounds: num(r.rounds, 5, 1, 100),
    fights: num(r.fights, 2, 1, 5),
    teams,
    friendlyFire: r.friendlyFire === true,
    help: r.help !== false,
    pickTime: num(r.pickTime, 20, 0, 600),
    timeLimit: num(r.timeLimit, teams.length > 2 ? 90 : 180, 0, 600),
    arenas: arenas.length < names.length ? arenas : [], // the only one that was left out can be gone by now
    fun: some(r.fun, FUN_IDS),
    bots: num(r.bots, 1, 0, 2),
    health: num(r.health, 100, 50, 300),
    speed: num(r.speed, 100, 70, 150),
    gravity: num(r.gravity, 100, 60, 120),
    bulletSpeed: num(r.bulletSpeed, 100, 50, 200),
    fallDamage: num(r.fallDamage, FALL.damage, 0, DEADLY),
    startCards: num(r.startCards, 0, 0, 5),
    cardsForAll: r.cardsForAll === true,
    quality: num(r.quality, 2, 0, 4),
  };
}

/** What somebody has changed. Everything else follows from the situation, for example a time limit only in teams. */
export type Options = Partial<Omit<Rules, 'teams'>>;

export function cleanOptions(x: unknown): Options {
  const given = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, { teams: _, ...clean } = cleanRules(x), normal = cleanRules({});
  // These two have another normal value in teams or alone, so choosing the usual one is a choice too.
  const depends = ['pickTime', 'timeLimit'];
  return Object.fromEntries(Object.entries(clean).filter(([k, v]) => given[k] !== undefined &&
    (depends.includes(k) || String(v) !== String(normal[k as keyof Rules])))) as Options;
}

/**
 * Applies the settings and the fun modifier to the values of a player, after the cards. What the cards and a modifier
 * both give adds up, percentages multiply.
 */
export function applyRules(s: Stats, r: Rules, fun: FunId | null): void {
  s.maxHp = Math.max(1, Math.round((s.maxHp * r.health * (fun === 'glass' ? 0.25 : 1)) / 100));
  s.bulletSpeed *= r.bulletSpeed / 100;
  if (fun === 'rubber') s.bounces += 2;
  if (fun === 'boom') s.blast += 2.4;
  if (fun === 'tiny') s.size *= 0.6;
  if (fun === 'vampires') s.lifesteal += 0.35;
  limit(s);
}
