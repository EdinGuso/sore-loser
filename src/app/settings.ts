import { ARENAS } from '../sim/arenas/arenas.ts';
import { cleanName } from '../sim/online/lobby.ts';
import { clamp } from '../sim/math.ts';
import { cleanOptions, TEAM_SIZE } from '../sim/rules.ts';
import type { Options } from '../sim/rules.ts';
import { QUALITY } from '../view/match/quality.ts';
import type { Quality } from '../view/match/quality.ts';
import { withNew } from '../view/menus/modes.ts';
import { LANGUAGES, speak, t } from '../words/words.ts';
import type { Language } from '../words/words.ts';

/** What this browser remembers for the person who plays here. Online the others get the name, and as host the options and the teams. */
export interface Settings {
  name: string; muted: boolean; language: Language;
  /** How much may flash and shake. 0: normal, 1: calm, 2: much less flashing. Until 0.48.1 there were two steps, saved as `calm`. */
  flashing: 0 | 1 | 2;
  /** The camera in the head instead of behind it. */
  firstPerson: boolean;
  /** In percent. volume: of everything. */
  volume: number; effects: number; music: number; mouse: number; crosshair: number;
  /** Field of view in degrees, from the top of the screen to the bottom. First person has 8 more. */
  fov: number;
  /** Of the picture, see quality.ts. */
  quality: Quality;
  /** The last match against bots, and the last options. */
  options: Options; sizes: [number, number];
  /** How many arenas there were, see withNew. Not saved before 0.34.2, and until 0.31.0 there were 45. */
  known: number;
  /** Whether the notes about flashing lights and about the internet address were shown before. Then a symbol is enough.
   *  Older names of the first one count no more: `warned` was also saved for people who had never seen it, and `flashSeen` was a note without the third step of `flashing`. */
  knowsFlashing: boolean; knowsAddress: boolean;
  /** Whether this person has chosen between training and shooting, and whether they have done the training or finished a match. */
  hasChosen: boolean; notNew: boolean;
  /** Whether the words about a blocked fall were shown before. They come only once. */
  knowsFall: boolean;
}
const KEY = 'sore-loser';

/** The storage can be blocked, full, or hold anything. Then the normal values count. */
export function loadSettings(): Settings {
  let s: Partial<Record<keyof Settings | 'calm' | 'hasBlocked', unknown>> = {};
  try { s = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* start fresh */ }
  const num = (x: unknown, normal: number, min: number, max: number): number => (typeof x === 'number' && Number.isFinite(x) ? clamp(Math.round(x), min, max) : normal);
  // The first time in the language of the browser.
  const language = Object.hasOwn(LANGUAGES, String(s.language)) ? s.language as Language : navigator.language.startsWith('tr') ? 'tr' : 'en';
  speak(language);
  const sizes = Array.isArray(s.sizes) ? s.sizes : [];
  return {
    name: cleanName(s.name) || t('Player {n}', { n: 1000 + Math.floor(Math.random() * 9000) }), language,
    flashing: num(s.flashing, Number(typeof s.calm === 'boolean' ? s.calm : matchMedia('(prefers-reduced-motion: reduce)').matches), 0, 2) as Settings['flashing'],
    muted: s.muted === true, firstPerson: s.firstPerson === true, volume: num(s.volume, 50, 0, 100), effects: num(s.effects, 100, 0, 100), music: num(s.music, 100, 0, 100), mouse: num(s.mouse, 100, 25, 300), crosshair: num(s.crosshair, 100, 50, 150), fov: num(s.fov, 75, 60, 90), quality: Object.hasOwn(QUALITY, String(s.quality)) ? s.quality as Quality : 'normal',
    options: withNew(cleanOptions(s.options), num(s.known, 45, 0, ARENAS.length)), known: ARENAS.length, sizes: [num(sizes[0], 1, 1, TEAM_SIZE), num(sizes[1], 1, 1, TEAM_SIZE)], knowsFlashing: s.knowsFlashing === true, knowsAddress: s.knowsAddress === true, hasChosen: s.hasChosen === true, knowsFall: s.knowsFall === true,
    notNew: s.notNew === true || s.hasBlocked === true, // saved with the first block, before there was a training
  };
}
export function saveSettings(s: Settings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* then only for now */ }
}
