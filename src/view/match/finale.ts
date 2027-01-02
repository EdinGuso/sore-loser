import type { Camera } from 'three';
import { BODY } from '../../sim/config.ts';
import { add, scale, segBoxes, sub, v3 } from '../../sim/math.ts';
import type { V3 } from '../../sim/math.ts';
import { solid } from '../../sim/match/match.ts';
import type { Match } from '../../sim/match/match.ts';

const HOLD = 0.3, WAY = 1; // real seconds at the last knock-out, and of the flight. Online the end screen comes after 2.2
const ASIDE = 0.8; // how far the winner may turn before the camera follows
const LOW = 0.18; // how far above the winner the camera looks, because WON stands in the upper half
const smooth = (t: number): number => t * t * (3 - 2 * t);
const short = (a: number): number => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
/** How far up or down the camera turns there, with the winner in the lower half of the picture. */
const down = (at: V3): number => Math.atan2(-at.y, Math.hypot(at.x, at.z)) + LOW;
/** Where the camera may stand: how far beside the front of the winner, and how far up. */
const PLACES = [0.15, 0.6, 1.1].flatMap((up) => [0.35, -0.35, 0.8, -0.8, 1.4, -1.4, 2.2, -2.2, Math.PI].map((side) => ({ side, up })));
/** Ways there: the short or the long way round the winner, and how much higher in between. */
const WAYS = [[0, 0], [0, 0.25], [1, 0], [1, 0.25], [0, 0.6]];

/**
 * Who everybody sees at the end of a match: whoever made the last knock-out. If they are down or on the other side, or it was nobody,
 * the one of the winning team who stands with the most health. Every screen knows this, the number of knock-outs only the host.
 */
export function starOf(m: Match, by: number | null): number | null {
  const up = m.players.filter((p) => p.team === m.winner && solid(p)).sort((a, b) => b.hp - a.hp || a.id - b.id);
  return (up.find((p) => p.id === by) ?? up[0])?.id ?? null;
}

/** The flight of the camera to the winner of a match. It only moves the picture. */
export class Finale {
  readonly id: number;
  /** Real seconds since the last knock-out, without those in the pause. */
  t = 0;
  /** Where the camera was when the flight began, seen from the winner, and how far it looked beside them. */
  private from: { at: V3; yaw: number; pitch: number } | null = null;
  private front = 0; // the side from which one sees the face. It follows slowly when the winner turns away
  private turn = 0; // how far around the winner the way goes
  private lift = 0;
  private cut = false;
  private place = PLACES[0];
  private side = 0; // on the way to this place
  private up = 0;
  private middle = 0; // height of what the camera looks at. It follows a jump softly
  private sees = false; // from then on no wall comes between the camera and the winner
  private arm = 1; // how much of the distance has room
  private last = v3();

  constructor(id: number) { this.id = id; }

  /** Whether the camera has left its usual place. */
  get flies(): boolean { return this.t >= HOLD; }

