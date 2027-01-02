// Main tuning values. Distances in metres, times in seconds.
export const TICK_RATE = 60;
export const DT = 1 / TICK_RATE;
/**
 * Online: how far back a delayed player's shots reach, as a share of the delay and in steps (200 ms). It depends on how far
 * away the nearest opponent is: near up to from metres, far beyond to metres. Smaller shares make the delayed player lose more
 * fights against an equal opponent, larger ones win more, and close fights need more. Measured with npm run check:fair.
 */
export const REWIND = { near: 1, far: 0.75, from: 9, to: 16 };
export const MAX_LAG = 12;

export const MOVE = {
  speed: 9,
  groundAccel: 95,
  airAccel: 42,
  gravity: 28,
  maxFall: 38,
  jump: 11,
  doubleJump: 10.5,
  ceiling: 25, // from this height on, neither a jump in the air nor a shot down carries anybody up. The highest platform is at 17
  coyote: 0.1,
  jumpBuffer: 0.12,
  iceAccel: 14, // grip on ice, also to stop
  thinnest: 0.4, // no box of an arena is thinner. Decides how fast players can get, see topSpeed
};

/**
 * Bouncy walls: the slowest and the fastest they throw somebody back, how much faster than before, and how fast up.
 * up is not 7: such a jump would come down exactly at the height where it began, where rounding decides whether that is the ground.
 */
export const BOUNCY = { least: 15, most: 26, more: 1.1, up: 7.1 };

export const BODY = { half: 0.5, height: 1.5 };

export const GUN = {
  damage: 25,
  bulletSpeed: 46,
  bulletGravity: 12, // 1.1 m on 20 m
  bulletSize: 0.16,
  bulletLife: 3, // at the normal speed. Every other one flies just as far, see flightOf
  longestLife: 20, // very slow ones do not get that far. More than a few would fill the arena for minutes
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
  fastest: 80, // the most speed of a blocked bullet
  rest: 0.7, // seconds without a shield after every block, whatever the cards say. Without it, five cards give a shield that never ends
};

/**
 * Values of the special cards. What a card adds to a player is in kinds.ts. Damage of moon, shove, stomp, ram, piano and
 * vacuum is a part of the damage of a whole shot, see shotDamage in powers.ts.
 */
