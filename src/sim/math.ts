export interface V3 { x: number; y: number; z: number }
export interface Box {
  min: V3; max: V3; kind: 'floor' | 'cover';
  /** Health of a pane that breaks. */
  glass?: number;
  move?: Move;
  /** Slippery to walk on. */
  ice?: true;
  /** Its sides throw players back, and every bullet flies off them. */
  bouncy?: true;
  /** Drawn in a special way, only for the picture: a name from SKINS in src/view/arenas/props/props.ts. Dolls also fool bots, see poses in mechanics.ts. */
  skin?: string;
  /** Around a closed room: the height up to which it is drawn. Above it goes on only to keep people in, and no slime sticks there. */
  seen?: number;
  /** Set on boxes that move: their place in the list of the arena, because the box itself is new in every step. */
  src?: number;
}
/** Back and forth without end. x, y, z: how far away the other end is. period: seconds for both ways. phase: where it starts, 0 to 1. rest: share of the period that it waits at each end. */
export interface Move { x: number; y: number; z: number; period: number; phase: number; rest: number }

/*
 * Browsers and Node round Math.sin, cos, atan2, asin and hypot differently in the last digit, which adds up
 * to a different match. Only + - * / and sqrt are exact everywhere, so src/sim uses these versions, and a
 * recorded match replays exactly.
 */
export const hypot = (x: number, y: number, z = 0): number => Math.sqrt(x * x + y * y + z * z);
export function sin(a: number): number {
  let x = a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
  if (x > Math.PI / 2) x = Math.PI - x;
  else if (x < -Math.PI / 2) x = -Math.PI - x;
  let t = x, s = x;
  for (let k = 1; k < 10; k++) { t *= (-x * x) / (2 * k * (2 * k + 1)); s += t; }
  return s;
}
export const cos = (a: number): number => sin(a + Math.PI / 2);
function atan(v: number): number {
  if (Math.abs(v) > 1e150) return v > 0 ? Math.PI / 2 : -Math.PI / 2; // its square would be infinite, and the result not a number
  let x = v;
  for (let i = 0; i < 3; i++) x /= 1 + Math.sqrt(1 + x * x); // halves the angle
  let t = x, s = x;
  for (let k = 1; k < 12; k++) { t *= -x * x; s += t / (2 * k + 1); }
  return 8 * s;
}
export function atan2(y: number, x: number): number {
  if (x === 0) return y > 0 ? Math.PI / 2 : y < 0 ? -Math.PI / 2 : 0;
  return atan(y / x) + (x < 0 ? (y < 0 ? -Math.PI : Math.PI) : 0);
}
export const asin = (x: number): number => atan2(x, Math.sqrt(1 - x * x));

export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z });
export const copy = (a: V3): V3 => ({ x: a.x, y: a.y, z: a.z });
export const add = (a: V3, b: V3, s = 1): V3 => v3(a.x + b.x * s, a.y + b.y * s, a.z + b.z * s);
export const sub = (a: V3, b: V3): V3 => v3(a.x - b.x, a.y - b.y, a.z - b.z);
export const scale = (a: V3, s: number): V3 => v3(a.x * s, a.y * s, a.z * s);
export const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const len = (a: V3): number => hypot(a.x, a.y, a.z);
export const dist = (a: V3, b: V3): number => hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const norm = (a: V3): V3 => { const l = len(a) || 1; return v3(a.x / l, a.y / l, a.z / l); };
/**
 * Where to aim so that something that falls gets there: way, raised by what it falls until then. The time in the air
 * solves |way + fall * t * t / 2| = speed * t. For what is out of reach it aims about as high as it can.
 */
