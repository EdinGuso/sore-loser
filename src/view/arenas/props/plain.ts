// The things in the arenas of plain blocks.
import { prop, twice, CREAM, times, arena } from './kit.ts';
import type { Prop } from './kit.ts';

const FRUIT = ['#f4e04a', '#d8203c', '#7ac03a', '#8a3ac0'], FLAGS = ['#d8203c', CREAM, '#8a3ac0', '#f06aa8'];
/** Market Day: a striped cloth over every high block, and fruit in the low ones. The block itself is every other stripe. */
const stalls = (): Prop[] => arena('Market Day').boxes.filter((b) => b.kind === 'cover').flatMap(({ min, max }, k) => {
  const w = max.x - min.x, d = max.z - min.z, x = (min.x + max.x) / 2, z = (min.z + max.z) / 2, long = Math.max(w, d);
  if (max.y - min.y > 2) {
    const n = Math.round(long / 1.1), wide = long / (2 * n + 1);
    return times(n, (i) => { const at = (2 * i - n + 1) * wide; return [w < d ? prop('box', '#fff6e4', x, max.y - 0.5, z + at, w + 0.16, 0.56, wide) : prop('box', '#fff6e4', x + at, max.y - 0.5, z, wide, 0.56, d + 0.16)]; });
  }
  const [cols, rows] = [w, d].map((size) => Math.floor((size - 0.3) / 0.5));
  return times(rows, (j) => times(cols, (i) => [prop('bead', FRUIT[(k + (i < cols / 2 ? 0 : 1)) % 4], x + (i - (cols - 1) / 2) * 0.5, max.y - 0.4, z + (j - (rows - 1) / 2) * 0.5, 0.5, 0.5, 0.5)]));
});
/** A line with small flags high above the square, from one balcony to the other. */
const flags = (x: number): Prop[] => twice(
  prop('box', CREAM, x, 9, 0, 0.05, 0.05, 28), ...[-1, 1].map((s) => prop('tube', CREAM, x, 3.2, s * 14, 0.16, 5.9, 0.16)),
  ...times(26, (i) => [prop('plain', FLAGS[i % 4], x, 8.4, i - 12.5, 0.04, 0.6, 0.5)]),
);

export const PLAIN_PROPS: Record<string, [Prop[], Prop[]?]> = {
  'Market Day': [[...stalls(), ...flags(-8)]],
};
