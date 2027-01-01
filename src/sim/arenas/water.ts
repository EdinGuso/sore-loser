// Arenas with water.
import type { Box } from '../math.ts';
import { floor, cover, skin, move, pair, pads, belts, spawns, named } from './kit.ts';
import type { Pad, Belt } from './kit.ts';

// The picture of Walk the Plank is in src/view/arenas/props/plank.ts, those of the others are in water.ts beside it.

/**
 * Plughole: the water in a bathtub of 2 X by 2 Z. It runs along both long sides, turns the corner at x, and goes from both ends into the
 * hole, which is 2 hole by 2 z wide. It reaches over the edge of the hole, or people would stop there, and turns only 1 m from the middle, or
 * they would pass beside it.
 */
const water = (X: number, Z: number, x: number, z: number, hole: number): Belt[] => [
  ...belts((x - X) / 2, 0, -(Z + z) / 2, X + x, Z - z, 5, 0), ...belts((X + x) / 2, 0, -(Z + 1) / 2, X - x, Z - 1, 0, 5), ...belts(-(X + hole - 1.4) / 2, 0, 0, X - hole + 1.4, 2 * z, 5, 0),
];
/** Its ground with the hole, and the rim around it. */
const tub = (X: number, Z: number, z: number, hole: number): Box[] => [
  ...pair(floor(0, 0, -(Z + z) / 2, 2 * X, Z - z, 1.8)), ...pair(floor(-(X + hole) / 2, 0, 0, X - hole, 2 * z, 1.8)),
  ...pair(skin('enamel', floor(-X - 1.5, 1.5, 0, 3, 2 * Z, 3.3))), ...pair(skin('enamel', floor(0, 1.5, -Z - 1.5, 2 * X + 6, 3, 3.3))),
];
/** A rubber duck to stand on. Its head hides one. */
const duck = (x: number, z: number): Box[] => [...pair(skin('floater', floor(x, 1.1, z, 4.6, 3, 1.1))), ...pair(skin('beak', cover(x - 1.3 * Math.sign(x), 1.1, z, 1.8, 1.9, 1.8)))];
const soap = (x: number, z: number, w: number, d: number): Box[] => pair(skin('soap', floor(x, 1.1, z, w, d, 1.1)));
const shampoo = (x: number, y: number, z: number, w: number, d: number): Box[] => pair(skin('shampoo', cover(x, y, z, w, 2.2, d)));
/** A tap on the rim, and its spout to stand on. */
const tap = (x: number, Z: number): Box[] => [...pair(skin('valves', cover(x, 1.5, -Z - 2, 3, 2, 1))), ...pair(skin('spout', floor(x, 4.1, -Z - 0.6, 1.8, 3.8, 0.6)))];

/**
 * Flamingo Crossing: two birds of a lane, which wade along z from there as far as it says, and the other two after half a turn. A back to stand on, a neck to hide
 * behind. back: this one looks against the way of its lane. It starts at the other end and half a period later, so it still goes along with the others.
 */
const flamingo = (x: number, top: number, z: number, far: number, period: number, phase: number, back = false): Box[] => {
  const at = back ? z + far : z, way = back ? -far : far, go = (b: Box): Box[] => pair(move(b, 0, 0, way, period, phase + (back ? 0.5 : 0), 0.06));
  return [...go(skin('flamingo', floor(x, top, at, 3.6, 5.2, 0.9))), ...go(skin('neck', cover(x, top, at + Math.sign(way) * 1.8, 1.3, 2.6, 1.5)))];
};
/**
 * Leaves on stalks for whoever misses a bird. Deep enough that people of a normal size are not pushed by the birds above, and high enough that two jumps lead back up.
 * They lie so close that nobody falls between two of them, and reach below the birds, or whoever misses the next jump lands in the river.
 */