export function lob(way: V3, speed: number, fall: number): V3 {
  const far = dot(way, way), b = speed * speed - way.y * fall, root = Math.sqrt(Math.max(0, b * b - fall * fall * far));
  return v3(way.x, way.y + (fall * far) / Math.max(b + root, (speed * speed) / 2), way.z);
}
export const clamp = (x: number, a: number, b: number): number => Math.min(b, Math.max(a, x));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Random number 0..1 from an object that carries its own seed, so the sequence can be sent and replayed. */
export function rand(o: { seed: number }): number {
  o.seed = (o.seed + 0x6d2b79f5) >>> 0;
  let t = o.seed;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function makeRng(seed: number): () => number {
  const o = { seed: seed >>> 0 };
  return () => rand(o);
}

const AXES = ['x', 'y', 'z'] as const;
export interface Hit { t: number; n: V3; box: Box }

/** Where the segment o -> o+d first enters a box (grown by pad). Boxes that contain the start are ignored. */
export function segBoxes(o: V3, d: V3, boxes: Box[], pad = 0): Hit | null {
  let best: Hit | null = null;
  const x = o.x + d.x, y = o.y + d.y, z = o.z + d.z;
  for (const box of boxes) {
    const { min, max } = box;
    // Most boxes are nowhere near, and every bullet looks at all of them in every step.
    if ((o.x < min.x - pad && x < min.x - pad) || (o.x > max.x + pad && x > max.x + pad) ||
      (o.z < min.z - pad && z < min.z - pad) || (o.z > max.z + pad && z > max.z + pad) ||
      (o.y < min.y - pad && y < min.y - pad) || (o.y > max.y + pad && y > max.y + pad)) continue;
    let t0 = -Infinity, t1 = Infinity;
    let axis: 'x' | 'y' | 'z' = 'x';
    let miss = false;
    for (const k of AXES) {
      const lo = min[k] - pad, hi = max[k] + pad;
      if (Math.abs(d[k]) < 1e-9) {
        if (o[k] < lo || o[k] > hi) { miss = true; break; }
        continue;
      }
      let a = (lo - o[k]) / d[k], b = (hi - o[k]) / d[k];
      if (a > b) [a, b] = [b, a];
      if (a > t0) { t0 = a; axis = k; }
      if (b < t1) t1 = b;
    }
    if (miss || t0 > t1 || t0 < 0 || t0 > 1) continue;
    if (!best || t0 < best.t) {
      const n = v3();
      n[axis] = d[axis] > 0 ? -1 : 1;
      best = { t: t0, n, box };
    }
  }
  return best;
}

const SQUARE = 4, REACH = 2.5, squares = new WeakMap<Box[], Map<number, Box[]>>();
let last: Box[] | null = null, known = new Map<number, Box[]>(); // those of the list that was asked for last
/** Those of the boxes that a bullet at o could touch on its way d, in the same order, or all of them when it is too fast to tell. For bullets, which ask hundreds of times with the same list. */
export function around(o: V3, d: V3, boxes: Box[]): Box[] {
  if (!(Math.abs(d.x) < REACH && Math.abs(d.z) < REACH && Math.abs(o.x) < 200 && Math.abs(o.z) < 200)) return boxes; // 200: a state from the network can hold bullets kilometres away, and each new square stays in the memory
  const i = Math.floor(o.x / SQUARE), k = Math.floor(o.z / SQUARE), key = i * 1000 + k;
  if (boxes !== last) {
    known = squares.get(boxes) ?? new Map();
    squares.set(last = boxes, known);
  }
  let some = known.get(key);
  if (!some) {
    const room = REACH + 0.5, x = i * SQUARE, z = k * SQUARE; // 0.5: bullets are at most 0.35 thick here
    known.set(key, some = boxes.filter(({ min, max }) => max.x > x - room && min.x < x + SQUARE + room && max.z > z - room && min.z < z + SQUARE + room));
  }
  return some;
}

/** First point (0..1) at which the segment touches the sphere, or -1. */
export function segSphere(o: V3, d: V3, c: V3, r: number): number {
  const m = sub(o, c);
  const cc = dot(m, m) - r * r;
  if (cc <= 0) return 0;
  const a = dot(d, d), b = dot(m, d);
  if (a < 1e-12 || b >= 0) return -1;
  const disc = b * b - a * cc;
  if (disc < 0) return -1;
  const t = (-b - Math.sqrt(disc)) / a;
  return t >= 0 && t <= 1 ? t : -1;
}
