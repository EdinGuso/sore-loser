// All options as data, with their words and choices, the photos of the arenas, and what a guest reads about a change.
import { ARENAS, arenasFor, fits } from '../../../sim/arenas/arenas.ts';
import type { Arena, ArenaName } from '../../../sim/arenas/arenas.ts';
import { cleanRules, DEADLY, FUN, FUN_IDS } from '../../../sim/rules.ts';
import type { Options } from '../../../sim/rules.ts';
import { arenaName, percent, t } from '../../../words/words.ts';
import type { Plain } from '../../../words/words.ts';
import { draw, make } from '../../hud/hud.ts';
import { calm, modeOf } from '../modes.ts';
import { photoFile } from './photos.ts';
import { symbol } from '../../symbols.ts';
import type { SymbolId } from '../../symbols.ts';
import { who } from '../who.ts';

export type Key = keyof Options;
export type Value = Options[Key];
/** A choice without a value gives the setting back to the game, which then picks what fits. hint: words for whoever points at it. */
type Choice = [Value, Plain | `${number}`, Plain?];
interface Setting { sign: SymbolId; label: Plain; hint?: Plain; choices?: Choice[]; range?: [min: number, max: number, step: number]; count?: [min: number, max: number] }

/** What people change often, always on the screen. choices: buttons, range: a slider in percent, count: a number with - and +. */
export const OFTEN = {
  rounds: { sign: 'cup', label: 'rounds to win', count: [1, 100] },
  fights: { sign: 'onKnockOut', label: 'fights a round', count: [1, 5] },
  bots: { sign: 'robot', label: 'bots', choices: [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']] },
  arenas: { sign: 'arena', label: 'arenas' },
  fun: { sign: 'dice', label: 'fun', choices: [[undefined, 'None'], ...FUN_IDS.map((id): Choice => [[id], FUN[id].name, FUN[id].text]), [FUN_IDS, 'Surprise', 'Another one every round']] },
  quality: { sign: 'star', label: 'cards', hint: 'How good the cards are', choices: [[0, 'Simple', 'Only common cards'], [1, 'No yellow', 'No legendary cards'], [2, 'Normal', 'All cards'], [3, 'Better', 'Epic and legendary cards more often'], [4, 'The best', 'Only epic and legendary cards']] },
  startCards: { sign: 'cards', label: 'starting cards', hint: 'Before the first fight', count: [0, 5] },
  cardsForAll: { sign: 'team', label: 'who gets cards', choices: [[undefined, 'Losers'], [true, 'All|people']] },
} satisfies Partial<Record<Key, Setting>>;
/** Which of them stand side by side. */
export const ROWS: (keyof typeof OFTEN)[][] = [['rounds', 'fights', 'bots'], ['fun'], ['quality', 'startCards', 'cardsForAll'], ['arenas']];
/** In the drawer. Extremes belong to the fun modifiers. The type-check names a setting that is in neither of the two. */
export const FINE: Record<Exclude<Key, keyof typeof OFTEN>, Setting> = {
  health: { sign: 'health', label: 'health', range: [50, 300, 25] },
  speed: { sign: 'speed', label: 'running', range: [70, 150, 10] },
  bulletSpeed: { sign: 'bulletSpeed', label: 'bullet speed', range: [50, 200, 25] },
  gravity: { sign: 'gravity', label: 'gravity', range: [60, 120, 10] },
  fallDamage: { sign: 'fall', label: 'falling costs', choices: [[0, '0'], [15, '15'], [30, '30'], [50, '50'], [DEADLY, 'All|health']] },
  pickTime: { sign: 'clock', label: 'time to pick', hint: 'Auto: 20 s, alone no limit', choices: [[undefined, 'Auto'], [10, '10'], [20, '20'], [30, '30'], [0, 'No limit']] },
  timeLimit: { sign: 'clock', label: 'time for a fight', hint: 'Then the field rises. Auto: 180 s, in teams 90 s', choices: [[undefined, 'Auto'], [60, '60'], [90, '90'], [120, '120'], [180, '180'], [0, 'No limit']] },
  friendlyFire: { sign: 'ownHit', label: 'friendly fire', hint: 'Shots hurt teammates too', choices: [[undefined, 'Off'], [true, 'On']] },
  help: { sign: 'helper', label: 'help small team', hint: 'The smaller team gets more health', choices: [[false, 'Off'], [undefined, 'On']] },
};
export type Entry = Setting & { key: Key };
export const listed = (all: object): Entry[] => Object.entries(all).map(([key, setting]) => ({ key, ...setting }));
export const LIST = listed({ ...OFTEN, ...FINE });

const namesOf = (test: (a: Arena) => boolean): string[] => ARENAS.filter(test).map((a) => a.name);
/** Groups of arenas to choose with one click. photo: the arena that stands for them. */
export const ARENA_SETS: { name: Plain; text: Plain; photo: ArenaName; arenas?: string[] }[] = [
  { name: 'All', text: 'Everything that fits your teams', photo: 'The Cat' },
  { name: 'Calm', text: 'Nothing moves, breaks or slips', photo: 'Crossing', arenas: namesOf(calm) },
  { name: 'Wild', text: 'Belts, glass, ice, jelly, light air, sheets and platforms that move', photo: 'Pinball', arenas: namesOf((a) => !calm(a)) },
];

/** The addresses of all photos. The pictures themselves are loaded when they come on the screen. */
const PHOTOS = Object.fromEntries(Object.entries(import.meta.glob<string>('../../../photos/*/*.webp', { eager: true, query: '?url', import: 'default' })).map(([path, url]) => [path.split('/').pop()!, url]));
/** The photo of an arena, or only its colour while there is none. */
export function photo(arena: Arena): HTMLElement {
  const box = make('span', 'photo'), src = PHOTOS[photoFile(arena.name)];
  box.style.backgroundColor = arena.palette.top;
  if (!src) return box;
  const img = document.createElement('img');
  Object.assign(img, { loading: 'lazy', decoding: 'async', alt: '', onerror: () => img.remove() });
  img.src = src;
  box.append(img);
  return box;
}

const same = (a: unknown, b: unknown): boolean => String(a) === String(b);
/** Which group these arenas are, or -1. */
export const setOf = (names: string[]): number => ARENA_SETS.findIndex((s) => same(s.arenas ?? [], names));
export const NORMAL = cleanRules({});
/** Which of the choices is on. */
export const chosen = (e: Entry, v: Value): number => (e.choices ?? []).findIndex(([c], i, all) => (v === undefined ? c === undefined || same(c, NORMAL[e.key]) : same(c, v) || (e.key === 'fun' && (v as string[]).length > 1 && i === all.length - 1)));

/** The value of an option in one or two words. */
export function valueOf(e: Entry, v: Value): string {
  if (e.key === 'arenas') {
    const names = (v ?? []) as string[], set = ARENA_SETS[setOf(names)];
    return set ? t(set.name) : names.length === 1 ? arenaName(names[0]) : t('{n} of {all}', { n: names.length, all: ARENAS.length });
  }
  const choice = e.choices?.[chosen(e, v)], n = v ?? NORMAL[e.key];
  return e.range ? percent(Number(n)) : !choice ? String(n) : e.sign === 'clock' && choice[0] ? t('{n} s', { n: Number(n) }) : t(choice[1]);
}
const ONE: Partial<Record<Key, Plain>> = { rounds: 'round to win', fights: 'fight a round', startCards: 'starting card', arenas: 'arena' };
/** The words of an option beside its value. */
const wordsOf = (e: Entry, v: Value): string => t(((Array.isArray(v) ? v.length : v) === 1 && ONE[e.key]) || e.label);
export const changed = (o: Options): Entry[] => LIST.filter((e) => o[e.key] !== undefined);
/** Names of the options that are different, for a note to the guests. */
export const changes = (a: Options, b: Options): string[] => LIST.filter((e) => !same(a[e.key], b[e.key])).map((e) => t(e.label));

/** What the host has chosen beside the mode, or everything that is different when it is none. */
const beside = (o: Options): Entry[] => { const m = modeOf(o); return changed(o).filter((e) => !m || !(e.key in m.options)); };
export const hasMore = (o: Options): boolean => beside(o).length > 0;
/** What a guest sees of the options: the mode, and the first things that are different. */
export function showChanges(box: HTMLElement, o: Options): void {
  const m = modeOf(o), title = draw('div', 'mode', who(m?.name ?? 'own'), make('b', '', t(m?.name ?? 'Own rules'))), all = beside(o), most = all.length > 4 ? 3 : 4;
  if (m) title.append(make('small', '', t(m.text)));
  box.replaceChildren(title, ...all.slice(0, most).map((e) => draw('span', 'change', symbol(e.sign), make('b', '', valueOf(e, o[e.key])), make('small', '', wordsOf(e, o[e.key])))),
    ...(all.length > most ? [make('span', 'change more', `+${all.length - most}`)] : []));
}

/** What the chosen arenas mean for teams of this size. */
export function arenaNote(size: number, chosen: string[]): string {
  const from = chosen.length || ARENAS.length, play = arenasFor(size, chosen), teams = `${size}v${size}`;
  if (!fits(ARENAS[play[0]], size)) return t('Not made for {teams}, but you can play there.', { teams });
  return play.length === from ? '' : t('{n} of {all} fit {teams}. The rest is left out.', { n: play.length, all: from, teams });
}
