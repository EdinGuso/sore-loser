import { cleanName } from './sim/lobby.ts';
import { clamp } from './sim/math.ts';
import { cleanOptions, TEAM_SIZE } from './sim/rules.ts';
import type { Options } from './sim/rules.ts';
import { LANGUAGES, speak, t } from './words/words.ts';
import type { Language } from './words/words.ts';

/** What this browser remembers for the person who plays here. Online the others get the name, and as host the options and the teams. */
export interface Settings {
  name: string; calm: boolean; muted: boolean; language: Language;
  /** The camera in the head instead of behind it. */
  firstPerson: boolean;
  /** In percent. volume: of everything. */
  volume: number; effects: number; music: number; mouse: number; crosshair: number;
  /** The last match against bots, and the last options. */
  options: Options; sizes: [number, number];
  /** Whether the notes about flashing lights and about the internet address were shown before. Then a symbol is enough. */
  warned: boolean; knowsAddress: boolean;
}
const KEY = 'sore-loser';

/** The storage can be blocked, full, or hold anything. Then the normal values count. */
export function loadSettings(): Settings {
  let s: Partial<Record<keyof Settings, unknown>> = {};
  try { s = JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}; } catch { /* start fresh */ }
  const num = (x: unknown, normal: number, min: number, max: number): number => (typeof x === 'number' && Number.isFinite(x) ? clamp(Math.round(x), min, max) : normal);
  // The first time in the language of the browser.
  const language = Object.hasOwn(LANGUAGES, String(s.language)) ? s.language as Language : navigator.language.startsWith('tr') ? 'tr' : 'en';
  speak(language);
  const sizes = Array.isArray(s.sizes) ? s.sizes : [];
  return {
    name: cleanName(s.name) || t('Player {n}', { n: 1000 + Math.floor(Math.random() * 9000) }), language,
    calm: typeof s.calm === 'boolean' ? s.calm : matchMedia('(prefers-reduced-motion: reduce)').matches,
    muted: s.muted === true, firstPerson: s.firstPerson === true, volume: num(s.volume, 50, 0, 100), effects: num(s.effects, 100, 0, 100), music: num(s.music, 100, 0, 100), mouse: num(s.mouse, 100, 25, 300), crosshair: num(s.crosshair, 100, 50, 150),
    options: cleanOptions(s.options), sizes: [num(sizes[0], 1, 1, TEAM_SIZE), num(sizes[1], 1, 1, TEAM_SIZE)], warned: s.warned === true, knowsAddress: s.knowsAddress === true,
  };
}
export function saveSettings(s: Settings): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* then only for now */ }
}
