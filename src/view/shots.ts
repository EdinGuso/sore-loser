import * as THREE from 'three';
import { CARDS } from '../sim/cards.ts';
import type { CardId, Family } from '../sim/cards.ts';
import { LOOK, MAX_BULLETS } from '../sim/match.ts';
import type { Bullet, Match } from '../sim/match.ts';
import type { Character } from './character.ts';
import type { Crowd, Shape } from './crowd.ts';
import type { Effects } from './effects.ts';
import { powerOf, wornBy } from './looks.ts';
import { pairsOf } from './pairs.ts';
import type { Pair } from './pairs.ts';

/*
 * How bullets look. Every card fills one layer, so any mix of cards gives its own bullet without special cases:
 * one shape, all colours of the build in the trail, at most two patterns. The core is always the bright colour of
 * the team, because that is what hits.
 */
export type Form = 'ball' | 'comet' | 'bubble' | 'needle' | 'drill' | 'bee';
export type Pattern = 'wave' | 'spiral' | 'petals' | 'snow' | 'drops';
export interface Style { form: Form; colors: string[]; patterns: Pattern[]; pairs: Set<Pair>; power: number }

const FORMS: [Family, Form][] = [['one', 'comet'], ['orbs', 'bubble'], ['sniper', 'needle'], ['pierce', 'drill']]; // the first one wins
const PATTERNS: [Family, Pattern][] = [['pierce', 'spiral'], ['homing', 'wave'], ['bloom', 'petals'], ['chill', 'snow'], ['vampire', 'drops']];
export function styleOf(cards: CardId[], color: string): Style {
  const worn = wornBy(cards), pairs = pairsOf(worn), colors = [color];
  for (const f of worn.keys()) if (['bullet', 'hit'].includes(CARDS[f].group) || CARDS[f].tier === 'legendary') colors.push(CARDS[f].color);
  return {
    form: FORMS.find(([f]) => worn.has(f))?.[1] ?? (pairs.has('bees') ? 'bee' : 'ball'),
    colors, pairs, patterns: PATTERNS.filter(([f]) => worn.has(f)).map(([, p]) => p).slice(0, 2), power: powerOf(cards),
  };
}

const EXTRAS = 260, SIGHT = 45; // bullets with more than a core and a trail, and how far away
const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), local = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler();
const pos = new THREE.Vector3(), vel = new THREE.Vector3(), size = new THREE.Vector3(), at = new THREE.Vector3(), tint = new THREE.Color();
const Z = new THREE.Vector3(0, 0, 1), WHITE = new THREE.Color('#ffffff'), GOLD = '#ffc62e';

interface Beam { from: THREE.Vector3; to: THREE.Vector3; color: string; t: number; dur: number; wide: number }

export class Shots {
  /** By the number of the player. */
  styles: Style[] = [];
  private cores: THREE.InstancedMesh;
  private trails = new Map<number, { p: THREE.Vector3; way: number }>();
  private beams: Beam[] = [];
  private crowd: Crowd;
  private fx: Effects;

