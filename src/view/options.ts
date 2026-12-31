import { ARENAS, arenasFor, fits, layouts } from '../sim/arenas.ts';
import type { Arena, ArenaName } from '../sim/arenas.ts';
import { cleanRules, DEADLY, FUN, FUN_IDS } from '../sim/rules.ts';
import type { Options } from '../sim/rules.ts';
import { arenaName, arenaText, fitting, language, percent, t } from '../words/words.ts';
import type { Plain } from '../words/words.ts';
import { PICTURES } from './choices.ts';
import { bigEyes } from './draw.ts';
import { button, draw, make } from './hud.ts';
import { modeOf, MODES, withMode } from './modes.ts';
import type { Mode } from './modes.ts';
import { photoFile } from './photos.ts';
import { symbol } from './symbols.ts';
import type { SymbolId } from './symbols.ts';
import { arm, hand, LOOKS, scene, who } from './who.ts';
import type { Look } from './who.ts';

type Key = keyof Options;
type Value = Options[Key];
/** A choice without a value gives the setting back to the game, which then picks what fits. hint: words for whoever points at it. */
type Choice = [Value, Plain | `${number}`, Plain?];
interface Setting { sign: SymbolId; label: Plain; hint?: Plain; choices?: Choice[]; range?: [min: number, max: number, step: number]; count?: [min: number, max: number] }

