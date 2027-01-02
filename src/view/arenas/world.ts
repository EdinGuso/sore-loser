import * as THREE from 'three';
import { ARENAS } from '../../sim/arenas/arenas.ts';
import type { Arena } from '../../sim/arenas/arenas.ts';
import { FALL } from '../../sim/config.ts';
import type { V3 } from '../../sim/math.ts';
import { ArenaView } from './arena.ts';
import { additive, SHARED, shared, WAVES } from './surfaces.ts';

const ROCKS = 10, BEAMS = 6;
const WHITE = new THREE.Color('#ffffff');
const col = new THREE.Color();

// Players and bullets have to stand out, so the sky and the field stay darker than the platforms and hardly move.
// late: 1 in an arena with a low sun. There the sky is bright, but pale, see the test of the colours.
const SKY = `uniform vec3 sky; uniform vec3 low; uniform vec3 cover; uniform vec3 moon; uniform vec3 sun; uniform float late; varying vec3 d;
  float h(vec3 p){ return fract(sin(dot(p, vec3(12.9,78.2,37.7))) * 43758.5); }
  void main(){
    vec3 v = normalize(d);
    float up = v.y;
    vec3 c = mix(low * mix(.45 + .1 * heat, 1., late), sky, smoothstep(-.05, .45, up));
    c = mix(c, mix(sky * .3, mix(sky, low, .08) * .62, late) + field * .03, smoothstep(.02, -.3, up)); // dark below, so that the energy field stands out
    c = mix(c, sun, late * .6 * smoothstep(.01, .13, up) * smoothstep(.45, .13, up)); // gold above the horizon. The horizon itself is low, which has to differ from the floor, or nobody sees where that ends
    if (up > 0.) {
      // Soft clouds made of bent waves
      vec3 n = v * 2.3 + vec3(0., 0., time * .01);
      n += .6 * sin(n.yzx * 1.7);
      n += .6 * sin(n.yzx * 1.7 + 2.);
      float cloud = .5 + .5 * sin(n.x * 1.4 + n.y * 1.1);
      c += mix(mix(field, cover, .5 + .5 * sin(n.z * 1.3)), sun, late) * cloud * cloud * smoothstep(.04, .4, up) * (.08 + .1 * heat);
      // A dim planet
      vec3 side = normalize(cross(moon, vec3(0., 1., 0.)));
      vec2 b = vec2(dot(v, side), dot(v, cross(side, moon))) / .17;
      float r = dot(b, b), ball = smoothstep(1., .96, r) * step(0., dot(v, moon));
      c = mix(c, mix(sky, cover, .05 + .2 * smoothstep(-.4, 1., dot(vec3(b, sqrt(max(0., 1. - r))), vec3(-.6, .55, .45)))), ball * (1. - late));
      // Or a late sun
      float near = max(0., dot(v, moon));
      c = mix(c, sun, late * max(smoothstep(.9955, .9965, near), .35 * pow(near, 5.) + .4 * pow(near, 60.)));
      // A few stars
      vec3 g = floor(v * 80.);
      c += step(.998, h(g)) * smoothstep(.4, .05, length(fract(v * 80.) - .5)) * .5 * smoothstep(0., .2, up) * (1. - ball) * (1. - late);
    }
    gl_FragColor = vec4(c + (h(v * 900.) - .5) * .004, 1.); // a trace of noise hides steps in the dark colours
  }`;

const FIELD = `varying vec2 p;
  uniform float rise; void main(){
    float r = length(p), fade = smoothstep(64., 14., r);
    if (fade <= 0.) discard;
    vec2 g = abs(fract(p / 3.) - .5) / fwidth(p / 3.);
    float line = 1. - min(min(g.x, g.y), 1.), hit = ring(p, 17., 1.8);
    // Wide veins of light that flow into each other
    vec2 w = p * .11;
    w += .8 * sin(w.yx * 1.6 + vec2(time * .2, -time * .15));
    float vein = pow(1. - abs(sin(w.x + w.y)), 6.);
    vec3 c = field * (.12 + hit) + mix(field, accent, .4) * vein * (.05 + .08 * heat) + field * line * (.16 + .14 * heat + hit);
    gl_FragColor = vec4(rise * c * fade, 1.);
  }`;

