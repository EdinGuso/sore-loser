import { LAST_WORD } from '../sim/cards.ts';
import type { Card, Stats } from '../sim/cards.ts';
import { GUN, POWER } from '../sim/config.ts';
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

/** A value that is only a number: symbol, words when it gets better, words when it gets worse. low: less is better. */
interface Plain { sign: SymbolId; up: string; down?: string; low?: true; unit?: string }
const VALUES: Record<Value, Plain | ((v: number) => Chip[])> = {
  damage: { sign: 'damage', up: 'More damage', down: 'Less damage' },
  bulletSpeed: { sign: 'bulletSpeed', up: 'Faster bullets', down: 'Slower bullets' },
  bulletSize: { sign: 'bulletSize', up: 'Bigger bullets' },
  rate: { sign: 'rate', up: 'Shoot faster', down: 'Shoot slower' },
  ammo: { sign: 'ammo', up: 'More bullets', down: 'Fewer bullets' },
  reload: { sign: 'reload', up: 'Faster reload', down: 'Slower reload', low: true, unit: ' s' },
  bounces: { sign: 'bounces', up: 'Bullets bounce' },
  maxHp: { sign: 'health', up: 'More health', down: 'Less health' },
  size: { sign: 'size', up: 'Smaller, harder to hit', down: 'Larger, easier to hit', low: true },
  blockCooldown: { sign: 'cooldown', up: 'Block again sooner', low: true },
  blockTime: { sign: 'blockTime', up: 'Block lasts longer', unit: ' s' },
  speed: { sign: 'speed', up: 'Run faster' },
  jump: { sign: 'jump', up: 'Jump higher' },
  airJumps: { sign: 'airJump', up: 'Jump again in the air' },
  knock: { sign: 'push', up: 'Hits push further' },
  field: { sign: 'fall', up: 'Falling hurts less', low: true },
  pellets: (v) => [good([['pellets', `${1 + v}x`]], 'More bullets per shot')],
  spread: () => [chip('bad', [['spread']], 'Less exact')],
  reach: (v) => [good([['reach', `+${v} m`]], 'Bigger shield')],
  gravity: () => [chip('flat', [['straight']], 'Bullets do not drop')],
  lifesteal: (v) => [good([['health', pct(v)]], 'Your hits heal you', 'onHit')],
  homing: () => [good([['homing']], 'Bullets follow the enemy')],
  blast: (v) => [good([['blast', `${v} m`]], 'Bullets explode'), chip('flat', [['blastJump']], 'Your blast throws you too, and hurts a little')],
  last: () => [good([['damage', `${LAST_WORD}x`]], `The last bullet of ${GUN.ammo} hits ${LAST_WORD}x as hard`, 'lastBullet'), good([['damage']], 'More bullets: even harder', 'ammo')],
  pierce: (v) => [good([['pierce', `+${v}`]], 'Through cover and players'), chip('bad', [['damage', pct(1 - POWER.pierceDamage)]], 'Less damage behind each one', 'pierce')],
  bloom: () => [good([['damage', `${pct(POWER.bloomMore)}/s`]], 'Hits harder for each second in flight', 'grow')],
  back: () => [good([['comeBack']], 'Missed bullets fly back', 'onMiss'), good([['ammo', '+1']], 'Catch them for ammo', 'comeBack')],
  chill: () => [good([['slow', pct(POWER.chillSlow)]], 'Your hits slow them', 'onHit')],
  mark: () => [good([['mark'], ['see']], 'Your hits mark them, seen through walls', 'onHit'), good([['damage', pct(POWER.markMore)], ['team', pct(POWER.markTeam)]], 'Marked: more damage from you and your team', 'mark')],
  snack: (v) => [good([['health', `+${v}`]], 'Block a bullet: heal', 'onBlock')],
  parry: () => [good([['sendBack', `${POWER.parryDamage}x`]], 'Exact block: the bullet returns harder', 'onPerfect'), good([['cooldown', `to ${pct(1 - POWER.parryCooldown)}`]], 'And block again sooner', 'onPerfect')],
  swap: () => [chip('flat', [['swap']], 'Block a bullet: swap places', 'onBlock')],
  pep: () => [good([['team'], ['damage', pct(POWER.pepMore)]], `Block a bullet: you and your team hit harder, ${POWER.pepTime} s`, 'onBlock')],
  stomp: () => [good([['stomp'], ['damage', `to ${POWER.stompDamage[1]}x`]], `Hard landings hurt enemies nearby: up to ${POWER.stompDamage[1]}x the damage of your shot`)],
  recoil: () => [chip('flat', [['recoil']], 'Every shot throws you back. Aim down to fly')],
  flyer: () => [good([['damage', pct(POWER.flyMore)]], `Hit harder for ${POWER.flyTime} s after a fall`, 'fall')],
  wrap: (v) => [good([['bubble', `${v}x ${pct(1 - POWER.wrapDamage)}`]], `The first ${v} hits of ${POWER.wrapFrom} or more hurt less`)],
  mood: () => [good([['damage', pct(POWER.moodMore)], ['speed', pct(POWER.moodMore / 2)]], 'Below half health: harder, faster', 'halfHealth')],
  coin: () => [chip('flat', [['damage', `${POWER.coin[1]}x or ${POWER.coin[0]}x`]], 'Every shot is a coin toss', 'coin')],
  lap: () => [good([['damage', pct(POWER.lapMore)], ['speed', pct(POWER.lapMore / 2)]], 'Win a fight: stronger in the next', 'cup'), good([['health', `+${POWER.lapHeal}`], ['reload']], 'Knock out: heal and reload', 'onKnockOut')],
  retreat: () => [good([['speed', pct(POWER.retreatMore)]], 'Reloading: run faster', 'reload'), good([['airJump']], 'And jump again', 'reload')],
  sore: () => [good([['ghost', `${POWER.ghostTime} s`]], 'Knocked out? Fight on as a ghost, once per fight', 'onDown'), good([['onKnockOut'], ['health', pct(POWER.ghostBack)]], `Knock an enemy out as a ghost: alive again with ${pct(POWER.ghostBack)} health`, 'ghost')],
  one: () => [good([['damage', `${POWER.oneDamage}x`]], 'Enormous damage'), good([['reload']], 'A hit reloads at once', 'onHit'), chip('bad', [['ammo', 'only 1']], `Only 1 bullet, reload takes at least ${POWER.oneReload} s`)],
  angle: () => [good([['autoBlock', `${POWER.angleEvery} s`]], `Blocks a bullet for you every ${POWER.angleEvery} s`)],
  rush: () => [good([['slow', pct(1 - POWER.rushSpeed)]], 'Bullets near you slow down', 'near')],
  moon: () => [good([['helper'], ['damage', `${POWER.moonDamage}x`]], `A helper shoots for you: ${POWER.moonDamage}x the damage of your shot`)],
  cheque: () => [chip('flat', [['health', `-${POWER.chequeCost}`]], `Empty? Shoot on for ${POWER.chequeCost} health a shot, down to ${POWER.chequeStop}`, 'noBullets')],
  copy: () => [good([['copyCard']], 'Copies the best enemy card each fight')],
  hang: () => [good([['float']], 'Shooting in the air: fall slowly', 'rate')],
  early: () => [good([['damage', pct(POWER.earlyMore)], ['speed', pct(POWER.earlyMore / 2)]], `First ${POWER.earlyTime} s of a fight: harder, faster`, 'clock')],
  loyal: (v) => [good([['ammo', `+${v}`]], 'Your hits put a bullet back', 'onHit')],
  shove: () => [good([['push', `${POWER.shoveReach} m`], ['damage', `${POWER.shoveDamage}x`]], `Block: enemies nearby fly away and take ${POWER.shoveDamage}x the damage of your shot`, 'onBlock')],
  spicy: (v) => [good([['fire', pct(v)]], `Your hits burn on for ${POWER.burnTime} s. A block puts it out`, 'onHit')],
  nap: (v) => [good([['health', `to +${v}`]], `Stand still for ${POWER.napAfter} s: heal, up to ${v} per fight`, 'sleep')],
  pack: (v) => [good([['kids', `${v}x`]], 'Break into small ones at the first wall'), chip('bad', [['damage', `only ${pct(POWER.packDamage)}`]], 'Less damage for each small one', 'kids')],
  cling: () => [good([['cling', `${POWER.clingTime} s`]], 'Stick to walls, explode near enemies')],
  change: () => [good([['sendBack'], ['ammo']], 'Blocked bullets fly back, and again with your next shot', 'onBlock')],
  echo: (v) => [good([['echo', pct(v)]], `Every shot comes again after ${POWER.echoAfter} s, from the same place`)],
  ram: () => [good([['ram'], ['damage', `${POWER.ramDamage}x`]], `Run into enemies: ${POWER.ramDamage}x the damage of your shot, and they fly. A block stops you`)],
  vacuum: () => [good([['vacuum', `${POWER.vacuumEvery}th`], ['damage', `${POWER.vacuumDamage * POWER.splash}x`]], `Every ${POWER.vacuumEvery}th shot pulls all enemies in, then bursts: up to ${POWER.vacuumDamage * POWER.splash}x the damage of your shot`)],
  piano: () => [good([['piano'], ['damage', `${POWER.pianoDamage}x`]], `An enemy drops below half health: a very fast piano with ${POWER.pianoDamage}x the damage of your shot, once for each`, 'foeHalf'), chip('flat', [['sendBack']], 'They can block it back', 'onBlock')],
  sale: () => [good([['allWays', `${POWER.saleEach}x`]], 'Bullets in all directions for each one you used', 'reload')],
};

/** Everything a card does. The numbers come from the card itself, so they cannot promise something else. The most important comes first. */
export function chipsOf(card: Card): Chip[] {
  const main: Chip[] = [], rest: Chip[] = [];
  if (card.family === 'box') main.push(chip('flat', [['cards', '2x']], '2 random common cards'));
  for (const kind of ['plus', 'more', 'less'] as const) {
    for (const [key, v] of Object.entries(card[kind] ?? {}) as [Value, number][]) {
      const say = VALUES[key], list = key === card.main || (key === 'rate' && card.main === 'fireInterval') || typeof say === 'function' ? main : rest;
      if (typeof say === 'function') { list.push(...say(v)); continue; }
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
