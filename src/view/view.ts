import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import type { Arena } from '../sim/arenas.ts';
import type { CardId } from '../sim/cards.ts';
import { BODY, DT, POWER, ROUND } from '../sim/config.ts';
import { segBoxes, segSphere, v3 } from '../sim/math.ts';
import type { V3 } from '../sim/math.ts';
import { MODE } from '../sim/match.ts';
import type { Match, Player } from '../sim/match.ts';
import { noFx } from '../sim/powers.ts';
import { Cat } from './cat.ts';
import { Character, outfit } from './character.ts';
import { Crowd } from './crowd.ts';
import { Dolls, hidden } from './dolls.ts';
import { Effects } from './effects.ts';
import { bend, covers, lookout, pullOf } from './flight.ts';
import type { Now, Wearer } from './looks.ts';
import { Shots, styleOf } from './shots.ts';
import { $ } from './hud.ts';
import { Sheets } from './sheets.ts';
import { Tags } from './tags.ts';
import { World } from './world.ts';

/** Own team and other team, as seen from this screen. */
export const COLORS = ['#ff8a3c', '#3cc4ff'];
const plain = (a: THREE.Vector3): V3 => v3(a.x, a.y, a.z);
const PODIUM_Y = 26; // above everything else
const PARADE = 1.9; // seconds
const FLIGHT = 1.3; // seconds from the picture from above down to the player
const LANDING = 0.45; // seconds of the flight before the camera begins to circle around a character with new cards
const smooth = (t: number): number => t * t * (3 - 2 * t);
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
  crowd: Crowd;
  shots: Shots;
  private dolls = new Dolls();
  private sheets = new Sheets(this.scene);
  readonly cat: Cat;
  private worn: string[] = []; // the cards that are on the characters now
  private dealt = ''; // the cards of everybody when these were worked out
  private cards: CardId[][] = [];
  private paradeT = 0; // while the camera flies around a character with a new card
  private lastSpot = new THREE.Vector3();
  private jumped = new THREE.Vector3(); // what is left of a sudden change of place
  private tourT = 0; // seconds since the arena is shown, evenly also for a guest
  private air = 0; // 1 while the camera shows the arena from above, 0 when it is with the player
  private pull: V3 | null | undefined; // bends the way down. null: there is none, undefined: not worked out yet
  private eye = new THREE.Vector3(); // where the camera belongs, also while it is still in the air
  private fpGun = new THREE.Group();
  private fpWear: Wearer | null = null;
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
    this.cat = new Cat(this.scene);
    this.fx = new Effects(this.scene);
    this.ring = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.84, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
    this.ring.rotation.x = -Math.PI / 2;
    this.scene.add(this.ring);
    this.crowd = new Crowd(this.scene);
    this.shots = new Shots(this.scene, this.crowd, this.fx);
    this.scene.add(this.camera);

    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.5, 0.55, 0.9);
    // The glow is blurred anyway. With half the pixels it looks the same and takes 1.6 ms less.
    const setSize = this.bloom.setSize.bind(this.bloom);
    this.bloom.setSize = (w, h) => setSize(w / 2, h / 2);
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

  /** Puts the players of a new match on screen, without their names. bars: whether one sees the health of the others over their heads. */
  setup(m: Match, me: number, bars = m.players.length === 2): void {
    this.me = this.watch = me;
    this.yaw = m.players[me].yaw; // the first step may already turn the player to where the camera looks
    this.teams = m.players.map((p) => p.team);
    for (const c of this.chars) c.dispose();
    this.dolls.clear();
    this.podium?.mesh.removeFromParent();
    for (const step of this.podium?.mesh.children ?? []) if (step instanceof THREE.Mesh) { (step.geometry as THREE.BufferGeometry).dispose(); (step.material as THREE.Material).dispose(); }
    this.podium = null;
    // In team matches the names carry the health of teammates, and that of opponents stays unknown.
    this.chars = m.players.map((p) => this.character(p.id, bars && p.id !== me));
    this.spots = m.players.map(() => new THREE.Vector3());
    this.offset = m.players.map(() => v3());
    this.build(m.arena);
    this.shots.clear();
    this.shots.styles = [];
    this.worn = [];
    this.dealt = '';
    this.crowd.clear();
    this.fpKey = '-';
    this.paradeT = 0;
  }

  private character(id: number, bar = false): Character {
    return new Character(this.scene, this.color(id), COLORS[this.color(id) === COLORS[0] ? 1 : 0], bar, this.teams.length === 2 ? null : id);
  }

  /** The cards that count for everybody. Worked out only when somebody has other cards, because that takes long with Plagiarism. */
  private cardsOf(m: Match): CardId[][] {
    const dealt = m.players.map((p) => p.cards).join('|');
    if (dealt !== this.dealt) { this.dealt = dealt; this.cards = m.players.map((p) => m.cardsOf(p)); }
    return this.cards;
  }

  /** Puts new cards on the characters. */
  private dress(m: Match, time: number): void {
    for (const p of m.players) {
      const { styles } = this.shots;
      if (styles[p.id] && (m.phase === 'pick' || m.phase === 'reveal' || m.phase === 'intro')) continue; // new cards are shown in the countdown
      const cards = this.cardsOf(m)[p.id], key = cards.join();
      if (this.worn[p.id] === key) continue;
      this.worn[p.id] = key;
      const added = this.chars[p.id].dress(p, cards, time);
      styles[p.id] = styleOf(cards, this.color(p.id));
      if (added.length && p.id === this.me && !this.fx.calm) this.paradeT = PARADE;
    }
  }

  /** Shows everybody side by side with all their cards, the winners in front. Until the next match. */
  showPodium(m: Match, winner: number): void {
    const mesh = new THREE.Group(), most = this.mostInTeam;
    for (const c of this.chars) c.bar.visible = c.followed = false;
    this.shots.clear();
    this.crowd.clear();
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
    const { camera } = this, most = this.mostInTeam, tall = Math.max(...m.players.map((p) => (BODY.height + this.chars[p.id].rise) * p.stats.size + (p.team === winner ? 0.55 : 0.9)));
    // Everybody fits between the title and the numbers, also with a tower of hats. head and foot: how far down the screen that is.
    const head = $('endScore').getBoundingClientRect().bottom / innerHeight + 0.02, foot = Math.max(head + 0.1, $('awards').getBoundingClientRect().top / innerHeight - 0.05);
    const away = THREE.MathUtils.clamp(tall / (foot - head) / 1.53, 3.9 + most * 1.25, 12), low = (foot - 0.5) * 1.53 * away;
    if (camera.fov !== 75) { camera.fov = 75; camera.updateProjectionMatrix(); }
    camera.position.set(Math.sin(time * 0.4) * 1.2, PODIUM_Y + low + 1.2, away);
    camera.lookAt(0, PODIUM_Y + low, 0);
    camera.updateMatrixWorld();
    this.crowd.begin(time);
    for (const p of m.players) {
      const won = p.team === winner, team = m.players.filter((q) => q.team === p.team), place = team.indexOf(p) - (team.length - 1) / 2;
      const hop = won && !this.fx.calm ? Math.abs(Math.sin(time * 5 + p.id * 1.3)) * 0.55 : 0;
      const spot = this.spots[p.id].set(place * 2.6 + (won ? -0.65 : 0.85), PODIUM_Y + (won ? hop : 0.9), won ? 0 : -2.3);
      const stands: Player = { ...p, alive: true, grounded: hop < 0.05, vel: v3(), blockT: 0, reloadT: 0, fx: noFx() };
      this.chars[p.id].update(stands, spot, Math.PI + Math.atan2(camera.position.x - spot.x, camera.position.z - spot.z) * 0.8, won ? 0.1 : -0.45, dt, time, camera, null, false);
      this.chars[p.id].draw(this.crowd, stands, true);
    }
    this.crowd.end(dt);
  }

  private build(arena: Arena): void {
    this.world.build(arena, this.teams[this.me]);
    this.cat.build(arena);
  }

  startFight(m: Match): void {
    this.build(m.arena);
    this.shots.clear();
    this.crowd.clear();
    this.jumped.set(0, 0, 0);
    this.lastSpot.set(0, 1e9, 0);
    this.tourT = 0;
    this.pull = undefined;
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
    const o = plain(this.eye);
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
    this.air = 0;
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
    // Whoever changes places in an instant sees the way, not a cut.
    const spot = this.spots[p.id];
    if (this.lastSpot.y < 1e8 && spot.distanceTo(this.lastSpot) > 2.5) this.jumped.add(this.lastSpot).sub(spot);
    this.lastSpot.copy(spot);
    this.jumped.multiplyScalar(Math.exp(-16 * dt));
    const flight = this.tour(m, dt);
    if (m.phase !== 'countdown') this.paradeT = 0; else if (flight * FLIGHT >= LANDING) this.paradeT = Math.max(0, this.paradeT - dt);
    const turn = 1 - this.paradeT / PARADE, circle = this.paradeT > 0 ? Math.PI * 2 * (turn * turn * (3 - 2 * turn)) : 0, close = this.paradeT > 0 ? Math.sin(turn * Math.PI) : 0;
    const size = p.stats.size, tp = 1 - this.viewMix * (1 - close);
    cam.rotation.set(this.camPitch, this.camYaw, 0, 'YXZ');
    this.aimDir.set(0, 0, -1).applyQuaternion(cam.quaternion);
    if (circle) cam.rotation.set(this.camPitch * (1 - close) - 0.12 * close, this.camYaw + circle, 0, 'YXZ');
    const pivot = spot.clone().add(this.jumped);
    pivot.y += BODY.height * size * 0.5;
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(cam.quaternion);
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(cam.quaternion);
    const boxes = m.boxes.filter((b) => b.skin !== 'doll' && b.skin !== 'pane'); // dolls that are in the way are not drawn, and Snack Machine is too narrow for a camera behind its glass
    const gap = Math.min(0.25, 0.4 * size); // less than half a body, or whoever stands at a wall looks through it
    const reach = (from: THREE.Vector3, dir: THREE.Vector3, l: number): number => {
      const d = dir.clone().multiplyScalar(l);
      const h = segBoxes(plain(from), plain(d), boxes, gap);
      return h ? Math.max(0, h.t * l - 0.01) : l; // exactly at the gap, the next ray would not see this block
    };
    const up = new THREE.Vector3(0, 1, 0);
    pivot.addScaledVector(up, reach(pivot, up, BODY.height * size * 0.18 + 0.55 * tp));
    pivot.addScaledVector(right, reach(pivot, right, 0.95 * size * tp * (1 - close)));
    back.multiplyScalar((4.4 + size * 0.6 + 0.35 * this.chars[p.id].rise) * tp - close);
    const roof = segBoxes(plain(pivot), plain(back), boxes, gap);
    if (roof && roof.n.y < 0) {
      // Along below the ceiling, instead of close to the head. But not far below the line of the aim, or the crosshair is on the ground beside the feet.
      const low = back.y * roof.t * 0.98, high = BODY.height * size * 0.68 + 0.55;
      const k = Math.min(1, Math.max((low + high * 0.5) / back.y, (high * 1.2) / back.length()));
      back.set(back.x * k, low, back.z * k);
    }
    const full = back.length(), want = reach(pivot, back.normalize(), full);
    // Snap in when something is in the way, ease back out.
    this.camDist = want < this.camDist ? want : this.camDist + (want - this.camDist) * (1 - Math.exp(-7 * dt));
    cam.position.copy(pivot).addScaledVector(back, Math.max(0, this.camDist - 0.05));
    this.eye.copy(cam.position);
    if (flight < 1) this.fly(m, p, flight);

    const s = this.fx.trauma ** 2;
    cam.rotation.x += Math.sin(time * 71) * 0.035 * s;
    cam.rotation.y += Math.sin(time * 83 + 1) * 0.035 * s;
    cam.rotation.z = Math.sin(time * 67 + 2) * 0.05 * s;
    this.zoom *= Math.exp(-9 * dt);
    const fov = 75 + 8 * this.viewMix * (1 - this.air) - 14 * this.zoom;
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }

  /** How far the camera is on its way down to the player: 0 while the arena is shown from above, 1 when it is there. */
  private tour(m: Match, dt: number): number {
    const now = m.phase === 'intro' ? m.phaseT : m.phase === 'countdown' && ROUND.intro > 0 ? ROUND.intro + m.phaseT : Infinity;
    // A guest hears about the time in small jumps.
    this.tourT = Math.abs(now - this.tourT) < 0.4 ? this.tourT + (now - this.tourT) * (1 - Math.exp(-12 * dt)) : now;
    const way = THREE.MathUtils.clamp((this.tourT - ROUND.intro) / FLIGHT, 0, 1);
    if (now > ROUND.intro && (this.fx.calm || this.pull === null)) return 1; // a cut
    return way;
  }

  /** Puts the camera above the arena, on the side of the player, or somewhere on the way from there to its place. */
  private fly(m: Match, p: Player, flight: number): void {
    const cam = this.camera, r = this.world.arena.radius, t = this.fx.calm ? ROUND.intro : this.tourT, there = cam.position.clone(), turned = cam.quaternion.clone();
    const side = Math.atan2(p.pos.z, p.pos.x) + 0.13 * (ROUND.intro - t), { far, high, low } = lookout(m.arena.name, r);
    cam.position.set(Math.cos(side) * far, high, Math.sin(side) * far);
    // The arena stands a bit to the right and up, because the box with its name covers the lower left.
    cam.lookAt(-Math.sin(side) * r * 0.24, low, Math.cos(side) * r * 0.24);
    const way = smooth(flight);
    this.air = 1 - way;
    if (!flight) return;
    const above = plain(cam.position), back = new THREE.Vector3(Math.sin(this.camYaw), 0, Math.cos(this.camYaw));
    if (this.pull === undefined) this.pull = pullOf(above, plain(there), plain(back), m.boxes);
    if (!this.pull) { cam.position.copy(there); cam.quaternion.copy(turned); this.air = 0; return; }
    const at = bend(above, this.pull, plain(there), way);
    cam.position.set(at.x, at.y, at.z);
    cam.quaternion.slerp(turned, way);
  }

  /** alpha: how far the picture is between the last two game steps. dt follows slow motion, realDt does not. */
  render(m: Match, alpha: number, dt: number, realDt: number, time: number, menu: boolean): void {
    if (this.podium) {
      this.renderPodium(m, this.podium.winner, realDt, performance.now() / 1000);
      this.ring.visible = false;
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
    this.dress(m, time);
    this.crowd.calm = this.fx.calm;
    this.crowd.begin(time);
    this.placeCamera(m, m.players[this.watch], realDt, time, menu);
    this.camera.updateMatrixWorld();

    let mineNow: Now | null = null;
    for (const p of m.players) {
      const spot = this.spots[p.id], own = p.id === this.me && !menu;
      const hide = !menu && (p.id === this.watch ? (this.air ? covers(this.camera.position, spot, p.stats.size) : this.viewMix > 0.75 || this.camDist < 1.3 * Math.max(1, p.stats.size))
        // A teammate right in front of the camera would cover everything.
        : p.team === mine.team && covers(this.camera.position, spot, p.stats.size));
      let foe: THREE.Vector3 | null = null;
      for (const f of m.players) if (f.alive && f.team !== p.team && (!foe || this.spots[f.id].distanceTo(spot) < foe.distanceTo(spot))) foe = this.spots[f.id];
      const char = this.chars[p.id];
      char.followed = !menu && p.id === this.watch && !this.air && !this.paradeT;
      const now = char.update(p, spot, own ? this.yaw : p.yaw, own ? this.pitch : p.pitch, dt, time, this.camera, foe, p.team !== mine.team);
      const posing = !menu && hidden(m, p, this.me);
      char.bar.visible = !posing;
      char.draw(this.crowd, p, !hide, posing);
      if (p.id === this.me) mineNow = now;
      if (p.alive && !hide && !posing && dt > 0) this.decorate(p, char, spot, dt);
    }
    const behind = !menu && !this.air;
    this.dolls.draw(m, this.cardsOf(m), this.crowd, this.spots, menu ? null : this.me, behind ? plain(this.camera.position) : null, plain(this.spots[this.watch]), this.camera, time, dt, (id) => this.character(id));
    this.ring.visible = teams && !menu && mine.alive && this.viewMix < 0.5;
    this.ring.position.copy(this.spots[this.me]);
    this.ring.position.y += 0.04;
    this.ring.scale.setScalar(mine.stats.size);
    // Before the fight everything moves already, and comes to its first place just in time.
    const clock = m.phase === 'intro' ? Math.min(0, this.tourT - ROUND.intro) / DT : Math.max(0, m.clock - 1 + alpha);
    this.sheets.calm = this.fx.calm;
    this.sheets.update(m, clock, this.spots, behind ? plain(this.camera.position) : null, plain(this.spots[this.watch]), time, dt);
    this.tags.update(m, this.me, this.watch, this.spots, this.chars.map((c) => c.rise), this.camera, this.sheets.hides(m), realDt);
    // Foam flies along with a gust and announces it.
    if (Math.random() < this.sheets.wind * 40 * dt * this.fx.detail) { const r = this.world.arena.radius; this.fx.emit({ x: (Math.random() * 1.6 - 1.1) * r, y: 0.5 + Math.random() * 3.5, z: (Math.random() * 1.6 - 1.1) * r }, { x: 9, y: 0.4, z: 9 }, 1.1, 0.08 + Math.random() * 0.12, '#e8f4ff', 0.9); }
    this.world.arena.follow(clock, m.panes, this.fx.calm);
    this.cat.update(clock, this.spots[this.watch], ({ min, max }) => m.players.some(({ alive, pos }) => alive && pos.y < -1 && pos.x > min.x && pos.x < max.x && pos.z > min.z && pos.z < max.z), this.camera.position, time, dt, this.fx.calm);
    for (const p of this.world.arena.kicks) this.fx.clank(p, this.world.hues()[0]);
    for (const p of this.world.arena.wakes) this.fx.wake(p, this.world.hues()[0]);
    this.world.setField(m.fieldY, m.overtime >= 0);
    this.updateFpGun(m, mine, menu, dt, time, mineNow!);
    for (const b of m.bullets) if (b.mode === MODE.hole) this.fx.suck(b.pos, POWER.vacuumReach * 0.8, dt);
    this.shots.update(m, alpha, this.chars, this.me, this.camera.position, time, dt, behind && this.viewMix > 0.75);
    this.crowd.end(dt);
    this.world.update(time, this.fx.detail);
    this.fx.update(dt, realDt);
    this.composer.render(realDt);
  }

  /** What a player with many cards leaves behind while moving. */
  private decorate(p: Player, char: Character, spot: THREE.Vector3, dt: number): void {
    const { power } = char, { colors, pairs } = this.shots.styles[p.id], { fx } = this, often = (perSecond: number): boolean => Math.random() < perSecond * dt * fx.detail * (fx.calm ? 0.35 : 1);
    if (power >= 5) fx.aura(spot, power, colors, p.stats.size, dt);
    const fast = p.grounded && Math.hypot(p.vel.x, p.vel.z) > 5;
    if (power >= 3 && fast && (this.stepT[p.id] = (this.stepT[p.id] ?? 0) - dt) < 0) {
      this.stepT[p.id] = 0.24;
      fx.step(spot, colors[Math.floor(Math.random() * colors.length)], power);
    }
    if (p.fx.slowT > 0 && often(14)) fx.emit({ x: spot.x + Math.random() - 0.5, y: spot.y + Math.random(), z: spot.z + Math.random() - 0.5 }, { x: 0, y: -0.6, z: 0 }, 0.7, 0.05, '#d8f8ff', 1.7);
    if (p.fx.burn > 0 && often(45)) fx.emit({ x: spot.x + (Math.random() - 0.5) * 1.1, y: spot.y + 0.2 + Math.random(), z: spot.z + (Math.random() - 0.5) * 1.1 }, { x: 0, y: 2.8, z: 0 }, 0.45, 0.17 * p.stats.size, Math.random() < 0.5 ? '#ff5a1f' : '#ffc02e', 1.9, -2, 1);
    if (pairs.has('ice') && often(5)) fx.emit({ x: spot.x + (Math.random() - 0.5) * p.stats.size, y: spot.y + 1.5 * p.stats.size, z: spot.z + (Math.random() - 0.5) * p.stats.size }, { x: 0, y: 0, z: 0 }, 0.45, 0.06, '#8fe6ff', 1, 12);
    if (p.fx.early > 0 && fast && often(12)) fx.rain({ x: spot.x, y: spot.y + 1.4, z: spot.z }, 0.4, '#4dabff', 2, 0.09);
    if ((p.fx.lap || pairs.has('ribbon') && fast) && often(22)) fx.rain({ x: spot.x, y: spot.y + 1, z: spot.z }, 0.4, ['#ffd83d', '#ff5dc8', '#4dabff', '#5dff8f'][Math.floor(Math.random() * 4)], 2, 0.08);
    if (p.stats.mood && p.hp < p.stats.maxHp / 2 && often(16)) fx.emit({ x: spot.x + (Math.random() - 0.5) * 1.1, y: spot.y + 1.2 * p.stats.size, z: spot.z + (Math.random() - 0.5) * 1.1 }, { x: 0, y: 2.6, z: 0 }, 0.6, 0.13, '#b8b0cc', 0.6, 0, 1);
    if (p.fx.fly > 0 && p.stats.flyer && often(40)) fx.emit({ x: spot.x + (Math.random() - 0.5) * 0.9, y: spot.y + Math.random(), z: spot.z + (Math.random() - 0.5) * 0.9 }, { x: 0, y: 3, z: 0 }, 0.45, 0.15, this.world.fieldColor(), 1.8);
    if (p.fx.ghost > 0 && often(50)) fx.emit({ x: spot.x, y: spot.y + 0.4 + Math.random() * 0.8, z: spot.z }, { x: 0, y: 0.5, z: 0 }, 0.9, 0.2, pairs.has('burning') ? colors.at(-1)! : '#aab8ff', 1.1);
    if (p.fx.pepT > 0 && often(20)) fx.emit(char.muzzle, { x: 0, y: 1.8, z: 0 }, 0.35, 0.1, '#ff7ab8', 1.9);
  }
  private stepT: number[] = [];

  private updateFpGun(m: Match, p: Player, menu: boolean, dt: number, time: number, now: Now): void {
    if (menu || !p.alive || this.viewMix <= 0.75 || this.paradeT > 0 || this.air) return;
    const cards = this.cardsOf(m)[p.id], key = cards.join();
    if (key !== this.fpKey) {
      this.fpKey = key;
      this.fpWear = outfit(cards, p.stats, COLORS[0]);
      this.fpGun.clear();
      this.fpGun.add(this.fpWear.gun);
    }
    const run = p.grounded ? Math.min(1, Math.hypot(p.vel.x, p.vel.z) / 9) : 0, wear = this.fpWear!;
    const char = this.chars[p.id], { kick } = char, k = 0.4 / Math.max(1, wear.length / 1.1);
    wear.gun.position.set(0, 0, 0);
    for (const move of wear.moves) move(now);
    this.fpGun.position.set(0.27 + Math.sin(time * 9) * 0.012 * run, -0.23 - Math.abs(Math.cos(time * 9)) * 0.016 * run - (p.reloadT > 0 ? 0.14 : 0), -0.6 + kick * 0.08);
    const tilt = p.reloadT > 0 ? -0.6 : 0;
    this.fpGun.rotation.x += (tilt + kick * 0.3 - this.fpGun.rotation.x) * (1 - Math.exp(-20 * dt));
    this.fpGun.scale.setScalar(k);
    this.fpGun.updateMatrix();
    this.fpGun.matrixAutoUpdate = false;
    this.fpGun.matrix.premultiply(this.camera.matrixWorld);
    this.fpGun.updateMatrixWorld(true);
    this.crowd.draw(this.fpGun, time);
    wear.tip.getWorldPosition(char.muzzle);
  }

  /** Someone is out: everything they wore flies off. */
  knockOut(m: Match, id: number): void {
    const p = m.players[id], under = m.boxes.filter((b) => p.pos.x > b.min.x && p.pos.x < b.max.x && p.pos.z > b.min.z && p.pos.z < b.max.z && b.max.y <= p.pos.y + 0.5);
    this.chars[id].burst(this.crowd, Math.max(m.fieldY - 30, ...under.map((b) => b.max.y)) + 0.1, this.fx.heat);
  }

  /** A line of light from the gun of a player to what is in front of it. */
  beamFrom(m: Match, id: number, dir: V3, color: string, dur: number, wide: number): void {
    const from = this.chars[id].muzzle, d = v3(dir.x * 90, dir.y * 90, dir.z * 90), t = segBoxes(plain(from), d, m.boxes)?.t ?? 1;
    this.shots.beam(from, new THREE.Vector3(from.x + d.x * t, from.y + d.y * t, from.z + d.z * t), color, dur, wide);
  }

  /** The picture jumps closer for a moment, for the big hits. */
  punch(strength: number): void { if (!this.fx.calm) this.zoom = Math.max(this.zoom, strength); }
  private zoom = 0;

  /** Where a place in the world is on the screen, in pixels, or null when it is behind the camera. */
  onScreen(p: V3): { x: number; y: number } | null {
    const at = new THREE.Vector3(p.x, p.y, p.z).project(this.camera);
    return at.z > 1 ? null : { x: ((at.x + 1) * innerWidth) / 2, y: ((1 - at.y) * innerHeight) / 2 };
  }
}