/** A carpet of lava: dark crust that drifts on glowing lava, bubbles, and the pattern, border and tassels of a carpet woven in. Outside lie dark boards. */
const LAVA = `varying vec2 p; uniform float rise;
  float zigzag(float across, float along, float wide){ return smoothstep(.3, .12, abs(across - (abs(fract(along / 2.4) - .5) * 2. - .5) * wide)); }
  void main(){
    vec2 q = abs(p), k = p * .3;
    float edge = min(38. - q.x, 36. - q.y);
    k += .8 * sin(k.yx * 1.3 + vec2(time * .13, -time * .1));
    k += .45 * sin(k.yx * 2.7 + vec2(-time * .11, time * .15) + 2.);
    k += .2 * sin(k.yx * 6.1 + 1.);
    float crack = min(abs(sin(k.x * 1.2)), abs(sin(k.y * 1.2 + .7 * sin(k.x)))), hot = smoothstep(.5, .06, crack), white = smoothstep(.16, .0, crack);
    // One bubble in each square, each with its own beat
    vec2 c = floor(p / 4.5), id = fract(sin(vec2(dot(c, vec2(127.1, 311.7)), dot(c, vec2(269.5, 183.3)))) * 43758.5);
    float age = fract(time * .22 + id.x), size = .2 + .75 * age, far = length(p - (c + .3 + .4 * id) * 4.5), pop = smoothstep(1., .9, age);
    float bubble = smoothstep(size, size - .12, far) * pop * step(.35, id.y), rim = bubble * smoothstep(size - .3, size - .06, far);
    hot = max(hot, bubble * .75);
    // The pattern lies in stripes around the middle, like on a carpet
    float line = min(abs(edge - 1.4), min(abs(edge - 5.), min(abs(edge - 15.), abs(edge - 18.6))));
    float woven = max(smoothstep(.26, .12, line), max(zigzag(edge - 3.2, q.x > q.y + 2. ? p.y : p.x, 2.), zigzag(edge - 16.8, q.x > q.y + 2. ? p.y : p.x, 2.)));
    vec3 lava = mix(vec3(.05, .008, .012), field, .1 + .9 * hot) + vec3(1., .62, .12) * (white * .75 + rim * .6 + woven * (.12 + .3 * hot)) + field * woven * .3 + field * ring(p, 17., 1.8);
    // Tassels at both ends, and the boards
    float tassel = step(q.x, 40.) * step(38., q.x) * step(.45, fract(p.y / 1.2)) * step(q.y, 36.);
    vec3 wood = vec3(.05, .025, .02) * (.7 + .6 * fract(floor(p.y / 3.) * .37)) * smoothstep(.0, .06, abs(fract(p.y / 3.) - .5));
    gl_FragColor = vec4(mix(mix(wood, vec3(.9, .5, .2) * .6, tassel), lava * (rise > 1. ? 1.1 : 1.), smoothstep(-.05, .05, edge)), smoothstep(65., 55., length(p)));
    gl_FragColor.rgb *= gl_FragColor.a;
  }`;

