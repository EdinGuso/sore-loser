// At the end of a match the camera flies to the winner. Everybody has to see the same person, in time, and it must not touch the aim.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import { ROUND } from '../../src/sim/config.ts';
import { segBoxes, v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import type { GameEvent, Match } from '../../src/sim/match/match.ts';
import { Crowd } from '../../src/view/characters/crowd.ts';
import { Finale, starOf } from '../../src/view/match/finale.ts';
import { Lens, plain } from '../../src/view/match/lens.ts';
import { fightIn } from '../helpers/arena-fight.ts';
import { bareView, mute } from '../helpers/view.ts';

const file = '../../src/view/match/events.ts', { showEvent } = await import(file) as { showEvent: (e: GameEvent, m: Match, screen: object, quiet: boolean, names: string[]) => void };
const DT = 1 / 60;

/** Players 0 and 2 have won against 1 and 3. */
function won(change: (m: Match) => void = () => {}): Match {
  const m = fightIn('Crossing', [], { teams: [0, 1, 0, 1], rounds: 1 });
  m.winner = 0; m.score = [1, 0];
  m.players[1].alive = m.players[3].alive = false;
  change(m);
  return m;
}

test('the winner who is shown made the last knock-out, or stands with the most health', () => {
  const two = (m: Match): void => { m.players[0].hp = 40; m.players[2].hp = 90; };
  assert.equal(starOf(won(two), 0), 0, 'made the last knock-out');
  assert.equal(starOf(won(two), null), 2, 'a fall, or the rising field');
  assert.equal(starOf(won(two), 1), 2, 'the own blast of a loser, or a shot of their teammate');
  assert.equal(starOf(won((m) => { two(m); m.players[2].alive = false; }), 2), 0, 'went down in the same step');
  assert.equal(starOf(won((m) => { two(m); m.players[2].fx.ghost = 3; }), 2), 0, 'is only a ghost');
  assert.equal(starOf(won(), null), 0, 'as much health: the lowest number');
  assert.equal(starOf(won((m) => { m.players[0].alive = m.players[2].alive = false; }), 0), null);
});

test('only the last knock-out of a match is shown, and only to those who play it', () => {
  const shown = (m: Match, quiet = false): number | undefined => {
    const view = bareView({ me: 1, watch: 1, outBy: [], lens: new Lens(), fx: mute({ heat: 0 }), world: mute(), chars: m.players.map(() => ({ style: { power: 0 }, color: '#ffffff', burst: () => {} })), teams: [0, 1, 0, 1] });
    for (const [id, by] of [[3, 0], [0, 3], [1, 2]]) showEvent({ type: 'death', id, by, pos: v3() }, m, { view, hud: mute(), sound: mute() }, quiet, []);
    showEvent({ type: 'fightOver' }, m, { view, hud: mute(), sound: mute() }, quiet, []);
    return view.lens.finale?.id;
  };
  assert.equal(shown(won()), 2, 'the last one of the losers, not of the winners');
  assert.equal(shown(won(), true), undefined, 'behind the menu');
  assert.equal(shown(won((m) => { m.rules.rounds = 2; })), undefined, 'only a round');
  assert.equal(shown(won((m) => { m.winner = null; })), undefined, 'a draw');
});

/** The camera of player me for the whole time until the end screen. run, climb: metres a second to the side and up, from when the camera has arrived. */
function film(m: Match, me: number, { calm = false, firstPerson = false, run = 0, climb = 0, each = () => {} }: { calm?: boolean; firstPerson?: boolean; run?: number; climb?: number; each?: (lens: Lens, t: number) => void } = {}): Lens {
  const lens = new Lens(), spots = m.players.map(({ pos }) => new THREE.Vector3(pos.x, pos.y, pos.z));
  Object.assign(lens, { firstPerson, yaw: m.players[me].yaw });
  const place = (): void => lens.place(m, m.players[me], spots[me], { own: true, rise: 0, radius: 20, shake: 0, calm, star: { spot: spots[0], rise: 0 } }, DT, 0);
  for (let i = 0; i < 60; i++) place();
  lens.finale = new Finale(0);
  for (let t = 0; t < ROUND.overTime; t += DT) { lens.finale.t = t; if (t > 1.3) { spots[0].x += run * DT; spots[0].y += climb * DT; m.players[0].vel = v3(run, climb, 0); } place(); each(lens, t); }
  return lens;
}

test('the camera stays a moment, flies for a second and then stands in front of the winner', () => {
  for (const [me, firstPerson] of [[0, false], [0, true], [1, false]] as const) {
    const m = won(), { pos, yaw } = m.players[0], before = film(m, me, { firstPerson });
    const at: THREE.Vector3[] = [], beside: number[] = []; // degrees between the middle of the picture and the winner
    let air = -1;
    film(m, me, { firstPerson, each: (lens, t) => { at.push(lens.cam.position.clone()); if (t > 0.35) beside.push(THREE.MathUtils.radToDeg(lens.cam.getWorldDirection(new THREE.Vector3()).angleTo(new THREE.Vector3(pos.x, pos.y + 0.75, pos.z).sub(lens.cam.position)))); if (t < 0.29) assert.equal(lens.air, 0); if (t > 1.31 && air < 0) air = lens.air; } });
    assert.equal(air, 1);
    assert.ok(at[0].distanceTo(at[16]) < 0.01 && at[17].distanceTo(at.at(-1)!) > 2, 'it has not moved');
    assert.ok(beside.every((x) => x < 50 || x <= beside[0] + 1), `the winner leaves the picture: ${beside.map(Math.round)}`);
    for (let i = 1; i < at.length; i++) assert.ok(at[i].distanceTo(at[i - 1]) < 1.5, `a jump of ${at[i].distanceTo(at[i - 1])} m`);
    const ahead = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), to = before.cam.position.clone().sub(new THREE.Vector3(pos.x, pos.y + 0.75, pos.z)), look = before.cam.getWorldDirection(new THREE.Vector3());
    assert.ok(to.length() > 2 && to.length() < 4.5 && to.clone().normalize().dot(ahead) > 0.6, 'not in front');
    assert.ok(look.dot(to.normalize()) < -0.97, 'it does not look at the winner');
  }
});

