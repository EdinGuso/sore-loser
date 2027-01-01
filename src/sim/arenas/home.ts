// Arenas at home.
import type { Box } from '../math.ts';
import { floor, cover, glass, ice, bouncy, skin, wall, move, pair, pads, belts, spawns, chimney, named } from './kit.ts';
import type { Pad, Sheet } from './kit.ts';

/** The Carpet Is Lava: furniture that stands in the energy field, given by its top. Nobody gets below it. */
const stand = (name: string, x: number, top: number, z: number, w: number, d: number): Box => skin(name, floor(x, top, z, w, d, top + 9.2));
/** Its back is towards the middle and hides the places to start: nobody on the seat sees over it. */
const couch = (x: number, long: number): Box[] => [stand('couch', x, -2.2, 0, 5.6, long), stand('backrest', x + 3.4, -0.6, 0, 1.2, long), ...[-1, 1].map((s) => stand('armrest', x + 0.6, -1, s * (long / 2 + 0.7), 6.8, 1.4))].flatMap(pair);
const easy = (x: number, z: number, s: number): Box[] => [stand('easy', x, -2.4, z, s, s), stand('easy', x, -0.2, z - s / 2 - 0.6, s, 1.2)].flatMap(pair);
const pillows = (x: number, z: number, w: number, d: number): Box[] => pair(stand('pillows', x, -4.4, z, w, d));
/** Nothing is nearer to its way than 3 m, the width of the largest player, but along its side. Or it would press somebody against that. */
const robot = (x: number, z: number, far: number, period: number): Box[] => pair(move(stand('robot', x, -4.6, z, 3, 3), far, 0, 0, period));

/**
 * Occupied: stalls side by side with their backs to z = back, open towards positive z, and the same for the other side. shut: which ones have a door.
 * The toilets are lift pads. The doors are glass and end above the floor, so that feet show below and can be shot.
 */
function stalls(left: number, back: number, n: number, shut: number[]): { boxes: Box[]; pads: Pad[] } {
  const wide = 3.2, deep = 4.6, all = Array.from({ length: n }, (_, i) => left + (i + 0.5) * wide);
  return {
    boxes: all.flatMap((x, i) => [
      ...pair(skin('cistern', cover(x, 0, back + 0.3, 1.8, 1.5, 0.6))), ...pair(cover(x + wide / 2, 0, back + deep / 2, 0.4, 2.8, deep)),
      ...(shut.includes(i) ? pair(skin('door', glass(cover(x, 0.7, back + deep - 0.2, wide - 0.5, 1.9, 0.4)))) : []),
    ]),
    pads: all.flatMap((x) => pads(x, 0, back + 1.45, 15, 1.3)),
  };
}
/** A wash basin for both sides, with a mirror that stands on it. */
const basin = (x: number, z: number, w: number): Box[] => [...pair(skin('basin', cover(x, 0, z, w, 1.2, 1.3))), ...pair(skin('mirror', cover(x, 1.2, z, w, 1.3, 0.4)))];
/** Caution, wet floor. */
const sign = (x: number, z: number): Box[] => pair(skin('sign', glass(cover(x, 0, z, 0.8, 1.3, 0.5))));
const [NEAR, FAR, MIDDLE] = [stalls(-13, -8.5, 4, [0, 2]), stalls(-18, -12.5, 5, [1, 3]), stalls(-4.8, 0.2, 3, [1])];

