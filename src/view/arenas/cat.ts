import * as THREE from 'three';
import type { Arena } from '../../sim/arenas/arenas.ts';
import { clamp } from '../../sim/math.ts';
import type { Box, V3 } from '../../sim/math.ts';
import { progress } from '../../sim/mechanics.ts';
import { joined, tinted } from './surfaces.ts';

/*
 * The cat behind the table of The Cat. The rules know only her paws, blocks with the skin paw that move by the clock. Everything else is a picture:
 * she looks at whoever is in front of this screen, so every screen has its own cat. She sits beside the table, and her arms pass high above it,
 * so she never hides a player or a shot: see tests/arenas/single/cat.test.ts.
 */

/** What she lets hear in this picture, and where. */
export interface Voice { what: 'meow' | 'purr' | 'paw'; at: V3 }

const FUR = '#8a7ab4', DARK = '#5a4a86', CREAM = '#f2e8dc', PINK = '#ee8aa6', EYE = '#a8d428', BLACK = '#17101f';
/** Seconds before a paw comes down in which it warns. */
const WARN = 1.7;
/** Seconds without a sound of hers after each one. */
const QUIET = 28;
const EYE_SIZE = 2.7, SKULL = [9.6, 7.4, 7.4], CHEEK = [4.6, 3.9, 4.6];
const HEAD = { x: 0, y: 10.5, z: -13.5 };
const smooth = (t: number): number => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };

type Paint = [THREE.BufferGeometry, string];
/** One shape with a colour for each part. */
const painted = (parts: Paint[]): THREE.BufferGeometry => joined(parts.map(([geo, color]) => tinted(geo.deleteAttribute('uv'), new THREE.Color(color))));
const ball = (x: number, y: number, z: number, w: number, h: number, d: number, fine = 16): THREE.BufferGeometry => new THREE.SphereGeometry(1, fine, Math.round(fine * 0.7)).scale(w, h, d).translate(x, y, z);
/** Nearly a box, but soft. w, h, d: its full size. */
function pillow(w: number, h: number, d: number): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 28, 18), p = geo.attributes.position, bend = (x: number): number => Math.sign(x) * Math.abs(x) ** 0.42 / 2;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, bend(p.getX(i)) * w, bend(p.getY(i)) * h, bend(p.getZ(i)) * d);
  geo.computeVertexNormals();
  return geo;
}

/** A stripe that lies on a ball of this size, thin at both ends. Its ends are given by two angles each: to the side and up, both 0 in front. */
function stripe([w, h, d]: number[], [a0, b0]: number[], [a1, b1]: number[], wide: number): THREE.BufferGeometry {
  const LONG = 14, geo = new THREE.PlaneGeometry(1, 1, LONG, 4), p = geo.attributes.position, l = Math.hypot(a1 - a0, b1 - b0), out = 1.012;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) + 0.5, off = p.getY(i) * wide * Math.sin(Math.PI * (0.08 + u * 0.84)) ** 0.7, a = a0 + (a1 - a0) * u - ((b1 - b0) / l) * off, b = b0 + (b1 - b0) * u + ((a1 - a0) / l) * off;
    p.setXYZ(i, Math.sin(a) * Math.cos(b) * w * out, Math.sin(b) * h * out, Math.cos(a) * Math.cos(b) * d * out);
  }
  geo.computeVertexNormals();
  return geo;
}

/** A soft tube along a curve that can bend in every picture: an arm or the tail. */
class Limb {
  readonly mesh: THREE.Mesh;
  private rings: number;
  private wide: (t: number) => number;
  private curve = new THREE.CatmullRomCurve3();
  private static ROUND = 14;

