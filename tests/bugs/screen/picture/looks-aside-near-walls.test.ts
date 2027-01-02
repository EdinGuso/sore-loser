// Bug (2027-01-02): the figure was turned along its shot. The camera is above and to the right of it, so right in front of a wall the way to what
// is under the crosshair goes far up and aside, and the others saw somebody look into the air. Nobody changes where the shot goes.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { BODY } from '../../../../src/sim/config.ts';
import { add, dist, dot, norm, segBoxes, sub, v3 } from '../../../../src/sim/math.ts';
import type { V3 } from '../../../../src/sim/math.ts';
import { eye } from '../../../../src/sim/match/match.ts';
import type { GameEvent, Match } from '../../../../src/sim/match/match.ts';
import { Lens, plain } from '../../../../src/view/match/lens.ts';
import { fight, put, step } from '../../../helpers/fight.ts';
import { bareView, mute } from '../../../helpers/view.ts';
import { Character } from '../../../../src/view/characters/character.ts';
import type { CardId } from '../../../../src/sim/cards/cards.ts';

const ahead = (yaw: number, pitch: number): V3 => v3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)), degrees = (a: V3, b: V3): number => Math.acos(Math.min(1, dot(a, b))) * 57.3;
/** Player 0 stands there, looks like this and shoots once. crosshair: what is under it, from the camera along the view. */
function shoot(m: Match, at: V3, yaw: number, pitch: number, size = 1) {
  const p = m.players[0], lens = new Lens(), spots = [at, v3(0, 99, 0)].map(({ x, y, z }) => new THREE.Vector3(x, y, z));
  put(m, at, v3(0, 99, 0));
  p.stats = { ...p.stats, size, spread: 0, gravity: 0 }; // a shot without any fall
  Object.assign(p, { ammo: 9, fireCd: 0 });
  m.bullets = [];
  Object.assign(lens, { yaw: yaw + 4 * Math.PI, pitch }); // whoever has turned around twice
  for (let i = 0; i < 9; i++) lens.place(m, p, spots[0], { own: true, rise: 0, radius: 20, shake: 0, calm: true }, 1, 0);
  const aim = lens.aimPoint(m, 0, spots), from = plain(lens.cam.position), view = ahead(yaw, pitch), way = norm(sub(aim, eye(p))), crosshair = add(from, view, dot(sub(aim, from), view));
  const events: GameEvent[] = [...step(m, { aim, view: lens.view, fire: true })], shot = events.find((e) => e.type === 'shoot');
  for (let i = 0; i < 60 && !events.some((e) => e.type === 'impact'); i++) events.push(...step(m, { aim, view: lens.view }));
  const hit = events.find((e) => e.type === 'impact');
  assert.ok(shot?.type === 'shoot' && hit?.type === 'impact', 'no shot, or it hit nothing');
  return { looks: ahead(p.yaw, p.pitch), view, way, shot, aim, crosshair, hit: hit.pos };
}

test('in front of a wall the figure looks where the player looks, and the shot hits what is under the crosshair', () => {
  const m = fight('Crossing'), wall = -0.5;
  for (const [size, pitch] of [[0.23, -0.1], [0.23, 0.1], [1, -0.1], [1, 0], [1, 0.1]]) { // larger ones look over this wall
    const { looks, view, way, shot, crosshair, hit } = shoot(m, v3(-4.5, 0, wall + Math.max(1, BODY.half * size + 0.1)), 0, pitch, size), what = `size ${size}, looking ${pitch}`;
    if (size === 1) assert.ok(degrees(way, view) > 30, `${what}: the shot hardly goes aside here, so this shows nothing`);
    assert.ok(degrees(looks, view) < 0.1, `${what}: looks ${degrees(looks, view)} degrees beside it`);
    assert.ok(dist(shot.dir, way) < 1e-6, `${what}: another shot than before`);
    assert.ok(dist(hit, crosshair) < 0.25, `${what}: ${dist(hit, crosshair)} m beside the crosshair`);
  }
});

test('the same in front of a doll', () => {
  const m = fight('Doll Shop');
  let dolls = 0;
  for (const b of m.boxes.filter((x) => x.skin === 'doll' && x.min.y < 0.1)) {
    const at = v3((b.min.x + b.max.x) / 2 - 0.95, 0, b.max.z + 1.2); // the camera stands to the right, so the crosshair is on the doll
    if (segBoxes(v3(at.x, 0.8, at.z), v3(0, 0, 4), m.boxes, 0.3)) continue;
    const { looks, view, aim, crosshair, hit } = shoot(m, at, 0, -0.25);
    if (!(aim.x > b.min.x && aim.x < b.max.x && Math.abs(aim.z - b.max.z) < 0.01)) continue;
    dolls++;
    assert.ok(degrees(looks, view) < 0.1);
    assert.ok(dist(hit, crosshair) < 0.25, `${dist(hit, crosshair)} m beside the crosshair`);
  }
  assert.ok(dolls > 2, `only ${dolls} dolls under the crosshair`);
});

test('the beam of Straight Answer goes from the gun to where the shot hits, not along the view', async () => {
  const file = '../../../../src/view/match/events.ts', { showEvent } = await import(file) as { showEvent: (e: GameEvent, match: Match, screen: object, quiet: boolean, names: string[]) => void };
  const m = fight('Crossing'), { shot, hit } = shoot(m, v3(-4.5, 0, 0.5), 0, 0), beams: V3[][] = [], muzzle = new THREE.Vector3(-3.7, 0.9, -0.1); // the gun is beside the body
  const view = bareView({ me: 0, watch: 0, fx: mute(), shots: { beam: (...at: V3[]) => beams.push(at) }, chars: [{ style: { form: 'needle', pairs: new Set(), colors: ['#ffffff'], power: 0 }, muzzle }], color: () => '#ffffff' });
  showEvent(shot, m, { view }, true, []);
  assert.equal(beams.length, 1);
  assert.deepEqual(beams[0][0], muzzle);
  assert.ok(dist(beams[0][1], hit) < 0.25, `ends ${dist(beams[0][1], hit)} m beside the hit`);
});

test('a gun does not come out of a thin wall on the other side, where it shows who stands behind it', () => {
  const m = fight('Crossing'), [p] = m.players, face = -0.55, wall = { ...m.boxes[0], min: v3(-9, 0, face - 0.1), max: v3(9, 4, face) };
  const tip = (cards: CardId[], yaw: number, size: number, boxes = [wall]): number => {
    const body = new Character(new THREE.Scene(), '#ff8a3c', '#4dabff', false, null);
    Object.assign(p, { cards, stats: { ...m.statsOf(p), size } });
    body.dress(p, cards, 0);
    for (let i = 0; i < 2; i++) body.update(p, new THREE.Vector3(0, 0, (size - 1) * BODY.half), yaw, 0, 1 / 60, i / 60, new THREE.Camera(), null, false, 0, boxes);
    return body.muzzle.z;
  };
  let through = 0;
  for (const cards of [[], ['sniper', 'sniper', 'sniper'], ['pierce']] as CardId[][]) for (const size of [0.5, 1, 2]) for (const yaw of [0, 0.5, -0.5]) {
    const what = `${cards.join()} size ${size} yaw ${yaw}`;
    if (tip(cards, yaw, size, []) > wall.min.z) continue; // it does not reach through
    through++;
    assert.ok(tip(cards, yaw, size) > wall.min.z, `${what}: out on the other side, up to ${tip(cards, yaw, size)}`);
  }
  assert.ok(through > 20, `only ${through} guns would reach through`);
});
