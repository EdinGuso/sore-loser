import { add, dist, len, scale, segBoxes, sub, v3 } from '../../sim/math.ts';
import type { Box, V3 } from '../../sim/math.ts';

/** Room around the camera, a bit less than what it keeps from walls behind a player of this size. The eyes of a tiny one are just above the ground. */
const room = (size: number): number => Math.min(0.15, 0.3 * size);

/** Whether a player of this size is so near that nothing else could be seen. feet: where they stand. */
export const covers = (camera: V3, feet: V3, size: number): boolean => dist(camera, feet) < 2 * Math.max(1, size);

/** Tall arenas that must be seen from further away and from less high up, so that all their floors are in the picture: both as a part of the usual. */
const TALL: Record<string, [number, number]> = { Hourglass: [1.55, 0.62], 'Going Up': [1.35, 0.95] };
/** Where the camera of the introduction stands, straight out from the middle, and the height it looks at. radius: of the arena. */
export function lookout(name: string, radius: number): { far: number; high: number; low: number } {
  const [far, high] = TALL[name] ?? [1, 1];
  return { far: (radius * 0.85 + 5) * far, high: (radius * 0.72 + 7) * high, low: -radius * 0.27 + (TALL[name] ? radius * 0.4 : 0) };
}

/** A place on the bend from a to b that is pulled towards c. t: 0 to 1. */
export const bend = (a: V3, c: V3, b: V3, t: number): V3 => add(add(scale(a, (1 - t) ** 2), scale(c, 2 * t * (1 - t))), scale(b, t * t));

/** What the camera must fly around. It comes into a closed room through its walls and its roof, which are not there from outside, and into the snack machine through its glass. */
export const inTheWay = (boxes: Box[]): Box[] => boxes.filter((x) => !['wall', 'flesh', 'palate', 'pane', 'bulb', 'waist'].includes(x.skin!));

/** Whether nothing is in the way from a to b. size: of the player. */
export function free(a: V3, c: V3, b: V3, all: Box[], size: number): boolean {
  const boxes = inTheWay(all);
  let from = a;
  for (let i = 1; i <= 24; i++) {
    const to = bend(a, c, b, i / 24);
    if (segBoxes(from, sub(to, from), boxes, room(size))) return false;
    from = to;
  }
  return true;
}

/**
 * Where to pull the way of the camera so that it reaches b without going through a wall: from behind if possible, then
 * steeper, straight from above, at last from far behind and low, into the eyes of somebody below a roof.
 * back: away from where the player looks. size: of the player. null: there is no such way.
 */
export function pullOf(a: V3, b: V3, back: V3, boxes: Box[], size: number): V3 | null {
  const far = len(sub(a, b)), side = v3(back.z, 0, -back.x);
  for (const [behind, up, beside] of [[0.4, 0.1, 0], [0.35, 0.3, 0], [0.2, 0.5, 0], [0.05, 0.6, 0], [0, 0.8, 0], [0.4, 0.1, 0.3], [0.4, 0.1, -0.3], [0.2, 0.4, 0.4], [0.2, 0.4, -0.4], [-0.2, 0.6, 0], [0.8, 0, 0]]) {
    const c = add(add(add(b, back, behind * far), side, beside * far), v3(0, up * far, 0));
    if (free(a, c, b, boxes, size)) return c;
  }
  return null;
}
