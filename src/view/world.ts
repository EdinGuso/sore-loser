import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ARENAS, padHeight } from '../sim/arenas.ts';
import type { Belt, Pad, Zone } from '../sim/arenas.ts';
import { FALL } from '../sim/config.ts';
import type { Box, V3 } from '../sim/math.ts';
import { block, disc, SHARED, shared, surface, WAVES } from './surfaces.ts';
import type { Panes } from '../sim/mechanics.ts';
import type { Kind } from './surfaces.ts';

const ROCKS = 60, COMETS = 7, MOTES = 220, SPECKS = 260, BEAMS = 10;
const WHITE = new THREE.Color('#ffffff');
const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color();

const FORWARD = new THREE.Vector3(0, 0, 1);

const SKY = `uniform vec3 sky; uniform vec3 low; uniform vec3 cover; uniform vec3 moon; varying vec3 d;
  float h(vec3 p){ return fract(sin(dot(p, vec3(12.9,78.2,37.7))) * 43758.5); }
  vec2 turn(vec2 p, float a){ float s = sin(a), c = cos(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
  float stars(vec3 v, float size, float share){
    vec3 g = floor(v * size); float r = h(g);
    return step(share, r) * smoothstep(.5, .05, length(fract(v * size) - .5)) * (.6 + .4 * sin(time * 2. + r * 4e4));
  }
  void main(){
    vec3 v = normalize(d);
    float up = v.y, high = smoothstep(.04, .4 - .16 * heat, up);
    vec3 c = mix(low * (.55 + .3 * heat), sky, smoothstep(-.05, .45, up));
    c = mix(c, sky * .3 + field * .03, smoothstep(.02, -.3, up)); // dark below, so that the energy field stands out
    float wave = .03 * sin(atan(v.z, v.x) * 5. + flow * .1);
    c += mix(low, cover, .5 + .4 * sin(atan(v.z, v.x) * 2. + flow * .07)) * (.12 + .3 * heat) * smoothstep(.13 + .12 * heat, 0., abs(up + .02 + wave));
    c += mix(field, cover, .5 + .5 * sin(atan(v.z, v.x) + flow * .2)) * .22 * heat * heat * smoothstep(.3, .1, abs(up - .22)); // a second belt above it
    if (up > 0.) {
      // Nebula: clouds made of bent waves
      vec3 n = v * 2.3;
      for (int i = 0; i < 3; i++) n += .6 * sin(n.yzx * 1.7 + flow * .035 + vec3(0., 1.3, 2.6));
      float cloud = .5 + .5 * sin(n.x * 1.4 + n.y * 1.1);
      c += mix(field, cover, smoothstep(-.4, .9, sin(n.z * 1.3))) * cloud * cloud * high * (.09 + .22 * heat);
      // Northern lights. The hotter the match, the more they turn into a whirl above the middle
      vec2 p = v.xz / (up + .22);
      float r = length(p);
      p = turn(p, heat * heat * 2.6 / (r + .35) - flow * .02);
      float bend = p.y * 1.5 + sin(p.x * 1.4 + flow * .1) * .9 + .4 * sin(p.x * 3.7 - flow * .16);
      float curtain = pow(.5 + .5 * sin(bend * 1.8), 5.) * (.65 + .35 * sin(p.x * 16. + bend * 5. + flow * .5));
      c += mix(accent, field * 1.5, smoothstep(-.25, .25, sin(bend * .6 + flow * .13))) * curtain * high * (.09 + 1.3 * heat * heat);
      // Planet with a ring
      float near = dot(v, moon);
      if (near > .9) {
        vec3 side = normalize(cross(moon, vec3(0., 1., 0.)));
        vec2 b = vec2(dot(v, side), dot(v, cross(side, moon))) / .2;
        float rr = length(b), aa = fwidth(rr) * 1.5;
        vec2 o = turn(b, .45);
        float hoop = length(vec2(o.x, o.y * 4.2)), front = step(o.y, 0.);
        float z = sqrt(max(0., 1. - rr * rr)), light = smoothstep(-.35, .8, dot(vec3(b, z), vec3(-.6, .55, .45)));
        float band = .5 + .5 * sin(o.y * 9. + sin(o.x * 3. + flow * .12) * .8);
        vec3 ball = mix(cover, mix(field, sky, .3), band * .7) * (.12 + .75 * light);
        float crack = smoothstep(.1, 0., abs(sin(o.x * 5. + 2. * sin(o.y * 4.)) * sin(o.y * 6. + 2. * sin(o.x * 5.))));
        ball += accent * crack * smoothstep(.55, 1., heat) * 1.6;
        float inside = smoothstep(1., 1. - aa, rr);
        c = mix(c, ball, inside) + cover * .35 * smoothstep(1.5, 1., rr) * (1. - inside);
        float disc = smoothstep(1.35, 1.4, hoop) * smoothstep(1.95, 1.9, hoop) * (.55 + .45 * step(.12, abs(hoop - 1.68)));
        c = mix(c, glow * (.35 + .4 * light + .3 * heat), disc * max(front, 1. - inside) * .8);
      }
    }
    float s = stars(v, 95., .9972) + 1.6 * stars(v.zxy, 46., .9965);
    c += mix(vec3(1.), mix(glow, accent, h(floor(v * 40.))), .45) * s * 1.3 * smoothstep(-.15, .1, up);
    gl_FragColor = vec4(c + (h(v * 900.) - .5) * .004, 1.); // a trace of noise hides steps in the dark colours
  }`;

