// The field of view is a choice of each person. It must change only what fits into the picture, never the aim or what is behind a wall.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { Lens } from '../../src/view/match/lens.ts';
import { fightIn } from '../helpers/arena-fight.ts';

const CHOICES = [60, 75, 90], rad = Math.PI / 180;
/** The camera of player 0, after it has arrived. */
function look(fov: number, firstPerson: boolean, phase: 'fight' | 'intro' = 'fight') {
  const m = fightIn('Crossing'), p = m.players[0], lens = new Lens(), spots = m.players.map(({ pos }) => new THREE.Vector3(pos.x, pos.y, pos.z));
  Object.assign(m, { phase, phaseT: 0 });
  Object.assign(lens, { fov, firstPerson, yaw: 0.3, pitch: -0.1 });
  for (let i = 0; i < 9; i++) lens.place(m, p, spots[0], { own: true, rise: 0, radius: 20, shake: 0, calm: false }, 1, 0);
  return { lens, aim: lens.aimPoint(m, 0, spots) };
}

test('the field of view is the chosen one, 8 degrees more in first person, and the arena from above always fits', () => {
  for (const fov of CHOICES) {
    assert.deepEqual([look(fov, false).lens.cam.fov, look(fov, true).lens.cam.fov, look(fov, false, 'intro').lens.cam.fov, look(fov, true, 'intro').lens.cam.fov], [fov, fov + 8, 75, 75]);
  }
});

test('shots go to the same place with every field of view, and the camera stands at the same place', () => {
  for (const first of [false, true]) {
    const normal = look(75, first);
    for (const fov of CHOICES) assert.deepEqual([look(fov, first).aim, look(fov, first).lens.cam.position], [normal.aim, normal.lens.cam.position]);
  }
});

test('a wide picture does not look further through a wall beside a tiny player', () => {
  // How far from the eye the corners of the picture begin. What is nearer is cut away, also a wall.
  const corner = ({ cam }: Lens): number => { const up = Math.tan((cam.fov / 2) * rad); return cam.near * Math.hypot(1, up, (up * 16) / 9); };
  const most = corner(look(75, true).lens);
  assert.ok(most > 0.1 && most < 0.104);
  for (const fov of CHOICES) for (const first of [false, true]) assert.ok(corner(look(fov, first).lens) <= most + 1e-9, `${fov}`);
});
