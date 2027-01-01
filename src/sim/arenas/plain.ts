// Arenas of plain blocks.
import { cos, sin, v3 } from '../math.ts';
import { floor, cover, pair, pads, spawns, named } from './kit.ts';

const ring = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * Math.PI * 2;
  return { x: cos(a) * 13, z: sin(a) * 13, top: i % 2 ? 2 : 0 };
});

export const PLAIN_ARENAS = named([
  {
    name: 'Crossing', fits: [1, 2],
    text: 'One middle with a roof, and many ways in.',
    palette: { sky: '#140c52', low: '#8a2280', body: '#2c1f6b', top: '#5a3fd0', cover: '#a24be0', glow: '#d59bff', accent: '#4dffb8', field: '#ff2f8f' },
    boxes: [
      floor(0, 0, 0, 18, 18, 1.8),
      cover(-4.5, 0, -3, 2, 2.4, 5), cover(4.5, 0, 3, 2, 2.4, 5),
      cover(3.5, 0, -6, 2.4, 1.3, 2.4), cover(-3.5, 0, 6, 2.4, 1.3, 2.4),
      floor(0, 5.4, 0, 5, 5, 0.8),
      floor(-16, 1.5, 0, 8, 8), floor(16, 1.5, 0, 8, 8),
      floor(0, 3, -15.5, 8, 7), floor(0, 3, 15.5, 8, 7),
      cover(-15, 1.5, 0, 1.2, 1.5, 3), cover(15, 1.5, 0, 1.2, 1.5, 3),
    ],
    spawns: spawns([-17.5, 1.5, 0], [-17.5, 1.5, 2.8], [-17.5, 1.5, -2.8], [-12.9, 1.5, 2.8]),
  },
  {
    name: 'Ring', fits: [1, 2],
    text: 'Six platforms and a pillar. Mind the gaps.',
    palette: { sky: '#04283a', low: '#1a7a6a', body: '#123f45', top: '#1f8a5e', cover: '#7cbf3a', glow: '#d0ff4d', accent: '#ff6ad5', field: '#a03dff' },
    boxes: [
      floor(0, 1, 0, 9, 9, 1.8),
      cover(0, 1, 0, 2.6, 3, 2.6),
      ...ring.map((r) => floor(r.x, r.top, r.z, 7.5, 7.5)),
      ...ring.filter((_, i) => i % 3 !== 0).map((r) => cover(r.x * 0.98, r.top, r.z * 0.98, 1.8, 1.7, 1.8)),
    ],
    spawns: [[v3(13), v3(13, 0, 2.7), v3(13, 0, -2.7), v3(15.8)], [v3(-13, 2), v3(-13, 2, -2.7), v3(-13, 2, 2.7), v3(-15.8, 2)]],
  },
  {
    name: 'Lanes', fits: [1, 3],
    text: 'Two long lanes and a bridge between them.',
    palette: { sky: '#2a0a48', low: '#a02a78', body: '#4a1752', top: '#b03a78', cover: '#e0609c', glow: '#ffc0ec', accent: '#ffe95a', field: '#6f4dff' },
    boxes: [
      floor(0, 0, -7.5, 30, 6.5), floor(0, 0, 7.5, 30, 6.5),
      floor(0, 2.2, 0, 7, 7),
      floor(-13, 3.2, 0, 6, 6), floor(13, 3.2, 0, 6, 6),
      cover(-5.5, 0, -7.5, 1.4, 2.2, 4), cover(7, 0, -8.5, 3, 1.4, 2),
      cover(5.5, 0, 7.5, 1.4, 2.2, 4), cover(-7, 0, 8.5, 3, 1.4, 2),
      cover(0, 2.2, 0, 1.4, 1.6, 3.4),
    ],
    spawns: spawns([-12, 0, -7.5], [-12, 0, -5], [-12, 0, -10], [-14.2, 0, -7.5]),
  },
  {
    name: 'Shoebox', fits: [1, 2],
    text: 'A tiny room. You meet at once.',
    palette: { sky: '#1c0a5c', low: '#a02ab0', body: '#3a1a78', top: '#7a34c8', cover: '#d94fe0', glow: '#ffd0f4', accent: '#eaff5a', field: '#2ee68a' },
    boxes: [
      floor(0, 0, 0, 18, 18, 1.8), floor(0, 1.2, 0, 5, 5, 1.2),
      ...pair(cover(-5, 0, -3, 1.2, 2.6, 5)), ...pair(cover(2.5, 0, -6.5, 4, 1.3, 1.2)),
      ...pair(floor(-13.5, 2.2, 4, 5, 8)), ...pair(cover(-13.5, 2.2, 4, 1.2, 1.4, 2.4)),
    ],
    spawns: spawns([-7.5, 0, -7], [-7, 0, -3], [-3, 0, -7.5], [-7.5, 0, 6]),
  },
  {
    name: 'Springs', fits: [1, 2],
    text: 'Lift pads throw you up to a tower that nobody can keep.',
    palette: { sky: '#0a2a9a', low: '#5a7ae8', body: '#3a5a1c', top: '#7ac02e', cover: '#e05ab0', glow: '#f4ffd0', accent: '#ff4fc0', field: '#5a2dff' },
    boxes: [
      floor(0, 0, 0, 11, 11, 1.8), floor(0, 6.2, 0, 6, 6, 0.9), cover(0, 6.2, 0, 1.6, 1.3, 1.6), cover(0, 0, 0, 3, 2.2, 3),
      ...pair(floor(-15, 0, 0, 9, 13)), ...pair(floor(0, 2.4, -14, 12, 7)),
      ...pair(cover(-14, 0, -2.5, 1.4, 2.2, 4)), ...pair(cover(2.5, 2.4, -14, 1.4, 1.5, 3)),
    ],
    pads: [...pads(4.4, 0, -4.4, 20, 1.8), ...pads(-12, 0, 5, 20)],
    spawns: spawns([-17.5, 0, 0], [-17.5, 0, 4.5], [-17.5, 0, -4.5], [-14, 0, 2.5]),
  },
  {
    name: 'Two Castles', fits: [3, 4],
    text: 'Two forts, three bridges. Pads lead up to the roofs.',
    palette: { sky: '#120c5a', low: '#7a3ad0', body: '#2c2080', top: '#5a3ae0', cover: '#bcbf96', glow: '#f0d8ff', accent: '#ff5fd0', field: '#b03dff' },
    boxes: [
      ...pair(floor(-22, 0, 0, 14, 25)), floor(0, 1, 0, 16, 8, 1.8), ...pair(floor(0, 0, -11, 20, 6)),
      ...pair(cover(-16.2, 0, -5.6, 1.4, 2.6, 7)), ...pair(cover(-16.2, 0, 5.6, 1.4, 2.6, 7)),
      ...pair(floor(-25.5, 4.4, 0, 6, 14, 1)), ...pair(cover(-23.2, 4.4, -3.5, 0.8, 1.1, 4)), ...pair(cover(-23.2, 4.4, 3.5, 0.8, 1.1, 4)),
      ...pair(cover(-20, 0, 0, 2, 1.4, 3)), cover(0, 1, 0, 2, 2.4, 4), ...pair(cover(-6, 1, 1.5, 1.4, 1.3, 2.4)),
      ...pair(cover(-4, 0, -11, 1.4, 2.4, 3)), ...pair(cover(5, 0, -11.5, 2.4, 1.3, 2)),
    ],
    pads: [...pads(-20.5, 0, 9.5, 18), ...pads(-20.5, 0, -9.5, 18)],
    spawns: spawns([-24, 0, 2], [-24, 0, -2], [-24, 0, 5.5], [-24, 0, -5.5]),
  },
  {
    name: 'Market Day', fits: [3, 4],
    text: 'A wide square full of stalls, with a balcony on two sides.',
    palette: { sky: '#a8589a', low: '#f0a0a0', body: '#8a4a8a', top: '#f2e6b4', cover: '#c81e4a', covers: ['#c81e4a', '#34c488', '#8a4ae0'], glow: '#fff0b0', accent: '#ff3f8a', field: '#a02ab0', sun: '#ffe8a0' },
    boxes: [
      floor(0, 0, 0, 52, 32, 1.8), floor(0, 1.6, 0, 6, 6, 1.6), cover(0, 1.6, 0, 1.6, 2.6, 1.6),
      ...pair(floor(-10, 3.2, -12.5, 10, 5, 3.2)), ...pair(floor(8, 3.2, -12.5, 8, 5, 0.6)), ...pair(floor(-1, 3.2, -12.5, 4, 3, 0.6)),
      ...pair(cover(-9, 0, -4, 5, 2.4, 1.4)), ...pair(cover(-9, 0, 5, 1.4, 2.4, 5)), ...pair(cover(-16, 0, 0, 1.4, 2.4, 6)),
      ...pair(cover(-15, 0, -8, 2.4, 1.3, 2.4)), ...pair(cover(-4.5, 0, 10, 4, 1.3, 1.4)), ...pair(cover(-20, 0, 8, 3, 2.4, 1.4)), ...pair(cover(3.5, 0, -7, 2.4, 1.3, 2.4)),
    ],
    pads: pads(-17.5, 0, -12.5, 15),
    spawns: spawns([-23.5, 0, 0], [-23.5, 0, 3.5], [-23.5, 0, -3.5], [-23.5, 0, -7]),
  },
  {
    name: 'Treehouse', fits: [2, 4],
    text: 'Branches wind up around a huge tree. The higher you sit, the more people see you.',
    palette: { sky: '#032a1a', low: '#5ab02a', body: '#1c3a12', top: '#3f8a1e', cover: '#2f6a14', covers: ['#2f6a14', '#5a3a2a'], glow: '#e8ff7a', accent: '#ff5fd0', field: '#7a3dff' },
    boxes: [
      floor(0, 0, 0, 30, 26, 1.8), ...pair(cover(-2.6, 11.4, 0, 5.2, 3.4, 9)), ...pair(cover(-1.25, 0, 0, 2.5, 11.4, 5)),
      ...pair(floor(-6.5, 3, -5, 7, 6, 0.8)), ...pair(floor(-7, 5.8, 4, 6, 7, 0.8)), ...pair(floor(0, 8.6, 7, 8, 6, 0.8)),
      ...pair(floor(-21, 3, 0, 8, 12, 4.4)), ...pair(floor(-14.5, 5.8, -9.5, 6, 6, 0.8)),
      ...pair(cover(-21, 3, 0, 1.4, 1.5, 5)), ...pair(cover(-10, 0, -9, 2.4, 1.4, 2.4)), ...pair(cover(-10, 0, 2, 1.4, 2.4, 4)), ...pair(cover(-2, 0, 9, 4, 1.4, 1.4)), ...pair(cover(-6, 3, -6, 1.2, 1.2, 2)),
    ],
    pads: pads(-4, 0, 10.5, 20),
    spawns: spawns([-23.5, 3, 0], [-23.5, 3, 3.5], [-23.5, 3, -3.5], [-19, 3, 5]),
  },
  {
    name: 'Pyramid', fits: [2, 4],
    text: 'Everybody wants the top, and everybody sees who has it.',
    palette: { sky: '#0a4a5a', low: '#a08a4a', body: '#6a5a2a', top: '#cfc79a', cover: '#6a5a30', glow: '#fff4c0', accent: '#2dffb0', field: '#c01a8a' },
    boxes: [
      floor(0, 0, 0, 48, 34, 1.8), floor(0, 1.6, 0, 28, 22, 1.6), floor(0, 3.2, 0, 19, 15, 1.6), floor(0, 4.8, 0, 10, 8, 1.6),
      ...pair(cover(-3.6, 4.8, 2.6, 1.2, 2.6, 1.2)), ...pair(cover(-3.6, 4.8, -2.6, 1.2, 2.6, 1.2)),
      ...pair(cover(-18.5, 0, 0, 1.6, 2.4, 6)), ...pair(cover(-17, 0, -11, 2, 5, 2)), ...pair(cover(-17, 0, 11, 2, 5, 2)), ...pair(cover(-5, 0, -14, 4, 1.4, 1.6)),
      ...pair(cover(-11.8, 1.6, -5, 1.4, 1.3, 3)), ...pair(cover(-7, 3.2, 5, 2.4, 1.3, 1.4)), ...pair(cover(-22, 0, 7, 2.4, 1.3, 2.4)),
    ],
    pads: pads(3, 0, -12.6, 19),
    spawns: spawns([-22, 0, 1.8], [-22, 0, -1.8], [-22, 0, 4.6], [-22, 0, -5]),
  },
]);
