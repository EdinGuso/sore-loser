import * as THREE from 'three';
import { dist } from '../../sim/math.ts';
import type { Box, V3 } from '../../sim/math.ts';
import { send } from '../characters/crowd.ts';
import type { Style } from './shots.ts';
import { additive } from '../arenas/surfaces.ts';

const MAX = 2200, SPRITES = 120, SHELLS = 14, TRAIL = 100, BURST = 1600; // TRAIL, BURST: new particles per picture, of trails and of bursts
const SEEN = 0.1; // seconds that an explosion shows its place and size for sure. By then the ring is as large as the explosion
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
const col = new THREE.Color(), WHITE = new THREE.Color('#ffffff'), Z = new THREE.Vector3(0, 0, 1);
const NONE: V3 = { x: 0, y: 0, z: 0 }, UP: V3 = { x: 0, y: 1, z: 0 };
type Color = THREE.ColorRepresentation;

/** Ball, line along its flight, or a thin disc that turns. */
type Shape = 'ball' | 'streak' | 'confetti';
interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; g: number; drag: number; shape: Shape; r: number; gr: number; b: number }
interface Look { dir?: V3; glow?: number; life?: number; g?: number; drag?: number; shape?: Shape }

/** Flat pictures that always face the camera, or lie on a surface when they have a normal. */
const KINDS = { glow: 0, ring: 1, star: 2, rays: 3 };
interface Sprite { p: V3; n: V3; from: number; to: number; t: number; dur: number; kind: number; turn: number; color: THREE.Color; blast: boolean }

