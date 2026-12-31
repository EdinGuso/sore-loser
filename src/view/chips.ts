import { LAST_WORD } from '../sim/cards.ts';
import type { Card, Stats } from '../sim/cards.ts';
import { GUN, POWER } from '../sim/config.ts';
import { times } from '../sim/powers.ts';
import { symbol } from './symbols.ts';
import type { SymbolId } from './symbols.ts';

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
const pct = (v: number): string => `${Math.round(Math.abs(v) * 100)}%`;
const chip = (kind: Chip['kind'], parts: Chip['parts'], words: string, when?: SymbolId): Chip => ({ kind, parts, words, when });
const good = (parts: Chip['parts'], words: string, when?: SymbolId): Chip => chip('good', parts, words, when);

/** The parts of the receipts, from top to bottom. */
export const PARTS = [['Gun', 'You'], ['Bullets', 'Block']] as const;
const short = new Intl.NumberFormat('en', { notation: 'compact', maximumSignificantDigits: 2 });
/** Few signs, because every number has only one small place: 0.35, 7.5, 1250, 12K. */
const digits = (v: number): string => (v < 10_000 ? String(Number(v.toFixed(v < 1 ? 2 : v < 100 ? 1 : 0))) : short.format(v));
export const whole = (v: number): string => (v < 10 ? digits(v) : digits(Math.round(v)));
/** From 1000% on as a factor. */
const share = (v: number): string => (v < 9.995 ? `${Math.round(v * 100)}%` : `${v < 1000 ? whole(v) : short.format(v)}x`);