/** Bad Neighbours: furniture, and what else is needed for a quarrel. The street is at x = 0, on the right of the first house. Rooms are 3.4 m high. */
const sofa = (x: number, y: number, z: number): Box[] => pair(skin('sofa', cover(x, y, z, 1.7, 1.4, 3.4)));
const wardrobe = (x: number, y: number, z: number): Box[] => pair(skin('wardrobe', cover(x, y, z, 1, 2.6, 2.4)));
const fridge = (x: number, y: number, z: number): Box[] => pair(skin('fridge', cover(x, y, z, 1.5, 2.6, 1.5)));
const bath = (x: number, y: number, z: number): Box[] => pair(skin('bath', cover(x, y, z, 1.7, 1.3, 3.2)));
const speaker = (x: number, y: number, z: number): Box[] => pair(skin('speaker', cover(x, y, z, 1.5, 2.5, 1.9)));
const pane = (x: number, y: number, z: number, wide: number): Box[] => pair(skin('window', glass(cover(x, y, z, 0.4, 3, wide))));
/** A wall of a house. It hides the back of the rooms from the other side of the street, so sooner or later somebody has to go over. */
const inner = (x: number, y: number, z: number, long: number): Box[] => pair(skin('house', cover(x, y, z, 0.4, 3.4, long)));
const plank = (y: number, z: number, long: number): Box[] => pair(skin('plank', floor(0, y, z, long, 1.6, 0.4)));
/** The ground in the middle of the street reaches into the energy field. Or whoever falls beside it is thrown up below it again and again. */
const island = (w: number, d: number): Box => floor(0, 0, 0, w, d, 10.8);
const gnome = (x: number, z: number): Box[] => pair(skin('gnome', cover(x, 0, z, 1.2, 1.9, 1.2)));
/** Both houses: near is half the street, rooms how deep they are, garden how deep the yard behind them is. That one is open to the sky: everybody starts there, and its lift pads are the stairs. */
const house = (near: number, rooms: number, garden: number, long: number): Box[] => {
  const mid = -near - rooms / 2, back = -near - rooms - garden / 2;
  return [
    ...pair(skin('lawn', floor(-near - (rooms + garden) / 2, 0, 0, rooms + garden, long, 1.2))), ...pair(floor(mid, 4, 0, rooms, long, 0.6)), ...pair(skin('tiles', floor(mid, 8, 0, rooms, long, 0.6))),
    ...pair(skin('fence', cover(back - garden / 2 - 0.25, -1.2, 0, 0.5, 4.2, long + 1))),
    ...[-1, 1].flatMap((s) => [...pair(skin('house', cover(mid, -1.2, s * (long / 2 + 0.25), rooms, 9.2, 0.5))), ...pair(skin('fence', cover(back, -1.2, s * (long / 2 + 0.25), garden, 4.2, 0.5)))]),
  ];
};

/** Going Up: the height of a storey, with room for the largest players, and how thick its floor is. The beam of the lift leaves them room on top of its boxes, too. */
const STOREY = 5.25, SLAB = 0.7;
/** How deep the plate in the shaft lies while the lift is down, with room for the largest between them, and how thick the ground floors are, because their sides are the walls of the shaft. */
const PIT = 5.4, BASE = PIT + 0.4;
/** The wall of one storey between a house and the shaft of the lift, z deep to both sides, with doors 3.4 m wide at these places. The roof has only a low one. */
function doors(x: number, storey: number, z: number, at: number[]): Box[] {
  const ends = [-z, ...at.flatMap((d) => [d - 1.7, d + 1.7]), z], y = storey * STOREY, h = storey > 1 ? 1.3 : STOREY - SLAB, all: Box[] = [];
  for (let i = 0; i < ends.length; i += 2) if (ends[i + 1] - ends[i] > 0.4) all.push(skin('storey', cover(-x, y, (ends[i] + ends[i + 1]) / 2, 0.5, h, ends[i + 1] - ends[i])));
  return all.flatMap(pair);
}
/** The lift of w by d in the middle with two boxes to hide behind, and the beam above it. x: where its posts stand on the roofs. */
const lift = (w: number, d: number, x: number, period: number): Box[] => [
  ...[skin('lift', floor(0, 0, 0, w, d, 0.8)), ...pair(skin('crate', cover(-1.6, 0, 2.4, 2.4, 1.4, 1.4)))].map((b) => move(b, 0, 2 * STOREY, 0, period, 0, 0.16)),
  skin('winch', floor(0, 16.95, 0, 2 * x + 0.8, 1.2, 0.5)), ...pair(skin('winch', cover(-x, 2 * STOREY, 0, 0.8, 16.45 - 2 * STOREY, 0.8))),
];
/**
 * Comes up to the ground while the lift goes up, so nobody falls out of the shaft, and it brings out whoever is in it. The energy field could only throw them against
 * the lift or the houses. No floor, or bots would choose to go there.
 */
