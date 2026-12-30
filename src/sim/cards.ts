import { BLOCK, DT, GUN, HEALTH, POWER } from './config.ts';
import { clamp } from './math.ts';

export const TIERS = ['common', 'rare', 'epic', 'legendary'] as const;
export type Tier = (typeof TIERS)[number];
/** How much a card of each tier counts for the look of a player. */
export const WORTH: Record<Tier, number> = { common: 1, rare: 2, epic: 3, legendary: 5 };
export type Group = 'gun' | 'bullet' | 'hit' | 'block' | 'move' | 'body' | 'risk';

/**
 * What everybody starts with. Values from `last` on belong to one special card each and are 0 without it. Where such a card
 * gives a percentage, its number is in POWER and the value counts the copies, so that each one multiplies. See `times`.
 */
const BASE = {
  damage: GUN.damage, bulletSpeed: GUN.bulletSpeed, bulletSize: GUN.bulletSize, rate: 1, ammo: GUN.ammo, reload: GUN.reload,
  pellets: 1, spread: GUN.spread, bounces: 0, homing: 0, blast: 0, lifesteal: 0, maxHp: HEALTH, size: 1,
  blockCooldown: BLOCK.cooldown, blockTime: BLOCK.active, reach: BLOCK.reach,
  gravity: 1, speed: 1, jump: 1, airJumps: 1, knock: 1, field: 1,
  last: 0, pierce: 0, bloom: 0, back: 0, chill: 0, mark: 0, snack: 0, parry: 0, swap: 0, pep: 0, stomp: 0, recoil: 0, flyer: 0, wrap: 0,
  mood: 0, coin: 0, lap: 0, retreat: 0, sore: 0, one: 0, angle: 0, rush: 0, moon: 0, cheque: 0, copy: 0,
  hang: 0, early: 0, loyal: 0, shove: 0, spicy: 0, nap: 0, pack: 0, cling: 0, change: 0, echo: 0, ram: 0, vacuum: 0, piano: 0, sale: 0,
};
type Value = keyof typeof BASE;
export type Stats = typeof BASE & { fireInterval: number };

const pct = (v: number): string => `${Math.round(v * 100)}%`;
/** What Last Word makes of the last bullet of a normal magazine. */
export const LAST_WORD = Number((1 + POWER.lastMore * (GUN.ammo - 1)).toFixed(1));
/**
 * The words on a card come from its numbers, so they cannot promise something else. A name is a plain number
 * ("+35% damage"), a function is a whole sentence.
 */