/** What people change often, always on the screen. choices: buttons, range: a slider in percent, count: a number with - and +. */
const OFTEN = {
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
const ROWS: (keyof typeof OFTEN)[][] = [['rounds', 'fights', 'bots'], ['fun'], ['quality', 'startCards', 'cardsForAll'], ['arenas']];
/** In the drawer. Extremes belong to the fun modifiers. The type-check names a setting that is in neither of the two. */
const FINE: Record<Exclude<Key, keyof typeof OFTEN>, Setting> = {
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
type Entry = Setting & { key: Key };
const listed = (all: object): Entry[] => Object.entries(all).map(([key, setting]) => ({ key, ...setting }));
const LIST = listed({ ...OFTEN, ...FINE });

const calm = (a: Arena): boolean => layouts(a).every((l) => !l.belts && !l.zones && !l.sheets && !l.boxes.some((b) => b.move || b.glass || b.ice || b.bouncy));
const namesOf = (test: (a: Arena) => boolean): string[] => ARENAS.filter(test).map((a) => a.name);
/** Groups of arenas to choose with one click. photo: the arena that stands for them. */
const ARENA_SETS: { name: Plain; text: Plain; photo: ArenaName; arenas?: string[] }[] = [
  { name: 'All', text: 'Everything that fits your teams', photo: 'The Cat' },
  { name: 'Calm', text: 'Nothing moves, breaks or slips', photo: 'Crossing', arenas: namesOf(calm) },
  { name: 'Wild', text: 'Belts, glass, ice, jelly, light air, sheets and platforms that move', photo: 'Pinball', arenas: namesOf((a) => !calm(a)) },
];

/** The addresses of all photos. The pictures themselves are loaded when they come on the screen. */
const PHOTOS = import.meta.glob<string>('../photos/*.webp', { eager: true, query: '?url', import: 'default' });
/** The photo of an arena, or only its colour while there is none. */
function photo(arena: Arena): HTMLElement {
  const box = make('span', 'photo'), src = PHOTOS[`../photos/${photoFile(arena.name)}`];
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
const setOf = (names: string[]): number => ARENA_SETS.findIndex((s) => same(s.arenas ?? [], names));
const NORMAL = cleanRules({});
/** Which of the choices is on. */
const chosen = (e: Entry, v: Value): number => (e.choices ?? []).findIndex(([c], i, all) => (v === undefined ? c === undefined || same(c, NORMAL[e.key]) : same(c, v) || (e.key === 'fun' && (v as string[]).length > 1 && i === all.length - 1)));

/** The value of an option in one or two words. */
function valueOf(e: Entry, v: Value): string {
  if (e.key === 'arenas') {
    const names = (v ?? []) as string[], set = ARENA_SETS[setOf(names)];
    return set ? t(set.name) : names.length === 1 ? arenaName(names[0]) : t('{n} of {all}', { n: names.length, all: ARENAS.length });
  }
  const choice = e.choices?.[chosen(e, v)], n = v ?? NORMAL[e.key];
  return e.range ? percent(Number(n)) : !choice ? String(n) : e.sign === 'clock' && choice[0] ? t('{n} s', { n: Number(n) }) : t(choice[1]);
const ONE: Partial<Record<Key, Plain>> = { rounds: 'round to win', fights: 'fight a round', startCards: 'starting card', arenas: 'arena' };
/** The words of an option beside its value. */
const wordsOf = (e: Entry, v: Value): string => t(((Array.isArray(v) ? v.length : v) === 1 && ONE[e.key]) || e.label);
}
const changed = (o: Options): Entry[] => LIST.filter((e) => o[e.key] !== undefined);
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
function arenaNote(size: number, chosen: string[]): string {
  const from = chosen.length || ARENAS.length, play = arenasFor(size, chosen), teams = `${size}v${size}`;
  if (!fits(ARENAS[play[0]], size)) return t('Not made for {teams}, but you can play there.', { teams });
  return play.length === from ? '' : t('{n} of {all} fit {teams}. The rest is left out.', { n: play.length, all: from, teams });
}

/** What the creature of a mode wears when it is as large as the screen. Its eyes are smaller there than on the small one, so things in front of an eye get another size. */
const WORN: Partial<Record<keyof typeof LOOKS, string>> = { Quick: 'translate(196 527) scale(3.72)', Hockey: 'translate(196 527) scale(3.72)', Sniper: 'translate(192 512) scale(1.92)' };

/** For no limit, which is a long word in every language. */
const ENDLESS = '<svg viewBox="0 0 34 18" aria-hidden="true"><path d="M17 9C12 2 3 1 3 9s9 7 14 0 14-8 14 0-9 7-14 0z" fill="none" stroke="currentColor" stroke-width="4.4"/></svg>';

interface Row { entry: Entry; box: HTMLFieldSetElement; show: (v: Value) => void; was: string }

/**
 * All options of a match on one paper, which the creature of the mode holds. What is rarely changed is in a drawer, and the arenas have
 * a wall of photos. Everybody can read it, only the host can change something.
 */
export class OptionsPanel {
  private rows: Row[] = [];
  private presets: HTMLButtonElement[] = [];
  private options: Options = {};
  private size = 1; // players in the larger team
  private host = false;
  private drawn = '';
  private keeper = make('div', 'keeper');
  private sheet = make('div', 'sheet');
  private drawer = make('div', 'drawer');
  private wall = make('section', 'wall');
  private more = make('button') as HTMLButtonElement;
  private pick = make('button') as HTMLButtonElement;
  private change: (o: Options) => void;
  private box: HTMLElement;
  private modes: HTMLElement;

  constructor(box: HTMLElement, modes: HTMLElement, change: (o: Options) => void) {
    this.change = change;
    this.box = box;
    this.modes = modes;
    this.build();
  }

  /** Again when the language has changed, and then `update`. */
  build(): void {
    const { box, modes } = this;
    this.rows = [];
    this.presets = [];
    this.drawn = '';
    modes.replaceChildren();
    for (const p of MODES) {
      const b = button('mode', `<b>${t(p.name)}</b>`, () => this.change(withMode(p, this.options)));
      b.title = t(p.text);
      modes.append(b);
      this.presets.push(b);
    }
    const mouth = (name: string, close: () => void): HTMLElement => button('mouth', `<span style="font-size:${fitting('OK')}em">${t('OK')}</span>`, close, name);
    const often = listed(OFTEN), group = (e: Entry): HTMLElement => this.group(e);
    this.sheet = make('div', 'sheet', '', ...ROWS.map((keys) => make('div', 'optionRow', '', ...keys.map((k) => group(often.find((e) => e.key === k)!)))));
    this.more = button('handle', '', () => this.pull(!!this.drawer.hidden));
    this.drawer = make('div', 'drawer', '', ...listed(FINE).map(group));
    this.wall = this.photos(mouth(t('Done with the arenas'), () => this.closeChoices()));
    this.keeper = make('div', 'keeper');
    box.replaceChildren(make('div', 'stage', '', this.keeper, this.sheet, draw('div', 'arm', ''), this.more, this.drawer, mouth(t('Done with the options'), () => box.dispatchEvent(new Event('close')))), this.wall);
    this.pull(false);
    this.hang(false);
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
    const mode = modeOf(o);
    this.presets.forEach((b, i) => {
      const on = MODES[i] === mode;
      b.querySelector('svg')?.remove();
      b.insertAdjacentHTML('afterbegin', who(MODES[i].name, on));
      b.setAttribute('aria-pressed', String(on));
    });
    this.keep(mode);
    this.box.classList.toggle('reads', !host);
    for (const row of this.rows) {
      const { entry, box, show } = row, v = o[entry.key], value = valueOf(entry, v), text = `${t(entry.label)}: ${value}`;
      box.classList.toggle('new', v !== undefined);
      box.setAttribute('aria-label', v === undefined ? text : t('{what}, changed', { what: text }));
      box.disabled = !host && entry.key !== 'arenas'; // guests go through the arenas with the keys too, to read about them
      // Only what is different, or a slider would jump back while somebody drags it.
      const is = JSON.stringify([v, host, entry.key === 'arenas' && size]);
      if (is !== row.was) { row.was = is; show(v); }
    }
    const fine = changed(o).filter((e) => e.key in FINE), words = fine.length ? fine.map((e) => `${t(e.label)} ${valueOf(e, o[e.key])}`) : Object.values(FINE).map((e) => t(e.label)), most = fine.length ? 2 : 3;
    this.more.classList.toggle('new', fine.length > 0);
    this.more.replaceChildren(draw('span', 'open', symbol('sliders') + symbol('cross')), make('b', '', t('{n} more', { n: Object.keys(FINE).length })), make('small', '', words.slice(0, most).join(', ') + (words.length > most ? '...' : '')));
  }

  /** Closes the wall of photos or the drawer. False when neither was open. */
  closeChoices(): boolean {
    const open = !this.wall.hidden ? this.pick : !this.drawer.hidden ? this.more : null;
    this.hang(false);
    this.pull(false);
    open?.focus();
    return !!open;
  }

  /** Opens or closes the drawer. What lies under it cannot be reached. */
  private pull(on: boolean): void {
    this.drawer.hidden = !on;
    this.more.setAttribute('aria-expanded', String(on));
    [...this.sheet.children].forEach((row, i) => { (row as HTMLElement).inert = on && i > 1; });
  }

  /** Opens or closes the wall of photos. */
  private hang(on: boolean): void {
    this.wall.hidden = !on;
    if (!on) return;
    this.sortWall();
    (this.wall.querySelector<HTMLElement>('.sets :checked') ?? this.wall.querySelector<HTMLElement>('.photos :checked') ?? this.wall.querySelector<HTMLElement>('.sets input'))!.focus();
  }

  /** The creature that holds the paper. */
  private keep(mode: Mode | null): void {
    const id = mode?.name ?? 'own', name = t(mode?.name ?? 'Own rules'), look: Look = LOOKS[id], [skin, dark] = look.skin;
    if (this.keeper.dataset.mode === id) return; // or the flames begin again
    this.keeper.dataset.mode = id;
    this.box.style.setProperty('--back', dark);
    this.keeper.innerHTML = scene('', `${look.under ? `<g transform="translate(196 560) scale(3.35)"><g class="flames">${look.under}</g></g>` : ''}<circle cx="196" cy="590" r="372" fill="${dark}"/><clipPath id="keeperBall"><circle cx="196" cy="590" r="372"/></clipPath><circle cx="183" cy="573" r="372" fill="${skin}" clip-path="url(#keeperBall)"/>`)
      + `<div class="look">${bigEyes(dark, 17, [0.9, -0.3])}</div>${WORN[id] ? scene('', `<g transform="${WORN[id]}">${look.over}</g>`) : ''}`;
    const title = make('h2', name.length > 8 ? 'long' : '', name);
    this.keeper.append(title);
    this.box.querySelector('.arm')!.innerHTML = scene('', arm('M270 820C330 850 396 810 388 700', look.skin, 44) + hand(372, 655, look.skin, 0, 1.05));
  }

  private set(key: Key, v: Value): void {
    const row = this.rows.find((r) => r.entry.key === key)!;
    if (!this.host) { row.show(this.options[key]); return; }
    row.was = this.drawn = ''; // the field can show something that was corrected
    const { [key]: _, ...rest } = this.options;
    this.change(v === undefined ? rest : { ...rest, [key]: v });
  }

  /** One option: a symbol with words, and below it what can be chosen. */
  private group(entry: Entry): HTMLElement {
    const { key, sign, label } = entry, words = make('small', 'optionHint'), box = make('fieldset', `option ${key}`) as HTMLFieldSetElement, value = make('b');
    const { inside, show } = entry.count ? this.counter(entry, entry.count) : entry.range ? this.slider(entry, entry.range, value) : key === 'arenas' ? this.arenas() : this.buttons(entry, value);
    box.id = `set-${key}`;
    box.append(draw('div', 'optionLabel', symbol(sign), make('span', '', t(label)), make('i'), value, words), ...inside);
    // The words of a choice come when somebody points at it or reaches it with the keyboard.
    const say = (e: Event): void => { words.textContent = (e.target as Element).closest<HTMLElement>('[data-hint]')?.dataset.hint ?? (entry.hint ? t(entry.hint) : ''); };
    box.onmouseover = say;
    box.addEventListener('focusin', say);
    box.onmouseleave = () => { words.textContent = ''; };
    box.addEventListener('focusout', () => { words.textContent = ''; });
    this.rows.push({ entry, box, show, was: '' });
    return box;
  }

  private counter({ key, label }: Entry, [min, max]: [number, number]): { inside: HTMLElement[]; show: (v: Value) => void } {
    const input = document.createElement('input');
    Object.assign(input, { type: 'number', min, max, step: 1, id: `opt-${key}` });
    input.setAttribute('aria-label', t(label));
    const go = (v: number): void => this.set(key, Math.max(min, Math.min(max, Math.floor(v) || min)));
    const step = (sign: string, name: string, by: number): HTMLElement => button('', sign, () => go(Number(input.value) + by), name);
    input.onchange = () => go(Number(input.value));
    return { inside: [make('div', 'count', '', step('-', t('Fewer'), -1), input, step('+', t('More'), 1))], show: (v) => { input.value = String(v ?? NORMAL[key]); input.classList.toggle('long', input.value.length > 2); } };
  }

  private slider({ key, label }: Entry, [min, max, step]: [number, number, number], value: HTMLElement): { inside: HTMLElement[]; show: (v: Value) => void } {
    const input = document.createElement('input');
    Object.assign(input, { type: 'range', min, max, step, id: `opt-${key}` });
    input.setAttribute('aria-label', t(label));
    const show = (v: number): void => {
      value.textContent = percent(v);
      input.ariaValueText = percent(v);
      input.style.setProperty('--v', `${(100 * (v - min)) / (max - min)}%`);
    };
    input.oninput = () => show(Number(input.value));
    input.onchange = () => this.set(key, Number(input.value));
    return { inside: [input], show: (v) => { input.value = String(v ?? NORMAL[key]); show(Number(v ?? NORMAL[key])); } };
  }

  /** A row of choices, of which one is on. face: what is above the words. */
  private radios(name: string, list: { text: string; hint?: string; face?: Node; run: () => void }[]): { box: HTMLElement; inputs: HTMLInputElement[] } {
    const box = make('div', 'choices'), inputs = list.map(({ text, hint, face, run }, i) => {
      const label = make('label'), input = document.createElement('input');
      Object.assign(input, { type: 'radio', name, id: `${name}-${i}` });
      input.onchange = run;
      if (hint) { label.dataset.hint = hint; input.setAttribute('aria-description', hint); }
      label.append(input, ...(face ? [face] : []), text === t('No limit') ? draw('span', 'called', ENDLESS, make('span', 'hush', text)) : make('span', 'called', text));
      box.append(label);
      return input;
    });
    box.role = 'radiogroup';
    return { box, inputs };
  }

  private buttons(entry: Entry, value: HTMLElement): { inside: HTMLElement[]; show: (v: Value) => void } {
    const { key } = entry, drawing = PICTURES[key], { box, inputs } = this.radios(`opt-${key}`, (entry.choices ?? []).map((c) => ({ text: t(c[1]), hint: c[2] && t(c[2]), face: drawing && make('span', 'choiceFace'), run: () => this.set(key, c[0]) })));
    box.setAttribute('aria-label', t(entry.label));
    box.classList.toggle('pictures', !!drawing);
    return { inside: [box], show: (v) => {
      const at = chosen(entry, v);
      value.textContent = at < 0 ? valueOf(entry, v) : ''; // something that an older version has saved
      inputs.forEach((input, i) => { input.checked = i === at; if (drawing) input.nextElementSibling!.innerHTML = drawing(i, i === at); });
    } };
  }

  private sets(name: string, faces: boolean): { box: HTMLElement; inputs: HTMLInputElement[] } {
    const sets = this.radios(name, ARENA_SETS.map(({ name, text, photo: of, arenas }) => ({ text: t(name), hint: t(text), face: faces ? photo(ARENAS.find((a) => a.name === of)!) : undefined, run: () => this.set('arenas', arenas) })));
    sets.box.setAttribute('aria-label', t('arenas'));
    return sets;
  }

  private arenas(): { inside: HTMLElement[]; show: (v: Value) => void } {
    const { box, inputs } = this.sets('opt-arenas', true), note = make('p', 'note'), { pick } = this;
    box.classList.add('pictures');
    pick.type = 'button';
    pick.id = 'pickArenas';
    pick.onclick = () => this.hang(true);
    return { inside: [make('div', 'shelf', '', box, pick, note)], show: (v) => {
      const names = (v ?? []) as string[], at = setOf(names), plays = arenasFor(this.size, names).map((i) => ARENAS[i].name);
      inputs.forEach((input, i) => { input.checked = i === at; });
      // One that is played stands for all of it, if possible one that does not stand for a group.
      const one = plays.find((n) => !ARENA_SETS.some((s) => s.photo === n)) ?? plays[0], face = at < 0 ? photo(ARENAS.find((a) => a.name === one)!) : make('span', 'photo all', String(ARENAS.length));
      pick.className = at < 0 ? 'on' : '';
      const words = at < 0 ? valueOf(LIST.find((e) => e.key === 'arenas')!, v) : t('Pick them');
      pick.replaceChildren(face, make('span', words.length > 12 ? 'called long' : 'called', words));
      note.textContent = arenaNote(this.size, names);
      this.showWall(names);
    } };
  }

  private showWall: (names: string[]) => void = () => {};
  private sortWall: () => void = () => {};
  /** All arenas as photos, first those that are made for the teams. */
  private photos(ok: HTMLElement): HTMLElement {
    const list = make('div', 'photos'), own = make('b', 'picked'), note = make('p', 'note'), words = make('p', 'words'), rest = make('p', 'rest'), { box, inputs: sets } = this.sets('wall-arenas', false);
    const cards = ARENAS.map((arena, i) => {
      const { name, text, fits: [least, most] } = arena, card = make('label'), input = document.createElement('input');
      const about = t('{name}, {least} to {most}: {text}', { name: arenaName(name), least: `${least}v${least}`, most: `${most}v${most}`, text: arenaText({ name, text }) });
      Object.assign(input, { type: 'checkbox', id: `arena-${i}` });
      input.setAttribute('aria-description', about);
      input.onchange = () => {
        const names = ARENAS.map((a) => a.name).filter((_, k) => cards[k].input.checked);
        this.set('arenas', names.length && names.length < ARENAS.length ? names : undefined);
      };
      // The words of an arena come when somebody points at it.
      card.onmouseenter = () => { words.textContent = about; };
      input.onfocus = () => { words.textContent = about; reach(input); };
      card.append(input, photo(arena), make('span', arenaName(name).length > 16 ? 'called long' : 'called', arenaName(name)));
      return { arena, name: arenaName(name), card, input };
    });
    const byName = [...cards].sort((a, b) => a.name.localeCompare(b.name, language()));
    let inputs: HTMLInputElement[] = [], size = 0;
    // The Tab key goes to one photo and then on to the next button. The arrows go from photo to photo.
    const reach = (to: HTMLInputElement): void => { for (const x of inputs) x.tabIndex = x === to ? 0 : -1; };
    list.onkeydown = (e) => {
      const at = inputs.indexOf(e.target as HTMLInputElement), here = (e.target as HTMLElement).getBoundingClientRect().left;
      const next = { ArrowLeft: inputs[at - 1], ArrowRight: inputs[at + 1], Home: inputs[0], End: inputs.at(-1),
        // The next one in this column. The last row of a group can be shorter.
        ArrowUp: inputs.slice(0, Math.max(0, at)).reverse().find((x) => Math.abs(x.getBoundingClientRect().left - here) < 20), ArrowDown: inputs.slice(at + 1).find((x) => Math.abs(x.getBoundingClientRect().left - here) < 20) }[e.key];
      if (at < 0 || !next) return;
      e.preventDefault();
      next.focus();
    };
    // Only when the wall opens or a group is chosen, never under the mouse of somebody because a friend has come.
    this.sortWall = () => {
      size = this.size;
      const [fit, others] = [true, false].map((yes) => byName.filter((c) => fits(c.arena, size) === yes));
      list.replaceChildren(...fit.map((c) => c.card), ...(others.length ? [rest, ...others.map((c) => c.card)] : []));
      inputs = [...fit, ...others].map((c) => c.input);
      reach(inputs[0]);
      this.showWall((this.options.arenas ?? []) as string[]);
    };
    box.addEventListener('change', () => this.sortWall());
    this.showWall = (names) => {
      const set = setOf(names);
      rest.textContent = size === this.size ? t('Not made for {teams}', { teams: `${size}v${size}` }) : ''; // no longer true for what is above and below it
      sets.forEach((input, i) => { input.checked = i === set; });
      own.textContent = set < 0 ? t('Picked: {n}', { n: names.length }) : '';
      cards.forEach(({ card, input }, i) => {
        input.checked = names.includes(ARENAS[i].name);
        input.ariaDisabled = String(!this.host);
        card.classList.toggle('unfit', !fits(ARENAS[i], this.size));
      });
      note.textContent = arenaNote(this.size, names);
    };
    const say = (e: Event): void => { words.textContent = (e.target as Element).closest<HTMLElement>('[data-hint]')?.dataset.hint ?? ''; };
    box.onmouseover = say;
    box.addEventListener('focusin', say);
    const wall = make('section', 'wall', '', make('div', 'sets', '', box, own, note), list, words, ok);
    wall.setAttribute('aria-label', t('arenas'));
    return wall;
  }
}