  constructor(scene: THREE.Scene, crowd: Crowd, fx: Effects) {
    this.crowd = crowd;
    this.fx = fx;
    this.cores = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial(), MAX_BULLETS);
    this.cores.frustumCulled = false;
    this.cores.setColorAt(0, WHITE);
    this.cores.count = 0;
    scene.add(this.cores);
  }

  get count(): number { return this.cores.count; }

  clear(): void { this.trails.clear(); this.beams = []; this.cores.count = 0; }

  /** A line of light that fades. */
  beam(from: THREE.Vector3, to: THREE.Vector3, color: string, dur = 0.25, wide = 0.03): void { this.beams.push({ from: from.clone(), to: to.clone(), color, t: 0, dur, wide }); }

  /** Adds a shape to the bullet that `base` stands for. Its flight is along +Z. */
  private put(shape: Shape, s: [number, number, number], x: number, y: number, z: number, color: THREE.ColorRepresentation, glow: number, turn: [number, number, number] = [0, 0, 0], tier = 0, fade = 1): void {
    local.compose(at.set(x, y, z), q2.setFromEuler(e.set(...turn)), size.set(...s));
    this.crowd.put(shape, m4.multiplyMatrices(base, local), tint.set(color), glow, tier, fade);
  }

  private dress(b: Bullet, { form, colors, pairs }: Style, time: number, age: number): void {
    const r = b.size, spin = time * 14 + b.id;
    if (b.child) { this.put('gem', [0.16, 0.16, 0.05], 0, 0, 0, pairs.has('redMoon') ? '#ff3d5a' : '#fff2a0', 1.6, [0, 0, spin]); return; }
    if (b.back === 2) { // a boomerang on its way home
      for (const s of [-1, 1]) this.put('box', [r * 1.2, 0.07, r * 4.5], s * r * 1.5, 0, 0, colors.at(-1)!, 0.9, [0, spin * 1.4 + s * 0.8, 0], 2);
      return;
    }
    if (b.look === LOOK.lucky || b.look === LOOK.last) {
      if (pairs.has('dice') && b.look === LOOK.lucky) this.put('tube', [r * 2.4, r * 0.5, r * 2.4], 0, 0, 0, GOLD, 1, [spin * 0.6, 0, 0], 3);
      else this.put('ring', [r * 2.1, r * 2.1, r * 2], 0, 0, 0, GOLD, 1.4, [0, 0, spin]);
    }
    if (b.look === LOOK.paid) this.put('box', [r * 2.6, 0.02, r * 1.6], Math.sin(spin) * 0.15, -0.1, -r * 3, pairs.has('money') ? '#7dffb0' : '#ff5a5a', 0.8, [0, spin, 0.4]);
    if (form === 'comet') {
      this.put('ring', [r * 2.4, r * 2.4, r * 3], 0, 0, -r, GOLD, 1.5, [0, 0, spin], 3);
      this.put('cone', [r * 1.7, r * 9, r * 1.7], 0, 0, -r * 4.5, '#ffb02e', 1.4, [-Math.PI / 2, 0, 0], 3, 0.55);
    } else if (form === 'bubble') {
      const wobble = 1 + 0.12 * Math.sin(time * 9 + b.id), grown = pairs.has('planets') ? 1 + 0.25 * Math.min(1, age) : 1;
      this.put('ball', [r * wobble * grown, (r / wobble) * grown, r * grown], 0, 0, 0, pairs.has('planets') ? '#3a2a9c' : colors[1] ?? '#7de3ff', 0.5, [0, 0, 0], 1, 0.45);
      if (pairs.has('planets')) {
        this.put('ring', [r * 1.75, r * 1.75, r * 0.5], 0, 0, 0, '#ffd27a', 0.9, [1.2, 0.4, 0]);
        this.put('ball', [r * 0.22, r * 0.22, r * 0.22], Math.cos(spin * 0.25) * r * 1.9, 0.2, Math.sin(spin * 0.25) * r * 1.9, '#ff8fd0', 0.9);
      }
    } else if (form === 'drill') this.put('cone', [r * 1.3, r * 3.4, r * 1.3], 0, 0, r * 2.4, '#dfe8f4', 0.5, [Math.PI / 2, spin * 2, 0], 1);
    else if (form === 'bee') {
      for (const z of [-0.6, 0.5]) this.put('ring', [r * 1.02, r * 1.02, r * 2.6], 0, 0, r * z, '#1b1526', 0);
      for (const s of [-1, 1]) this.put('ball', [r * 1.5, 0.02, r * 0.75], s * r * 1.5, r * 0.9, 0, '#ffffff', 0.5, [0, s * 0.3, s * (0.4 + 0.7 * Math.sin(spin * 4))], 0, 0.7);
    }
  }

  update(m: Match, alpha: number, chars: Character[], me: number, camera: THREE.Vector3, time: number, dt: number): void {
    const colors = chars.map((c) => new THREE.Color(c.color)), team = m.players[me].team;
    // Shots of teammates are darker, so that the own ones and the dangerous ones stand out.
    const bright = colors.map((c, id) => c.clone().lerp(WHITE, 0.45).multiplyScalar(id !== me && m.players[id].team === team ? 1.2 : 2));
    const alive = new Set<number>();
    let n = 0, extras = 0;
    for (const b of m.bullets) {
      if (n >= MAX_BULLETS) break;
      alive.add(b.id);
      const style = this.styles[b.by], age = m.players[b.by].stats.life - b.life;
      pos.set(b.prev.x + (b.pos.x - b.prev.x) * alpha, b.prev.y + (b.pos.y - b.prev.y) * alpha, b.prev.z + (b.pos.z - b.prev.z) * alpha);
      // Bullets start at the player's eye. For the first metres, draw them coming from the gun instead.
      if (age < 0.12 && b.by === b.owner && !b.child) pos.lerp(chars[b.owner].muzzle, Math.max(0, 1 - age / 0.12) * 0.8);
      vel.set(b.vel.x, b.vel.y, b.vel.z).normalize();
      q.setFromUnitVectors(Z, vel);
      const near = pos.distanceToSquared(camera) < SIGHT * SIGHT, sad = b.look === LOOK.unlucky;
      const r = b.size * (style.form === 'bubble' && !b.child ? 0.5 : 1), long = b.child ? 1 : style.form === 'needle' ? 7 : b.look === LOOK.last ? 4 : style.form === 'bubble' ? 1 : 2;
      this.cores.setMatrixAt(n, m4.compose(pos, q, size.set(r, r, r * long)));
      this.cores.setColorAt(n++, sad ? tint.copy(bright[b.owner]).multiplyScalar(0.55) : bright[b.owner]);
      if (near && extras < EXTRAS && (style.power > 0 || b.child)) {
        extras++;
        base.compose(pos, q, size.set(1, 1, 1));
        this.dress(b, style, time, age);
      }
      const last = this.trails.get(b.id);
      if (!last) { this.trails.set(b.id, { p: pos.clone(), way: b.id * 3 }); continue; }
      const d = last.p.distanceTo(pos), step = Math.max(0.28, b.size * 0.9), count = Math.min(8, Math.floor(d / step));
      const own = b.owner === b.by ? undefined : chars[b.owner].color; // a blocked one belongs to somebody else now
      this.fx.trail(last.p, pos, count, r, own ?? (sad ? '#6a6678' : b.look === LOOK.lucky || b.look === LOOK.last ? GOLD : null), style, last.way, near);
      if (count) { last.p.copy(pos); last.way += count; }
    }
    for (const id of this.trails.keys()) if (!alive.has(id)) this.trails.delete(id);
    this.cores.count = n;
    if (n) for (const a of [this.cores.instanceMatrix, this.cores.instanceColor!]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize); // only what is used goes to the graphics card
      a.needsUpdate = true;
    }
    this.beams = this.beams.filter((x) => (x.t += dt) < x.dur);
    for (const x of this.beams) {
      const f = 1 - x.t / x.dur, w = x.wide * f;
      vel.copy(x.to).sub(x.from);
      const l = vel.length() || 1;
      q.setFromUnitVectors(Z, vel.divideScalar(l));
      this.crowd.put('box', m4.compose(pos.copy(x.from).lerp(x.to, 0.5), q, size.set(w, w, l)), tint.set(x.color), 1 + 1.5 * f);
    }
  }
}
