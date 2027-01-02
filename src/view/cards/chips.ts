import { LAST_WORD } from '../../sim/cards/cards.ts';
import type { Card, Stats } from '../../sim/cards/cards.ts';
import { GUN, POWER } from '../../sim/config.ts';
import { times } from '../../sim/cards/powers.ts';
import { language, num, percent, t } from '../../words/words.ts';
import type { Plain } from '../../words/words.ts';
import { symbol } from '../symbols.ts';
import type { SymbolId } from '../symbols.ts';

/** One effect of a card as symbols. The form says whether it is good for you, so numbers with % have no sign. */
export interface Chip {
  kind: 'good' | 'bad' | 'flat';
  /** The arrow: when this happens, you get that. */
  when?: SymbolId;
  parts: [SymbolId, string?][];
  /** What it says when somebody points at the card. */
  words: string;
}
type Value = Exclude<keyof Stats, 'fireInterval'>;
const pct = (v: number): string => percent(Math.round(Math.abs(v) * 100));
const sec = (n: number | string): string => t('{n} s', { n });
const meters = (n: number | string): string => t('{n} m', { n });
/** Without the x behind the Turkish thousand, or "140 binx" leaves the screen. */
const by = (n: number | string): string => t('{n}x', { n }).replace('binx', 'bin');
const chip = (kind: Chip['kind'], parts: Chip['parts'], words: string, when?: SymbolId): Chip => ({ kind, parts, words, when });
const good = (parts: Chip['parts'], words: string, when?: SymbolId): Chip => chip('good', parts, words, when);

/** The parts of the receipts, from top to bottom. */
export const PARTS = [['Gun', 'You'], ['Bullets', 'Block']] as const;
/** The short Turkish B is bin, a thousand, but many players would read a billion. */
const short = (v: number): string => { const s = new Intl.NumberFormat(language(), { notation: 'compact', maximumSignificantDigits: 2 }).format(v); return language() === 'tr' ? s.replace('B', 'bin') : s; };
/** Few signs, because every number has only one small place: 0.35, 7.5, 1250, 12K. */
const digits = (v: number): string => (v < 10_000 ? num(Number(v.toFixed(v < 1 ? 2 : v < 100 ? 1 : 0))) : short(v));
export const whole = (v: number): string => (v < 10 ? digits(v) : digits(Math.round(v)));
/** From 1000% on as a factor. */
const share = (v: number): string => (v < 9.995 ? percent(Math.round(v * 100)) : by(v < 1000 ? whole(v) : short(v)));

