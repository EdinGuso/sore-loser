import { add, dist, len, scale, segBoxes, sub, v3 } from '../sim/math.ts';
import type { Box, V3 } from '../sim/math.ts';

/** Room around the camera, a bit less than what it keeps from walls behind a player. */
const ROOM = 0.15;

/** Whether a player of this size is so near that nothing else could be seen. feet: where they stand. */
export const covers = (camera: V3, feet: V3, size: number): boolean => dist(camera, feet) < 2 * Math.max(1, size);

/** A place on the bend from a to b that is pulled towards c. t: 0 to 1. */
export const bend = (a: V3, c: V3, b: V3, t: number): V3 => add(add(scale(a, (1 - t) ** 2), scale(c, 2 * t * (1 - t))), scale(b, t * t));

/** Whether nothing is in the way from a to b. The camera comes into a closed room through its walls and its roof, which are not there from outside, and into the snack machine through its glass. */
export function free(a: V3, c: V3, b: V3, all: Box[]): boolean {
  const boxes = all.filter((x) => !['wall', 'flesh', 'palate', 'pane'].includes(x.skin!));
  let from = a;
  for (let i = 1; i <= 24; i++) {
    const to = bend(a, c, b, i / 24);
    if (segBoxes(from, sub(to, from), boxes, ROOM)) return false;
    from = to;
  }
  return true;
}

/**
 * Where to pull the way of the camera so that it reaches b without going through a wall: from behind if possible, then
 * steeper, at last straight from above. back: away from where the player looks. null: there is no such way.
 */
export function pullOf(a: V3, b: V3, back: V3, boxes: Box[]): V3 | null {
  const far = len(sub(a, b)), side = v3(back.z, 0, -back.x);
  for (const [behind, up, beside] of [[0.4, 0.1, 0], [0.35, 0.3, 0], [0.2, 0.5, 0], [0.05, 0.6, 0], [0, 0.8, 0], [0.4, 0.1, 0.3], [0.4, 0.1, -0.3], [0.2, 0.4, 0.4], [0.2, 0.4, -0.4], [-0.2, 0.6, 0]]) {
    const c = add(add(add(b, back, behind * far), side, beside * far), v3(0, up * far, 0));
    if (free(a, c, b, boxes)) return c;
  }
  return null;
}
