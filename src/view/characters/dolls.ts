import * as THREE from 'three';
import type { Arena } from '../../sim/arenas/arenas.ts';
import type { CardId } from '../../sim/cards/cards.ts';
import { BODY, DOLLS } from '../../sim/config.ts';
import { clamp, segSphere, sub, v3 } from '../../sim/math.ts';
import type { V3 } from '../../sim/math.ts';
import type { Match, Player } from '../../sim/match/match.ts';
import { feetOf, poses } from '../../sim/mechanics.ts';
import { Character } from './character.ts';
import type { Copy, Crowd } from './crowd.ts';
import { covers } from '../match/flight.ts';

/*
 * The dolls of Doll Shop. Everybody in the match has one model, which wears their cards and stands still, and all dolls are copies of these models.
 * An opponent who stands still is drawn as a copy of the own model, too. So nothing in the picture can tell them from a doll.
 */

/** box: its place in the boxes of the arena. like: the player it looks like. */
export interface Doll { box: number; at: V3; yaw: number; like: number }

/** Which dolls there are in this fight. Worked out from what every screen knows, and fair: two dolls on opposite places look like opponents. */
export function dollsOf({ boxes }: Arena, players: Pick<Player, 'id' | 'team'>[], fight: number): Doll[] {
  const teams = [0, 1].map((t) => players.filter((p) => p.team === t));
  return boxes.flatMap((b, i) => (b.skin === 'doll' ? [i] : [])).map((box, n) => {
    const at = feetOf(boxes[box]), k = n >> 1, team = teams[(n + k + fight) % 2];
    const other = ((k * 0.618 + fight * 0.37) % 1) - 0.5; // most look into the middle, like people at the start
    return { box, at, yaw: Math.atan2(at.x, at.z) + other * 3, like: team[((k >> 1) + fight) % team.length].id };
  });
}

/** Who has stood still for so long that dolls at this place look at them: the nearest one. */
export function noticed(players: Player[], at: V3, not = -1): Player | null {
  let best = DOLLS.near, who: Player | null = null;
  for (const p of players) {
    const far = Math.hypot(p.pos.x - at.x, p.pos.y - at.y, p.pos.z - at.z);
    if (p.id !== not && p.alive && p.fx.still >= DOLLS.stares && far < best) { best = far; who = p; }
  }
  return who;
}

const NEAR = 8; // metres from the camera within which a copy has all corners
const SMALLEST = 0.6, LARGEST = 1.4; // a doll takes the size of its player as long as that is near the size of its glass
const seen = new THREE.Frustum(), view = new THREE.Matrix4(), ball = new THREE.Sphere(undefined, 4); // room for tall hats and for shadows that fall into the picture
const ZERO = new THREE.Vector3();
const short = (a: number): number => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

export class Dolls {
  private models: Character[] = [];
  private list: Doll[] = [];
  private broken = new Set<number>();
  private built = ''; // for which arena and fight
  /** How far the heads are turned: of the players, then of the dolls. */
  private turns: number[] = [];

  /** New players. */
  clear(): void {
    for (const c of this.models) c.dispose();
    this.models = [];
    this.built = '';
  }

  /** Slowly towards whoever is noticed there, or back. Returns how far the head is turned. */
  private look(m: Match, i: number, at: V3, yaw: number, dt: number, not?: number): number {
    const now = this.turns[i] ?? 0, who = noticed(m.players, at, not), want = who ? short(Math.atan2(at.x - who.pos.x, at.z - who.pos.z) - yaw) : 0;
    return (this.turns[i] = now + clamp((want - now) * 2.5, -1.8, 1.8) * dt);
  }

  /**
   * Draws all dolls, and those of the players who pass for one. spots: where the feet of the players are drawn. cards: what they wear. me: the player whose screen this is, null behind the menu.
   * eye: the camera while it is behind a player, whose feet are at follows. What stands between them or beside the camera would hide everything, so it is not drawn. make: a model without a health bar.
   */
  draw(m: Match, cards: CardId[][], crowd: Crowd, spots: THREE.Vector3[], me: number | null, eye: V3 | null, follows: V3, camera: THREE.PerspectiveCamera, time: number, dt: number, make: (id: number) => Character): void {
    const { arena, players } = m, key = `${m.arenaIndex}/${m.fight}/${arena.boxes.length}`;
    if (key !== this.built) {
      this.built = key;
      this.list = dollsOf(arena, players, m.fight);
      this.turns = [];
      this.broken.clear();
      if (!this.list.length) return;
      players.forEach((p) => { this.models[p.id] ??= make(p.id); });
    }
    if (!this.list.length) return;
    const gone = new Set(m.panes.flatMap(([i, hp]) => (hp <= 0 ? [i] : []))), all = players.map((): Copy[] => []);
    seen.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const add = (id: number, { x, y, z }: V3, yaw: number, turn: number, k: number): void => {
      ball.center.set(x, y, z);
      if (seen.intersectsSphere(ball)) all[id].push({ x, y, z, k, c: Math.cos(yaw) * k, s: Math.sin(yaw) * k, hc: Math.cos(yaw + turn) * k, hs: Math.sin(yaw + turn) * k, far: ball.center.distanceTo(camera.position) > NEAR });
    };
    const pose = players.map((p): Player => ({
      ...p, vel: v3(), alive: true, grounded: true, hp: p.alive ? p.hp : p.stats.maxHp, blockT: 0, reloadT: 0, fx: { ...p.fx, ghost: 0, still: 0, mark: 0 }, stats: { ...p.stats, size: clamp(p.stats.size, SMALLEST, LARGEST) },
    }));
    players.forEach((p) => { this.models[p.id].dress(p, cards[p.id], time); this.models[p.id].update(pose[p.id], ZERO, 0, -0.08, dt, time, camera, null, false); });
    this.list.forEach(({ box, at, yaw, like }, n) => {
      if (gone.has(box)) {
        if (!this.broken.has(box)) { this.broken.add(box); this.models[like].burst(crowd, at.y + 0.1, 0.4, new THREE.Matrix4().makeRotationY(yaw).setPosition(at.x, at.y, at.z)); }
        return;
      }
      const turn = this.look(m, players.length + n, at, yaw, dt), middle = v3(at.x, at.y + BODY.height / 2, at.z);
      if (eye && (covers(eye, middle, 1) || segSphere(eye, sub(v3(follows.x, follows.y + BODY.height, follows.z), eye), middle, 1) >= 0)) return;
      add(like, at, yaw, turn, 1);
    });
    for (const p of players) {
      if (me === null || !hidden(m, p, me)) { this.turns[p.id] = 0; continue; }
      add(p.id, spots[p.id], p.yaw, this.look(m, p.id, p.pos, p.yaw, dt, p.id), p.stats.size / pose[p.id].stats.size);
    }
    players.forEach((p) => { if (all[p.id].length) this.models[p.id].copies(crowd, all[p.id]); });
  }
}

/** Whether this player passes for a doll on the screen of player me: no name, no health bar. */
export const hidden = (m: Match, p: Player, me: number): boolean => p.team !== m.players[me].team && poses(m.arena, p);