const FIELD = `varying vec2 p; varying float lift;
  uniform float rise; void main(){
    float r = length(p), fade = smoothstep(64., 14., r);
    if (fade <= 0.) discard;
    vec2 g = abs(fract(p / 3.) - .5) / fwidth(p / 3.);
    float line = 1. - min(min(g.x, g.y), 1.);
    // Veins of light that flow into each other
    vec2 w = p * .11;
    for (int i = 0; i < 2; i++) w += .8 * sin(w.yx * 1.6 + vec2(flow * .35, -flow * .27));
    float vein = pow(1. - abs(sin(w.x + w.y + .4 * sin(p.x * .4 - p.y * .3))), 8.), deep = .5 + .5 * sin(w.x - w.y);
    // Single tiles light up
    vec2 tile = floor(p / 3. + .5);
    float n = fract(sin(dot(tile, vec2(12.9, 78.2))) * 43758.5), lit = pow(.5 + .5 * sin(flow * (.6 + n) + n * 40.), 12.) * step(.55 - .3 * heat, n);
    float hit = ring(p, 17., 1.8) * 2.2, beat = pow(max(0., sin(r * .22 - flow * 1.4)), 8.) * heat;
    vec3 c = field * (.07 + .09 * deep + .1 * lift + hit + .25 * beat) + mix(field, accent, .85) * vein * (.07 + .5 * heat) + field * lit * (.25 + .5 * heat);
    c += mix(field, vec3(1.), .1) * line * (.35 + .5 * lit + .3 * vein + hit + .5 * beat + .3 * heat);
    gl_FragColor = vec4(rise * c * fade, 1.);
  }`;

function tinted(geo: THREE.BufferGeometry, { r, g, b }: THREE.Color): THREE.BufferGeometry {
  const n = geo.attributes.position.count, rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) rgb.set([r, g, b], i * 3);
  return geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
}

/** One part of a box: its shape, already in place, and its surface. */
type Piece = [Kind, THREE.BufferGeometry];
/** The parts of a box around its own centre. */
function pieces(b: Box, color: THREE.Color): Piece[] {
  const w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z, top = h / 2;
  if (b.kind === 'cover') return [['cover', tinted(block(w, h, d, 3, 0.14), color)]];
  const list: Piece[] = [
    ['body', block(w - 0.2, h - 0.3, d - 0.2, 3, 0.2).translate(0, -0.12, 0)],
    ['top', block(w, 0.34, d, 3, 0.14).translate(0, top - 0.17, 0)],
    ['glow', block(w - 0.04, 0.15, d - 0.04, 2, 0.05).translate(0, top - 0.42, 0)],
  ];
  // A hanging step with a second line of light, only where nobody walks below.
  if (b.min.y < 1.5) list.push(['body', block(w * 0.62, 0.8, d * 0.62, 3, 0.25).translate(0, -top - 0.35, 0)], ['glow', block(w * 0.63, 0.12, d * 0.63, 2, 0.05).translate(0, -top - 0.4, 0)]);
  return list;
}

function strip({ x, y, z, w, d, vx, vz }: Belt): Piece {
  const along = Math.abs(vx) > 0;
  return ['belt', block(along ? w : d, 0.2, along ? d : w, 2, 0.04).rotateY(Math.atan2(-vz, vx)).translate(x, y - 0.06, z)];
}

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false } as const;

