import { ARENAS, arenasFor, fits, layouts } from '../sim/arenas.ts';
import type { Arena } from '../sim/arenas.ts';
import { cleanRules, DEADLY, FUN, FUN_IDS } from '../sim/rules.ts';
import type { Options } from '../sim/rules.ts';
import { arenaName, arenaText, fitting, language, percent, t } from '../words/words.ts';
import type { Plain } from '../words/words.ts';
import { headshot, scrap } from './draw.ts';
import type { Skin } from './draw.ts';
import { button, draw, make } from './hud.ts';
import { symbol } from './symbols.ts';
import type { SymbolId } from './symbols.ts';

type Key = keyof Options;
type Value = Options[Key];
/** A choice without a value gives the setting back to the game, which then picks what fits. hint: words for whoever points at it. */
type Choice = [Value, Plain | `${number}` | (() => string), Plain?];
const sec = (n: number) => (): string => t('{n} s', { n });
interface Setting { sign: SymbolId; label: Plain; hint?: Plain; choices?: Choice[]; range?: [min: number, max: number, step: number]; count?: [min: number, max: number] }

/** What people change often, in the order it is shown. choices: buttons, range: buttons in percent, count: a number with - and +. */
const OFTEN = {
  rounds: { sign: 'cup', label: 'rounds', hint: 'To win the match', count: [1, 100] },
  fights: { sign: 'onKnockOut', label: 'fights a round', choices: [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']] },
  bots: { sign: 'robot', label: 'bots', choices: [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']] },
  arenas: { sign: 'arena', label: 'arenas' },
  fun: { sign: 'dice', label: 'fun', choices: [[undefined, 'None'], ...FUN_IDS.map((id): Choice => [[id], FUN[id].name, FUN[id].text]), [FUN_IDS, 'Surprise', 'Another one every round']] },
  quality: { sign: 'star', label: 'cards', hint: 'How good the cards are', choices: [[0, 'Simple', 'Only common cards'], [1, 'No yellow', 'No legendary cards'], [2, 'Normal', 'All cards'], [3, 'Better', 'Epic and legendary cards more often'], [4, 'The best', 'Only epic and legendary cards']] },
  startCards: { sign: 'cards', label: 'starting cards', hint: 'Picked before the first fight', choices: [[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']] },
  cardsForAll: { sign: 'team', label: 'who gets cards', choices: [[undefined, 'Losers'], [true, 'All|people']] },
} satisfies Partial<Record<Key, Setting>>;
/** Below the line. Extremes belong to the fun modifiers. The type-check names a setting that is in neither of the two. */
const FINE: Record<Exclude<Key, keyof typeof OFTEN>, Setting> = {
  health: { sign: 'health', label: 'health', range: [50, 300, 25] },
  speed: { sign: 'speed', label: 'running', range: [70, 150, 10] },
  bulletSpeed: { sign: 'bulletSpeed', label: 'bullet speed', range: [50, 200, 25] },
  gravity: { sign: 'gravity', label: 'gravity', range: [60, 120, 10] },
  fallDamage: { sign: 'fall', label: 'falling costs', choices: [[0, '0'], [15, '15'], [30, '30'], [50, '50'], [DEADLY, 'All|health']] },
  pickTime: { sign: 'clock', label: 'time to pick', hint: 'Auto: 20 s, alone no limit', choices: [[undefined, 'Auto'], [10, sec(10)], [20, sec(20)], [30, sec(30)], [0, 'No limit']] },
  timeLimit: { sign: 'clock', label: 'time for a fight', hint: 'Then the field rises. Auto: 180 s, in teams 90 s', choices: [[undefined, 'Auto'], [0, 'Off'], [60, sec(60)], [90, sec(90)], [120, sec(120)], [180, sec(180)]] },
  friendlyFire: { sign: 'ownHit', label: 'friendly fire', hint: 'Shots hurt teammates too', choices: [[undefined, 'Off'], [true, 'On']] },
  help: { sign: 'helper', label: 'help small team', hint: 'The smaller team gets more health', choices: [[false, 'Off'], [undefined, 'On']] },
};
type Entry = Setting & { key: Key };
const listed = (all: object): Entry[] => Object.entries(all).map(([key, setting]) => ({ key, ...setting }));
const LIST = listed({ ...OFTEN, ...FINE });

const PRESETS: { name: Plain; text: Plain; skin: Skin; options: Options }[] = [
  { name: 'Classic', text: 'The normal game', skin: ['#ff8a2b', '#d9600a'], options: {} },
  { name: 'Quick', text: 'Over in a few minutes', skin: ['#ffdd1f', '#cf9f00'], options: { rounds: 3, fights: 1 } },
  { name: 'Sniper', text: 'One hit is enough', skin: ['#5fe07c', '#249a48'], options: { fun: ['glass'], bulletSpeed: 200, fallDamage: 15, help: false } },
  { name: 'Hockey', text: 'Ice, and falling off is the end', skin: ['#aef3ff', '#4fafc9'], options: { fun: ['ice'], speed: 130, fallDamage: DEADLY } },
  { name: 'Chaos', text: 'Another surprise every round', skin: ['#ff62c0', '#c01f83'], options: { fun: FUN_IDS, startCards: 3, cardsForAll: true, quality: 3 } },
];

const calm = (a: Arena): boolean => layouts(a).every((l) => !l.belts && !l.zones && !l.sheets && !l.boxes.some((b) => b.move || b.glass || b.ice || b.bouncy));
const namesOf = (test: (a: Arena) => boolean): string[] => ARENAS.filter(test).map((a) => a.name);
/** Groups of arenas to choose with one click. */
const ARENA_SETS: { name: Plain; text: Plain; arenas?: string[] }[] = [
  { name: 'All', text: 'Everything that fits your teams' },
  { name: 'Small', text: 'Made for one or two players a side', arenas: namesOf((a) => a.fits[1] <= 2 || !!a.large) },
  { name: 'Large', text: 'Made for up to four players a side', arenas: namesOf((a) => a.fits[1] === 4) },
  { name: 'Calm', text: 'Nothing moves, breaks or slips', arenas: namesOf(calm) },
  { name: 'Wild', text: 'Belts, glass, ice, jelly, light air, sheets and platforms that move', arenas: namesOf((a) => !calm(a)) },
];

/** Arenas side by side in the list. */
const COLUMNS = 7;

const same = (a: unknown, b: unknown): boolean => String(a) === String(b);
const NORMAL = cleanRules({});
const sorted = (o: Options): [string, unknown][] => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1));
const presetOf = (o: Options): (typeof PRESETS)[number] | null => PRESETS.find((p) => same(JSON.stringify(sorted(p.options)), JSON.stringify(sorted(o)))) ?? null;
const choicesOf = ({ choices, range }: Entry): Choice[] => choices ?? (range ? Array.from({ length: (range[1] - range[0]) / range[2] + 1 }, (_, i): Choice => [range[0] + i * range[2], () => percent(range[0] + i * range[2])]) : []);
const textOf = ([, text]: Choice): string => (typeof text === 'function' ? text() : t(text));
/** Which of the choices is on. */
const chosen = (e: Entry, v: Value): number => choicesOf(e).findIndex(([c]) => (v === undefined ? c === undefined || same(c, NORMAL[e.key]) : same(c, v)));

/** The value of an option in one or two words. */
function valueOf(e: Entry, v: Value): string {
  if (e.key === 'arenas') {
    const names = (v ?? []) as string[], set = ARENA_SETS.find((s) => same(s.arenas ?? [], names));
    return set ? t(set.name) : names.length === 1 ? arenaName(names[0]) : t('{n} of {all}', { n: names.length, all: ARENAS.length });
  }
  if (e.key === 'fun' && Array.isArray(v) && v.length > 1) return t('Surprise');
  const choice = choicesOf(e)[chosen(e, v)], n = v ?? NORMAL[e.key];
  return choice ? textOf(choice) : e.range ? percent(Number(n)) : String(n);
}
const changed = (o: Options): Entry[] => LIST.filter((e) => o[e.key] !== undefined);
/** What differs from the normal game, in short words. */
export const describe = (o: Options): string[] => changed(o).map((e) => `${t(e.label)}: ${valueOf(e, o[e.key])}`);
/** Names of the options that are different, for a note to the guests. */
export const changes = (a: Options, b: Options): string[] => LIST.filter((e) => !same(a[e.key], b[e.key])).map((e) => t(e.label));

/** The mode as a face with its name. Own mixes have none, so they get the symbol for options. */
function modeTitle(o: Options): HTMLElement {
  const p = presetOf(o);
  return draw('div', 'mode', p ? headshot({ skin: p.skin, look: [0.5, 0.2] }) : symbol('sliders'), make('b', '', t(p?.name ?? 'Own rules')));
}
/** What a guest sees of the options: the mode, and the first things that are different. */
export function showChanges(box: HTMLElement, o: Options): void {
  const all = changed(o), most = all.length > 4 ? 3 : 4;
  box.replaceChildren(modeTitle(o), ...all.slice(0, most).map((e) => draw('span', 'change', symbol(e.sign), make('b', '', valueOf(e, o[e.key])), make('small', '', t(e.label)))),
    ...(all.length > most ? [make('span', 'change more', `+${all.length - most}`)] : []));
}

/** What the chosen arenas mean for teams of this size. */
function arenaNote(size: number, chosen: string[]): string {
  const from = chosen.length || ARENAS.length, play = arenasFor(size, chosen), teams = `${size}v${size}`;
  if (!fits(ARENAS[play[0]], size)) return t('Not made for {teams}, but you can play there.', { teams });
  return play.length === from ? '' : t('{n} of {all} fit {teams}. The rest is left out.', { n: play.length, all: from, teams });
}

/** All options on one page of paper scraps, and the row of modes in the lobby. Everybody can read it, only the host can change something. */
export class OptionsPanel {
  private fields = make('div', 'scraps');
  private title = make('header');
  private rows: { entry: Entry; tile: HTMLButtonElement; pop: HTMLFieldSetElement; show: (v: Value) => void }[] = [];
  private presets: HTMLButtonElement[] = [];
  private options: Options = {};
  private size = 1; // players in the larger team
  private host = false;
  private drawn = '';
  private change: (o: Options) => void;
  private box: HTMLElement;
  private modes: HTMLElement;

  constructor(box: HTMLElement, modes: HTMLElement, change: (o: Options) => void) {
    this.change = change;
    this.box = box;
    this.modes = modes;
    // A click beside the open choices closes them.
    box.addEventListener('click', (e) => { if (!(e.target as Element).closest('.option')) this.open(null); });
    this.build();
  }

  /** Again when the language has changed, and then `update`. */
  build(): void {
    const { box, modes } = this;
    this.rows = [];
    this.presets = [];
    this.drawn = '';
    modes.replaceChildren();
    for (const p of PRESETS) {
      const b = button('mode', `<b>${t(p.name)}</b>`, () => this.change(p.options));
      b.title = t(p.text);
      modes.append(b);
      this.presets.push(b);
    }
    this.fields.replaceChildren(...listed(OFTEN).map((e, i) => this.option(e, i)), make('hr'), ...listed(FINE).map((e, i) => this.option(e, i)));
    const close = (): boolean => box.dispatchEvent(new Event('close'));
    box.replaceChildren(this.title, this.fields, button('round', symbol('cross'), close, t('Close the options')), button('mouth', `<span style="font-size:${fitting('OK')}em">${t('OK')}</span>`, close, t('Done with the options')));
  }

  /** host: whether the person here may change something. size: players in the larger team. */
  update(o: Options, host: boolean, size: number): void {
    // The list of players arrives all the time. It must not take away what somebody is typing right now.
    const now = JSON.stringify([o, host, size]);
    if (now === this.drawn) return;
    this.drawn = now;
    this.options = o;
    this.size = size;
    this.host = host;
    this.title.replaceChildren(modeTitle(o));
    const preset = presetOf(o);
    this.presets.forEach((b, i) => {
      const on = PRESETS[i] === preset;
      b.querySelector('svg')?.remove();
      b.insertAdjacentHTML('afterbegin', headshot({ skin: PRESETS[i].skin, mood: on ? 'ready' : 'sleep', look: [0.4, -0.6] }));
      b.setAttribute('aria-pressed', String(on));
    });
    for (const { entry, tile, pop, show } of this.rows) {
      const v = o[entry.key], value = valueOf(entry, v);
      tile.classList.toggle('new', v !== undefined);
      tile.querySelector('b')!.textContent = value;
      tile.querySelector('b')!.classList.toggle('long', value.length > 8);
      tile.setAttribute('aria-label', v === undefined ? `${t(entry.label)}: ${value}` : t('{what}, changed', { what: `${t(entry.label)}: ${value}` }));
      pop.disabled = !host && entry.key !== 'arenas'; // guests go through the arenas with the keys too, to read about them
      show(v);
    }
  }

  /** Closes the open choices. False when there were none. */
  closeChoices(): boolean {
    const row = this.rows.find((r) => !r.pop.hidden);
    this.open(null);
    row?.tile.focus();
    return !!row;
  }

  private open(key: Key | null): void {
    for (const { entry, tile, pop } of this.rows) {
      const on = entry.key === key && pop.hidden;
      pop.hidden = !on;
      tile.setAttribute('aria-expanded', String(on));
      if (on) (pop.querySelector<HTMLElement>('input:checked') ?? pop.querySelector('input'))?.focus();
    }
  }

  private set(key: Key, v: Value): void {
    if (!this.host) { this.rows.forEach((r) => r.show(this.options[r.entry.key])); return; }
    this.drawn = ''; // the field can show something that was corrected
    const { [key]: _, ...rest } = this.options;
    this.change(v === undefined ? rest : { ...rest, [key]: v });
  }

  private option(entry: Entry, i: number): HTMLElement {
    const { key, sign, label, hint } = entry, box = make('div', `option col${i % 5}`), tile = button('tile', symbol(sign), () => this.open(key));
    tile.id = `tile-${key}`;
    tile.setAttribute('aria-expanded', 'false');
    tile.style.clipPath = scrap(i * 31 + 7);
    tile.append(make('span', '', '', make('b'), make('i', '', t(label))));
    const { pop, show } = entry.count ? this.counter(entry, entry.count) : key === 'arenas' ? this.arenas() : this.buttons(entry);
    pop.classList.add('pop');
    pop.hidden = true;
    pop.setAttribute('aria-label', t(label));
    if (hint) pop.append(make('p', '', t(hint)));
    box.append(tile, pop);
    // The Tab key goes on to buttons that would be under the list. Only this list: with the mouse, the next one can be open already.
    box.addEventListener('focusout', (e) => { if (e.relatedTarget && !box.contains(e.relatedTarget as Node)) { pop.hidden = true; tile.setAttribute('aria-expanded', 'false'); } });
    this.rows.push({ entry, tile, pop, show });
    return box;
  }

  private counter({ key, label }: Entry, [min, max]: [number, number]): { pop: HTMLFieldSetElement; show: (v: Value) => void } {
    const pop = make('fieldset', 'count') as HTMLFieldSetElement, input = document.createElement('input');
    Object.assign(input, { type: 'number', min, max, step: 1, id: `opt-${key}` });
    input.setAttribute('aria-label', t(label));
    const go = (v: number): void => this.set(key, Math.max(min, Math.min(max, Math.floor(v) || min)));
    const step = (sign: string, name: string, by: number): HTMLElement => button('', sign, () => go(Number(input.value) + by), name);
    input.onchange = () => go(Number(input.value));
    pop.append(step('-', t('Fewer'), -1), input, step('+', t('More'), 1));
    return { pop, show: (v) => { input.value = String(v ?? NORMAL[key]); } };
  }

  /** A row of choices, of which one is on. */
  private radios(name: string, list: { text: string; hint?: string; run: () => void }[], stay = false): { box: HTMLElement; inputs: HTMLInputElement[] } {
    const box = make('div', 'choices'), inputs = list.map(({ text, hint, run }, i) => {
      const label = make('label'), input = document.createElement('input');
      Object.assign(input, { type: 'radio', name, id: `${name}-${i}` });
      input.onchange = run;
      // With the mouse one click is enough. The keys go through the choices one by one.
      input.onclick = (e) => { if (e.detail && !stay) this.open(null); };
      if (hint) label.title = hint;
      label.append(input, make('span', '', text));
      box.append(label);
      return input;
    });
    box.role = 'radiogroup';
    return { box, inputs };
  }

  private buttons(entry: Entry): { pop: HTMLFieldSetElement; show: (v: Value) => void } {
    const { box, inputs } = this.radios(`opt-${entry.key}`, choicesOf(entry).map((c) => ({ text: textOf(c), hint: c[2] && t(c[2]), run: () => this.set(entry.key, c[0]) }))), pop = make('fieldset', '', '', box) as HTMLFieldSetElement;
    return { pop, show: (v) => { const at = chosen(entry, v); inputs.forEach((input, i) => { input.checked = i === at; }); } };
  }

  private arenas(): { pop: HTMLFieldSetElement; show: (v: Value) => void } {
    const list = make('div', 'arenaList'), note = make('p', 'note'), words = make('p', 'words');
    const sets = this.radios('opt-arenas', ARENA_SETS.map(({ name, text, arenas }) => ({ text: t(name), hint: t(text), run: () => this.set('arenas', arenas) })), true);
    const cards = ARENAS.map(({ name, text, fits: [least, most] }, i) => {
      const card = make('label'), input = document.createElement('input');
      Object.assign(input, { type: 'checkbox', id: `arena-${i}` });
      input.onchange = () => {
        const names = ARENAS.map((a) => a.name).filter((_, k) => cards[k].input.checked);
        this.set('arenas', names.length && names.length < ARENAS.length ? names : undefined);
      };
      // The words of an arena come when somebody points at it.
      card.onmouseenter = input.onfocus = () => { words.textContent = t('{name}, {least} to {most}: {text}', { name: arenaName(name), least: `${least}v${least}`, most: `${most}v${most}`, text: arenaText({ name, text }) }); };
      card.append(input, make('b', '', arenaName(name)));
      return { name: arenaName(name), card, input };
    });
    const byName = [...cards].sort((a, b) => a.name.localeCompare(b.name, language())), inputs = byName.map((c) => c.input);
    list.append(...byName.map((c) => c.card));
    list.style.gridTemplateColumns = `repeat(${COLUMNS}, 1fr)`;
    list.onkeydown = (e) => {
      const next = inputs[inputs.indexOf(e.target as HTMLInputElement) + ({ ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS }[e.key] ?? NaN)];
      if (next) { e.preventDefault(); next.focus(); }
    };
    const pop = make('fieldset', 'arenas', '', make('div', 'sets', '', sets.box, note), list, words) as HTMLFieldSetElement;
    return { pop, show: (v) => {
      const names = (v ?? []) as string[], plays = arenasFor(this.size, names);
      sets.inputs.forEach((input, i) => { input.checked = same(ARENA_SETS[i].arenas ?? [], names); });
      cards.forEach(({ card, input }, i) => {
        input.checked = names.includes(ARENAS[i].name);
        input.ariaDisabled = String(!this.host);
        card.classList.toggle('skipped', !plays.includes(i));
      });
      note.textContent = arenaNote(this.size, names);
    } };
  }
}