const plate = (w: number, d: number, period: number): Box => skin('pit', move(cover(0, -PIT - 0.8, 0, w + 0.3, 0.8, d + 0.3), 0, PIT, 0, period, 0, 0.16));
/** A floor of both houses, from x to x2. */
const storey = (n: number, x: number, x2: number, z: number): Box[] => pair(skin('carpet', floor(-(x + x2) / 2, n * STOREY, 0, x2 - x, 2 * z, n ? SLAB : BASE)));
const bed = (x: number, y: number, z: number): Box[] => pair(skin('bed', cover(x, y, z, 2.6, 1.2, 4)));
const plant = (x: number, y: number, z: number): Box[] => pair(skin('plant', cover(x, y, z, 1.6, 2.3, 1.6)));

/** Under the Bed: how high the space below the mattress is, so that nobody can jump twice there, and the top of the mattress. Not exactly 3 m, the height of somebody of 200%. */
const BED = { under: 3.05, top: 3.75 };
/** A piece of the mattress. */
const mattress = (x: number, z: number, w: number, d: number): Box => skin('mattress', floor(x, BED.top, z, w, d, BED.top - BED.under));
/** The board at one end of a bed, on two legs. Everybody but giants walks through below it. */
const bedEnd = (x: number, z: number, d: number, high: number): Box[] => [skin('bedboard', cover(x, BED.under, z, 0.8, high, d)), ...[-1, 1].map((s) => skin('leg', cover(x, 0, z + s * (d / 2 - 0.6), 1.2, BED.under, 1.2)))].flatMap(pair);
const pillow = (x: number, z: number, d: number): Box[] => pair(bouncy(cover(x, BED.top, z, 2.4, 1.4, d)));
/** A slipper, its toes to the right. */
const slipper = (x: number, z: number): Box[] => [...pair(skin('sole', cover(x, 0, z, 5, 0.5, 2.1))), ...pair(skin('toes', cover(x + 1.3, 0.5, z, 2.4, 1, 2.1)))];
const bunny = (x: number, z: number): Box[] => pair(skin('bunny', cover(x, 0, z, 1.9, 1.6, 1.9)));
const toys = (x: number, z: number, w: number, d: number): Box[] => pair(skin('toys', cover(x, 0, z, w, 2.3, d)));

/**
 * Sock Drawer. A drawer slides right through the chest at x and sticks out on both sides in turn. y: its floor. The front is only drawn and no block:
 * whoever is held back by the chest slides off over it and is never pushed against the wood, however large they are. For the same reason nothing stands
 * less than 3 m beside its way.
 */
const drawer = (x: number, z: number, y: number, dir: 1 | -1, phase: number): Box => move(skin('drawer', floor(x - dir * 5, y, z, 7.2, 5.7, 1)), dir * 10, 0, 0, 12, phase, 0.2);
/** A chest along z with three columns: a way through below a shelf in the middle, and two drawers above each other on both sides of it. */
const chest = (x: number, z: number): Box[] => [
  skin('chest', floor(x, 10.1, z, 5.4, 21.6, 2.05)), floor(x, 3.4, z, 4, 6, 0.6), ...[-10.05, -3.35, 3.35, 10.05].map((k) => skin('post', cover(x, 0, z + k, 4.6, 8.05, 0.7))), ...[-6.7, 6.7].map((k) => skin('shut', cover(x, 3.77, z + k, 4, 0.6, 6))),
];
const socks = (x: number, z: number, w = 2.2): Box => skin('socks', cover(x, 0, z, w, 1.5, w));
const folded = (x: number, z: number, w: number, d: number): Box => skin('folded', cover(x, 0, z, w, 2.4, d));