  /** Moves the camera away from its usual place. spot: where the feet of the winner are drawn. rise: how much taller the hats make them. Returns how far the flight is, from 0 to 1. */
  move(cam: Camera, m: Match, spot: V3, rise: number, calm: boolean, dt: number): number {
    if (!this.flies) return 0;
    const { yaw, stats: { size } } = m.players[this.id], tall = (BODY.height + rise) * size, high = spot.y + tall / 2, first = !this.from, soon = (rate: number): number => (first || calm ? 1 : 1 - Math.exp(-rate * dt));
    const boxes = m.boxes.filter((b) => b.skin !== 'doll' && b.skin !== 'pane'), gap = Math.min(0.25, 0.4 * size); // as behind a player, see Lens
    this.middle += (high - this.middle) * (first ? 1 : 1 - Math.exp(-8 * dt));
    const heart = v3(spot.x, high, spot.z), lag = v3(0, this.middle - high, 0);
    this.middle = high + lag.y * (segBoxes(heart, lag, boxes, gap)?.t ?? 1); // not below the floor somebody has jumped onto
    const middle = v3(spot.x, this.middle, spot.z), far = 1.6 + tall * 1.1;
    /** How much of the way from the winner to there is free. */
    const room = (to: V3): number => segBoxes(middle, to, boxes, gap)?.t ?? 1;
    const at = ({ side, up }: typeof this.place): V3 => scale(v3(Math.sin(this.front + side) * Math.cos(up), Math.sin(up), Math.cos(this.front + side) * Math.cos(up)), far);
    if (first) this.front = yaw + Math.PI;
    const away = short(yaw + Math.PI - this.front);
    if (!calm && Math.abs(away) > ASIDE) this.front += (away - Math.sign(away) * ASIDE) * soon(3);
    const now = room(at(this.place));
    if (first || now < 0.6) { // from nearer the winner would fill the picture
      const good = (p: typeof this.place): number => room(at(p)) * far - Math.abs(short(p.side - this.side)) - p.up, best = PLACES.reduce((a, b) => (good(b) > good(a) ? b : a));
      if (first || room(at(best)) > now * 1.3) this.place = best;
    }
    const aside = this.t > HOLD + WAY && this.arm < 0.35 ? 1 : soon(8); // a cut, before one looks into the winner
    this.side += short(this.place.side - this.side) * aside;
    this.up += (this.place.up - this.up) * aside;
    const end = at({ side: this.side, up: this.up });
    if (!this.from) {
      const { x, y } = cam.rotation, to = sub(cam.position, middle);
      if (Math.hypot(to.x, to.z) < 0.5) Object.assign(to, { x: Math.sin(y) * 0.01, z: Math.cos(y) * 0.01 }); // out of the own head backwards
      this.from = { at: to, yaw: short(y - Math.atan2(to.x, to.z)), pitch: x - down(to) };
    }
    const { from } = this, a = Math.hypot(from.at.x, from.at.z), b = Math.hypot(end.x, end.z), start = Math.atan2(from.at.x, from.at.z), goal = this.front + this.side;
    /** A place on the way around the winner, never through them. */
    const on = (turn: number, lift: number, t: number): V3 => {
      const k = smooth(t), r = a + (b - a) * (a < b ? smooth(Math.min(1, t * 2)) : k), angle = start + (goal - start + turn) * k;
      return v3(Math.sin(angle) * r, from.at.y + (end.y - from.at.y) * k + lift * (a + b) * Math.sin(Math.PI * k), Math.cos(angle) * r);
    };
    const blocked = (p: V3, q: V3): boolean => !!segBoxes(p, sub(q, p), boxes, gap / 2);
    /** Whether the camera is so near that a wall between it and the winner would hide them for long. */
    const close = (to: V3, free: number): boolean => free === 1 && Math.hypot(to.x, to.y, to.z) < far * 1.6;
    if (first) {
      const near = short(goal - start) - (goal - start); // whole turns
      let most = 0.4; // with less room at some place, a cut looks better
      this.cut = true;
      for (const [long, lift] of calm ? [] : WAYS) {
        const turn = near - long * Math.sign(short(goal - start)) * 2 * Math.PI;
        let least = 1, sees = false;
        for (let i = 1; i <= 24; i++) {
          const to = on(turn, lift, i / 24), free = room(to);
          if (sees ||= close(to, free)) least = Math.min(least, free);
          else if (blocked(add(middle, on(turn, lift, (i - 1) / 24)), add(middle, to))) least = 0;
        }
        if (least > most) { most = least; this.cut = false; this.turn = turn; this.lift = lift; }
      }
    }
    const t = this.cut ? 1 : Math.min(1, (this.t - HOLD) / WAY);
    let to = on(this.turn, this.lift, t), free = room(to);
    this.sees ||= close(to, free) || t === 1;
    if (!this.sees && !first && blocked(this.last, add(middle, to))) { this.cut = this.sees = true; to = on(this.turn, this.lift, 1); free = room(to); } // the winner runs on, and a wall is in the way
    if (this.sees) to = scale(to, this.arm = Math.min(free, this.arm + (1 - this.arm) * soon(7)));
    this.last = add(middle, to);
    cam.position.set(this.last.x, this.last.y, this.last.z);
    const left = this.cut ? 0 : 1 - smooth(Math.min(1, t * 1.6));
    cam.rotation.set(down(to) + from.pitch * left, Math.atan2(to.x, to.z) + from.yaw * left, 0);
    return Math.max(0.001, smooth(t));
  }
}