/** On the receipts, one short line. A value is there when it is a number, counts always (every shot, hit or block) and grows with more cards. */
interface Row { part: (typeof PARTS)[number][number]; sign: SymbolId; words: Plain; say: (v: number) => string }
/** On the tickets: only a number, with words for more and for less, or whole sentences. */
type Ticket = { sign: SymbolId; up: Plain; down?: Plain; unit?: (n: string) => string; chips?: undefined } | { chips: (v: number) => Chip[] };
/** What a value of a player looks like. low: less is better. */
type Look = { low?: true } & Ticket & (Row | { part?: undefined });
/** In the order of the receipts. */
export const VALUES: Record<Value, Look> & { fireInterval: Row & { low: true } } = {
  damage: { part: 'Gun', sign: 'damage', words: 'Damage of a bullet', say: whole, up: 'More damage', down: 'Less damage' },
  fireInterval: { part: 'Gun', sign: 'rate', words: 'Shots per second', say: (v) => digits(1 / v), low: true },
  ammo: { part: 'Gun', sign: 'ammo', words: 'Bullets in the gun', say: whole, up: 'More bullets', down: 'Fewer bullets' },
  reload: { part: 'Gun', sign: 'reload', words: 'Time to reload', say: (v) => sec(digits(v)), up: 'Faster reload', down: 'Slower reload', unit: sec, low: true },
  pellets: { part: 'Gun', sign: 'pellets', words: 'Bullets per shot', say: whole, chips: (v) => [good([['pellets', by(1 + v)]], t('More bullets per shot'))] },
  spread: { part: 'Gun', sign: 'spread', words: 'Width of a shot at 10 m', say: (v) => meters(whole(Math.round(200 * v) / 10)), low: true, chips: () => [chip('bad', [['spread']], t('Less exact'))] },
  maxHp: { part: 'You', sign: 'health', words: 'Health', say: whole, up: 'More health', down: 'Less health' },
  speed: { part: 'You', sign: 'speed', words: 'Running speed', say: share, up: 'Run faster' },
  size: { part: 'You', sign: 'size', words: 'Your size', say: share, up: 'Smaller, harder to hit', down: 'Larger, easier to hit', low: true },
  airJumps: { part: 'You', sign: 'airJump', words: 'Jumps in a row', say: (v) => by(whole(v + 1)), up: 'Jump again in the air' },
  jump: { part: 'You', sign: 'jump', words: 'Jump height', say: share, up: 'Jump higher' },
  field: { part: 'You', sign: 'fall', words: 'Damage of a fall', say: share, up: 'Falling hurts less', low: true },
  bulletSize: { part: 'Bullets', sign: 'bulletSize', words: 'Size of a bullet', say: (v) => share(v / GUN.bulletSize), up: 'Bigger bullets' },
  bulletSpeed: { part: 'Bullets', sign: 'bulletSpeed', words: 'Speed of a bullet', say: (v) => share(v / GUN.bulletSpeed), up: 'Faster bullets', down: 'Slower bullets' },
  knock: { part: 'Bullets', sign: 'push', words: 'Push of a hit', say: share, up: 'Hits push further' },
  bounces: { part: 'Bullets', sign: 'bounces', words: 'Bounces of a bullet', say: whole, up: 'Bullets bounce' },
  pierce: { part: 'Bullets', sign: 'pierce', words: 'Things it goes through', say: whole, chips: (v) => [good([['pierce', `+${num(v)}`]], t('Through cover, thin floors and players')), chip('bad', [['damage', pct(1 - POWER.pierceDamage)]], t('Less damage behind each one'), 'pierce')] },
  blast: { part: 'Bullets', sign: 'blast', words: 'Reach of an explosion', say: (v) => meters(whole(v)), chips: (v) => [good([['blast', meters(v)]], t('Bullets explode')), chip('flat', [['blastJump']], t('Your blast throws you too, and hurts a little'))] },
  lifesteal: { part: 'Bullets', sign: 'onHit', words: 'Healing from your hits', say: share, chips: (v) => [good([['health', pct(v)]], t('Your hits heal you'), 'onHit')] },
  chill: { part: 'Bullets', sign: 'slow', words: 'Your hits slow them', say: (v) => share(1 - times(-POWER.chillSlow, v)), chips: () => [good([['slow', pct(POWER.chillSlow)]], t('Your hits slow them'), 'onHit')] },
  spicy: { part: 'Bullets', sign: 'fire', words: 'Your hits burn on', say: share, chips: (v) => [good([['fire', pct(v)]], t('Your hits burn on for {time}. A block puts it out', { time: sec(POWER.burnTime) }), 'onHit')] },
  loyal: { part: 'Bullets', sign: 'ammoBack', words: 'Bullets back per hit', say: whole, chips: (v) => [good([['ammo', `+${num(v)}`]], t('Your hits put a bullet back'), 'onHit')] },
  blockCooldown: { part: 'Block', sign: 'cooldown', words: 'Time to the next block', say: (v) => sec(digits(v)), up: 'Block again sooner', low: true },
  blockTime: { part: 'Block', sign: 'blockTime', words: 'How long a block lasts', say: (v) => sec(digits(v)), up: 'Block lasts longer', unit: sec },
  reach: { part: 'Block', sign: 'reach', words: 'Reach of the shield', say: (v) => meters(digits(v)), chips: (v) => [good([['reach', meters(`+${num(v)}`)]], t('Bigger shield'))] },
  snack: { part: 'Block', sign: 'blockHeal', words: 'Healing from a block', say: whole, chips: (v) => [good([['health', `+${num(v)}`]], t('Block a bullet: heal'), 'onBlock')] },
  rate: { sign: 'rate', up: 'Shoot faster', down: 'Shoot slower' },
  gravity: { chips: () => [chip('flat', [['straight']], t('Bullets do not drop'))] },
  homing: { chips: () => [good([['homing']], t('Bullets follow the enemy'))] },
  last: { chips: () => [good([['damage', by(LAST_WORD)], ['bulletSize', by(POWER.lastSize)]], t('The last bullet of {n} hits {times} as hard and is {size} as large', { n: GUN.ammo, times: by(LAST_WORD), size: by(POWER.lastSize) }), 'lastBullet'), good([['damage']], t('More bullets: even harder. Only 1 bullet: {times}', { times: by(1 + POWER.lastMore) }), 'ammo')] },
  bloom: { chips: () => [good([['damage', t('{n}/s', { n: pct(POWER.bloomMore) })]], t('Hits harder for each second in flight'), 'grow')] },
  back: { chips: () => [good([['comeBack']], t('Missed bullets fly back'), 'onMiss'), good([['ammo', '+1']], t('Catch them for ammo'), 'comeBack')] },
  mark: { chips: () => [good([['mark'], ['see']], t('Your hits mark them, seen through walls'), 'onHit'), good([['damage', pct(POWER.markMore)], ['team', pct(POWER.markTeam)]], t('Marked: more damage from you and your team'), 'mark')] },
  parry: { chips: () => [good([['sendBack', by(POWER.parryDamage)]], t('Exact block: the bullet returns harder'), 'onPerfect'), good([['cooldown', t('to {n}', { n: pct(1 - POWER.parryCooldown) })]], t('And block again sooner'), 'onPerfect')] },
  swap: { chips: () => [chip('flat', [['swap']], t('Block a bullet: swap places'), 'onBlock')] },
  pep: { chips: () => [good([['team'], ['damage', pct(POWER.pepMore)]], t('Block a bullet: you and your team hit harder, {time}', { time: sec(POWER.pepTime) }), 'onBlock')] },
  stomp: { chips: () => [good([['stomp'], ['damage', t('to {n}', { n: by(POWER.stompDamage[1]) })]], t('Hard landings hurt enemies nearby: up to {times} the damage of your shot', { times: by(POWER.stompDamage[1]) }))] },
  recoil: { chips: () => [chip('flat', [['recoil']], t('Every shot throws you back. Aim down to fly'))] },
  flyer: { chips: () => [good([['damage', pct(POWER.flyMore)]], t('Hit harder for {time} after a fall', { time: sec(POWER.flyTime) }), 'fall')] },
  wrap: { chips: (v) => [good([['bubble', `${by(v)} ${pct(1 - POWER.wrapDamage)}`]], t('The first {n} hits of {damage} or more hurt less', { n: v, damage: POWER.wrapFrom }))] },
  mood: { chips: () => [good([['damage', pct(POWER.moodMore)], ['speed', pct(POWER.moodMore / 2)]], t('Below half health: harder, faster'), 'halfHealth')] },
  coin: { chips: () => [chip('flat', [['damage', t('{a} or {b}', { a: by(POWER.coin[1]), b: by(POWER.coin[0]) })]], t('Every shot is a coin toss'), 'coin')] },
  lap: { chips: () => [good([['damage', pct(POWER.lapMore)], ['speed', pct(POWER.lapMore / 2)]], t('Win a fight: stronger in the next'), 'cup'), good([['health', `+${POWER.lapHeal}`], ['reload']], t('Knock out: heal and reload'), 'onKnockOut')] },
  retreat: { chips: () => [good([['speed', pct(POWER.retreatMore)]], t('Reloading: run faster'), 'reload'), good([['airJump']], t('And jump again'), 'reload')] },
  sore: { chips: () => [good([['ghost', sec(POWER.ghostTime)]], t('Knocked out? Fight on as a ghost, once per fight'), 'onDown'), good([['onKnockOut'], ['health', pct(POWER.ghostBack)]], t('Knock an enemy out as a ghost: alive again with {n} health', { n: pct(POWER.ghostBack) }), 'ghost')] },
  one: { chips: () => [good([['damage', by(POWER.oneDamage)]], t('Enormous damage')), good([['reload']], t('A hit reloads at once'), 'onHit'), chip('bad', [['ammo', t('only {n}', { n: 1 })]], t('Only 1 bullet. Each one that does not fit adds {more} damage', { more: pct(POWER.oneMore) }))] },
  angle: { chips: () => [good([['autoBlock', sec(POWER.angleEvery)]], t('Blocks a bullet for you every {time}', { time: sec(POWER.angleEvery) }))] },
  rush: { chips: () => [good([['slow', pct(1 - POWER.rushSpeed)]], t('Bullets near you slow down'), 'near')] },
  moon: { chips: () => [good([['helper'], ['damage', by(POWER.moonDamage)]], t('A helper shoots for you: {times} the damage of your shot', { times: by(POWER.moonDamage) }))] },
  cheque: { chips: () => [chip('flat', [['health', `-${POWER.chequeCost}`]], t('Empty? Shoot on during the reload for {n} health a shot, down to {least}', { n: POWER.chequeCost, least: POWER.chequeStop }), 'noBullets')] },
  copy: { chips: () => [good([['copyCard']], t('Copies the best enemy card each fight'))] },
  hang: { chips: () => [good([['float']], t('Shooting in the air: fall slowly'), 'rate')] },
  early: { chips: () => [good([['damage', pct(POWER.earlyMore)], ['speed', pct(POWER.earlyMore / 2)]], t('First {time} of a fight: harder, faster', { time: sec(POWER.earlyTime) }), 'clock')] },
  shove: { chips: () => [good([['push', meters(POWER.shoveReach)], ['damage', by(POWER.shoveDamage)]], t('Block: enemies nearby fly away and take {times} the damage of your shot', { times: by(POWER.shoveDamage) }), 'onBlock')] },
  nap: { chips: (v) => [good([['health', t('to {n}', { n: `+${num(v)}` })]], t('Stand still for {time}: heal, up to {n} per fight', { time: sec(POWER.napAfter), n: v }), 'sleep')] },
  pack: { chips: (v) => [good([['kids', by(v)]], t('Small bullets fly off at every wall. They explode, stick or follow if yours do')), chip('bad', [['damage', t('only {n}', { n: pct(POWER.packDamage) })]], t('Less damage for each small one'), 'kids')] },
  cling: { chips: () => [good([['cling', sec(POWER.clingTime)]], t('Slime on walls explodes near enemies'))] },
  change: { chips: () => [good([['sendBack'], ['ammo']], t('Blocked bullets fly back, and again with your next shot'), 'onBlock')] },
  echo: { chips: (v) => [good([['echo', pct(v)]], t('Every shot comes again after {time}, from the same place', { time: sec(POWER.echoAfter) }))] },
  ram: { chips: () => [good([['ram'], ['damage', by(POWER.ramDamage)]], t('Run into enemies: {times} the damage of your shot, and they fly. A block stops you', { times: by(POWER.ramDamage) }))] },
  vacuum: { chips: () => [good([['vacuum', t('{n}th', { n: POWER.vacuumEvery })], ['damage', by(POWER.vacuumDamage * POWER.splash)]], t('Every {n}th shot pulls all enemies in, then bursts: up to {times} the damage of your shot', { n: POWER.vacuumEvery, times: by(POWER.vacuumDamage * POWER.splash) }))] },
  piano: { chips: () => [good([['piano'], ['damage', by(POWER.pianoDamage)]], t('An enemy drops below half health: a very fast piano with {times} the damage of your shot, once for each', { times: by(POWER.pianoDamage) }), 'foeHalf'), chip('flat', [['sendBack']], t('They can block it back'), 'onBlock')] },
  sale: { chips: () => [good([['allWays', by(POWER.saleEach)]], t('Bullets in all directions for each one you used'), 'reload')] },
};

