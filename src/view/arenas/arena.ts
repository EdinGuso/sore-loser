// The picture of an arena: platforms, glass and what moves. The parts of a box are in pieces.ts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ICE, padHeight } from '../../sim/arenas/arenas.ts';
import type { Arena, Belt, Pad, Zone } from '../../sim/arenas/arenas.ts';
import { DT } from '../../sim/config.ts';
import type { Box, V3 } from '../../sim/math.ts';
import { MAT, RANGE } from '../../sim/match/range.ts';
import { progress } from '../../sim/mechanics.ts';
import type { Panes } from '../../sim/mechanics.ts';
import { Leaf } from './leaf.ts';
import { AHEAD, partsOf, propsOf, SKINS } from './props/props.ts';
import { additive, block, disc, KINDS, SHARED, shared, surface } from './surfaces.ts';
import type { Kind } from './surfaces.ts';
import { laid, replaced, pieces, decor, strip, rails, isGate, cables, glazing, blink } from './pieces.ts';
import type { Piece } from './pieces.ts';

const SPECKS = 260, WHITE = new THREE.Color('#ffffff');
/** What moves without the noise and the sparks of a machine. */
const ALIVE = ['paw', 'flamingo', 'neck', 'fan', 'face', 'fanatic'];

/** The platforms and blocks of an arena, and everything in it that moves, carries, throws or breaks. */
export class ArenaView {
  readonly group = new THREE.Group();
  /** From the middle of the arena to its furthest corner. */
  radius = 20;
  /** Where something started or stopped in this picture. */
  kicks: V3[] = [];
  /** Random places on the edges of what moves now, for sparks. */
  wakes: V3[] = [];
  /** Gates that warn in this picture. */
  alarms: V3[] = [];
  private built = new THREE.Group();
  private mats: Record<Kind, THREE.MeshLambertMaterial>;
  private shadow = new THREE.MeshDepthMaterial({ colorWrite: false }); // a shadow only needs to know how far away things are
  private boxes: Box[] = [];
  private belts: Belt[] = [];
  private beltSpeed = 0;
  private springs = this.padRings();
  private light = this.lightAir();
  /** All panes in one, but those that are drawn as something else. */
  private glass: THREE.Mesh | null = null;
  private panes: Panes | null = null;
  /** Which boxes these are. */
  private clear: number[] = [];
  /** What belongs to panes: its shape as it is while all are whole, and which corners belong to which box. */
  private onGlass: { mesh: THREE.Mesh; whole: Float32Array; parts: { box: number; from: number; to: number }[] } | null = null;
  /** Only in Pop-up Book. */
  private leaf = new Leaf();
  private turns = false;
  /** What the lift hangs on. */
  private cables = new THREE.Group();
  private movers: { box: Box; at: THREE.Group; ahead: THREE.Group; mid: THREE.Vector3; lamp: THREE.MeshBasicMaterial; rests: number }[] = [];

  constructor() {
    this.mats = Object.fromEntries(KINDS.map((k) => [k, surface(k)])) as Record<Kind, THREE.MeshLambertMaterial>;
    this.mats.cover.vertexColors = this.mats.prop.vertexColors = this.mats.flesh.vertexColors = true;
    this.group.add(this.built, this.springs, this.light, this.leaf.mesh);
  }

  /** A small shape with each kind of surface, for the shaders of arenas that nobody has seen yet. */
  samples(): THREE.Group {
    const shape = block(1, 1, 1, 1, 0.1);
    return new THREE.Group().add(...KINDS.map((k) => new THREE.Mesh(shape, this.mats[k])));
  }

