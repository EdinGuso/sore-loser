// Main tuning values. Distances in metres, times in seconds.
export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;
/**
 * Online: how far back a delayed player's shots reach, as a share of the delay and in steps (200 ms).
 * With 0 the delayed player loses more rounds against an equal opponent, with 1 they win more, because
 * their bullets then arrive sooner than the opponent's. Measured with npm run check:fair.
 */
export const REWIND = 0.75;
export const MAX_LAG = 12;

export const MOVE = {
  speed: 9,
  groundAccel: 95,
  airAccel: 42,
  gravity: 28,
  maxFall: 38,
  jump: 11,
  doubleJump: 10.5,
  coyote: 0.1,
  jumpBuffer: 0.12,
};

export const BODY = { half: 0.5, height: 1.5 };

export const GUN = {
  damage: 25,
  bulletSpeed: 46,
  bulletGravity: 4,
  bulletSize: 0.16,
  bulletLife: 3,
  fireInterval: 0.28,
  ammo: 6,
  reload: 1.3,
  spread: 0.006,
  knockback: 0.16, // speed added per point of damage
};

export const HEALTH = 100;

export const BLOCK = {
  active: 0.35,
  cooldown: 3.5,
  reach: 1.0, // how far beyond the body the shield catches bullets
  reflectSpeed: 1.15,
};

export const FALL = {
  y: -9, // height of the energy field below the arena
  damage: 30,
  bounce: 27,
  maxRadius: 34, // invisible outer boundary
  rise: 1, // speed of the field after the time limit of a fight
  noBlock: 30, // seconds after the time limit from which a block no longer saves
};

export const ROUND = {
  countdown: 2.4,
  overTime: 2.2,
  reveal: 0.8, // time to see which cards were taken
  botPick: [1, 3], // a bot takes a card after a time between these
};

export const BOT = {
  reactionTicks: 11,
  aimError: 0.065, // radians-like: error in metres per metre of distance
  aimFollow: 9,
  blockChance: 0.4,
  fallBlockChance: 0.5,
  dodgeChance: 0.3,
  preferredDistance: 12,
  keepTarget: 1, // seconds before it looks for another opponent
  elbowRoom: 3, // distance it likes to keep from teammates
};
