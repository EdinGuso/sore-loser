import * as THREE from 'three';

/** far: with fewer corners. */
const SHAPES = {
  orb: (far) => new THREE.SphereGeometry(1, far ? 16 : 28, far ? 11 : 20),
  ball: (far) => new THREE.SphereGeometry(1, far ? 8 : 12, far ? 5 : 8),
  half: (far) => new THREE.SphereGeometry(1, far ? 10 : 20, far ? 4 : 8, 0, Math.PI * 2, 0, Math.PI / 2),
  cone: (far) => new THREE.ConeGeometry(1, 1, far ? 7 : 10),
  tube: (far) => new THREE.CylinderGeometry(1, 1, 1, far ? 8 : 14),
  box: () => new THREE.BoxGeometry(1, 1, 1),
  ring: (far) => new THREE.TorusGeometry(1, 0.1, far ? 4 : 8, far ? 14 : 28),
  gem: () => new THREE.OctahedronGeometry(1),
} satisfies Record<string, (far: boolean) => THREE.BufferGeometry>;
export type Shape = keyof typeof SHAPES;
export const ROOM: Record<Shape, number> = { orb: 64, ball: 2600, half: 200, cone: 1400, tube: 900, box: 1600, ring: 700, gem: 700 };
/** Room for the copies that are far away, times as much. */
const FAR_ROOM = 4;

/**
 * One part of a character. It has no picture of its own: Crowd draws everything of the same shape in one go.
 * tier: 0 dull, 1 shiny, 2 pulses, 3 golden with a slow rainbow. fade: 1 solid, 0 gone.
 */
export class Piece extends THREE.Object3D {
  readonly shape: Shape;
  color: THREE.Color;
  glow = 0;
  tier = 0;
  fade = 1;
  /** What it is made of when it only looks like paper. */
  real?: { color: THREE.Color; tier: number };
  /** When it was put on. It drops in and bounces. */
  born = -9;
  constructor(shape: Shape, color: THREE.ColorRepresentation) {
    super();
    this.shape = shape;
    this.color = new THREE.Color(color);
  }
}

/** Where a copy of a character stands, see dolls.ts. c, s: cosine and sine of the way it looks, times its size. hc, hs: the same for its head. far: with fewer corners. */
export interface Copy { x: number; y: number; z: number; c: number; s: number; hc: number; hs: number; k: number; far: boolean }

interface Batch { mesh: THREE.InstancedMesh; look: THREE.InstancedBufferAttribute; n: number }
interface Debris { shape: Shape; m: THREE.Matrix4; color: THREE.Color; tier: number; v: THREE.Vector3; axis: THREE.Vector3; spin: number; life: number; floor: number }
const DROP = 0.35, SETTLE = 0.9; // seconds until a new part has landed, and until it rests
const tmp = new THREE.Matrix4(), turn = new THREE.Matrix4(), p = new THREE.Vector3();

/** Only the first n of these go to the graphics card, the rest is not used in this picture. */
export function send(n: number, ...all: THREE.InstancedBufferAttribute[]): void {
  if (n) for (const a of all) {
    a.clearUpdateRanges();
    a.addUpdateRange(0, n * a.itemSize);
    a.needsUpdate = true;
  }
}

const known = new Map<THREE.ColorRepresentation, THREE.Color>();
/** The same colour, without reading its name again: with many bullets that took a third of a millisecond in each picture. Only to copy from. */
export function named(color: THREE.ColorRepresentation): THREE.ColorRepresentation {
  if (typeof color !== 'string') return color;
  let c = known.get(color);
  if (!c) known.set(color, c = new THREE.Color(color));
  return c;
}

/** Draws all parts of all characters with one call per shape, whatever people wear. */
export class Crowd {
  /** For people who are sensitive to it: nothing pulses, and less flies around. */
  calm = false;
  private batches = {} as Record<Shape, Batch>;
  private far = {} as Record<Shape, Batch>;
  private debris: Debris[] = [];
  /** From the camera to somebody who has to be seen. What flies around in between is not drawn. */
  sight: THREE.Line3 | null = null;
  private clock = { value: 0 };

