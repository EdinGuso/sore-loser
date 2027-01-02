// The third step for people who cannot bear flashing. A change of a tenth of white is a flash, so whatever passes quickly is hardly brighter than that.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { V3 } from '../../src/sim/math.ts';
import { v3 } from '../../src/sim/math.ts';
import { LOOK, Match, MODE } from '../../src/sim/match/match.ts';
import type { Bullet } from '../../src/sim/match/match.ts';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import { POWER } from '../../src/sim/config.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { LESS_RED, shared } from '../../src/view/arenas/surfaces.ts';
import { World } from '../../src/view/arenas/world.ts';
import { Effects } from '../../src/view/match/effects.ts';
import { Shots, styleOf } from '../../src/view/match/shots.ts';

const ACROSS = { x: 1, y: 0, z: 0 }, at = (x: number): V3 => ({ x, y: 1, z: 0 }), MOST = 0.2;
const light = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** What is drawn. It is private, because nobody else needs it. */
type Shown = { parts: { r: number; gr: number; b: number }[]; sprites: { color: THREE.Color; to: number; blast: boolean }[]; shells: { color: THREE.Color; r: number }[]; lights: { light: THREE.PointLight }[]; mesh: THREE.InstancedMesh };

/** The brightest particle, picture and shell, and the strongest lamp, while everything happens at once. */
function brightest(calm: boolean, dim: boolean): { paint: number; lamp: number; widest: number } {
  const fx = new Effects(new THREE.Scene()), shown = fx as unknown as Shown, most = { paint: 0, lamp: 0, widest: 0 };
  Object.assign(fx, { calm, dim, heat: 1, boost: 1, hues: ['#ffffff', '#ffe28a'] });
  fx.shot(at(0), ACROSS, 0.2, '#3cc4ff'); fx.hit(at(1), ACROSS, 50, '#ff8a3c'); fx.explode(at(2), 6, ['#ffffff', '#ff8a3c', '#5dff8f']); fx.death(at(3), '#3cc4ff'); fx.reflect(at(4)); fx.splash(at(5), '#ffe28a'); fx.pop(at(6), '#ffffff', 2, true);
  for (let i = 0; i < 30; i++) {
    fx.update(1 / 60, 1 / 60);
    const c = shown.mesh.instanceColor!.array;
    for (let k = 0; k < shown.parts.length; k++) most.paint = Math.max(most.paint, light(c[k * 3], c[k * 3 + 1], c[k * 3 + 2]));
    for (const { color } of [...shown.sprites, ...shown.shells]) most.paint = Math.max(most.paint, light(color.r, color.g, color.b));
    most.lamp = Math.max(most.lamp, ...shown.lights.map((l) => l.light.intensity));
    most.widest = Math.max(most.widest, ...shown.sprites.filter((s) => s.blast).map((s) => s.to));
  }
  return most;
}

test('with the least flashing nothing is bright and no lamp goes on, but an explosion still shows how far it reaches', () => {
  const normal = brightest(false, false), calm = brightest(true, false), dim = brightest(true, true);
  for (const x of [normal, calm]) assert.ok(x.paint > 1 && x.lamp > 10, `the test shows nothing: ${JSON.stringify(x)}`);
  assert.ok(dim.paint > 0.05 && dim.paint <= MOST, `as bright as ${dim.paint}`);
  assert.equal(dim.lamp, 0);
  assert.equal(dim.widest, normal.widest);
});

const KINDS = [[LOOK.lucky, MODE.fly], [LOOK.kid, MODE.fly], [LOOK.sale, MODE.fly], [LOOK.kept, MODE.fly], [LOOK.paid, MODE.fly], [0, MODE.hoover]];
/** What is drawn for bullets of these kinds: their middle, and what flies with it. wide: of the last shape. */
function bullets(dim: boolean, looks = KINDS, life = 1, place = 'Going Up'): { cores: THREE.Color[]; rest: THREE.Color[]; glow: number; wide: number } {
  const m = new Match(cleanRules({}), 1), rest: THREE.Color[] = [], scene = new THREE.Scene(), pos = v3(0, 2);
  m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === place) });
  let glow = 0, wide = 0;
  const shots = new Shots(scene, { calm: true, put: (_s: string, at: THREE.Matrix4, c: THREE.Color, g: number) => { rest.push(c.clone()); glow = Math.max(glow, g); wide = at.getMaxScaleOnAxis(); } } as never, { dim, trail: () => {}, pop: () => {}, burst: () => {} } as never);
  const colors = ['#ff8a3c', '#3cc4ff'], chars = m.players.map((_, i) => ({ color: colors[i], muzzle: new THREE.Vector3(), style: styleOf(['one', 'bounce'], colors[i]) }));
  m.bullets = [0, 1].flatMap((owner) => looks.map(([look, mode], i) => ({ id: owner * 10 + i, owner, by: owner, pos, prev: pos, vel: v3(0, 0, 9), size: 0.2, life, look, mode, back: 0 }) as unknown as Bullet));
  if (looks === KINDS) shots.beam(new THREE.Vector3(), new THREE.Vector3(0, 0, 9), '#ffffff');
  shots.update(m, 1, chars as never, 0, new THREE.Vector3(0, 2, 5), 1, 1 / 60);
  const mesh = scene.children.find((o) => o instanceof THREE.InstancedMesh)!;
  return { cores: m.bullets.map((_, i) => { const c = new THREE.Color(); mesh.getColorAt(i, c); return c; }), rest, glow, wide };
}

