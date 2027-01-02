import * as THREE from 'three';
import { BODY, ROUND } from '../../sim/config.ts';
import { add, scale, segBoxes, segSphere, v3 } from '../../sim/math.ts';
import type { V3 } from '../../sim/math.ts';
import type { Match, Player } from '../../sim/match/match.ts';
import type { Finale } from './finale.ts';
import { bend, lookout, pullOf } from './flight.ts';

const PARADE = 1.9; // seconds
const FLIGHT = 1.3; // seconds from the picture from above down to the player
const LANDING = 0.45; // seconds of the flight before the camera begins to circle around a character with new cards
const smooth = (t: number): number => t * t * (3 - 2 * t);
export const plain = (a: THREE.Vector3): V3 => v3(a.x, a.y, a.z);

/** What the camera needs from the picture. own: it follows me. rise: how much taller the hats make them. radius: of the arena. star: the winner at the end of a match, where their feet are drawn and how much taller the hats make them. */
export interface Situation { own: boolean; rise: number; radius: number; shake: number; calm: boolean; star?: { spot: THREE.Vector3; rise: number } }

/** The camera of a fight: behind the player, in the head, or on its way down from above. */
export class Lens {
  readonly cam = new THREE.PerspectiveCamera(75, 1, 0.05, 400);
  firstPerson = false;
  /** In degrees from top to bottom, the choice of this person. 75 is normal. */
  fov = 75;
  yaw = 0;
  pitch = 0;
  paradeT = 0; // while the camera flies around a character with a new card
  tourT = 0; // seconds since the arena is shown, evenly also for a guest
  air = 0; // 1 while the camera shows the arena from above or the winner of the match, 0 when it is with the player
  finale: Finale | null = null; // at the end of a match
  dist = 5;
  inside = 0; // 0 third person, 1 first person
  private eye = new THREE.Vector3(); // where the camera belongs, also while it is still in the air
  private aim = new THREE.Vector3(0, 0, -1); // where the camera looks without screen shake, which must not move shots
  private lastSpot = new THREE.Vector3();
  private jumped = new THREE.Vector3(); // what is left of a sudden change of place
  private pull: V3 | null | undefined; // bends the way down. null: there is none, undefined: not worked out yet
  private camYaw = 0;
  private camPitch = 0;
  private zoom = 0;

  /** At the start of a fight. */
  start(yaw: number): void {
    this.jumped.set(0, 0, 0);
    this.lastSpot.set(0, 1e9, 0);
    this.tourT = 0;
    this.finale = null;
    this.pull = undefined;
    this.yaw = yaw;
    this.pitch = -0.08;
  }

  parade(): void { this.paradeT = PARADE; }

  /** The picture jumps closer for a moment, for the big hits. */
  punch(strength: number): void { this.zoom = Math.max(this.zoom, strength); }

  /** Around the arena, behind the menu. */
  circle(radius: number, time: number): void {
    const r = radius + 6;
    this.air = 0;
    this.open(this.fov); // so that one sees the choice on the start screen too
    this.cam.position.set(Math.cos(time * 0.09) * r, r * 0.48, Math.sin(time * 0.09) * r);
    this.cam.lookAt(0, 0.5, 0);
  }

  /** Yaw and pitch of the picture that aimPoint belongs to. The mouse may have moved on since then. */
  get view(): [number, number] { const { x, y, z } = this.aim; return [Math.atan2(-x, -z), Math.atan2(y, Math.hypot(x, z))]; }

