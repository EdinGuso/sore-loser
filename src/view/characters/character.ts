import * as THREE from 'three';
import { BODY, POWER } from '../../sim/config.ts';
import { CARDS } from '../../sim/cards/cards.ts';
import type { CardId, Family, Stats } from '../../sim/cards/cards.ts';
import { segBoxes } from '../../sim/math.ts';
import type { Box } from '../../sim/math.ts';
import type { Player } from '../../sim/match/match.ts';
import type { Copy, Crowd, Piece } from './crowd.ts';
import { head } from './heads.ts';
import { Wearer, wornBy } from './looks/looks.ts';
import type { Now, Vec } from './looks/looks.ts';
import { styleOf } from '../match/shots.ts';
import type { Style } from '../match/shots.ts';
import { additive } from '../arenas/surfaces.ts';

const METAL = '#4a4364', WHITE = '#f4efff', BLACK = '#15101f', ANGRY = new THREE.Color('#ff2a1c'), ICY = new THREE.Color('#dffaff'), COLD = new THREE.Color('#9fe8ff'), HOT = new THREE.Color('#ff6a1f');
const FLASH = new THREE.Color('#ffffff'), GHOST = new THREE.Color('#cfd8ff');
const HALF = Math.PI / 2;
export const GUN_X = 0.72; // beside the body, so that its owner sees it from behind

/** Everything the cards of a player look like, and the gun. The body itself comes from Character. */
export function outfit(cards: CardId[], stats: Stats, color: string, fresh = new Set<Family>(), born = -9, paper: Family | null = null): Wearer {
  const w = new Wearer(), worn = wornBy(cards), level = (f: Family): number => worn.get(f)?.level ?? 0;
  w.width *= Math.min(2.5, 1 + 0.13 * level('big'));
  w.length += Math.min(1.5, 0.26 * level('sniper') + 0.11 * level('one') + 0.03 * level('big'));
  w.tip.position.z = -w.length;
  const barrels = Math.min(7, stats.pellets), thick = barrels > 1 ? w.width * 0.62 : w.width, long = w.length - 0.15;
  w.dress(worn, fresh, born, paper);
  const metal = w.gunColor ?? METAL, tier = w.gunColor ? 3 : 1;
  w.add(w.gun, 'tube', [w.width * 1.5, 0.42, w.width * 1.5], [0, 0, 0], { color: metal, tier, turn: [HALF, 0, 0] });
  w.add(w.gun, 'tube', [w.width * 1.65, 0.07, w.width * 1.65], [0, 0, 0.12], { color, glow: 0.5, turn: [HALF, 0, 0] });
  w.add(w.gun, 'tube', [0.05, 0.26, 0.06], [0, -0.16, 0.1], { color: METAL, turn: [0.25, 0, 0] });
  for (let i = 0; i < barrels; i++) {
    const g = new THREE.Group(), a = (i / barrels) * Math.PI * 2, r = barrels > 1 ? w.width * 1.3 : 0, x = Math.cos(a), y = Math.sin(a);
    g.position.set(x * r, y * r, 0);
    w.gun.add(g);
    w.add(g, 'tube', [thick, long, thick], [0, 0, -0.15 - long / 2], { color: metal, tier, turn: [HALF, 0, 0] });
    w.add(g, 'tube', [thick * 1.18, 0.05, thick * 1.18], [0, 0, -w.length + 0.02], { color, glow: 0.7, turn: [HALF, 0, 0] });
    w.add(g, 'tube', [thick * 0.72, 0.05, thick * 0.72], [0, 0, -w.length + 0.012], { color: '#120d18', glow: 0, turn: [HALF, 0, 0] });
    // Many barrels open like a flower with each shot.
    if (barrels > 4) w.moves.push((s) => { g.rotation.set(-y * s.kick * 0.35, x * s.kick * 0.35, 0); });
  }
  return w;
}

