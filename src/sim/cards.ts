import { BLOCK, GUN, HEALTH } from './config.ts';

export interface Stats {
  damage: number; bulletSpeed: number; bulletSize: number; fireInterval: number;
  ammo: number; reload: number; pellets: number; spread: number; bounces: number;
  homing: number; blast: number; lifesteal: number; maxHp: number; size: number;
  blockCooldown: number;
}

export interface Card {
  name: string; text: string; good: string[]; bad: string[]; color: string;
  apply: (s: Stats) => void;
}

const TABLE = {
  big: {
    name: 'Big Shot', text: 'Bullets the size of melons.', color: '#ff9d2e',
    good: ['+40% damage', '+80% bullet size'], bad: ['+0.2 s reload'],
    apply: (s) => { s.damage *= 1.4; s.bulletSize *= 1.8; s.reload += 0.2; },
  },
  rapid: {
    name: 'Trigger Happy', text: 'Hold the button and hope.', color: '#ffd83d',
    good: ['+65% fire rate', '+4 ammo'], bad: ['-15% damage'],
    apply: (s) => { s.fireInterval /= 1.65; s.ammo += 4; s.damage *= 0.85; },
  },
  buck: {
    name: 'Buckshot', text: 'Aiming is optional up close.', color: '#ff6b4a',
    good: ['+2 bullets per shot'], bad: ['-40% damage per bullet', 'More spread'],
    apply: (s) => { s.pellets += 2; s.damage *= 0.6; s.spread += 0.035; },
  },
  bounce: {
    name: 'Rubber Rounds', text: 'Shoot around corners.', color: '#5dff8f',
    good: ['+2 bullet bounces', '+10% damage'], bad: [],
    apply: (s) => { s.bounces += 2; s.damage *= 1.1; },
  },
  homing: {
    name: 'Seeker', text: 'Bullets that hold a grudge.', color: '#c77dff',
    good: ['Bullets home in'], bad: ['-20% bullet speed'],
    apply: (s) => { s.homing += 1; s.bulletSpeed *= 0.8; },
  },
  boom: {
    name: 'Boom', text: 'Also good for jumping.', color: '#ff4d6d',
    good: ['Bullets explode', 'Blast pushes you too'], bad: ['-20% fire rate'],
    apply: (s) => { s.blast += 2.4; s.fireInterval *= 1.25; },
  },
  vampire: {
    name: 'Vampire', text: 'Take back what is yours.', color: '#e0284f',
    good: ['Heal 35% of damage dealt'], bad: [],
    apply: (s) => { s.lifesteal += 0.35; },
  },
  tank: {
    name: 'Big Boy', text: 'More of you to love.', color: '#4dabff',
    good: ['+50% health'], bad: ['You get bigger'],
    apply: (s) => { s.maxHp *= 1.5; s.size = Math.min(1.7, s.size * 1.14); },
  },
  reload: {
    name: 'Fast Hands', text: 'Blink and it is loaded.', color: '#3de8e0',
    good: ['-45% reload time', '+1 ammo'], bad: [],
    apply: (s) => { s.reload *= 0.55; s.ammo += 1; },
  },
  guard: {
    name: 'Quick Guard', text: 'Return to sender, often.', color: '#8fa8ff',
    good: ['-40% block cooldown', '+15% health'], bad: [],
    apply: (s) => { s.blockCooldown *= 0.6; s.maxHp *= 1.15; },
  },
} satisfies Record<string, Card>;

export type CardId = keyof typeof TABLE;
export const CARDS: Record<CardId, Card> = TABLE;
export const CARD_IDS = Object.keys(CARDS) as CardId[];
/** For everything that comes from outside. */
export const isCardId = (x: unknown): x is CardId => typeof x === 'string' && Object.hasOwn(CARDS, x);

export function statsFor(cards: CardId[]): Stats {
  const s: Stats = {
    damage: GUN.damage, bulletSpeed: GUN.bulletSpeed, bulletSize: GUN.bulletSize,
    fireInterval: GUN.fireInterval, ammo: GUN.ammo, reload: GUN.reload, pellets: 1,
    spread: GUN.spread, bounces: 0, homing: 0, blast: 0, lifesteal: 0,
    maxHp: HEALTH, size: 1, blockCooldown: BLOCK.cooldown,
  };
  for (const id of cards) CARDS[id].apply(s);
  // Limits that keep long matches playable.
  s.fireInterval = Math.max(0.06, s.fireInterval);
  s.reload = Math.max(0.25, s.reload);
  s.blockCooldown = Math.max(0.8, s.blockCooldown);
  s.pellets = Math.min(13, s.pellets);
  s.bulletSize = Math.min(1.4, s.bulletSize);
  s.spread = Math.min(0.2, s.spread);
  s.blast = Math.min(8, s.blast);
  s.maxHp = Math.round(s.maxHp);
  return s;
}
