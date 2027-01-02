// How effects are drawn: particles, flat pictures, shells and flashes. What each event looks like is in effects.ts.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { V3 } from '../../sim/math.ts';
import { named, send } from '../characters/crowd.ts';
import { additive, soft } from '../arenas/surfaces.ts';

export const MAX = 2200, SPRITES = 120, SHELLS = 14, TRAIL = 100, BURST = 1600; // TRAIL, BURST: new particles per picture, of trails and of bursts
export const SEEN = 0.1; // seconds that an explosion shows its place and size for sure. By then the ring is as large as the explosion
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
const col = new THREE.Color(), WHITE = new THREE.Color('#ffffff'), Z = new THREE.Vector3(0, 0, 1);
/** Whole explosions in 0.34 seconds, and with calm effects. Of more, one sees only the place and the size, or the picture flashes more than three times a second. */
export const WHOLE = 4, WHOLE_CALM = 2;
/** From so many explosions in a second on, and with calm effects, whole ones come only together with a strong light, at most at three moments a second. */
export const STORM = 4, STORM_CALM = 3;
export const NONE: V3 = { x: 0, y: 0, z: 0 }, UP: V3 = { x: 0, y: 1, z: 0 };
export type Color = THREE.ColorRepresentation;

/** How bright a colour is, 1 = white. */
export const lightOf = ({ r, g, b }: THREE.Color): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** The same colour, at most as bright as this. What comes and goes is a flash from a tenth of white on. */
export function dull(c: THREE.Color, most = 0.12): THREE.Color { return c.multiplyScalar(Math.min(1, most / lightOf(c))); }

/** Ball, line along its flight, or a thin disc that turns. */
type Shape = 'ball' | 'streak' | 'confetti';
interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; g: number; drag: number; shape: Shape; r: number; gr: number; b: number }
interface Look { dir?: V3; glow?: number; life?: number; g?: number; drag?: number; shape?: Shape }

/** Flat pictures that always face the camera, or lie on a surface when they have a normal. */
const KINDS = { glow: 0, ring: 1, star: 2, rays: 3 };
interface Sprite { p: V3; n: V3; from: number; to: number; t: number; dur: number; kind: number; turn: number; color: THREE.Color; blast: boolean }

/** Everything that is drawn for effects: particles, flat pictures, shells and flashes, all pooled. */
export class Particles {
  trauma = 0;
  /** From 0 (clean) to 1 (chaos), see heatOf. */
  heat = 0;
  /** Fewer particles, weak flashes and no shaking, for people who are sensitive to them. */
  calm = false;
  /** The third step, always together with calm: much less flashing. No light, no glow, and everything is dull. */
  dim = false;
  /** 1 normal, sinks to 0.3 while pictures are slow. */
  detail = 1;
  /** The choice of this person: 1, or less on a weak computer. */
  most = 1;
  /** Whether the computer does not keep up. Not because somebody has chosen less decoration. */
  get slow(): boolean { return this.detail < 0.6 * this.most; }
  /** Extra colours that mix in when the match gets hot. */
  hues: Color[] = ['#ffffff'];
  /** From 0 to 1: how much the player has collected who causes what comes next. Set before each event. */
  boost = 0;
  protected frame = 1 / 60;
  protected parts: Particle[] = [];
  protected next = 0;
  protected trailLeft = TRAIL;
  protected burstLeft = BURST;
  protected sinceFlash = 9;
  /** How long ago the last whole explosions were. */
  protected whole: number[] = [];
  /** How long ago all explosions of the last second were. */
  protected recent: number[] = [];
  protected mesh: THREE.InstancedMesh;
  private bright = new THREE.MeshBasicMaterial();
  private soft = new THREE.MeshBasicMaterial(soft);
  protected sprites: Sprite[] = [];
  protected spriteMesh: THREE.Mesh<THREE.InstancedBufferGeometry>;
  private pictures: THREE.ShaderMaterial[]; // as light, and as paint with much less flashing
  protected shells: { t: number; dur: number; r: number; p: V3; color: THREE.Color }[] = [];
  protected shellMesh: THREE.InstancedMesh;
  private shellPaint: THREE.ShaderMaterial[]; // as light, and with much less flashing with a rim that covers, or nobody sees on a bright floor how far an explosion reaches
  protected lights: { light: THREE.PointLight; t: number; power: number }[] = [];
  protected later: { t: number; run: () => void }[] = [];

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.InstancedMesh(mergeVertices(new THREE.IcosahedronGeometry(1, 1).deleteAttribute('uv').deleteAttribute('normal')), this.bright, MAX);
    this.mesh.setColorAt(0, WHITE);
    // Smaller close to the camera, so that they do not cover the view.
    for (const paint of [this.bright, this.soft]) paint.onBeforeCompile = (m) => {
      m.vertexShader = m.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= smoothstep(.2, 5., distance(cameraPosition, instanceMatrix[3].xyz));');
    };

