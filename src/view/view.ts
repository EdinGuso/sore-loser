import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { BODY, GUN } from '../sim/config.ts';
import { segBoxes, segSphere, v3 } from '../sim/math.ts';
import type { V3 } from '../sim/math.ts';
import { MAX_BULLETS } from '../sim/match.ts';
import type { Match, Player } from '../sim/match.ts';
import { buildGun, Character } from './character.ts';
import { Effects } from './effects.ts';
import { World } from './world.ts';

export const COLORS = ['#ff8a3c', '#3cc4ff'];
const plain = (a: THREE.Vector3): V3 => v3(a.x, a.y, a.z);
const MAX_PIXELS = 2e6; // upper limit for the drawn resolution

export class View {
  camera = new THREE.PerspectiveCamera(75, 1, 0.05, 400);
  fx: Effects;
  world: World;
  chars: [Character, Character];
  firstPerson = false;
  yaw = 0;
  pitch = 0;
  /** Lowered automatically when the frame rate stays low. */
  quality = 1;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  bloom: UnrealBloomPass;
  private scene = new THREE.Scene();
  private bullets: THREE.InstancedMesh;
  private trails = new Map<number, THREE.Vector3>();
  private fpGun = new THREE.Group();
  private fpKey = '-';
  private camDist = 5;
  private aimDir = new THREE.Vector3(0, 0, -1); // where the camera looks without screen shake, which must not move shots
  private viewMix = 0; // 0 third person, 1 first person
  private spots: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()];
  /** Which player is sitting at this screen. Always drawn as the orange one. */
  me: 0 | 1 = 0;
  /** Added to the drawn position of each player, to hide small network corrections. */
  offset: [V3, V3] = [v3(), v3()];
  private slow = 0;
  private smooth = 0;
  private sinceRaise = 99;
  private ceiling = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.world = new World(this.scene);
    this.fx = new Effects(this.scene);
    this.chars = [new Character(this.scene, COLORS[0], false), new Character(this.scene, COLORS[1], true)];
    this.bullets = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial(), MAX_BULLETS);
    this.bullets.frustumCulled = false;
    this.bullets.setColorAt(0, new THREE.Color());
    this.bullets.count = 0;
    this.scene.add(this.bullets, this.camera);
    this.fpGun.scale.setScalar(0.4);
    this.camera.add(this.fpGun);

    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.55, 0.9);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.composer.addPass(new FXAAPass()); // much cheaper than MSAA on integrated graphics
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize(): void {
    const w = innerWidth || 1, h = innerHeight || 1, full = Math.min(devicePixelRatio, Math.sqrt(MAX_PIXELS / (w * h)));
    const r = full * this.quality;
    this.renderer.setPixelRatio(r);
    this.renderer.setSize(w, h, false);
    this.composer.setPixelRatio(r);
    this.composer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  /** Lowers the resolution when frames are slow for two seconds and raises it again when there is room. */
  watchSpeed(frame: number): void {
    this.sinceRaise += frame;
    const bad = frame > 1 / 50;
    this.slow = bad ? this.slow + frame : Math.max(0, this.slow - frame * 2);
    this.smooth = bad ? Math.max(0, this.smooth - frame * 4) : this.smooth + frame;
    if (this.slow > 2 && this.quality > 0.45) {
      // A raise that went wrong right away is not tried again.
      if (this.sinceRaise < 8) this.ceiling = this.quality - 0.1;
      this.setQuality(this.quality - 0.1);
    } else if (this.smooth > 6 && this.quality + 0.1 <= this.ceiling + 1e-6) {
      this.sinceRaise = 0;
      this.setQuality(this.quality + 0.1);
    }
  }

  private setQuality(q: number): void {
    this.quality = q;
    this.slow = this.smooth = 0;
    this.resize();
  }

  startRound(m: Match): void {
    this.world.build(m.arenaIndex);
    this.trails.clear();
    this.yaw = m.players[this.me].yaw;
    this.pitch = -0.08;
  }

  /** Place of a player in the picture lists: 0 is me, 1 is the opponent. */
  slot(id: 0 | 1): 0 | 1 { return id === this.me ? 0 : 1; }

  /** World point under the crosshair. Bullets fly from the player to this point. */
  aimPoint(m: Match): V3 {
    const dir = plain(this.aimDir);
    const o = plain(this.camera.position);
    // Start the ray level with the player, so things between camera and player are ignored.
    const p = this.spots[0];
    const skip = Math.max(0, (p.x - o.x) * dir.x + (p.y + 1 - o.y) * dir.y + (p.z - o.z) * dir.z) + 0.4;
    const from = v3(o.x + dir.x * skip, o.y + dir.y * skip, o.z + dir.z * skip);
    const reach = 90, d = v3(dir.x * reach, dir.y * reach, dir.z * reach);
    let t = segBoxes(from, d, m.arena.boxes)?.t ?? 1;
    const foe = m.players[1 - this.me], f = this.spots[1], r = BODY.height * foe.stats.size * 0.5;
    if (foe.alive) {
      const h = segSphere(from, d, v3(f.x, f.y + r, f.z), r);
      if (h >= 0 && h < t) t = h;
    }
    return v3(from.x + d.x * t, from.y + d.y * t, from.z + d.z * t);
  }

  private placeCamera(m: Match, p: Player, dt: number, time: number, menu: boolean): void {
    const cam = this.camera;
    if (menu) {
      cam.position.set(Math.cos(time * 0.09) * 27, 13, Math.sin(time * 0.09) * 27);
      cam.lookAt(0, 0.5, 0);
      return;
    }
    this.viewMix += ((this.firstPerson ? 1 : 0) - this.viewMix) * (1 - Math.exp(-14 * dt));
    if (Math.abs(this.viewMix - (this.firstPerson ? 1 : 0)) < 0.01) this.viewMix = this.firstPerson ? 1 : 0;
    const size = p.stats.size, tp = 1 - this.viewMix;
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
    const pivot = this.spots[0].clone();
    pivot.y += BODY.height * size * 0.68 + 0.55 * tp;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(cam.quaternion);
    const boxes = m.arena.boxes;
    const reach = (from: THREE.Vector3, dir: THREE.Vector3, l: number): number => {
      const d = dir.clone().multiplyScalar(l);
      const h = segBoxes(plain(from), plain(d), boxes, 0.25);
      return h ? h.t * l : l;
    };
    pivot.addScaledVector(right, reach(pivot, right, 0.95 * size * tp));
    const want = reach(pivot, back, (4.4 + size * 0.6) * tp);
    // Snap in when something is in the way, ease back out.
    this.camDist = want < this.camDist ? want : this.camDist + (want - this.camDist) * (1 - Math.exp(-7 * dt));
    cam.position.copy(pivot).addScaledVector(back, Math.max(0, this.camDist - 0.05));

    this.aimDir.copy(back).negate();
    const s = this.fx.trauma ** 2;
    cam.rotation.x += Math.sin(time * 71) * 0.035 * s;
    cam.rotation.y += Math.sin(time * 83 + 1) * 0.035 * s;
    cam.rotation.z = Math.sin(time * 67 + 2) * 0.05 * s;
    const fov = 75 + 8 * this.viewMix;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  /** alpha: how far the picture is between the last two game steps. dt follows slow motion, realDt does not. */
  render(m: Match, alpha: number, dt: number, realDt: number, time: number, menu: boolean): void {
    const mine = m.players[this.me];
    for (const p of m.players) {
      const o = this.offset[p.id];
      this.spots[this.slot(p.id)].set(p.prev.x + (p.pos.x - p.prev.x) * alpha + o.x, p.prev.y + (p.pos.y - p.prev.y) * alpha + o.y, p.prev.z + (p.pos.z - p.prev.z) * alpha + o.z);
    }
    this.placeCamera(m, mine, realDt, time, menu);
    this.camera.updateMatrixWorld();

    for (const p of m.players) {
      const i = this.slot(p.id), own = i === 0 && !menu;
      const near = own && (this.viewMix > 0.75 || this.camDist < 1.3);
      this.chars[i].update(p, this.spots[i], own ? this.yaw : p.yaw, own ? this.pitch : p.pitch, dt, time, this.camera, !near);
    }
    this.updateFpGun(mine, menu, dt, time);
    this.updateBullets(m, alpha);
    this.world.update(time);
    this.fx.update(dt, realDt);
    this.composer.render(realDt);
  }

  private updateFpGun(p: Player, menu: boolean, dt: number, time: number): void {
    const show = !menu && p.alive && this.viewMix > 0.75;
    this.fpGun.visible = show;
    if (!show) return;
    const key = p.cards.join();
    if (key !== this.fpKey) {
      this.fpKey = key;
      this.fpGun.clear();
      this.fpGun.add(buildGun(p.cards, COLORS[0]));
    }
    const run = p.grounded ? Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 9) : 0;
    const kick = this.chars[0].kick;
    this.fpGun.position.set(0.27 + Math.sin(time * 9) * 0.012 * run, -0.23 - Math.abs(Math.cos(time * 9)) * 0.016 * run - (p.reloadT > 0 ? 0.14 : 0), -0.6 + kick * 0.08);
    const tilt = p.reloadT > 0 ? -0.6 : 0;
    this.fpGun.rotation.x += (tilt + kick * 0.3 - this.fpGun.rotation.x) * (1 - Math.exp(-20 * dt));
    this.fpGun.updateMatrixWorld();
    this.chars[0].muzzle.set(0, 0, -0.65).applyMatrix4(this.fpGun.matrixWorld);
  }

  private updateBullets(m: Match, alpha: number): void {
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), vel = new THREE.Vector3();
    const fwd = new THREE.Vector3(0, 0, 1), size = new THREE.Vector3();
    const colors = COLORS.map((c) => new THREE.Color(c)), bright = colors.map((c) => c.clone().lerp(new THREE.Color('#ffffff'), 0.45).multiplyScalar(2));
    const alive = new Set<number>();
    let n = 0;
    for (const b of m.bullets) {
      if (n >= MAX_BULLETS) break;
      alive.add(b.id);
      pos.set(b.prev.x + (b.pos.x - b.prev.x) * alpha, b.prev.y + (b.pos.y - b.prev.y) * alpha, b.prev.z + (b.pos.z - b.prev.z) * alpha);
      // Bullets start at the player's eye. For the first metres, draw them coming from the gun instead.
      const age = GUN.bulletLife - b.life;
      if (age < 0.12) pos.lerp(this.chars[this.slot(b.owner)].muzzle, Math.max(0, 1 - age / 0.12) * 0.8);
      vel.set(b.vel.x, b.vel.y, b.vel.z).normalize();
      q.setFromUnitVectors(fwd, vel);
      mat.compose(pos, q, size.set(b.size, b.size, b.size * 2));
      this.bullets.setMatrixAt(n, mat);
      this.bullets.setColorAt(n, bright[this.slot(b.owner)]);
      n++;
      const last = this.trails.get(b.id);
      if (last) {
        const d = last.distanceTo(pos), step = Math.max(0.28, b.size * 0.9);
        const count = Math.min(8, Math.floor(d / step));
        for (let i = 1; i <= count; i++) this.fx.emit(last.clone().lerp(pos, i / count), { x: 0, y: 0, z: 0 }, 0.2, b.size * 0.8, colors[this.slot(b.owner)], 1.1);
        if (count) last.copy(pos);
      } else this.trails.set(b.id, pos.clone());
    }
    for (const id of this.trails.keys()) if (!alive.has(id)) this.trails.delete(id);
    this.bullets.count = n;
    if (n) for (const a of [this.bullets.instanceMatrix, this.bullets.instanceColor!]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize); // only what is used goes to the graphics card
      a.needsUpdate = true;
    }
  }

  get drawCalls(): number { return this.renderer.info.render.calls; }
}
