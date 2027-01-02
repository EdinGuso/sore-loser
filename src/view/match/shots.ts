import * as THREE from 'three';
import { CARDS } from '../../sim/cards/cards.ts';
import type { CardId, Family } from '../../sim/cards/cards.ts';
import { DT, POWER } from '../../sim/config.ts';
import type { V3 } from '../../sim/math.ts';
import { over } from '../../sim/mechanics.ts';
import { LOOK, MAX_BULLETS, MODE } from '../../sim/match/match.ts';
import type { Bullet, Match } from '../../sim/match/match.ts';
import { flightOf, slows } from '../../sim/cards/powers.ts';
import type { Character } from '../characters/character.ts';
import { named, send } from '../characters/crowd.ts';
import type { Crowd, Shape } from '../characters/crowd.ts';
import { soft } from '../arenas/surfaces.ts';
import { dull, lightOf } from './particles.ts';
import type { Effects } from './effects.ts';
import { powerOf, wornBy } from '../characters/looks/looks.ts';
import { pairsOf } from '../cards/pairs.ts';
import type { Pair } from '../cards/pairs.ts';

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

/** Bullets start at the eye. They are drawn on a straight way from the gun, and after so many metres where they really are. */
const FROM_GUN = 10;
const WRECK = 0.4; // seconds
const DAY = 0.09; // with the least flashing: from so bright a sky on, dull bullets would be dark spots that flash as well, so they are lighter there. Going Up and Chessboard have 0.04 and less, and flash more with lighter ones
const EXTRAS = 260, SIGHT = 45; // bullets with more than a core and a trail, and how far away
const SLIMES = [150, 600]; // so many have drops around them, and so many a body. Of the others one sees the core, larger. Otherwise Crowd has no room for all, and some are hardly to be seen
const DANCERS = 60; // and how many of them dance
const SIZES = 200; // of dancers that are remembered, far more than one fight has
const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), local = new THREE.Matrix4(), q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), e = new THREE.Euler();
const pos = new THREE.Vector3(), vel = new THREE.Vector3(), size = new THREE.Vector3(), at = new THREE.Vector3(), tint = new THREE.Color();
const Z = new THREE.Vector3(0, 0, 1), WHITE = new THREE.Color('#ffffff'), GOLD = '#ffc62e';

/** The floor below a place and the roof above it. */
function between({ boxes }: Match, { x, y, z }: V3): [number, number] {
  let floor = -Infinity, roof = Infinity;
  for (const b of boxes) {
    if (!over(b, x, z)) continue;
    if (b.max.y < y) floor = Math.max(floor, b.max.y);
    else if (b.min.y > y) roof = Math.min(roof, b.min.y);
  }
  return [floor, roof];
}
/** The part of its size that a piano is drawn with: below a low roof a whole one would fill the picture of whoever is there. */
const fits = ([floor, roof]: [number, number]): number => Math.min(1, Math.max(0.4, (roof - floor - 2) / 4));

/** A skirt, a head, two arms and two legs for a bullet of this size. Without a color: that of the team. */
function dancer(r: number): { shape: Shape; m: THREE.Matrix4; color: THREE.Color | null }[] {
  const all: ReturnType<typeof dancer> = [], limb = 0.03 + r * 0.12, head = 0.05 + r * 0.45;
  const add = (shape: Shape, s: [number, number, number], x: number, y: number, z: number, turn: [number, number, number], color: string | null = null): void => {
    all.push({ shape, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...s)), color: color === null ? null : new THREE.Color(color) });
  };
  for (let i = 0; i < 8; i++) { const a = (i / 4) * Math.PI, half = 0.1 + r * 0.3, far = r + half; add('ball', [0.08 + r * 0.45, 0.02, half], Math.sin(a) * far, 0, Math.cos(a) * far, [0, a, 0], i % 2 ? '#ffc4e8' : '#ff8fd0'); }
  add('ball', [head, head, head], 0, r + 0.1, 0, [0, 0, 0]);
  for (const s of [-1, 1]) add('box', [limb, 0.16 + r, limb], s * (0.06 + r * 0.5), r + 0.2, 0, [0, 0, -s * 0.5]);
  for (const s of [0, 1]) add('cone', [limb * 1.3, 0.2 + r, limb * 1.3], s * (0.08 + r * 0.6), -r - 0.1 + s * 0.06, 0, [Math.PI, 0, s * 1.1]);
  return all;
}