const lilies = (x: number, ...z: number[]): Box[] => z.flatMap((at) => pair(skin('lily', floor(x, -2, at, 5, 4.8, 0.5))));
/** So low that one sees and shoots over it from the birds, and only just hides behind it. */
const bush = (x: number, z: number, d: number): Box[] => pair(skin('bush', cover(x, 0, z, 1.2, 1.55, d)));
/** The trunk at the end of the river, where nothing moves, with two stumps. */
const trunk = (z: number, half: number, d: number): Box[] => [...pair(skin('trunk', floor(0, 0, z, 2 * half, d, 1.2))), ...pair(skin('stump', cover(-half * 0.36, 0, z - 0.6, 1.3, 1.5, 1.3))), ...pair(skin('stump', cover(half * 0.36, 0, z + 0.6, 1.3, 1.5, 1.3)))];
/** The crown is the highest place, and there is one for each side. The way up starts from the nest or the hill. Below it there is room for the largest player. */
const palm = (x: number, z: number, w: number): Box[] => [...pair(skin('palm', cover(x, 1.8, z, 1, 4.6, 1))), ...pair(skin('fronds', floor(x, 7, z, w, w, 0.6)))];

/**
 * Walk the Plank: a ship from x to x2, z deep to both sides, with a bow that is narrower at its nose and a stern of steps. The other one comes after half a turn.
 * All planks, yards and steps lie so that a whole metre runs along both of a pair, because bots look for ways only there.
 */
const galleon = (x: number, x2: number, z: number, bow: number, stern: number): Box[] => {
  const mid = (x + x2) / 2, w = x2 - x;
  return [
    skin('galleon', floor(mid, 0, 0, w, 2 * z, 7)), skin('prow', floor(mid, 2.4, bow / 2 - z / 2, w, z + bow, 2.4)), skin('nose', floor(mid, 2.4, -z - 1.7, w - 5, 3.4, 9.4)),
    skin('quarter', floor(mid, 2.4, (z + stern) / 2, w, z - stern, 2.4)), skin('bulwark', cover(x + 0.25, 0, (stern + bow) / 2, 0.5, 0.9, stern - bow)),
  ].flatMap(pair);
};
/** Its top is the first step to a yard. */
const cabin = (x: number, z: number, d: number): Box[] => pair(skin('cabin', floor(x, 2.6, z, 4, d, 2.6)));
/** A mast that stands on a cabin and ends in its crow's nest, so that nobody can stand on its top. The yard runs past it, high enough for the largest players below. */
const rigging = (x: number, z: number, out: number, from: number, tip: number): Box[] => [
  skin('timber', cover(x, 2.6, z - 2 * out, 1.1, 4.8, 1.1)), skin('crowsnest', floor(x, 7.8, z - 2 * out, 3.4, 3.4, 0.4)), skin('yard', floor((from + tip) / 2, 5.2, z, tip - from, 2, 0.4)),
].flatMap(pair);
const gangplank = (x: number, tip: number, z: number): Box[] => pair(skin('gangplank', floor((x + tip) / 2, 0, z, tip - x, 1.8, 0.4)));
/** A piece of the sea monster that looks out of the sea, w wide and d long. */
const hump = (z: number, top: number, w: number, d: number): Box[] => { const b = skin('hump', floor(0, top, z, w, d, 6)); return z ? pair(b) : [b]; };
/** The rest of it: its back just below the humps, and its head at one end, which is as large as its tail at the other. */
const monster = (z: number, w: number): Box[] => [skin('spine', floor(0, -4, 0, 3.2, 2 * z - 4, 4.5)), ...pair(skin('monster', floor(0, 1, -z, w, 4.8, 9.5)))];
/** A rowing boat. In the large arena it is one long one, because who jumps from boat to boat hits the plank above. */
const dinghy = (x: number, z: number, d: number): Box[] => pair(skin('dinghy', floor(x, -2.4, z, 3.2, d, 0.9)));
const bulwark = (x: number, from: number, to: number): Box[] => pair(skin('bulwark', cover(x, 0, (from + to) / 2, 0.5, 0.9, to - from)));
const cannon = (x: number, z: number, y = 0): Box[] => pair(skin('cannon', cover(x, y, z, 1.9, 1.3, 1.3)));
const keg = (x: number, z: number, y = 0): Box[] => pair(skin('keg', cover(x, y, z, 1.4, 1.7, 1.4)));
const loot = (x: number, z: number, y = 0): Box[] => pair(skin('loot', cover(x, y, z, 1.5, 1.3, 2.2)));
const bananas = (x: number, z: number, w = 2, h = 1.4, d = 2): Box[] => pair(skin('bananas', cover(x, 0, z, w, h, d)));
/** What gave the poop deck its name. */
const privy = (x: number, z: number, y: number): Box[] => pair(skin('privy', cover(x, y, z, 1.7, 2.4, 1.7)));