const SAY: Record<Value, string | ((v: number) => string)> = {
  damage: 'damage', bulletSpeed: 'bullet speed', bulletSize: 'bullet size', rate: 'fire rate', ammo: 'ammo', reload: 'reload time',
  pellets: (v) => `${1 + v}x bullets per shot`, spread: () => 'More spread', bounces: 'bullet bounces', homing: () => 'Bullets home in', blast: (v) => `Bullets explode, ${v} m in every direction`,
  lifesteal: (v) => `Heal ${pct(v)} of the damage your shots do`, maxHp: 'health', size: 'size', blockCooldown: 'block cooldown',
  blockTime: (v) => `Block lasts ${v} s longer`, reach: (v) => `Shield reaches ${v} m further`, gravity: () => 'Bullets fly straight',
  speed: 'speed', jump: 'jump height', airJumps: 'air jump', knock: 'knockback', field: 'fall damage',
  last: () => `Last bullet of ${GUN.ammo}: ${LAST_WORD}x damage. More bullets, more damage`,
  pierce: () => 'Bullets go through cover and players',
  bloom: () => `Bullets grow in flight: +${pct(POWER.bloomMore)} damage per second`,
  back: () => 'Missed bullets fly back. Catch them for ammo',
  chill: () => `Hits slow the enemy ${pct(POWER.chillSlow)}`,
  mark: () => `Hits mark: +${pct(POWER.markMore)} damage from you, +${pct(POWER.markTeam)} from your team`,
  snack: (v) => `Heal ${v} when you block a bullet`,
  parry: () => `Perfect block: bullet returns with ${POWER.parryDamage}x damage, cooldown up to ${pct(1 - POWER.parryCooldown)} shorter`,
  swap: () => 'Blocking a bullet swaps your places',
  pep: () => `Blocking a bullet: +${pct(POWER.pepMore)} damage for you and teammates nearby, ${POWER.pepTime} s`,
  stomp: () => `Hard landings hurt enemies nearby: up to ${POWER.stompDamage[1]}x the damage of your shot`,
  recoil: () => 'Shots push you back. Aim down to fly',
  flyer: () => `+${pct(POWER.flyMore)} damage for ${POWER.flyTime} s after a fall`,
  wrap: (v) => `First ${v} hits of ${POWER.wrapFrom} or more in a fight: -${pct(1 - POWER.wrapDamage)} damage`,
  mood: () => `Below half health: +${pct(POWER.moodMore)} damage, +${pct(POWER.moodMore / 2)} speed`,
  coin: () => `Half your shots deal ${POWER.coin[1]}x damage`,
  lap: () => `Winning a fight: +${pct(POWER.lapMore)} damage, +${pct(POWER.lapMore / 2)} speed in the next`,
  retreat: () => `+${pct(POWER.retreatMore)} speed while reloading`,
  sore: () => `Knocked out? Fight on for ${POWER.ghostTime} s as a ghost. Knock an enemy out to come back with ${pct(POWER.ghostBack)} health`,
  one: () => `${POWER.oneDamage}x damage`,
  angle: () => `Blocks one bullet for you every ${POWER.angleEvery} s`,
  rush: () => `Enemy bullets near you are ${pct(1 - POWER.rushSpeed)} slower`,
  moon: () => `A helper shoots for you: ${POWER.moonDamage}x the damage of your shot`,
  cheque: () => `Shoot without ammo for ${POWER.chequeCost} health a shot`,
  copy: () => 'Copies the best enemy card each fight',
  hang: () => 'Shooting in the air slows your fall',
  early: () => `First ${POWER.earlyTime} s of a fight: +${pct(POWER.earlyMore)} damage, +${pct(POWER.earlyMore / 2)} speed`,
  loyal: (v) => `A hit puts ${v} bullet back into your gun`,
  shove: () => `Blocking throws enemies within ${POWER.shoveReach} m away: ${POWER.shoveDamage}x the damage of your shot`,
  spicy: (v) => `Hits burn for ${pct(v)} more damage over ${POWER.burnTime} s`,
  nap: (v) => `Stand still for ${POWER.napAfter} s: heal, up to ${v} health per fight`,
  pack: (v) => `Bullets break into ${v} at the first wall`,
  cling: () => `Bullets stick to walls for ${POWER.clingTime} s and explode near enemies`,
  change: () => 'Blocked bullets fly back, and once more with your next shot',
  echo: (v) => `Every shot comes again after ${POWER.echoAfter} s with ${pct(v)} damage`,
  ram: () => `Run into an enemy: ${POWER.ramDamage}x the damage of your shot, and they fly`,
  vacuum: () => `Every ${POWER.vacuumEvery}th shot pulls all enemies in, then bursts: up to ${POWER.vacuumDamage * POWER.splash}x the damage of your shot`,
  piano: () => `A piano falls on every enemy who drops below half health: ${POWER.pianoDamage}x the damage of your shot`,
  sale: () => `Reloading throws ${POWER.saleEach} bullets in all directions for each one you used`,
};
/** Values where less is better. */
const LOW: Value[] = ['reload', 'size', 'blockCooldown', 'field', 'spread'];

type Part = Partial<Record<Value, number>>;
/**
 * value = (base + sum of plus) * product of (1 + more) * product of less. So every card gives exactly its percentage of what
 * somebody already has, and the order of the cards does not matter. A value gets either `plus` or percentages, never both:
 * "+0.1 s" would be less for somebody who also has "-25%".
 */
