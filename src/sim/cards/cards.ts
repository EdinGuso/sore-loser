// What a card is, what everybody starts with, the limits, and how cards add up. The cards themselves are in kinds.ts.
import { BLOCK, DT, GUN, HEALTH, POWER } from '../config.ts';
import { clamp } from '../math.ts';
import { KINDS } from './kinds.ts';

export const TIERS = ['common', 'rare', 'epic', 'legendary'] as const;
export type Tier = (typeof TIERS)[number];
/** How much a card of each tier counts for the look of a player. */
export const WORTH: Record<Tier, number> = { common: 1, rare: 2, epic: 3, legendary: 5 };
export type Group = 'gun' | 'bullet' | 'hit' | 'block' | 'move' | 'body' | 'risk';

/**
 * What everybody starts with. Values from `last` on belong to one special card each and are 0 without it. Where such a card
 * gives a percentage, its number is in POWER and the value counts the copies, so that each one multiplies. See `times`.
 * A function, because a replay switches config.ts to the recorded values only after this file is loaded.
 */
const base = () => ({
  damage: GUN.damage, bulletSpeed: GUN.bulletSpeed, bulletSize: GUN.bulletSize, rate: 1, ammo: GUN.ammo, reload: GUN.reload,
  pellets: 1, spread: GUN.spread, bounces: 0, homing: 0, blast: 0, lifesteal: 0, maxHp: HEALTH, size: 1,
  blockCooldown: BLOCK.cooldown, blockTime: BLOCK.active, reach: BLOCK.reach,
  gravity: 1, speed: 1, jump: 1, airJumps: 1, knock: 1, field: 1,
  last: 0, pierce: 0, bloom: 0, back: 0, chill: 0, mark: 0, snack: 0, parry: 0, swap: 0, pep: 0, stomp: 0, recoil: 0, flyer: 0, wrap: 0,
  mood: 0, coin: 0, lap: 0, retreat: 0, sore: 0, one: 0, angle: 0, rush: 0, moon: 0, cheque: 0, copy: 0,
  hang: 0, early: 0, loyal: 0, shove: 0, spicy: 0, nap: 0, pack: 0, cling: 0, change: 0, echo: 0, ram: 0, vacuum: 0, piano: 0, sale: 0,
});
type Value = keyof ReturnType<typeof base>;
export type Stats = ReturnType<typeof base> & { fireInterval: number };

/** What Last Word makes of the last bullet of a normal magazine. */
export const LAST_WORD = Number((1 + POWER.lastMore * GUN.ammo).toFixed(1));
/** Values where less is better. */
const LOW: Value[] = ['reload', 'size', 'blockCooldown', 'field', 'spread'];

type Part = Partial<Record<Value, number>>;
/**
 * value = (base + sum of plus) * product of (1 + more) * product of less. So every card gives exactly its percentage of what
 * somebody already has, and the order of the cards does not matter. A value gets either `plus` or percentages, never both:
 * "+0.1 s" would be less for somebody who also has "-25%".
 */
interface Effect { plus?: Part; more?: Part; less?: Part }
export interface Kind extends Partial<Record<Tier, Effect>> {
  name: string; text: string; color: string; group: Group;
  /** The value this card is for. When another copy hardly changes it, the card is no longer offered. */
  main: keyof Stats;
  /** 1 for cards that are only switched on, where a second copy would not do what it says. No limit when left out. */
  max?: number;
  /** Families that make this one pointless, or the other way round. */
  not?: string[];
}

/** All tiers of the same card. Its first tier has the same id. */
export type Family = keyof typeof KINDS;
export type CardId = Family | `${Family}.${'r' | 'e'}`;
export interface Card extends Effect, Pick<Kind, 'name' | 'text' | 'color' | 'group' | 'main'> {
  family: Family; tier: Tier; max: number; not: string[];
}

/** Whether a number of a card is a disadvantage. */
const hurts = (kind: keyof Effect, key: Value, v: number): boolean => key !== 'gravity' && (kind === 'less' ? v > 1 : v > 0) === LOW.includes(key);

/** Whether a disadvantage of this card would cost nothing or hardly anything, because the value is at its limit. next: with the card. */
export function painless(card: Card, now: Stats, next: Stats): boolean {
  return (['plus', 'more', 'less'] as const).some((kind) => (Object.entries(card[kind] ?? {}) as [Value, number][]).some(([key, v]) => {
    if (next.one && (key === 'ammo' || key === 'reload')) return false; // one bullet cannot get fewer, and it says so. Its reload is at its limit only as long as the gun is that slow
    const k = key === 'rate' ? 'fireInterval' : key;
    return hurts(kind, key, v) && (now[k] === next[k] || (atLimit(next, k) && Math.abs(next[k] - now[k]) < 0.05 * now[k]));
  }));
}