export const POWER = {
  pelletsMost: 125, pelletsEcho: 75, // bullets of one shot, and with Echo Chamber. With more, a shot would push the last one out of the air before it arrives. See useful in offer.ts
  bulletsEach: 400, // bullets of one player in the air. The oldest makes room, but no Vacuum Cleaner, to protect slow computers
  changeMost: 140, // blocked bullets that Keep the Change holds. More would make one shot after a few blocks too strong
  lastMore: 0.5, lastSize: 3, // more: for each bullet of the magazine. size: of the last bullet, whatever the number of cards
  coin: [0.5, 2], // damage of an unlucky and a lucky shot
  recoilUp: 14, // fastest way up by shooting down
  chequeCost: 2, chequeStop: 10, // health for each shot, and the health that always stays
  oneDamage: 3.2, oneMore: 0.07, // more: for each bullet that other cards add, because the gun has no room for them
  bloomMore: 2, // for each second of the flight
  pierceDamage: 0.8,
  pierceSide: 6.05, pierceFloor: 2.1, pierceRoom: 1.5, pierceWalls: 100, // thickest floor from the side (6 m), also the widest from above, and the thickest from above or below. room: free air below such a floor. walls: whatever is higher stands around a room, see opens in bullets.ts
  backAfter: 0.7, backDamage: 1.3, backCatch: 1.6,
  chillTime: 1.2, chillSlow: 0.3,
  markTime: 3, markMore: 0.5, markTeam: 0.2,
  pepTime: 4, pepReach: 10, pepMore: 0.35,
  parryTime: 0.15, parryDamage: 2, parryCooldown: 0.5,
  flyTime: 3, flyMore: 0.3,
  stompFrom: 9, stompReach: 4.5, stompDamage: [0.32, 1.4], stompMore: 0.08, stompPush: 9, // stompFrom: slowest fall that counts. stompMore: for each m/s above it
  wrapFrom: 10, wrapDamage: 0.6, // smallest damage that counts as a hit, and what is left of it
  moodBelow: 0.5, moodMore: 0.4, // half of these bonuses is for the speed: Bad Mood, Victory Lap, Early Bird
  lapHeal: 30, lapMore: 0.3,
  retreatMore: 0.55, // speed
  ghostTime: 3.5, ghostBack: 0.25, // back: the part of the health that whoever knocks somebody out as a ghost comes back with
  angleEvery: 8,
  rushReach: 6, rushSpeed: 0.45,
  moonEvery: 0.9, moonDamage: 0.4, moonReach: 24, moonSpeed: 40,
  hangFall: 4, // fastest fall while shooting
  earlyTime: 6, earlyMore: 0.4,
  shoveReach: 5, shoveUp: 0.5, shovePush: 16, shoveDamage: 0.5,
  burnTime: 3, burnTicks: 3, // the damage of a burn comes in so many parts
  napAfter: 1, napHeal: 0.24, // seconds without moving, then the part of all it can heal that comes per second
  packDamage: 0.5, packSpread: 0.6,
  packPush: 0.3, // part of the push of a blast that those of small ones have. With all of it, three at the foot of a wall throw people up to 20 m high
  clingTime: 4, clingNear: 2.2, clingBlast: 2.6, clingDamage: 1.6,
  echoAfter: 0.5,
  ramFrom: 7, ramEvery: 0.8, ramPush: 20, ramDamage: 1.4,
  vacuumEvery: 6, // every so many shots
  vacuumTime: 1.5, vacuumReach: 10, vacuumPull: 8, vacuumBlast: 4.5, vacuumDamage: 2.5, vacuumOpens: 2.5,
  splash: 0.6, // part of the damage that a blast does to those it has not hit directly
  pianoBelow: 0.5, pianoDamage: 2.2, pianoHang: 0.65, pianoHeight: 6, pianoSpeed: 45, pianoFall: 4, pianoSize: 2, // below: the part of the health of the enemy. hang: seconds above the head before it falls
  saleEach: 3, saleLeast: 9, // each: bullets for one that was used. least bullets of one sale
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
  intro: 5, // the arena from above, before every countdown. 0 leaves it out
  countdown: 2.4,
  overTime: 2.2,
  reveal: 4, // time to see which cards everybody has taken, when it is one or two
  revealMore: 2, // on top of it with three or four, and once more from five on
  revealNext: 2, // the same when the next starting card follows
  botPick: [1, 3], // a bot takes a card after a time between these
};

/** Doll Shop: after so many seconds without moving somebody passes for a doll, and after so many the dolls this near turn their heads and give them away. */
export const DOLLS = { hides: 0.5, stares: 4, near: 8 };
/**
 * Laundry Day: sheets hang from the height top down to hem. Every so many seconds a gust holds them up for a while, for the first time after first.
 * sign: so long before, the wind gets stronger.
 */
export const SHEETS = { top: 3.2, hem: 0.5, every: 12, up: 2, first: 7, sign: 1.4 };

export const BOT = {
  reactionTicks: 11,
  aimError: 0.065, // radians-like: error in metres per metre of distance
  aimFollow: 9,
  dropGuess: 2 / 3, // how much of the fall of a bullet it expects. With all of it, twice as many shots would hit on 30 m
  blockChance: 0.4,
  fallBlockChance: 0.5,
  dodgeChance: 0.3,
  careless: 0.4, pressed: 7, careful: 5, // how often it backs away without a look behind from somebody nearer than so many metres, and for how many seconds not again
  feetFrom: 9, // so near it notices feet below a sheet
  dollChance: 0.4, // in Doll Shop, to shoot at what may be a doll
  preferredDistance: 12,
  keepTarget: 1, // seconds before it looks for another opponent
  patience: 1.2, // seconds on one spot before it tries something else
  search: 6, // seconds without seeing its opponent before it looks elsewhere, too
  elbowRoom: 3, // distance it likes to keep from teammates
  heed: 0.5, // seconds before it does something about slime, an open Vacuum Cleaner, or an edge that it has stepped over
  burstJump: 0.7, // seconds before a Vacuum Cleaner bursts that it jumps
  swift: 0.85, // the part of its speed that it keeps in the air before it lands where nobody can fall off
};