/**
 * Belly Flop: the boards of one tower, all given for the first team. 3 and 9 run over the water at z, 6 at -z, so that below the end of each board, on the other side, the next one of the
 * other tower lies in the same line. The last metre throws everybody up to it. The ends are chosen so that whoever just runs on lands behind the end of the next board and not on it, and so that the
 * largest player does not hit the board above. x: the front of the platforms, w: how wide the boards are, s: the size of a platform.
 */
const THROW = 15.5, TIP = 1.2, ENDS = { three: -4, six: 2, nine: -6.5 };
const springboard = (x: number, end: number, y: number, z: number, w: number): Box[] => pair(skin('springboard', floor((x + end) / 2, y, z, end - x, w, 0.4)));
const tip = (end: number, y: number, z: number, w: number): Pad[] => [1, -1].map((s) => ({ x: s * (end - TIP / 2), y, z: s * z, w: TIP, d: w, up: THROW }));
const tips = (z: number, w: number): Pad[] => [...tip(ENDS.three, 3, z, w), ...tip(ENDS.six, 6, -z, w), ...tip(ENDS.nine, 9, z, w)];
const landing = (x: number, y: number, z: number, w: number, d = w): Box[] => pair(skin('landing', floor(x, y, z, w, d, 0.6)));
const stair = (x: number, y: number, z: number, w: number): Box[] => pair(skin('stair', floor(x, y, z, w, w, 0.5)));
/** Shows how high its platform is, and hides one person. */
const height = (x: number, y: number, z: number): Box[] => pair(skin('height', cover(x, y, z, 0.5, 2, 1.3)));
const diving = (x: number, z: number, w: number, s: number): Box[] => [
  ...landing(x - s / 2, 3, z, s), ...landing(x - s / 2 - 0.8, 6, -z, s + 1.6, s), ...landing(x - s / 2 - 0.8, 9, z, s + 1.6, s),
  ...[8.4, 5.4].flatMap((h, i) => pair(skin('pillar', cover(x - s - 0.8, 0, i ? -z : z, 1.6, h, 3)))),
  ...springboard(x, ENDS.three, 3, z, w), ...springboard(x, ENDS.six, 6, -z, w), ...springboard(x, ENDS.nine, 9, z, w),
  ...[3, 6, 9].flatMap((y) => height(x - 0.4, y, (y === 6 ? -1 : 1) * (z + s / 2 - 0.65))),
];
/** Its water and what is around it. X, Z: half of the water, back: how far the ground behind it goes. The jury sits in the way of whoever walks around. */
const pool = (X: number, Z: number, back: number, jury: number): Box[] => [
  skin('pool', floor(0, -1.5, 0, 2 * X, 2 * Z, 0.9)), ...pair(skin('poolside', floor(-(X + back) / 2, 0, 0, back - X, 2 * Z + 3.2, 2.4))), ...pair(skin('poolrim', floor(0, 0, Z + 0.8, 2 * X, 1.6, 2.4))),
  ...pair(skin('jury', floor(0, 1.2, Z + 1, 2.5 * jury + 1.5, 3.6, 2.7))), ...Array.from({ length: jury }, (_, i) => pair(skin('penguin', cover((i - (jury - 1) / 2) * 2.5, 1.2, Z + 2.1, 1.4, 1.9, 1.4)))).flat(),
];
const waves = (X: number, Z: number): Belt[] => [-Z / 2, Z / 2].flatMap((z) => belts(-X / 2, -1.5, z, X, Z, -5, 0));
/** An air mattress that looks towards the other side. */
const crocodile = (x: number, z: number): Box[] => [...pair(skin('crocodile', floor(x, 0, z, 4.6, 3.8, 1.5))), ...pair(skin('snout', floor(x + 3.5, 0, z, 2.4, 2.4, 1.5))), ...pair(skin('eyes', cover(x + 1.4, 0, z, 1.4, 1.3, 1.6)))];
const melon = (x: number, z: number): Box[] => pair(skin('melon', floor(x, 0, z, 4.4, 3, 1.5)));
const cabins = (x: number, z: number, d: number): Box[] => pair(skin('cabins', cover(x, 0, z, 1.4, 2.6, d)));
const coolbox = (x: number, z: number): Box[] => pair(skin('coolbox', cover(x, 0, z, 2, 1.4, 1.4)));
const penguin = (x: number, y: number, z: number): Box[] => pair(skin('afraid', cover(x, y, z, 1.4, 1.9, 1.4)));