/** On the receipts, one short line. A value is there when it is a number, counts always (every shot, hit or block) and grows with more cards. */
interface Row { part: (typeof PARTS)[number][number]; sign: SymbolId; words: string; say: (v: number) => string }
/** On the tickets: only a number, with words for more and for less, or whole sentences. */
type Ticket = { sign: SymbolId; up: string; down?: string; unit?: string; chips?: undefined } | { chips: (v: number) => Chip[] };
/** What a value of a player looks like. low: less is better. */
type Look = { low?: true } & Ticket & (Row | { part?: undefined });
/** In the order of the receipts. */
export const VALUES: Record<Value, Look> & { fireInterval: Row & { low: true } } = {
  damage: { part: 'Gun', sign: 'damage', words: 'Damage of a bullet', say: whole, up: 'More damage', down: 'Less damage' },
  fireInterval: { part: 'Gun', sign: 'rate', words: 'Shots per second', say: (v) => digits(1 / v), low: true },
  ammo: { part: 'Gun', sign: 'ammo', words: 'Bullets in the gun', say: whole, up: 'More bullets', down: 'Fewer bullets' },
  reload: { part: 'Gun', sign: 'reload', words: 'Time to reload', say: (v) => `${digits(v)} s`, up: 'Faster reload', down: 'Slower reload', unit: ' s', low: true },
  pellets: { part: 'Gun', sign: 'pellets', words: 'Bullets per shot', say: whole, chips: (v) => [good([['pellets', `${1 + v}x`]], 'More bullets per shot')] },
  spread: { part: 'Gun', sign: 'spread', words: 'Width of a shot at 10 m', say: (v) => `${digits(Math.round(200 * v) / 10)} m`, low: true, chips: () => [chip('bad', [['spread']], 'Less exact')] },
  maxHp: { part: 'You', sign: 'health', words: 'Health', say: whole, up: 'More health', down: 'Less health' },
  speed: { part: 'You', sign: 'speed', words: 'Running speed', say: share, up: 'Run faster' },
  size: { part: 'You', sign: 'size', words: 'Your size', say: share, up: 'Smaller, harder to hit', down: 'Larger, easier to hit', low: true },
  airJumps: { part: 'You', sign: 'airJump', words: 'Jumps in a row', say: (v) => `${whole(v + 1)}x`, up: 'Jump again in the air' },
  jump: { part: 'You', sign: 'jump', words: 'Jump height', say: share, up: 'Jump higher' },
  field: { part: 'You', sign: 'fall', words: 'Damage of a fall', say: share, up: 'Falling hurts less', low: true },
  bulletSize: { part: 'Bullets', sign: 'bulletSize', words: 'Size of a bullet', say: (v) => share(v / GUN.bulletSize), up: 'Bigger bullets' },
  bulletSpeed: { part: 'Bullets', sign: 'bulletSpeed', words: 'Speed of a bullet', say: (v) => share(v / GUN.bulletSpeed), up: 'Faster bullets', down: 'Slower bullets' },
  knock: { part: 'Bullets', sign: 'push', words: 'Push of a hit', say: share, up: 'Hits push further' },
  bounces: { part: 'Bullets', sign: 'bounces', words: 'Bounces of a bullet', say: whole, up: 'Bullets bounce' },
  pierce: { part: 'Bullets', sign: 'pierce', words: 'Things it goes through', say: whole, chips: (v) => [good([['pierce', `+${v}`]], 'Through cover and players'), chip('bad', [['damage', pct(1 - POWER.pierceDamage)]], 'Less damage behind each one', 'pierce')] },
  blast: { part: 'Bullets', sign: 'blast', words: 'Reach of an explosion', say: (v) => `${digits(v)} m`, chips: (v) => [good([['blast', `${v} m`]], 'Bullets explode'), chip('flat', [['blastJump']], 'Your blast throws you too, and hurts a little')] },
  lifesteal: { part: 'Bullets', sign: 'onHit', words: 'Healing from your hits', say: share, chips: (v) => [good([['health', pct(v)]], 'Your hits heal you', 'onHit')] },
  chill: { part: 'Bullets', sign: 'slow', words: 'Your hits slow them', say: (v) => share(1 - times(-POWER.chillSlow, v)), chips: () => [good([['slow', pct(POWER.chillSlow)]], 'Your hits slow them', 'onHit')] },
  spicy: { part: 'Bullets', sign: 'fire', words: 'Your hits burn on', say: share, chips: (v) => [good([['fire', pct(v)]], `Your hits burn on for ${POWER.burnTime} s. A block puts it out`, 'onHit')] },
  loyal: { part: 'Bullets', sign: 'ammoBack', words: 'Bullets back per hit', say: whole, chips: (v) => [good([['ammo', `+${v}`]], 'Your hits put a bullet back', 'onHit')] },
  blockCooldown: { part: 'Block', sign: 'cooldown', words: 'Time to the next block', say: (v) => `${digits(v)} s`, up: 'Block again sooner', low: true },
  blockTime: { part: 'Block', sign: 'blockTime', words: 'How long a block lasts', say: (v) => `${digits(v)} s`, up: 'Block lasts longer', unit: ' s' },
  reach: { part: 'Block', sign: 'reach', words: 'Reach of the shield', say: (v) => `${digits(v)} m`, chips: (v) => [good([['reach', `+${v} m`]], 'Bigger shield')] },
  snack: { part: 'Block', sign: 'blockHeal', words: 'Healing from a block', say: whole, chips: (v) => [good([['health', `+${v}`]], 'Block a bullet: heal', 'onBlock')] },
  rate: { sign: 'rate', up: 'Shoot faster', down: 'Shoot slower' },
  gravity: { chips: () => [chip('flat', [['straight']], 'Bullets do not drop')] },
  homing: { chips: () => [good([['homing']], 'Bullets follow the enemy')] },
  last: { chips: () => [good([['damage', `${LAST_WORD}x`]], `The last bullet of ${GUN.ammo} hits ${LAST_WORD}x as hard`, 'lastBullet'), good([['damage']], `More bullets: even harder. With only 1 bullet: ${1 + POWER.lastMore}x`, 'ammo')] },
  bloom: { chips: () => [good([['damage', `${pct(POWER.bloomMore)}/s`]], 'Hits harder for each second in flight. Fast bullets grow faster', 'grow')] },
  back: { chips: () => [good([['comeBack']], 'Missed bullets fly back', 'onMiss'), good([['ammo', '+1']], 'Catch them for ammo', 'comeBack')] },
  mark: { chips: () => [good([['mark'], ['see']], 'Your hits mark them, seen through walls', 'onHit'), good([['damage', pct(POWER.markMore)], ['team', pct(POWER.markTeam)]], 'Marked: more damage from you and your team', 'mark')] },
  parry: { chips: () => [good([['sendBack', `${POWER.parryDamage}x`]], 'Exact block: the bullet returns harder', 'onPerfect'), good([['cooldown', `to ${pct(1 - POWER.parryCooldown)}`]], 'And block again sooner', 'onPerfect')] },
  swap: { chips: () => [chip('flat', [['swap']], 'Block a bullet: swap places', 'onBlock')] },
  pep: { chips: () => [good([['team'], ['damage', pct(POWER.pepMore)]], `Block a bullet: you and your team hit harder, ${POWER.pepTime} s`, 'onBlock')] },
  stomp: { chips: () => [good([['stomp'], ['damage', `to ${POWER.stompDamage[1]}x`]], `Hard landings hurt enemies nearby: up to ${POWER.stompDamage[1]}x the damage of your shot`)] },
  recoil: { chips: () => [chip('flat', [['recoil']], 'Every shot throws you back. Aim down to fly')] },
  flyer: { chips: () => [good([['damage', pct(POWER.flyMore)]], `Hit harder for ${POWER.flyTime} s after a fall`, 'fall')] },
  wrap: { chips: (v) => [good([['bubble', `${v}x ${pct(1 - POWER.wrapDamage)}`]], `The first ${v} hits of ${POWER.wrapFrom} or more hurt less`)] },
  mood: { chips: () => [good([['damage', pct(POWER.moodMore)], ['speed', pct(POWER.moodMore / 2)]], 'Below half health: harder, faster', 'halfHealth')] },
  coin: { chips: () => [chip('flat', [['damage', `${POWER.coin[1]}x or ${POWER.coin[0]}x`]], 'Every shot is a coin toss', 'coin')] },
  lap: { chips: () => [good([['damage', pct(POWER.lapMore)], ['speed', pct(POWER.lapMore / 2)]], 'Win a fight: stronger in the next', 'cup'), good([['health', `+${POWER.lapHeal}`], ['reload']], 'Knock out: heal and reload', 'onKnockOut')] },
  retreat: { chips: () => [good([['speed', pct(POWER.retreatMore)]], 'Reloading: run faster', 'reload'), good([['airJump']], 'And jump again', 'reload')] },
  sore: { chips: () => [good([['ghost', `${POWER.ghostTime} s`]], 'Knocked out? Fight on as a ghost, once per fight', 'onDown'), good([['onKnockOut'], ['health', pct(POWER.ghostBack)]], `Knock an enemy out as a ghost: alive again with ${pct(POWER.ghostBack)} health`, 'ghost')] },
  one: { chips: () => [good([['damage', `${POWER.oneDamage}x`]], 'Enormous damage'), good([['reload']], 'A hit reloads at once', 'onHit'), chip('bad', [['ammo', 'only 1']], `Only 1 bullet, others make it ${pct(POWER.oneMore)} stronger each. Reload takes at least ${POWER.oneReload} s`)] },
  angle: { chips: () => [good([['autoBlock', `${POWER.angleEvery} s`]], `Blocks a bullet for you every ${POWER.angleEvery} s`)] },
  rush: { chips: () => [good([['slow', pct(1 - POWER.rushSpeed)]], 'Bullets near you slow down', 'near')] },
  moon: { chips: () => [good([['helper'], ['damage', `${POWER.moonDamage}x`]], `A helper shoots for you: ${POWER.moonDamage}x the damage of your shot`)] },
  cheque: { chips: () => [chip('flat', [['health', `-${POWER.chequeCost}`]], `Empty? Shoot on during the reload for ${POWER.chequeCost} health a shot, down to ${POWER.chequeStop}`, 'reload')] },
  copy: { chips: () => [good([['copyCard']], 'Copies the best enemy card each fight')] },
  hang: { chips: () => [good([['float']], 'Shooting in the air: fall slowly', 'rate')] },
  early: { chips: () => [good([['damage', pct(POWER.earlyMore)], ['speed', pct(POWER.earlyMore / 2)]], `First ${POWER.earlyTime} s of a fight: harder, faster`, 'clock')] },
  shove: { chips: () => [good([['push', `${POWER.shoveReach} m`], ['damage', `${POWER.shoveDamage}x`]], `Block: enemies nearby fly away and take ${POWER.shoveDamage}x the damage of your shot`, 'onBlock')] },
  nap: { chips: (v) => [good([['health', `to +${v}`]], `Stand still for ${POWER.napAfter} s: heal, up to ${v} per fight`, 'sleep')] },
  pack: { chips: (v) => [good([['kids', `${v}x`]], 'Break into small ones at the first wall'), chip('bad', [['damage', `only ${pct(POWER.packDamage)}`]], 'Less damage for each small one', 'kids')] },
  cling: { chips: () => [good([['cling', `${POWER.clingTime} s`]], 'Stick to walls, explode near enemies')] },
  change: { chips: () => [good([['sendBack'], ['ammo']], 'Blocked bullets fly back, and again with your next shot', 'onBlock')] },
  echo: { chips: (v) => [good([['echo', pct(v)]], `Every shot comes again after ${POWER.echoAfter} s, from the same place`)] },
  ram: { chips: () => [good([['ram'], ['damage', `${POWER.ramDamage}x`]], `Run into enemies: ${POWER.ramDamage}x the damage of your shot, and they fly. A block stops you`)] },
  vacuum: { chips: () => [good([['vacuum', `${POWER.vacuumEvery}th`], ['damage', `${POWER.vacuumDamage * POWER.splash}x`]], `Every ${POWER.vacuumEvery}th shot pulls all enemies in, then bursts: up to ${POWER.vacuumDamage * POWER.splash}x the damage of your shot`)] },
  piano: { chips: () => [good([['piano'], ['damage', `${POWER.pianoDamage}x`]], `An enemy drops below half health, or to exactly half with a very strong gun: a very fast piano with ${POWER.pianoDamage}x the damage of your shot, once for each`, 'foeHalf'), chip('flat', [['sendBack']], 'They can block it back', 'onBlock')] },
  sale: { chips: () => [good([['allWays', `${POWER.saleEach}x`]], 'Bullets in all directions for each one you used', 'reload')] },
};

