import * as THREE from 'three';

const SHAPES = {
  orb: () => new THREE.SphereGeometry(1, 28, 20),
  ball: () => new THREE.SphereGeometry(1, 12, 8),
  half: () => new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  cone: () => new THREE.ConeGeometry(1, 1, 10),
  tube: () => new THREE.CylinderGeometry(1, 1, 1, 14),
  box: () => new THREE.BoxGeometry(1, 1, 1),
  ring: () => new THREE.TorusGeometry(1, 0.1, 8, 28),
  gem: () => new THREE.OctahedronGeometry(1),
} satisfies Record<string, () => THREE.BufferGeometry>;
export type Shape = keyof typeof SHAPES;
const ROOM: Record<Shape, number> = { orb: 64, ball: 2600, half: 200, cone: 1400, tube: 900, box: 1600, ring: 700, gem: 700 };

/** How a piece shines. tier: 0 dull, 1 shiny, 2 pulses, 3 golden with a slow rainbow. fade: 1 solid, 0 gone. */
export interface Finish { glow: number; tier: number; fade: number }

/** One part of a character. It has no picture of its own: Crowd draws everything of the same shape in one go. */
export class Piece extends THREE.Object3D {
  readonly shape: Shape;
  color: THREE.Color;
  glow = 0;
  tier = 0;
  fade = 1;
  /** When it was put on. It drops in and bounces. */
  born = -9;
  constructor(shape: Shape, color: THREE.ColorRepresentation) {
    super();
    this.shape = shape;
    this.color = new THREE.Color(color);
  }
}

interface Batch { mesh: THREE.InstancedMesh; look: THREE.InstancedBufferAttribute; n: number }
interface Debris { shape: Shape; m: THREE.Matrix4; color: THREE.Color; tier: number; v: THREE.Vector3; axis: THREE.Vector3; spin: number; life: number; floor: number }
const DROP = 0.35, SETTLE = 0.9; // seconds until a new part has landed, and until it rests
const tmp = new THREE.Matrix4(), turn = new THREE.Matrix4(), p = new THREE.Vector3();

/** Draws all parts of all characters with one call per shape, whatever people wear. */
export class Crowd {
  /** For people who are sensitive to it: nothing pulses, and less flies around. */
  calm = false;
  private batches = {} as Record<Shape, Batch>;
  private debris: Debris[] = [];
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
    for (const [shape, make] of Object.entries(SHAPES) as [Shape, () => THREE.BufferGeometry][]) {
      const geo = make(), room = ROOM[shape], look = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
      geo.setAttribute('look', look);
      const mesh = new THREE.InstancedMesh(geo, material, room);
      mesh.setColorAt(0, new THREE.Color());
      mesh.castShadow = true;
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      this.batches[shape] = { mesh, look, n: 0 };
    }
  }

  begin(time: number): void {
    this.clock.value = this.calm ? 0 : time;
    for (const b of Object.values(this.batches)) b.n = 0;
  }

  /** One shape at a place in the world. */
  put(shape: Shape, m: THREE.Matrix4, color: THREE.Color, glow = 0, tier = 0, fade = 1): void {
    const b = this.batches[shape], i = b.n;
    if (i >= b.mesh.instanceMatrix.count) return;
    b.n++;
    m.toArray(b.mesh.instanceMatrix.array, i * 16);
    color.toArray(b.mesh.instanceColor!.array, i * 3);
    b.look.setXYZW(i, glow, tier, fade, m.elements[12]);
  }

  /** Everything that hangs on this root, whose places in the world have to be up to date. tint and fade: for ghosts. */
  draw(root: THREE.Object3D, time: number, fade = 1, tint: THREE.Color | null = null): void {
    root.traverseVisible((o) => {
      if (!(o instanceof Piece)) return;
      let m = o.matrixWorld;
      const age = time - o.born;
      if (age < SETTLE) {
        if (age < 0) return;
        const fall = Math.max(0, 1 - age / DROP), rest = Math.max(0, age - DROP) / (SETTLE - DROP);
        const size = age < DROP ? 1.5 : 1 + Math.sin(rest * 14) * 0.45 * (1 - rest) ** 2;
        m = tmp.copy(m).multiply(turn.makeScale(size, size, size));
        m.elements[13] += fall * fall * 2.2;
      }
      this.put(o.shape, m, tint ? mixed.copy(o.color).lerp(tint, 0.65) : o.color, tint ? o.glow + 0.35 : o.glow, o.tier, o.fade * fade);
    });
  }

  /** Everything a player wore flies off. floor: where it lands. */
  scatter(root: THREE.Object3D, from: THREE.Vector3, floor: number, wild: number): void {
    root.traverseVisible((o) => {
      if (!(o instanceof Piece) || this.debris.length > (this.calm ? 100 : 320)) return;
      p.setFromMatrixPosition(o.matrixWorld);
      const v = p.clone().sub(from).normalize().multiplyScalar(3 + Math.random() * 5 * (1 + wild));
      v.y = 4 + Math.random() * 7 * (1 + wild * 0.5);
      v.x += Math.random() * 4 - 2; v.z += Math.random() * 4 - 2;
      this.debris.push({
        shape: o.shape, m: o.matrixWorld.clone(), color: o.color.clone(), tier: o.tier, v, floor, life: 1.8 + Math.random() * 0.8,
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
      this.put(d.shape, d.m, d.color, 0.25, d.tier);
    }
  }

  end(dt: number): void {
    this.drop(dt);
    for (const { mesh, look, n } of Object.values(this.batches)) {
      mesh.count = n;
      mesh.visible = n > 0;
      if (!n) continue;
      for (const a of [mesh.instanceMatrix, mesh.instanceColor!, look]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
}
const mixed = new THREE.Color();