export const CARDS = {} as Record<CardId, Card>;
for (const [family, k] of Object.entries(KINDS) as [Family, Kind][]) {
  let first = true;
  for (const tier of TIERS) {
    const e = k[tier];
    if (!e) continue;
    const { name, text, color, group, main } = k;
    const id: CardId = first ? family : `${family}.${tier === 'rare' ? 'r' : 'e'}`;
    CARDS[id] = {
      ...e, family, tier, name, text, color, group, main, max: k.max ?? Infinity, not: k.not ?? [],
    };
    first = false;
  }
}
export const CARD_IDS = Object.keys(CARDS) as CardId[];
/** For everything that comes from outside. */
export const isCardId = (x: unknown): x is CardId => typeof x === 'string' && Object.hasOwn(CARDS, x);

/**
 * The least and the most of a value, also with host options and fun modifiers. Only where more would change nothing or the
 * computer needs it: whoever has collected cards for one thing is meant to get wild. All others go from 0 to LARGEST.
 */
export const LIMITS: Partial<Record<keyof Stats, [number, number?]>> = {
  fireInterval: [DT], // one shot per step
  bulletSpeed: [1, 4000], // from there on, a bullet crosses every arena in one step
  get pellets(): [number, number] { return [1, POWER.pelletsMost]; }, // read each time, for replays. See base
  get pack(): [number, number] { return [0, POWER.bulletsEach]; },
  ammo: [1], maxHp: [1],
  size: [0.1, 3], // smaller than 15 cm, the eyes are inside the floor. At 4.5 m, four teammates still find free places to start in every arena
};
/** With hundreds of the same card, numbers would get too large for a message. Also for `times`. */
export const LARGEST = 1e9;
export function limit(s: Stats): void {
  for (const k of Object.keys(s) as (keyof Stats)[]) s[k] = clamp(s[k], LIMITS[k]?.[0] ?? 0, LIMITS[k]?.[1] ?? LARGEST);
  s.blockCooldown = Math.max(s.blockCooldown, s.blockTime + BLOCK.rest);
}
/** How many bullets of a shot have room in the air. Its echoes are there too. */
export const mostPellets = (s: Stats): number => (s.echo ? POWER.pelletsEcho : POWER.pelletsMost);
/** The smallest card for more bullets a shot. When not even that one fits, nobody gets more. */
const LEAST_PELLETS = 1 + Math.min(...CARD_IDS.flatMap((id) => CARDS[id].more?.pellets ?? []));
/** Whether a value stands at its limit, so that more cards for it change nothing. */
export function atLimit(s: Stats, k: keyof Stats): boolean {
  if (k === 'blockCooldown') return s.blockCooldown <= s.blockTime + BLOCK.rest;
  if (s.one && (k === 'ammo' || (k === 'reload' && s.reload <= s.fireInterval))) return true;
  if (k === 'size' && s.size >= LIMITS.size![1]!) return true;
  if (k === 'pellets') return s.pellets * LEAST_PELLETS > mostPellets(s);
  return k === 'fireInterval' || k === 'size' ? s[k] <= LIMITS[k]![0] : s[k] >= (LIMITS[k]?.[1] ?? LARGEST);
}

export function statsFor(cards: CardId[]): Stats {
  const s: Stats = { ...base(), fireInterval: 0 }, by: Part = {};
  // Sorted, because even a sum differs in the last digit when the order does.
  for (const id of [...cards].sort()) {
    const c = CARDS[id];
    for (const [k, v] of Object.entries(c.plus ?? {}) as [Value, number][]) s[k] += v;
    for (const [k, v] of Object.entries(c.more ?? {}) as [Value, number][]) by[k] = (by[k] ?? 1) * (1 + v);
    for (const [k, v] of Object.entries(c.less ?? {}) as [Value, number][]) by[k] = (by[k] ?? 1) * v;
  }
  for (const k of Object.keys(by) as Value[]) s[k] *= by[k]!;
  s.fireInterval = GUN.fireInterval / s.rate;
  s.ammo = Math.round(s.ammo);
  s.maxHp = Math.round(s.maxHp);
  if (s.one) {
    // What has no room for more bullets hits harder with them, and with one bullet a faster gun can only mean a faster reload.
    s.damage *= POWER.oneDamage * (1 + POWER.oneMore * Math.max(0, s.ammo - GUN.ammo));
    s.reload /= Math.max(1, s.rate);
    s.ammo = 1;
  }
  if (s.last && s.ammo <= 1) { // with one bullet, every shot is the last one, so Last Word belongs to the gun itself
    for (let i = 0; i < s.last; i++) s.damage *= 1 + POWER.lastMore;
    s.bulletSize *= POWER.lastSize;
  }
  limit(s);
  if (s.one) s.reload = Math.max(s.reload, s.fireInterval); // the next shot cannot come sooner, and the receipts say so
  return s;
}