  /** World point under the crosshair. Bullets fly from the player to this point. spots: where the feet are drawn. */
  aimPoint(m: Match, me: number, spots: V3[]): V3 {
    const dir = plain(this.aim);
    const o = plain(this.eye);
    // Start the ray level with the player, so things between camera and player are ignored.
    const p = spots[me];
    const skip = Math.max(0, (p.x - o.x) * dir.x + (p.y + 1 - o.y) * dir.y + (p.z - o.z) * dir.z) + 0.4;
    const from = add(o, dir, skip), d = scale(dir, 90);
    let t = segBoxes(from, d, m.boxes)?.t ?? 1;
    for (const foe of m.players) {
      if (!foe.alive || !m.canHit(me, foe)) continue;
      const f = spots[foe.id], r = BODY.height * foe.stats.size * 0.5, h = segSphere(from, d, v3(f.x, f.y + r, f.z), r);
      if (h >= 0 && h < t) t = h;
    }
    return add(from, d, t);
  }

  /** Puts the camera behind the player, or into the head. */
  place(m: Match, p: Player, spot: THREE.Vector3, now: Situation, dt: number, time: number): void {
    const { cam } = this, inside = this.firstPerson && now.own ? 1 : 0;
    this.air = 0;
    this.inside += (inside - this.inside) * (1 - Math.exp(-14 * dt));
    if (Math.abs(this.inside - inside) < 0.01) this.inside = inside;
    if (now.own) { this.camYaw = this.yaw; this.camPitch = this.pitch; }
    else {
      const k = 1 - Math.exp(-7 * dt), turn = p.yaw - this.camYaw;
      this.camYaw += (turn - Math.round(turn / (2 * Math.PI)) * 2 * Math.PI) * k; // the short way round
      this.camPitch += (p.pitch - this.camPitch) * k;
    }
    // Whoever changes places in an instant sees the way, not a cut.
    if (this.lastSpot.y < 1e8 && spot.distanceTo(this.lastSpot) > 2.5) this.jumped.add(this.lastSpot).sub(spot);
    this.lastSpot.copy(spot);
    this.jumped.multiplyScalar(Math.exp(-16 * dt));
    const flight = this.tour(m, now.calm, dt);
    if (m.phase !== 'countdown') this.paradeT = 0; else if (flight * FLIGHT >= LANDING) this.paradeT = Math.max(0, this.paradeT - dt);
    const turn = 1 - this.paradeT / PARADE, circle = this.paradeT > 0 ? Math.PI * 2 * smooth(turn) : 0, close = this.paradeT > 0 ? Math.sin(turn * Math.PI) : 0;
    const size = p.stats.size, tp = 1 - this.inside * (1 - close);
    cam.rotation.set(this.camPitch, this.camYaw, 0, 'YXZ');
    this.aim.set(0, 0, -1).applyQuaternion(cam.quaternion);
    if (circle) cam.rotation.set(this.camPitch * (1 - close) - 0.12 * close, this.camYaw + circle, 0, 'YXZ');
    const pivot = spot.clone().add(this.jumped);
    pivot.y += BODY.height * size * 0.5;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(cam.quaternion);
    const boxes = m.boxes.filter((b) => b.skin !== 'doll' && b.skin !== 'pane'); // dolls that are in the way are not drawn, and Snack Machine is too narrow for a camera behind its glass
    const gap = Math.min(0.25, 0.4 * size); // less than half a body, or whoever stands at a wall looks through it
    const reach = (from: THREE.Vector3, dir: THREE.Vector3, l: number): number => {
      const d = dir.clone().multiplyScalar(l);
      const h = segBoxes(plain(from), plain(d), boxes, gap);
      return h ? Math.max(0, h.t * l - 0.01) : l; // exactly at the gap, the next ray would not see this block
    };
    const up = new THREE.Vector3(0, 1, 0);
    pivot.addScaledVector(up, reach(pivot, up, BODY.height * size * 0.18 + 0.55 * tp));
    pivot.addScaledVector(right, reach(pivot, right, 0.95 * size * tp * (1 - close)));
    back.multiplyScalar((4.4 + size * 0.6 + 0.35 * now.rise) * tp - close);
    const roof = segBoxes(plain(pivot), plain(back), boxes, gap);
    if (roof && roof.n.y < 0) {
      // Along below the ceiling, instead of close to the head. But not far below the line of the aim, or the crosshair is on the ground beside the feet.
      const low = back.y * roof.t * 0.98, high = BODY.height * size * 0.68 + 0.55;
      const k = Math.min(1, Math.max((low + high * 0.5) / back.y, (high * 1.2) / back.length()));
      back.set(back.x * k, low, back.z * k);
    }
    const full = back.length(), want = reach(pivot, back.normalize(), full);
    // Snap in when something is in the way, ease back out.
    this.dist = want < this.dist ? want : this.dist + (want - this.dist) * (1 - Math.exp(-7 * dt));
    cam.position.copy(pivot).addScaledVector(back, Math.max(0, this.dist - 0.05));
    this.eye.copy(cam.position);
    if (flight < 1) this.fly(m, p, now, flight);
    if (this.finale && now.star) this.air = this.finale.move(cam, m, now.star.spot, now.star.rise, now.calm, dt);

    const s = now.shake;
    cam.rotation.x += Math.sin(time * 71) * 0.035 * s;
    cam.rotation.y += Math.sin(time * 83 + 1) * 0.035 * s;
    cam.rotation.z = Math.sin(time * 67 + 2) * 0.05 * s;
    this.zoom *= Math.exp(-9 * dt);
    this.open(75 + (this.fov - 75 + 8 * this.inside) * (1 - this.air) - 14 * this.zoom); // from above the whole arena has to fit, whatever somebody has chosen
  }