export const WATER_ARENAS = named([
  {
    name: 'Plughole', fits: [1, 4],
    text: 'Stand still, and the water takes you down the drain.',
    palette: { sky: '#0c3a4a', low: '#d07ab0', body: '#1f9a8a', top: '#d2d6ba', cover: '#9a4ae0', glow: '#ffd0f0', accent: '#5dffc0', field: '#8a30e8' },
    boxes: [
      // Whatever stands in the water is where a stream begins, or behind something else, so that it stops only few people.
      ...tub(17, 11.5, 3.2, 2.8), ...tap(0, 11.5), ...shampoo(-17.6, 1.5, 0, 1, 11),
      ...duck(-14.5, -9.9), ...soap(15.3, 1.8, 3.2, 2.6), ...shampoo(-6.6, 0, -3.2, 4, 1),
    ],
    belts: water(17, 11.5, 12, 3.2, 2.8),
    spawns: spawns([-19.1, 1.5, -1.4], [-19.1, 1.5, 1.4], [-19.1, 1.5, -4.2], [-19.1, 1.5, 4.2]),
    large: {
      boxes: [
        ...tub(23, 14, 4.5, 3.6), ...tap(-8, 14), ...shampoo(-23.6, 1.5, 0, 1, 14),
        ...duck(-20.5, -12.3), ...soap(21.2, 2.6, 3.4, 3.6), ...soap(-11, -6.5, 5, 3.2), ...duck(1.4, -6.5), ...shampoo(-6.4, 0, -4.4, 4, 1), ...shampoo(-4, 0, -11.4, 3, 1),
      ],
      belts: water(23, 14, 17.6, 4.5, 3.6),
      spawns: spawns([-25.1, 1.5, -1.4], [-25.1, 1.5, 1.4], [-25.1, 1.5, -4.2], [-25.1, 1.5, 4.2]),
    },
  },
  {
    name: 'Flamingo Crossing', fits: [1, 4],
    text: 'No bridge, but flamingos. Hop from back to back while they wade past.',
    palette: { sky: '#1a9a94', low: '#ffd0f0', body: '#6a5a4a', top: '#d8cc94', cover: '#3f8a3a', glow: '#fff6d0', accent: '#ff4fa8', field: '#0aa88a' },
    boxes: [
      // From the bank to the island it is further than two jumps carry, also from a bush. So a flamingo is always the quickest way.
      ...pair(floor(-20.1, 0, 0, 5.6, 33.6, 9)), ...trunk(15.4, 17.3, 2.6),
      // At both ends of a lane there is room for the largest player, 3 m wide, or a bird would push them against the trunk.
      ...flamingo(-13, 0.6, -8.4, 6.7, 9, 0), ...flamingo(-13, 0.6, 1.7, 6.7, 9, 0, true),
      ...flamingo(-6.9, 1.2, 8.4, -6.7, 7.2, 0.3), ...flamingo(-6.9, 1.2, -1.7, -6.7, 7.2, 0.3, true),
      floor(0, 1.8, 0, 5.2, 10.4, 10.8), skin('nest', cover(0, 1.8, 0, 2, 2.2, 2)), ...palm(1.2, 4.6, 3.2), ...pair(floor(0, 0.6, 8.7, 4.6, 3.2, 9.6)),
      ...lilies(-9.95, -10.6, -5.3, 0, 5.3, 10.6), ...bush(-19, 0, 5.6), ...bush(-19, 9.6, 3.4), ...bush(-19, -9.6, 3.4),
    ],
    spawns: spawns([-20.5, 0, -1.4], [-20.5, 0, 1.4], [-20.5, 0, -9.6], [-20.5, 0, 9.6]),
    large: {
      boxes: [
        ...pair(floor(-22.4, 0, 0, 5.4, 38.4, 9)), ...trunk(18, 19.7, 2.7),
        ...[-11, -2.45, 6.1].flatMap((z, i) => [...flamingo(-15.4, 0.6, z, 4.9, 8, 0, i === 1), ...flamingo(-9.3, 1.2, -z, -4.9, 6.6, 0.3, i !== 1)]),
        floor(0, 1.8, 0, 10, 12.4, 10.8), floor(0, 4, 0, 5, 5, 2.2), ...palm(-3, 5.6, 3.8), ...pair(floor(0, 0.6, 10.4, 10, 4, 9.6)),
        ...pair(skin('nest', cover(-3.95, 1.8, -2, 1.9, 1.5, 1.9))), ...lilies(-12.35, -11.4, -5.7, 0, 5.7, 11.4),
        ...bush(-21.4, 0, 6.4), ...bush(-21.4, 10.4, 3.6), ...bush(-21.4, -10.4, 3.6),
      ],
      spawns: spawns([-22.9, 0, -1.8], [-22.9, 0, 1.8], [-22.9, 0, -10.4], [-22.9, 0, 10.4]),
    },
  },
  {
    name: 'Walk the Plank', fits: [1, 4],
    text: 'A monster ate the middle of every plank.',
    palette: { sky: '#2c1a68', low: '#f0a0a8', body: '#4a1c34', top: '#a89080', cover: '#8a2f4a', glow: '#fff2c0', accent: '#ff5fb0', field: '#10a088' },
    boxes: [
      ...galleon(-19, -7, 14, -10, 10), ...cabin(-13, 0, 11.2), ...rigging(-12, 0, 1, -14, -1.7), ...gangplank(-7, -1.5, 6.5), ...gangplank(-7, -1.5, -5.5),
      ...monster(13.2, 4.6), ...hump(0, -2, 5.6, 5.4), ...hump(6.2, -2.2, 6.6, 5.6), ...dinghy(-5.2, 3.4, 5),
      ...bulwark(-7.25, -10, -7.2), ...bulwark(-7.25, -3.8, -0.8), ...bulwark(-7.25, 8.2, 10), ...cannon(-7, 0),
      ...keg(-10.3, -2.4), ...keg(-17.4, 8.6), ...bananas(-13, 7.7), ...bananas(-13.6, -7.9), ...loot(-13.4, 12.4, 2.4), ...privy(-17.4, 12.4, 2.4),
    ],
    pads: [{ x: 0, y: -2, z: 0, w: 2, d: 2, up: 21.1 }],
    spawns: spawns([-16.8, 0, -1.6], [-16.8, 0, 1.6], [-16.8, 0, -4.8], [-16.8, 0, 4.8]),
    large: {
      boxes: [
        ...galleon(-20, -8, 20, -15.6, 14), ...pair(skin('quarter', floor(-14, 4.8, 18.5, 12, 3, 2.4))), ...cabin(-14, 6.5, 7), ...cabin(-14, -6.5, 7),
        ...rigging(-13.4, 7, 1, -15, -2), ...rigging(-13.4, -7, -1, -15, -2), ...pair(skin('yard', floor(-10, 5.2, 0, 1.6, 12, 0.4))),
        ...gangplank(-8, -2.2, 12.5), ...gangplank(-8, -2.2, 0.5), ...gangplank(-8, -2.2, -11.5),
        ...monster(17.6, 5.2), ...hump(0, -2, 6.8, 5.6), ...hump(6.5, -2.2, 6, 3.8), ...hump(11.8, -2.4, 7.2, 5), ...dinghy(-6.2, 0, 13),
        ...bulwark(-8.25, -15.6, -13.2), ...bulwark(-8.25, -9.8, -7.9), ...bulwark(-8.25, 6, 8.7), ...cannon(-8, -7.2), ...cannon(-8, 9.4),
        ...bananas(-13.8, 0, 2.4, 2.6, 2.6), ...keg(-12.6, 15.4, 2.4), ...keg(-13, -14.6), ...keg(-18.4, -12.6), ...bananas(-15.6, 12.7), ...loot(-17, 15.4, 2.4), ...privy(-18.4, 18.4, 4.8),
      ],
      pads: pads(0, -2.2, 7, 21.1),
      spawns: spawns([-17.8, 0, 4.8], [-17.8, 0, -4.8], [-17.8, 0, 8], [-17.8, 0, -8]),
    },
  },
  {
    name: 'Belly Flop', fits: [1, 4],
    text: 'Run to the end of a board. It throws you to the next one, on the other side.',
    palette: { sky: '#1c4a9a', low: '#b8e888', body: '#4a2fd0', top: '#ccc4a8', cover: '#c02850', glow: '#fffbe0', accent: '#7dff5a', field: '#c0209a' },
    boxes: [
      ...pool(9, 12, 19.6, 3), ...diving(-12, 6, 2.4, 5.6), ...stair(-14.6, 1.5, 12.1, 3), ...stair(-10.4, 4.5, 0, 3), ...stair(-17.2, 7.5, 0, 3), ...penguin(-18, 9, 4.2),
      ...cabins(-10.6, 0, 8), ...coolbox(-11.4, -10.6), ...crocodile(-5, -2),
    ],
    belts: waves(9, 12), pads: tips(6, 2.4),
    spawns: spawns([-15, 0, -1.4], [-15, 0, 1.4], [-12.8, 0, -1.4], [-12.8, 0, 1.4]),
    large: {
      boxes: [
        ...pool(12, 17, 25, 5), ...diving(-15.4, 8, 2.8, 6), ...stair(-18.4, 1.5, 15.4, 3.4), ...stair(-13.6, 4.5, 0, 3.4), ...stair(-21.6, 7.5, 0, 3.4), ...penguin(-22, 9, 6),
        ...cabins(-14, 0, 11.2), ...cabins(-20, 9.5, 3), ...coolbox(-15.4, 11.6), ...coolbox(-16.4, -13.4), ...crocodile(-7, -2.6), ...melon(-6.4, 4), ...melon(-4.6, -12),
      ],
      belts: waves(12, 17), pads: tips(8, 2.8),
      spawns: spawns([-21.6, 0, 1.6], [-21.6, 0, -1.6], [-18.4, 0, 1.6], [-18.4, 0, -1.6]),
    },
  },
]);