// Found in the review (2027-01-02): from the own head the camera first jerked up into the sky, 8 to 16 degrees in one picture.
test('the camera turns evenly, also out of the own head', () => {
  for (const firstPerson of [false, true]) {
    let most = 0, was: THREE.Quaternion | null = null;
    film(won(), 0, { firstPerson, each: ({ cam }) => { most = Math.max(most, THREE.MathUtils.radToDeg(was?.angleTo(cam.quaternion) ?? 0)); was = cam.quaternion.clone(); } });
    assert.ok(most > 1 && most < 6, `first person ${firstPerson}: ${most} degrees in one picture`);
  }
});

test('with calm effects it is one cut, also when the winner runs on', () => {
  const at: THREE.Vector3[] = [];
  film(won(), 1, { calm: true, run: 9, each: (lens) => at.push(lens.cam.position.clone()) });
  const moves = at.slice(1).filter((p, i) => p.distanceTo(at[i]) > 0.001);
  assert.equal(moves.length, 1);
});

test('the flight does not change where shots go', () => {
  const m = won(), aims: V3[] = [], spots = m.players.map(({ pos }) => pos);
  film(m, 0, { each: (lens) => aims.push(lens.aimPoint(m, 0, spots)) });
  for (const { x, y, z } of aims) assert.ok(Math.hypot(x - aims[0].x, y - aims[0].y, z - aims[0].z) < 1e-6); // the camera still comes to rest
});