/** Laundry Day: a line with so many sheets, and the same after half a turn. */
const line = (x: number, z: number, along: Sheet['along'], many: number, w = 5): Sheet[] => Array.from({ length: many }, (_, i) => {
  const at = (i - (many - 1) / 2) * (w + 0.5), one: Sheet = { x: x + (along === 'x' ? at : 0), z: z + (along === 'z' ? at : 0), w, along };
  return [one, { ...one, x: 0 - one.x, z: 0 - one.z }];
}).flat();
const basket = (x: number, z: number, w = 2.4, h = 1.4): Box => skin('basket', cover(x, 0, z, w, h, w));
const washer = (x: number, z: number): Box => skin('washer', cover(x, 0, z, 2.4, 2.4, 2.4));
const powder = (x: number, z: number, w: number, d: number): Box => skin('powder', cover(x, 0, z, w, 2.4, d));

export const HOME_ARENAS = named([
  {
    name: 'Occupied', fits: [1, 3],
    text: 'Doors hide you, but not your feet. The toilets throw you over the walls.',
    palette: { sky: '#1c1450', low: '#5a4aa8', body: '#4a4468', top: '#b4bf8c', cover: '#6a3fb0', glow: '#f6ffe0', accent: '#ff4a9a', field: '#28c070' },
    boxes: [
      ...pair(floor(-8.5, 0, 0, 9, 17)), ...pair(floor(0, 0, -5.5, 8, 6)), ice(floor(0, 0, 0, 8, 5)),
      ...pair(wall(0, -8.8, 27.2, 0.6)), ...pair(wall(-13.3, 0, 0.6, 17)),
      ...NEAR.boxes, ...basin(-6.6, 1.4, 4.4), ...sign(-2.4, -1.4), ...pair(skin('cupboard', floor(-11.4, 2.4, 7.3, 3.2, 2.4, 2.4))),
    ],
    pads: NEAR.pads, belts: belts(-11.6, 0, 1.4, 2.4, 9, 0, 5),
    spawns: spawns([-8.2, 0, -5.5], [-5, 0, -5.5], [-11.4, 0, -5.5], [-1.8, 0, -5.5]), // two in the last one would see each other
    large: {
      boxes: [
        ...pair(floor(-16.5, 0, 0, 3, 25)), ...pair(floor(-11, 0, -7.75, 8, 9.5)), ...pair(floor(-11, 0, 7.75, 8, 9.5)), floor(0, 0, 0, 14, 25), ...pair(ice(floor(-11, 0, 0, 8, 6))),
        ...pair(wall(0, -12.8, 37.2, 0.6)), ...pair(wall(-18.3, 0, 0.6, 25)),
        ...FAR.boxes, ...MIDDLE.boxes, cover(0, 0, 0, 10, 2.8, 0.4), ...pair(cover(-4.8, 0, 2.5, 0.4, 2.8, 4.6)),
        ...basin(-9.4, 6.4, 5), ...sign(-8, -2.2), ...pair(skin('cupboard', floor(-16.2, 2.4, 10.8, 3.6, 3.4, 2.4))),
      ],
      pads: [...FAR.pads, ...MIDDLE.pads], belts: belts(-16.4, 0, 2.4, 2.4, 9, 0, 5),
      spawns: spawns([-16.4, 0, -9.5], [-10, 0, -9.5], [-3.6, 0, -9.5], [-13.2, 0, -9.5]),
    },
  },
  {
    name: 'Bad Neighbours', fits: [1, 4],
    text: 'Two houses, one narrow street, and everybody can look inside.',
    palette: { sky: '#12204a', low: '#e0d0a0', body: '#c0a89c', top: '#a89c8c', cover: '#8a2f6a', glow: '#fff0b8', accent: '#ff4f9a', field: '#1fa08a' },
    boxes: [
      ...house(3.2, 6.4, 4, 15), island(3, 6), ...inner(-9.4, 0, 0, 7.4), ...inner(-9.4, 4, 1.6, 7),
      ...pane(-3.4, 0, -4.8, 4.6), ...pane(-3.4, 0, 5.4, 3.6), ...pane(-3.4, 4, 0, 5.4),
      ...sofa(-5.4, 0, 0.8), ...fridge(-6.6, 0, -5.4), ...bath(-5.6, 4, -1.4), ...wardrobe(-6.8, 4, 2.8), ...chimney(-8, 8, -4.6), ...speaker(-4.6, 8, 3.4), ...sofa(-5, 8, -2.4), ...gnome(-12.8, 6.6),
      ...plank(4, -5.6, 6.4),
    ],
    pads: [...pads(-11.6, 0, -6, 18), ...pads(-11.2, 0, 5.8, 22.5), ...pads(0, 0, 2.2, 22.5, 1.4)],
    spawns: spawns([-11.8, 0, -1.4], [-11.8, 0, 1.4], [-11.8, 0, -3.3], [-11.8, 0, 3.3]),
    large: {
      boxes: [
        ...house(4, 7, 4.6, 34), island(4, 9), ...[-8, 8].flatMap((z) => inner(-10.8, 0, z, 10)), ...inner(-10.8, 4, -6.4, 9), ...inner(-10.8, 4, 6.4, 9),
        ...pane(-4.2, 0, -14, 5), ...pane(-4.2, 0, 7, 5), ...pane(-4.2, 4, -4.6, 5), ...pane(-4.2, 4, 14, 5),
        ...sofa(-6.4, 0, -8), ...fridge(-7.4, 0, -1.8), ...wardrobe(-7.6, 0, 5.6), ...sofa(-6.4, 0, 12.6), ...bath(-6.4, 4, -13.4), ...wardrobe(-7.4, 4, -4.6), ...sofa(-6.4, 4, 1.6), ...fridge(-7.4, 4, 13.4),
        ...chimney(-9.4, 8, -9), ...speaker(-5.6, 8, -7), ...speaker(-5.6, 8, 5), ...sofa(-6.6, 8, 11), ...bath(-7.4, 8, -1), ...gnome(-14.6, -5), ...gnome(-14.6, 8.4),
        ...pair(skin('hedge', cover(-0.9, 0, -2.7, 1, 1.4, 3))), ...plank(4, -9, 8), ...plank(8, -14, 8),
      ],
      pads: [...pads(-13.4, 0, -15, 18), ...pads(-13, 0, 0, 22.5), ...pads(-13.4, 0, 15, 18), ...pads(1.2, 0, -2.7, 22.5, 1.6)],
      spawns: spawns([-13.2, 0, -11], [-13.2, 0, -7], [-13.2, 0, 5.4], [-13.2, 0, 11]),
    },
  },
  {
    name: 'Going Up', fits: [1, 4],
    text: 'A big lift between two houses. Who gets off next, and on which floor?',
    palette: { sky: '#183a6a', low: '#8a7ac8', body: '#3a3050', top: '#a89a78', cover: '#c83a68', covers: ['#c83a68', '#58a838', '#8a5ae0'], glow: '#fff0b0', accent: '#ff5fc0', field: '#28b040' },
    boxes: [
      ...storey(0, 4.2, 18, 10.5), ...pair(floor(0, 0, -7.5, 8.4, 6, BASE)), ...storey(1, 4.2, 14, 9), ...storey(2, 4.2, 11, 9),
      ...doors(4.5, 0, 10.5, [-7.4, 2.4, 7.4]), ...doors(4.5, 1, 9, [-2.4]), ...doors(4.5, 2, 9, [3]), ...lift(8, 8.6, 5.2, 13),
      ...pair(cover(0, 0, -4.8, 5, 1.1, 0.4)), ...sofa(-9, 0, -1.6), ...fridge(-12.6, 0, 6), ...bed(-9, STOREY, 3), ...plant(-7.4, STOREY, -7), ...plant(-8.4, 2 * STOREY, -3), plate(8, 8.6, 13),
    ],
    pads: [...pads(-16, 0, 4, 20), ...pads(-12.6, STOREY, -4, 20)],
    spawns: spawns([-13, 0, -4], [-13, 0, 0], [-16, 0, -7], [-9, 0, -7]),
    large: {
      boxes: [
        ...storey(0, 5.2, 26, 14), ...pair(floor(0, 0, -9.85, 10.4, 8.3, BASE)), ...storey(1, 5.2, 22, 12.5), ...storey(2, 5.2, 16, 12.5), ...pair(floor(0, STOREY, -9, 10.4, 3.4, SLAB)),
        ...doors(5.5, 0, 14, [-9, 2.6, 9]), ...doors(5.5, 1, 12.5, [-9, -2.6, 9]), ...doors(5.5, 2, 12.5, [-6, 6]), ...lift(10, 11, 6.2, 13),
        ...pair(cover(0, 0, -6, 6, 1.1, 0.4)), ...pair(cover(0, 0, -11.6, 3, 1.4, 1.4)),
        ...sofa(-10.6, 0, 2.4), ...sofa(-12, 0, -9), ...fridge(-17.4, 0, 4.4), ...fridge(-10, 0, 10.6), ...plant(-17.4, 0, -5),
        ...bed(-11, STOREY, -4.4), ...bed(-14.4, STOREY, 6.4), ...fridge(-9.2, STOREY, 5), ...plant(-9, 2 * STOREY, 0), ...plant(-12.4, 2 * STOREY, 6.6), ...sofa(-12, 2 * STOREY, -6), plate(10, 11, 13),
      ],
      pads: [...pads(-24, 0, 6, 20), ...pads(-24, 0, -8, 20), ...pads(-18.6, STOREY, -2, 20)],
      spawns: spawns([-20, 0, 1.4], [-20, 0, -2.2], [-20, 0, 5], [-20, 0, -5.8]),
    },
  },
  {
    name: 'Under the Bed', fits: [1, 4],
    text: 'Too low to jump below, too open on top. The springs still work.',
    palette: { sky: '#141a4a', low: '#5a6ac0', body: '#5a3a5a', top: '#b87a9a', cover: '#a070e0', glow: '#fff0d0', accent: '#ffe23d', field: '#1fb89a' },
    boxes: [
      skin('rug', floor(0, 0, 0, 37, 29, 1.8)), ...pair(mattress(0, -5.4, 23, 7.6)), mattress(0, 0, 7, 3.2),
      ...bedEnd(-11.9, 0, 18.4, 2.6), ...pillow(-10, -5.4, 5.4), ...pillow(-10, 5.4, 5.4),
      ...toys(-13.8, 0, 1.6, 8), ...slipper(-6.2, 4.6), ...slipper(-8.2, 8.6), ...bunny(-4.4, -3.4), ...bunny(-8.6, -7), ...toys(3.4, -8.4, 3, 1.6),
    ],
    pads: [...pads(-7.2, 0, 0, 16.5, 2.4), ...pads(2.6, 0, -11.8, 17, 2.4), ...pads(-3, BED.top, 6, 15, 2.4), ...pads(4, BED.top, 4, 15, 2.4)],
    spawns: spawns([-16.2, 0, -1.2], [-16.2, 0, 1.2], [-16.2, 0, 3.4], [-16.2, 0, -3.4]),
    large: {
      boxes: [
        skin('rug', floor(0, 0, 0, 47, 42.6, 1.8)),
        ...[mattress(0, -14.4, 34, 4.2), mattress(0, -6.1, 34, 5.2), mattress(-13.8, -10.5, 6.4, 3.6), mattress(0, -10.5, 14, 3.6), mattress(13.8, -10.5, 6.4, 3.6)].flatMap(pair),
        ...bedEnd(-17.4, -10, 13.4, 3), ...bedEnd(17.4, -10, 13.4, 1.4), ...pillow(-15.4, -13.4, 5), ...pillow(-15.4, -6.6, 5),
        skin('nightstand', floor(0, BED.top, 0, 4.4, 4, BED.top)), skin('lamp', cover(0, BED.top, 0, 1.6, 2.4, 1.6)),
        ...toys(-18.6, 0, 1.6, 6.4), ...toys(-15, -9, 1.6, 6), ...slipper(-9.4, -13.4), ...slipper(-9, -5.4), ...slipper(-8, 7), ...slipper(-9, 15.6),
        ...bunny(-3, -10.5), ...bunny(4, -13), ...bunny(3, -5.6), ...toys(-9, 0, 1.6, 3), ...bunny(-13.5, 10), ...toys(15, -9, 1.6, 5),
      ],
      pads: [...pads(-8.8, 0, -10.5, 16.5, 2.4), ...pads(8.8, 0, -10.5, 16.5, 2.4), ...pads(0, 0, -19, 17, 2.4), ...pads(0, BED.top, -10.5, 15, 2.4), ...pads(-7.5, BED.top, -6, 15, 2.4), ...pads(7.5, BED.top, -14.3, 15, 2.4)],
      spawns: spawns([-21.4, 0, -1.2], [-21.4, 0, 1.2], [-21.4, 0, 3.6], [-21.4, 0, -3.6]),
    },
  },
  {
    name: 'Sock Drawer', fits: [1, 4],
    text: 'Drawers slide right through the chest. Ride one to the others, or go round.',
    palette: { sky: '#0a4a4a', low: '#c87a8a', body: '#5a4070', top: '#c884d4', cover: '#efe0b8', glow: '#fff6d0', accent: '#3dffb0', field: '#c01a9a' },
    boxes: [
      floor(0, 0, 0, 36, 30, 1.6), ...chest(0, 0),
      ...[drawer(0, -6.7, 1.1, 1, 0), drawer(0, -6.7, 5.4, -1, 0.25), folded(-13.2, 0, 1.6, 4.6), socks(-13, -7.4), socks(-6, 0, 1.5), folded(-13.4, 12.4, 3.4, 1.6)].flatMap(pair),
    ],
    pads: pads(-4.6, 0, -12.6, 25),
    spawns: spawns([-16.2, 0, 0], [-16.2, 0, 2.8], [-16.2, 0, -2.8], [-16.2, 0, 5.6]),
    large: {
      boxes: [
        floor(0, 0, 0, 42, 47, 1.8), folded(0, 0, 4.4, 0.6),
        ...[
          ...chest(-5, -12.9), drawer(-5, -6.2, 1.1, 1, 0), drawer(-5, -6.2, 5.4, -1, 0.25), drawer(-5, -19.6, 1.1, -1, 0), drawer(-5, -19.6, 5.4, 1, 0.25),
          folded(-17.5, 0, 1.6, 6.6), folded(-7.6, 5.6, 1.6, 4), socks(-11.6, 3), socks(-9.6, 13.6), folded(-15, 10, 3.6, 1.6), socks(-8, 18.4),
        ].flatMap(pair),
      ],
      pads: [...pads(-9.8, 0, -12.9, 17), ...pads(-5, 0, 1, 25)],
      spawns: spawns([-19.6, 0, 0], [-19.6, 0, 3.2], [-19.6, 0, -3.2], [-19.6, 0, 6.4]),
    },
  },
  {
    name: 'Laundry Day', fits: [2, 4],
    text: 'Sheets stop eyes, but no bullets. Look for feet, and wait for the wind.',
    palette: { sky: '#2a56a8', low: '#8aa8b8', body: '#4a6a2a', top: '#a2cc58', cover: '#8a4ac0', glow: '#fffff0', accent: '#ff4f9a', field: '#7a3ae0' },
    boxes: [floor(0, 0, 0, 38, 27, 1.8), washer(0, 0), ...[basket(-9.6, -0.6), basket(-4.8, 10.4), washer(-13.6, -9), powder(4.4, -6.4, 3, 1.4)].flatMap(pair)],
    sheets: [...line(-13.4, 1.6, 'z', 2), ...line(-7.6, -8.6, 'x', 1), ...line(-6, 4, 'x', 1), ...line(-3.8, -4.6, 'z', 1), ...line(-10.4, 8.4, 'z', 1)],
    spawns: spawns([-17, 0, 0], [-17, 0, 3.4], [-17, 0, -3.2], [-17, 0, 6.2]),
    large: {
      boxes: [
        floor(0, 0, 0, 52, 35, 1.8), floor(0, 1.4, 0, 6, 5, 1.4), skin('washer', cover(0, 1.4, 0, 2.2, 2.2, 2.2)),
        ...[basket(-16.4, -4.6), basket(-9, 5.6), basket(-4, -13.6), basket(-14.6, 13.6), washer(-20, 9.4), powder(-8, -5.8, 3.2, 1.4), powder(3.6, -7, 1.4, 3.2)].flatMap(pair),
      ],
      sheets: [...line(-20, -0.4, 'z', 2), ...line(-14, -11, 'x', 2), ...line(-12.8, 1.6, 'z', 1), ...line(-9.4, 10, 'x', 2), ...line(-5.4, -0.6, 'z', 1), ...line(1.4, -13, 'z', 1)],
      spawns: spawns([-23.8, 0, 0], [-23.8, 0, 3.4], [-23.8, 0, -3.4], [-23.8, 0, -6]),
    },
  },
  // The energy field is the lava. All tops are at least 4.4 m above it, or bots think that they are falling, see defend in bot.ts.
  {
    name: 'The Carpet Is Lava', fits: [1, 4],
    text: 'Hop over the furniture. Nobody may touch the carpet, but the robot has boots.',
    palette: { sky: '#0a2c3c', low: '#2f6a74', body: '#3a2430', top: '#b8a484', cover: '#8a4ad0', glow: '#ead2a0', accent: '#5dffa8', field: '#ff2a08', lava: true },
    boxes: [
      ...couch(-16.2, 15), skin('coffee', floor(0, -2.6, 0, 7.6, 5.6, 0.7)), skin('lavalamp', cover(0, -2.6, 0, 1.6, 2, 1.6)),
      ...[
        stand('pouf', -7.4, -2.8, 1.5, 3.6, 3.6), stand('sidetable', -9.4, -1.6, -11.9, 2.8, 2.8),
        stand('bookcase', -4.6, -1, -12, 4, 3), stand('bookcase', -0.8, 1.4, -12, 3.6, 3), stand('bookcase', 3.2, 3.8, -12, 4.4, 3), skin('shade', floor(9.4, 3.8, -12.4, 3.4, 3.4, 2.2)),
        skin('telly', cover(-4.4, -1, -13.2, 2.6, 1.7, 0.5)),
      ].flatMap(pair),
      ...easy(8.8, -7.6, 3.6), ...pillows(-8.6, -2.7, 3.6, 3.4), ...pillows(-3.4, 3.6, 4.4, 1.6), ...robot(-7.6, -8.9, 10, 7.6),
    ],
    spawns: spawns([-16.2, -2.2, 1.7], [-16.2, -2.2, -1.7], [-16.2, -2.2, 5.1], [-16.2, -2.2, -5.1]),
    large: {
      boxes: [
        ...couch(-22, 20), skin('coffee', floor(0, -0.8, 0, 8, 11.4, 0.8)), skin('lavalamp', cover(0, -0.8, 0, 1.8, 2.2, 1.8)),
        ...[
          skin('coffee', floor(-12.2, -2.6, -4.6, 5, 7, 0.7)), skin('novels', cover(-12.6, -2.6, -6.2, 1.6, 1.4, 1.8)), skin('novels', cover(-1.2, -0.8, 4.9, 1.8, 1.8, 1.4)),
          stand('pouf', -13, -2.8, 4.4, 3.8, 3.8), stand('pouf', -9, -3.2, 7.1, 3, 3),
          ...[-3.2, 3.2].flatMap((z) => [stand('diner', -8.5, -0.2, z, 1.2, 3), stand('diner', -6.5, -2.8, z, 2.8, 3)]),
          stand('sidetable', -14.6, -1.6, -13, 3, 3), stand('bookcase', -8.4, -1, -16.4, 7, 3.4), stand('bookcase', -2.4, 1.4, -16.4, 5, 3.4),
          stand('bookcase', 3.4, 3.6, -16.4, 6.6, 3.4), stand('bookcase', 9, 5.6, -16.4, 4.6, 3.4), skin('shade', floor(14.8, 5.6, -16.6, 3.8, 3.8, 2.4)),
          skin('telly', cover(-7.4, -1, -17.6, 3.6, 2, 0.7)),
        ].flatMap(pair),
        ...easy(14.4, -11.4, 4), ...pillows(-9.6, 0, 3, 3), ...pillows(-1, -7.4, 3, 2.4), ...pillows(2.8, -7.4, 2.6, 2.4), ...robot(-8.6, -13.1, 16.5, 12.5),
      ],
      spawns: spawns([-22, -2.2, 3], [-22, -2.2, -3], [-22, -2.2, 8], [-22, -2.2, -8]),
    },
  },
]);
