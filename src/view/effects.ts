import * as THREE from 'three';
import type { V3 } from '../sim/math.ts';

const MAX = 3000;
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3();
const col = new THREE.Color();

interface Particle { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; g: number }

/** Particles, blast spheres, flashes and screen shake. Everything is pooled. */
export class Effects {
  trauma = 0;
  private parts: Particle[] = Array.from({ length: MAX }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 0, g: 0 }));
  private next = 0;
  private mesh: THREE.InstancedMesh;
  private waves: { mesh: THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial>; t: number; dur: number; r: number }[] = [];
  private lights: { light: THREE.PointLight; t: number; power: number }[] = [];

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m4.makeScale(0, 0, 0);
    for (let i = 0; i < MAX; i++) { this.mesh.setMatrixAt(i, m4); this.mesh.setColorAt(i, col.set(0xffffff)); }
    scene.add(this.mesh);
    const geo = new THREE.SphereGeometry(1, 24, 16);
    for (let i = 0; i < 14; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
      mesh.visible = false;
      scene.add(mesh);
      this.waves.push({ mesh, t: 1, dur: 1, r: 1 });
    }
    for (let i = 0; i < 2; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 16, 1.6);
      scene.add(light);
      this.lights.push({ light, t: 1, power: 0 });
    }
  }

  emit(p: V3, v: V3, life: number, size: number, color: THREE.ColorRepresentation, glow = 1, g = 0): void {
    const i = this.next;
    this.next = (i + 1) % MAX;
    const a = this.parts[i];
    a.x = p.x; a.y = p.y; a.z = p.z; a.vx = v.x; a.vy = v.y; a.vz = v.z;
    a.life = a.max = life; a.size = size; a.g = g;
    this.mesh.setColorAt(i, col.set(color).multiplyScalar(glow));
    this.mesh.instanceColor!.needsUpdate = true;
  }

  burst(p: V3, n: number, speed: number, size: number, color: THREE.ColorRepresentation, o: { dir?: V3; glow?: number; life?: number; g?: number } = {}): void {
    const { dir, glow = 1.6, life = 0.5, g = 14 } = o;
    for (let i = 0; i < n; i++) {
      const u = Math.random() * 2 - 1, a = Math.random() * 6.283, s = Math.sqrt(1 - u * u), k = speed * (0.3 + Math.random() * 0.7);
      const v = { x: Math.cos(a) * s * k, y: u * k, z: Math.sin(a) * s * k };
      if (dir) { v.x += dir.x * speed * 0.8; v.y += dir.y * speed * 0.8; v.z += dir.z * speed * 0.8; }
      this.emit(p, v, life * (0.5 + Math.random() * 0.7), size * (0.5 + Math.random() * 0.8), color, glow, g);
    }
  }

  wave(p: V3, r: number, dur: number, color: THREE.ColorRepresentation): void {
    const w = this.waves.reduce((a, b) => (b.t / b.dur > a.t / a.dur ? b : a));
    w.t = 0; w.dur = dur; w.r = r;
    w.mesh.position.set(p.x, p.y, p.z);
    w.mesh.material.color.set(color);
    w.mesh.visible = true;
  }

  flash(p: V3, power: number, color: THREE.ColorRepresentation): void {
    const l = this.lights.reduce((a, b) => (b.t > a.t ? b : a));
    l.t = 0; l.power = power;
    l.light.position.set(p.x, p.y, p.z);
    l.light.color.set(color);
  }

  shake(amount: number): void { this.trauma = Math.min(1, this.trauma + amount); }

  update(dt: number, realDt: number): void {
    for (let i = 0; i < MAX; i++) {
      const a = this.parts[i];
      if (a.life <= 0) continue;
      a.life -= dt;
      a.vy -= a.g * dt;
      a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt;
      const s = a.life <= 0 ? 0 : a.size * Math.sqrt(a.life / a.max);
      this.mesh.setMatrixAt(i, m4.compose(pos.set(a.x, a.y, a.z), q, scl.setScalar(s)));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const w of this.waves) {
      if (!w.mesh.visible) continue;
      w.t += dt;
      const f = w.t / w.dur;
      if (f >= 1) { w.mesh.visible = false; continue; }
      w.mesh.scale.setScalar(w.r * (0.25 + 0.75 * (1 - (1 - f) ** 3)));
      w.mesh.material.opacity = (1 - f) ** 1.5 * 0.7;
    }
    for (const l of this.lights) {
      l.t += dt * 7;
      l.light.intensity = l.power * Math.max(0, 1 - l.t);
    }
    this.trauma = Math.max(0, this.trauma - realDt * 1.8);
  }
}