/** Everything a card does. The numbers come from the card itself, so they cannot promise something else. The most important comes first. */
export function chipsOf(card: Card): Chip[] {
  const main: Chip[] = [], rest: Chip[] = [];
  if (card.family === 'box') main.push(chip('flat', [['cards', '2x']], '2 random common cards'));
  for (const kind of ['plus', 'more', 'less'] as const) {
    for (const [key, v] of Object.entries(card[kind] ?? {}) as [Value, number][]) {
      const say = VALUES[key], list = key === card.main || (key === 'rate' && card.main === 'fireInterval') || say.chips ? main : rest;
      if (say.chips) { list.push(...say.chips(v)); continue; }
      const change = kind === 'less' ? v - 1 : v, better = change > 0 === !say.low;
      const amount = kind !== 'plus' ? pct(change) : say.unit === undefined ? `${v > 0 ? '+' : ''}${v}` : `${say.low ? '' : '+'}${v}${say.unit}`;
      const words = key === 'damage' && card.more?.pellets ? 'Less damage per bullet' : better ? say.up : say.down!;
      list.push(chip(better ? 'good' : 'bad', [[key === 'size' && better ? 'small' : say.sign, amount]], words));
    }
  }
  const all = [...main, ...rest];
  return (['good', 'flat', 'bad'] as const).flatMap((kind) => all.filter((c) => c.kind === kind));
}

const THEN = '<svg class="then" viewBox="0 0 10 16" aria-hidden="true"><path d="M1.5 1.5 8 8l-6.5 6.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const chipHtml = ({ kind, when, parts }: Chip): string =>
  `<span class="chip ${kind}">${when ? symbol(when) + THEN : ''}${parts.map(([id, n]) => symbol(id) + (n ? `<b>${n}</b>` : '')).join('')}</span>`;
