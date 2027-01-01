// Bugs of the camera: it was above low ceilings and behind walls, and its shaking moved the shots.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENAS } from '../../../../src/sim/arenas/arenas.ts';
import { Match } from '../../../../src/sim/match/match.ts';
import { segBoxes, v3 } from '../../../../src/sim/math.ts';
import type { V3 } from '../../../../src/sim/math.ts';
import { cleanRules } from '../../../../src/sim/rules.ts';
import { Lens } from '../../../../src/view/match/lens.ts';

/** Puts the player there in this arena. `ahead`: how far in front of the player the crosshair points. `blocked(d)`: what solid thing is on the way d from the middle of the body. */
function stand(arena: string, size: number, at: V3, yaw: number, pitch: number, shake = 0): { lens: Lens; aim: V3; away: V3; ahead: number; blocked: (d: V3) => boolean } {
  const m = new Match(cleanRules({}), 1), lens = new Lens(), spot = new THREE.Vector3(at.x, at.y, at.z);
  m.load({ ...m.save(), arenaIndex: ARENAS.findIndex((a) => a.name === arena), phase: 'fight' });
  const p = m.players[0];
  Object.assign(p, { pos: { ...at }, prev: { ...at }, stats: { ...p.stats, size } });
  Object.assign(lens, { yaw, pitch });
  for (let i = 0; i < 9; i++) lens.place(m, p, spot, { own: true, rise: 0, radius: 20, shake, calm: false }, 1, 0.3); // whole seconds, so the camera has arrived
  const { x, y, z } = lens.cam.position, middle = v3(at.x, at.y + 0.75 * size, at.z), solid = m.boxes.filter((b) => !b.glass), aim = lens.aimPoint(m, 0, [spot, new THREE.Vector3(0, 99, 0)]);
  return { lens, aim, ahead: (at.x - aim.x) * Math.sin(yaw) + (at.z - aim.z) * Math.cos(yaw), away: v3(x - middle.x, y - middle.y, z - middle.z), blocked: (d) => !!segBoxes(middle, d, solid) };
}

// Bug (2026-12-28): the aim followed the shaking camera, so a hit or an explosion moved the player's shots.
test('screen shake does not move the aim', () => {
  const calm = stand('Crossing', 1, v3(0, 0, 8), 0.4, -0.1), shaken = stand('Crossing', 1, v3(0, 0, 8), 0.4, -0.1, 1);
  assert.ok(Math.abs(shaken.lens.cam.rotation.y - calm.lens.cam.rotation.y) > 0.01, 'the test did not shake the camera');
  assert.deepEqual(shaken.aim, calm.aim);
});

// Bug (2026-12-29): with every jump in a low room the camera was in the ceiling or above it for up to 0.2 s.
test('the camera stays below the ceiling during a jump, and keeps its distance', () => {
  for (const [arena, at] of [['Bad Neighbours', v3(-8, 1.85, 3)], ['Under the Bed', v3(0, 1.5, -5.4)]] as const) for (const [pitch, far] of [[0, 3], [-0.25, 2.5], [-0.45, 1.5]]) {
    const { away, blocked } = stand(arena, 1, at, 0.4, pitch);
    assert.ok(blocked(v3(0, 1.2, 0)), `no low ceiling here in ${arena}`);
    assert.ok(!blocked(away), `${arena}, looking ${pitch}: something is between the player and the camera`);
    assert.ok(Math.hypot(away.x, away.y, away.z) > far, `${arena}, looking ${pitch}: the camera is in the head`);
  }
});

// Bug (2026-12-30): the camera slid down below the ceiling and stayed far behind, so the crosshair was on the ground beside or behind the own feet.
test('below a ceiling the crosshair is on the ground in front of the player', () => {
  for (const [arena, at] of [['Bad Neighbours', v3(-8, 0, 3)], ['Under the Bed', v3(0, 0, -5.4)]] as const) for (const [pitch, far] of [[-0.6, 1], [-0.7, 0.8], [-1, 0.4]]) {
    const { ahead, blocked } = stand(arena, 1, at, 0.4, pitch);
    assert.ok(blocked(v3(0, 2.8, 0)), `no ceiling here in ${arena}`);
    assert.ok(ahead > far, `${arena}, looking ${pitch}: ${ahead}`);
  }
});

// Bug (2026-12-29): the camera kept 25 cm from walls, but somebody of less than half the size stands nearer, and then the wall did not count.
test('a very small player at a wall does not see through it', () => {
  for (const size of [0.48, 0.3]) for (let yaw = 0; yaw < 6; yaw += 0.785) {
    const { away, blocked } = stand('Bad Neighbours', size, v3(size / 2 - 13.6, 0, 3), yaw, -0.1);
    assert.ok(blocked(v3(-0.25, 0, 0)), 'no wall here');
    assert.ok(!blocked(away), `size ${size}, looking ${yaw}: the wall is between the player and the camera`);
  }
});
