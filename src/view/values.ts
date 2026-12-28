import { atLimit } from '../sim/cards.ts';
import type { CardId, Stats } from '../sim/cards.ts';
import { BLOCK, GUN, MOVE } from '../sim/config.ts';
import type { Match } from '../sim/match.ts';
import { topSpeed } from '../sim/powers.ts';
import type { SymbolId } from './symbols.ts';

/** A value of a player as a symbol with a number. always: also shown while it does not change. low: less is better. */
interface Row { sign: SymbolId; words: string; say: (v: number) => string; always?: true; low?: true }
const pct = (v: number): string => `${Math.round(v * 100)}%`;
const digits = (v: number): string => String(Number(v.toFixed(v < 1 ? 2 : 1)));
const whole = (v: number): string => (v < 10 ? digits(v) : String(Math.round(v)));

/** In the order of the bar. null: it is no number, or belongs to one special card. Then only the ticket tells. */
const ROWS: Record<keyof Stats, Row | null> = {
  maxHp: { sign: 'health', words: 'Health', say: whole, always: true },
  damage: { sign: 'damage', words: 'Damage of a bullet', say: whole, always: true },
  fireInterval: { sign: 'rate', words: 'Shots per second', say: (v) => digits(1 / v), always: true, low: true },
  ammo: { sign: 'ammo', words: 'Bullets', say: String, always: true },
  reload: { sign: 'reload', words: 'Seconds to reload', say: (v) => `${digits(v)} s`, always: true, low: true },
  speed: { sign: 'speed', words: 'Running speed', say: pct, always: true },
  airJumps: { sign: 'airJump', words: 'Jumps in a row', say: (v) => `${v + 1}x`, always: true },
  blockCooldown: { sign: 'cooldown', words: 'Seconds until you can block again', say: (v) => `${digits(v)} s`, always: true, low: true },
  pellets: { sign: 'pellets', words: 'Bullets per shot', say: String },
  spread: { sign: 'spread', words: 'Spread', say: (v) => pct(v / GUN.spread), low: true },
  bulletSize: { sign: 'bulletSize', words: 'Size of a bullet', say: (v) => pct(v / GUN.bulletSize) },
  bulletSpeed: { sign: 'bulletSpeed', words: 'Speed of a bullet', say: (v) => pct(v / GUN.bulletSpeed) },
  life: { sign: 'flight', words: 'Seconds that a bullet flies', say: (v) => `${digits(v)} s` },
  bounces: { sign: 'bounces', words: 'Bounces of a bullet', say: String },
  pierce: { sign: 'pierce', words: 'Things that a bullet goes through', say: String },
  blast: { sign: 'blast', words: 'Reach of an explosion', say: (v) => `${digits(v)} m` },
  lifesteal: { sign: 'onHit', words: 'Healing from your hits', say: pct },
  knock: { sign: 'push', words: 'Push of a hit', say: pct },
  size: { sign: 'size', words: 'Your size', say: pct, low: true },
  jump: { sign: 'jump', words: 'Jump', say: pct },
  field: { sign: 'fall', words: 'Damage of a fall', say: pct, low: true },
  blockTime: { sign: 'blockTime', words: 'Seconds that a block lasts', say: (v) => `${digits(v)} s` },
  reach: { sign: 'reach', words: 'Size of the shield', say: (v) => pct(v / BLOCK.reach) },
  rate: null, gravity: null, homing: null, last: null, bloom: null, back: null, chill: null, mark: null, snack: null, parry: null, swap: null, pep: null,
  stomp: null, recoil: null, flyer: null, wrap: null, mood: null, coin: null, lap: null, retreat: null, sore: null, one: null, angle: null, rush: null,
  moon: null, cheque: null, copy: null, hang: null, early: null, loyal: null, shove: null, spicy: null, nap: null, pack: null, cling: null, change: null,
  echo: null, ram: null, vacuum: null, piano: null, sale: null,
};

/** max: it stands at its limit, with the card if there is one. better is missing when it changes, but not for better or worse. */
export interface Shown { key: keyof Stats; sign: SymbolId; words: string; now: string; then?: string; better?: boolean; max: boolean }

/** What a player has for the next fight, and what a card would make of it. All from the rules of the match. */
export function valuesOf(m: Match, id: number, card?: CardId): Shown[] {
  const p = m.players[id], old = m.statsNext(p), next = card && card !== 'box' ? m.statsNext(p, card) : old;
  return (Object.entries(ROWS) as [keyof Stats, Row | null][]).flatMap(([key, row]): Shown[] => {
    if (!row) return [];
    const { sign, words, say, always, low } = row, all = key === 'speed' ? m.speed / MOVE.speed : 1, now = say(old[key] * all), then = say(next[key] * all);
    const max = atLimit(next, key) || (key === 'speed' && m.speed * next.speed >= topSpeed(next.size));
    // At its limit, the time until the next block grows only because the block itself lasts longer.
    const flat = key === 'blockCooldown' && max && next[key] > old[key];
    if (now !== then) return [{ key, sign, words, now, then, ...(flat ? {} : { better: next[key] > old[key] === !low }), max }];
    return always || max ? [{ key, sign, words, now, max }] : [];
  });
}

/** For screen readers. */
export const inWords = ({ words, now, then, better, max }: Shown): string => `${words}: ${now}${then === undefined ? '' : `, then ${then}${better === undefined ? '' : better ? ', better' : ', worse'}`}${max ? ', its limit' : ''}`;
