import { ARENAS, arenasFor, fits } from '../sim/arenas.ts';
import type { Arena } from '../sim/arenas.ts';
import { cleanRules, DEADLY, FUN, FUN_IDS, NOT_BUILT } from '../sim/rules.ts';
import type { FunId, Options } from '../sim/rules.ts';
import { make } from './hud.ts';

type Key = keyof Options;
type Value = Options[Key];
/** A choice without a value gives the setting back to the game, which then picks what fits. */
type Choice = [Value, string];
interface Entry { key: Key; label: string; hint?: string; basic?: boolean; choices?: Choice[]; range?: [min: number, max: number, step: number]; count?: [min: number, max: number] }

const YES: Choice[] = [[undefined, 'Off'], [true, 'On']];
const percent = (x: number): string => `${x}%`;
/** An option on the screen. below: more of it over the whole width. */
interface Field { box: HTMLElement; show: (v: Value) => void; below?: HTMLElement }
/** All options in the order they are shown. choices: buttons, range: a slider in percent, count: a number with - and +. */
const LIST: Entry[] = [
  { key: 'rounds', label: 'Rounds to win', basic: true, count: [1, 999] },
  { key: 'fights', label: 'Fights per round', basic: true, choices: [[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']] },
  { key: 'bots', label: 'Bots', basic: true, choices: [[0, 'Easy'], [1, 'Normal'], [2, 'Hard']] },
  { key: 'fun', label: 'Fun', basic: true, choices: [[undefined, 'None'], ...FUN_IDS.map((id): Choice => [[id], FUN[id].name]), [FUN_IDS, 'Surprise']] },
  { key: 'arenas', label: 'Arenas', basic: true },
  { key: 'friendlyFire', label: 'Friendly fire', hint: 'Shots hurt teammates too', choices: YES },
  { key: 'dash', label: 'Dash', hint: 'Shift for a quick jump to the side', choices: YES },
  { key: 'help', label: 'Help the smaller team', hint: 'It gets more health', choices: [[false, 'Off'], [undefined, 'On']] },
  { key: 'health', label: 'Health', range: [50, 300, 25] },
  { key: 'damage', label: 'Damage', range: [50, 200, 25] },
  { key: 'bulletSpeed', label: 'Bullet speed', range: [50, 200, 25] },
  { key: 'speed', label: 'Running speed', range: [70, 150, 10] },
  { key: 'gravity', label: 'Gravity', range: [40, 120, 10] },
  { key: 'fallDamage', label: 'Falling off costs', choices: [[0, '0'], [15, '15'], [30, '30'], [50, '50'], [DEADLY, 'Everything']] },
  { key: 'startCards', label: 'Starting cards', hint: 'Picked before the first fight', choices: [[0, '0'], [1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']] },
  { key: 'cardsForAll', label: 'Who gets cards', choices: [[undefined, 'Losers'], [true, 'Everybody']] },
  { key: 'luck', label: 'Card luck', hint: 'Better cards more often', choices: [[0, 'Normal'], [1, 'High'], [2, 'Wild']] },
  { key: 'tiers', label: 'Which cards', choices: [[undefined, 'All'], [['common'], 'Simple'], [['common', 'rare', 'epic'], 'No legendaries'], [['epic', 'legendary'], 'Only the best']] },
  { key: 'pickTime', label: 'Time to pick', hint: 'Auto: 20 s, alone no limit', choices: [[undefined, 'Auto'], [10, '10 s'], [20, '20 s'], [30, '30 s'], [0, 'No limit']] },
  { key: 'timeLimit', label: 'Time limit per fight', hint: 'Then the field rises. Auto: 180 s, in teams 90 s', choices: [[undefined, 'Auto'], [0, 'Off'], [60, '60 s'], [90, '90 s'], [120, '120 s'], [180, '180 s']] },
];
const SHOWN = LIST.filter((e) => !NOT_BUILT.includes(e.key));

const PRESETS: { name: string; text: string; color: string; options: Options }[] = [
  { name: 'Classic', text: 'The normal game', color: '#ff8a3c', options: {} },
  { name: 'Quick', text: 'Over in two minutes', color: '#ffd83d', options: { rounds: 3, fights: 1 } },
  { name: 'Moon', text: 'Long, slow jumps', color: '#d8ceff', options: { fun: ['moon'], startCards: 1 } },
  { name: 'Sniper', text: 'One hit is enough', color: '#5dff8f', options: { health: 50, damage: 200, bulletSpeed: 200 } },
  { name: 'Hockey', text: 'Ice, and falling off is the end', color: '#8ff0ff', options: { fun: ['ice'], speed: 130, fallDamage: DEADLY } },
  { name: 'Chaos', text: 'Another surprise every round', color: '#ff5dc8', options: { fun: FUN_IDS, startCards: 3, cardsForAll: true, luck: 2 } },
];

const calm = (a: Arena): boolean => !a.belts && !a.zones && !a.boxes.some((b) => b.move || b.glass);
const namesOf = (test: (a: Arena) => boolean): string[] => ARENAS.filter(test).map((a) => a.name);
/** Groups of arenas to choose with one click. */
const ARENA_SETS: { name: string; text: string; arenas?: string[] }[] = [
  { name: 'All', text: 'Everything that fits your teams' },
  { name: 'Small', text: 'Made for one or two players a side', arenas: namesOf((a) => a.fits[1] <= 2) },
  { name: 'Large', text: 'Made for up to four players a side', arenas: namesOf((a) => a.fits[1] === 4) },
  { name: 'Calm', text: 'Nothing moves or breaks', arenas: namesOf(calm) },
  { name: 'Wild', text: 'Belts, glass, light air and platforms that move', arenas: namesOf((a) => !calm(a)) },
];

const same = (a: unknown, b: unknown): boolean => String(a) === String(b);
const NORMAL = cleanRules({});
/** Only what is shown, because what is not built yet is not kept either. */
const shown = (o: Options): Options => Object.fromEntries(Object.entries(o).filter(([k]) => SHOWN.some((e) => e.key === k)));
const presetOf = (o: Options): string | null => PRESETS.find((p) => same(JSON.stringify(sorted(shown(p.options))), JSON.stringify(sorted(o))))?.name ?? null;
const sorted = (o: Options): [string, unknown][] => Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1));

function textOf({ key, label, choices, range }: Entry, v: Value): string {
  if (key === 'fun') return (v as FunId[]).length > 1 ? 'A surprise every round' : FUN[(v as FunId[])[0]].name;
  if (key === 'arenas') {
    const names = v as string[], set = ARENA_SETS.find((s) => same(s.arenas, names));
    return set ? `${set.name} arenas` : names.length < 4 ? `Only ${names.join(', ')}` : `${names.length} of ${ARENAS.length} arenas`;
  }
  if (key === 'rounds') return `First to ${v}`;
  if (key === 'fights') return `${v} fight${v === 1 ? '' : 's'} per round`;
  return `${label}: ${range ? percent(v as number) : choices?.find((c) => same(c[0], v))?.[1] ?? v}`;
}
/** What differs from the normal game, in short words. */
export const describe = (o: Options): string[] => SHOWN.filter((e) => o[e.key] !== undefined).map((e) => textOf(e, o[e.key]));
/** The same in one line, for people who only want to know what they are about to play. */
export function summary(o: Options): string {
  const name = presetOf(o);
  return name ? `${name}: ${PRESETS.find((p) => p.name === name)!.text.toLowerCase()}` : describe(o).join(' | ');
}
/** Names of the options that are different, for a note to the guests. */
export const changes = (a: Options, b: Options): string[] => SHOWN.filter((e) => !same(a[e.key], b[e.key])).map((e) => e.label);

/** What the chosen arenas mean for teams of this size. */
function arenaNote(size: number, chosen: string[]): string {
  const from = chosen.length || ARENAS.length, play = arenasFor(size, chosen), who = size === 1 ? 'one against one' : `teams of ${size}`;
  if (!fits(ARENAS[play[0]], size)) return `${from === 1 ? 'It is' : 'They are'} not made for ${who}, but you can play ${from === 1 ? 'it' : 'them'}.`;
  const turns = play.length === 1 ? `You always play in ${ARENAS[play[0]].name}.` : 'They take turns.';
  return play.length === from ? `${from === 1 ? 'It fits' : `All ${from} fit`} ${who}. ${turns}` : `${play.length} of ${from} fit ${who}. ${turns} The rest is left out.`;
}

/** The list of options. Everybody can read it, only the host can change something. */
export class OptionsPanel {
  private fields: HTMLFieldSetElement;
  private rows: { entry: Entry; row: HTMLElement; show: (v: Value) => void }[] = [];
  private presets: HTMLElement[] = [];
  private more: HTMLDetailsElement;
  private title: HTMLElement;
  private options: Options = {};
  private size = 1; // players in the larger team
  private drawn = '';
  private change: (o: Options) => void;

  constructor(box: HTMLElement, change: (o: Options) => void) {
    this.change = change;
    this.fields = document.createElement('fieldset');
    this.title = make('h3', '', 'Options');
    const presets = make('div', 'presets');
    for (const p of PRESETS) {
      const b = make('button', 'preset', p.name) as HTMLButtonElement;
      b.type = 'button';
      b.title = p.text;
      b.style.setProperty('--c', p.color);
      b.onclick = () => this.change(p.options);
      presets.append(b);
      this.presets.push(b);
    }
    this.more = document.createElement('details');
    this.more.append(make('summary', '', 'More options'));
    this.fields.append(presets);
    for (const entry of SHOWN) (entry.basic ? this.fields : this.more).append(this.row(entry));
    this.fields.append(this.more);
    box.replaceChildren(this.title, this.fields);
  }

  /** host: whether the person here may change something. size: players in the larger team. */
  update(o: Options, host: boolean, size: number): void {
    // The list of players arrives all the time. It must not take away what somebody is typing or dragging right now.
    const now = JSON.stringify([o, host, size]);
    if (now === this.drawn) return;
    this.drawn = now;
    this.options = o;
    this.size = size;
    this.fields.disabled = !host;
    this.title.textContent = host ? 'Options' : 'Options, chosen by the host';
    const name = presetOf(o);
    this.presets.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === name)));
    for (const { entry, row, show } of this.rows) {
      row.classList.toggle('changed', o[entry.key] !== undefined);
      show(o[entry.key]);
    }
    const hidden = SHOWN.filter((e) => !e.basic && o[e.key] !== undefined).length;
    this.more.firstElementChild!.textContent = `More options${hidden ? ` (${hidden} changed)` : ''}`;
  }

  private set(key: Key, v: Value): void {
    this.drawn = ''; // the field can show something that was corrected
    const { [key]: _, ...rest } = this.options;
    this.change(v === undefined ? rest : { ...rest, [key]: v });
  }

  private row(entry: Entry): HTMLElement {
    const { key, label, hint } = entry, row = make('div', 'option'), name = make('span', 'label', label), reset = make('button', 'reset', 'reset') as HTMLButtonElement;
    name.id = `label-${key}`;
    if (hint) name.append(make('small', '', hint));
    reset.type = 'button';
    reset.title = `Back to normal: ${label}`;
    reset.onclick = () => this.set(key, undefined);
    const { box, show, below }: Field = entry.range ? this.slider(entry, entry.range) : entry.count ? this.counter(entry, entry.count) : key === 'arenas' ? this.arenas() : this.buttons(entry);
    box.setAttribute('aria-labelledby', name.id);
    row.append(name, box, reset);
    if (below) row.append(below);
    this.rows.push({ entry, row, show });
    return row;
  }

  private slider({ key }: Entry, [min, max, step]: [number, number, number]): Field {
    const box = make('div', 'slide'), input = document.createElement('input'), out = make('output');
    Object.assign(input, { type: 'range', min, max, step, id: `opt-${key}` });
    input.setAttribute('aria-labelledby', `label-${key}`);
    // While it is dragged only the number changes. The guests hear about it at the end.
    input.oninput = () => { out.textContent = percent(Number(input.value)); };
    input.onchange = () => this.set(key, Number(input.value));
    box.append(input, out);
    return { box, show: (v) => { input.value = String(v ?? 100); out.textContent = percent(Number(v ?? 100)); } };
  }

  private counter({ key }: Entry, [min, max]: [number, number]): Field {
    const box = make('div', 'count'), input = document.createElement('input');
    Object.assign(input, { type: 'number', min, max, step: 1, id: `opt-${key}` });
    input.setAttribute('aria-labelledby', `label-${key}`);
    const go = (v: number): void => this.set(key, Math.max(min, Math.min(max, Math.floor(v) || min)));
    const button = (text: string, name: string, by: number): HTMLElement => {
      const b = make('button', '', text) as HTMLButtonElement;
      b.type = 'button';
      b.setAttribute('aria-label', name);
      b.onclick = () => go(Number(input.value) + by);
      return b;
    };
    input.onchange = () => go(Number(input.value));
    box.append(button('-', 'Fewer', -1), input, button('+', 'More', 1));
    return { box, show: (v) => { input.value = String(v ?? NORMAL[key]); } };
  }

  private buttons({ key, choices = [] }: Entry): Field {
    const box = make('div', 'choices'), inputs = choices.map(([value, text], i) => {
      const label = make('label'), input = document.createElement('input');
      Object.assign(input, { type: 'radio', name: `opt-${key}`, id: `opt-${key}-${i}` });
      input.onchange = () => this.set(key, value);
      label.append(input, make('span', '', text));
      if (key === 'fun') label.title = Array.isArray(value) ? (value.length > 1 ? 'Another one every round' : FUN[value[0] as FunId].text) : '';
      box.append(label);
      return input;
    });
    box.role = 'radiogroup';
    return { box, show: (v) => {
      const at = choices.findIndex(([c]) => (v === undefined ? c === undefined || same(c, NORMAL[key]) : same(c, v)));
      inputs.forEach((input, i) => { input.checked = i === at; });
    } };
  }

  private arenas(): Field {
    const box = make('div', 'choices'), note = make('small', 'note'), below = document.createElement('details'), list = make('div', 'arenaList');
    const sets = ARENA_SETS.map(({ name, text, arenas }, i) => {
      const label = make('label'), input = document.createElement('input');
      Object.assign(input, { type: 'radio', name: 'opt-arenas', id: `opt-arenas-${i}` });
      input.onchange = () => this.set('arenas', arenas);
      label.title = text;
      label.append(input, make('span', '', name));
      box.append(label);
      return input;
    });
    box.append(note);
    box.role = 'radiogroup';
    const cards = ARENAS.map(({ name, text, fits: [least, most], palette }, i) => {
      const card = make('label'), input = document.createElement('input'), title = make('b', '', name), teams = make('small', '', `${least}v${least} to ${most}v${most}`);
      Object.assign(input, { type: 'checkbox', id: `arena-${i}` });
      input.onchange = () => {
        const chosen = ARENAS.map((a) => a.name).filter((_, k) => cards[k].input.checked);
        this.set('arenas', chosen.length && chosen.length < ARENAS.length ? chosen : undefined);
      };
      card.style.setProperty('--c', palette.glow);
      title.append(teams);
      card.append(input, title, make('span', '', text));
      list.append(card);
      return { card, input };
    });
    below.append(make('summary', '', 'Choose arenas one by one'), list);
    return { box, below, show: (v) => {
      const chosen = (v ?? []) as string[], plays = arenasFor(this.size, chosen);
      sets.forEach((input, i) => { input.checked = same(ARENA_SETS[i].arenas ?? [], chosen); });
      cards.forEach(({ card, input }, i) => {
        input.checked = chosen.includes(ARENAS[i].name);
        card.classList.toggle('out', !fits(ARENAS[i], this.size));
        card.classList.toggle('skipped', !plays.includes(i));
      });
      note.textContent = arenaNote(this.size, chosen);
    } };
  }
}