/** Everything a card does. The numbers come from the card itself, so they cannot promise something else. The most important comes first. */
export function chipsOf(card: Card): Chip[] {
  const main: Chip[] = [], rest: Chip[] = [];
  if (card.family === 'box') main.push(chip('flat', [['cards', by(2)]], t('2 random common cards')));
  for (const kind of ['plus', 'more', 'less'] as const) {
    for (const [key, v] of Object.entries(card[kind] ?? {}) as [Value, number][]) {
      const say = VALUES[key], list = key === card.main || (key === 'rate' && card.main === 'fireInterval') || say.chips ? main : rest;
      if (say.chips) { list.push(...say.chips(v)); continue; }
      const change = kind === 'less' ? v - 1 : v, better = change > 0 === !say.low;
      const amount = kind !== 'plus' ? pct(change) : say.unit === undefined ? `${v > 0 ? '+' : ''}${num(v)}` : say.unit(`${say.low ? '' : '+'}${num(v)}`);
      const words = key === 'damage' && card.more?.pellets ? t('Less damage per bullet') : t(better ? say.up : say.down!);
      list.push(chip(better ? 'good' : 'bad', [[key === 'size' && better ? 'small' : say.sign, amount]], words));
    }
  }
  const all = [...main, ...rest];
  return (['good', 'flat', 'bad'] as const).flatMap((kind) => all.filter((c) => c.kind === kind));
}

const THEN = '<svg class="then" viewBox="0 0 10 16" aria-hidden="true"><path d="M1.5 1.5 8 8l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const chipHtml = ({ kind, when, parts }: Chip): string =>
  `<span class="chip ${kind}">${when ? symbol(when) + THEN : ''}${parts.map(([id, n]) => symbol(id) + (n ? `<b>${n}</b>` : '')).join('')}</span>`;
