import * as THREE from 'three';
import { BODY } from '../../sim/config.ts';
import { centre } from '../../sim/match/match.ts';
import type { Match, Player } from '../../sim/match/match.ts';
import { segBoxes, sub, v3 } from '../../sim/math.ts';
import type { Box } from '../../sim/math.ts';
import { hidden } from './dolls.ts';
import { $, make, stutterSign } from '../hud/hud.ts';
import { NOT_PANES } from '../arenas/lines.ts';

const NEAR_AIM = Math.cos((6 * Math.PI) / 180), SHOW_HIT = 2, FADE = 40, SAID = 1200; // milliseconds
const at = new THREE.Vector3(), ahead = new THREE.Vector3();

/**
 * Names over the heads in team matches. Teammates always have a mark, also behind walls, and their name when one looks at them.
 * Opponents only where they can be seen anyway, so that a name never gives them away.
 */
export class Tags {
  private tags: HTMLElement[] = [];
  private hitT: number[] = [];
  private said: { id: number; box: HTMLElement }[] = [];

  setup(m: Match, me: number, names: string[]): void {
    $('tags').replaceChildren();
    this.hitT = m.players.map(() => 0);
    this.tags = m.players.length === 2 ? [] : m.players.map((p) => {
      const box = make('div', p.team === m.players[me].team ? 'tag mate' : 'tag');
      box.append(make('b', '', names[p.id]));
      box.hidden = true;
      $('tags').append(box);
      return box;
    });
  }

  /** Beside the names of those whose connection stutters. */
  setStutters(ids: number[]): void {
    this.tags.forEach((box, id) => { box.querySelector('.stutter')?.remove(); if (ids.includes(id)) box.append(stutterSign()); });
  }

  /** The player who sits here has hit this one. */
  hit(id: number): void { this.hitT[id] = SHOW_HIT; }

  /** A word over each of these players for a moment. It goes along with them. */
  say(ids: number[], text: string, color: string): void {
    for (const id of ids) {
      const box = make('div', 'said', '', make('b', '', text));
      box.hidden = true; // until update has found its place
      box.style.setProperty('--c', color);
      $('tags').append(box);
      this.said.filter((s) => s.id === id).forEach((s) => s.box.remove());
      this.said.push({ id, box });
      setTimeout(() => box.remove(), SAID);
    }
  }

  /** spots: where the feet of the players are drawn. rise: height of their hats. watch: the player the camera follows, unseen: who is not drawn, as in first person. sheets: what else hides people. */
  update(m: Match, me: number, watch: number, spots: THREE.Vector3[], rise: number[], camera: THREE.PerspectiveCamera, sheets: Box[], dt: number, unseen: boolean): void {
    const from = v3(camera.position.x, camera.position.y, camera.position.z);
    camera.getWorldDirection(ahead);
    const put = (box: HTMLElement, x: number, y: number): void => { box.style.transform = `translate(-50%, -100%) translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; };
    /** The place over a head, in pixels. */
    const over = (id: number): [x: number, y: number] => {
      at.copy(spots[id]);
      at.y += (BODY.height + rise[id]) * m.players[id].stats.size + 0.45;
      at.project(camera);
      return [(at.x + 1) * innerWidth / 2, (1 - at.y) * innerHeight / 2];
    };
    /** Teammates everywhere, opponents only where nothing is in front of them. */
    const seen = (p: Player): boolean => p.team === m.players[me].team ||
      (!hidden(m, p, me) && !segBoxes(from, sub(centre(p), from), [...m.boxes.filter((b) => !b.glass || NOT_PANES.includes(b.skin!)), ...sheets]));
    this.tags.forEach((box, id) => {
      const p = m.players[id], mate = p.team === m.players[me].team;
      this.hitT[id] = Math.max(0, this.hitT[id] - dt);
      const half = (BODY.height * p.stats.size) / 2;
      at.copy(spots[id]).sub(camera.position).y += half;
      const far = at.length(), dir = at.dot(ahead) / far, near = dir > Math.min(NEAR_AIM, Math.cos(Math.atan(half / far))) || this.hitT[id] > 0; // up close the whole body counts
      const show = p.alive && id !== watch && id !== me && dir > 0.2 &&
        (mate || near) && seen(p);
      box.hidden = !show;
      if (!show) return;
      box.classList.toggle('near', near);
      put(box, ...over(id));
      box.style.opacity = String(Math.min(1, Math.max(0.4, 1 - (far - FADE) / FADE)));
    });
    this.said = this.said.filter((s) => s.box.isConnected).sort((a, b) => Number(a.id === watch) - Number(b.id === watch));
    const taken: [x: number, y: number][] = [];
    for (const { id, box } of this.said) {
      const p = m.players[id], own = id === watch && unseen, name = this.tags[id];
      let [x, y] = over(id);
      box.hidden = !p.alive || (!own && (at.z > 1 || !seen(p)));
      if (box.hidden) continue;
      if (own) { x = innerWidth / 2; y = innerHeight * 0.3; } // above the crosshair
      else if (name && !name.hidden) y -= name.offsetHeight;
      // Whom one shoots at is often right above the own head on the screen. Then the own word goes on top.
      const high = box.offsetHeight, wide = box.offsetWidth;
      for (const [a, b] of taken) if (Math.abs(a - x) < wide && Math.abs(b - y) < high) y = b - high;
      taken.push([x, y]);
      put(box, x, y);
    }
  }
}
