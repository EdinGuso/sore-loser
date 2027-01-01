// Arenas of sports, music and the circus.
import type { Box } from '../math.ts';
import { floor, cover, glass, ice, bouncy, skin, move, pair, pads, spawns, named } from './kit.ts';
import type { Layout } from './kit.ts';

/**
 * Big Numbers: three columns and five rows for each digit. Every digit has the right column in the rows 0, 2 and 4: there are the cover and the places to start.
 * X, Z: edges of the columns and rows. AT: the middle of a digit.
 */
const DIGITS = ['111101101101111', '001001001001001', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001001001001', '111101111101111', '111101111001111'];
const X = [-6, -2.2, 2.2, 6], Z = [1.6, 5.4, 9.7, 13.5, 17.8, 21.6], AT = 12.6;
function digit(n: number, at: number, name: string): Box[] {
  const row = (r: number): string => DIGITS[n].slice(r * 3, r * 3 + 3), out: Box[] = [];
  for (let r = 0; r < 5;) {
    let end = r + 1;
    while (end < 5 && row(end) === row(r)) end++; // the same bars again: one long one
    for (const run of row(r).matchAll(/1+/g)) {
      const [x0, x1] = [X[run.index], X[run.index + run[0].length]];
      out.push(skin(name, floor(at + (x0 + x1) / 2, 0, (Z[r] + Z[end]) / 2, x1 - x0, Z[end] - Z[r], 1.8)));
    }
    r = end;
  }
  // Like the dark parts of a scoreboard: what is missing in the rows 0, 2 and 4 is there, but lower. So there is always a way.
  for (const r of [0, 2, 4]) for (const run of row(r).matchAll(/0+/g)) {
    const [x0, x1] = [X[run.index], X[run.index + run[0].length]];
    out.push(floor(at + (x0 + x1) / 2, -0.8, (Z[r] + Z[r + 1]) / 2, x1 - x0 - 0.6, 3.2, 1));
  }
  return out;
}
/** The score, once for each side. */
const numbers = (first: number, second: number): Layout => ({
  boxes: [
    ...[
      ...digit(first, -AT, 'first'), ...digit(second, AT, 'second'),
      ...[-AT, AT].flatMap((at) => [cover(at + 4.1, 0, 18.4, 2.9, 1.5, 0.9), cover(at + 3.2, 0, 10.9, 1.4, 1.5, 1.6), cover(at + 5, 0, 2.7, 1.4, 2.2, 1.6)]),
      skin('dot', floor(0, 1, 7.6, 4, 4, 1.8)), skin('dot', floor(0, 1, 15.6, 4, 4, 1.8)), cover(0, 1, 15.6, 1.6, 1.5, 1.6),
    ].flatMap(pair),
    floor(0, 2.4, 0, 6, 4.4, 2.6), skin('trophy', cover(0, 2.4, 0, 1.5, 2.2, 1.5)),
  ],
  pads: pads(0, 1, 7.6, 15),
  spawns: spawns(...[-AT, AT].flatMap((at): [number, number, number][] => [[at + 4.1, 0, 20.4], [at + 3.2, 0, 12.7]])),
});

/**
 * Squeeze Box: the folds of an accordion, which lies on a table. Each fold is a stair to both sides, no step is higher than what lifts people
 * up, see getOut in match/body.ts. So folds that come together lift everybody out of the gap between them, and squeeze nobody.
 * open and closed: the distance from one fold to the next when it is pulled apart and when it is pushed together.
 */
const FOLD = { open: 4.2, closed: 1.55, wide: 1.3, step: 0.28, out: 0.2, steps: 4, top: 1.55, end: 2, rest: 0.16 };
/** many: folds on each side of the middle. The outer ones have a longer way in the same time. */
function accordion(many: number, deep: number, end: number, period: number, onFolds: Box[], onEnds: Box[]): Box[] {
  const { open, closed, wide, step, out, steps, top, rest } = FOLD, last = many - 0.04, squeeze = (b: Box, by: number): Box[] => pair(move(b, by * (open - closed), 0, 0, period, 0, rest)); // last: the ends stop just before the last fold
  return [
    // First in the list: whom an end pushes is then lifted by the step that they are pushed against.
    ...squeeze(skin('keys', floor(-many * open - end / 2, FOLD.end, 0, end, deep, FOLD.end)), last),
    ...Array.from({ length: many }, (_, i) => Array.from({ length: steps + 1 }, (_, k) =>
      squeeze(skin(k ? 'fold' : 'ridge', floor(-(i + 0.5) * open, top - k * step, 0, k < steps ? wide + 2 * k * out : open, deep, top - k * step)), i + 0.5))).flat(2),
    ...onFolds.flatMap((b) => squeeze(b, Math.round(-(b.min.x + b.max.x) / 2 / open - 0.5) + 0.5)), ...onEnds.flatMap((b) => squeeze(b, last)),
  ];
}

/**
 * The Wave: a stadium. Every fan stands up a little after the one before, so that the wave goes along a stand as fast as people run: whoever runs with it stays
 * at the same place of it, and the heads are nearly level. Every part of a fan reaches down into the floor, also when it stands, so nobody gets below one.
 */
const FANS = { wide: 4.6, up: 2.6, period: 3.4, run: 9 }; // run: MOVE.speed, but a copy of its own, or a new speed would change the arena below old recordings
/** x: with whom it stands up. The back row does it together with the front one, because what moves as one is drawn as one. */
const cheer = (x: number, b: Box): Box => { const at = 0.8 - x / (FANS.run * FANS.period); return move(b, 0, FANS.up, 0, FANS.period, at - Math.floor(at)); };
/** n: fans in the front row. The banner behind the last row is so low that whoever fell off there gets back over it. deep: from the middle of the pitch to the stands. grumpy: the places x of the two in the front and in the back row who never get up. */
function stadium(n: number, deep: number, entry: number, grumpy: [number, number]): Box[] {
  const { wide } = FANS, half = (n * wide) / 2 + 0.7, z = -deep - 1.3, row = (many: number): number[] => Array.from({ length: many }, (_, i) => (i - (many - 1) / 2) * wide);
  return [
    skin('pitch', floor(0, 0, 0, 2 * half, 2 * deep, 1.8)),
    ...[
      floor(0, 0, z, 2 * half, 2.6, 3.4), floor(0, 4, z - 2.8, 2 * half, 3, 5), skin('banner', cover(0, 4, z - 4, 2 * half, 1.4, 0.6)),
      ...row(n).flatMap((x) => (x === grumpy[0] ? [skin('grump', cover(x, 0, z, 3, 1.2, 2.4)), skin('frown', floor(x, 3, z, 2.4, 2.4, 1.8))]
        : [cheer(x, skin('fan', cover(x, -3, z, 3, 4.2, 2.4))), cheer(x, skin('face', floor(x, 3, z, 2.4, 2.4, 6)))])),
      ...row(n - 1).map((x) => (x === grumpy[1] ? skin('grouch', floor(x, 5.6, z - 2.5, 2.7, 2.3, 3)) : cheer(x - wide / 2, skin('fanatic', floor(x, 5.6, z - 2.5, 2.7, 2.3, 5.4))))),
      floor(-half - entry / 2, 1.8, 0, entry, 21.2, 3.6), skin('goal', cover(-half + 0.4, 0, 0, 0.8, 5.4, 10.4)),
    ].flatMap(pair),
  ];
}
/** A wall of players before a free kick. So high that nobody gets over it from the pitch, only from the heads of the fans. */
const freeKick = (x: number, deep: number): Box[] => pair(skin('kickers', cover(x, 0, -1.5, 1.4, 5.4, 2 * deep - 4.2)));
const football = (x: number, z: number, s: number): Box => skin('football', cover(x, 0, z, s, s, s));
/** He is not hurt. */
const faker = (x: number, z: number): Box[] => pair(skin('faker', cover(x, 0, z, 1.5, 1.4, 3.6)));

/** Domino Effect: seconds from one push to the next. */
const PUSH = 12;
/** Goes this far along x or down, at seconds after the start of a fight, as fast as anything may. Half a PUSH later it comes back. */
const pushed = (b: Box, x: number, y: number, at: number): Box => { const rest = 0.5 - (0.31 * Math.abs(x + y)) / PUSH; return move(b, x, y, 0, PUSH, rest - at / PUSH, rest); };
/** A red one that falls so far, and its lower part that stands still. It slides over that one, so that nobody can be below it. */
const falling = (x: number, top: number, z: number, w: number, d: number, far: number, at: number): Box[] => [
  ...pair(pushed(skin('falling', floor(x, top, z, w, d, top + 9.4 - far)), 0, -far, at)), ...pair(skin('lowerpart', cover(x, -9.6, z, w, far + 0.2, d))),
];
/** One that stands in the energy field. */
const deep = (name: string, x: number, top: number, z: number, w: number, d: number): Box => skin(name, floor(x, top, z, w, d, top + 9.4));
/**
 * A row that climbs towards more x: middle, thickness, width and top of each. The last one falls so far, at this second. Below the first three is a floor
 * that catches who misses, with two fallen ones as steps back to the start. from: where the table ends. step: where these steps are beside the row.
 * The floor reaches past a whole metre, or bots do not find who hides at its edge.
 */
const climb = (from: number, z: number, step: number, stones: number[][], far: number, at: number): Box[] => {
  const last = stones.length - 1, end = stones[2][0] + 1.4;
  return [
    ...stones.flatMap(([x, w, d, top], i) => (i < last ? pair(i < 3 ? skin('domino', floor(x, top, z, w, d, top + 3.2)) : deep('domino', x, top, z, w, d)) : falling(x, top, z, w, d, far, at))),
    ...pair(skin('net', floor((from + end) / 2, -3, z + step * 0.125, end - from, 6.6))),
    ...pair(skin('fallen', floor(from + 1.7, -2.25, z + step, 3.4, 2.2, 0.85))), ...pair(skin('fallen', floor(from + 1.1, -1.5, z + step, 2.2, 2.2, 0.75))),
  ];
};
/** A row of n equal ones between the tables. A finger pushes the first, and the others fall after it, about as fast as people run. */
const topple = (n: number, z: number): Box[] => [
  ...Array.from({ length: n }, (_, i) => falling((i - (n - 1) / 2) * 4, 0.8, z, 1.6, 2, 3.74, 1.8 + i * 0.4)).flat(),
  ...pair(pushed(skin('fist', cover(-2 * n - 4.4, 0, z, 2.4, 2.3, 2.6)), 1.2, 0, 1.5)), ...pair(pushed(skin('finger', cover(-2 * n - 1.8, 0.9, z, 3.2, 1, 1.1)), 1.2, 0, 1.5)),
];
const die = (x: number, z: number, s: number): Box[] => pair(skin('die', cover(x, 0, z, s, s, s)));
const toybox = (x: number, z: number): Box[] => pair(skin('toybox', cover(x, 0, z, 1.4, 3.2, 3.8)));

/**
 * Flying Trapeze: a net at 0, a stage for each team at 4, drums and swings at 6.6 and wires at 9.4. Every swing stays more than 3 m away from what stands still
 * and from the swing it meets, so that the largest player, who is 3 m wide, always fits in between. For the same reason nobody on the net reaches up to it.
 */
const trapeze = (x: number, z: number, w: number, far: number, phase: number): Box[] => pair(move(skin('trapeze', floor(x, 6.6, z, w, 3, 0.4)), far, 0, 0, 2.8, phase));
const drum = (x: number, z: number, d: number): Box => skin('drum', floor(x, 6.6, z, 3, d, 2.6));
const stool = (x: number, z: number): Box => skin('stool', floor(x, 2, z, 3.2, 3.2, 2));
/** A small platform on a pole, where a wire ends or rests. base: where the pole stands. */
const perch = (x: number, z: number, base: number): Box[] => [skin('perch', floor(x, 9.4, z, 3.2, 3.2, 0.6)), skin('pole', cover(x, base, z, 0.8, 8.8 - base, 0.8))];
const popcorn = (x: number, y: number, z: number): Box => skin('popcorn', cover(x, y, z, 1.9, 1.8, 1.9));
const elephant = (x: number, z: number): Box => skin('elephant', cover(x, 0, z, 3.6, 2.8, 2.2));
const ball = (x: number, z: number): Box => skin('ball', cover(x, 0, z, 1.8, 1.7, 1.8));

export const SHOWS_ARENAS = named([
  {
    name: 'Slap Shot', fits: [3, 4],
    text: 'An ice rink with bouncy boards. Getting going is slow, stopping is slower.',
    palette: { sky: '#10103a', low: '#c03050', body: '#2a3050', top: '#c01440', cover: '#c0b8a0', glow: '#eef6ff', accent: '#d00020', field: '#20c060' },
    boxes: [
      ice(floor(0, 0, 0, 50, 27, 1.8)),
      ...pair(bouncy(cover(0, 0, -13, 44, 1.3, 1))), ...pair(bouncy(cover(-24.5, 0, 0, 1, 1.3, 20))),
      ...pair(floor(0, 1.6, -16.5, 26, 5, 3)),
      ...pair(glass(cover(-20.5, 0, 0, 0.5, 2.4, 6))), ...pair(glass(cover(-19.2, 0, 3, 2.2, 2.4, 0.5))), ...pair(glass(cover(-19.2, 0, -3, 2.2, 2.4, 0.5))),
      ...pair(move(cover(-4.5, 0, -7.15, 2.6, 2.2, 4.6), 0, 0, 14.3, 12)), // 3.05 m beside the boards, for the largest players
      ...pair(cover(-11, 0, -6, 2.2, 1.4, 2.2)), ...pair(cover(-11, 0, 6, 2.2, 2.4, 2.2)), ...pair(cover(-6, 1.6, -17, 3, 1.3, 1.2)),
    ],
    spawns: spawns([-22.4, 0, 0], [-22.4, 0, 4.5], [-22.4, 0, -4.5], [-22.4, 0, 8]),
  },
  {
    name: 'Big Numbers', fits: [2, 4],
    text: 'You fight on the score. Every round builds other giant numbers.',
    palette: { sky: '#10142e', low: '#2a3a6a', body: '#2a1a4a', top: '#4a4470', cover: '#9a5af0', glow: '#fff2c8', accent: '#5dffa0', field: '#ff2a5a' },
    ...numbers(0, 0), score: numbers,
  },
  // Nothing that stands still is nearer to the folds than 3 m, the width of the largest player: whom they carry along must not get between.
  {
    name: 'Squeeze Box', fits: [1, 4],
    text: 'An accordion plays. Pulled apart it hides you, pushed together it does not.',
    palette: { sky: '#0a2e2a', low: '#2aa078', body: '#7a1428', top: '#34427e', cover: '#7a1a8c', glow: '#ffe9b0', accent: '#ff5fd0', field: '#20b868' },
    boxes: [
      floor(0, 0, 0, 41, 23.6, 1.4),
      ...accordion(3, 12, 4.6, 11, [skin('knob', cover(-2.1, FOLD.top, -3.4, 0.9, 1.5, 2.6))], [skin('grille', cover(-13.1, FOLD.end, 0, 0.7, 1.5, 4.4)), ...[-4, 3].map((z) => skin('sharp', cover(-15.6, FOLD.end, z, 3, 1, 1.1)))]),
      ...pair(skin('metronome', cover(0.6, 0, -10.2, 1.8, 3.4, 1.8))),
    ],
    pads: pads(-9, 0, 8.6, 17),
    spawns: spawns([-19, 0, 0], [-19, 0, 3], [-19, 0, -3], [-19, 0, 6]),
    large: {
      boxes: [
        floor(0, 0, 0, 53, 27.2, 1.4),
        ...accordion(4, 16, 5.4, 13, [skin('knob', cover(-6.3, FOLD.top, -5, 0.9, 1.5, 3)), skin('knob', cover(-6.3, FOLD.top, 2.6, 0.9, 2.3, 3))],
          [...[-5, 5].map((z) => skin('grille', cover(-17.3, FOLD.end, z, 0.7, 1.5, 4))), ...[-6, -2.6, 0.8, 4.2].map((z) => skin('sharp', cover(-20.4, FOLD.end, z, 3, 1, 1.1)))]),
        ...pair(skin('metronome', cover(1, 0, -12.2, 2, 3.8, 2))),
      ],
      pads: [...pads(-9, 0, 10.6, 17), ...pads(-15, 0, -10.6, 17)],
      spawns: spawns([-24.6, 0, -1.6], [-24.6, 0, 1.6], [-24.6, 0, 4.8], [-24.6, 0, -4.8]),
    },
  },
  {
    name: 'The Wave', fits: [1, 4],
    text: 'Giant fans do the wave. Run over their heads with it, not against it.',
    palette: { sky: '#6a5ab8', low: '#e6d8f0', body: '#5a3a4a', top: '#c8c49c', cover: '#7a2a6a', glow: '#fffbe0', accent: '#ffe23d', field: '#d0208a' },
    boxes: [...stadium(6, 8, 7.4, [2.3, 0]), ...freeKick(-3.6, 8), football(0, 0, 2.2), ...faker(-9, -2.6), ...pair(football(-9.4, 4.6, 1.5))],
    spawns: spawns([-19.4, 1.8, -1.2], [-19.4, 1.8, 1.2], [-19.4, 1.8, -3.6], [-19.4, 1.8, 3.6]),
    large: {
      boxes: [...stadium(9, 9, 7.8, [4.6, -6.9]), ...freeKick(-5, 9), football(0, 0, 2.2), ...faker(-11.6, 1.6), ...faker(-17.6, -5), ...pair(football(-9.6, -4.4, 1.5)), ...pair(football(-14.6, 6.2, 1.5))],
      spawns: spawns([-26, 1.8, -1.2], [-26, 1.8, 1.2], [-26, 1.8, -3.6], [-26, 1.8, 3.6]),
    },
  },
  {
    name: 'Domino Effect', fits: [1, 4],
    text: 'The white dominoes stand. The red ones sink.',
    palette: { sky: '#145048', low: '#a8d8b8', body: '#3a2a30', top: '#3f7f5a', cover: '#7a3cc0', glow: '#fff4d0', accent: '#ffe23d', field: '#7a2ad0' },
    boxes: [
      ...pair(floor(-16.4, 0, 0, 8.8, 24, 2)), deep('doubleSix', 0, 4.8, 0, 4.6, 3.8),
      ...climb(-12, -8.4, 2.6, [[-9.6, 1.6, 2.4, 1.5], [-6, 1.8, 2.9, 3.1], [-2, 2, 3.4, 4.8], [2.4, 2.2, 3.9, 6.5], [7.2, 2.4, 4.4, 8.2]], 5.8, 4.2),
      ...topple(6, -3.6), ...toybox(-14, 8.4), ...die(-14.8, 3.6, 2), ...die(-15.6, -8.4, 1.6),
    ],
    spawns: spawns([-19.2, 0, -3.6], [-18, 0, 3.6], [-17, 0, 8.4], [-18.4, 0, -8.4]),
    large: {
      boxes: [
        // The step below the finger leaves a hole as narrow as in the small one. The largest fell into a wider one and were thrown against the finger again and again.
        ...pair(floor(-21, 0, 0, 8, 38, 2)), ...pair(floor(-16.5, 0, -3.6, 1, 3.4, 2)), deep('doubleSix', 0, 5.4, 0, 4.6, 3.8),
        ...[[-8.4, 2.6, 5], [15.8, -2.6, 11]].flatMap(([z, step, at]) => climb(-17, z, step, [[-14.4, 1.6, 2.4, 1.5], [-10.8, 1.7, 2.7, 3.1], [-6.8, 1.8, 3, 4.7], [-2.6, 1.9, 3.3, 6.3], [2, 2, 3.6, 7.9], [6.8, 2.1, 4, 9.5], [12, 2.2, 4.4, 11.2]], 6.8, at)),
        ...topple(8, -3.6), ...toybox(-19, 8.4), ...toybox(-19, -15.8), ...die(-19.8, 3.6, 2), ...die(-20.6, -9, 1.6), ...die(-20.6, 15.8, 1.6),
      ],
      spawns: spawns([-23.6, 0, -3.6], [-22.8, 0, 3.6], [-22, 0, 8.4], [-22, 0, -15.8]),
    },
  },
  {
    name: 'Flying Trapeze', fits: [1, 4],
    text: 'Swing out, change in the middle, and smile. There is a net.',
    palette: { sky: '#7a0f30', low: '#f4b4c4', body: '#2a2a6a', top: '#e4dcc8', cover: '#b01850', glow: '#ffe9a0', accent: '#50ffb0', field: '#4030e8' },
    boxes: [
      skin('safetynet', floor(0, 0, 0, 28, 20, 0.8)), elephant(0, 0),
      ...[
        skin('stand', floor(-17.75, 4, 0, 7.5, 20, 5)), drum(-15.5, 0, 9.2), stool(-12.4, -8), ...perch(-15.6, -8.3, 4), ...perch(-15.6, 8.3, 4),
        ...[-8.15, 8.15].map((x) => skin('wire', floor(x, 9.4, 8.3, 11.7, 1.2, 0.4))), popcorn(-20.4, 4, -8.9), ball(-8.6, -1.8),
      ].flatMap(pair),
      ...trapeze(-9.3, -3.1, 3, 1.5, 0), ...trapeze(-1.6, -3.1, 3, 3.2, 0.5), ...trapeze(-9.3, 3.1, 3, 1.5, 0.5),
    ],
    pads: [...pads(-4.7, 0, 6.15, 24), ...pads(4.7, 0, 6.15, 24), ...pads(-20, 4, 8, 20)],
    spawns: spawns([-19.4, 4, -1.2], [-19.4, 4, 1.2], [-19.4, 4, -3.4], [-19.4, 4, 3.4]),
    large: {
      boxes: [
        skin('safetynet', floor(0, 0, 0, 39, 29, 0.8)), skin('perch', floor(0, 6.6, 0, 4, 4.6, 0.6)), skin('pole', cover(0, 0, 0, 1.2, 6, 1.2)),
        ...[
          skin('stand', floor(-23.7, 4, 0, 8.4, 30, 5)), drum(-21, 0, 3.4), drum(-21, 7.2, 4), drum(-21, -7.2, 4), stool(-17.9, 13), ...perch(-21.1, 13, 4), ...perch(-21.1, -13, 4), ...perch(0, 13, 0),
          ...[-12.8, 12.8].map((x) => skin('wire', floor(x, 9.4, 13, 13.4, 1.2, 0.4))),
          elephant(-4.4, 3.6), ball(-12.6, 10.4), ball(-13, -9.6), popcorn(-3, 0, -10.8), popcorn(-26.8, 4, 10), popcorn(-26.8, 4, -10.4), popcorn(-26.8, 4, -4.2),
        ].flatMap(pair),
        ...[-7.2, 7.2].flatMap((z) => [...trapeze(-14.7, z, 3.2, 1.9, 0), ...trapeze(-6.4, z, 3.2, 3.2, 0.5)]), ...trapeze(-14.9, 0, 2.8, 0.9, 0.25), ...trapeze(-8, 0, 2.8, 1.4, 0.75),
      ],
      pads: [...pads(-10, 0, -3.6, 21.1), ...pads(-8.4, 0, 10.55, 24), ...pads(-10, 0, -10.55, 24), ...pads(-26, 4, 13, 20)],
      spawns: spawns([-25.4, 4, -1.1], [-25.4, 4, 1.1], [-25.4, 4, 7.2], [-25.4, 4, -7.2]),
    },
  },
]);