interface Effect { plus?: Part; more?: Part; less?: Part }
interface Kind extends Partial<Record<Tier, Effect>> {
  name: string; text: string; color: string; group: Group;
  /** The value this card is for. When another copy hardly changes it, the card is no longer offered. */
  main: keyof Stats;
  /** 1 for cards that are only switched on, where a second copy would not do what it says. No limit when left out. */
  max?: number;
  /** Families that make this one pointless, or the other way round. */
  not?: string[];
  /** What the numbers do not say. */
  good?: string[]; bad?: string[];
}

const KINDS = {
  // ---------- Gun ----------
  big: {
    name: 'Big Shot', text: 'Bullets the size of melons.', color: '#ff9d2e', group: 'gun', main: 'damage',
    common: { more: { damage: 0.35, bulletSize: 0.2, reload: 0.08 } },
    rare: { more: { damage: 0.6, bulletSize: 0.6, reload: 0.15 } },
    epic: { more: { damage: 1, bulletSize: 1.1, reload: 0.27 }, less: { rate: 0.85 } },
  },
  rapid: {
    name: 'Trigger Happy', text: 'Hold the button and hope.', color: '#ffd83d', group: 'gun', main: 'fireInterval', not: ['one'],
    common: { more: { rate: 0.3 }, plus: { ammo: 2 }, less: { damage: 0.93 } },
    rare: { more: { rate: 0.65 }, plus: { ammo: 4 }, less: { damage: 0.85 } },
    epic: { more: { rate: 1.1 }, plus: { ammo: 7 }, less: { damage: 0.8 } },
  },
  reload: {
    name: 'Fast Hands', text: 'Blink and it is loaded.', color: '#3de8e0', group: 'gun', main: 'reload',
    common: { less: { reload: 0.75 }, plus: { ammo: 1 } },
    rare: { less: { reload: 0.55 }, plus: { ammo: 2 } },
  },
  mag: {
    name: 'Deep Pockets', text: 'Laundry day will be loud.', color: '#c9a06a', group: 'gun', main: 'ammo', not: ['one'],
    common: { plus: { ammo: 4 } },
    rare: { plus: { ammo: 8 }, more: { damage: 0.1 } },
  },
  buck: {
    name: 'Scatterbrain', text: 'Aiming is optional up close.', color: '#ff6b4a', group: 'gun', main: 'pellets',
    rare: { more: { pellets: 2 }, plus: { spread: 0.035 }, less: { damage: 0.55 } },
    epic: { more: { pellets: 4 }, plus: { spread: 0.05 }, less: { damage: 0.42 } },
  },
  sniper: {
    name: 'Straight Answer', text: 'No drop. No doubt. No small talk.', color: '#e8f0ff', group: 'gun', main: 'bulletSpeed',
    rare: { more: { bulletSpeed: 1.6, damage: 0.6 }, plus: { ammo: -2 }, less: { rate: 0.55, gravity: 0 } },
  },
  last: {
    name: 'Last Word', text: 'Always finish your sentences.', color: '#ffc62e', group: 'gun', main: 'last', not: ['one', 'cheque'],
    bad: ['Counts for one bullet only'],
    rare: { plus: { last: 1 } },
  },
  echo: {
    name: 'Echo Chamber', text: 'You said it twice. You said it twice.', color: '#9ad0ff', group: 'gun', main: 'echo',
    bad: ['It comes from where you stood'],
    epic: { plus: { echo: 0.5 } },
  },
  // ---------- Bullets ----------
  bounce: {
    name: 'Rubber Rounds', text: 'Shoot around corners.', color: '#5dff8f', group: 'bullet', main: 'bounces',
    common: { plus: { bounces: 1 }, more: { damage: 0.15 } },
    rare: { plus: { bounces: 3 }, more: { damage: 0.35 } },
  },
  homing: {
    name: 'Seeker', text: 'Bullets that hold a grudge.', color: '#c77dff', group: 'bullet', main: 'homing',
    rare: { plus: { homing: 1 }, less: { bulletSpeed: 0.75, damage: 0.92 } },
  },
  boom: {
    name: 'Boom', text: 'Also good for jumping.', color: '#ff4d6d', group: 'bullet', main: 'blast', good: ['Blast pushes you too'], bad: ['It hurts you a little, too'],
    rare: { plus: { blast: 2.4 }, less: { rate: 0.85 } },
    epic: { plus: { blast: 3.6 }, more: { damage: 0.3 }, less: { rate: 0.75 } },
  },
  pierce: {
    name: 'Through and Through', text: 'Cover is a state of mind.', color: '#9fb4c8', group: 'bullet', main: 'pierce',
    bad: [`-${pct(1 - POWER.pierceDamage)} damage for each thing passed`],
    rare: { plus: { pierce: 2 }, more: { damage: 0.15 } },
  },
  bloom: {
    name: 'Late Bloomer', text: 'Give it a moment.', color: '#ff8fd0', group: 'bullet', main: 'bloom',
    rare: { plus: { bloom: 1 }, less: { damage: 0.85 } },
  },
  orbs: {
    name: 'Slow News', text: 'It will get there. Eventually.', color: '#7de3ff', group: 'bullet', main: 'damage',
    epic: { more: { damage: 1, bulletSize: 1 }, less: { bulletSpeed: 0.4, gravity: 0 } },
  },
  back: {
    name: 'Boomerang Tax', text: 'What goes around, comes around.', color: '#ffb347', group: 'bullet', main: 'back', max: 1,
    bad: ['They do not wait for you'],
    epic: { plus: { back: 1 }, more: { damage: 0.1 } },
  },
  pack: {
    name: 'Family Pack', text: 'Bring the kids.', color: '#ffa8c8', group: 'bullet', main: 'pack',
    bad: [`Each one deals only ${pct(POWER.packDamage)} damage`],
    epic: { plus: { pack: 3 }, more: { damage: 0.2 } },
  },
  cling: {
    name: 'Clingy', text: 'Please do not go.', color: '#8be04a', group: 'bullet', main: 'cling', max: 1,
    epic: { plus: { cling: 1 } },
  },
  // ---------- On hit ----------
  vampire: {
    name: 'Vampire', text: 'Take back what is yours.', color: '#e0284f', group: 'hit', main: 'lifesteal',
    common: { plus: { lifesteal: 0.18 } },
    rare: { plus: { lifesteal: 0.35 } },
  },
  chill: {
    name: 'Cold Feet', text: 'Now they have them.', color: '#8fe6ff', group: 'hit', main: 'chill',
    common: { plus: { chill: 1 } },
  },
  knock: {
    name: 'Personal Space', text: 'One step back, please.', color: '#ff5a5a', group: 'hit', main: 'knock',
    common: { more: { knock: 1.2, damage: 0.08 } },
  },
  mark: {
    name: 'Highlighter', text: 'You are here. We know.', color: '#f4ff3d', group: 'hit', main: 'mark', good: ['Marked enemies show through walls'],
    rare: { plus: { mark: 1 } },
  },
  loyal: {
    name: 'Loyalty Card', text: 'Buy one hit, get one bullet.', color: '#f0a05a', group: 'hit', main: 'loyal', not: ['one'],
    common: { plus: { loyal: 1 }, more: { damage: 0.1 } },
  },
  spicy: {
    name: 'Spicy Rounds', text: 'It hurts again tomorrow.', color: '#ff5a1f', group: 'hit', main: 'spicy', bad: ['A block puts the fire out'],
    rare: { plus: { spicy: 0.5 } },
  },
  // ---------- Block ----------
  guard: {
    name: 'Quick Guard', text: 'Return to sender, often.', color: '#8fa8ff', group: 'block', main: 'blockCooldown',
    common: { less: { blockCooldown: 0.75 } },
    rare: { less: { blockCooldown: 0.6 } },
  },
  snack: {
    name: 'Free Lunch', text: 'Thanks, I was hungry.', color: '#e8b06a', group: 'block', main: 'snack',
    common: { plus: { snack: 10 } },
    rare: { plus: { snack: 18 }, less: { blockCooldown: 0.9 } },
  },
  brolly: {
    name: 'Umbrella Policy', text: 'Covers more than you think.', color: '#b06aff', group: 'block', main: 'blockTime',
    common: { plus: { blockTime: 0.15, reach: 0.2 } },
  },
  parry: {
    name: 'Perfect Timing', text: 'Do it again. In slow motion.', color: '#f4f4f4', group: 'block', main: 'parry', max: 1, bad: ['Late blocks do nothing extra'],
    epic: { plus: { parry: 1 } },
  },
  swap: {
    name: 'Switcheroo', text: 'Wait, where am I?', color: '#5dffd8', group: 'block', main: 'swap', max: 1, bad: ['You land where they stood'],
    epic: { plus: { swap: 1 }, less: { blockCooldown: 0.7 } },
  },
  pep: {
    name: 'Pep Talk', text: 'You are all doing great.', color: '#ff7ab8', group: 'block', main: 'pep',
    rare: { plus: { pep: 1 }, less: { blockCooldown: 0.85 } },
  },
  shove: {
    name: 'Do Not Disturb', text: 'There is a sign on the door.', color: '#ff9a8a', group: 'block', main: 'shove',
    rare: { plus: { shove: 1 }, less: { blockCooldown: 0.8 } },
  },
  change: {
    name: 'Keep the Change', text: 'And you get it back with interest.', color: '#ffe27a', group: 'block', main: 'change', max: 1,
    epic: { plus: { change: 1 }, less: { blockCooldown: 0.65 } },
  },
  // ---------- Movement ----------
  shoes: {
    name: 'New Shoes', text: 'They light up when you run.', color: '#ff6ad5', group: 'move', main: 'speed',
    common: { more: { speed: 0.12 } },
    rare: { more: { speed: 0.24 } },
  },
  jump: {
    name: 'Spring Chicken', text: 'Technically a bird.', color: '#ffe066', group: 'move', main: 'airJumps',
    common: { plus: { airJumps: 1 }, more: { jump: 0.1 } },
    epic: { plus: { airJumps: 3 }, more: { jump: 0.2, speed: 0.15 } },
  },
  stomp: {
    name: 'Heavy Landing', text: 'The floor started it.', color: '#a8a29a', group: 'move', main: 'stomp', bad: ['You have to get close'],
    rare: { plus: { stomp: 1 }, more: { jump: 0.08 } },
  },
  recoil: {
    name: 'Recoil Therapy', text: 'Let it all out.', color: '#ff8a5c', group: 'move', main: 'recoil', bad: ['Yes, every shot'],
    rare: { plus: { recoil: 4.5 }, more: { damage: 0.35 } },
  },
  flyer: {
    name: 'Frequent Flyer', text: 'Down is just another direction.', color: '#6ac8ff', group: 'move', main: 'field',
    common: { less: { field: 0.3 }, plus: { flyer: 1 } },
  },
  hang: {
    name: 'Hang Time', text: 'Gravity can wait.', color: '#b8f0d0', group: 'move', main: 'hang', bad: ['Not while reloading'],
    common: { plus: { hang: 1 }, more: { jump: 0.12, damage: 0.1 } },
  },
  ram: {
    name: 'Excuse Me', text: 'Coming through.', color: '#e8503a', group: 'move', main: 'ram', bad: ['A block stops you'],
    epic: { plus: { ram: 1 }, more: { speed: 0.2 } },
  },
  // ---------- Body ----------
  tank: {
    name: 'Big Boy', text: 'More of you to love.', color: '#4dabff', group: 'body', main: 'maxHp',
    common: { more: { maxHp: 0.2, size: 0.06 } },
    rare: { more: { maxHp: 0.4, size: 0.12 } },
    epic: { more: { maxHp: 0.5, size: 0.2 } },
  },
  small: {
    name: 'Fun Size', text: 'Hard to hit, easy to lose.', color: '#7dff5d', group: 'body', main: 'size',
    rare: { less: { size: 0.8, maxHp: 0.85 }, more: { speed: 0.08 } },
  },
  wrap: {
    name: 'Bubble Wrap', text: 'Handle with care.', color: '#d8f4ff', group: 'body', main: 'wrap',
    common: { plus: { wrap: 2 } },
  },
  nap: {
    name: 'Power Nap', text: 'Five more minutes.', color: '#a8b0ff', group: 'body', main: 'nap', bad: ['Enemies do not wait'],
    rare: { plus: { nap: 50 } },
  },
  // ---------- Risk and reward ----------
  early: {
    name: 'Early Bird', text: 'The worm had no chance.', color: '#ffb84d', group: 'risk', main: 'early', bad: ['Nothing afterwards'],
    common: { plus: { early: 1 } },
  },
  mood: {
    name: 'Bad Mood', text: 'Do not talk to me right now.', color: '#ff3d2e', group: 'risk', main: 'mood', bad: ['Nothing above half health'],
    rare: { plus: { mood: 1 } },
  },
  glass: {
    name: 'Glass Jaw', text: 'What could go wrong?', color: '#a8fff4', group: 'risk', main: 'damage',
    rare: { more: { damage: 1 }, less: { maxHp: 0.75 } },
  },
  coin: {
    name: 'Heads or Tails', text: 'Fair and square. Mostly.', color: '#ffcf4d', group: 'risk', main: 'coin', max: 1, bad: ['The other half deal half'],
    rare: { plus: { coin: 1 } },
  },
  lap: {
    name: 'Victory Lap', text: 'Nobody likes a show-off.', color: '#ffe03d', group: 'risk', main: 'lap',
    good: [`Knocking someone out heals ${POWER.lapHeal} and reloads`], bad: ['Nothing while you lose'],
    rare: { plus: { lap: 1 } },
  },
  retreat: {
    name: 'Tactical Retreat', text: 'I am not running. I am reloading.', color: '#f0e6d8', group: 'risk', main: 'retreat', not: ['cheque'],
    good: ['Reloading gives your air jump back'],
    common: { plus: { retreat: 1 }, less: { reload: 0.9 } },
  },
  box: {
    name: 'Mystery Box', text: 'It rattles.', color: '#c88aff', group: 'risk', main: 'copy', good: ['2 random common cards'], bad: ['No refunds'],
    rare: {},
  },
  // ---------- Legendary ----------
  sore: {
    name: 'Sore Loser', text: 'This is not over. It is so over. It is not over.', color: '#b8c4ff', group: 'risk', main: 'sore', max: 1,
    bad: ['Once per fight'],
    legendary: { plus: { sore: 1 }, more: { damage: 0.25 } },
  },
  one: {
    name: 'One and Done', text: 'Say it once. Say it loud.', color: '#ffd23d', group: 'gun', main: 'one', max: 1, not: ['rapid', 'mag', 'last', 'cheque'],
    good: ['A hit reloads at once'], bad: ['Only 1 bullet', `Reload takes at least ${POWER.oneReload} s`],
    legendary: { plus: { one: 1 }, less: { reload: 0.8 } },
  },
  angle: {
    name: 'Guardian Angle', text: 'Exactly 90 degrees of safety.', color: '#ffe89a', group: 'block', main: 'angle', max: 1, bad: ['Many small bullets get through'],
    legendary: { plus: { angle: 1 } },
  },
  rush: {
    name: 'Rush Hour', text: 'Everybody slow down near me.', color: '#ffb03d', group: 'move', main: 'rush', max: 1, bad: ['Their damage stays the same'],
    legendary: { plus: { rush: 1 } },
  },
  moon: {
    name: 'Unpaid Intern', text: 'It works while you panic.', color: '#d8d0ff', group: 'gun', main: 'moon', max: 1, bad: ['It has no sense of timing'],
    legendary: { plus: { moon: 1 } },
  },
  cheque: {
    name: 'Blank Cheque', text: 'Somebody will pay for this.', color: '#7dffb0', group: 'gun', main: 'cheque', max: 1, not: ['one', 'last', 'retreat'], bad: [`You are paying, down to ${POWER.chequeStop} health`],
    legendary: { plus: { cheque: 1 }, more: { damage: 0.35 } },
  },
  vacuum: {
    name: 'Vacuum Cleaner', text: 'Nobody asked for a clean house.', color: '#7a5cff', group: 'bullet', main: 'vacuum', max: 1, not: ['one'],
    bad: ['Running away helps'],
    legendary: { plus: { vacuum: 1 }, less: { reload: 0.8 } },
  },
  piano: {
    name: 'Special Delivery', text: 'Cloudy, with a chance of piano.', color: '#d8b08a', group: 'risk', main: 'piano', max: 1,
    bad: ['Once per enemy and fight', 'A block sends it back'],
    legendary: { plus: { piano: 1 } },
  },
  sale: {
    name: 'Clearance Sale', text: 'Everything must go.', color: '#ff4f7a', group: 'gun', main: 'sale', max: 1,
    bad: ['Everybody hears that you are empty'],
    legendary: { plus: { sale: 1 }, more: { damage: 0.3 }, less: { reload: 0.75 } },
  },
  copy: {
    name: 'Plagiarism', text: 'We had the same idea. Yours.', color: '#ff9af0', group: 'risk', main: 'copy', max: 1, bad: ['Depends on their taste'],
    legendary: { plus: { copy: 1 }, more: { damage: 0.1, maxHp: 0.1 } },
  },
} satisfies Record<string, Kind>;

