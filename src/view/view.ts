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
import { Tags } from './tags.ts';
import { World } from './world.ts';

/** Own team and other team, as seen from this screen. */
export const COLORS = ['#ff8a3c', '#3cc4ff'];
const plain = (a: THREE.Vector3): V3 => v3(a.x, a.y, a.z);
const PODIUM_Y = 26; // above everything else
const MAX_PIXELS = 2e6; // upper limit for the drawn resolution

export class View {
  camera = new THREE.PerspectiveCamera(75, 1, 0.05, 400);
  fx: Effects;
  world: World;
  chars: Character[] = []; // by the number of the player
  tags = new Tags();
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
  private spots: THREE.Vector3[] = []; // where the feet of the players are drawn
  private teams: number[] = [];
  /** Which player is sitting at this screen. */
  me = 0;
  /** The player the camera follows: me, or a teammate once I am out of a team fight. */
  watch = 0;
  private outT = 0; // seconds since I am out
  private camYaw = 0;
  private camPitch = 0;
  private ring: THREE.Mesh; // under my feet in team matches
  /** Added to the drawn position of each player, to hide small network corrections. */
  offset: V3[] = [];
  private podium: { mesh: THREE.Group; winner: number } | null = null; // on the end screen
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
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.84, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.scene.add(this.ring);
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

  /** Puts the players of a new match on screen. */
  setup(m: Match, me: number, names: string[]): void {
    this.me = this.watch = me;
    this.teams = m.players.map((p) => p.team);
    for (const c of this.chars) c.dispose();
    this.podium?.mesh.removeFromParent();
    this.podium = null;
    const duel = m.players.length === 2;
    // In team matches the names carry the health of teammates, and that of opponents stays unknown.
    this.chars = m.players.map((p) => new Character(this.scene, this.color(p.id), duel && p.id !== me, duel ? null : p.id));
    this.spots = m.players.map(() => new THREE.Vector3());
    this.offset = m.players.map(() => v3());
    this.tags.setup(m, me, names);
    this.world.build(m.arenaIndex);
  }

