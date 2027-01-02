import * as THREE from 'three';
import type { Arena, Sheet } from '../../sim/arenas/arenas.ts';
import { BODY, SHEETS } from '../../sim/config.ts';
import type { Box, V3 } from '../../sim/math.ts';
import type { Match } from '../../sim/match/match.ts';
import { gust, sheetsAt } from '../../sim/mechanics.ts';

/*
 * The bed sheets of Laundry Day. The rules only know where they hang and when a gust lifts them. All sheets are one mesh that the graphics card moves:
 * they wave in the wind, make way for people, and shake when a bullet goes through.
 */

const MOST = 24, BODIES = 8, HITS = 8; // sheets of an arena, players, and the last bullets that went through one
const LONG = SHEETS.top - SHEETS.hem, ACROSS = 16, DOWN = 9;
/** Cloth and print. Not white: bright cloth in the sun would outshine everybody. */
const LOOKS = [['#c4beb4', '#c89a18'], ['#c4b0b4', '#b8204a'], ['#b4c4b4', '#1f8a4a'], ['#c8b868', '#c4beb4'], ['#bcb0c8', '#6a3ab8']].map((l) => l.map((c) => new THREE.Color(c)));

const MOVE = `attribute vec3 line; attribute float id; uniform float time; uniform float up; uniform float gale;
  uniform float swing[${MOST}]; uniform vec4 bodies[${BODIES}]; uniform vec4 hits[${HITS}]; uniform float ways[${HITS}];
  // p.x: metres along the line. p.y: metres down.
  vec3 cloth(vec2 p){
    vec2 along = line.z > .5 ? vec2(0., 1.) : vec2(1., 0.), n = along.yx, at = line.xy + along * p.x;
    float v = p.y / ${LONG.toFixed(2)}, k = line.x * .7 + line.y;
    float a = swing[int(id)] + .05 * sin(time * 1.1 + k) + up * (1.2 + .3 * v) + gale * .2 * (.5 + .5 * sin(time * 8. + k + p.x * .8));
    float o = (.09 * sin(time * 2.2 + p.x * 1.3 + k) + .04 * sin(time * 3.4 + p.x * 2.1 + v * 5.) + max(up, gale) * .12 * sin(time * 15. + p.x * 2.3 + v * 6.)) * v;
    for (int i = 0; i < ${BODIES}; i++) {
      vec2 d = bodies[i].xy - at;
      float side = dot(d, along), off = dot(d, n);
      o += dot(bodies[i].zw, n) * exp(-side * side * 1.8 - off * off * 1.2) * v * (2. - v) * (1. - up);
    }
    for (int i = 0; i < ${HITS}; i++) {
      float age = time - hits[i].w;
      if (age < 1.2) { float r = distance(vec3(at.x, ${SHEETS.top.toFixed(2)} - p.y, at.y), hits[i].xyz); o += ways[i] * .3 * exp(-age * 3.5 - r * 1.3) * cos(age * 15. - r * 4.) * min(1., v * 4.); }
    }
    float away = p.y * sin(a) + o * cos(a);
    return vec3(at.x + n.x * away, ${SHEETS.top.toFixed(2)} - p.y * cos(a) + o * sin(a), at.y + n.y * away);
  }`;
const COMMON = '#include <common>', PLACE = '#include <begin_vertex>';

export class Sheets {
  readonly group = new THREE.Group();
  /** For people who are sensitive to motion. */
  calm = false;
  private arena: Arena | null = null;
  private list: Sheet[] = [];
  private values = {
    time: { value: 0 }, up: { value: 0 }, gale: { value: 0 }, swing: { value: new Float32Array(MOST) }, fade: { value: new Float32Array(MOST).fill(1) },
    bodies: { value: Array.from({ length: BODIES }, () => new THREE.Vector4()) }, hits: { value: Array.from({ length: HITS }, () => new THREE.Vector4(0, 0, 0, -9)) }, ways: { value: new Float32Array(HITS) },
  };
  /** How strong the wind is now, from 0 to 1. */
  get wind(): number { return this.list.length ? this.values.gale.value : 0; }
  /** How loud the gust is, from 0 to 1. Its sign is quieter, but heard at once. Not less for people who are sensitive to motion, who see less of the sign. */
  blow = 0;
  private speed = new Float32Array(MOST);
  private clear: boolean[] = [];
  private next = 0;
  private clock = -1;
  private cloth: THREE.MeshLambertMaterial;
  private shade: THREE.MeshDepthMaterial;

