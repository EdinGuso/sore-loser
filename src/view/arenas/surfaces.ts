import * as THREE from 'three';

export const WAVES = 4;
/** Values that sky, energy field and platforms share. Changing one here changes it everywhere. */
export const shared = {
  time: { value: 0 },
  flow: { value: 0 }, // like time, but runs faster when the match is hot
  heat: { value: 0 },
  calm: { value: 0 }, // 1 for people who are sensitive to motion
  dim: { value: 0 }, // 1 with the least flashing
  glow: { value: new THREE.Color() },
  accent: { value: new THREE.Color() },
  field: { value: new THREE.Color() },
  pattern: { value: 0 },
  mat: { value: 0 }, // shooting range: 1 while somebody is on the mat
  run: { value: 0 }, // metres that the belts have moved
  page: { value: 0 }, // Pop-up Book: from this x on the sea is printed, before it the land
  waves: { value: Array.from({ length: WAVES }, () => new THREE.Vector4(0, 0, -10, 0)) }, // x, z, start time, strength
};
/**
 * With the least flashing, the last step for every dot of the picture, c: where four fifths of a colour or more are red, a flash of it counts on its own, also when it is weak.
 * So red gets paler until it is three quarters. Green alone would turn a red floor into the colour of the orange team.
 */
export const LESS_RED = 'float pale = dim * max(0., c.r / 3. - c.g - c.b) / 2.; c.g += pale; c.b += pale;';
/** For everything that only adds light. */
export const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false } as const;
/** With the least flashing: most of what is behind it shows through, so that it is not much brighter than a dark wall and not much darker than a white floor. */
export const soft = { transparent: true, opacity: 0.28, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
export const SHARED = `uniform float time; uniform float flow; uniform float heat; uniform float calm; uniform float dim; uniform vec3 glow; uniform vec3 accent; uniform vec3 field;
  uniform int pattern; uniform float run; uniform float page; uniform float mat; uniform vec4 waves[${WAVES}];
  float ring(vec2 p, float speed, float wide){
    float k = 0.;
    for (int i = 0; i < ${WAVES}; i++) {
      float age = time - waves[i].z;
      if (age < 1.8) k += waves[i].w * (1. - age / 1.8) * smoothstep(wide, 0., abs(length(p - waves[i].xy) - age * speed));
    }
    return k;
  }`;

// What each kind of surface adds to its plain colour. at: place inside the box, ext: half the size of the box.
const LOOKS = {
  // Dark sides, lit from below by the energy field.
  body: `float low = smoothstep(ext.y, -ext.y, at.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, field, low * .25);
    vec2 e = ext.xz - abs(at.xz); float edge = min(e.x, e.y), aa = fwidth(edge) + .01, under = step(at.y, .02 - ext.y);
    totalEmissiveRadiance += field * (low * low * (.1 + .2 * heat) * (1. - .7 * under) + under * smoothstep(.06 + aa, .06, abs(edge - .7)) * (.6 + .6 * heat));`,
  // A line along the edge and a soft pattern. The colour stays within 10%, so that players stand out.
  top: `vec2 e = ext.xz - abs(at.xz); float edge = min(e.x, e.y), aa = fwidth(edge) + .01, up = step(ext.y - .02, at.y);
    float s = pattern == 0 ? at.x + at.z : pattern == 1 ? length(at.xz) * 1.3 : abs(at.z) + at.x;
    float w = fwidth(s) + .02, band = smoothstep(.5 - w, .5 + w, abs(fract(s / 2.4) - .5) * 2.);
    diffuseColor.rgb *= 1. + up * (band * .16 - .08) * smoothstep(.55, .6, edge);
    float line = up * smoothstep(.05 + aa, .05, abs(edge - .5));
    totalEmissiveRadiance += glow * line * (.3 + .1 * sin(flow * 1.6 + place.x * .3) + .3 * heat) + glow * up * .1 * smoothstep(1.6, 0., edge);
    totalEmissiveRadiance += glow * up * ring(place.xz, 22., 2.2) * .35;`,
  // Bright bevels, a little lighter at the top.
  cover: `vec3 e = ext - abs(at); float edge = max(min(e.x, e.y), min(max(e.x, e.y), e.z)), aa = fwidth(edge) + .01;
    diffuseColor.rgb *= .82 + .3 * smoothstep(-ext.y, ext.y, at.y);
    totalEmissiveRadiance += mix(glow, accent, .25) * smoothstep(.07 + aa, .07, edge) * (.45 + .35 * heat + .1 * sin(flow * 1.6 + place.z * .4));
    totalEmissiveRadiance += glow * ring(place.xz, 22., 2.2) * .35;`,
  // Decoration: dull and without light, so that nobody takes it for a block or a platform.
  prop: `diffuseColor.rgb *= .85 + .25 * smoothstep(-ext.y, ext.y, at.y);
    totalEmissiveRadiance += diffuseColor.rgb * .08 + glow * ring(place.xz, 22., 2.2) * .2;`,
  // The glowing edge breathes. When hot, light runs along it and the colours change.
  glow: `float run = sin(length(place.xz) * .45 - flow * 1.7), turn = sin(place.x * .16 + place.z * .11 + flow * .6);
    vec3 c = mix(glow, accent, smoothstep(.0, .9, turn) * (.35 + .65 * heat));
    c = mix(c, field * 1.4, smoothstep(.1, .9, -turn) * heat);
    totalEmissiveRadiance = c * (1. + .12 * sin(flow * 1.6) + .9 * heat * pow(max(run, 0.), 6.)) + mix(accent, vec3(1.), .4) * ring(place.xz, 22., 3.) * 1.6;
    diffuseColor.rgb = vec3(0.);`,
  // Lift pad: rings of light run inwards and seem to push up.
  pad: `float r = length(at.xz) / ext.x, up = step(ext.y - .02, at.y), aa = fwidth(r) + .01;
    float run = fract(r * 1.6 + flow * .9 * (1. - dim)), wave = smoothstep(.55, .9, run) * smoothstep(1., .94, run);
    totalEmissiveRadiance += accent * (up * (wave * .5 * smoothstep(1., .75, r) + smoothstep(.24 + aa, .24, r) * .45) + smoothstep(.88 - aa, .88, r) * .8);`,
  // The mat of the shooting range: a shield that stands still, because all that moves upwards or inwards is a lift pad. It fills with light while somebody is on it.
  mat: `float r = length(at.xz) / ext.x, up = step(ext.y - .02, at.y), aa = fwidth(r) + .01; vec2 q = at.xz / ext.x;
    vec2 y = (q.y + .02) / vec2(.74, .54), wide = .85 * mix(clamp((y + 1.) / .3, 0., 1.), 1. - pow(clamp(y, 0., 1.), vec2(2.6)), step(0., y)) * step(-1., y);
    vec2 form = smoothstep(0., 2. * aa, wide * vec2(.74, .54) - abs(q.x));
    float shield = up * (form.x - form.y * (1. - .4 * mat)), rim = up * smoothstep(.9 - aa, .9, r);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02), up * step(r, .9) * .5);
    totalEmissiveRadiance += mix(glow * .6, field, mat) * (shield + rim) * (1. + .4 * mat);`,
  // The top of what moves: a plain one with stripes along the rim
  moving: `vec2 e = ext.xz - abs(at.xz); float edge = min(e.x, e.y), aa = fwidth(edge) + .01, up = step(ext.y - .02, at.y), s = (at.x + at.z) * 1.1, w = fwidth(s) + .02;
    float rim = up * smoothstep(.5 + aa, .5, edge), dash = smoothstep(.5 - w, .5 + w, abs(fract(s) - .5) * 2.);
    diffuseColor.rgb *= 1. - .75 * rim;
    totalEmissiveRadiance += accent * rim * dash * (.55 + .3 * heat) + glow * up * (.1 * smoothstep(1.6, 0., edge) + ring(place.xz, 22., 2.2) * .35);`,
  // Ice: pale and shiny, with the scratches of those who slid over it
  ice: `vec2 e = ext.xz - abs(at.xz); float edge = min(e.x, e.y), aa = fwidth(edge) + .01, up = step(ext.y - .02, at.y);
    vec2 p = place.xz, k = abs(fract(p.yx * .11 + .3) - .5), l = abs(fract(vec2(p.x * .23 + p.y * .11 + k.x * .8, p.y * .19 - p.x * .07 - k.y * 1.1)) - .5);
    float scratch = smoothstep(.012 + fwidth(l.x), .004, l.x) + smoothstep(.012 + fwidth(l.y), .004, l.y);
    float shine = pow(1. - abs(normalize(vViewPosition).y), 3.), glint = smoothstep(.9, 1., sin(p.x * .5 + p.y * .35 + vViewPosition.x * .12));
    diffuseColor.rgb *= 1. - up * (.12 * smoothstep(.3, .7, sin(p.x * .31 + 1.7 * sin(p.y * .23))));
    totalEmissiveRadiance += up * (mix(glow, field, .3) * shine * .16 + glow * scratch * .11 + glow * .12 * glint + glow * (.13 * smoothstep(1.8, 0., edge) + smoothstep(.05 + aa, .05, abs(edge - .5)) * (.2 + .25 * heat) + ring(place.xz, 22., 2.2) * .3));`,
  // Bouncy wall: diamonds of light run out of its sides and seem to push away. Lift pads do the same upwards.
  jelly: `vec3 e = ext - abs(at); float side = step(.12, e.y), u = e.x < e.z ? at.z : at.x, wide = e.x < e.z ? ext.z : ext.x;
    float n = max(1., floor(wide / min(1.4, ext.y * 1.3) + .5)), c = (fract((u + wide) / (2. * wide) * n) - .5) * 2. * wide / n;
    float r = abs(c) * ext.y * n / wide + abs(at.y), size = 1.25 * ext.y, aa = fwidth(r / size) + .02, run = fract(r / size * 1.7 - flow * .8);
    float wave = smoothstep(.5 - aa, .5, run) * smoothstep(1., 1. - aa, run) * smoothstep(1.15, .85, r / size);
    float edge = max(min(e.x, e.y), min(max(e.x, e.y), e.z));
    diffuseColor.rgb *= .8 + .35 * smoothstep(-ext.y, ext.y, at.y);
    diffuseColor.rgb = mix(diffuseColor.rgb, accent * .5, side * wave * .8);
    totalEmissiveRadiance += accent * (side * wave * (.45 + .35 * heat) + smoothstep(.16, .1, edge) * (.4 + .3 * heat)) + glow * ring(place.xz, 22., 2.2) * .35;`,
  // A gate: a block with stripes at its upper end
  gate: `vec3 e = ext - abs(at); float edge = max(min(e.x, e.y), min(max(e.x, e.y), e.z)), aa = fwidth(edge) + .01, s = (at.x + at.z + at.y) * 1.1, w = fwidth(s) + .02;
    float top = smoothstep(ext.y - .62, ext.y - .6, at.y), dash = smoothstep(.5 - w, .5 + w, abs(fract(s) - .5) * 2.);
    diffuseColor.rgb *= 1. - .8 * top;
    totalEmissiveRadiance += accent * (top * dash * .6 + smoothstep(.07 + aa, .07, edge) * (.4 + .3 * heat));`,
  // The inside of a closed room: tiles, a bright row of them, and a rim
  wall: `float u = ext.x > ext.z ? at.x : at.z, y = at.y + ext.y; vec2 t = vec2(u, y) / .65, g = abs(fract(t) - .5);
    float line = smoothstep(.46, .48, max(g.x, g.y)), row = step(3., t.y) * step(t.y, 4.), rim = smoothstep(ext.y * 2. - .16, ext.y * 2. - .14, y);
    diffuseColor.rgb = mix(diffuseColor.rgb * (1. - .3 * line) * (.92 + .12 * step(.5, fract((floor(t.x) + floor(t.y)) * .5))), accent, row * (1. - line) * .55);
    totalEmissiveRadiance += diffuseColor.rgb * .16 + glow * rim * (.5 + .4 * heat);`,
  // Steam: five rows of round puffs that rise, one after the other, and fade on their way. Not bright, or nobody would see bullets in front of it.
  steam: `float u = ext.x > ext.z ? place.x : place.z, y = at.y + ext.y, high = 2. * ext.y, light = 0., a = .6 * pow(1. - y / high, 2.), aa = fwidth(y) * 1.5 + .02;
    for (int i = 0; i < 5; i++) {
      float way = time * mix(.09, .03, calm) + float(i) * .2, up = fract(way), row = floor(way) * 5. + float(i), top = up * high - 1.42, deep = top - y;
      if (deep < -1.42) continue; // above all puffs of this row, and below them no puff matters
      if (deep < 1.1) for (int k = 0; k < 2; k++) {
        float q = u / 1.9 + float(k) * .5 + row * .37, id = floor(q);
        vec2 r = fract(sin(id * 12.9 + row * 78.2 + float(k) * 5.1) * vec2(4375.85, 1297.31));
        deep = max(deep, .5 + .42 * r.x - length(vec2((fract(q) - .5) * 1.9, y - top - .5 * r.y)));
      }
      float puff = smoothstep(0., aa + .25 * up, deep) * .6 * pow(1. - up, 1.4);
      light = mix(light, smoothstep(1.1, 0., deep), puff);
      a += (1. - a) * puff;
    }
    diffuseColor = vec4(0., 0., 0., a * mix(1., .7, calm));
    totalEmissiveRadiance = vec3(.74, .47, .5) * (.8 + .2 * light);`,
  // The inside of a mouth: wet, with veins, and folds across the roof. Nearly white is the daylight behind the lips.
  flesh: `bool roof = ext.y < .1; vec2 p = roof ? place.xz : vec2(place.x + place.z, place.y * 1.3);
    vec2 k = p + .9 * sin(p.yx * .7 + 1.) + .4 * sin(p.yx * 1.9);
    float vein = smoothstep(.1, .0, abs(sin(k.x * .42 + k.y * .3))) * smoothstep(-.3, .6, sin(k.y * .5 - k.x * .2)), day = smoothstep(2.3, 2.6, dot(diffuseColor.rgb, vec3(1.)));
    float fold = roof ? smoothstep(-.2, .9, sin(place.x * 1.5 + 1.2 * cos(place.z * .28))) * smoothstep(1.5, 5., abs(place.x)) : smoothstep(9., -1., place.y) * .6;
    diffuseColor.rgb *= 1. - (1. - day) * (.35 * fold + .28 * vein);
    totalEmissiveRadiance += diffuseColor.rgb * mix(.32, .7, day) + glow * ring(place.xz, 22., 2.2) * .15;
    diffuseColor.rgb *= 1. - .85 * day;`,
  // The open pages of a book: a green land with a road, or the sea. page.x tells where one begins.
  page: `vec2 p = place.xz, e = ext.xz - abs(at.xz); float edge = min(e.x, e.y), up = step(ext.y - .02, at.y), aa = fwidth(edge) + .01, inner = smoothstep(.9 - aa, .9, edge);
    vec2 g = p / vec2(3.4, 2.6); g.x += .5 * mod(floor(g.y), 2.); vec2 q = (fract(g) - .5) * vec2(3.4, 2.6); float af = fwidth(q.y) + .02;
    float grass = smoothstep(af, 0., abs(length(q - vec2(0., .3)) - .5) - .04) * step(q.y, .1), road = abs(p.y - 4.2 * sin(p.x * .16));
    vec3 land = mix(vec3(.27, .46, .085) * (1. - .22 * grass), vec3(.72, .62, .36), smoothstep(1.5 + af, 1.5, road) * (.75 + .25 * step(.12, abs(road - 1.15))));
    float curl = smoothstep(af, 0., abs(length(vec2(abs(q.x) - .55, q.y)) - .55) - .06) * step(0., q.y);
    vec3 sea = mix(vec3(.02, .2, .19), vec3(.35, .62, .52), curl * .7);
    vec3 paper = mix(vec3(.84, .73, .5), mix(land, sea, step(page, p.x)), inner);
    diffuseColor.rgb = mix(diffuseColor.rgb, paper * (1. - .45 * smoothstep(1.4, 0., abs(p.x))), up);
    totalEmissiveRadiance += glow * up * (smoothstep(.05 + aa, .05, abs(edge - .3)) * (.3 + .3 * heat) + ring(p, 22., 2.2) * .35);`,
  // The way that something takes through the air
  rail: `totalEmissiveRadiance = accent * (.3 + .25 * heat) * step(.35, fract((at.x + at.z) * .7)); diffuseColor.rgb = vec3(0.);`,
  // Belt: arrows that move exactly as fast as it carries. It runs along x.
  belt: `float side = abs(at.z), f = (at.x + side * .8 - run) / 2.2, aa = fwidth(f) + .01, up = step(ext.y - .02, at.y);
    float arrow = smoothstep(.62 - aa, .62, fract(f)) * smoothstep(1., 1. - aa, fract(f)) * step(side, ext.z - .45);
    totalEmissiveRadiance += accent * up * (arrow * (.5 + .4 * heat) + smoothstep(ext.z - .22, ext.z - .2, side) * .8);`,
  // The water of a pool: waves that run exactly as fast as it carries, and light that dances on the ground. It runs along x.
  swim: `float bend = sin(place.z * .55) * .8 + sin(place.z * 1.3 + 1.) * .35, f = (at.x + bend - run) / 5., aa = fwidth(f) + .01, up = step(ext.y - .02, at.y), t = fract(f);
    vec2 p = place.xz * .9; for (int i = 0; i < 3; i++) p += .7 * sin(p.yx * 1.3 + vec2(time * .7, -time * .5) + float(i) * 2.1);
    float crest = smoothstep(.9 - aa, .9, t) * smoothstep(1., 1. - aa, t) + .35 * smoothstep(.45, .9, t) * step(t, .9), light = pow(abs(sin(p.x) * sin(p.y)), 6.);
    totalEmissiveRadiance += up * (glow * crest * (.4 + .2 * heat) + mix(diffuseColor.rgb, glow, .4) * light * .22);`,
  // Glass: clear with bright edges. health goes from 1 to 0 and shows as cracks.
  glass: `vec3 e = ext - abs(at), big = step(vec3(.3), ext); vec2 p = big.y < .5 ? at.xz : big.x < .5 ? at.zy : at.xy;
    float edge = max(min(e.x, e.y), min(max(e.x, e.y), e.z)), aa = fwidth(edge) + .01, line = smoothstep(.06 + aa, .06, edge);
    // Lines with sharp bends, from three saws that bend each other
    vec2 k = abs(fract(p.yx * vec2(.43, .37) + .2) - .5), l = abs(fract(vec2(p.x * .5 + k.x * 1.7, p.y * .55 - k.y * 1.9) + .25) - .5);
    float crack = (1. - health) * smoothstep(.022, .008, min(min(l.x, l.y), abs(fract((p.x + p.y) * .31 + k.x * .8) - .5)));
    float shine = smoothstep(.96, 1., sin((p.x + p.y) * 1.1 + 2.)) * .12;
    diffuseColor = vec4(glow, .1 + shine + .6 * max(line, crack) + .5 * ring(place.xz, 22., 2.2));
    totalEmissiveRadiance += glow * (.05 + .22 * max(line, crack) + .2 * heat * line) + accent * ring(place.xz, 22., 2.2);`,
};
export type Kind = keyof typeof LOOKS;
export const KINDS = Object.keys(LOOKS) as Kind[];

/** One material per kind, used by all boxes in all arenas, so nothing is compiled when the arena changes. */
export function surface(kind: Kind): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 at0; attribute vec3 ext0; varying vec3 at; varying vec3 ext; varying vec3 place;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nat = at0; ext = ext0; place = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 at; varying vec3 ext; varying vec3 place;\n${SHARED}`)
      .replace('#include <emissivemap_fragment>', LOOKS[kind]);
  };
  if (kind === 'steam') Object.assign(m, { transparent: true, depthWrite: false });
  if (kind === 'glass') {
    Object.assign(m, { transparent: true, depthWrite: false });
    const compile = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      compile(s, r);
      s.vertexShader = s.vertexShader.replace('attribute vec3 ext0;', 'attribute vec3 ext0; attribute float health0; varying float health;')
        .replace('ext = ext0;', 'ext = ext0; health = health0; transformed *= step(.001, health0);'); // a broken pane is not drawn
      s.fragmentShader = s.fragmentShader.replace('varying vec3 at;', 'varying vec3 at; varying float health;');
    };
  }
  m.customProgramCacheKey = () => kind;
  return m;
}

/** The same three numbers for every corner of a shape. */
function same(geo: THREE.BufferGeometry, x: number, y: number, z: number): THREE.BufferAttribute {
  const all = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i < all.length; i += 3) { all[i] = x; all[i + 1] = y; all[i + 2] = z; }
  return new THREE.BufferAttribute(all, 3);
}

/** Gives a whole shape one colour, so that it can be drawn together with others. */
export const tinted = (geo: THREE.BufferGeometry, { r, g, b }: THREE.Color): THREE.BufferGeometry => geo.setAttribute('color', same(geo, r, g, b));

/** Remembers the size of a shape and each place in it, also after it was moved. The surfaces need both to find edges. */
export function sized(geo: THREE.BufferGeometry, w: number, h: number, d: number): THREE.BufferGeometry {
  geo.deleteAttribute('uv'); // no surface has a picture
  return geo.setAttribute('ext0', same(geo, w / 2, h / 2, d / 2)).setAttribute('at0', geo.attributes.position.clone());
}

/** A shape that is moved faster: three.js also works out anew where each corner looks, which stays the same. */
export class Shape extends THREE.BufferGeometry {
  override translate(x: number, y: number, z: number): this {
    const { array } = this.attributes.position;
    for (let i = 0; i < array.length; i += 3) { array[i] += x; array[i + 1] += y; array[i + 2] += z; }
    return this;
  }
}

/** All shapes in one. mergeGeometries of three.js does the same, but collects the numbers of all corners in a list first. */
export function joined(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry(), count = (g: THREE.BufferGeometry): number => g.attributes.position.count, corners = list.reduce((n, g) => n + count(g), 0);
  const index = new (corners > 65535 ? Uint32Array : Uint16Array)(list.reduce((n, g) => n + g.index!.count, 0));
  let at = 0, from = 0;
  for (const g of list) { const { array } = g.index!; for (let i = 0; i < array.length; i++) index[at++] = from + array[i]; from += count(g); }
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  for (const name in list[0].attributes) {
    const all = new Float32Array(corners * 3);
    let to = 0;
    for (const g of list) { all.set(g.attributes[name].array, to); to += count(g) * 3; }
    geo.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  return geo;
}

/** Of a box with round edges: on which side of the middle each corner lies, and where it looks. */
interface Round { index: THREE.BufferAttribute | null; side: Float32Array; normal: Float64Array }
/** By segments. The size of a box does not change them, so they are worked out once. */
const ROUND = new Map<number, Round>();
function round(segments: number): Round {
  const known = ROUND.get(segments);
  if (known) return known;
  const n = segments * 2 + 1, half = 0.5 / n, { index, attributes: { position: { array } } } = new THREE.BoxGeometry(1, 1, 1, n, n, n), side = Float32Array.from(array, Math.sign), normal = new Float64Array(array.length), v = new THREE.Vector3();
  for (let i = 0; i < normal.length; i += 3) v.set(array[i] - side[i] * half, array[i + 1] - side[i + 1] * half, array[i + 2] - side[i + 2] * half).normalize().toArray(normal, i);
  const made = { index, side, normal };
  ROUND.set(segments, made);
  return made;
}
/** A box with round edges: the corners of RoundedBoxGeometry of three.js, but each only once, which is faster to build and to draw. */
export function block(w: number, h: number, d: number, segments: number, radius: number): THREE.BufferGeometry {
  const { index, side, normal } = round(segments), r = Math.min(w / 2, h / 2, d / 2, radius), x = w / 2 - r, y = h / 2 - r, z = d / 2 - r, at = new Float32Array(side.length);
  for (let i = 0; i < at.length; i += 3) { at[i] = x * side[i] + normal[i] * r; at[i + 1] = y * side[i + 1] + normal[i + 1] * r; at[i + 2] = z * side[i + 2] + normal[i + 2] * r; }
  return sized(new Shape().setIndex(index).setAttribute('position', new THREE.BufferAttribute(at, 3)).setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)), w, h, d);
}
export const disc = (w: number, h: number): THREE.BufferGeometry =>
  sized(new THREE.CylinderGeometry(w / 2, w / 2 + 0.12, h, 40), w, h, w);