  /** Shows everybody side by side with all their cards, the winners in front. Until the next match. */
  showPodium(m: Match, winner: number): void {
    const mesh = new THREE.Group(), most = this.mostInTeam;
    for (const c of this.chars) c.bar.visible = false;
    for (const [i, w, color] of [[0, most * 2.7 + 2, COLORS[winner === this.teams[this.me] ? 0 : 1]], [1, most * 2.7 + 5, '#4a3490']] as const) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(w, 0.5, 2.4), new THREE.MeshStandardMaterial({ color, roughness: 0.6, emissive: color, emissiveIntensity: 0.25 }));
      step.position.set(0, PODIUM_Y - 0.25 + i * 0.9, -i * 2.4);
      step.receiveShadow = true;
      mesh.add(step);
    }
    this.scene.add(mesh);
    this.podium = { mesh, winner };
    this.fx.trauma = 0;
  }

  private get mostInTeam(): number { return Math.max(...[0, 1].map((t) => this.teams.filter((x) => x === t).length)); }

  private renderPodium(m: Match, winner: number, dt: number, time: number): void {
    const { camera } = this, most = this.mostInTeam, away = 3.9 + most * 1.25;
    camera.position.set(Math.sin(time * 0.4) * 1.2, PODIUM_Y + 1.6 + most * 0.2, away);
    // The lower half of the screen belongs to the numbers.
    camera.lookAt(0, PODIUM_Y + 0.55 - most * 0.45, -1.2);
    camera.updateMatrixWorld();
    for (const p of m.players) {
      const won = p.team === winner, team = m.players.filter((q) => q.team === p.team), place = team.indexOf(p) - (team.length - 1) / 2;
      const hop = won && !this.fx.calm ? Math.abs(Math.sin(time * 5 + p.id * 1.3)) * 0.55 : 0;
      const spot = this.spots[p.id].set(place * 2.6 + (won ? -0.65 : 0.85), PODIUM_Y + (won ? hop : 0.9), won ? 0 : -2.3);
      const stands: Player = { ...p, alive: true, grounded: hop < 0.05, vel: v3(), blockT: 0, reloadT: 0 };
      this.chars[p.id].update(stands, spot, Math.PI + Math.atan2(camera.position.x - spot.x, camera.position.z - spot.z) * 0.8, won ? 0.1 : -0.45, dt, time, camera, true);
    }
  }

  startFight(m: Match): void {
    this.world.build(m.arenaIndex);
    this.trails.clear();
    this.watch = this.me;
    this.yaw = m.players[this.me].yaw;
    this.pitch = -0.08;
  }

  /** Own team is orange on every screen, the other team is blue. */
  color(id: number): string { return COLORS[this.teams[id] === this.teams[this.me] ? 0 : 1]; }

  /** Watches the next living teammate, or with -1 the one before. */
  watchNext(m: Match, by: number): void {
    const mates = m.players.filter((p) => p.alive && p.id !== this.me && p.team === this.teams[this.me]);
    if (!mates.length) return;
    const now = mates.findIndex((p) => p.id === this.watch);
    this.watch = mates[now < 0 ? 0 : (now + by + mates.length) % mates.length].id;
  }

  /** After a moment at the place where I went down, the camera follows a teammate. */
  private follow(m: Match, dt: number): void {
    if (m.players[this.me].alive) { this.watch = this.me; this.outT = 0; return; }
    this.outT += dt;
    if (this.outT > 1.2 && !m.players[this.watch].alive) this.watchNext(m, 1);
  }

  /** World point under the crosshair. Bullets fly from the player to this point. */
  aimPoint(m: Match): V3 {
    const dir = plain(this.aimDir);
    const o = plain(this.camera.position);
    // Start the ray level with the player, so things between camera and player are ignored.
    const p = this.spots[this.me];
    const skip = Math.max(0, (p.x - o.x) * dir.x + (p.y + 1 - o.y) * dir.y + (p.z - o.z) * dir.z) + 0.4;
    const from = v3(o.x + dir.x * skip, o.y + dir.y * skip, o.z + dir.z * skip);
    const reach = 90, d = v3(dir.x * reach, dir.y * reach, dir.z * reach);
    let t = segBoxes(from, d, m.boxes)?.t ?? 1;
    for (const foe of m.players) {
      if (!foe.alive || !m.canHit(this.me, foe)) continue;
      const f = this.spots[foe.id], r = BODY.height * foe.stats.size * 0.5, h = segSphere(from, d, v3(f.x, f.y + r, f.z), r);
      if (h >= 0 && h < t) t = h;
    }
    return v3(from.x + d.x * t, from.y + d.y * t, from.z + d.z * t);
  }

  private placeCamera(m: Match, p: Player, dt: number, time: number, menu: boolean): void {
    const cam = this.camera;
    if (menu) {
      const r = this.world.arena.radius + 6;
      cam.position.set(Math.cos(time * 0.09) * r, r * 0.48, Math.sin(time * 0.09) * r);
      cam.lookAt(0, 0.5, 0);
      return;
    }
    const inside = this.firstPerson && this.watch === this.me ? 1 : 0;
    this.viewMix += (inside - this.viewMix) * (1 - Math.exp(-14 * dt));
    if (Math.abs(this.viewMix - inside) < 0.01) this.viewMix = inside;
    if (this.watch === this.me) { this.camYaw = this.yaw; this.camPitch = this.pitch; }
    else {
      const k = 1 - Math.exp(-7 * dt), turn = p.yaw - this.camYaw;
      this.camYaw += (turn - Math.round(turn / (2 * Math.PI)) * 2 * Math.PI) * k; // the short way round
      this.camPitch += (p.pitch - this.camPitch) * k;
    }
    const size = p.stats.size, tp = 1 - this.viewMix;
    cam.rotation.set(this.camPitch, this.camYaw, 0, 'YXZ');
    const pivot = this.spots[p.id].clone();
    pivot.y += BODY.height * size * 0.68 + 0.55 * tp;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(cam.quaternion);
    const boxes = m.boxes;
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
    if (this.podium) {
      this.renderPodium(m, this.podium.winner, realDt, performance.now() / 1000);
      this.ring.visible = this.fpGun.visible = false;
      this.bullets.count = 0;
      this.world.update(performance.now() / 1000, this.fx.detail);
      this.fx.update(realDt, realDt);
      this.composer.render(realDt);
      return;
    }
    const mine = m.players[this.me], teams = m.players.length > 2;
    for (const p of m.players) {
      const o = this.offset[p.id];
      this.spots[p.id].set(p.prev.x + (p.pos.x - p.prev.x) * alpha + o.x, p.prev.y + (p.pos.y - p.prev.y) * alpha + o.y, p.prev.z + (p.pos.z - p.prev.z) * alpha + o.z);
    }
    if (teams) this.follow(m, realDt);
    this.placeCamera(m, m.players[this.watch], realDt, time, menu);
    this.camera.updateMatrixWorld();

    for (const p of m.players) {
      const spot = this.spots[p.id], own = p.id === this.me && !menu;
      const hide = !menu && (p.id === this.watch ? this.viewMix > 0.75 || this.camDist < 1.3
        // A teammate right in front of the camera would cover everything.
        : p.team === mine.team && this.camera.position.distanceTo(spot) < 2);
      this.chars[p.id].update(p, spot, own ? this.yaw : p.yaw, own ? this.pitch : p.pitch, dt, time, this.camera, !hide);
    }
    this.ring.visible = teams && !menu && mine.alive && this.viewMix < 0.5;
    this.ring.position.copy(this.spots[this.me]);
    this.ring.position.y += 0.04;
    this.ring.scale.setScalar(mine.stats.size);
    this.tags.update(m, this.me, this.watch, this.spots, this.camera, realDt);
    this.world.arena.follow(Math.max(0, m.clock - 1 + alpha), m.panes);
    for (const p of this.world.arena.kicks) this.fx.clank(p, this.world.hues()[0]);
    for (const p of this.world.arena.wakes) this.fx.wake(p, this.world.hues()[0]);
    this.world.setField(m.fieldY, m.overtime >= 0);
    this.updateFpGun(mine, menu, dt, time);
    this.updateBullets(m, alpha);
    this.world.update(time, this.fx.detail);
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
    const char = this.chars[p.id], { kick } = char;
    this.fpGun.position.set(0.27 + Math.sin(time * 9) * 0.012 * run, -0.23 - Math.abs(Math.cos(time * 9)) * 0.016 * run - (p.reloadT > 0 ? 0.14 : 0), -0.6 + kick * 0.08);
    const tilt = p.reloadT > 0 ? -0.6 : 0;
    this.fpGun.rotation.x += (tilt + kick * 0.3 - this.fpGun.rotation.x) * (1 - Math.exp(-20 * dt));
    this.fpGun.updateMatrixWorld();
    char.muzzle.set(0, 0, -0.65).applyMatrix4(this.fpGun.matrixWorld);
  }

  private updateBullets(m: Match, alpha: number): void {
    const mat = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), vel = new THREE.Vector3();
    const fwd = new THREE.Vector3(0, 0, 1), size = new THREE.Vector3();
    const white = new THREE.Color('#ffffff'), colors = this.chars.map((c) => new THREE.Color(c.color));
    // Shots of teammates are darker, so that the own ones and the dangerous ones stand out.
    const dim = this.chars.map((_, id) => (id !== this.me && this.teams[id] === this.teams[this.me] ? 0.6 : 1));
    const bright = colors.map((c, id) => c.clone().lerp(white, 0.45).multiplyScalar(2 * dim[id]));
    const alive = new Set<number>();
    let n = 0;
    for (const b of m.bullets) {
      if (n >= MAX_BULLETS) break;
      alive.add(b.id);
      pos.set(b.prev.x + (b.pos.x - b.prev.x) * alpha, b.prev.y + (b.pos.y - b.prev.y) * alpha, b.prev.z + (b.pos.z - b.prev.z) * alpha);
      // Bullets start at the player's eye. For the first metres, draw them coming from the gun instead.
      const age = GUN.bulletLife - b.life;
      if (age < 0.12) pos.lerp(this.chars[b.owner].muzzle, Math.max(0, 1 - age / 0.12) * 0.8);
      vel.set(b.vel.x, b.vel.y, b.vel.z).normalize();
      q.setFromUnitVectors(fwd, vel);
      mat.compose(pos, q, size.set(b.size, b.size, b.size * 2));
      this.bullets.setMatrixAt(n, mat);
      this.bullets.setColorAt(n, bright[b.owner]);
      n++;
      const last = this.trails.get(b.id);
      if (last) {
        const d = last.distanceTo(pos), step = Math.max(0.28, b.size * 0.9);
        const count = Math.min(8, Math.floor(d / step));
        this.fx.trail(last, pos, count, b.size, colors[b.owner]);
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
