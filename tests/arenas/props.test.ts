// What is only drawn in an arena belongs to the right boxes and does not lie: nothing looks like a place to stand or hide where nothing is.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ARENAS, layouts } from '../../src/sim/arenas/arenas.ts';
import type { Arena } from '../../src/sim/arenas/arenas.ts';
import { v3 } from '../../src/sim/math.ts';
import type { Box } from '../../src/sim/math.ts';
import { Boxes } from '../../src/sim/mechanics.ts';
import { ArenaView } from '../../src/view/arenas/arena.ts';
import { partsOf, PROPS, propsOf, SKINS } from '../../src/view/arenas/props/props.ts';
import type { Prop } from '../../src/view/arenas/props/props.ts';
import { block, joined } from '../../src/view/arenas/surfaces.ts';

const ALL = ARENAS.flatMap(layouts), named = (a: Arena): string => `${a.name} for ${a.fits}`;
const space = ({ x, y, z, w, h, d }: Prop): Pick<Box, 'min' | 'max'> => ({ min: v3(x - w / 2, y, z - d / 2), max: v3(x + w / 2, y + h, z + d / 2) });

test('every name of a skin and of an arena in props.ts exists, and every skin is worn', () => {
  const worn = new Set(ALL.flatMap((a) => a.boxes.flatMap((b) => b.skin ?? [])));
  assert.deepEqual([...worn].filter((s) => !Object.hasOwn(SKINS, s)), []);
  assert.deepEqual(Object.keys(SKINS).filter((s) => !worn.has(s)), []);
  assert.deepEqual(Object.keys(PROPS).filter((name) => !ARENAS.some((a) => a.name === name)), []);
});

test('the parts of a box stay close to it, and when they stand for it, they fill it', () => {
  for (const a of ALL) for (const b of a.boxes) {
    if (!b.skin || (['doll', 'paw'].includes(b.skin) && !partsOf(b).length)) continue; // drawn with the players and with the cat, see dolls.ts and cat.ts
    const all = partsOf(b).map(space), half = v3((b.max.x - b.min.x) / 2, (b.max.y - b.min.y) / 2, (b.max.z - b.min.z) / 2);
    for (const k of ['x', 'y', 'z'] as const) {
      const lo = Math.min(...all.map((s) => s.min[k])) + half[k], hi = Math.max(...all.map((s) => s.max[k])) - half[k];
      assert.ok(lo > -0.4 && hi < 0.4, `${named(a)}, ${b.skin}: ${k} from ${lo} to ${hi} beside the box`);
      if (SKINS[b.skin].instead) assert.ok(lo < 0.3 && hi > -0.3, `${named(a)}, ${b.skin} is smaller than its box: ${k} from ${lo} to ${hi}`);
    }
  }
});

test('what reaches far beyond a box belongs to one that moves, and is too thin to stand on or to hide behind', () => {
  for (const a of ALL) for (const b of a.boxes) for (const p of partsOf(b, 0, 'beyond')) {
    const [thin, thick] = [p.w, p.h, p.d].sort((x, y) => x - y);
    assert.ok(b.move && thin <= 0.5 && thick <= 0.5, `${named(a)}, ${b.skin}: ${JSON.stringify(p)}`);
  }
});

// Bug (2026-12-30): two sides of the walls in Hourglass were in the same place, and the tops of the walls in Going Up, so the picture changed between them all the time.
test('no two large sides or tops of different colours are in the same place', () => {
  const wrong = new Set<string>();
  for (const a of ALL) for (const b of a.boxes) {
    if (!b.skin) continue;
    const parts = partsOf(b).filter((p) => p.shape === 'box');
    parts.forEach((p, i) => parts.slice(0, i).filter((q) => q.color !== p.color).forEach((q) => {
      const s = space(p), t = space(q), both = (k: 'x' | 'y' | 'z'): number => Math.max(0, Math.min(s.max[k], t.max[k]) - Math.max(s.min[k], t.min[k]));
      const meet = (side: 'min' | 'max', k: 'x' | 'y' | 'z', k1: 'x' | 'y' | 'z', k2: 'x' | 'y' | 'z'): boolean => Math.abs(s[side][k] - t[side][k]) < 0.005 && both(k1) * both(k2) > 1;
      if (meet('min', 'x', 'y', 'z') || meet('max', 'x', 'y', 'z') || meet('min', 'z', 'x', 'y') || meet('max', 'z', 'x', 'y') || meet('max', 'y', 'x', 'z')) wrong.add(`${a.name}, ${b.skin}: ${p.color} and ${q.color}`);
    }));
  }
  assert.deepEqual([...wrong], []);
});