export class Character {
  /** The camera looks through the shield and the swan of the player it follows, so these are weaker. */
  followed = false;
  /** Where bullets seem to come from. */
  muzzle = new THREE.Vector3();
  kick = 0;
  /** How its bullets look, and how much it has collected. */
  style!: Style;
  /** Height of the hats, for what is shown above the head. */
  rise = 0;
  wear!: Wearer;
  readonly color: string;
  private foe: string;
  private place: number | null;
  private root = new THREE.Group(); // shield and health, in the scene
  private rig = new THREE.Group(); // all pieces, drawn by the crowd
  private skin!: Piece;
  private lids: Piece[] = [];
  private pupils: Piece[] = [];
  private shield: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private mark = new THREE.Group(); // Highlighter: where this player is
  bar = new THREE.Group();
  private barFill: THREE.Mesh | null = null;
  private dressed = '-';
  private cards: CardId[] = [];
  private squash = 0;
  private squashV = 0;
  private walk = 0;
  private hurtT = 0;
  private whiteT = -9; // below 0: how long it has not been white
  private blinkT = 2;
  private lag = new THREE.Vector3();
  private sway = new THREE.Vector2();
  private swayV = new THREE.Vector2();
  private tone = new THREE.Color();
  private trail: THREE.Vector3[] = [];
  private time = 0;

