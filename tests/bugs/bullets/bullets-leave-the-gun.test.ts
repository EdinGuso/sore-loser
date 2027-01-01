// Bullets start at the head. They were drawn from the gun, but slid over to the head right away, as if they came out of the mouth.
// Slime on a wall was drawn on its way to the gun for a second, because its time to live is not that of a bullet.
// The bullet that bounces off cover while another one goes through was drawn up to 4 m before the cover, because it is new there and was led to the gun.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { CardId } from '../../../src/sim/cards/cards.ts';
import { v3 } from '../../../src/sim/math.ts';
import { eye, Match, MODE } from '../../../src/sim/match/match.ts';
import { cleanRules } from '../../../src/sim/rules.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import { Shots } from '../../../src/view/match/shots.ts';

/** A match in which the first player has just fired straight ahead, and what draws it. The gun is beside the head, as in the game. */
function fired(cards: CardId[] = [], where = v3(20, 30)) { // far above the arena, where nothing is in the way
  const m = new Match(cleanRules({ arenas: ['Shoebox'] }), 1), [me, foe] = m.players, start = m.save();
  start.players[0].cards = cards;
  m.load({ ...start, phase: 'fight' });
  Object.assign(me, { pos: where, prev: { ...where }, ammo: me.stats.ammo });
  Object.assign(foe, { pos: v3(-20, 30), prev: v3(-20, 30) });
  const cmds = m.players.map(idleCmd), from = eye(me), gun = new THREE.Vector3(from.x + 0.45, from.y - 0.3, from.z - 0.9);
  cmds[0].fire = true;
  cmds[0].aim = v3(from.x, from.y, from.z - 50);
  m.step(cmds);
  assert.equal(m.bullets.length, 1);
  const crowd = { calm: false, put() {} }, fx = { trail() {} }, scene = new THREE.Scene(), shots = new Shots(scene, crowd as never, fx as never);
  const cores = scene.children[0] as THREE.InstancedMesh, at = new THREE.Matrix4(), chars = m.players.map(() => ({ color: '#ffffff', muzzle: gun.clone(), style: { form: 'ball', colors: ['#ffffff'], patterns: [], pairs: new Set(), power: 0 } }));
  /** Where the bullet is on the screen, between the last two steps. */
  const drawn = (alpha = 1, i = 0): THREE.Vector3 => {
    shots.update(m, alpha, chars as never, 0, gun, 0, 1 / 60);
    cores.getMatrixAt(i, at);
    return new THREE.Vector3().setFromMatrixPosition(at);
  };
  return { m, gun, from, chars, drawn, step: () => m.step(m.players.map(idleCmd)) };
}

test('a bullet is drawn on a straight way from the gun to where it really flies', () => {
  const { m, gun, from, chars, drawn, step } = fired(), first = drawn(0.01);
  assert.ok(first.distanceTo(gun) < 0.1, `starts ${first.distanceTo(gun).toFixed(2)} m beside the gun`);
  chars[0].muzzle.x += 3; // whoever runs on does not take the bullet along
  let seen = 0;
  for (let i = 0; i < 30; i++) {
    const p = drawn(), b = m.bullets[0].pos, far = (gun.z - p.z) / (gun.z - (from.z - 10)); // 0 at the gun, 1 where both ways meet
    if (far < 0.95) {
      seen++;
      assert.ok(Math.abs(p.x - b.x - (gun.x - from.x) * (1 - far)) < 0.01, `${(p.x - b.x).toFixed(2)} m beside its real way after ${(gun.z - p.z).toFixed(1)} m`);
    } else if (far > 1.05) assert.ok(p.distanceTo(new THREE.Vector3(b.x, b.y, b.z)) < 1e-3, 'is drawn where it is');
    step();
  }
  assert.ok(seen > 5, 'saw it on its way');
});

test('what sticks to a wall is drawn where it is', () => {
  const { m, drawn, step } = fired(), b = m.bullets[0];
  drawn();
  step();
  Object.assign(b, { mode: MODE.stuck, vel: v3(), life: 4, prev: { ...b.pos } });
  assert.ok(drawn().distanceTo(new THREE.Vector3(b.pos.x, b.pos.y, b.pos.z)) < 1e-3);
});

test('the bullet that bounces off cover while another one goes through is drawn from there on', () => {
  const { m, drawn, step } = fired(['bounce', 'pierce'], v3(2.5, 0.01, -2)); // 4 m before the low block of Shoebox
  for (let i = 0; m.bullets.length < 2; i++) { assert.ok(i < 10, 'no second bullet'); drawn(); step(); }
  for (let i = 0; i < 3; i++, step()) {
    const k = m.bullets.findIndex((b) => b.vel.z > 0), { x, y, z } = m.bullets[k].pos, off = drawn(1, k).distanceTo(new THREE.Vector3(x, y, z));
    assert.ok(off < 1e-3, `${off.toFixed(1)} m beside its place`);
  }
});