test('nothing beside the boxes looks like a place to stand or to hide', () => {
  for (const a of ALL) for (const p of propsOf(a)) {
    const { min, max } = space(p), out = (b: Box, room: number): boolean => max.x <= b.min.x - room || min.x >= b.max.x + room || max.z <= b.min.z - room || min.z >= b.max.z + room;
    const inside = a.boxes.some((b) => !b.move && min.x > b.min.x - 0.6 && max.x < b.max.x + 0.6 && min.z > b.min.z - 0.6 && max.z < b.max.z + 0.6 && min.y > b.min.y - 0.6 && max.y < b.max.y + 0.12); // at most a rim of it, or paint on it
    const thin = Math.min(p.w, p.d) <= 0.3 && (Math.max(p.w, p.d) <= 0.3 || a.boxes.every((b) => out(b, 0) || min.y > b.max.y + 2.6));
    const far = a.boxes.every((b) => out(b, 4) || max.y < b.min.y - 2);
    const pad = (a.pads ?? []).some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 0.1 && p.w < q.w + 0.7 && max.y < q.y + 0.5); // nobody stands there for long
    assert.ok(inside || thin || far || pad, `${named(a)}: ${JSON.stringify(p)}`);
    for (const { min: lo, max: hi, move } of a.boxes) {
      if (!move) continue;
      const hit = (['x', 'y', 'z'] as const).every((k) => max[k] > lo[k] + Math.min(0, move[k]) + 0.06 && min[k] < hi[k] + Math.max(0, move[k]) - 0.06);
      assert.ok(!hit, `${named(a)}: something moves through ${JSON.stringify(p)}`);
    }
  }
});

test('parts go along with a box that moves, and are gone with a pane that breaks', () => {
  const base = { ...ARENAS[0], name: 'Test' }, at = (x: number, more: Partial<Box>): Box => ({ min: v3(x, 0, 0), max: v3(x + 2, 2, 2), kind: 'cover', skin: 'test', ...more });
  SKINS.test = { instead: true, parts: ({ w, h, d }) => [{ shape: 'ball', color: '#ffffff', x: 0, y: 0, z: 0, w, h, d }], beyond: () => [{ shape: 'box', color: '#ffffff', x: 0, y: -7, z: 0, w: 0.2, h: 7, d: 0.2 }] };
  try {
    const arena = { ...base, boxes: [at(0, { move: { x: 8, y: 0, z: 0, period: 4, phase: 0, rest: 0 } }), at(20, { glass: 50 }), at(30, { glass: 50 }), at(-20, {})] }, view = new ArenaView(), boxes = new Boxes();
    view.build(arena);
    const spans = (): string[] => {
      view.group.updateMatrixWorld(true);
      const all = new Set<string>(), p = new THREE.Vector3();
      view.group.traverse((o) => {
        if (!(o instanceof THREE.Mesh) || !o.geometry.getAttribute('at0')) return;
        const pos = o.geometry.getAttribute('position');
        for (let i = 0; i < pos.count; i++) if (p.fromBufferAttribute(pos, i).lengthSq()) all.add(String(Math.floor((p.applyMatrix4(o.matrixWorld).x + 0.001) / 10) * 10));
      });
      return [...all].sort();
    };
    for (const [clock, panes, want] of [[0, [], ['-20', '0', '20', '30']], [120, [[1, 0], [2, 25]], ['-20', '0', '30']], [120, [], ['-20', '0', '20', '30']]] as const) {
      const state = panes.map(([i, hp]): [number, number] => [i, hp]);
      view.follow(clock, state);
      assert.deepEqual(spans().filter((s) => s !== '10'), want, `after ${clock} steps`);
      assert.equal(boxes.at(arena, state, clock).length, want.length, 'the rules do not agree');
    }
    view.follow(120, []);
    const ball = new THREE.Box3();
    view.group.updateMatrixWorld(true);
    view.group.traverse((o) => { if (o instanceof THREE.Mesh && o.parent instanceof THREE.Group && o.parent.position.x === 9) ball.expandByObject(o, true); });
    assert.ok(Math.abs(ball.min.x - 8) < 0.1 && Math.abs(ball.max.x - 10) < 0.1, `the part is at ${ball.min.x} to ${ball.max.x}`);
    assert.ok(Math.abs(ball.min.y + 7) < 0.1, `what hangs below it ends at ${ball.min.y}`);
  } finally { delete SKINS.test; }
});