/** All tiers of the same card. Its first tier has the same id. */
export type Family = keyof typeof KINDS;
export type CardId = Family | `${Family}.${'r' | 'e'}`;
export interface Card extends Effect, Pick<Kind, 'name' | 'text' | 'color' | 'group' | 'main'> {
  family: Family; tier: Tier; max: number; not: string[]; good: string[]; bad: string[];
}

/** Whether a number of a card is a disadvantage. */
const hurts = (kind: keyof Effect, key: Value, v: number): boolean => key !== 'gravity' && (kind === 'less' ? v > 1 : v > 0) === LOW.includes(key);

/** Whether a disadvantage of this card would cost nothing or hardly anything, because the value is at its limit. next: with the card. */
export function painless(card: Card, now: Stats, next: Stats): boolean {
  return (['plus', 'more', 'less'] as const).some((kind) => (Object.entries(card[kind] ?? {}) as [Value, number][]).some(([key, v]) => {
    if (next.one && (key === 'ammo' || key === 'reload')) return false; // One and Done has limits of its own, and says so
    const k = key === 'rate' ? 'fireInterval' : key;
    return hurts(kind, key, v) && (now[k] === next[k] || (atLimit(next, k) && Math.abs(next[k] - now[k]) < 0.05 * now[k]));
  }));
}