/** Arena blocks, sky, floating rocks and the energy field that throws players back up. */
export class World {
  /** From 0 (clean) to 1 (chaos), see heatOf. The picture follows slowly. */
  heat = 0;
  /** From the middle of the arena to its furthest corner. */
  radius = 20;
  /** For people who are sensitive to flashes and motion. */
  calm = false;
  private group = new THREE.Group();
  private mats: Record<Kind, THREE.MeshLambertMaterial> = { body: surface('body'), top: surface('top'), cover: surface('cover'), glow: surface('glow'), pad: surface('pad'), belt: surface('belt'), glass: surface('glass') };
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private field: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private ring = new THREE.Group(); // rocks and crystals, turns around the arena
  private rocks: THREE.InstancedMesh<THREE.IcosahedronGeometry, THREE.MeshLambertMaterial>;
  private crystals: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  private comets: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private spots = Array.from({ length: ROCKS }, () => {
    const a = Math.random() * 6.283, r = 46 + Math.random() * 50, s = 1 + Math.random() ** 2 * 6;
    return { x: Math.cos(a) * r, y: -14 + Math.random() * 44, z: Math.sin(a) * r, s, tall: 0.6 + Math.random(), turn: Math.random() * 6.283, spin: (Math.random() - 0.5) * 0.5 };
  });
  private springs = this.padRings();
  private light = this.lightAir();
  private sun = new THREE.DirectionalLight(0xfff0dd, 2.5);
  private hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.1);
  private rim = new THREE.DirectionalLight(0xffffff, 0.9);
  private scene: THREE.Scene;
  private current = -1;
  private wave = 0;
  /** All panes in one, in the order of the boxes. */
  private glass: THREE.Mesh | null = null;
  private panes: Panes | null = null;
  private paneCount = 0;
  private beltSpeed = 0;
  private last = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.mats.cover.vertexColors = true;
    scene.fog = new THREE.Fog(0x000000, 40, 140);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { ...shared, sky: { value: new THREE.Color() }, low: { value: new THREE.Color() }, cover: { value: new THREE.Color() }, moon: { value: new THREE.Vector3() } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: SHARED + SKY,
    }));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 1; // drawn after the arena, so covered pixels cost nothing

    this.field = new THREE.Mesh(new THREE.PlaneGeometry(130, 130, 72, 72).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide, uniforms: { ...shared, rise: { value: 1 } },
      vertexShader: `${SHARED} varying vec2 p; varying float lift;
        void main(){
          p = position.xz;
          lift = sin(p.x * .21 + flow * .7) * sin(p.y * .17 - flow * .5);
          float y = lift * (.25 + .5 * heat) + ring(p, 17., 3.) * 1.1;
          gl_Position = projectionMatrix * viewMatrix * vec4(p.x, ${(FALL.y - 0.4).toFixed(2)} + y, p.y, 1.);
        }`,
      fragmentShader: SHARED + FIELD,
    }));
    this.field.frustumCulled = false;
    this.field.renderOrder = 2;

    this.rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), ROCKS);
    this.crystals = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true }), ROCKS);
    this.comets = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 5).rotateX(-Math.PI / 2).translate(0, 0, -0.5), new THREE.MeshBasicMaterial({ ...additive }), COMETS);
    for (const mesh of [this.rocks, this.crystals, this.comets]) { mesh.frustumCulled = false; mesh.setColorAt(0, WHITE); }
    this.ring.add(this.rocks, this.crystals);

    const { sun } = this;
    sun.position.set(14, 34, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    const c = sun.shadow.camera;
    c.near = 5; c.far = 75;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    this.rim.position.set(-20, 6, -16); // coloured light from the other side
    scene.add(this.group, this.sky, this.field, this.ring, this.comets, this.motes(), this.beams(), this.springs, this.light, sun, this.rim, this.hemi);
  }

  /** Specks of light that rise from the energy field. The graphics card moves them. */
  private motes(): THREE.Mesh {
    const geo = new THREE.InstancedBufferGeometry(), base = new THREE.OctahedronGeometry(1, 0), seed = new Float32Array(MOTES * 4);
    geo.setAttribute('position', base.attributes.position);
    for (let i = 0; i < seed.length; i++) seed[i] = Math.random();
    geo.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
    geo.instanceCount = MOTES;
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      ...additive, uniforms: shared,
      vertexShader: `${SHARED} attribute vec4 seed; varying vec3 c;
        void main(){
          float t = fract(seed.z + flow * (.02 + .05 * seed.w)), a = seed.x * 6.283 + sin(flow * .2 + seed.w * 9.) * .15, r = 9. + 34. * seed.y;
          float on = step(seed.w, .25 + .75 * heat) * sin(t * 3.1416);
          vec3 at = vec3(cos(a) * r, -9. + 30. * t, sin(a) * r) + position * vec3(1., 1.8, 1.) * (.05 + .07 * seed.w) * (1. + heat) * on;
          c = mix(accent, seed.x > .5 ? glow : field * 1.5, step(.4, seed.w)) * (1.1 + heat);
          gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);
        }`,
      fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.); }',
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }

  /** Beams of light around the arena, only when the match is hot. */
  private beams(): THREE.Mesh {
    const geo = new THREE.InstancedBufferGeometry(), base = new THREE.CylinderGeometry(1, 0.35, 1, 10, 1, true).translate(0, 0.5, 0), id = new Float32Array(BEAMS);
    geo.index = base.index;
    for (const k of ['position', 'normal']) geo.setAttribute(k, base.attributes[k]);
    for (let i = 0; i < BEAMS; i++) id[i] = i / BEAMS;
    geo.setAttribute('id', new THREE.InstancedBufferAttribute(id, 1));
    geo.instanceCount = BEAMS;
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      ...additive, uniforms: shared,
      vertexShader: `${SHARED} attribute float id; varying vec3 c; varying vec3 n; varying vec3 e; varying float up;
        void main(){
          float on = smoothstep(.5, 1., heat), a = id * 6.283 + flow * .03, lean = .35 * sin(flow * .3 + id * 20.);
          up = position.y;
          vec3 q = vec3(position.x * 2.6 * on, up * 85., position.z * 2.6 * on);
          q.xz += vec2(cos(a + 1.57), sin(a + 1.57)) * lean * q.y;
          vec4 v = viewMatrix * vec4(q + vec3(cos(a) * 56., -12., sin(a) * 56.), 1.);
          n = normalize(mat3(viewMatrix) * normal); e = normalize(v.xyz);
          c = mix(accent, mod(id * ${BEAMS}., 2.) < 1. ? glow : field, .6) * on;
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: 'varying vec3 c; varying vec3 n; varying vec3 e; varying float up; void main(){ float f = abs(dot(n, e)); gl_FragColor = vec4(c * f * f * .5 * (1. - up) * smoothstep(0., .2, up), 1.); }',
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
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

  /** Rings that rise from the lift pads as high as they throw. */
  private padRings(): THREE.Mesh<THREE.InstancedBufferGeometry> {
    const geo = new THREE.InstancedBufferGeometry(), base = new THREE.TorusGeometry(1, 0.035, 6, 40).rotateX(Math.PI / 2);
    geo.index = base.index;
    geo.setAttribute('position', base.attributes.position);
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      ...additive, uniforms: shared,
      vertexShader: `${SHARED} attribute vec4 pad; attribute vec2 high; varying vec3 c;
        void main(){
          float t = fract(flow * .3 + high.y), on = sin(t * 3.1416);
          vec3 at = position * vec3(1., 1. + heat, 1.) * pad.w * mix(.5, .34, t);
          at.y += t * high.x * (1. + .6 * smoothstep(.5, .8, heat));
          c = accent * on * (.75 + .5 * heat);
          gl_Position = projectionMatrix * viewMatrix * vec4(at + pad.xyz, 1.);
        }`,
      fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c, 1.); }',
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }

  private buildPads(pads: Pad[]): Piece[] {
    const RINGS = 6, geo = this.springs.geometry, list = pads.flatMap((p) => Array.from({ length: RINGS }, (_, i) => [p.x, p.y, p.z, p.w, padHeight(p), i / RINGS]));
    this.springs.visible = pads.length > 0;
    geo.setAttribute('pad', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.slice(0, 4))), 4));
    geo.setAttribute('high', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.slice(4))), 2));
    geo.instanceCount = list.length;
    return pads.map((p) => ['pad', disc(p.w, 0.1).translate(p.x, p.y + 0.05, p.z)]);
  }

  build(index: number): void {
    if (index === this.current) return;
    this.current = index;
    const { palette: pal, boxes, pads = [], belts = [], zones } = ARENAS[index], { mats } = this;
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
    this.group.clear();
    const tones = (pal.covers ?? [pal.cover]).map((c) => new THREE.Color(c));
    let blocks = 0; // blocks come in pairs, one for each side
    const mid = (b: Box): [number, number, number] => [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2];
    this.buildZone(zones?.[0]);
    this.beltSpeed = belts.length ? Math.hypot(belts[0].vx, belts[0].vz) : 0;
    this.join(this.group, [
      ...boxes.flatMap((b) => (b.glass ? [] : pieces(b, b.kind === 'cover' ? tones[(blocks++ >> 1) % tones.length] : WHITE).map(([kind, geo]): Piece => [kind, geo.translate(...mid(b))]))),
      ...this.buildPads(pads), ...belts.map(strip),
    ]);
    const cam = this.sun.shadow.camera;
    const glass = boxes.filter((b) => b.glass).map((b) => block(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z, 2, 0.04).translate(...mid(b)));
    this.glass = this.panes = null;
    this.paneCount = glass.length;
    if (glass.length) {
      const all = mergeGeometries(glass);
      all.setAttribute('health0', new THREE.BufferAttribute(new Float32Array(all.attributes.position.count).fill(1), 1));
      this.glass = new THREE.Mesh(all, mats.glass);
      this.glass.receiveShadow = true;
      this.glass.renderOrder = 3;
      this.group.add(this.glass);
    }
    this.radius = Math.max(...boxes.flatMap((b) => [b.min.x, b.max.x].flatMap((x) => [b.min.z, b.max.z].map((z) => Math.hypot(x, z)))));
    cam.right = cam.top = this.radius + 2;
    cam.left = cam.bottom = -cam.right;
    cam.updateProjectionMatrix();
    mats.body.color.set(pal.body);
    mats.belt.color.set(pal.body).multiplyScalar(0.6);
    mats.pad.color.set(pal.body).multiplyScalar(0.4);
    mats.top.color.set(pal.top);
    mats.top.emissive.set(pal.top).multiplyScalar(0.08);
    mats.cover.emissive.set(pal.cover).multiplyScalar(0.1);
    shared.glow.value.set(pal.glow);
    shared.accent.value.set(pal.accent);
    shared.field.value.set(pal.field);
    shared.pattern.value = index % 3;
    const { sky, low, cover, moon } = this.sky.material.uniforms, a = index * 2.4 + 0.6;
    sky.value.set(pal.sky).multiplyScalar(0.7);
    low.value.set(pal.low);
    cover.value.set(pal.cover);
    moon.value.set(Math.cos(a), 0.55, Math.sin(a)).normalize();
    const rock = [pal.body, pal.cover, pal.top].map((c) => new THREE.Color(c)), gem = [pal.accent, pal.field, pal.glow].map((c) => new THREE.Color(c));
    for (let i = 0; i < ROCKS; i++) {
      this.rocks.setColorAt(i, rock[i % 3]);
      this.crystals.setColorAt(i, gem[i % 3]);
    }
    this.rocks.instanceColor!.needsUpdate = this.crystals.instanceColor!.needsUpdate = true;
    this.hemi.color.set(pal.glow).lerp(WHITE, 0.7);
    this.hemi.groundColor.set(pal.field).multiplyScalar(0.7);
    this.rim.color.set(pal.accent).lerp(col.set(pal.field), 0.5);
    (this.scene.fog as THREE.Fog).color.set(pal.low).multiplyScalar(0.8);
  }

  /** Draws all parts with the same surface at once. */
  private join(to: THREE.Object3D, list: Piece[]): void {
    for (const kind of new Set(list.map(([k]) => k))) {
      const mesh = new THREE.Mesh(mergeGeometries(list.flatMap(([k, geo]) => (k === kind ? [geo] : []))), this.mats[kind]);
      mesh.castShadow = mesh.receiveShadow = kind !== 'glow';
      to.add(mesh);
    }
  }

  /** Height of the energy field, and whether it rises at the end of a long fight. */
  setField(y: number, rising: boolean): void {
    this.field.position.y = y - 0.2;
    this.field.material.uniforms.rise.value = rising ? 2.5 : 1;
  }

  /** Shows the arena as it is at this time of the fight, in seconds. */
  follow(clock: number, panes: Panes): void {
    shared.run.value = clock * this.beltSpeed;
    if (!this.glass || panes === this.panes) return;
    this.panes = panes;
    const left = new Map(panes), all = this.glass.geometry.getAttribute('health0') as THREE.BufferAttribute;
    let from = 0;
    ARENAS[this.current].boxes.forEach((b, i) => {
      if (!b.glass) return;
      const to = from + all.count / this.paneCount;
      all.array.fill(Math.max(0, (left.get(i) ?? b.glass) / b.glass), from, to);
      from = to;
    });
    all.needsUpdate = true;
  }

  /** How loud the machines of the arena are at this place, from 0 to 1. */
  noise({ x, y, z }: V3): number {
    const far = (ARENAS[this.current].belts ?? []).map((b) => Math.hypot(Math.max(0, Math.abs(x - b.x) - b.w / 2), y - b.y, Math.max(0, Math.abs(z - b.z) - b.d / 2)));
    return Math.max(0, 1 - Math.min(...far) / 9) * 0.6;
  }

  fieldColor(): string { return ARENAS[this.current].palette.field; }

  /** The colours of the arena that effects may mix in. */
  hues(): string[] { const { glow, accent, field } = ARENAS[this.current].palette; return [accent, field, glow]; }

  /** A ring of light that runs through the energy field and over all platforms. */
  pulse(p: V3, strength = 1): void {
    shared.waves.value[this.wave++ % WAVES].set(p.x, p.z, shared.time.value, this.calm ? strength * 0.3 : strength);
  }

  /** detail: 1 normal, lower when pictures are slow. */
  update(time: number, detail = 1): void {
    const dt = Math.max(0, Math.min(0.1, time - this.last)), { heat, flow } = shared;
    this.last = time;
    const want = Math.min(this.heat, this.calm ? 0.25 : 1, detail < 0.6 ? 0.6 : 1);
    heat.value += (want - heat.value) * (1 - Math.exp(-1.5 * dt));
    const h = heat.value;
    shared.time.value = time;
    flow.value += dt * (1 + 2 * h);

    this.ring.rotation.y += dt * (0.006 + 0.05 * h * h);
    this.spots.forEach((s, i) => {
      const t = flow.value;
      pos.set(s.x, s.y + Math.sin(t * 0.35 + s.turn) * (0.8 + 2 * h), s.z);
      q.setFromEuler(e.set(s.turn + t * s.spin * 0.5, s.turn * 2 + t * s.spin, s.turn));
      this.rocks.setMatrixAt(i, m4.compose(pos, q, scl.set(s.s, s.s * s.tall, s.s)));
      // Crystals grow out of every second rock.
      const k = i % 2 ? 0 : s.s * (0.75 + 0.5 * h);
      this.crystals.setMatrixAt(i, m4.compose(pos, q, scl.set(k * 0.45, k * 2.1 * s.tall, k * 0.45)));
    });
    this.rocks.instanceMatrix.needsUpdate = this.crystals.instanceMatrix.needsUpdate = true;
    this.crystals.material.color.setScalar(1.1 + 1.5 * h);

    for (let i = 0; i < COMETS; i++) {
      // Each comet flies on its own line, then waits. More of them fly when it is hot.
      const every = 9 + i * 2.3, t = time / every + i * 0.37, n = Math.floor(t), f = (t - n) * every / 2.2;
      const a = n * 2.4 + i * 1.7, on = f < 1 && i < 1 + h * COMETS ? Math.sin(f * Math.PI) : 0;
      pos.set(Math.cos(a), 0, Math.sin(a)).multiplyScalar(115);
      const dir = scl.set(-Math.sin(a), -0.45, Math.cos(a)).normalize();
      pos.addScaledVector(dir, (f - 0.5) * 130).y += 62;
      q.setFromUnitVectors(FORWARD, dir);
      this.comets.setMatrixAt(i, m4.compose(pos, q, scl.set(0.55, 0.55, 26).multiplyScalar(on)));
      this.comets.setColorAt(i, col.copy(i % 2 ? shared.accent.value : shared.glow.value).lerp(WHITE, 0.4).multiplyScalar(1.6));
    }
    this.comets.instanceMatrix.needsUpdate = this.comets.instanceColor!.needsUpdate = true;
  }
}