/** Particles, rings, stars, blast shells, flashes and screen shake. Everything is pooled. */
export class Effects {
  trauma = 0;
  /** From 0 (clean) to 1 (chaos), see heatOf. */
  heat = 0;
  /** Fewer particles, weak flashes and no shaking, for people who are sensitive to them. */
  calm = false;
  /** 1 normal, sinks to 0.3 while pictures are slow. */
  detail = 1;
  /** Extra colours that mix in when the match gets hot. */
  hues: Color[] = ['#ffffff'];
  /** From 0 to 1: how much the player has collected who causes what comes next. Set before each event. */
  boost = 0;
  private frame = 1 / 60;
  private parts: Particle[] = [];
  private next = 0;
  private trailLeft = TRAIL;
  private burstLeft = BURST;
  private sinceFlash = 9;
  private mesh: THREE.InstancedMesh;
  private sprites: Sprite[] = [];
  private spriteMesh: THREE.Mesh<THREE.InstancedBufferGeometry>;
  private shells: { t: number; dur: number; r: number; p: V3; color: THREE.Color }[] = [];
  private shellMesh: THREE.InstancedMesh;
  private lights: { light: THREE.PointLight; t: number; power: number }[] = [];
  private later: { t: number; run: () => void }[] = [];

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial(), MAX);
    this.mesh.setColorAt(0, WHITE);
    // Smaller close to the camera, so that they do not cover the view.
    (this.mesh.material as THREE.Material).onBeforeCompile = (m) => {
      m.vertexShader = m.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= smoothstep(.2, 5., distance(cameraPosition, instanceMatrix[3].xyz));');
    };

    const quad = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(2, 2);
    quad.index = plane.index;
    quad.setAttribute('position', plane.attributes.position);
    for (const [name, size] of [['place', 4], ['facing', 4], ['color', 4], ['age', 1]] as const) {
      quad.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(SPRITES * size), size).setUsage(THREE.DynamicDrawUsage));
    }
    this.spriteMesh = new THREE.Mesh(quad, new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 place; attribute vec4 facing; attribute vec4 color; attribute float age; varying vec2 at; varying vec4 c; varying float t;
        void main(){
          at = position.xy; c = color; t = age;
          float s = sin(facing.w), k = cos(facing.w);
          vec2 p = vec2(k * at.x - s * at.y, s * at.x + k * at.y) * place.w;
          vec4 v;
          if (dot(facing.xyz, facing.xyz) < .1) {
            v = viewMatrix * vec4(place.xyz, 1.);
            p *= min(1., -v.z * .4 / place.w); // never fills the screen when close
            v.xyz += vec3(p, 0.) - normalize(v.xyz) * min(place.w * .4, 1.); // in front of what it belongs to
          } else {
            vec3 n = facing.xyz, a = normalize(abs(n.y) > .9 ? vec3(1., 0., 0.) : cross(n, vec3(0., 1., 0.)));
            v = viewMatrix * vec4(place.xyz + a * p.x + cross(n, a) * p.y + n * .06, 1.);
          }
          c.rgb *= smoothstep(1., 11., -v.z); // weaker close to the camera, so that nothing turns the screen white
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: `varying vec2 at; varying vec4 c; varying float t;
        void main(){
          float r = length(at), a = atan(at.y, at.x) / 6.2832 + .5, k, hot = 0.;
          if (r > 1.) discard;
          if (c.a < .5) k = (1. - r) * (1. - r);
          else if (c.a < 1.5) { float w = mix(.6, .06, t); k = smoothstep(.96 - w, .96, r) * smoothstep(1., .96, r); hot = k * (1. - t) * .25; }
          else if (c.a < 2.5) { float s = abs(fract(a * 6.) - .5) * 2., e = mix(.34, .98, s * s); k = smoothstep(e, e - .06, r); hot = smoothstep(e * .75, e * .4, r); }
          else {
            float id = floor(a * 18.), n = fract(sin(id * 91.7) * 437.5), s = abs(fract(a * 18.) - .5) * 2.;
            float head = mix(.35, 1., sqrt(t)) * (.7 + .3 * n), tail = head * (.35 + .6 * t);
            k = step(tail, r) * step(r, head) * step(s, .75 * (r - tail) / (head - tail + .001)) * step(.25, n);
          }
          gl_FragColor = vec4(mix(c.rgb, vec3(max(c.r, max(c.g, c.b))), hot * .8) * k, 1.);
        }`,
    }));

    this.shellMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({
      ...additive,
      vertexShader: 'varying vec3 n; varying vec3 v; varying vec3 c; void main(){ vec4 p = modelViewMatrix * instanceMatrix * vec4(position,1.); n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); v = normalize(-p.xyz); c = instanceColor * smoothstep(1., 12., length(p.xyz)); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 n; varying vec3 v; varying vec3 c; void main(){ float f = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(c * (.08 + f * f), 1.); }',
    }), SHELLS);
    this.shellMesh.setColorAt(0, WHITE);
    for (const m of [this.mesh, this.spriteMesh, this.shellMesh]) { m.frustumCulled = false; scene.add(m); }
    this.spriteMesh.renderOrder = this.shellMesh.renderOrder = 4;
    this.mesh.count = this.shellMesh.count = 0;
    for (let i = 0; i < 2; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 16, 1.6);
      scene.add(light);
      this.lights.push({ light, t: 1, power: 0 });
    }
  }

  // ---------- Building blocks ----------
  emit(p: V3, v: V3, life: number, size: number, color: Color, glow = 1, g = 0, drag = 0, shape: Shape = 'ball'): void {
    const i = this.parts.length < MAX ? this.parts.length : this.next++ % MAX;
    col.set(color).multiplyScalar(glow);
    this.parts[i] = { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, life, max: life, size, g, drag, shape, r: col.r, gr: col.g, b: col.b };
  }

  /** How many of something to make: more when hot, fewer when pictures are slow. */
  private many(n: number): number { return Math.ceil(n * (1 + 1.2 * this.heat + this.boost) * this.detail * (this.calm ? 0.5 : 1)); }

  /** One of the extra colours, more often when hot. */
  private hue(color: Color, often = 0.6): Color { return Math.random() < this.heat * often ? this.hues[Math.floor(Math.random() * this.hues.length)] : color; }

  burst(p: V3, n: number, speed: number, size: number, color: Color, { dir, glow = 1.6, life = 0.5, g = 14, drag = 1.5, shape = 'ball' }: Look = {}): void {
    const all = Math.min(this.many(n), this.burstLeft); // making thousands in one picture takes longer than the picture
    this.burstLeft -= all;
    for (let i = all; i > 0; i--) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), k = speed * (0.3 + Math.random() * 0.7);
      const v = { x: Math.cos(a) * s * k, y: u * k, z: Math.sin(a) * s * k };
      if (dir) { v.x += dir.x * speed * 0.8; v.y += dir.y * speed * 0.8; v.z += dir.z * speed * 0.8; }
      this.emit(p, v, life * (0.5 + Math.random() * 0.7), size * (0.5 + Math.random() * 0.8), this.hue(color), glow, g, drag, shape);
    }
  }

  /** A flat picture. n: lies on a surface with this normal, otherwise it faces the camera. blast: shows where an explosion hurts. */
  private sprite(kind: keyof typeof KINDS, p: V3, from: number, to: number, dur: number, color: Color, glow = 1, n = NONE, blast = false): void {
    while (this.sprites.length >= SPRITES * this.detail) { // the oldest one goes. On a slow computer there is less room, so what shows a new explosion stays
      const i = this.detail === 1 ? 0 : this.sprites.findIndex((s) => !s.blast || s.t > SEEN);
      if (i < 0 && this.sprites.length < SPRITES / 2) break;
      this.sprites.splice(Math.max(0, i), 1);
    }
    this.sprites.push({ p: { ...p }, n, blast, from, to, t: 0, dur, kind: KINDS[kind], turn: Math.random() * 6.283, color: new THREE.Color(color).multiplyScalar(glow * (this.calm ? 0.35 : 0.7)) });
  }

  /** A shell that grows and fades. */
  private wave(p: V3, r: number, dur: number, color: Color): void {
    while (this.shells.length >= SHELLS * this.detail && (this.shells.length >= SHELLS / 2 || this.shells[0].t > SEEN)) this.shells.shift();
    this.shells.push({ t: 0, dur, r, p: { ...p }, color: new THREE.Color(color) });
  }

  flash(p: V3, power: number, color: Color): void {
    // Strong flashes at most three times per second, for people with light-sensitive epilepsy.
    if (power > 60) { if (this.sinceFlash < 0.34) power = 30; else this.sinceFlash = 0; }
    const l = this.lights.reduce((a, b) => (b.t > a.t ? b : a));
    l.t = 0; l.power = this.calm ? power * 0.3 : power;
    l.light.position.set(p.x, p.y, p.z);
    l.light.color.set(color);
  }

  shake(amount: number): void { if (!this.calm) this.trauma = Math.min(1, this.trauma + amount); }

  private after(t: number, run: () => void): void { this.later.push({ t, run }); }

  // ---------- What happens in the game ----------
  /**
   * Behind a bullet, from the last picture to this one. color: instead of the colours of the build. way: number of
   * the first particle since the shot, so that stripes and waves go on. near: with everything, otherwise plain.
   */
  trail(from: V3, to: V3, count: number, size: number, only: Color | null, { colors, patterns, power }: Style, way: number, near: boolean): void {
    const grown = Math.min(1, power / 12), h = this.calm || !near ? 0 : Math.min(1, this.heat * 0.7 + grown * 0.6), dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z, l = Math.hypot(dx, dy, dz) || 1;
    for (let i = 1; i <= count && this.trailLeft > 0; i++) {
      const f = i / count, p = { x: from.x + dx * f, y: from.y + dy * f, z: from.z + dz * f }, k = way + i;
      const color = only ?? colors[Math.floor(k / 3) % colors.length];
      if (patterns.includes('wave')) { const a = Math.sin(k * 0.55) * (0.1 + size); p.x -= (dz / l) * a; p.z += (dx / l) * a; }
      this.emit(p, NONE, 0.2 + 0.14 * h + 0.16 * grown, size * (0.8 + 0.15 * grown), color, 1.1);
      this.trailLeft--;
      if (Math.random() < 0.12 + 0.2 * h) { this.trailLeft--; this.burst(p, 0.3, 1.5, size * 0.4, color, { glow: 2, life: 0.4, g: 3 }); }
      if (near && patterns.includes('spiral')) {
        const a = k * 0.8, w = size + 0.12;
        this.emit({ x: p.x - (dz / l) * Math.cos(a) * w, y: p.y + Math.sin(a) * w, z: p.z + (dx / l) * Math.cos(a) * w }, NONE, 0.35, 0.045 + size * 0.1, '#dfe8f4', 1.4);
        this.trailLeft--;
      }
      if (near && Math.random() < 0.3) {
        const drift = { x: Math.random() - 0.5, y: 0.3, z: Math.random() - 0.5 };
        if (patterns.includes('petals')) { this.emit(p, drift, 0.9, 0.07 + size * 0.15, Math.random() < 0.7 ? '#ff8fd0' : '#fff0a0', 1.1, 2, 1, 'confetti'); this.trailLeft--; }
        if (patterns.includes('snow')) { this.emit(p, drift, 0.8, 0.045, '#e8fbff', 1.6, 1.6, 1); this.trailLeft--; }
        if (patterns.includes('drops')) { this.emit(p, NONE, 0.5, 0.05 + size * 0.1, '#ff2a4a', 1.2, 12); this.trailLeft--; }
      }
      if (h < 0.3) continue;
      // Two ribbons wind around the path.
      const turn = (p.x + p.y + p.z) * 2.2, w = size + 0.16 * h, side = Math.cos(turn) * w, up = Math.sin(turn) * w;
      for (const s of [1, -1]) {
        this.emit({ x: p.x - (dz / l) * side * s, y: p.y + up * s, z: p.z + (dx / l) * side * s }, { x: (dx / l) * 6, y: (dy / l) * 6, z: (dz / l) * 6 }, 0.25 + 0.2 * h, 0.03 + size * 0.12, s > 0 ? color : this.hues[k % this.hues.length], 1.5, 0, 3, 'streak');
        this.trailLeft--;
      }
    }
  }

  shot(p: V3, dir: V3, size: number, color: Color): void {
    const s = 0.5 + size * 1.6;
    this.sprite('star', p, s * 0.7, s, 0.07, '#ffe2a8', 2);
    this.sprite('glow', p, s * 1.6, s * 0.8, 0.12, color, 0.9);
    this.sprite('ring', { x: p.x + dir.x * 0.3, y: p.y + dir.y * 0.3, z: p.z + dir.z * 0.3 }, 0.1, s * 0.9, 0.18, color, 1.3, dir);
    this.burst(p, 6, 9, 0.05, '#ffe2a8', { dir, glow: 2.4, life: 0.18, g: 0, drag: 5, shape: 'streak' });
    this.burst(p, 2, 1.2, 0.13, '#8d7ab8', { dir, glow: 0.7, life: 0.4, g: -2, drag: 3 });
    if (this.boost > 0.4) this.sprite('rays', p, s, s * (1.2 + this.boost), 0.16, color, 1.4);
    this.flash(p, 14 + 8 * this.heat, color);
  }

  jump(p: V3, color: Color, double: boolean): void {
    this.sprite('ring', p, 0.2, double ? 1.5 : 1, 0.3, color, double ? 1.6 : 0.9, UP);
    this.burst(p, double ? 12 : 6, 4, 0.1, color, { dir: { x: 0, y: -0.5, z: 0 }, glow: double ? 1.5 : 0.9, life: 0.4, g: 2, drag: 3 });
    if (double) this.burst(p, 7, 7, 0.05, '#ffffff', { dir: { x: 0, y: -1, z: 0 }, glow: 1.8, life: 0.25, g: 0, drag: 3, shape: 'streak' });
  }

  land(p: V3, color: Color): void {
    const at = { x: p.x, y: p.y + 0.05, z: p.z };
    this.sprite('ring', at, 0.3, 1.3 + this.heat, 0.32, color, 0.9, UP);
    for (let i = this.many(8), n = i; i > 0; i--) { // dust that rolls outwards
      const a = (i / n) * 6.283 + Math.random() * 0.5, k = 4 + Math.random() * 2;
      this.emit(at, { x: Math.cos(a) * k, y: 0.8, z: Math.sin(a) * k }, 0.4, 0.13, this.hue('#cfc4ea', 0.4), 0.7, 0, 6);
    }
  }

  reflect(p: V3): void {
    this.sprite('star', p, 0.6, 1.3, 0.12, '#c9d5ff', 2);
    this.sprite('ring', p, 0.3, 2.2, 0.28, '#8fa8ff', 1.8);
    this.sprite('rays', p, 1.2, 2.4 + this.heat, 0.25, '#b9c9ff', 1.5);
    this.burst(p, 16, 14, 0.06, '#b9c9ff', { glow: 2.4, life: 0.35, g: 4, drag: 4, shape: 'streak' });
    this.wave(p, 1.5, 0.25, '#8fa8ff');
  }

  block(p: V3): void {
    this.sprite('ring', p, 0.8, 2.3, 0.3, '#a9c0ff', 1.2);
    this.burst(p, 8, 6, 0.06, '#c9d5ff', { glow: 1.8, life: 0.35, g: 0, drag: 4 });
  }

  hit(p: V3, dir: V3, damage: number, color: Color): void {
    const s = Math.min(2, 0.7 + damage * 0.015);
    this.sprite('star', p, s * 0.5, s * (1 + 0.3 * this.heat), 0.1, color, 1.6);
    this.sprite('rays', p, s * 0.8, s * (1.7 + this.heat), 0.24, color, 1.2);
    this.burst(p, 10 + Math.min(20, damage * 0.4), 11, 0.14, color, { dir, glow: 1.5, drag: 2.5 });
    this.burst(p, 8, 16, 0.05, '#ffffff', { dir, glow: 2, life: 0.25, g: 4, drag: 4, shape: 'streak' });
    if (this.heat > 0.5) this.burst(p, 7, 10, 0.1, this.hues[0], { dir: UP, glow: 1.3, life: 1.2, g: 9, drag: 1.8, shape: 'confetti' });
  }

  /** colors: of the build. The more cards, the more rings and sparks follow. */
  impact(p: V3, n: V3, size: number, color: Color, colors: Color[] = []): void {
    colors.slice(1, 4).forEach((c, i) => this.after(0.05 * (i + 1), () => {
      this.sprite('ring', p, 0.1, 0.6 + size * 2 + 0.25 * i, 0.24, c, 1.4, n);
      this.burst(p, 3, 6, 0.05 + size * 0.1, c, { dir: n, glow: 1.7, life: 0.35, g: 9 });
    }));
    this.sprite('ring', p, 0.08, 0.5 + size * 2, 0.24, color, 1.5, n);
    this.sprite('glow', p, 0.3 + size, 0.5 + size * 2, 0.16, color, 0.8);
    this.burst(p, 6, 8, 0.04 + size * 0.1, color, { dir: n, glow: 1.9, life: 0.28, g: 10, drag: 3, shape: 'streak' });
    this.burst(p, 4, 4, 0.06 + size * 0.2, color, { dir: n, glow: 1.3, life: 0.35 });
  }

  bounce(p: V3, n: V3, color: Color = '#5dff8f'): void {
    this.sprite('ring', p, 0.1, 0.8, 0.2, color, 1.6, n);
    this.burst(p, 6, 6, 0.05, color, { dir: n, glow: 1.9, life: 0.25, drag: 2, shape: 'streak' });
  }

  explode(p: V3, r: number, colors: Color[] = []): void {
    const h = this.heat;
    colors.slice(1, 5).forEach((c, i) => {
      this.burst(p, 7, 5 + r * 3, 0.16, c, { glow: 1.8, life: 0.7, g: 7, drag: 2.5 });
      this.after(0.04 + 0.06 * i, () => this.sprite('ring', p, r * 0.3, r * (1.1 + 0.25 * i), 0.4, c, 1.3, UP));
    });
    // The star faces the camera, the ring shows it from above. A volley at one place needs them only once.
    const blast = !this.sprites.some((s) => s.blast && s.t < SEEN && s.to >= r && dist(s.p, p) < r / 4);
    this.sprite('glow', p, r * 1.5, r * 0.8, 0.22, '#ffb35a', 1.3);
    this.sprite('star', p, r * 0.5, r * 0.95, 0.11, '#fff0c0', 1.8, NONE, blast);
    this.sprite('rays', p, r * 0.7, r * (1.5 + 0.5 * h), 0.32, '#ff7a3c', 1.8);
    this.sprite('ring', p, r * 0.3, r * 1.4, 0.38, '#ff5a6a', 1.7, UP, blast);
    this.wave(p, r, 0.4, '#ff6a3c');
    this.burst(p, 22, 6 + r * 4, 0.2, '#ff9a4a', { glow: 2, life: 0.5, g: 6, drag: 3.5 });
    this.burst(p, 12, 10 + r * 5, 0.06, '#ffe28a', { glow: 2.4, life: 0.45, g: 8, drag: 2.5, shape: 'streak' });
    this.burst(p, 9, 3 + r * 1.5, 0.4, '#5a3565', { glow: 0.8, life: 0.8, g: -3, drag: 2.5 });
    if (h > 0.3) {
      this.burst(p, 12, 8 + r * 2, 0.12, this.hues[0], { glow: 1.4, life: 1, g: 9, drag: 1.8, shape: 'confetti' });
      this.after(0.09, () => this.sprite('ring', p, r * 0.3, r * (1.6 + h), 0.45, this.hue('#ff5a6a', 1), 1.6, UP));
    }
    this.flash(p, 75, '#ff9a4a');
  }

  /** Sparks fly off machines that run, once the match is warm. */
  wake(p: V3, color: Color): void {
    if (this.calm || this.heat < 0.25 || Math.random() > (0.12 + 0.5 * this.heat) * this.detail) return;
    const a = Math.random() * 6.283;
    this.emit(p, { x: Math.cos(a) * 1.5, y: 1 + Math.random() * 3 * this.heat, z: Math.sin(a) * 1.5 }, 0.4 + 0.6 * this.heat, 0.05, this.hue(color), 1.9, 7, 0.5, 'streak');
  }

  /** Something heavy starts or stops. */
  clank(p: V3, color: Color): void {
    this.burst(p, 5, 7, 0.05, color, { glow: 1.6, life: 0.4, g: 12, shape: 'streak' });
    if (this.heat < 0.6) return;
    this.sprite('ring', p, 1, 4 + 3 * this.heat, 0.5, color, 1.2, UP);
    this.burst(p, 10, 12, 0.07, this.hues[1 % this.hues.length], { dir: UP, glow: 1.8, life: 0.7, g: 14, drag: 1, shape: 'streak' });
  }

  /** A pane gets cracks, or falls into pieces. */
  glass(p: V3, pane: Box, broken: boolean, color: Color): void {
    if (!broken) {
      this.sprite('star', p, 0.3, 0.7, 0.1, color, 1.4);
      this.burst(p, 7, 6, 0.06, color, { glow: 1.6, life: 0.5, g: 14, shape: 'confetti' });
      return;
    }
    const { min, max } = pane, any = (a: number, b: number): number => a + Math.random() * (b - a);
    this.sprite('rays', p, 0.8, 2.6 + this.heat, 0.25, color, 1.4);
    for (let i = this.many(34); i > 0; i--) {
      const at = { x: any(min.x, max.x), y: any(min.y, max.y), z: any(min.z, max.z) }, d = { x: at.x - p.x, y: at.y - p.y, z: at.z - p.z }, l = Math.hypot(d.x, d.y, d.z) + 0.6, k = 5 / l;
      this.emit(at, { x: d.x * k + any(-1, 1), y: d.y * k + any(-1, 2.5), z: d.z * k + any(-1, 1) }, any(0.7, 1.5), any(0.08, 0.26), this.hue(color, 0.4), 1.3, 17, 0.4, 'confetti');
    }
    this.burst(p, 14, 13, 0.05, '#ffffff', { glow: 2, life: 0.35, g: 6, drag: 3, shape: 'streak' });
  }

  /** A lift pad throws someone up. */
  pad(p: V3, color: Color, who: Color): void {
    const at = { x: p.x, y: p.y + 0.15, z: p.z }, h = this.heat;
    for (let i = 0; i < 3; i++) this.after(i * 0.06, () => this.sprite('ring', { ...at, y: at.y + i * 1.3 }, 0.6, 2.2 - i * 0.4 + h, 0.4, color, 1.7, UP));
    this.sprite('glow', at, 2.4, 1.2, 0.2, color, 0.9);
    this.burst(at, 20, 13, 0.07, color, { dir: { x: 0, y: 1.4, z: 0 }, glow: 2, life: 0.5, g: 8, drag: 1.5, shape: 'streak' });
    this.burst(at, 8, 6, 0.12, who, { dir: UP, glow: 1.4, life: 0.5, g: 6, drag: 2 });
  }

  /** Someone is thrown back by a bouncy wall. */
  bump(p: V3, n: V3, color: Color, who: Color): void {
    const h = this.heat, dir = { x: n.x, y: 0.35, z: n.z };
    for (let i = 0; i < 3; i++) this.after(i * 0.05, () => this.sprite('ring', { x: p.x + n.x * i * 0.5, y: p.y, z: p.z + n.z * i * 0.5 }, 0.4, 2.4 - i * 0.5 + h, 0.35, color, 1.7, n));
    this.burst(p, 16, 12, 0.07, color, { dir, glow: 2, life: 0.45, g: 8, drag: 1.5, shape: 'streak' });
    this.burst(p, 8, 6, 0.12, who, { dir, glow: 1.4, life: 0.5, g: 6, drag: 2 });
  }

  /** Someone falls into the energy field and is thrown back up. */
  splash(p: V3, color: Color): void {
    const at = { x: p.x, y: p.y + 0.3, z: p.z }, up = (y: number): V3 => ({ x: 0, y, z: 0 });
    for (let i = 0; i < 3; i++) this.after(i * 0.1, () => this.sprite('ring', at, 0.5, 4 + i * 1.5, 0.6, i === 1 ? this.hues[1 % this.hues.length] : color, 1.6, UP));
    this.wave(at, 2.2, 0.4, color);
    this.burst(at, 30, 11, 0.18, color, { dir: up(1.1), glow: 1.8, life: 0.9, g: 22, drag: 0.6 });
    this.burst(at, 18, 15, 0.07, '#ffffff', { dir: up(1.3), glow: 1.6, life: 0.6, g: 14, drag: 0.8, shape: 'streak' });
    this.flash(at, 80, color);
  }

  death(p: V3, color: Color): void {
    this.burstLeft = BURST; // never without sparks, also when many explosions came before it
    const h = this.calm ? 0 : this.heat;
    this.sprite('glow', p, 5, 2.5, 0.35, color, 1.3);
    this.sprite('star', p, 1.5, 3.2, 0.16, '#ffffff', 1.6);
    this.sprite('rays', p, 2, 6 + 2 * h, 0.5, color, 1.8);
    this.sprite('ring', p, 0.6, 6 + 5 * h, 0.55, color, 1.6, UP);
    this.after(0.12, () => this.sprite('ring', p, 0.6, 4.5 + 5 * h, 0.55, this.hues[1 % this.hues.length], 1.5, UP));
    this.wave(p, 4.5, 0.55, color);
    this.burst(p, 80, 20, 0.26, color, { glow: 1.6, life: 1.2, g: 12, drag: 1.6 });
    this.burst(p, 34, 26, 0.07, '#ffffff', { glow: 2, life: 0.6, g: 6, drag: 2.5, shape: 'streak' });
    for (const c of this.hues) this.burst(p, 14, 15, 0.13, c, { dir: { x: 0, y: 0.6, z: 0 }, glow: 1.3, life: 2.2, g: 7, drag: 1.6, shape: 'confetti' });
    this.flash(p, 110, color);
    // Fireworks above, more and more of them as the match goes on
    for (let i = Math.round(h * 9); i > 0; i--) {
      const at = { x: p.x + (Math.random() - 0.5) * 14, y: p.y + 3 + Math.random() * 7, z: p.z + (Math.random() - 0.5) * 14 }, c = i % 3 ? this.hues[i % this.hues.length] : color;
      this.after(0.15 + i * 0.13, () => {
        this.sprite('star', at, 0.8, 2, 0.12, c, 1.8);
        this.sprite('rays', at, 1, 4, 0.45, c, 1.7);
        this.burst(at, 22, 15, 0.09, c, { glow: 2, life: 0.8, g: 6, drag: 3, shape: 'streak' });
        this.burst(at, 8, 9, 0.12, '#ffffff', { glow: 1.6, life: 0.9, g: 8, drag: 2.5 });
      });
    }
  }

  // ---------- What the cards do ----------
  /** A ring, sparks and, for the big moments, a star with rays. */
  pop(p: V3, color: Color, size: number, big = false): void {
    this.sprite('ring', p, size * 0.3, size * 1.6, 0.35, color, 1.7);
    this.burst(p, big ? 22 : 10, 4 + size * 4, 0.09, color, { glow: 1.9, life: 0.5, g: 5, drag: 3 });
    if (!big) return;
    this.sprite('star', p, size * 0.6, size * 1.5, 0.16, '#ffffff', 2);
    this.sprite('rays', p, size, size * 2.6, 0.4, color, 1.8);
    this.burst(p, 14, 10, 0.06, '#ffffff', { glow: 2.2, life: 0.4, g: 3, drag: 4, shape: 'streak' });
  }

  /** A ring that runs over the ground. */
  sweep(p: V3, r: number, color: Color, dur = 0.5): void {
    this.sprite('ring', { x: p.x, y: p.y + 0.08, z: p.z }, r * 0.15, r, dur, color, 1.8, UP);
  }

  /** Drops that fly from one place to another. */
  flow(from: V3, to: V3, n: number, color: Color): void {
    const t = 0.35;
    for (let i = this.many(n); i > 0; i--) {
      const j = (): number => (Math.random() - 0.5) * 3;
      this.emit(from, { x: (to.x - from.x) / t + j(), y: (to.y - from.y) / t + j() + 3, z: (to.z - from.z) / t + j() }, t, 0.08, color, 1.7, 6);
    }
  }

  /** Little flat things that rain: feathers, notes, petals, confetti. */
  rain(p: V3, n: number, color: Color, up = 5, size = 0.1): void { this.burst(p, n, up, size, color, { dir: UP, glow: 1.2, life: 1.6, g: 6, drag: 1.6, shape: 'confetti' }); }

  /** An open Vacuum Cleaner, with every picture: streaks from all sides that turn into the middle. */
  suck(p: V3, r: number, dt: number): void {
    for (let i = Math.floor((this.calm ? 25 : 90) * dt * this.detail + Math.random()); i > 0; i--) {
      const a = Math.random() * 6.283, y = (Math.random() - 0.35) * r * 0.5, d = r * (0.4 + Math.random() * 0.6), x = Math.cos(a) * d, z = Math.sin(a) * d, t = 0.45;
      this.emit({ x: p.x + x, y: p.y + y, z: p.z + z }, { x: (-x - z * 0.5) / t, y: -y / t, z: (-z + x * 0.5) / t }, t, 0.09, i % 2 ? '#c8b0ff' : this.hue('#7a5cff'), 1.8, 0, 0, 'streak');
    }
  }

  /** What rises from a player who has collected a lot, once per picture. */
  aura(p: V3, power: number, colors: Color[], size: number, dt: number): void {
    if (this.calm || Math.random() > (power - 4) * 2.6 * dt * this.detail) return;
    const a = Math.random() * 6.283, r = 0.75 * size, c = colors[Math.floor(Math.random() * colors.length)], flame = power >= 10;
    this.emit({ x: p.x + Math.cos(a) * r, y: p.y + Math.random() * size, z: p.z + Math.sin(a) * r }, { x: 0, y: flame ? 3.4 : 1.6, z: 0 }, flame ? 0.5 : 0.9, (flame ? 0.085 : 0.05) * size, c, 1.8, flame ? -9 : -1, 0.5, 'streak');
  }

  /** Running and jumping leave something behind. */
  step(p: V3, color: Color, power: number): void {
    this.sprite('ring', { x: p.x, y: p.y + 0.04, z: p.z }, 0.12, 0.3 + 0.03 * power, 0.45, color, 0.9, UP);
    if (power >= 6) this.burst(p, 3, 3, 0.05, color, { dir: UP, glow: 2, life: 0.4, shape: 'streak' });
  }

  // ---------- Every picture ----------
  update(dt: number, realDt: number): void {
    // Less decoration while pictures are slow, before the view lowers the resolution.
    this.frame += (realDt - this.frame) * (1 - Math.exp(-3 * realDt));
    if (this.frame > 1 / 48) this.detail = Math.max(0.3, this.detail - realDt * 0.6);
    else if (this.frame < 1 / 54) this.detail = Math.min(1, this.detail + realDt * 0.1);
    this.trailLeft = TRAIL * this.detail;
    this.burstLeft = BURST;
    this.sinceFlash += realDt;
    for (const l of this.later) if ((l.t -= dt) <= 0) l.run();
    this.later = this.later.filter((l) => l.t > 0);

    this.updateParticles(dt);
    this.updateSprites(dt);
    let n = 0;
    this.shells = this.shells.filter((s) => (s.t += dt) < s.dur);
    const share = Math.min(1, 2 / this.shells.length);
    for (const s of this.shells) {
      const f = s.t / s.dur, k = s.r * (0.25 + 0.75 * (1 - (1 - f) ** 3));
      this.shellMesh.setMatrixAt(n, m4.compose(pos.set(s.p.x, s.p.y, s.p.z), q.identity(), scl.setScalar(k)));
      this.shellMesh.setColorAt(n++, col.copy(s.color).multiplyScalar((1 - f) ** 1.5 * share));
    }
    this.shellMesh.count = n;
    this.shellMesh.instanceMatrix.needsUpdate = this.shellMesh.instanceColor!.needsUpdate = true;
    for (const l of this.lights) {
      l.t += dt * 7;
      l.light.intensity = l.power * Math.max(0, 1 - l.t);
    }
    this.trauma = Math.max(0, this.trauma - realDt * 1.8);
  }

  private updateParticles(dt: number): void {
    const { parts, mesh } = this, m = mesh.instanceMatrix.array, c = mesh.instanceColor!.array;
    for (let i = 0; i < parts.length; i++) {
      const a = parts[i];
      a.life -= dt;
      if (a.life <= 0) { // the last one takes its place
        const end = parts.pop()!;
        if (i < parts.length) parts[i--] = end;
        continue;
      }
      const slow = a.drag ? Math.exp(-a.drag * dt) : 1;
      a.vx *= slow; a.vy = a.vy * slow - a.g * dt; a.vz *= slow;
      a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
      const f = a.life / a.max, s = a.size * Math.sqrt(f), o = i * 16;
      let shine = 0.85 + Math.max(0, f - 0.85) * 6; // starts white hot
      if (a.shape === 'ball') {
        m[o] = m[o + 5] = m[o + 10] = s;
        m[o + 1] = m[o + 2] = m[o + 4] = m[o + 6] = m[o + 8] = m[o + 9] = 0;
      } else {
        pos.set(a.vx, a.vy, a.vz);
        const v = pos.length() || 1;
        if (a.shape === 'streak') { q.setFromUnitVectors(Z, pos.divideScalar(v)); scl.set(s, s, s + Math.min(1.2, v * 0.035) * Math.sqrt(f)); }
        else { // confetti: turns, and shines when it faces up
          const t = a.life * 9 + a.size * 90;
          q.setFromAxisAngle(pos.set(Math.sin(a.size * 300), 0, Math.cos(a.size * 300)), t);
          scl.set(s, s * 0.15, s);
          shine = 0.55 + 0.9 * Math.abs(Math.cos(t));
        }
        m4.compose(pos.set(0, 0, 0), q, scl).toArray(m, o);
      }
      m[o + 12] = a.x; m[o + 13] = a.y; m[o + 14] = a.z; m[o + 15] = 1;
      c[i * 3] = a.r * shine; c[i * 3 + 1] = a.gr * shine; c[i * 3 + 2] = a.b * shine;
    }
    mesh.count = parts.length;
    send(parts.length, mesh.instanceMatrix, mesh.instanceColor!);
  }

  private updateSprites(dt: number): void {
    this.sprites = this.sprites.filter((s) => (s.t += dt) < s.dur);
    const { geometry } = this.spriteMesh, [place, facing, color, age] = ['place', 'facing', 'color', 'age'].map((k) => geometry.getAttribute(k) as THREE.InstancedBufferAttribute);
    // Light adds up: with many at once each one is weaker, or a wild fight turns white instead of colourful.
    const share = Math.min(1, Math.sqrt(9 / this.sprites.length));
    this.sprites.forEach((s, i) => {
      const f = s.t / s.dur, k = (1 - f) ** 1.3 * share;
      place.setXYZW(i, s.p.x, s.p.y, s.p.z, s.from + (s.to - s.from) * (1 - (1 - f) ** 3));
      facing.setXYZW(i, s.n.x, s.n.y, s.n.z, s.turn);
      color.setXYZW(i, s.color.r * k, s.color.g * k, s.color.b * k, s.kind);
      age.setX(i, f);
    });
    geometry.instanceCount = this.sprites.length;
    send(this.sprites.length, place, facing, color, age);
  }
}