/** One line for each number of a card, the one it is for first. */
function words(e: Effect, main: keyof Stats): { good: string[]; bad: string[] } {
  const good: string[] = [], bad: string[] = [];
  for (const kind of ['plus', 'more', 'less'] as const) {
    for (const [key, v] of Object.entries(e[kind] ?? {}) as [Value, number][]) {
      const up = kind === 'less' ? v > 1 : v > 0, say = SAY[key], sign = up ? '+' : '-';
      const name = key === 'damage' && e.more?.pellets ? 'damage per bullet' : say;
      const line = typeof name === 'function' ? name(v)
        : kind === 'plus' ? `${sign}${Math.abs(v)}${key === 'reload' ? ' s' : ''} ${name}` : `${sign}${pct(kind === 'less' ? 1 - v : v)} ${name}`;
      const list = hurts(kind, key, v) ? bad : good;
      if (key === main || (key === 'rate' && main === 'fireInterval')) list.unshift(line); else list.push(line);
    }
  }
  return { good, bad };
}

export const CARDS = {} as Record<CardId, Card>;
for (const [family, k] of Object.entries(KINDS) as [Family, Kind][]) {
  let first = true;
  for (const tier of TIERS) {
    const e = k[tier];
    if (!e) continue;
    const { good, bad } = words(e, k.main), { name, text, color, group, main } = k;
    const id: CardId = first ? family : `${family}.${tier === 'rare' ? 'r' : 'e'}`;
    CARDS[id] = {
      ...e, family, tier, name, text, color, group, main, max: k.max ?? Infinity, not: k.not ?? [], good: [...good, ...k.good ?? []], bad: [...bad, ...k.bad ?? []],
    };
    first = false;
  }
}
export const CARD_IDS = Object.keys(CARDS) as CardId[];
export const FAMILIES = Object.keys(KINDS) as Family[];
/** For everything that comes from outside. */
export const isCardId = (x: unknown): x is CardId => typeof x === 'string' && Object.hasOwn(CARDS, x);