  constructor(scene: THREE.Scene) {
    scene.add(this.group);
    this.cloth = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    this.cloth.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.values);
      s.vertexShader = s.vertexShader.replace(COMMON, `${COMMON}\n${MOVE} attribute vec3 tint; attribute vec3 ink; attribute float print; uniform float fade[${MOST}]; varying vec3 vTint; varying vec3 vInk; varying vec2 vAt; varying float vPrint; varying float vFade;`)
        .replace('#include <beginnormal_vertex>', 'vec3 here = cloth(position.xy); vec3 objectNormal = normalize(cross(cloth(position.xy + vec2(0., .08)) - here, cloth(position.xy + vec2(.08, 0.)) - here));')
        .replace(PLACE, 'vec3 transformed = here; vTint = tint; vInk = ink; vAt = position.xy; vPrint = print; vFade = fade[int(id)];');
      s.fragmentShader = s.fragmentShader.replace(COMMON, `${COMMON}\nvarying vec3 vTint; varying vec3 vInk; varying vec2 vAt; varying float vPrint; varying float vFade;
        float disc(vec2 p, vec2 r){ float d = length(p / r), w = (fwidth(vAt.x) + fwidth(vAt.y)) * .5 / min(r.x, r.y) + .001; return smoothstep(1. + w, 1. - w, d); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          if (vFade < .99 && vFade < fract(dot(floor(gl_FragCoord.xy), vec2(.5, .25)) + .125)) discard;
          float k = 0.; vec3 extra = vInk; vec2 p = vAt;
          if (vPrint < .5) { // ducks
            vec2 c = fract(p / vec2(1.6, 1.3) + vec2(step(1.3, mod(p.y, 2.6)) * .5, 0.)) * vec2(1.6, 1.3) - vec2(.8, .7);
            k = max(max(disc(c, vec2(.44, .25)), disc(c - vec2(.32, -.26), vec2(.2))), disc(c - vec2(-.42, -.12), vec2(.16, .1)));
            float beak = disc(c - vec2(.55, -.23), vec2(.13, .06)), eye = disc(c - vec2(.37, -.31), vec2(.04));
            extra = mix(vInk, vec3(.5, .06, .02), beak); extra = mix(extra, vec3(.02), eye); k = max(k, beak);
          } else if (vPrint < 1.5) { float s = abs(fract(p.y / .9) - .5); k = smoothstep(.27, .25, s); } // stripes
          else if (vPrint < 2.5) { vec2 c = fract(p / .9 + vec2(step(.9, mod(p.y, 1.8)) * .5, 0.)) - .5; k = disc(c, vec2(.24)); } // dots
          else if (vPrint < 3.5) { vec2 c = step(.5, fract(p / 1.1)); k = (c.x + c.y) * .5; } // checks
          else { vec2 c = (fract(p / 1.3 + vec2(step(1.3, mod(p.y, 2.6)) * .5, 0.)) - .5) * 1.3; float a = atan(c.y, c.x), r = length(c) / (.3 + .1 * cos(a * 5.)); k = smoothstep(1.05, .95, r); extra = mix(vInk, vTint, disc(c, vec2(.1))); } // flowers
          if (vAt.y > ${(LONG - 0.12).toFixed(2)}) { k = 1.; extra = vInk; }
          diffuseColor.rgb = mix(vTint, extra, k);`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * .2;'); // light comes through
    };
    this.shade = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide });
    this.shade.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.values);
      s.vertexShader = s.vertexShader.replace(COMMON, `${COMMON}\n${MOVE}`).replace(PLACE, 'vec3 transformed = cloth(position.xy);');
    };
  }

  /** A small shape with the surface of the sheets or that of their shadow, see View.prepare. Like the sheets it has no normals, or three.js would make another shader. */
  sample(shade = false): THREE.Mesh { return new THREE.Mesh(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3()]), shade ? this.shade : this.cloth); }

  private build(arena: Arena): void {
    this.arena = arena;
    this.blow = 0;
    this.list = (arena.sheets ?? []).slice(0, MOST);
    for (const o of this.group.children) (o as THREE.Mesh).geometry.dispose();
    this.group.clear();
    this.clear = this.list.map(() => false);
    this.speed.fill(0); this.values.swing.value.fill(0); this.values.fade.value.fill(1);
    for (const h of this.values.hits.value) h.w = -9;
    if (!this.list.length) return;
    const geo = new THREE.BufferGeometry(), at: number[] = [], line: number[] = [], id: number[] = [], tint: number[] = [], ink: number[] = [], print: number[] = [], faces: number[] = [];
    this.list.forEach(({ x, z, w, along }, i) => {
      const look = (i >> 1) * 3 % LOOKS.length, [cloth, color] = LOOKS[look], from = i * (ACROSS + 1) * (DOWN + 1); // both sides have the same
      for (let d = 0; d <= DOWN; d++) for (let a = 0; a <= ACROSS; a++) {
        at.push((a / ACROSS - 0.5) * w, (d / DOWN) * LONG, 0); line.push(x, z, along === 'z' ? 1 : 0); id.push(i); tint.push(cloth.r, cloth.g, cloth.b); ink.push(color.r, color.g, color.b); print.push(look);
        const n = from + d * (ACROSS + 1) + a;
        if (d < DOWN && a < ACROSS) faces.push(n, n + 1, n + ACROSS + 1, n + 1, n + ACROSS + 2, n + ACROSS + 1);
      }
    });
    for (const [name, list, size] of [['position', at, 3], ['line', line, 3], ['id', id, 1], ['tint', tint, 3], ['ink', ink, 3], ['print', print, 1]] as const) geo.setAttribute(name, new THREE.BufferAttribute(new Float32Array(list), size));
    geo.setIndex(faces);
    const mesh = new THREE.Mesh(geo, this.cloth);
    mesh.customDepthMaterial = this.shade;
    mesh.castShadow = true; // but none falls on it, or its own would draw lines on every fold
    mesh.frustumCulled = false;
    this.group.add(mesh);
  }

  /**
   * clock: of the fight, with parts of steps. spots: where the feet of the players are drawn. eye: the camera while it is behind a player, whose feet are at follows. A sheet
   * between them, or one that this player stands in, would hide everything, so one sees through it.
   */
  update(m: Match, clock: number, spots: V3[], eye: V3 | null, follows: V3, time: number, dt: number): void {
    if (m.arena !== this.arena) this.build(m.arena);
    if (!this.list.length) return;
    const { values: v, list } = this, { up, sign } = gust(clock), { bodies, hits, ways, swing, fade } = v, calm = this.calm ? 0.35 : 1;
    v.time.value = time;
    const now = (was: number, wind: number): number => (m.waits ? Math.max(0, was - dt / 0.3) : wind); // the clock stands still while the match waits, and they would stay up until somebody moves
    v.up.value = now(v.up.value, up);
    v.gale.value = now(v.gale.value, Math.max(sign, up) * calm);
    this.blow = Math.max(Math.sqrt(sign) * 0.7, up, gust(clock + 1).up > up ? 0.7 : 0); // no breath between the sign and the gust
    bodies.value.forEach((b, i) => {
      const p = m.players[i], on = p?.alive && p.pos.y < SHEETS.top, k = 0.09;
      b.set(spots[i]?.x ?? 0, spots[i]?.z ?? 0, on ? p.vel.x * k : 0, on ? p.vel.z * k : 0);
    });
    const step = m.clock !== this.clock; // a bullet counts once, also when there are more pictures than steps
    this.clock = m.clock;
    list.forEach((s, i) => {
      const n = s.along === 'x' ? 'z' : 'x', o = s.along, inside = (at: V3, room = 0): boolean => Math.abs(at[o] - s[o]) < s.w / 2 + room;
      for (const p of step ? m.players : []) if (p.alive && p.pos.y < SHEETS.top - 0.5 && (p.prev[n] - s[n]) * (p.pos[n] - s[n]) <= 0 && p.prev[n] !== p.pos[n] && inside(p.pos, 0.3)) this.speed[i] += p.vel[n] * 0.14;
      for (const b of step && up < 0.5 ? m.bullets : []) {
        if ((b.prev[n] - s[n]) * (b.pos[n] - s[n]) > 0 || b.prev[n] === b.pos[n]) continue;
        const t = (s[n] - b.prev[n]) / (b.pos[n] - b.prev[n]), y = b.prev.y + (b.pos.y - b.prev.y) * t, a = b.prev[o] + (b.pos[o] - b.prev[o]) * t;
        if (y > SHEETS.top || y < SHEETS.hem || Math.abs(a - s[o]) > s.w / 2) continue;
        const k = this.next++ % HITS, way = Math.sign(b.vel[n]);
        hits.value[k].set(o === 'x' ? a : s.x, y, o === 'x' ? s.z : a, time);
        ways.value[k] = way * calm;
        this.speed[i] += way * 0.25;
      }
      this.speed[i] += (-swing.value[i] * 30 - this.speed[i] * 2.6) * dt;
      swing.value[i] = THREE.MathUtils.clamp(swing.value[i] + this.speed[i] * dt * calm, -0.7, 0.7);
      let clear = false;
      if (eye) {
        const from = eye[n] - s[n], to = follows[n] - s[n], t = from / (from - to), side = eye[o] + (follows[o] - eye[o]) * t;
        clear = (from * to < 0 && Math.abs(side - s[o]) < s.w / 2 + 0.9) || ((Math.abs(to) < BODY.half + 0.2 || Math.abs(from) < 0.4) && (inside(follows, 0.9) || inside(eye, 0.9)));
      }
      this.clear[i] = clear;
      fade.value[i] += ((clear ? 0.2 : 1) - fade.value[i]) * (1 - Math.exp(-16 * dt));
    });
  }

  /** What hides people on this screen, besides the boxes. */
  hides(m: Match): Box[] { return m.arena.sheets ? sheetsAt(m.arena, m.waits ? 0 : m.clock).filter((_, i) => !this.clear[i]) : []; }
}