  /** wide: its radius from one end (0) to the other (1). color: of each ring. */
  constructor(rings: number, wide: (t: number) => number, color: (t: number) => string, paint: THREE.Material) {
    const n = Limb.ROUND, geo = new THREE.BufferGeometry(), all = (rings + 1) * n, rgb = new Float32Array(all * 3), index: number[] = [], c = new THREE.Color();
    this.rings = rings;
    this.wide = wide;
    for (let i = 0; i <= rings; i++) for (let k = 0; k < n; k++) {
      rgb.set(c.set(color(i / rings)).toArray(), (i * n + k) * 3);
      if (i < rings) { const a = i * n + k, b = i * n + (k + 1) % n; index.push(a, b, a + n, b, b + n, a + n); }
    }
    geo.setIndex(index);
    geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(all * 3), 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(all * 3), 3));
    this.mesh = new THREE.Mesh(geo, paint);
    this.mesh.frustumCulled = false;
  }

  bend(points: THREE.Vector3[]): void {
    const n = Limb.ROUND, { position, normal } = this.mesh.geometry.attributes, at = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(), out = new THREE.Vector3();
    this.curve.points = points;
    for (let i = 0; i <= this.rings; i++) {
      const t = i / this.rings, wide = this.wide(t);
      this.curve.getPoint(t, at);
      this.curve.getTangent(t, way);
      up.crossVectors(side, way).normalize(); // side stays nearly the same from ring to ring, so nothing twists
      side.crossVectors(way, up).normalize();
      for (let k = 0; k < n; k++) {
        const a = (k / n) * 2 * Math.PI;
        out.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
        normal.setXYZ(i * n + k, out.x, out.y, out.z);
        position.setXYZ(i * n + k, at.x + out.x * wide, at.y + out.y * wide, at.z + out.z * wide);
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  }
}

interface Paw { box: Box; mid: THREE.Vector3; at: THREE.Group; arm: Limb; shade: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>; plate: Box }

export class Cat {
  readonly group = new THREE.Group();
  /** What she lets hear in this picture. */
  voices: Voice[] = [];
  /** Head and body. The place is behind the middle of the table. */
  private body = new THREE.Group();
  private head = new THREE.Group();
  private eyes: THREE.Group[] = [];
  private pupils: THREE.Mesh[] = [];
  private lids: THREE.Mesh[] = [];
  private ears: THREE.Mesh[] = [];
  private tail!: Limb;
  private paws: Paw[] = [];
  private paint = new THREE.MeshLambertMaterial({ vertexColors: true });
  private arena: Arena | null = null;
  private size = 1;
  private edge = 0;
  private look = new THREE.Vector3(0, 0, 4);
  private last: { rests: number; f: number } = { rests: 9, f: 0 };
  private quiet = QUIET / 2;
  private happy = 0;
  private sway = 0; // how far the tail has swung

  constructor(scene: THREE.Scene) {
    this.paint.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .16;'); };
    this.group.visible = false;
    scene.add(this.group);
  }

  private mesh(geo: THREE.BufferGeometry, to: THREE.Object3D, paint: THREE.Material = this.paint): THREE.Mesh {
    const m = new THREE.Mesh(geo, paint);
    to.add(m);
    return m;
  }

  private making = this.make();
  /** Makes the next part of her, so that no picture waits long, see View.prepare. Gives her for her shaders when she is complete. */
  part(): THREE.Group | null { return this.making.next().done ? this.group : null; }

  /** Only once: in parts soon after the page has loaded, or all that is left when somebody plays there before that. */
  private *make(): Generator<void, void> {
    const { body, head } = this, sides = [-1, 1];
    this.mesh(painted([
      [ball(0, -8, -17, 13, 13, 9, 32), FUR], [ball(0, -6, -11.5, 7, 9, 4.6, 24), CREAM],
      // A napkin around her neck, with a fish on it
      [ball(0, 0.4, -9.4, 5.6, 4.6, 3.4, 24), '#e0d6d4'], [ball(-0.6, 0.8, -6.3, 1.7, 0.95, 0.5), PINK], [ball(1.4, 0.8, -6.35, 0.6, 0.85, 0.4), PINK], [ball(-1.5, 1.05, -5.95, 0.2, 0.2, 0.2), BLACK],
    ]), body);
    yield;
    head.position.set(HEAD.x, HEAD.y, HEAD.z);
    this.mesh(painted([
      [ball(0, 0, 0, SKULL[0], SKULL[1], SKULL[2], 44), FUR], ...sides.map((s): Paint => [ball(s * 6, -2.6, 1.4, CHEEK[0], CHEEK[1], CHEEK[2], 24), FUR]),
      // The white face, the muzzle and the chin
      [stripe(SKULL, [0, 0.05], [0, 1.15], 0.34), CREAM], ...sides.map((s): Paint => [ball(s * 2, -3, 6.4, 2.75, 2.1, 2.5, 24), CREAM]), [ball(0, -4.9, 5.4, 2, 1.5, 2, 20), CREAM],
      [ball(0, -1.75, 8.9, 1.15, 0.75, 0.7), PINK], [ball(0, -2.6, 8.35, 0.14, 0.9, 0.5), DARK], [ball(0.15, -4.6, 7.8, 0.95, 1.05, 0.5), PINK], [ball(0.15, -4.6, 8.22, 0.1, 0.8, 0.14), '#c8607e'],
      // Stripes on the forehead and the cheeks
      ...sides.flatMap((s): Paint[] => [
        [stripe(SKULL, [s * 0.34, 0.72], [s * 0.26, 1.3], 0.15), DARK], [stripe(SKULL, [s * 0.72, 0.66], [s * 0.62, 1.2], 0.14), DARK],
        [stripe(CHEEK, [s * 0.75, 0.42], [s * 1.75, 0.5], 0.26).translate(s * 6, -2.6, 1.4), DARK], [stripe(CHEEK, [s * 0.8, -0.05], [s * 1.7, -0.08], 0.24).translate(s * 6, -2.6, 1.4), DARK],
        ...[0, 1, 2].map((i): Paint => [new THREE.CylinderGeometry(0.05, 0.1, 8, 5).rotateZ(s * (Math.PI / 2 + 0.16 - i * 0.17)).translate(s * 7.6, -2.3 - i * 0.7, 7.2), '#ffffff']),
        ...[0, 1, 2].map((i): Paint => [ball(s * (1.9 + (i % 2) * 1.1), -2.4 - i * 0.55, 8.62 - (i % 2) * 0.35, 0.16, 0.16, 0.16, 8), DARK]),
      ]),
    ]), head);
    const black = new THREE.MeshLambertMaterial({ color: BLACK }), bright = new THREE.MeshBasicMaterial({ vertexColors: true });
    for (const s of sides) {
      yield;
      const ear = this.mesh(painted([[new THREE.ConeGeometry(3.5, 6.4, 20).scale(1, 1, 0.5).translate(0, 2.4, 0), FUR], [new THREE.ConeGeometry(2.3, 4.7, 20).scale(1, 1, 0.42).translate(0, 2, 1), PINK]]), head);
      ear.position.set(s * 6.2, 5.4, -0.6);
      this.ears.push(ear);
      const eye = new THREE.Group(), socket = new THREE.Group();
      socket.position.set(s * 3.9, 1.3, 4.7);
      this.mesh(painted([[ball(0, 0, 0, EYE_SIZE, EYE_SIZE, EYE_SIZE, 28), EYE], [ball(-0.6, 0.95, EYE_SIZE * 0.965, 0.48, 0.48, 0.18, 12), '#ffffff'], [ball(0.55, -0.8, EYE_SIZE * 0.99, 0.22, 0.22, 0.14, 10), '#ffffff']]), eye, bright);
      this.pupils.push(this.mesh(ball(0, 0, 0, 1, 1, 1, 20), eye, black));
      this.pupils.at(-1)!.position.z = EYE_SIZE * 0.86;
      this.eyes.push(eye);
      const half = new THREE.SphereGeometry(EYE_SIZE * 1.2, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2);
      this.lids.push(this.mesh(painted([[half, FUR], [new THREE.TorusGeometry(EYE_SIZE * 1.2, 0.11, 6, 28).rotateX(Math.PI / 2), DARK]]), socket));
      socket.add(eye);
      head.add(socket);
    }
    yield;
    body.add(head);
    this.tail = new Limb(26, (t) => (1.9 - 0.5 * t) * Math.sqrt(1 - Math.max(0, (t - 0.88) / 0.12) ** 2), (t) => (t > 0.8 ? CREAM : Math.floor(t * 13) % 3 === 2 ? DARK : FUR), this.paint);
    body.add(this.tail.mesh);
    this.group.add(body);
  }

  build(arena: Arena): void {
    const { boxes } = arena;
    this.group.visible = boxes.some((b) => b.skin === 'paw');
    if (!this.group.visible || arena === this.arena) return;
    while (!this.part());
    this.arena = arena;
    for (const p of this.paws) {
      p.at.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      p.arm.mesh.geometry.dispose();
      p.shade.geometry.dispose();
      p.shade.material.dispose();
      this.group.remove(p.at, p.arm.mesh, p.shade);
    }
    this.edge = Math.min(...boxes.map((b) => b.min.z));
    this.size = -this.edge / 15.5;
    // Two blocks for each paw: the paw itself and the wrist above it. The arms begin at the left one.
    let shape: THREE.BufferGeometry | undefined; // both paws have the same size
    this.paws = boxes.filter((b) => b.skin === 'paw' && b.max.x - b.min.x > 2.5).sort((a, b) => a.min.x - b.min.x).map((box): Paw => {
      const { min, max } = box, w = max.x - min.x, h = max.y - min.y, d = max.z - min.z, at = new THREE.Group(), toe = w / 4;
      this.mesh(shape ??= painted([
        [pillow(w * 1.04, h, d), FUR], [pillow(w * 1.05, h * 0.5, d * 1.02).translate(0, -h * 0.25, 0), CREAM],
        ...[-1.5, -0.5, 0.5, 1.5].map((i): Paint => [ball(i * toe, -h * 0.18, d / 2 - 0.45 - Math.abs(i) * 0.12, toe * 0.56, h * 0.33, 0.85, 18), CREAM]),
        ...[-1, 0, 1].map((i): Paint => [ball(i * toe, h * 0.02, d / 2 + 0.12, 0.09, 0.42, 0.24, 8), DARK]),
        // What one sees from below
        [ball(0, -h / 2, -d * 0.08, w * 0.24, 0.16, d * 0.19), PINK], ...[-1.5, -0.5, 0.5, 1.5].map((i): Paint => [ball(i * toe * 0.92, -h / 2, d * 0.3 - Math.abs(i) * 0.25, toe * 0.36, 0.16, toe * 0.42), PINK]),
      ]), at).castShadow = true;
      const arm = new Limb(34, (t) => 1.2 + 0.7 * smooth(t * 1.3), (t) => (t < 0.12 ? CREAM : Math.round(t * 34) % 7 === 0 ? DARK : FUR), this.paint);
      arm.mesh.castShadow = true;
      const shade = new THREE.Mesh(new THREE.CircleGeometry(0.5, 40).rotateX(-Math.PI / 2).scale(w * 1.25, 1, d * 1.25), new THREE.MeshBasicMaterial({ color: '#1a0626', transparent: true, depthWrite: false }));
      const plate = boxes.find((b) => b.kind === 'floor' && b.move && b.min.x < min.x && b.max.x > max.x)!;
      this.group.add(at, arm.mesh, shade);
      return { box, mid: new THREE.Vector3((min.x + max.x) / 2, (min.y + max.y) / 2, (min.z + max.z) / 2), at, arm, shade, plate };
    });
    this.last = { rests: 9, f: 0 };
  }

  /**
   * clock: steps of the fight, as for the blocks. target: who is in front of this screen. caught: whether anybody is below a paw.
   * eye: the camera. When it goes behind her, only behind the menu, she ducks and does not cover the table.
   */
  update(clock: number, target: V3, caught: (plate: Box) => boolean, eye: V3, time: number, dt: number, calm: boolean): void {
    this.voices = [];
    if (!this.group.visible) return;
    const { body, head, look, size, edge, last } = this, { move } = this.paws[0].box, { f, rests } = progress(move!, clock);
    const warn = f === 0 && rests > 0 ? smooth((WARN - rests) / WARN) : 0, tense = Math.max(warn, f > 0 && !rests && last.f <= f ? 1 : 0), soon = (rate: number): number => 1 - Math.exp(-rate * dt), shake = calm ? 0.25 : 1;
    this.quiet -= dt;
    this.happy -= dt;
    const say = (what: 'meow' | 'purr'): void => { this.voices.push({ what, at: { x: 0, y: 6, z: edge - 6 } }); this.quiet = QUIET + Math.random() * 20; };
    if (clock > 1) {
      if (f === 1 && rests && !(last.f === 1 && last.rests)) {
        for (const { mid } of this.paws) this.voices.push({ what: 'paw', at: { x: mid.x, y: 0, z: mid.z } });
        if (this.paws.some((p) => caught(p.plate))) { this.happy = 4; if (this.quiet < 0) say('purr'); }
      }
      if (warn && last.f === 0 && last.rests >= WARN && this.quiet < 0 && Math.random() < 0.5) say('meow');
    }
    this.last = { f, rests };

    look.lerp(new THREE.Vector3(target.x, target.y + 1, target.z), soon(5));
    const behind = clamp((edge - 4 - eye.z) / 12, 0, 1), wiggle = warn * shake * Math.sin(time * 19), breath = Math.sin(time * 1.4);
    body.scale.setScalar(size);
    body.position.set(wiggle * 0.5, -26 * smooth(behind) * size + breath * 0.12, edge);
    body.rotation.z = wiggle * 0.025;
    // The head turns a little, the eyes do the rest.
    const from = new THREE.Vector3(HEAD.x, HEAD.y, HEAD.z).multiplyScalar(size).add(body.position), dx = look.x - from.x, dz = look.z - from.z, turn = Math.atan2(dx, dz), dip = Math.atan2(from.y - look.y, Math.hypot(dx, dz));
    head.rotation.set(dip * 0.45 + 0.06 * warn, turn * 0.45, Math.sin(time * 0.6) * 0.035 - turn * 0.12);
    head.position.y = HEAD.y - warn * 1.3 + breath * 0.1;
    const wide = tense ? 1.75 : 0.62 + 0.12 * Math.sin(time * 0.8), blinks = Math.sin(time * 0.83) > 0.992 || Math.sin(time * 0.37 + 2) > 0.998, open = this.happy > 0 ? 0.62 : tense ? -1.05 : -0.5;
    this.eyes.forEach((e, i) => {
      e.rotation.set(clamp(dip * 0.75, -0.3, 0.65), clamp(turn * 0.75, -0.6, 0.6), 0);
      const p = this.pupils[i].scale;
      p.set(p.x + (wide - p.x) * soon(7), 1.95, 0.5);
      const { rotation } = this.lids[i];
      rotation.x += ((blinks && !tense ? 1.5 : open) - rotation.x) * soon(blinks ? 28 : 12);
    });
    this.ears.forEach((e, i) => {
      const s = i ? 1 : -1, twitch = Math.sin(time * 1.3 + i * 2.2) > 0.985 ? Math.sin(time * 40) * 0.14 * shake : 0;
      e.rotation.set(-0.35 * tense, 0, -s * (0.32 + 0.5 * tense) + twitch);
    });
    this.sway += dt * (tense && !calm ? 6 : 1.5);
    this.tail.bend([0, 1, 2, 3, 4, 5].map((i) => { const u = i / 5, a = Math.sin(this.sway - u * 2.6) * u; return new THREE.Vector3(11 + u * 6 + Math.sin(u * 5) * 1.5 + a * 3.4, -8 + u * 27, -18 - u * 2 + a); }));
    this.paws.forEach(({ box, mid, at, arm, shade, plate }, i) => {
      const { y } = box.move!, rise = warn * (0.75 + 0.12 * wiggle), s = i ? 1 : -1;
      at.position.set(mid.x + wiggle * 0.16, mid.y + y * f + rise, mid.z);
      at.rotation.set(-0.16 * warn, 0, wiggle * 0.06);
      const top = at.position.clone();
      const p = (dx: number, dy: number, dz: number): THREE.Vector3 => new THREE.Vector3(top.x + dx, top.y + dy, top.z + dz), far = edge - 15 * size - top.z, to = s * 11 * size - top.x;
      // Straight up through the wrist, which is a block, and then in a high bow back to the shoulder behind the table
      arm.mesh.visible = behind < 1;
      arm.bend([p(0, 0.2, 0), p(0, 3, 0), p(0, 5.6, -0.1), p(to * 0.1, 7.7 + f, far * 0.12), p(to * 0.4, 8.8 + 1.8 * f, far * 0.42), p(to * 0.85, 6.2 + 3.4 * f, far * 0.8), new THREE.Vector3(s * 11 * size, -5, edge - 15 * size)]);
      const k = f > 0 ? 1 : warn;
      shade.visible = k > 0 && f < 0.98;
      shade.position.set(mid.x, plate.max.y + plate.move!.y * f + 0.09, mid.z);
      shade.scale.setScalar(0.35 + 0.65 * k);
      shade.material.opacity = 0.62 * k;
    });
  }
}