/**
 * The least and the most of a value, also with host options and fun modifiers. Only where more would change nothing or the
 * computer needs it: whoever has collected cards for one thing is meant to get wild. All others go from 0 to LARGEST.
 */
const LIMITS: Partial<Record<keyof Stats, [number, number?]>> = {
  fireInterval: [DT], // one shot per step
  bulletSpeed: [1, 4000], // from there on, a bullet crosses every arena in one step
  pellets: [1, POWER.pelletsMost],
  pack: [0, POWER.bulletsEach],
  ammo: [1], maxHp: [1],
  size: [0.1, 3], // smaller than 15 cm, the eyes are inside the floor. At 4.5 m, four teammates still find free places to start in every arena
};
/** With hundreds of the same card, numbers would get too large for a message. Also for `times`. */
export const LARGEST = 1e9;
export function limit(s: Stats): void {
  for (const k of Object.keys(s) as (keyof Stats)[]) s[k] = clamp(s[k], LIMITS[k]?.[0] ?? 0, LIMITS[k]?.[1] ?? LARGEST);
  s.blockCooldown = Math.max(s.blockCooldown, s.blockTime + BLOCK.rest);
}
/** How many bullets of a shot have room in the air. Its echoes are there too. */
export const mostPellets = (s: Stats): number => (s.echo ? POWER.pelletsEcho : POWER.pelletsMost);
/** The smallest card for more bullets a shot. When not even that one fits, nobody gets more. */
const LEAST_PELLETS = 1 + Math.min(...CARD_IDS.flatMap((id) => CARDS[id].more?.pellets ?? []));
/** Whether a value stands at its limit, so that more cards for it change nothing. */
export function atLimit(s: Stats, k: keyof Stats): boolean {
  if (k === 'blockCooldown') return s.blockCooldown <= s.blockTime + BLOCK.rest;
  if (s.one && (k === 'ammo' || (k === 'reload' && s.reload <= POWER.oneReload))) return true;
  if (k === 'size' && s.size >= LIMITS.size![1]!) return true;
  if (k === 'pellets') return s.pellets * LEAST_PELLETS > mostPellets(s);
  return k === 'fireInterval' || k === 'size' ? s[k] <= LIMITS[k]![0] : s[k] >= (LIMITS[k]?.[1] ?? LARGEST);
}

export function statsFor(cards: CardId[]): Stats {
  const s: Stats = { ...BASE, fireInterval: 0 }, by: Part = {};
  // Sorted, because even a sum differs in the last digit when the order does.
  for (const id of [...cards].sort()) {
    const c = CARDS[id];
    for (const [k, v] of Object.entries(c.plus ?? {}) as [Value, number][]) s[k] += v;
    for (const [k, v] of Object.entries(c.more ?? {}) as [Value, number][]) by[k] = (by[k] ?? 1) * (1 + v);
    for (const [k, v] of Object.entries(c.less ?? {}) as [Value, number][]) by[k] = (by[k] ?? 1) * v;
  }
  for (const k of Object.keys(by) as Value[]) s[k] *= by[k]!;
  s.fireInterval = GUN.fireInterval / s.rate;
  s.ammo = Math.round(s.ammo);
  s.maxHp = Math.round(s.maxHp);
  if (s.one) {
    s.ammo = 1;
    s.damage *= POWER.oneDamage;
    s.reload = Math.max(POWER.oneReload, s.reload);
  }
  limit(s);
  return s;
}