test('with the least flashing bullets and beams are dull, and a bullet keeps the colour of its team', () => {
  const normal = bullets(false), dim = bullets(true);
  assert.equal(dim.rest.length, normal.rest.length, 'something is missing');
  assert.ok(normal.cores.every((c) => light(c.r, c.g, c.b) > 0.9) && normal.glow > 2, 'the test shows nothing');
  for (const c of [...dim.cores, ...dim.rest]) assert.ok(light(c.r, c.g, c.b) <= MOST, `as bright as ${light(c.r, c.g, c.b)}`);
  assert.ok(dim.glow <= 0.3);
  assert.ok(dim.cores.slice(0, KINDS.length).every((c) => c.r > 2 * c.b) && dim.cores.slice(KINDS.length).every((c) => c.b > 2 * c.r), 'nobody sees whose it is');
});

test('with the least flashing one explosion has a clear dome, and many at once have faint ones', () => {
  const dome = (many: number): number => {
    const fx = new Effects(new THREE.Scene()), { shellMesh } = fx as unknown as { shellMesh: THREE.InstancedMesh }, c = new THREE.Color();
    Object.assign(fx, { calm: true, dim: true });
    for (let i = 0; i < many; i++) fx.explode(at(9 * i), 6);
    fx.update(1 / 60, 1 / 60);
    shellMesh.getColorAt(0, c);
    assert.equal(shellMesh.count, many);
    return light(c.r, c.g, c.b);
  };
  assert.ok(dome(1) > 0.1 && Math.abs(dome(2) - dome(1)) < 1e-6, `${dome(1)}, ${dome(2)}`);
  assert.ok(dome(8) < dome(1) / 10, `${dome(8)} with eight`);
});

test('with the least flashing no ring runs over the ground', () => {
  const world = new World(new THREE.Scene()), rings = (): number => shared.waves.value.filter((w) => w.w > 0).length;
  world.update(5);
  shared.dim.value = 1;
  world.pulse(v3(), 1);
  const dim = rings();
  shared.dim.value = 0;
  world.pulse(v3(), 1);
  assert.deepEqual([dim, rings()], [0, 1]);
});

test('with the least flashing the light of slime grows until it goes off, and gets no brighter', () => {
  const all = [1, 0.75, 0.5, 0.25, 0.01].map((left) => bullets(true, [[0, MODE.stuck]], left * POWER.clingTime));
  for (const [i, { wide, rest, glow }] of all.entries()) {
    assert.ok(!i || wide > all[i - 1].wide, `${all[i - 1]?.wide}, then ${wide}`);
    assert.deepEqual([rest.at(-1), glow], [all[0].rest.at(-1), all[0].glow]);
  }
  assert.ok(all.at(-1)!.wide > 2 * all[0].wide);
  for (const c of all[0].rest) assert.ok(light(c.r, c.g, c.b) <= 0.36, 'too bright for something that goes away at once');
});

// Bug (2027-01-02): in Market Day the least flashing was hardly better than calm effects, because dull bullets are dark spots in front of its bright sky.
test('with the least flashing bullets are lighter in front of a bright sky, and still show whose they are', () => {
  const [night, day] = ['Going Up', 'Market Day'].map((place) => bullets(true, KINDS, 1, place));
  for (const { r, g, b } of day.cores) assert.ok(light(r, g, b) > 0.35 && light(r, g, b) <= 0.5);
  for (const { r, g, b } of night.cores) assert.ok(light(r, g, b) <= MOST);
  const [dark, bright] = [night, day].map((x) => Math.max(...x.rest.map((c) => light(c.r, c.g, c.b))));
  assert.ok(dark <= MOST && bright > 0.45 && bright <= 0.51, `${dark}, ${bright}`);
  assert.ok(day.cores.slice(0, KINDS.length).every((c) => c.r > 2 * c.b) && day.cores.slice(KINDS.length).every((c) => c.b > 2 * c.r));
});

// Bug (2027-01-02): without glow the red walls of Say Aaah and dull orange bullets were a saturated red. That has a limit of its own for flashes, and only the least flashing was above it.
test('with the least flashing no dot of the picture is a saturated red, and with the other steps nothing changes', () => {
  const run = new Function('c', 'dim', `const max = Math.max; ${LESS_RED.replace('float', 'const')} return c;`) as (c: { r: number; g: number; b: number }, dim: number) => { r: number; g: number; b: number };
  const steps = [0, 0.02, 0.1, 0.3, 0.6, 1];
  let changed = 0;
  for (const r of steps) for (const g of steps) for (const b of steps) {
    const c = run({ r, g, b }, 1);
    assert.ok(c.r <= 0.751 * (c.r + c.g + c.b), `${r} ${g} ${b}`);
    assert.ok(c.r === r && c.g >= g && Math.abs(c.g - g - (c.b - b)) < 1e-9, 'it only gets paler');
    if (r <= 0.75 * (r + g + b)) assert.ok(c.g - g < 1e-9, 'a colour that is no saturated red stays as it is');
    else changed++;
    assert.deepEqual(run({ r, g, b }, 0), { r, g, b });
  }
  assert.ok(changed > 10, 'the test shows nothing');
});
