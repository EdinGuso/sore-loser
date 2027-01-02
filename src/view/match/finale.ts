import type { Camera } from 'three';
import { BODY } from '../../sim/config.ts';
import { add, clamp, scale, segBoxes, sub, v3 } from '../../sim/math.ts';
import type { V3 } from '../../sim/math.ts';
import { solid } from '../../sim/match/match.ts';
import type { Match } from '../../sim/match/match.ts';

const HOLD = 0.3, WAY = 1; // real seconds at the last knock-out, and of the flight. Online the end screen comes after 2.2
const ASIDE = 0.8; // how far the winner may turn before the camera follows
const LOW = 0.18; // how far above the winner the camera looks, because WON stands in the upper half
const smooth = (t: number): number => t * t * (3 - 2 * t);
const short = (a: number): number => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
/** How far up or down the camera turns there, with the winner in the lower half of the picture. */
const down = (at: V3): number => Math.atan2(-at.y, Math.max(0.6, Math.hypot(at.x, at.z))) + LOW; // 0.6: not straight down out of the own head
/** Where the camera may stand: how far beside the front of the winner, and how far up. */
const PLACES = [0.15, 0.6, 1.1].flatMap((up) => [0.35, -0.35, 0.8, -0.8, 1.4, -1.4, 2.2, -2.2, Math.PI].map((side) => ({ side, up })));
/** Ways there: the short or the long way round the winner, and how much higher in between. */
const WAYS = [[0, 0], [0, 0.15], [1, 0], [0, 0.35], [1, 0.25], [0, 0.6], [1, 0.6], [0, 1]], STEPS = Array.from({ length: 25 }, (_, i) => i / 24);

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
  /** Where the way began, seen from the winner, and how far the camera looked beside them. */
  private from: { at: V3; yaw: number; pitch: number } | null = null;
  private front = 0; // the side from which one sees the face. It follows slowly when the winner turns away
  private way = { turn: 0, lift: 0 }; // turn: whole turns around the winner
  private began = HOLD;
  private cut = false;
  private place = PLACES[0];
  private side = 0; // on the way to this place
  private up = 0;
  private middle = 0; // height of what the camera looks at. It follows a jump softly
  private arm = 1; // how much of the distance has room
  private at = v3(); // the camera in the last picture, with yaw and pitch
  private yaw = 0;
  private pitch = 0;

  constructor(id: number) { this.id = id; }

  /** Whether the camera has left its usual place. */
  get flies(): boolean { return this.t >= HOLD; }

  /** Moves the camera away from its usual place. spot: where the feet of the winner are drawn. rise: how much taller the hats make them. Returns how far the flight is, from 0 to 1. */
  move(cam: Camera, m: Match, spot: V3, rise: number, calm: boolean, dt: number): number {
    if (!this.flies) return 0;
    const { yaw, vel, stats: { size } } = m.players[this.id], tall = (BODY.height + rise) * size, high = spot.y + tall / 2, first = !this.from, soon = (rate: number): number => (first ? 1 : 1 - Math.exp(-rate * dt));
    const boxes = m.boxes.filter((b) => b.skin !== 'doll' && b.skin !== 'pane'), gap = Math.min(0.25, 0.4 * size); // as behind a player, see Lens
    this.middle += (high - this.middle) * (first ? 1 : 1 - Math.exp(-8 * dt));
    const heart = v3(spot.x, high, spot.z), lag = v3(0, clamp(this.middle - high, -tall / 2, tall / 2), 0); // or whoever is thrown up by the field leaves the picture
    this.middle = high + lag.y * (segBoxes(heart, lag, boxes, gap)?.t ?? 1); // not below the floor somebody has jumped onto
    const middle = v3(spot.x, this.middle, spot.z), far = 1.6 + tall * 1.1;
    /** How much of the way from the winner to there is free. */
    const room = (to: V3, start = middle): number => segBoxes(start, to, boxes, gap)?.t ?? 1, later = add(middle, v3(vel.x, 0, vel.z), 0.5); // where they will be in half a second, or the next wall would be in the way at once
    const at = ({ side, up }: typeof this.place): V3 => scale(v3(Math.sin(this.front + side) * Math.cos(up), Math.sin(up), Math.cos(this.front + side) * Math.cos(up)), far);
    if (first) this.front = yaw + Math.PI;
    if (calm) {
      // One cut, and then the camera stays there and only turns. From further up, because the winner may run past below it.
      if (first) {
        const good = (p: typeof this.place): number => room(scale(at(p), 1.4)) * far * 1.4 - Math.abs(p.side) - p.up, best = PLACES.filter((p) => p.up > 0.5).reduce((a, b) => (good(b) > good(a) ? b : a)), to = scale(at(best), 1.4);
        this.at = add(middle, scale(to, room(to)));
        Object.assign(this, best, { place: best, cut: true, from: { at: v3(), yaw: 0, pitch: 0 } });
      }
      const to = sub(this.at, middle);
      cam.position.set(this.at.x, this.at.y, this.at.z);
      cam.rotation.set(down(to), Math.atan2(to.x, to.z), 0);
      return 1;
    }
    const away = short(yaw + Math.PI - this.front);
    if (Math.abs(away) > ASIDE) this.front += (away - Math.sign(away) * ASIDE) * soon(3);
    const now = room(at(this.place));
    if (first || now < 0.6) { // from nearer the winner would fill the picture
      const good = (p: typeof this.place): number => Math.min(room(at(p)), room(at(p), later)) * far - Math.abs(short(p.side - this.side)) - p.up, best = PLACES.reduce((a, b) => (good(b) > good(a) ? b : a));
      if (first || room(at(best)) > now * 1.3) this.place = best;
    }
    this.side += short(this.place.side - this.side) * soon(8);
    this.up += (this.place.up - this.up) * soon(8);
    let end = at({ side: this.side, up: this.up });
    /** To the better place at once. */
    const jump = (): void => { end = at(this.place); Object.assign(this, this.place, { cut: true, arm: room(end) }); };
    const last = (): number => Math.max(HOLD + WAY, this.began + 0.3), near = room(end);
    if ((this.cut || this.t >= last()) && near < 0.35 && room(at(this.place)) > near * 1.3) jump(); // or the camera would be inside the winner
    /** A place on the way around the winner, never through them. */
    const on = ({ turn, lift }: { turn: number; lift: number }, t: number): V3 => {
      const { at } = this.from!, k = smooth(t), a = Math.hypot(at.x, at.z), b = Math.hypot(end.x, end.z), start = Math.atan2(at.x, at.z);
      const r = a + (b - a) * (a < b ? smooth(Math.min(1, t * 2)) : k), angle = start + (this.front + this.side - start + turn) * k;
      return v3(Math.sin(angle) * r, at.y + (end.y - at.y) * k + lift * (a + b) * Math.sin(Math.PI * k), Math.cos(angle) * r);
    };
    const blocked = (p: V3, q: V3): boolean => !!segBoxes(p, sub(q, p), boxes, gap / 2);
    /** Finds a way from here. None: a cut. */
    const leave = ({ x, y, z }: V3, yaw: number, pitch: number): void => {
      const to = sub(v3(x, y, z), middle);
      if (Math.hypot(to.x, to.z) < 0.5) Object.assign(to, { x: Math.sin(yaw) * 0.01, z: Math.cos(yaw) * 0.01 }); // out of the own head backwards
      const start = Math.atan2(to.x, to.z), far = this.front + this.side - start, around = short(far);
      this.from = { at: to, yaw: short(yaw - start), pitch: pitch - down(to) };
      const way = WAYS.map(([long, lift]) => ({ turn: around - far - long * Math.sign(around) * 2 * Math.PI, lift }))
        .find((w) => STEPS.every((t, i) => !i || !blocked(add(middle, on(w, STEPS[i - 1])), add(middle, on(w, t)))));
      this.began = this.t;
      if (way) this.way = way; else jump();
    };
    if (first) leave(cam.position, cam.rotation.y, cam.rotation.x);
    const time = (): number => (this.cut ? 1 : Math.min(1, (this.t - this.began) / (last() - this.began)));
    // The winner runs on, and a wall is in the way.
    if (!first && time() < 1 && blocked(this.at, add(middle, on(this.way, time())))) leave(this.at, this.yaw, this.pitch);
    const t = time();
    let to = on(this.way, t);
    if (t === 1) { // from now on nothing stays between them
      const free = room(to);
      to = scale(to, this.arm += (free - this.arm) * soon(free < this.arm ? 18 : 7));
    }
    const left = this.cut ? 0 : 1 - smooth(Math.min(1, t * 1.6)), { x, y, z } = this.at = add(middle, to);
    this.yaw = Math.atan2(to.x, to.z) + this.from!.yaw * left;
    this.pitch = down(to) + this.from!.pitch * left;
    cam.position.set(x, y, z);
    cam.rotation.set(this.pitch, this.yaw, 0);
    return Math.max(0.001, smooth(t));
  }
}
