// The table of all cards. `plus` adds up, `more` and `less` multiply, and a value gets either plus or percentages, never both: see Effect in cards.ts.
import type { Kind } from './cards.ts';

export const KINDS = {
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
    rare: { plus: { last: 1 } },
  },
  echo: {
    name: 'Echo Chamber', text: 'You said it twice. You said it twice.', color: '#9ad0ff', group: 'gun', main: 'echo',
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
    name: 'Boom', text: 'Also good for jumping.', color: '#ff4d6d', group: 'bullet', main: 'blast',
    rare: { plus: { blast: 2.4 }, less: { rate: 0.85 } },
    epic: { plus: { blast: 3.6 }, more: { damage: 0.3 }, less: { rate: 0.75 } },
  },
  pierce: {
    name: 'Through and Through', text: 'Cover is a state of mind.', color: '#9fb4c8', group: 'bullet', main: 'pierce',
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
    epic: { plus: { back: 1 }, more: { damage: 0.1 } },
  },
  pack: {
    name: 'Family Pack', text: 'Bring the kids.', color: '#ffa8c8', group: 'bullet', main: 'pack',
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
    name: 'Highlighter', text: 'You are here. We know.', color: '#f4ff3d', group: 'hit', main: 'mark',
    rare: { plus: { mark: 1 } },
  },
  loyal: {
    name: 'Loyalty Card', text: 'Buy one hit, get one bullet.', color: '#f0a05a', group: 'hit', main: 'loyal', not: ['one'],
    common: { plus: { loyal: 1 }, more: { damage: 0.1 } },
  },
  spicy: {
    name: 'Spicy Rounds', text: 'It hurts again tomorrow.', color: '#ff5a1f', group: 'hit', main: 'spicy',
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
    name: 'Perfect Timing', text: 'Do it again. In slow motion.', color: '#f4f4f4', group: 'block', main: 'parry', max: 1,
    epic: { plus: { parry: 1 } },
  },
  swap: {
    name: 'Switcheroo', text: 'Wait, where am I?', color: '#5dffd8', group: 'block', main: 'swap', max: 1,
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
    name: 'Heavy Landing', text: 'The floor started it.', color: '#a8a29a', group: 'move', main: 'stomp',
    rare: { plus: { stomp: 1 }, more: { jump: 0.08 } },
  },
  recoil: {
    name: 'Recoil Therapy', text: 'Let it all out.', color: '#ff8a5c', group: 'move', main: 'recoil',
    rare: { plus: { recoil: 4.5 }, more: { damage: 0.35 } },
  },
  flyer: {
    name: 'Frequent Flyer', text: 'Down is just another direction.', color: '#6ac8ff', group: 'move', main: 'field',
    common: { less: { field: 0.3 }, plus: { flyer: 1 } },
  },
  hang: {
    name: 'Hang Time', text: 'Gravity can wait.', color: '#b8f0d0', group: 'move', main: 'hang',
    common: { plus: { hang: 1 }, more: { jump: 0.12, damage: 0.1 } },
  },
  ram: {
    name: 'Excuse Me', text: 'Coming through.', color: '#e8503a', group: 'move', main: 'ram',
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
    name: 'Power Nap', text: 'Five more minutes.', color: '#a8b0ff', group: 'body', main: 'nap',
    rare: { plus: { nap: 50 } },
  },
  // ---------- Risk and reward ----------
  early: {
    name: 'Early Bird', text: 'The worm had no chance.', color: '#ffb84d', group: 'risk', main: 'early',
    common: { plus: { early: 1 } },
  },
  mood: {
    name: 'Bad Mood', text: 'Do not talk to me right now.', color: '#ff3d2e', group: 'risk', main: 'mood',
    rare: { plus: { mood: 1 } },
  },
  glass: {
    name: 'Glass Jaw', text: 'What could go wrong?', color: '#a8fff4', group: 'risk', main: 'damage',
    rare: { more: { damage: 1 }, less: { maxHp: 0.75 } },
  },
  coin: {
    name: 'Heads or Tails', text: 'Fair and square. Mostly.', color: '#ffcf4d', group: 'risk', main: 'coin', max: 1,
    rare: { plus: { coin: 1 } },
  },
  lap: {
    name: 'Victory Lap', text: 'Nobody likes a show-off.', color: '#ffe03d', group: 'risk', main: 'lap',
    rare: { plus: { lap: 1 } },
  },
  retreat: {
    name: 'Tactical Retreat', text: 'I am not running. I am reloading.', color: '#f0e6d8', group: 'risk', main: 'retreat', not: ['cheque'],
    common: { plus: { retreat: 1 }, less: { reload: 0.9 } },
  },
  box: {
    name: 'Mystery Box', text: 'It rattles.', color: '#c88aff', group: 'risk', main: 'copy',
    rare: {},
  },
  // ---------- Legendary ----------
  sore: {
    name: 'Sore Loser', text: 'This is not over. It is so over. It is not over.', color: '#b8c4ff', group: 'risk', main: 'sore', max: 1,
    legendary: { plus: { sore: 1 }, more: { damage: 0.25 } },
  },
  one: {
    name: 'One and Done', text: 'Say it once. Say it loud.', color: '#ffd23d', group: 'gun', main: 'one', max: 1, not: ['rapid', 'mag', 'last', 'cheque'],
    legendary: { plus: { one: 1 }, less: { reload: 0.8 } },
  },
  angle: {
    name: 'Guardian Angle', text: 'Exactly 90 degrees of safety.', color: '#ffe89a', group: 'block', main: 'angle', max: 1,
    legendary: { plus: { angle: 1 } },
  },
  rush: {
    name: 'Rush Hour', text: 'Everybody slow down near me.', color: '#ffb03d', group: 'move', main: 'rush', max: 1,
    legendary: { plus: { rush: 1 } },
  },
  moon: {
    name: 'Unpaid Intern', text: 'It works while you panic.', color: '#d8d0ff', group: 'gun', main: 'moon', max: 1,
    legendary: { plus: { moon: 1 } },
  },
  cheque: {
    name: 'Blank Cheque', text: 'Somebody will pay for this.', color: '#7dffb0', group: 'gun', main: 'cheque', max: 1, not: ['one', 'last', 'retreat'],
    legendary: { plus: { cheque: 1 }, more: { damage: 0.35 } },
  },
  vacuum: {
    name: 'Vacuum Cleaner', text: 'Nobody asked for a clean house.', color: '#7a5cff', group: 'bullet', main: 'vacuum', max: 1, not: ['one'],
    legendary: { plus: { vacuum: 1 }, less: { reload: 0.8 } },
  },
  piano: {
    name: 'Special Delivery', text: 'Cloudy, with a chance of piano.', color: '#d8b08a', group: 'risk', main: 'piano', max: 1,
    legendary: { plus: { piano: 1 } },
  },
  sale: {
    name: 'Clearance Sale', text: 'Everything must go.', color: '#ff4f7a', group: 'gun', main: 'sale', max: 1,
    legendary: { plus: { sale: 1 }, more: { damage: 0.3 }, less: { reload: 0.75 } },
  },
  copy: {
    name: 'Plagiarism', text: 'We had the same idea. Yours.', color: '#ff9af0', group: 'risk', main: 'copy', max: 1,
    legendary: { plus: { copy: 1 }, more: { damage: 0.1, maxHp: 0.1 } },
  },
} satisfies Record<string, Kind>;