    const quad = new THREE.InstancedBufferGeometry(), plane = new THREE.PlaneGeometry(2, 2);
    quad.index = plane.index;
    quad.setAttribute('position', plane.attributes.position);
    for (const [name, size] of [['place', 4], ['facing', 4], ['color', 4], ['age', 1]] as const) {
      quad.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(SPRITES * size), size).setUsage(THREE.DynamicDrawUsage));
    }
    // over: how much of what is behind a picture it covers. Weak light that is only added is not to be seen on a white floor. So with much less flashing it takes away about as much as it adds there, and only the colour changes.
    const flat = (how: typeof additive | typeof soft, over: string): THREE.ShaderMaterial => new THREE.ShaderMaterial({
      ...how, depthWrite: false, side: THREE.DoubleSide,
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
          gl_FragColor = vec4(mix(c.rgb, vec3(max(c.r, max(c.g, c.b))), hot * .8) * k, ${over});
        }`,
    });
    this.pictures = [flat(additive, '1.'), flat(soft, 'k * 2. * dot(c.rgb, vec3(.2126, .7152, .0722))')];
    this.spriteMesh = new THREE.Mesh(quad, this.pictures[0]);

    const shell = (how: typeof additive | typeof soft, over: string): THREE.ShaderMaterial => new THREE.ShaderMaterial({
      ...how, depthWrite: false,
      vertexShader: 'varying vec3 n; varying vec3 v; varying vec3 c; void main(){ vec4 p = modelViewMatrix * instanceMatrix * vec4(position,1.); n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal); v = normalize(-p.xyz); c = instanceColor * smoothstep(1., 12., length(p.xyz)); gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec3 n; varying vec3 v; varying vec3 c; void main(){ float f = 1. - abs(dot(normalize(n), normalize(v))); gl_FragColor = vec4(c * (.08 + f * f), ${over}); }`,
    });
    this.shellPaint = [shell(additive, '1.'), shell(soft, 'min(.7, 40. * dot(c, vec3(.2126, .7152, .0722)) * f * f)')];
    this.shellMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), this.shellPaint[0], SHELLS);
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
    col.set(named(color)).multiplyScalar(glow);
    if (this.dim) dull(col);
    this.parts[i] = { x: p.x, y: p.y, z: p.z, vx: v.x, vy: v.y, vz: v.z, life, max: life, size, g, drag, shape, r: col.r, gr: col.g, b: col.b };
  }

  /** How many of something to make: more when hot, fewer when pictures are slow. */
  protected many(n: number): number { return Math.ceil(n * (1 + 1.2 * this.heat + this.boost) * this.detail * (this.calm ? 0.5 : 1)); }

  /** One of the extra colours, more often when hot. */
  protected hue(color: Color, often = 0.6): Color { return Math.random() < this.heat * often ? this.hues[Math.floor(Math.random() * this.hues.length)] : color; }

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
  protected sprite(kind: keyof typeof KINDS, p: V3, from: number, to: number, dur: number, color: Color, glow = 1, n = NONE, blast = false): void {
    while (this.sprites.length >= SPRITES * this.detail) { // the oldest one goes. On a slow computer there is less room, so what shows a new explosion stays
      const i = this.detail === 1 ? 0 : this.sprites.findIndex((s) => !s.blast || s.t > SEEN);
      if (i < 0 && this.sprites.length < SPRITES / 2) break;
      this.sprites.splice(Math.max(0, i), 1);
    }
    this.sprites.push({ p: { ...p }, n, blast, from, to, t: 0, dur, kind: KINDS[kind], turn: Math.random() * 6.283, color: this.dim ? dull(new THREE.Color(color), blast ? 0.1 : 0.05) : new THREE.Color(color).multiplyScalar(glow * (this.calm ? 0.35 : 0.7)) });
  }

  /** A shell that grows and fades. */
  protected wave(p: V3, r: number, dur: number, color: Color): void {
    while (this.shells.length >= SHELLS * this.detail && (this.shells.length >= SHELLS / 2 || this.shells[0].t > SEEN)) this.shells.shift();
    this.shells.push({ t: 0, dur, r, p: { ...p }, color: this.dim ? dull(new THREE.Color(color), 0.16) : new THREE.Color(color) });
  }

  /** Whether a strong flash has begun in this picture. */
  get lit(): boolean { return this.sinceFlash === 0; }

  flash(p: V3, power: number, color: Color): void {
    if (this.dim) return;
    // Strong flashes at most three times per second, for people with light-sensitive epilepsy.
    if (power > 60) { if (this.sinceFlash < 0.34) power = 30; else this.sinceFlash = 0; }
    const l = this.lights.reduce((a, b) => (b.t > a.t ? b : a));
    l.t = 0; l.power = this.calm ? power * 0.3 : power;
    l.light.position.set(p.x, p.y, p.z);
    l.light.color.set(color);
  }

  /** most: together with others of its kind it shakes no more than this. */
  shake(amount: number, most = 1): void { if (!this.calm) this.trauma = Math.max(this.trauma, Math.min(most, this.trauma + amount)); }

  protected after(t: number, run: () => void): void { this.later.push({ t, run }); }

  // ---------- Every picture ----------
  update(dt: number, realDt: number): void {
    // Less decoration while pictures are slow, before the view lowers the resolution.
    this.frame += (realDt - this.frame) * (1 - Math.exp(-3 * realDt));
    if (this.frame > 1 / 48) this.detail = Math.max(0.3, this.detail - realDt * 0.6);
    else if (this.frame < 1 / 54) this.detail += realDt * 0.1;
    this.detail = Math.min(this.most, this.detail);
    this.trailLeft = TRAIL * this.detail;
    this.burstLeft = BURST;
    this.sinceFlash += realDt;
    this.recent = this.recent.map((t) => t + realDt).filter((t) => t < 1);
    this.whole = this.whole.map((t) => t + realDt).filter((t) => t < 0.34);
    for (const l of this.later) if ((l.t -= dt) <= 0) l.run();
    this.later = this.later.filter((l) => l.t > 0);

    this.updateParticles(dt);
    this.updateSprites(dt);
    let n = 0;
    this.shellMesh.material = this.shellPaint[Number(this.dim)];
    this.shells = this.shells.filter((s) => (s.t += dt) < s.dur);
    const share = Math.min(1, 2 / this.shells.length) ** (this.dim ? 2 : 1); // with much less flashing one dome is easy to see, and many at once are faint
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

  protected updateParticles(dt: number): void {
    this.mesh.material = this.dim ? this.soft : this.bright;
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
      let shine = this.dim ? 1 : 0.85 + Math.max(0, f - 0.85) * 6; // starts white hot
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
          if (!this.dim) shine = 0.55 + 0.9 * Math.abs(Math.cos(t));
        }
        m4.compose(pos.set(0, 0, 0), q, scl).toArray(m, o);
      }
      m[o + 12] = a.x; m[o + 13] = a.y; m[o + 14] = a.z; m[o + 15] = 1;
      c[i * 3] = a.r * shine; c[i * 3 + 1] = a.gr * shine; c[i * 3 + 2] = a.b * shine;
    }
    mesh.count = parts.length;
    send(parts.length, mesh.instanceMatrix, mesh.instanceColor!);
  }

  protected updateSprites(dt: number): void {
    this.sprites = this.sprites.filter((s) => (s.t += dt) < s.dur);
    this.spriteMesh.material = this.pictures[Number(this.dim)];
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
