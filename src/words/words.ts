import { CARDS } from '../sim/cards/cards.ts';
import type { CardId } from '../sim/cards/cards.ts';
import { ARENA_NAMES, LINES } from './tr-arenas.ts';
import { CARD_NAMES } from './tr-cards.ts';
import { DOES } from './tr-does.ts';
import { MENUS } from './tr-menus.ts';
import { NAMES } from './tr-names.ts';

/*
 * The two languages of the game. English stands where it is used, and is the key to its Turkish in the five files beside this one.
 * Nothing in src/sim knows about it, and nothing about it is sent: friends with different languages play together.
 */

/** Each in its own words. */
export const LANGUAGES = { en: 'English', tr: 'Türkçe' };
export type Language = keyof typeof LANGUAGES;
const TR = { ...DOES, ...LINES, ...MENUS, ...NAMES };
/** All of it, for tests. */
export const TURKISH = { texts: TR as Record<string, string>, cards: CARD_NAMES, arenas: ARENA_NAMES };
export type Words = keyof typeof TR;
/** Texts without a hole, for data that is translated where it is shown. */
export type Plain = Exclude<Words, `${string}{${string}`>;
type Holes<S> = S extends `${string}{${infer K}}${infer Rest}` ? K | Holes<Rest> : never;

let now: Language = 'en';
export const language = (): Language => now;
/** Call what draws the screens afterwards. */
export const speak = (l: Language): void => { now = l; };

/** A number with the decimal sign of the language. */
export const num = (v: number): string => (now === 'tr' ? String(v).replace('.', ',') : String(v));
export const isPlain = (x: string): x is Plain => Object.hasOwn(TR, x) && !x.includes('{');
/** The text in the language of this screen. fill: what goes into its {holes}. Words behind a line only tell two meanings of the same English apart: 'All|people'. */
export function t<K extends Words | `${number}`>(english: K, ...[fill]: [Holes<K>] extends [never] ? [] : [Record<Holes<K>, string | number>]): string {
  const text = (now === 'tr' && TURKISH.texts[english]) || english.replace(/\|\w+$/, '');
  return text.replace(/\{(\w+)\}/g, (_, hole: string) => { const v = (fill as Record<string, string | number>)[hole]; return typeof v === 'number' ? num(v) : v; });
}
export const percent = (n: number): string => t('{n}%', { n });

const longest = (s: string): number => Math.max(...s.split('\n').map((line) => line.length));
/** Font size in em for a word in a mouth, which is made for the English one. */
export const fitting = (english: Plain): number => Math.min(1, (1.3 * longest(english)) / longest(t(english)));

export const cardName = (id: CardId): string => (now === 'tr' ? CARD_NAMES[CARDS[id].family][0] : CARDS[id].name);
export const cardText = (id: CardId): string => (now === 'tr' ? CARD_NAMES[CARDS[id].family][1] : CARDS[id].text);
const arena = (name: string): readonly [string, string] | undefined => (now === 'tr' ? (ARENA_NAMES as Partial<Record<string, readonly [string, string]>>)[name] : undefined);
/** An arena keeps its English name in the rules, in messages and in what the browser remembers. */
export const arenaName = (name: string): string => arena(name)?.[0] ?? name;
export const arenaText = ({ name, text }: { name: string; text: string }): string => arena(name)?.[1] ?? text;
