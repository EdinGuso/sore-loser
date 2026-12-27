import * as THREE from 'three';
import { BLOCK, BODY } from '../sim/config.ts';
import { cardById } from '../sim/cards.ts';
import type { Player } from '../sim/match.ts';

const sphere = new THREE.SphereGeometry(1, 28, 20);
const small = new THREE.SphereGeometry(1, 12, 8);
const cone = new THREE.ConeGeometry(1, 1, 10);
const tube = new THREE.CylinderGeometry(1, 1, 1, 14);
const std = (color: THREE.ColorRepresentation, emissive = 0, rough = 0.55): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: rough, emissive: color, emissiveIntensity: emissive });
const WHITE = std(0xffffff, 0.15), BLACK = std(0x15101f), METAL = std(0x3a3450, 0.05, 0.35);

function part(parent: THREE.Object3D, geo: THREE.BufferGeometry, mat: THREE.Material, s: [number, number, number], p: [number, number, number]): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(...s);
  m.position.set(...p);
  m.castShadow = true;
  parent.add(m);
  return m;
}

/** The gun changes shape with the cards. Points along -Z. Also used as the first person gun. */
export function buildGun(cards: string[], color: string): THREE.Group {
  const g = new THREE.Group();
  const n = (id: string): number => cards.filter((c) => c === id).length;
  const width = 0.085 * Math.min(2.2, 1 + n('big') * 0.4);
  const barrels = Math.min(7, 1 + n('buck') * 2);
  const accent = std(color, 0.5);
  part(g, tube, METAL, [width * 1.5, 0.42, width * 1.5], [0, 0, 0]).rotation.x = Math.PI / 2;
  part(g, tube, accent, [width * 1.65, 0.07, width * 1.65], [0, 0, 0.12]).rotation.x = Math.PI / 2;
  for (let i = 0; i < barrels; i++) {
    const a = (i / barrels) * Math.PI * 2, r = barrels > 1 ? width * 1.3 : 0;
    const w = barrels > 1 ? width * 0.6 : width;
    part(g, tube, METAL, [w, 0.5, w], [Math.cos(a) * r, Math.sin(a) * r, -0.4]).rotation.x = Math.PI / 2;
    part(g, tube, accent, [w * 1.15, 0.05, w * 1.15], [Math.cos(a) * r, Math.sin(a) * r, -0.63]).rotation.x = Math.PI / 2;
  }
  part(g, tube, METAL, [0.05, 0.26, 0.06], [0, -0.16, 0.1]).rotation.x = 0.25;
  if (n('rapid')) part(g, tube, std(cardById('rapid').color, 0.4), [0.13, 0.09, 0.13], [0, -0.17, -0.1]).rotation.z = Math.PI / 2;
  if (n('homing')) {
    part(g, small, std(cardById('homing').color, 1.4), [0.06, 0.06, 0.06], [0, 0.24, 0]);
    part(g, tube, METAL, [0.015, 0.16, 0.015], [0, 0.15, 0]);
  }
  if (n('bounce')) for (let i = 0; i < Math.min(3, n('bounce')); i++) part(g, new THREE.TorusGeometry(width * 1.9, 0.025, 8, 18), std(cardById('bounce').color, 0.9), [1, 1, 1], [0, 0, -0.18 - i * 0.12]);
  return g;
}

export class Character {
  root = new THREE.Group();
  gun = new THREE.Group();
  muzzle = new THREE.Vector3();
  kick = 0;
  private body = new THREE.Group();
  private face = new THREE.Group();
  private extras = new THREE.Group();
  private shards = new THREE.Group();
  private feet: THREE.Mesh[] = [];
  private pupils: THREE.Mesh[] = [];
  private lids: THREE.Mesh[] = [];
  private arms: THREE.InstancedMesh;
  private skin: THREE.MeshStandardMaterial;
  private shield: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private bar = new THREE.Group();
  private barFill: THREE.Mesh;
  private dressed = '-';
  private squash = 0;
  private squashV = 0;
  private walk = 0;
  private hurtT = 0;
  private blinkT = 2;
  private lag = new THREE.Vector3();
  color: string;

