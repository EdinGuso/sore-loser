import * as THREE from 'three';
import { BODY } from '../sim/config.ts';
import { centre } from '../sim/match.ts';
import type { Match } from '../sim/match.ts';
import { segBoxes, sub, v3 } from '../sim/math.ts';
import { $, make } from './hud.ts';

const NEAR_AIM = Math.cos((6 * Math.PI) / 180), SHOW_HIT = 2, FADE = 40;
const at = new THREE.Vector3(), ahead = new THREE.Vector3();

/**
 * Names over the heads in team matches. Teammates always have one, also behind walls, with their health.
 * Opponents only where they can be seen anyway, so that a name never gives them away.
 */
export class Tags {
  private tags: { box: HTMLElement; fill: HTMLElement }[] = [];
  private hitT: number[] = [];

  setup(m: Match, me: number, names: string[]): void {
    $('tags').replaceChildren();
    this.hitT = m.players.map(() => 0);
    this.tags = m.players.length === 2 ? [] : m.players.map((p) => {
      const box = make('div', p.team === m.players[me].team ? 'tag mate' : 'tag'), bar = make('i'), fill = make('b');
      bar.append(fill);
      box.append(names[p.id], bar);
      box.hidden = true;
      $('tags').append(box);
      return { box, fill };
    });
  }

  /** The player who sits here has hit this one. */
  hit(id: number): void { this.hitT[id] = SHOW_HIT; }

  /** spots: where the feet of the players are drawn. rise: height of their hats. watch: the player the camera follows. */
  update(m: Match, me: number, watch: number, spots: THREE.Vector3[], rise: number[], camera: THREE.PerspectiveCamera, dt: number): void {
    const from = v3(camera.position.x, camera.position.y, camera.position.z);
    camera.getWorldDirection(ahead);
    this.tags.forEach(({ box, fill }, id) => {
      const p = m.players[id], mate = p.team === m.players[me].team;
      this.hitT[id] = Math.max(0, this.hitT[id] - dt);
      at.copy(spots[id]).sub(camera.position);
      const far = at.length(), dir = at.dot(ahead) / far;
      const show = p.alive && id !== watch && id !== me && dir > 0.2 &&
        (mate || ((dir > NEAR_AIM || this.hitT[id] > 0) && !segBoxes(from, sub(centre(p), from), m.boxes.filter((b) => !b.glass))));
      box.hidden = !show;
      if (!show) return;
      at.copy(spots[id]);
      at.y += (BODY.height + rise[id]) * p.stats.size + 0.45;
      at.project(camera);
      box.style.transform = `translate(-50%, -100%) translate(${((at.x + 1) * innerWidth / 2).toFixed(1)}px, ${((1 - at.y) * innerHeight / 2).toFixed(1)}px)`;
      box.style.opacity = String(Math.min(1, Math.max(0.4, 1 - (far - FADE) / FADE)));
      if (mate) fill.style.transform = `scaleX(${p.hp / p.stats.maxHp})`;
    });
  }
}