test('above the tiles of a washroom, steam shows where the wall goes on that nobody sees', () => {
  let tested = 0;
  for (const a of ALL) {
    const walls = a.boxes.filter((b) => b.skin === 'wall'), view = new ArenaView();
    if (!walls.length) continue;
    view.build(a);
    const all: THREE.Mesh[] = [];
    view.group.traverse((o) => { if (o instanceof THREE.Mesh && (o.material as THREE.Material).customProgramCacheKey() === 'steam') all.push(o); });
    assert.equal(all.length, 1, `${named(a)}: drawn in one go`);
    assert.ok(all[0].renderOrder < 0, 'it would cover shields and rings in front of it');
    assert.ok(!all[0].castShadow && (all[0].material as THREE.Material).transparent && !(all[0].material as THREE.Material).depthWrite);
    const { position, normal } = all[0].geometry.attributes, [wide, deep] = [Math.max(...a.boxes.filter((b) => b.skin !== 'wall').map((b) => b.max.x)), Math.max(...a.boxes.filter((b) => b.skin !== 'wall').map((b) => b.max.z))], sides = new Set<string>();
    for (let i = 0; i < position.count; i++) {
      const [x, y, z, nx, nz] = [position.getX(i), position.getY(i), position.getZ(i), Math.round(normal.getX(i)), Math.round(normal.getZ(i))], at = `${named(a)}: ${x} | ${y} | ${z}`;
      assert.ok(Math.abs((nx ? x + nx * wide : z + nz * deep)) < 1e-4, `${at} is not at the wall`);
      assert.ok(Math.abs(x) < wide + 1e-4 && Math.abs(z) < deep + 1e-4 && y > 3.7, `${at} is not above the tiles`);
      sides.add(`${nx} ${nz} ${x.toFixed(1)} ${z.toFixed(1)}`);
    }
    assert.equal(sides.size, 8, `${named(a)}: not from corner to corner on all four sides`);
    tested++;
  }
  assert.equal(tested, 2);
});

test('shapes are moved and joined as by the tools of three.js', () => {
  for (const many of [1, 800]) { // with so many corners the numbers need more room
    const list = (copy: (g: THREE.BufferGeometry) => THREE.BufferGeometry): THREE.BufferGeometry[] => Array.from({ length: many }, (_, i) => copy(block(1, 2, 3, 1 + (i % 2), 0.1)).translate(i, 2, -0.5));
    const ours = joined(list((g) => g)), theirs = mergeGeometries(list((g) => new THREE.BufferGeometry().copy(g)));
    assert.deepEqual(ours.index!.array, theirs.index!.array);
    assert.deepEqual(Object.keys(ours.attributes), Object.keys(theirs.attributes));
    for (const k in ours.attributes) ours.attributes[k].array.forEach((n, i) => assert.ok(Math.abs(n - theirs.attributes[k].array[i]) < 1e-6, k));
  }
});

test('a box with round edges has the corners of the one of three.js, each only once', () => {
  for (const [w, h, d, segments, radius] of [[4, 2, 3, 3, 0.14], [1, 0.1, 5, 2, 0.05], [0.3, 0.3, 0.3, 1, 0.5]]) {
    const ours = block(w, h, d, segments, radius), theirs = new RoundedBoxGeometry(w, h, d, segments, radius), drawn = ours.toNonIndexed();
    assert.ok(ours.attributes.position.count < theirs.attributes.position.count / 2);
    for (const k of ['position', 'normal']) assert.deepEqual(drawn.attributes[k].array, theirs.attributes[k].array, k);
  }
});