  /** foe: colour of the other team. place: in team matches the number of the player, which decides what is on the head. */
  constructor(scene: THREE.Scene, color: string, foe: string, showBar: boolean, place: number | null) {
    this.color = color;
    this.foe = foe;
    this.place = place;
    this.shield = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide,
      uniforms: { power: { value: 0 }, tint: { value: new THREE.Color(color).lerp(new THREE.Color('#a9c0ff'), 0.6) } },
      vertexShader: 'varying vec3 n; varying vec3 v; void main(){ vec4 p = modelViewMatrix * vec4(position,1.); n = normalize(normalMatrix * normal); v = normalize(-p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float power; uniform vec3 tint; varying vec3 n; varying vec3 v; void main(){ float f = pow(1. - abs(dot(n, v)), 2.); gl_FragColor = vec4(tint * (.12 + f * 1.9) * power, 1.); }',
    }));
    this.shield.visible = false;
    const ink = new THREE.MeshBasicMaterial({ color: 0xf4ff3d, transparent: true, opacity: 0.9, depthWrite: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 6, 32), ink), arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.4, 4), ink);
    arrow.rotation.x = Math.PI;
    arrow.position.y = 1.5;
    this.mark.add(ring, arrow);
    this.mark.position.y = BODY.height / 2;
    for (const m of [ring, arrow]) m.renderOrder = 6;
    this.root.add(this.shield, this.mark);
    if (showBar) {
      const back = new THREE.Mesh(new THREE.PlaneGeometry(1.34, 0.2), new THREE.MeshBasicMaterial({ color: 0x08050f }));
      this.barFill = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.11), new THREE.MeshBasicMaterial({ color }));
      this.barFill.position.z = 0.01;
      this.bar.add(back, this.barFill);
      this.root.add(this.bar);
    }
    scene.add(this.root);
  }

  dispose(): void {
    this.root.removeFromParent();
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) { (o.material as THREE.Material).dispose(); (o.geometry as THREE.BufferGeometry).dispose(); } });
  }

  hurt(white = true): void { // white at most three times a second, for people with light-sensitive epilepsy
    this.hurtT = 0.16; this.squashV -= 5;
    if (white && this.whiteT < -0.18) this.whiteT = 0.16;
  }
  bounce(v: number): void { this.squashV += v; }

  /** Every part flies off. floor: height of the ground below. */
  burst(crowd: Crowd, floor: number, wild: number, at?: THREE.Matrix4): void { crowd.scatter(this.rig, at ? new THREE.Vector3().setFromMatrixPosition(at) : this.rig.position, floor, wild, at); }

  /** cards: with what Plagiarism copies as an extra last one. Returns whether some are new. */
  dress(p: Player, cards: CardId[], time: number): boolean {
    const key = cards.join();
    if (key === this.dressed) return false;
    const known = [...this.cards], added = this.dressed === '-' ? [] : cards.filter((id) => { const i = known.indexOf(id); if (i < 0) return true; known.splice(i, 1); return false; });
    const paper = cards.length > p.cards.length ? CARDS[cards.at(-1)!].family : null;
    this.dressed = key;
    this.cards = [...cards];
    this.style = styleOf(cards, this.color);
    const w = this.wear = outfit(cards, p.stats, this.color, new Set(added.map((id) => CARDS[id].family)), time + 0.35, paper);
    if (this.place !== null) head(w, this.place);
    this.rise = w.tower;

    const deep = new THREE.Color(this.color).multiplyScalar(0.55), eye = w.eyes;
    this.skin = w.add(w.body, 'orb', 0.62, [0, 0, 0], { color: this.color, tier: w.glass ? 1 : 0 });
    this.lids = [];
    this.pupils = [];
    for (const x of [-0.21, 0.21]) {
      w.add(w.face, 'ball', [0.17 * eye, 0.21 * eye, 0.11], [x * (0.5 + eye / 2), 0.14, -0.53], { color: WHITE, glow: 0.2 });
      this.pupils.push(w.add(w.face, 'ball', [0.075 * eye, 0.095 * eye, 0.05], [x * 0.9 * (0.5 + eye / 2), 0.14, -0.625], { color: BLACK, glow: 0 }));
      this.lids.push(w.add(w.face, 'ball', [0.19 * eye, 0.12 * eye, 0.13], [x * (0.5 + eye / 2), 0.33, -0.51], { color: this.color }));
    }
    w.add(w.face, 'ball', [0.1, 0.028, 0.04], [0, -0.13, -0.6], { color: BLACK, glow: 0 });
    // Without shoes from a card, plain feet.
    w.feet.forEach((g) => { if (!g.children.length) w.add(g, 'ball', [0.19, 0.12, 0.27], [0, 0, 0], { color: deep }); });
    w.gun.scale.setScalar(w.gunScale);
    for (const g of [w.orbit, w.above, w.ground, w.hand, w.gun]) g.position.set(0, 0, 0);
    this.rig.clear();
    this.rig.add(w.body, w.gun, w.orbit, w.above, w.ground, w.hand, ...w.feet);
    w.body.traverse((o) => { if (o.userData.foe) (o as Piece).color.set(this.foe); });
    return added.length > 0;
  }

  /** foe: where the nearest opponent stands. known: whether a mark on this player shows through walls. low: how much lower the helper floats. boxes: what the gun cannot go through. */
  update(p: Player, pos: THREE.Vector3, yaw: number, pitch: number, dt: number, time: number, camera: THREE.Camera, foe: THREE.Vector3 | null, known: boolean, low = 0, boxes: Box[] = []): void {
    const size = p.stats.size, w = this.wear, ghost = p.fx.ghost > 0;
    this.time = time;
    this.root.visible = p.alive;
    for (const g of [this.root, this.rig]) { g.position.copy(pos); g.scale.setScalar(size); g.rotation.y = yaw; }
    const speed = Math.hypot(p.vel.x, p.vel.z), run = p.grounded ? Math.min(1, speed / 6) : 0;
    const dx = foe ? foe.x - pos.x : 0, dz = foe ? foe.z - pos.z : 0;
    const now: Now = {
      p, time, dt, speed: run, up: p.grounded ? 0 : p.vel.y, kick: this.kick, shield: p.blockT / p.stats.blockTime, far: Math.hypot(dx, dz),
      way: foe ? Math.atan2(-dx, -dz) - yaw : 0, hp: p.hp / p.stats.maxHp, followed: this.followed, low,
    };
    this.hurtT = Math.max(0, this.hurtT - dt); // also while knocked out, or the white of the last hit goes on after coming back
    this.whiteT -= dt;
    if (!p.alive) return;

    // Squash and stretch spring. Whoever has Rubber Rounds wobbles longer.
    for (let n = Math.ceil(dt / 0.05), h = dt / n; n > 0; n--) { // in one long step it would jump between flat and tall for ever
      this.squashV += (-this.squash * 260 - this.squashV * (w.jelly ? 5 : 15)) * h;
      this.squash = THREE.MathUtils.clamp(this.squash + this.squashV * h, -0.4, 0.45);
    }
    const air = p.grounded ? 0 : THREE.MathUtils.clamp(Math.abs(p.vel.y) * 0.009, 0, 0.18) * (p.stats.stomp && p.vel.y < -6 ? 2.2 : 1);
    const sy = 1 + this.squash + air;
    w.body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));

    // Lean into movement, bob while running
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const fwd = p.vel.x * fx + p.vel.z * fz, side = p.vel.x * -fz + p.vel.z * fx;
    if (p.grounded) this.walk += speed * dt * 1.5;
    w.body.position.y = 0.82 + Math.abs(Math.sin(this.walk)) * 0.09 * run + Math.sin(time * 2.6) * 0.018 + (ghost ? 0.25 + Math.sin(time * 4) * 0.1 : 0);
    w.body.rotation.set(-fwd * 0.017 + w.lean, 0, -side * 0.02);
    w.face.rotation.x = pitch * 0.55;
    w.feet.forEach((f, i) => {
      const ph = this.walk + i * Math.PI;
      f.visible = !ghost;
      f.position.set(i ? 0.24 : -0.24, 0.1 + Math.max(0, Math.sin(ph)) * 0.24 * run + (p.grounded ? 0 : 0.14), Math.cos(ph) * 0.3 * run * (fwd < -1 ? 1 : -1));
    });

    // The tower of hats swings behind every move.
    const k = w.hats.length ? 0.9 / Math.sqrt(w.hats.length) : 0;
    this.swayV.x += ((fwd * 0.045 - this.sway.x) * 90 - this.swayV.x * 7) * dt;
    this.swayV.y += ((side * 0.045 - this.sway.y) * 90 - this.swayV.y * 7) * dt;
    this.sway.addScaledVector(this.swayV, dt).clampLength(0, 0.6);
    for (const h of w.hats) h.rotation.set(this.sway.x * k + this.kick * 0.05, 0, this.sway.y * k);
    w.above.position.y = 1.62 + w.tower + w.body.position.y - 0.82;

    // Blink, and squint while hurt
    this.blinkT -= dt;
    if (this.blinkT < -0.12) this.blinkT = 1.5 + Math.random() * 3;
    const asleep = p.stats.nap > 0 && p.fx.still > POWER.napAfter && p.fx.nap > 0 && now.hp < 1, shut = asleep || this.blinkT < 0 || this.hurtT > 0, cheer = p.fx.pepT > 0;
    for (const l of this.lids) l.position.y = shut ? 0.17 : 0.14 + 0.19 * w.eyes;
    for (const e of this.pupils) {
      e.visible = !shut;
      e.color.set(ghost ? '#ff3d5a' : cheer ? '#ffe03d' : this.style.power >= 10 ? '#ff3df0' : BLACK);
      e.glow = ghost || cheer ? 2.2 : this.style.power >= 10 ? 1.4 : 0;
    }

    // Gun and noodle arms
    this.kick *= Math.exp(-14 * dt);
    w.gun.rotation.set(pitch + this.kick * 0.5 - (w.length - 0.65) * 0.06, 0, 0);
    w.gun.position.set(GUN_X, 0.88, -0.4 + this.kick * 0.24);
    w.hand.position.set(0.6, 0.8, -0.72);
    if (p.stats.back || w.hand.children.length) w.hand.position.set(-0.56, 0.72 + Math.sin(this.walk) * 0.06 * run, -0.42);
    w.hand.rotation.x = -0.2 + Math.sin(this.walk) * 0.2 * run;
    this.lag.lerp(pos, 1 - Math.exp(-10 * dt));
    w.orbit.position.y = 0.85;
    w.orbit.rotation.y = -yaw;

    // Skin: glass, frost, anger, and a white flash when hit
    const angry = p.stats.mood > 0 && now.hp < 0.5;
    this.tone.set(this.color);
    if (w.glass) this.tone.lerp(ICY, 0.35);
    if (angry) this.tone.lerp(ANGRY, 0.6);
    if (p.fx.slowT > 0) this.tone.lerp(COLD, 0.7);
    if (p.fx.burn > 0) this.tone.lerp(HOT, 0.45 + 0.2 * Math.sin(time * 9));
    if (this.whiteT > 0) this.tone.copy(FLASH);
    this.skin.color.copy(this.tone);
    this.skin.glow = this.whiteT > 0 ? 1.1 : w.glass ? 0.22 : 0.32;
    for (const l of this.lids) { l.color.copy(this.tone); l.glow = this.skin.glow; }

    this.shield.visible = p.blockT > 0;
    if (p.blockT > 0) {
      const f = now.shield;
      this.shield.scale.setScalar((BODY.height / 2 + p.stats.reach / size) * (1.08 - 0.12 * f * f));
      this.shield.position.y = BODY.height / 2;
      this.shield.material.uniforms.power.value = (0.5 + f * 0.9) * (this.followed ? 0.4 : 1);
    }
    this.mark.visible = p.fx.mark > 0;
    if (this.mark.visible) {
      this.mark.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw).multiply(camera.quaternion);
      this.mark.children[1].position.y = 1.4 + w.tower + Math.abs(Math.sin(time * 5)) * 0.25;
      ((this.mark.children[0] as THREE.Mesh).material as THREE.Material).depthTest = !known;
    }
    if (this.barFill) {
      const f = Math.max(0.001, now.hp);
      this.bar.position.y = 1.85 + w.tower * 0.95;
      this.bar.quaternion.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -yaw).multiply(camera.quaternion);
      this.barFill.scale.x = f;
      this.barFill.position.x = -0.62 * (1 - f);
    }
    for (const move of w.moves) move(now);
    this.rig.updateMatrixWorld(true);
    w.tip.getWorldPosition(this.muzzle);
    this.drawBack(boxes);
  }

  /** Right at a wall the gun slides back. Or it comes out of a thin one, with the flash, and shows who stands behind it. */
  private drawBack(boxes: Box[]): void {
    const { gun, tip } = this.wear, middle = this.rig.localToWorld(new THREE.Vector3(0, 0.88, 0)), from = gun.getWorldPosition(new THREE.Vector3()).sub(middle);
    const end = tip.localToWorld(new THREE.Vector3(0, 0, tip.children.length ? -0.4 : -0.1)).sub(middle), hit = segBoxes(middle, end, boxes); // some cards put things on the tip
    if (!hit) return;
    const { x, y, z } = hit.n, n = new THREE.Vector3(x, y, z), start = from.dot(n) / end.dot(n); // how much of the way into the wall the gun begins
    if (start < 1) gun.translateZ((1 - Math.max(-0.5, (hit.t - start) / (1 - start))) * end.distanceTo(from) / this.rig.scale.x);
    gun.updateMatrixWorld(true);
    tip.getWorldPosition(this.muzzle);
  }

  /** Hands the crowd copies of this character, which itself has to be in the middle of the world. */
  copies(crowd: Crowd, copies: Copy[]): void {
    for (const g of this.rig.children) crowd.draw(g, this.time, 1, null, copies, g === this.wear.body);
    this.arms(crowd, false, copies);
  }

  /** Hands all pieces to the crowd. In first person only what is on the ground is left. posing: a copy stands there instead, see dolls.ts. */
  draw(crowd: Crowd, p: Player, visible: boolean, posing = false): void {
    if (!p.alive || posing) { this.trail = []; return; }
    if (!visible) { crowd.draw(this.wear.ground, this.time); return; }
    const ghost = p.fx.ghost > 0;
    crowd.draw(this.rig, this.time, ghost ? 0.5 : 1, ghost ? GHOST : null);
    this.arms(crowd, ghost);
    if (this.style.power >= 15 && !crowd.calm) this.ghosts(crowd, p);
  }

  private arms(crowd: Crowd, ghost: boolean, copies: Copy[] | null = null): void {
    const w = this.wear, by = w.body.position.y, sag = THREE.MathUtils.clamp((this.lag.y - this.rig.position.y) * 0.35, -0.3, 0.3), h = w.hand.position;
    this.arm(crowd, [0.5, by - 0.05, -0.1], [1.05, by - 0.42 + sag, 0.05], [0.74, 0.74, -0.3], ghost, copies);
    this.arm(crowd, [-0.5, by - 0.05, -0.1], [Math.min(-0.55, h.x - 0.25), by - 0.62 + sag, h.z * 0.6], [h.x, h.y, h.z], ghost, copies);
  }

  /** Images that stay behind in the air, for whoever has collected an unreasonable amount. */
  private ghosts(crowd: Crowd, p: Player): void {
    const at = this.rig.position;
    if (!this.trail.length || this.trail[0].distanceTo(at) > 0.7) this.trail.unshift(at.clone());
    this.trail.length = Math.min(this.trail.length, 6);
    this.trail.forEach((q, i) => {
      if (i === 0) return;
      const s = 0.6 * p.stats.size * (1 - i * 0.12);
      crowd.put('ball', tmp.makeScale(s, s, s).setPosition(q.x, q.y + 0.82 * p.stats.size, q.z), hue.setHSL((this.time * 0.4 + i * 0.14) % 1, 1, 0.6), 0.8, 0, 0.5 - i * 0.07);
    });
  }

  private arm(crowd: Crowd, a: Vec, b: Vec, c: Vec, ghost: boolean, copies: Copy[] | null): void {
    for (let i = 0; i < 11; i++) {
      const t = i / 10, u = 1 - t, at = (k: number): number => u * u * a[k] + 2 * u * t * b[k] + t * t * c[k];
      const r = i === 10 ? 0.12 : 0.066;
      tmp.makeScale(r, r, r).setPosition(at(0), at(1), at(2)).premultiply(this.rig.matrixWorld);
      if (copies) crowd.putAll('ball', tmp, this.skin.color, this.skin.glow, 0, 1, copies, false);
      else crowd.put('ball', tmp, ghost ? GHOST : this.skin.color, this.skin.glow, 0, ghost ? 0.5 : 1);
    }
  }
}
const tmp = new THREE.Matrix4(), hue = new THREE.Color();