interface Beam { from: THREE.Vector3; to: THREE.Vector3; color: string; t: number; dur: number; wide: number }

export class Shots {
  private dancers = new Map<number, ReturnType<typeof dancer>>(); // by the size of the bullet, in steps of 5 cm
  private cores: THREE.InstancedMesh;
  /** gun: from the start of a bullet to the gun, until it is drawn where it is. */
  /** piano: where one that nobody has blocked was drawn last. hangs: whether it did not fall yet. drawn: in which picture it was there last. */
  private trails = new Map<number, { p: THREE.Vector3; way: number; gun: THREE.Vector3 | null; piano?: THREE.Vector3; hangs?: boolean; drawn: number }>();
  private pictures = 0;
  private beams: Beam[] = [];
  private wrecks: { at: THREE.Vector3; t: number; part: number }[] = [];
  private crowd: Crowd;
  private fx: Effects;
  private thin = 1; // with the least flashing: how solid what flies with a bullet is
  private most = 0.17; // and how bright at most
  private day = { value: 0 }; // 1 in an arena with a bright sky
  private bright = new THREE.MeshBasicMaterial();
  private dark = new THREE.MeshBasicMaterial({ ...soft, opacity: 0.55 }); // with the least flashing: more solid than sparks, or nobody sees on a bright floor whose bullet it is, and with a dark rim

