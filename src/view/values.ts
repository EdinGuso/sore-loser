import { atLimit, statsFor } from '../sim/cards.ts';
import type { CardId, Stats } from '../sim/cards.ts';
import { FALL, GUN, MOVE, POWER } from '../sim/config.ts';
import type { Match } from '../sim/match.ts';
import { times, topSpeed } from '../sim/powers.ts';
import { DEADLY } from '../sim/rules.ts';
import type { SymbolId } from './symbols.ts';

/** The parts of the receipts, from top to bottom. */
export const PARTS = [['Gun', 'You'], ['Bullets', 'Block']] as const;
/** A value of a player as a symbol with a number. words: short, one line on the open receipt. low: less is better. */
interface Row { part: (typeof PARTS)[number][number]; sign: SymbolId; words: string; say: (v: number) => string; low?: true }
const short = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 2 });
/** Few signs, because every number has only one small place: 0.35, 7.5, 1250, 12K. */
const digits = (v: number): string => (v < 10_000 ? String(Number(v.toFixed(v < 1 ? 2 : v < 100 ? 1 : 0))) : short.format(v));
export const whole = (v: number): string => (v < 10 ? digits(v) : digits(Math.round(v)));
/** From 1000% on as a factor. */
const pct = (v: number): string => (v < 9.995 ? `${Math.round(v * 100)}%` : `${v < 1000 ? whole(v) : short.format(v)}x`);

/** In the order of the receipts. A value is here when it is a number, counts always (every shot, hit or block) and grows with more cards. null: only the ticket tells. */
const ROWS: Record<keyof Stats, Row | null> = {
  damage: { part: 'Gun', sign: 'damage', words: 'Damage of a bullet', say: whole },
  fireInterval: { part: 'Gun', sign: 'rate', words: 'Shots per second', say: (v) => digits(1 / v), low: true },
  ammo: { part: 'Gun', sign: 'ammo', words: 'Bullets in the gun', say: whole },
  reload: { part: 'Gun', sign: 'reload', words: 'Time to reload', say: (v) => `${digits(v)} s`, low: true },
  pellets: { part: 'Gun', sign: 'pellets', words: 'Bullets per shot', say: whole },
  spread: { part: 'Gun', sign: 'spread', words: 'Width of a shot at 10 m', say: (v) => `${digits(Math.round(200 * v) / 10)} m`, low: true },
  maxHp: { part: 'You', sign: 'health', words: 'Health', say: whole },
  speed: { part: 'You', sign: 'speed', words: 'Running speed', say: pct },
  size: { part: 'You', sign: 'size', words: 'Your size', say: pct, low: true },
  airJumps: { part: 'You', sign: 'airJump', words: 'Jumps in a row', say: (v) => `${whole(v + 1)}x` },
  jump: { part: 'You', sign: 'jump', words: 'Jump height', say: pct },
  field: { part: 'You', sign: 'fall', words: 'Damage of a fall', say: pct, low: true },
  bulletSize: { part: 'Bullets', sign: 'bulletSize', words: 'Size of a bullet', say: (v) => pct(v / GUN.bulletSize) },
  bulletSpeed: { part: 'Bullets', sign: 'bulletSpeed', words: 'Speed of a bullet', say: (v) => pct(v / GUN.bulletSpeed) },
  knock: { part: 'Bullets', sign: 'push', words: 'Push of a hit', say: pct },
  bounces: { part: 'Bullets', sign: 'bounces', words: 'Bounces of a bullet', say: whole },
  pierce: { part: 'Bullets', sign: 'pierce', words: 'Things it goes through', say: whole },
  blast: { part: 'Bullets', sign: 'blast', words: 'Reach of an explosion', say: (v) => `${digits(v)} m` },
  lifesteal: { part: 'Bullets', sign: 'onHit', words: 'Healing from your hits', say: pct },
  chill: { part: 'Bullets', sign: 'slow', words: 'Your hits slow them', say: (v) => pct(1 - times(-POWER.chillSlow, v)) },
  spicy: { part: 'Bullets', sign: 'fire', words: 'Your hits burn on', say: pct },
  loyal: { part: 'Bullets', sign: 'ammoBack', words: 'Bullets back per hit', say: whole },
  blockCooldown: { part: 'Block', sign: 'cooldown', words: 'Time to the next block', say: (v) => `${digits(v)} s`, low: true },
  blockTime: { part: 'Block', sign: 'blockTime', words: 'How long a block lasts', say: (v) => `${digits(v)} s` },
  reach: { part: 'Block', sign: 'reach', words: 'Reach of the shield', say: (v) => `${digits(v)} m` },
  snack: { part: 'Block', sign: 'blockHeal', words: 'Healing from a block', say: whole },
  rate: null, gravity: null, homing: null, last: null, bloom: null, back: null, mark: null, parry: null, swap: null, pep: null,
  stomp: null, recoil: null, flyer: null, wrap: null, mood: null, coin: null, lap: null, retreat: null, sore: null, one: null, angle: null, rush: null,
  moon: null, cheque: null, copy: null, hang: null, early: null, shove: null, nap: null, pack: null, cling: null, change: null,
  echo: null, ram: null, vacuum: null, piano: null, sale: null,
};

/** plain: as without any cards, options and modifiers. max: it stands at its limit, with the card if there is one. better is missing when it changes, but not for better or worse. */
export interface Shown extends Pick<Row, 'part' | 'sign' | 'words'> { key: keyof Stats; now: string; plain: boolean; then?: string; better?: boolean; max: boolean }

/** All that a player has for the next fight, and what a card would make of it. All from the rules of the match. */
export function valuesOf(m: Match, id: number, card?: CardId): Shown[] {
  const p = m.players[id], old = m.statsNext(p), next = card && card !== 'box' ? m.statsNext(p, card) : old, base = statsFor([]);
  // What the options and the coming fun modifier change, but not as a value of the player.
  const shares: Partial<Record<keyof Stats, number>> = { speed: m.speed / MOVE.speed, jump: 1 / m.gravityNext, field: m.rules.fallDamage / FALL.damage };
  const share = (key: keyof Stats, s: Stats): number => (key === 'field' && m.rules.fallDamage >= DEADLY ? s.maxHp / FALL.damage : shares[key] ?? 1);
  return (Object.entries(ROWS) as [keyof Stats, Row | null][]).flatMap(([key, row]): Shown[] => {
    if (!row) return [];
    const { part, sign, words, say, low } = row, now = say(old[key] * share(key, old)), then = say(next[key] * share(key, next));
    const max = atLimit(next, key) || (key === 'speed' && m.speed * next.speed >= topSpeed(next.size)), shown = { key, part, sign, words, now, plain: now === say(base[key]), max };
    // At its limit, the time until the next block grows only because the block itself lasts longer. And a fall that costs everything costs more with more health.
    const flat = (key === 'blockCooldown' && max && next[key] > old[key]) || next[key] === old[key];
    return [now === then ? shown : { ...shown, then, ...(flat ? {} : { better: next[key] > old[key] === !low }) }];
  });
}

/** For screen readers. */
export const inWords = ({ words, now, then, better, max }: Shown): string => `${words}: ${now}${then === undefined ? '' : `, then ${then}${better === undefined ? '' : better ? ', better' : ', worse'}`}${max ? ', its limit' : ''}`;