  private open(fov: number): void {
    if (Math.abs(this.cam.fov - fov) < 0.01) return;
    // Nothing nearer than this is drawn. In a wide picture its corners are further out, and a tiny player beside a wall would look through it.
    Object.assign(this.cam, { fov, near: Math.min(0.05, 0.0443 / Math.tan((fov * Math.PI) / 360)) }).updateProjectionMatrix();
  }

  /** How far the camera is on its way down to the player: 0 while the arena is shown from above, 1 when it is there. */
  private tour(m: Match, calm: boolean, dt: number): number {
    const now = m.phase === 'intro' ? m.phaseT : m.phase === 'countdown' && ROUND.intro > 0 ? ROUND.intro + m.phaseT : Infinity;
    // A guest hears about the time in small jumps.
    this.tourT = Math.abs(now - this.tourT) < 0.4 ? this.tourT + (now - this.tourT) * (1 - Math.exp(-12 * dt)) : now;
    const way = THREE.MathUtils.clamp((this.tourT - ROUND.intro) / FLIGHT, 0, 1);
    if (now > ROUND.intro && (calm || this.pull === null)) return 1; // a cut
    return way;
  }

  /** Puts the camera above the arena, on the side of the player, or somewhere on the way from there to its place. */
  private fly(m: Match, p: Player, now: Situation, flight: number): void {
    const cam = this.cam, r = now.radius, t = now.calm ? ROUND.intro : Math.min(this.tourT, ROUND.intro), there = cam.position.clone(), turned = cam.rotation.clone();
    const side = Math.atan2(p.pos.z, p.pos.x) + 0.13 * (ROUND.intro - t), { far, high, low } = lookout(m.arena.name, r);
    cam.position.set(Math.cos(side) * far, high, Math.sin(side) * far);
    // The arena stands a bit to the right and up, because the box with its name covers the lower left.
    cam.lookAt(-Math.sin(side) * r * 0.24, low, Math.cos(side) * r * 0.24);
    const way = smooth(flight);
    this.air = 1 - way;
    if (!flight) return;
    const above = plain(cam.position), back = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
    if (this.pull === undefined) this.pull = pullOf(above, plain(there), plain(back), m.boxes, p.stats.size);
    if (!this.pull) { cam.position.copy(there); cam.rotation.copy(turned); this.air = 0; return; }
    const at = bend(above, this.pull, plain(there), way);
    cam.position.set(at.x, at.y, at.z);
    cam.rotation.set(cam.rotation.x + (turned.x - cam.rotation.x) * way, cam.rotation.y + (turned.y - cam.rotation.y) * way, 0);
  }
}