  constructor(scene: THREE.Scene, crowd: Crowd, fx: Effects) {
    this.crowd = crowd;
    this.fx = fx;
    this.cores = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), this.bright, MAX_BULLETS);
    this.dark.onBeforeCompile = (s) => {
      s.uniforms.day = this.day;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 n; varying vec3 v;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nn = normalMatrix * mat3(instanceMatrix) * normal; v = -mvPosition.xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float day; varying vec3 n; varying vec3 v;')
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat rim = smoothstep(.5, .35, dot(normalize(n), normalize(v))); diffuseColor = vec4(diffuseColor.rgb * (1. - mix(.95, .5, day) * rim), mix(opacity, .7, rim));');
    };
    this.cores.frustumCulled = false;
    this.cores.setColorAt(0, WHITE);
    this.cores.count = 0;
    scene.add(this.cores);
  }

  get count(): number { return this.cores.count; }

  clear(): void { this.trails.clear(); this.beams = []; this.wrecks = []; this.cores.count = 0; }

  /** A line of light that fades. */
  beam(from: THREE.Vector3, to: THREE.Vector3, color: string, dur = 0.25, wide = 0.03): void { this.beams.push({ from: from.clone(), to: to.clone(), color, t: 0, dur, wide }); }

  /** Adds a shape to the bullet that `base` stands for. Its flight is along +Z. */
  private put(shape: Shape, s: [number, number, number], x: number, y: number, z: number, color: THREE.ColorRepresentation, glow: number, turn: [number, number, number] = [0, 0, 0], tier = 0, fade = 1): void {
    local.compose(at.set(x, y, z), turn[0] || turn[1] || turn[2] ? q2.setFromEuler(e.set(turn[0], turn[1], turn[2])) : q2.identity(), size.set(s[0], s[1], s[2]));
    this.lay(shape, m4.multiplyMatrices(base, local), tint.set(named(color)), glow, tier, fade);
  }
  /** color: gets dull here. */
  private lay(shape: Shape, m: THREE.Matrix4, color: THREE.Color, glow: number, tier = 0, fade = 1): void {
    if (this.fx.dim) { dull(color, this.most); glow = Math.min(glow, 0.1); fade = Math.min(fade, this.thin); }
    this.crowd.put(shape, m, color, glow, tier, fade);
  }

  /** team: the colour of whoever it belongs to now. simple: slime without its drops, see SLIMES. */
  private dress(b: Bullet, { form, colors, pairs }: Style, team: string, time: number, age: number, m: Match, simple: boolean): void {
    const r = b.size, spin = time * 14 + (b.id % 1000), close = b.look === LOOK.last || (form === 'comet' && m.players[b.by].stats.last) ? 0.55 : 1; // the last bullet is large itself, and what flies around it must not look as if it hits
    if (b.mode === MODE.hole) { // everything turns around a dark middle. Slowly, because close to the camera each ring that passes is a flash
      const grown = Math.min(1, (POWER.vacuumTime - b.life) * 5);
      this.put('ball', [0.62 * grown, 0.62 * grown, 0.62 * grown], 0, 0, 0, '#160a2e', 0.1);
      for (let i = 0; i < 4; i++) { const t = (b.life * 0.35 + i / 4) % 1, w = (0.65 + t * 1.5) * grown; this.put('ring', [w, w, 0.5], 0, 0, 0, i % 2 ? '#c8b0ff' : '#7a5cff', 1.6, [1.57 + 0.35 * Math.sin(i * 2), 0.35 * Math.cos(i * 3), 0], 0, 0.3 + 0.6 * (1 - t)); }
      return;
    }
    if (b.mode === MODE.stuck) { // slime with a light in the colour of the team that blinks faster and faster, from once to not quite three times a second. With calm effects it only gets brighter, and with the least flashing it grows
      const late = 1 - b.life / POWER.clingTime, { dim } = this.fx, light = dim ? 0.1 : this.crowd.calm ? 0.2 + 1.4 * late : Math.sin(late * POWER.clingTime * (6 + 4 * late * late)) > 0 ? 2.4 : 0, k = 0.22 + 0.3 * r;
      this.put('ball', [k * 1.5, k * 0.7, k * 1.5], 0, 0, 0, '#7ad03a', 0.2, [0, 0, 0], 1);
      if (!simple) for (let i = 0; i < 4; i++) this.put('ball', [k * 0.5, k * 0.35, k * 0.5], Math.cos(i * 1.6 + b.id) * k * 1.4, -k * 0.2, Math.sin(i * 1.6 + b.id) * k * 1.4, team, 0.5);
      const top = k * (dim ? 0.5 + 1.1 * late * late : 0.5);
      this.put('ball', [top, top, top], 0, k * 0.6, 0, team, light);
      return;
    }
    if (b.look === LOOK.piano) { // the front with the keys looks to where it flies when it comes back, and up when it falls
      const room = between(m, pos), part = b.owner === b.by ? fits(room) : 1, up = room[1] - pos.y, hangs = b.mode === MODE.hang, low = hangs && up < 2, lift = low ? Math.max(0, Math.min(1, up) - 1.5 * part) : 0; // its lid touches the roof
      pos.y += lift;
      this.piano(pos, b.id % 6, this.crowd.calm || low ? 0 : Math.sin(time * 6) * 0.25, part, 1, !low);
      pos.y -= lift;
      if (hangs && !low) this.put('box', [0.06, 9, 0.06], 0, 5, 0, '#d8b08a', 0.3); // up into the sky
      return;
    }
    if (b.look === LOOK.kid) { // a small one with eyes, that looks where it goes
      this.put('ball', [r * 1.5, r * 1.5, r * 1.5], 0, 0, 0, team, 0.6);
      for (const s of [-1, 1]) { this.put('ball', [r * 0.55, r * 0.7, r * 0.4], s * r * 0.65, r * 0.4, r * 1.15, '#ffffff', 0.3); this.put('ball', [r * 0.25, r * 0.32, r * 0.25], s * r * 0.6, r * 0.4, r * 1.5, '#120d18', 0); }
      return;
    }
    if (b.look === LOOK.sale) { this.put('box', [r * 3.4, r * 2.4, 0.04], 0, 0, 0, ['#ff3d3d', '#ffe03d', '#ffffff'][b.id % 3], 1, [0, spin * 0.7, 0.3], 1); return; }
    if (b.look === LOOK.kept) { this.put('tube', [r * 1.8, r * 0.5, r * 1.8], 0, 0, 0, GOLD, 1.2, [spin * 0.7, 0, 0], 2); return; }
    if (b.mode === MODE.wait) { // it waits for its moment, and gets smaller rings the closer it comes
      const t = Math.max(0, Math.min(1, -age / POWER.echoAfter));
      for (const i of [1, 2]) this.put('ring', [r + 0.5 * t * i, r + 0.5 * t * i, 0.4], 0, 0, 0, '#9ad0ff', 1.4, [0, 0, 0], 0, 0.9 - 0.25 * i);
      return;
    }
    if (b.mode === MODE.hoover) for (const i of [0, 1, 2]) this.put('ring', [0.3 + i * 0.16, 0.3 + i * 0.16, 0.5], 0, 0, -i * 0.3, i % 2 ? '#c8b0ff' : '#7a5cff', 1.6, [0, 0, spin]);
    if (b.child) { this.put('gem', [0.16, 0.16, 0.05], 0, 0, 0, pairs.has('redMoon') ? '#ff3d5a' : '#fff2a0', 1.6, [0, 0, spin]); return; }
    if (b.back === 2) { // a boomerang on its way home
      for (const s of [-1, 1]) this.put('box', [r * 1.2, 0.07, r * 4.5], s * r * 1.5, 0, 0, colors.at(-1)!, 0.9, [0, spin * 1.4 + s * 0.8, 0], 2);
      return;
    }
    if (b.look === LOOK.lucky || b.look === LOOK.last) {
      if (pairs.has('dice') && b.look === LOOK.lucky) this.put('tube', [r * 2.4, r * 0.5, r * 2.4], 0, 0, 0, GOLD, 1, [spin * 0.6, 0, 0], 3);
      else this.put('ring', [r * 2.1 * close, r * 2.1 * close, r * 2], 0, 0, 0, GOLD, 1.4, [0, 0, spin]);
    }
    if (b.look === LOOK.paid) this.put('box', [r * 2.6, 0.02, r * 1.6], Math.sin(spin) * 0.15, -0.1, -r * 3, pairs.has('money') ? '#7dffb0' : '#ff5a5a', 0.8, [0, spin, 0.4]);
    if (form === 'comet') {
      this.put('ring', [r * 2.4 * close, r * 2.4 * close, r * 3], 0, 0, -r, GOLD, 1.5, [0, 0, spin], 3);
      this.put('cone', [r * 1.7 * close, r * 9 * close, r * 1.7 * close], 0, 0, -r * 4.5 * close, '#ffb02e', 1.4, [-Math.PI / 2, 0, 0], 3, 0.55);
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

  /** Bullet Ballet: a slowed bullet dances, in the colour of its owner and around its bright middle. In first person it flies at the eye and would hide who has fired it, so there it has only a skirt to look through. */
  private dance({ id, size: r }: Bullet, team: THREE.Color, time: number, inside: boolean): void {
    const { calm } = this.crowd, fit = Math.round(r * 20);
    let parts = this.dancers.get(fit);
    if (!parts) {
      if (this.dancers.size >= SIZES) this.dancers.clear();
      this.dancers.set(fit, parts = dancer(fit / 20));
    }
    base.compose(at.copy(pos).setY(pos.y + (calm ? 0 : Math.sin(time * 6 + id) * 0.08)), q2.setFromEuler(e.set(0.35, time * (calm ? 1 : 5) + id, 0)), size.set(1, 1, 1));
    for (const { shape, m, color } of parts) if (color || !inside) this.lay(shape, m4.multiplyMatrices(base, m), tint.copy(color ?? team), color ? 0.2 : 1, 0, inside ? 0.5 : 1);
  }

  /** part: of its whole size. tall: the part of its height that is left while it breaks. */
  private piano(at: THREE.Vector3, yaw: number, sway: number, part: number, tall = 1, ropes = true): void {
    const wide = POWER.pianoSize * 1.28 * part; // the whole one is as wide as what it hits
    base.compose(at, q2.setFromEuler(e.set(sway, yaw, sway * 0.6)), size.set(wide, wide * tall, wide));
    this.put('box', [1.7, 1, 0.8], 0, 0, 0, '#3a2068', 0.35, [0, 0, 0], 1);
    this.put('box', [1.8, 0.1, 0.95], 0, 0.55, 0, '#5a3a8a', 0.4, [0, 0, 0], 3);
    for (const s of [-1, 1]) {
      this.put('box', [1.6, 0.1, 0.36], 0, -0.02, s * 0.5, '#ffffff', 0.12);
      for (const i of [-3, -2, 0, 1, 3]) this.put('box', [0.11, 0.13, 0.22], i * 0.2, 0.02, s * 0.42, '#120d18', 0);
      for (const x of [-0.75, 0.75]) this.put('tube', [0.07, 0.4, 0.07], x, -0.6, s * 0.3, GOLD, 0.4);
    }
    if (ropes) for (const x of [-0.3, 0.1, 0.45]) this.put('box', [0.03, 1.3, 0.03], x, 1.2, x, '#d8b08a', 0.3, [x, 0, x * 0.8]);
  }
  /** A piano has come down here. Its rest stays for a moment, because below a roof there is no time to see it fall. */
  crash(m: Match, at: V3): void { this.wrecks.push({ at: new THREE.Vector3(at.x, at.y, at.z), t: 0, part: fits(between(m, at)) }); }

  /** Where a piano comes down, below `pos`: its shadow, that grows while it hangs, and a ring that closes, red for whoever it can hit and pale for the others. */
  private warn(m: Match, b: Bullet, hits: boolean): void {
    const { x, z } = pos, [y] = between(m, pos);
    if (!Number.isFinite(y)) return;
    const far = Math.min(1, (pos.y - y) / POWER.pianoHeight), waits = b.mode === MODE.hang ? Math.min(1, b.life / POWER.pianoHang) : 0, wide = b.size * (1 + far + 1.5 * waits), dark = b.size * (1 - 0.8 * waits);
    local.compose(at.set(x, y + 0.06, z), q2.setFromEuler(e.set(-Math.PI / 2, 0, 0)), size.set(wide, wide, 0.6));
    this.lay('ring', local, tint.set(hits ? '#ff3d3d' : '#ffffff'), hits ? 1.6 : 0.4, 0, hits ? 1 : 0.3);
    local.compose(at, q2.identity(), size.set(dark, 0.02, dark));
    this.lay('tube', local, tint.set('#120d18'), 0, 0, (0.75 - 0.4 * far) * (hits ? 1 : 0.4));
  }

  /** inside: whether the camera is in first person. */
  update(m: Match, alpha: number, chars: Character[], me: number, camera: THREE.Vector3, time: number, dt: number, inside = false): void {
    const colors = chars.map((c) => new THREE.Color(c.color)), team = m.players[me].team;
    // Shots of teammates are darker, so that the own ones and the dangerous ones stand out.
    const sky = lightOf(tint.set(m.arena.palette.sky)) > DAY, most = this.most = sky ? 0.5 : 0.17;
    this.day.value = Number(sky);
    const bright = colors.map((c, id) => { const mate = id !== me && m.players[id].team === team; return this.fx.dim ? dull(c.clone(), sky ? (mate ? 0.3 : 0.4) : mate ? 0.1 : 0.16) : c.clone().lerp(WHITE, 0.45).multiplyScalar(mate ? 1.2 : 2); });
    this.cores.material = this.fx.dim ? this.dark : this.bright;
    const fired = m.players.map(({ stats }) => ({ whole: flightOf(stats.bulletSpeed), pierce: stats.pierce })), now = ++this.pictures; // once for each player: there can be thousands of bullets
    const stage = m.players.filter((p) => chars[p.id].style.pairs.has('ballet'));
    let n = 0, extras = 0, dancers = 0, slimes = 0;
    for (const b of m.bullets) {
      if (n >= MAX_BULLETS) break;
      const { style } = chars[b.by], { whole, pierce } = fired[b.by], age = whole - b.life;
      pos.set(b.prev.x + (b.pos.x - b.prev.x) * alpha, b.prev.y + (b.pos.y - b.prev.y) * alpha, b.prev.z + (b.pos.z - b.prev.z) * alpha);
      vel.set(b.vel.x, b.vel.y, b.vel.z);
      const flown = Math.max(0, age - (1 - alpha) * DT), left = 1 - (flown * vel.length()) / FROM_GUN;
      const seen = this.trails.get(b.id), shot = left > 0 && b.by === b.owner && !b.child && b.mode !== MODE.stuck && b.mode !== MODE.hole && b.pierce >= pierce; // behind what it went through, and where one bounces off it, it is drawn where it is
      const gun = !shot ? null : seen ? seen.gun : chars[b.owner].muzzle.clone().sub(pos).addScaledVector(vel, flown);
      if (gun) pos.addScaledVector(gun, left);
      const piano = b.look === LOOK.piano && b.owner === b.by, hangs = piano && b.mode === MODE.hang;
      if (piano && seen?.piano) { // glides where it would jump: below a roof, ahead of a runner when it falls, and for guests
        const k = 1 - Math.exp(-25 * dt), { y } = pos;
        pos.lerpVectors(seen.piano, pos, k);
        if (!hangs) pos.y = y;
      }
      vel.normalize();
      q.setFromUnitVectors(Z, vel);
      const near = pos.distanceToSquared(camera) < SIGHT * SIGHT, sad = b.look === LOOK.unlucky;
      const slime = b.mode === MODE.stuck ? ++slimes : 0;
      const small = hangs ? 0.05 : b.look === LOOK.piano || b.mode === MODE.hole ? 0.2 : slime && slime <= SLIMES[1] ? 0.5 : 1;
      const r = b.size * small * (style.form === 'bubble' && !b.child ? 0.5 : 1), long = b.child || b.mode ? 1 : style.form === 'bubble' ? 1 : style.form === 'needle' && b.look !== LOOK.last ? 7 : 2;
      this.cores.setMatrixAt(n, m4.compose(pos, q, size.set(r, r, r * long)));
      this.cores.setColorAt(n++, sad ? tint.copy(bright[b.owner]).multiplyScalar(0.55) : bright[b.owner]);
      if (piano) this.warn(m, b, m.canHit(b.owner, m.players[me]));
      const danger = (slime > 0 && slime <= SLIMES[1]) || b.mode === MODE.hole || b.look === LOOK.piano; // always drawn, because their core is hidden
      if (near && (extras < EXTRAS || danger) && (style.power > 0 || b.child)) {
        extras++;
        base.compose(pos, q, size.set(1, 1, 1));
        this.thin = danger ? 1 : 0.75; // what lies or hangs there is no flash
        this.most = b.mode === MODE.stuck ? Math.max(0.35, most) : most; // slime lies still for seconds, and is green on a green floor
        this.dress(b, style, chars[b.owner].color, time, age, m, slime > SLIMES[0]);
        this.thin = 1; this.most = most;
      }
      if (stage.length && near && dancers < DANCERS && b.mode === MODE.fly && b.look !== LOOK.piano && stage.some((p) => slows(m, p, b))) { dancers++; this.dance(b, colors[b.owner], time, inside); }
      if (!seen) { this.trails.set(b.id, { p: pos.clone(), way: b.id * 3, gun, piano: piano ? pos.clone() : undefined, hangs, drawn: now }); continue; }
      seen.gun = gun; seen.hangs = hangs; seen.drawn = now;
      seen.piano?.copy(pos);
      const d = seen.p.distanceTo(pos), step = Math.max(0.28, b.size * 0.9), count = Math.min(8, Math.floor(d / step));
      if (!count) continue;
      const own = b.owner === b.by ? undefined : chars[b.owner].color; // a blocked one belongs to somebody else now
      this.fx.trail(seen.p, pos, count, r, own ?? (sad ? '#6a6678' : b.look === LOOK.lucky || b.look === LOOK.last ? GOLD : null), style, seen.way, near);
      seen.p.copy(pos); seen.way += count;
    }
    for (const [id, { piano, hangs, drawn }] of this.trails) {
      if (drawn === now) continue;
      if (piano && hangs) { this.fx.pop(piano, '#d8b08a', 1.5); this.fx.burst(piano, 12, 5, 0.3, '#d8d0f0', { glow: 0.7, life: 0.7, g: -1, drag: 3 }); } // nobody is left below it
      this.trails.delete(id);
    }
    this.cores.count = n;
    send(n, this.cores.instanceMatrix, this.cores.instanceColor!);
    this.wrecks = this.wrecks.filter((x) => (x.t += dt / WRECK) < 1);
    for (const { at: where, t, part } of this.wrecks) this.piano(pos.copy(where).setY(where.y - t * 1.9 * part), where.x, 0, part, 1 - t * 0.85);
    this.beams = this.beams.filter((x) => (x.t += dt) < x.dur);
    for (const x of this.beams) {
      const f = 1 - x.t / x.dur, w = x.wide * f;
      vel.copy(x.to).sub(x.from);
      const l = vel.length() || 1;
      q.setFromUnitVectors(Z, vel.divideScalar(l));
      this.lay('box', m4.compose(pos.copy(x.from).lerp(x.to, 0.5), q, size.set(w, w, l)), tint.set(x.color), 1 + 1.5 * f);
    }
  }
}