test('in every arena the winner can be seen from where the camera stands', () => {
  for (const { name } of ARENAS) for (const me of [0, 1]) {
    const m = fightIn(name, [], { rounds: 1 });
    Object.assign(m, { winner: 0, score: [1, 0] });
    const { pos } = m.players[0], { cam } = film(m, me), eye = plain(cam.position), heart = { x: pos.x, y: pos.y + 0.75, z: pos.z };
    assert.ok(cam.position.distanceTo(new THREE.Vector3(heart.x, heart.y, heart.z)) > 2, `${name}: too near`);
    assert.equal(segBoxes(heart, { x: eye.x - heart.x, y: eye.y - heart.y, z: eye.z - heart.z }, m.boxes.filter((b) => b.skin !== 'doll' && b.skin !== 'pane')), null, `${name}: a wall is between`);
  }
});

/** The winner looks at a wall that begins 2 m beside them. */
function besideWall(): Match {
  const { arena } = fightIn('Crossing'), box = (x: number, y: number, z: number, w: number, h: number, d: number): Box => ({ min: v3(x, y, z), max: v3(x + w, y + h, z + d), kind: 'floor' });
  const m = fightIn({ ...arena, boxes: [box(-30, -1, -30, 60, 1, 60), box(2, 0, -1.9, 28, 6, 1)] }, [v3(0, 0, 0), v3(0, 0, 9)], { rounds: 1 });
  Object.assign(m, { winner: 0, score: [1, 0] });
  Object.assign(m.players[0], { yaw: 0, pos: v3(0, 0, 0) });
  return m;
}

// Found in the review (2027-01-02): for one picture the camera stood inside the winner, and then came the cut.
test('a winner who runs behind a wall stays in every picture, and there is one clean cut', () => {
  const far: number[] = [];
  let cuts = 0, at = new THREE.Vector3();
  film(besideWall(), 0, { run: 9, each: (lens, t) => {
    const now = lens.cam.position.clone().sub(new THREE.Vector3(Math.max(0, far.length) * 9 * DT, 0.75, 0));
    if (t > 1.3) { now.x -= 9 * DT; far.push(now.length()); if (now.distanceTo(at) > 1) cuts++; }
    at = now;
  } });
  assert.ok(Math.min(...far) > 1.15, `${Math.min(...far)} m from the winner`);
  assert.equal(cuts, 1, far.map((x) => x.toFixed(1)).join());
});

// Found in the review (2027-01-02): at the end of a match in the rising field the winner fell out of the lower edge of the picture.
test('a winner who falls or is thrown up stays in the picture', () => {
  for (const climb of [-20, 20]) {
    const y = 40, m = won((m) => { m.players[0].pos.y = y; }); // in the open air
    let most = 0;
    film(m, 0, { climb, each: ({ cam }, t) => {
      if (t < 1.35) return;
      const at = new THREE.Vector3(m.players[0].pos.x, y + 0.75 + climb * (t - 1.3), m.players[0].pos.z).sub(cam.position).applyQuaternion(cam.quaternion.clone().invert());
      most = Math.max(most, Math.abs(THREE.MathUtils.radToDeg(Math.atan2(at.y, -at.z))));
    } });
    assert.ok(most < 30, `${climb} m/s: ${most} degrees from the middle of the picture`);
  }
});

test('what flies around is not drawn between the camera and the winner', () => {
  const drawn = (x: number, y: number, z: number): boolean => {
    const crowd = new Crowd(new THREE.Scene()) as unknown as { sight: THREE.Line3; debris: object[]; put: () => void; drop: (dt: number) => void };
    let n = 0;
    crowd.sight = new THREE.Line3(new THREE.Vector3(0, 1, 4), new THREE.Vector3(0, 1, 0));
    crowd.put = () => { n++; };
    crowd.debris = [{ shape: 'orb', m: new THREE.Matrix4().setPosition(x, y, z), color: new THREE.Color(), tier: 0, v: new THREE.Vector3(), floor: -9, life: 2, axis: new THREE.Vector3(0, 1, 0), spin: 0 }];
    crowd.drop(0);
    return n > 0;
  };
  assert.deepEqual([drawn(0, 1, 3), drawn(0.8, 1, 2), drawn(0, 1, 0.5)], [false, false, false]);
  assert.deepEqual([drawn(3, 1, 2), drawn(0, 1, -2)], [true, true], 'beside and behind the winner');
});