  /** Air in which players are light: a curtain of light around it, and specks that float up inside. */
  private lightAir(): THREE.Group {
    const box = { low: { value: new THREE.Vector3() }, size: { value: new THREE.Vector3() } }, group = new THREE.Group();
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0.5, 0.5, 0.5), new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide, uniforms: { ...shared, ...box },
      vertexShader: 'uniform vec3 low; uniform vec3 size; varying vec3 at; varying vec3 n; void main(){ at = position; n = normal; gl_Position = projectionMatrix * viewMatrix * vec4(low + position * size, 1.); }',
      fragmentShader: `${SHARED} uniform vec3 size; varying vec3 at; varying vec3 n;
        void main(){
          if (abs(n.y) > .5) discard;
          float along = abs(n.x) > .5 ? at.z * size.z : at.x * size.x, y = at.y * size.y, edge = min(along, (abs(n.x) > .5 ? size.z : size.x) - along);
          float wave = .5 + .5 * sin(along * .9 + sin(y * .35 - flow * .5) * 1.6), rise = fract(y / 6. - flow * .06);
          float k = (.025 + .06 * wave * wave) * smoothstep(1., .25, at.y) + .25 * smoothstep(.12, 0., edge) * (1. - at.y) + .07 * smoothstep(.96, 1., rise) * (1. - at.y);
          gl_FragColor = vec4(mix(accent, field, at.y * .8) * k * smoothstep(0., .1, at.y) * (1. + heat), 1.);
        }`,
    }));
    const geo = new THREE.InstancedBufferGeometry(), base = new THREE.OctahedronGeometry(1, 0), seed = new Float32Array(SPECKS * 4);
    geo.setAttribute('position', base.attributes.position);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
    geo.instanceCount = SPECKS;
    const specks = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      ...additive, uniforms: { ...shared, ...box },
      vertexShader: `${SHARED} uniform vec3 low; uniform vec3 size; attribute vec4 seed; varying vec3 c;
        void main(){
          vec3 s = vec3(seed.x + .02 * sin(flow * .4 + seed.w * 9.), fract(seed.y + flow * (.012 + .02 * seed.w)), seed.z + .02 * cos(flow * .3 + seed.w * 20.));
          vec4 v = viewMatrix * vec4(low + s * size + position * (.05 + .09 * seed.w) * sin(s.y * 3.1416), 1.);
          c = mix(accent, glow, step(.5, seed.w)) * .9 * smoothstep(1., 5., -v.z);
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.); }',
    }));
    for (const mesh of [wall, specks]) { mesh.frustumCulled = false; mesh.renderOrder = 3; group.add(mesh); }
    group.userData = box;
    return group;
  }

  /** shortcut: one per arena, more need one mesh each. */
  private buildZone(zone: Zone | undefined): void {
    this.light.visible = !!zone;
    if (!zone) return;
    const { low, size } = this.light.userData as Record<string, THREE.IUniform<THREE.Vector3>>, { min, max } = zone;
    low.value.set(min.x, min.y, min.z);
    size.value.set(max.x - min.x, max.y - min.y, max.z - min.z);
  }

  /** Rings that rise from the lift pads as high as they throw. With time and not with flow, and dark close to the camera: each ring that passes there lights up the whole picture, and three in a second are the most. */
  private padRings(): THREE.Mesh<THREE.InstancedBufferGeometry> {
    const geo = new THREE.InstancedBufferGeometry(), base = new THREE.TorusGeometry(1, 0.035, 6, 40).rotateX(Math.PI / 2);
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      ...additive, uniforms: shared,
      vertexShader: `${SHARED} attribute vec4 pad; attribute vec2 high; varying vec3 c;
        void main(){
          float t = fract(time * .3 + high.y), on = sin(t * 3.1416);
          if (dim > .5) { t = high.y + .1667; on = .3; } // they stand still, and the last one shows how high it throws
          vec3 at = position * vec3(1., 1. + heat, 1.) * pad.w * mix(.5, .34, t);
          at.y += t * high.x * (1. + .6 * smoothstep(.5, .8, heat));
          vec4 v = viewMatrix * vec4(at + pad.xyz, 1.);
          c = accent * on * .75 * smoothstep(1., 5., length(v.xyz));
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.); }',
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }

  private buildPads(pads: Pad[]): Piece[] {
    const RINGS = 6, geo = this.springs.geometry, list = pads.flatMap((p) => Array.from({ length: RINGS }, (_, i) => [p.x, p.y, p.z, p.w, padHeight(p), i / RINGS]));
    geo.dispose(); // or three.js never draws more rings than in the first arena
    this.springs.visible = pads.length > 0;
    geo.setAttribute('pad', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.slice(0, 4))), 4));
    geo.setAttribute('high', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.slice(4))), 2));
    geo.instanceCount = list.length;
    return pads.map((p) => ['pad', disc(p.w, 0.1).translate(p.x, p.y + 0.05, p.z)]);
  }

  /** team: whose screen it is. */
  build(arena: Arena, team = 0): void {
    const { mats } = this, { palette: pal, boxes, pads = [], zones } = arena, belts = (arena.belts ?? []).map((b) => laid(b, boxes));
    this.boxes = boxes;
    this.belts = belts;
    this.built.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.built.clear();
    const tones = (pal.covers ?? [pal.cover]).map((c) => new THREE.Color(c));
    let blocks = 0; // blocks come in pairs, one for each side
    const parts = boxes.map((b): Piece[] => {
      const tone = b.kind === 'cover' ? tones[(blocks++ >> 1) % tones.length] : WHITE;
      return [...(b.glass || replaced(b) ? [] : pieces(b, tone)), ...[...partsOf(b, team), ...partsOf(b, team, 'beyond')].map((p) => decor(p))];
    });
    const first = boxes.map((b): Piece[] => partsOf(b, team, 'ahead').map((p) => decor(p)));
    const mid = (b: Box): [number, number, number] => [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2];
    this.buildZone(zones?.[0]);
    this.beltSpeed = belts.length ? Math.hypot(belts[0].vx, belts[0].vz) : 0;
    this.join(this.built, [
      ...boxes.flatMap((b, i) => (b.glass || b.move ? [] : parts[i].map(([kind, geo]): Piece => [kind, geo.translate(...mid(b))]))),
      ...this.buildPads(pads), ...belts.map((b) => strip(b, boxes.some((o) => o.skin === 'pool') ? 'swim' : 'belt')), ...boxes.flatMap(rails), ...propsOf(arena).map((p) => decor(p)),
      ...(arena === RANGE ? [['mat', disc(MAT.w, 0.06).translate(MAT.x, 0.03, MAT.z)] satisfies Piece] : []),
    ]);
    // What moves in the same way is drawn together, in the group of the first of them.
    const way = boxes.map((b) => JSON.stringify(b.move));
    this.movers = boxes.flatMap((box, i) => {
      if (!box.move) return [];
      const at = new THREE.Group(), ahead = new THREE.Group(), lamp = new THREE.MeshBasicMaterial();
      if (way.indexOf(way[i]) === i) {
        const [x, y, z] = mid(box), place = (all: Piece[][]): Piece[] => boxes.flatMap((b, k) => (way[k] === way[i] ? all[k].map(([kind, geo]): Piece => { const m = mid(b); return [kind, geo.translate(m[0] - x, m[1] - y, m[2] - z)]; }) : []));
        this.join(at, place(parts));
        this.join(ahead, place(first));
        at.add(ahead);
      }
      this.built.add(at);
      if (isGate(box)) {
        // Lamps in the floor along both sides of a gate
        const w = box.max.x - box.min.x, d = box.max.z - box.min.z, line = (x: number): THREE.BufferGeometry => new THREE.BoxGeometry(0.2, 0.06, d).translate(x, 0, 0);
        const lamps = new THREE.Mesh(mergeGeometries([line(w / 2 + 0.2), line(-w / 2 - 0.2)]), lamp);
        lamps.position.set((box.min.x + box.max.x) / 2, box.min.y + 3.27, (box.min.z + box.max.z) / 2);
        this.built.add(lamps);
      }
      return [{ box, at, ahead, lamp, mid: new THREE.Vector3(...mid(box)), rests: 9 }];
    });
    const lift = boxes.find((b) => b.skin === 'lift');
    this.cables = new THREE.Group();
    if (lift) {
      this.cables.position.y = boxes.find((b) => b.skin === 'winch' && b.kind === 'floor')!.min.y - 0.1; // in the drum
      this.join(this.cables, cables(lift));
      this.built.add(this.cables);
    }
    this.clear = boxes.flatMap((b, i) => (b.glass && !replaced(b) ? [i] : []));
    const glass = this.clear.map((i) => boxes[i]).map((b) => block(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, 2, 0.04).translate(...mid(b)));
    const clear = (list: THREE.BufferGeometry[]): THREE.Mesh | null => {
      if (!list.length) return null;
      const all = mergeGeometries(list), mesh = new THREE.Mesh(all.setAttribute('health0', new THREE.BufferAttribute(new Float32Array(all.attributes.position.count).fill(1), 1)), mats.glass);
      mesh.renderOrder = 3;
      this.built.add(mesh);
      return mesh;
    };
    this.panes = null;
    this.glass = clear(glass);
    if (this.glass) this.glass.receiveShadow = true;
    clear(glazing(boxes));
    this.onGlass = null;
    if (boxes.some((b, i) => b.glass && parts[i].length)) {
      let to = 0;
      const all = boxes.flatMap((b, i) => (b.glass ? parts[i].map(([, geo]) => ({ box: i, geo: geo.translate(...mid(b)), from: to, to: to += geo.attributes.position.count * 3 })) : []));
      this.join(this.built, all.map(({ geo }) => ['prop', geo]));
      const mesh = this.built.children.at(-1) as THREE.Mesh;
      this.onGlass = { mesh, whole: mesh.geometry.attributes.position.array.slice() as Float32Array, parts: all };
    }
    this.turns = boxes.some((b) => b.skin === 'book');
    this.leaf.mesh.visible = false;
    this.radius = Math.max(...boxes.flatMap((b) => [b.min.x, b.max.x].flatMap((x) => [b.min.z, b.max.z].map((z) => Math.hypot(x, z)))));
    mats.body.color.set(pal.body);
    mats.belt.color.set(pal.body).multiplyScalar(0.6);
    mats.swim.color.set(pal.body);
    for (const m of [mats.pad, mats.mat]) m.color.set(pal.body).multiplyScalar(0.4);
    for (const m of [mats.top, mats.moving]) { m.color.set(pal.top); m.emissive.set(pal.top).multiplyScalar(0.08); }
    mats.ice.color.set(ICE);
    mats.jelly.color.set(pal.cover);
    mats.jelly.emissive.set(pal.cover).multiplyScalar(0.1);
    mats.gate.color.set(pal.cover);
    mats.wall.color.set(pal.low).lerp(WHITE, 0.25);
    mats.cover.emissive.set(pal.cover).multiplyScalar(0.1);
  }

  /** Draws all parts with the same surface at once. */
  private join(to: THREE.Object3D, list: Piece[]): void {
    for (const kind of new Set(list.map(([k]) => k))) {
      const mesh = new THREE.Mesh(mergeGeometries(list.flatMap(([k, geo]) => (k === kind ? [geo] : []))), this.mats[kind]);
      mesh.castShadow = mesh.receiveShadow = !['glow', 'wall', 'flesh', 'steam'].includes(kind);
      mesh.customDepthMaterial = this.shadow;
      if (kind === 'prop') mesh.renderOrder = -1; // it lies on floors and walls, so what it covers is never worked out
      if (kind === 'steam') mesh.renderOrder = -1; // before all else that one can see through, or it would cover the shields in front of it
      to.add(mesh);
    }
  }

  /** Shows the arena as it is after this many steps of the fight. */
  follow(clock: number, panes: Panes, calm = false, dim = false): void {
    shared.dim.value = Number(dim);
    shared.calm.value = Number(calm);
    shared.run.value = clock * DT * this.beltSpeed;
    this.kicks = [];
    this.wakes = clock > 1 ? this.belts.map(({ x, y, z, w, d, vx, vz }) => ({ x: x + (vx ? Math.sign(vx) : Math.random() * 2 - 1) * w / 2, y, z: z + (vz ? Math.sign(vz) : Math.random() * 2 - 1) * d / 2 })) : [];
    this.alarms = [];
    if (this.turns) { // all blocks have the same clock
      const [{ box, rests: before }] = this.movers, { f, rests } = progress(box.move!, clock), corner = this.leaf.follow(f, rests, calm);
      if (blink(rests) && !blink(before)) this.alarms.push(corner);
    }
    for (const m of this.movers) {
      const move = m.box.move!, { f, rests } = progress(move, clock);
      m.at.position.set(m.mid.x + move.x * f, m.mid.y + move.y * f, m.mid.z + move.z * f);
      if (m.box.skin === 'lift') this.cables.scale.y = this.cables.position.y - m.box.max.y - move.y * f;
      if (m.ahead.children.length) m.ahead.position.y = SKINS[m.box.skin!].ahead!.far * progress(move, clock + AHEAD).f;
      const alive = ALIVE.includes(m.box.skin!);
      if ((rests === 0) !== (m.rests === 0) && clock > 1 && !this.turns && !alive) this.kicks.push(new THREE.Vector3(m.at.position.x, isGate(m.box) ? 0.1 : m.at.position.y, m.at.position.z));
      if (isGate(m.box)) {
        if (blink(rests) && !blink(m.rests)) this.alarms.push(m.at.position);
        m.lamp.color.copy(shared.accent.value).multiplyScalar(rests === 0 || blink(rests) ? 1.6 : 0.25);
      }
      else if (!rests && m.box.kind === 'floor' && !alive) {
        const { min, max } = m.box, side = Math.random() < 0.5 ? -0.5 : 0.5, along = Math.random() - 0.5, turn = Math.random() < 0.5, { x, y, z } = m.at.position;
        this.wakes.push({ x: x + (max.x - min.x) * (turn ? side : along), y: y + (max.y - min.y) / 2, z: z + (max.z - min.z) * (turn ? along : side) });
      }
      m.rests = rests;
    }
    if (panes === this.panes) return;
    this.panes = panes;
    const left = new Map(panes);
    if (this.glass) {
      const all = this.glass.geometry.getAttribute('health0') as THREE.BufferAttribute, each = all.count / this.clear.length;
      this.clear.forEach((i, k) => { const { glass } = this.boxes[i]; all.array.fill(Math.max(0, (left.get(i) ?? glass!) / glass!), k * each, (k + 1) * each); });
      all.needsUpdate = true;
    }
    if (this.onGlass) { // what lies on a broken pane shrinks to nothing, also its shadow
      const { mesh, whole, parts } = this.onGlass, all = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      all.array.set(whole);
      for (const { box, from, to } of parts) if (left.get(box)! <= 0) all.array.fill(0, from, to);
      all.needsUpdate = true;
    }
  }

  /** How loud the machines of the arena are at this place, from 0 to 1. */
  noise({ x, y, z }: V3): number {
    const far = this.belts.map((b) => Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), y - b.y, Math.max(0, Math.abs(z - b.z) - b.d / 2)));
    for (const { at, rests, box } of this.movers) if (!rests && !ALIVE.includes(box.skin!)) far.push(Math.max(0, Math.hypot(x - at.position.x, y - at.position.y, z - at.position.z) - 3));
    return Math.max(0, 1 - Math.min(...far) / 9) * 0.6;
  }
}