  constructor(scene: THREE.Scene) {
    const material = new THREE.MeshStandardMaterial({ roughness: 0.6 });
    material.onBeforeCompile = (s) => {
      s.uniforms.time = this.clock;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 look; varying vec4 vLook; varying vec3 vPlace;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = look; vPlace = instanceMatrix[3].xyz + mat3(instanceMatrix) * position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float time; varying vec4 vLook; varying vec3 vPlace;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vLook.z < .99 && vLook.z < fract(dot(floor(gl_FragCoord.xy), vec2(.5, .25)) + .125)) discard;
          if (vLook.y > 2.5) diffuseColor.rgb = mix(diffuseColor.rgb, .55 + .45 * cos(6.283 * (time * .15 + vPlace.y * .6 + vec3(0., .33, .67))), .38);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vLook.y > .5 ? .22 : .6;')
        .replace('#include <emissivemap_fragment>', `float edge = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.5);
          float extra = vLook.y > 2.5 ? .12 : vLook.y > 1.5 ? .22 + .2 * sin(time * 4. + vLook.w) : 0.;
          totalEmissiveRadiance = diffuseColor.rgb * (vLook.x + extra + edge * .55);`);
    };
    const shadow = new THREE.MeshDepthMaterial({ colorWrite: false }); // a shadow only needs to know how far away things are
    for (const far of [false, true]) for (const [shape, make] of Object.entries(SHAPES) as [Shape, (far: boolean) => THREE.BufferGeometry][]) {
      const geo = make(far), room = ROOM[shape] * (far ? FAR_ROOM : 1), look = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
      geo.setAttribute('look', look);
      const mesh = new THREE.InstancedMesh(geo, material, room);
      mesh.setColorAt(0, new THREE.Color());
      mesh.castShadow = !far || shape === 'orb'; // nobody sees more of a small shadow
      mesh.customDepthMaterial = shadow;
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      (far ? this.far : this.batches)[shape] = { mesh, look, n: 0 };
    }
  }

  begin(time: number): void {
    this.clock.value = this.calm ? 0 : time;
    for (const b of this.all()) b.n = 0;
  }

  private all(): Batch[] { return [...Object.values(this.batches), ...Object.values(this.far)]; }

  /** One shape at a place in the world. */
  put(shape: Shape, m: THREE.Matrix4, color: THREE.Color, glow = 0, tier = 0, fade = 1): void {
    const b = this.batches[shape], i = b.n;
    if (i >= b.mesh.instanceMatrix.count) return;
    b.n++;
    m.toArray(b.mesh.instanceMatrix.array, i * 16);
    color.toArray(b.mesh.instanceColor!.array, i * 3);
    b.look.setXYZW(i, glow, tier, fade, m.elements[12]);
  }

  /** One shape of each of these copies. There can be thousands of them in a picture, so every place is worked out right where it belongs. m: its place while the copy stands in the middle. */
  putAll(shape: Shape, { elements: e }: THREE.Matrix4, color: THREE.Color, glow: number, tier: number, fade: number, copies: Copy[], head: boolean): void {
    const near = this.batches[shape], away = this.far[shape];
    for (const at of copies) {
      const b = at.far ? away : near, i = b.n, c = head ? at.hc : at.c, s = head ? at.hs : at.s, { k } = at, to = b.mesh.instanceMatrix.array, hue = b.mesh.instanceColor!.array, look = b.look.array;
      if (i >= b.mesh.instanceMatrix.count) continue;
      b.n++;
      for (let j = 0; j < 16; j += 4) {
        to[i * 16 + j] = c * e[j] + s * e[j + 2];
        to[i * 16 + j + 1] = k * e[j + 1];
        to[i * 16 + j + 2] = c * e[j + 2] - s * e[j];
        to[i * 16 + j + 3] = e[j + 3];
      }
      to[i * 16 + 12] += at.x; to[i * 16 + 13] += at.y; to[i * 16 + 14] += at.z;
      hue[i * 3] = color.r; hue[i * 3 + 1] = color.g; hue[i * 3 + 2] = color.b;
      look[i * 4] = glow; look[i * 4 + 1] = tier; look[i * 4 + 2] = fade; look[i * 4 + 3] = e[12];
    }
  }

  /** Everything that hangs on this root, whose places in the world have to be up to date. time: null for the gun in the own hand, where everything is there at once and nothing looks like paper. tint and fade: for ghosts. copies: draws it at each of these places instead, head: turned like the heads there. */
  draw(root: THREE.Object3D, time: number | null, fade = 1, tint: THREE.Color | null = null, copies: Copy[] | null = null, head = false): void {
    root.traverseVisible((o) => {
      if (!(o instanceof Piece)) return;
      let m = o.matrixWorld;
      const age = time === null ? SETTLE : time - o.born, { color, tier } = (time === null && o.real) || o;
      if (age < SETTLE) {
        if (age < 0) return;
        const fall = Math.max(0, 1 - age / DROP), rest = Math.max(0, age - DROP) / (SETTLE - DROP);
        const size = age < DROP ? 1.5 : 1 + Math.sin(rest * 14) * 0.45 * (1 - rest) ** 2;
        m = tmp.copy(m).multiply(turn.makeScale(size, size, size));
        m.elements[13] += fall * fall * 2.2;
      }
      if (copies) this.putAll(o.shape, m, color, o.glow, tier, o.fade, copies, head);
      else this.put(o.shape, m, tint ? mixed.copy(color).lerp(tint, 0.65) : color, tint ? o.glow + 0.35 : o.glow, tier, o.fade * fade);
    });
  }

  /** Everything a player wore flies off. floor: where it lands. at: where the copy stood, if it was one. */
  scatter(root: THREE.Object3D, from: THREE.Vector3, floor: number, wild: number, at?: THREE.Matrix4): void {
    root.traverseVisible((o) => {
      if (!(o instanceof Piece) || this.debris.length > (this.calm ? 100 : 320)) return;
      const m = o.matrixWorld.clone();
      if (at) m.premultiply(at);
      p.setFromMatrixPosition(m);
      const v = p.clone().sub(from).normalize().multiplyScalar(3 + Math.random() * 5 * (1 + wild));
      v.y = 4 + Math.random() * 7 * (1 + wild * 0.5);
      v.x += Math.random() * 4 - 2; v.z += Math.random() * 4 - 2;
      this.debris.push({
        shape: o.shape, m, color: o.color.clone(), tier: o.tier, v, floor, life: 1.8 + Math.random() * 0.8,
        axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), spin: 4 + Math.random() * 14,
      });
    });
  }

  clear(): void { this.debris = []; }

  private drop(dt: number): void {
    this.debris = this.debris.filter((d) => (d.life -= dt) > 0);
    for (const d of this.debris) {
      const e = d.m.elements;
      d.v.y -= 22 * dt;
      p.set(e[12], e[13], e[14]).addScaledVector(d.v, dt);
      if (p.y < d.floor && d.v.y < 0 && d.v.y > -40) { p.y = d.floor; d.v.multiplyScalar(0.62); d.v.y *= -0.8; d.spin *= 0.6; }
      const small = d.life < 0.4 ? 1 - dt * 4 : 1;
      d.m.setPosition(0, 0, 0).premultiply(turn.makeRotationAxis(d.axis, d.spin * dt)).premultiply(turn.makeScale(small, small, small)).setPosition(p);
      if (!this.hides(p)) this.put(d.shape, d.m, d.color, 0.25, d.tier);
    }
  }

  /** Nearer to the camera a piece covers more. */
  private hides(at: THREE.Vector3): boolean {
    const k = this.sight?.closestPointToPointParameter(at, true) ?? 0;
    return !!this.sight && this.sight.at(k, near).distanceTo(at) < 2.5 - 1.3 * k;
  }

  end(dt: number): void {
    this.drop(dt);
    for (const { mesh, look, n } of this.all()) {
      mesh.count = n;
      mesh.visible = n > 0;
      send(n, mesh.instanceMatrix, mesh.instanceColor!, look);
    }
  }
}
const mixed = new THREE.Color(), near = new THREE.Vector3();