  constructor(scene: THREE.Scene, color: string, showBar: boolean) {
    this.color = color;
    this.skin = std(color, 0.32, 0.5);
    part(this.body, sphere, this.skin, [0.62, 0.62, 0.62], [0, 0, 0]);
    for (const x of [-0.21, 0.21]) {
      part(this.face, sphere, WHITE, [0.17, 0.21, 0.11], [x, 0.14, -0.53]);
      this.pupils.push(part(this.face, small, BLACK, [0.075, 0.095, 0.05], [x * 0.9, 0.14, -0.625]));
      this.lids.push(part(this.face, sphere, this.skin, [0.19, 0.12, 0.13], [x, 0.31, -0.51]));
      this.feet.push(part(this.root, sphere, std(new THREE.Color(color).multiplyScalar(0.55)), [0.19, 0.12, 0.27], [x, 0.1, 0]));
    }
    part(this.face, small, BLACK, [0.1, 0.028, 0.04], [0, -0.13, -0.6]);
    this.body.add(this.face, this.extras);
    this.arms = new THREE.InstancedMesh(small, this.skin, 22);
    this.arms.castShadow = true;
    this.arms.frustumCulled = false;
    this.root.add(this.body, this.gun, this.arms, this.shards);

    this.shield = new THREE.Mesh(sphere, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { power: { value: 0 }, tint: { value: new THREE.Color(color).lerp(new THREE.Color('#a9c0ff'), 0.6) } },
      vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float power; uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){ float f = pow(1. - abs(dot(n, v)), 2.); gl_FragColor = vec4(tint * (.12 + f * 1.9) * power, 1.); }',
    }));
    this.shield.visible = false;
    this.root.add(this.shield);

    if (showBar) {
      const back = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 0.2), new THREE.MeshBasicMaterial({ color: 0x08050f }));
      this.barFill = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.11), new THREE.MeshBasicMaterial({ color }));
      this.barFill.position.z = 0.01;
      this.bar.add(back, this.barFill);
      this.root.add(this.bar);
    } else this.barFill = back0;
    scene.add(this.root);
  }

  hurt(): void { this.hurtT = 0.16; this.squashV -= 5; }
  bounce(v: number): void { this.squashV += v; }

  private dress(p: Player): void {
    const key = p.cards.join();
    if (key === this.dressed) return;
    this.dressed = key;
    this.gun.clear();
    this.gun.add(buildGun(p.cards, this.color));
    this.extras.clear();
    this.shards.clear();
    const n = (id: string): number => p.cards.filter((c) => c === id).length;
    const c = (id: string): string => cardById(id).color;
    if (n('vampire')) for (const x of [-0.08, 0.08]) part(this.face, cone, WHITE, [0.035, 0.13, 0.035], [x, -0.2, -0.6]).rotation.x = Math.PI;
    for (let i = 0; i < Math.min(9, n('boom') * 3); i++) {
      const a = (i / Math.min(9, n('boom') * 3)) * Math.PI * 2;
      const s = part(this.extras, cone, std(c('boom'), 0.5), [0.1, 0.32, 0.1], [Math.cos(a) * 0.34, 0.6, Math.sin(a) * 0.34]);
      s.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55);
    }
    if (n('tank')) part(this.extras, new THREE.TorusGeometry(0.63, 0.07, 10, 32), std(c('tank'), 0.3), [1, 1, 1], [0, -0.12, 0]).rotation.x = Math.PI / 2;
    if (n('reload')) for (const x of [-0.6, 0.6]) part(this.extras, small, std(c('reload'), 0.7), [0.13, 0.13, 0.13], [x, 0.02, 0.18]);
    const shardCount = Math.min(8, n('guard') * 2);
    for (let i = 0; i < shardCount; i++) {
      const a = (i / shardCount) * Math.PI * 2;
      const s = part(this.shards, new THREE.OctahedronGeometry(1), std(c('guard'), 1.1), [0.07, 0.2, 0.07], [Math.cos(a) * 1.05, 0, Math.sin(a) * 1.05]);
      s.castShadow = false;
    }
  }

  update(p: Player, pos: THREE.Vector3, yaw: number, pitch: number, dt: number, time: number, camera: THREE.Camera, visible: boolean): void {
    this.dress(p);
    this.root.visible = p.alive;
    if (!p.alive) return;
    const size = p.stats.size;
    this.root.position.copy(pos);
    this.root.scale.setScalar(size);
    this.root.rotation.y = yaw;

    // Squash and stretch spring
    this.squashV += (-this.squash * 260 - this.squashV * 15) * dt;
    this.squash = THREE.MathUtils.clamp(this.squash + this.squashV * dt, -0.4, 0.45);
    const air = p.grounded ? 0 : THREE.MathUtils.clamp(Math.abs(p.vel.y) * 0.009, 0, 0.18);
    const sy = 1 + this.squash + air;
    this.body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));

    // Lean into movement, bob while running
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const fwd = p.vel.x * fx + p.vel.z * fz, side = p.vel.x * -fz + p.vel.z * fx;
    const speed = Math.hypot(p.vel.x, p.vel.z);
    if (p.grounded) this.walk += speed * dt * 1.5;
    const run = p.grounded ? Math.min(1, speed / 6) : 0;
    this.body.position.y = 0.82 + Math.abs(Math.sin(this.walk)) * 0.09 * run + Math.sin(time * 2.6) * 0.018;
    this.body.rotation.set(-fwd * 0.017, 0, -side * 0.02);
    this.face.rotation.x = pitch * 0.55;
    this.feet.forEach((f, i) => {
      const ph = this.walk + i * Math.PI;
      f.position.set(i ? 0.24 : -0.24, 0.1 + Math.max(0, Math.sin(ph)) * 0.24 * run + (p.grounded ? 0 : 0.14), Math.cos(ph) * 0.3 * run * (fwd < -1 ? 1 : -1));
    });

    // Blink, and squint while blocking
    this.blinkT -= dt;
    if (this.blinkT < -0.12) this.blinkT = 1.5 + Math.random() * 3;
    const shut = this.blinkT < 0 || this.hurtT > 0;
    for (const l of this.lids) l.position.y = shut ? 0.17 : 0.33;
    for (const e of this.pupils) e.visible = !shut;

    // Gun and noodle arms
    this.kick *= Math.exp(-14 * dt);
    this.gun.rotation.set(pitch + this.kick * 0.5, 0, 0);
    this.gun.position.set(0.52, 0.86, -0.42 + this.kick * 0.24);
    this.lag.lerp(pos, 1 - Math.exp(-10 * dt));
    const sag = THREE.MathUtils.clamp((this.lag.y - pos.y) * 0.35, -0.3, 0.3);
    const by = this.body.position.y;
    this.arm(0, [0.5, by - 0.05, -0.1], [0.92, by - 0.42 + sag, 0.02], [0.54, 0.74, -0.32]);
    this.arm(11, [-0.5, by - 0.05, -0.1], [-0.55, by - 0.62 + sag, -0.75], [0.44, 0.8, -0.72]);
    this.arms.instanceMatrix.needsUpdate = true;

    this.shards.position.y = 0.85;
    this.shards.rotation.y = time * 1.6 - yaw;

    // Damage flash and shield
    this.hurtT = Math.max(0, this.hurtT - dt);
    this.skin.emissive.set(this.hurtT > 0 ? '#ffffff' : this.color);
    this.skin.emissiveIntensity = this.hurtT > 0 ? 1.1 : 0.32;
    this.shield.visible = p.blockT > 0;
    if (p.blockT > 0) {
      const f = p.blockT / BLOCK.active;
      this.shield.scale.setScalar((BODY.height / 2 + BLOCK.reach / size) * (1.08 - 0.12 * f * f));
      this.shield.position.y = BODY.height / 2;
      this.shield.material.uniforms.power.value = 0.5 + f * 0.9;
    }

    this.muzzle.set(0, 0, -0.7).applyEuler(this.gun.rotation).add(this.gun.position);
    this.root.updateMatrixWorld();
    this.root.localToWorld(this.muzzle);

    if (this.bar.parent) {
      const f = Math.max(0.001, p.hp / p.stats.maxHp);
      this.bar.position.y = 1.85;
      this.bar.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw).multiply(camera.quaternion);
      this.barFill.scale.x = f;
      this.barFill.position.x = -0.62 * (1 - f);
    }
    // Hidden in first person, but the shield stays visible.
    this.body.visible = this.gun.visible = this.arms.visible = this.shards.visible = visible;
    for (const f of this.feet) f.visible = visible;
  }

  private arm(offset: number, a: number[], b: number[], c: number[]): void {
    for (let i = 0; i < 11; i++) {
      const t = i / 10, u = 1 - t;
      const at = (k: number): number => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k];
      const r = i === 10 ? 0.12 : 0.066;
      tmp.makeScale(r, r, r).setPosition(at(0), at(1), at(2));
      this.arms.setMatrixAt(offset + i, tmp);
    }
  }
}
const tmp = new THREE.Matrix4();
const back0 = new THREE.Mesh();