/** Sky, floating rocks and the energy field that throws players back up. */
export class World {
  /** From 0 (clean) to 1 (chaos), see heatOf. The picture follows slowly. */
  heat = 0;
  /** For people who are sensitive to flashes and motion. */
  calm = false;
  readonly arena = new ArenaView();
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private field: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private energy: THREE.ShaderMaterial;
  private lava: THREE.ShaderMaterial;
  private rocks: THREE.InstancedMesh<THREE.IcosahedronGeometry, THREE.MeshLambertMaterial>;
  private hemiColor = new THREE.Color();
  private sunColor = new THREE.Color(0xfff0dd);
  readonly sun = new THREE.DirectionalLight(0xfff0dd, 2.5);
  private hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.1);
  private rim = new THREE.DirectionalLight(0xffffff, 0.9);
  private scene: THREE.Scene;
  private current: Arena | null = null;
  private team = 0;
  private wave = 0;
  private last = 0;

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    scene.fog = new THREE.Fog(0x000000, 40, 140);
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(180, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { ...shared, sky: { value: new THREE.Color() }, low: { value: new THREE.Color() }, cover: { value: new THREE.Color() }, moon: { value: new THREE.Vector3() }, sun: { value: new THREE.Color() }, late: { value: 0 } },
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
      fragmentShader: SHARED + SKY,
    }));
    this.sky.frustumCulled = false;
    this.sky.renderOrder = 1; // drawn after the arena, so covered pixels cost nothing

    this.field = new THREE.Mesh(new THREE.PlaneGeometry(130, 130, 48, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      ...additive, side: THREE.DoubleSide, uniforms: { ...shared, rise: { value: 1 } },
      vertexShader: `${SHARED} varying vec2 p;
        void main(){
          p = position.xz;
          float y = .25 * sin(p.x * .21 + time * .5) * sin(p.y * .17 - time * .4) + ring(p, 17., 3.) * 1.1;
          gl_Position = projectionMatrix * viewMatrix * vec4(p.x, modelMatrix[3].y + y, p.y, 1.);
        }`,
      fragmentShader: SHARED + FIELD,
    }));
    this.field.position.y = FALL.y;
    this.field.frustumCulled = false;
    this.field.renderOrder = -2; // behind the steam, see arena.ts
    this.energy = this.field.material;
    // The opposite of light that is added: it covers what is below it, so it comes before everything else that one can see through.
    this.lava = new THREE.ShaderMaterial({ ...additive, side: THREE.DoubleSide, blending: THREE.NormalBlending, premultipliedAlpha: true, uniforms: this.field.material.uniforms, vertexShader: this.field.material.vertexShader, fragmentShader: SHARED + LAVA });

    // Dark, far away and above eye level, so that nobody takes them for a player or a platform.
    this.rocks = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshLambertMaterial({ flatShading: true, fog: false }), ROCKS);
    this.rocks.frustumCulled = false;
    for (let i = 0; i < ROCKS; i++) {
      const a = ((i + Math.random() * 0.7) / ROCKS) * 6.283, r = 85 + Math.random() * 40, s = 2.5 + Math.random() ** 2 * 5;
      this.rocks.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * r, 10 + Math.random() * 35, Math.sin(a) * r),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(a * 7, a * 5, a * 3)), new THREE.Vector3(s, s * (0.6 + Math.random()), s)));
    }

    const { sun } = this;
    sun.position.set(14, 34, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1536, 1536);
    const c = sun.shadow.camera;
    c.near = 5; c.far = 75;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    this.rim.position.set(-20, 6, -16); // coloured light from the other side
    scene.add(this.arena.group, this.sky, this.field, this.rocks, this.beams(), sun, this.rim, this.hemi);
  }

  /** Thin beams of light far around the arena, only when the match is hot. */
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
          float on = smoothstep(.5, 1., heat), a = id * 6.283 + time * .02, lean = .2 * sin(time * .15 + id * 20.);
          up = position.y;
          vec3 q = vec3(position.x * 2. * on, up * 85., position.z * 2. * on);
          q.xz += vec2(cos(a + 1.57), sin(a + 1.57)) * lean * q.y;
          vec4 v = viewMatrix * vec4(q + vec3(cos(a) * 75., -12., sin(a) * 75.), 1.);
          n = normalize(mat3(viewMatrix) * normal); e = normalize(v.xyz);
          c = mix(accent, mod(id * ${BEAMS}., 2.) < 1. ? glow : field, .6) * on;
          gl_Position = projectionMatrix * v;
        }`,
      fragmentShader: 'varying vec3 c; varying vec3 n; varying vec3 e; varying float up; void main(){ float f = abs(dot(n, e)); gl_FragColor = vec4(c * f * f * .16 * (1. - up) * smoothstep(0., .2, up), 1.); }',
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }

  /** The lava, for its shader, see View.prepare. */
  sample(): THREE.Mesh { return new THREE.Mesh(this.field.geometry, this.lava); }

  /** team: whose screen it is. */
  build(arena: Arena, team: number): void {
    if (arena === this.current && team === this.team) return;
    this.current = arena;
    this.team = team;
    const { palette: pal } = arena, index = Math.max(0, ARENAS.findIndex((a) => a.name === arena.name)); // by name, for a large version. The shooting range is not in the list
    this.arena.build(arena, team);
    const { camera } = this.sun.shadow;
    camera.right = camera.top = this.arena.radius + 2;
    camera.left = camera.bottom = -camera.right;
    camera.updateProjectionMatrix();
    shared.glow.value.set(pal.glow);
    shared.accent.value.set(pal.accent);
    shared.field.value.set(pal.field);
    shared.pattern.value = index % 3;
    this.field.material = pal.lava ? this.lava : this.energy;
    const { sky, low, cover, moon, sun, late } = this.sky.material.uniforms, a = index * 2.4 + 0.6;
    sky.value.set(pal.sky).multiplyScalar(0.7);
    low.value.set(pal.low);
    cover.value.set(pal.cover);
    late.value = pal.sun ? 1 : 0;
    sun.value.set(pal.sun ?? '#fff0dd');
    this.sunColor.copy(sun.value);
    this.sun.intensity = pal.sun ? 2.8 : 2.5;
    if (pal.sun) { moon.value.set(0.3, 0.2, 1).normalize(); this.sun.position.set(9, 24, 30); } // beside the arena, so that it is behind neither team
    else { moon.value.set(Math.cos(a), 0.55, Math.sin(a)).normalize(); this.sun.position.set(14, 34, 10); }
    this.rocks.material.color.set(pal.body).multiplyScalar(0.8);
    this.hemiColor.set(pal.sun ? pal.sky : pal.glow).lerp(WHITE, pal.sun ? 0.55 : 0.7);
    this.hemi.intensity = pal.sun ? 1.4 : 1.1;
    this.hemi.groundColor.set(pal.sun ? pal.sky : pal.field).lerp(WHITE, pal.sun ? 0.4 : 0).multiplyScalar(0.7);
    this.rim.color.set(pal.accent).lerp(col.set(pal.field), 0.5);
    (this.scene.fog as THREE.Fog).color.set(pal.low).multiplyScalar(0.8);
  }

  /** Height of the energy field, and whether it rises at the end of a long fight. */
  setField(y: number, rising: boolean): void {
    this.field.position.y = y;
    this.field.material.uniforms.rise.value = rising ? 2.5 : 1;
  }

  fieldColor(): string { return this.current!.palette.field; }

  /** The colours of the arena that effects may mix in. */
  hues(): string[] { const { glow, accent, field } = this.current!.palette; return [accent, field, glow]; }

  private ringAt = -9; // when the last ring began
  /** A ring of light that runs through the energy field and over all platforms. spare: not when another one has just begun, because many of them make everything flash. */
  pulse(p: V3, strength = 1, spare = false): void {
    const now = shared.time.value;
    if (shared.dim.value || (spare && now - this.ringAt < 1)) return;
    this.ringAt = now;
    shared.waves.value[this.wave++ % WAVES].set(p.x, p.z, now, this.calm ? strength * 0.3 : strength);
  }

  /** slow: whether pictures are. */
  update(time: number, slow = false): void {
    const dt = Math.max(0, Math.min(0.1, time - this.last)), { heat, flow } = shared;
    this.last = time;
    const want = Math.min(this.heat, this.calm ? 0.25 : 1, slow ? 0.6 : 1);
    heat.value += (want - heat.value) * (1 - Math.exp(-1.5 * dt));
    const h = heat.value;
    shared.time.value = time;
    flow.value += dt * (1 + 2 * h);

    this.rocks.rotation.y += dt * 0.004;
    // The light takes on the colours of the arena, but only a little: players have to keep theirs.
    this.hemi.color.copy(this.hemiColor).lerp(this.sky.material.uniforms.cover.value as THREE.Color, h * h * (0.2 + 0.1 * Math.sin(flow.value * 0.25)));
    this.sun.color.copy(this.sunColor).lerp(shared.glow.value, h * h * (0.25 + 0.15 * Math.sin(flow.value * 0.2 + 2)));
  }
}
