// Doll Shop: who stands still passes for a doll on the screens of the others, and the dolls notice whoever waits too long.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import { ARENAS, layouts } from '../../../src/sim/arenas/arenas.ts';
import { Bot } from '../../../src/sim/bots/bot.ts';
import { DOLLS, ROUND, TICK_RATE } from '../../../src/sim/config.ts';
import type { Box } from '../../../src/sim/math.ts';
import { v3 } from '../../../src/sim/math.ts';
import { Match } from '../../../src/sim/match/match.ts';
import type { Cmd } from '../../../src/sim/match/match.ts';
import { cleanRules, teamsOf } from '../../../src/sim/rules.ts';
import { idleCmd } from '../../../src/sim/online/sync.ts';
import { Character } from '../../../src/view/characters/character.ts';
import { Crowd } from '../../../src/view/characters/crowd.ts';
import { Dolls, dollsOf, hidden, noticed } from '../../../src/view/characters/dolls.ts';

const SHOP = ARENAS.findIndex((a) => a.name === 'Doll Shop');
function fight(arenaIndex = SHOP, size = 1): Match {
  const m = new Match(cleanRules({ teams: teamsOf(size, size) }), 1);
  m.load({ ...m.save(), arenaIndex, phase: 'countdown', phaseT: ROUND.countdown });
  m.players.forEach((p) => { p.pos = { ...m.arena.spawns[p.team][p.id >> 1] }; });
  wait(m, 1 / TICK_RATE);
  assert.equal(m.phase, 'fight');
  return m;
}
/** Player 1 does what `foe` says, everybody else nothing. */
const wait = (m: Match, seconds: number, foe: Partial<Cmd> = {}): void => { for (let i = 0; i < Math.round(seconds * TICK_RATE); i++) m.step(m.players.map((_, id) => ({ ...idleCmd(), ...(id === 1 ? foe : {}) }))); };
const seen = (m: Match, id = 1, me = 0): boolean => !hidden(m, m.players[id], me);

test('who stands still has no name and no health bar for opponents, until something happens', () => {
  const m = fight(), foe = m.players[1];
  assert.ok(seen(m), 'hidden at once, so names flicker with every change of direction');
  wait(m, DOLLS.hides + 0.1);
  assert.ok(!seen(m));
  assert.ok(!hidden(m, foe, 1), 'hidden from the own team');
  const shows = (what: string, change: () => void): void => {
    wait(m, 1.5);
    assert.ok(!seen(m), `the test before "${what}" did not end`);
    change();
    assert.ok(seen(m), what);
  };
  shows('running', () => wait(m, 0.1, { moveX: -1 }));
  shows('jumping', () => wait(m, 0.1, { jump: true }));
  shows('shooting', () => wait(m, 1 / TICK_RATE, { fire: true, aim: v3(0, 9, 0) }));
  shows('blocking', () => wait(m, 1 / TICK_RATE, { block: true }));
  shows('being hit', () => m.hurt(foe, 1, v3(1, 0, 0), m.players[0]));
});

test('the same waiting hides nobody where there are no dolls', () => {
  const m = fight(0);
  wait(m, 3);
  assert.ok(m.players[1].fx.still > 2 && seen(m));
});

test('dolls near somebody notice after 4 seconds without moving, and not before', () => {
  const m = fight(), foe = m.players[1], near = v3(foe.pos.x - DOLLS.near + 0.5, 0, foe.pos.z), far = v3(foe.pos.x - DOLLS.near - 0.5, 0, foe.pos.z);
  wait(m, 3.8);
  assert.equal(noticed(m.players, near), null);
  wait(m, 0.4);
  assert.equal(noticed(m.players, near), foe);
  assert.equal(noticed(m.players, far), null);
  assert.equal(noticed(m.players, near, 1), null, 'somebody looks at themselves');
  wait(m, 0.1, { moveX: -1 });
  assert.equal(noticed(m.players, near), null);
});

test('a guest knows how long somebody has stood still, and sees the same dolls', () => {
  const m = fight(SHOP, 2), guest = new Match(m.rules, 9);
  wait(m, 4.5);
  guest.load(m.save());
  assert.deepEqual(guest.players.map((p) => p.fx.still), m.players.map((p) => p.fx.still));
  assert.deepEqual(dollsOf(guest.arena, guest.players, guest.fight), dollsOf(m.arena, m.players, m.fight));
});

test('both sides have equally many dolls of each team, and everybody in the match has some', () => {
  for (const a of layouts(ARENAS[SHOP])) for (const [x, y] of [[a.fits[0], a.fits[0]], [a.fits[1], a.fits[1]], [1, a.fits[1]]]) for (let n = 1; n < 6; n++) {
    const players = teamsOf(x, y).map((team, id) => ({ id, team })), all = dollsOf(a, players, n), of = (side: number, team: number): number => all.filter((d) => Math.sign(d.at.x) === side && players[d.like].team === team).length;
    assert.ok(all.length > 20);
    assert.deepEqual([of(-1, 0), of(-1, 1)], [of(1, 1), of(1, 0)]);
    assert.equal(new Set(all.map((d) => d.like)).size, players.length, `${x} against ${y}, fight ${n}`);
  }
});

test('a doll is drawn exactly like the player who stands still, turns its head to them later, and is gone when it breaks', () => {
  const m = fight(), scene = new THREE.Scene(), crowd = new Crowd(scene), dolls = new Dolls(), camera = new THREE.PerspectiveCamera(50, 1, 1, 1000);
  camera.position.set(0, 0, 500); // all of them the same distance away
  camera.updateMatrixWorld();
  const foe = m.players[1], draw = (): number[][] => {
    crowd.begin(0);
    dolls.draw(m, m.players.map((p) => m.cardsOf(p)), crowd, m.players.map((p) => new THREE.Vector3(p.pos.x, p.pos.y, p.pos.z)), 0, null, v3(), camera, 0, 0.1, (id) => new Character(scene, id ? '#3cc4ff' : '#ff8a3c', '#ffffff', false, null));
    const { far } = crowd as unknown as { far: Record<string, { mesh: THREE.InstancedMesh; n: number }> };
    return Object.values(far).flatMap(({ mesh, n }) => Array.from({ length: n }, (_, i) => [...mesh.instanceMatrix.array.slice(i * 16, i * 16 + 16)]));
  };
  /** What stands at a place, as if it stood in the middle. */
  const at = (all: number[][], x: number, y: number, z: number): string => all.filter((a) => Math.hypot(a[12] - x, a[14] - z) < 1.1 && a[13] > y - 0.1 && a[13] < y + 2).map((a) => a.map((v, i) => (v - (i === 12 ? x : i === 13 ? y : i === 14 ? z : 0)).toFixed(3).replace('-0.000', '0.000')).join()).sort().join('|');
  const list = dollsOf(m.arena, m.players, m.fight), doll = list.find((d) => d.like === 1 && d.at.x > 6 && d.at.y === 0)!;
  Object.assign(foe, { pos: v3(doll.at.x + 2.5, 0, doll.at.z), yaw: doll.yaw });
  foe.fx.still = 1;
  let all = draw();
  const looks = at(all, doll.at.x, 0, doll.at.z);
  assert.ok(looks.length > 1000, 'nothing is drawn there');
  assert.equal(at(all, foe.pos.x, 0, foe.pos.z), looks);
  foe.fx.still = DOLLS.stares;
  for (let i = 0; i < 40; i++) all = draw();
  assert.notEqual(at(all, doll.at.x, 0, doll.at.z), looks, 'the doll did not turn its head');
  m.panes = [[doll.box, 0]];
  assert.equal(at(draw(), doll.at.x, 0, doll.at.z), '');
});

/** What a bot does against somebody who stands still beside dolls, 12 m away in plain sight: when it shoots, and at whom it aims. */
function hunt(seed: number, doll: boolean): { first: number; atDolls: number; shots: number } {
  const m = fight(), bot = new Bot(seed), [me, foe] = m.players, at = v3(-9, 0, -3);
  if (!doll) Object.defineProperty(m, 'arena', { value: { ...m.arena, boxes: m.arena.boxes.filter((b) => b.skin !== 'doll') } });
  let first = Infinity, atDolls = 0, shots = 0;
  for (let i = 0; i < 6 * TICK_RATE; i++) {
    const start = v3(0, 1, -2.4);
    Object.assign(me, { pos: start, prev: start, vel: v3(), hp: 1e6 });
    Object.assign(foe, { pos: { ...at }, prev: { ...at }, vel: v3(), hp: 1e6, grounded: true });
    if (i === 0) foe.fx.still = 1;
    const cmd = bot.think(m, 0);
    m.step([{ ...cmd, moveX: 0, moveZ: 0, jump: false }, idleCmd()]);
    if (!m.events.some((e) => e.type === 'shoot')) { m.events = []; continue; }
    m.events = [];
    shots++;
    const way = Math.atan2(cmd.aim.x - me.pos.x, cmd.aim.z - me.pos.z), real = Math.atan2(at.x - me.pos.x, at.z - me.pos.z);
    if (Math.abs(way - real) > 0.12) atDolls++; else first = Math.min(first, i / TICK_RATE);
  }
  return { first, atDolls, shots };
}
test('bots take somebody who stands still for a doll, and sometimes shoot at one of the others', () => {
  const plain = Array.from({ length: 20 }, (_, i) => hunt(i + 1, false)), fooled = Array.from({ length: 20 }, (_, i) => hunt(i + 1, true)), mid = (all: { first: number }[]): number => all.map((x) => x.first).sort((a, b) => a - b)[10];
  assert.ok(mid(plain) < 1.5, `without dolls it needs ${mid(plain)} s`);
  assert.ok(mid(fooled) > mid(plain) + 0.8, `with dolls it needs ${mid(fooled)} s`);
  assert.ok(fooled.filter((x) => x.atDolls).length > 5, 'no bot shoots at a doll');
  assert.ok(fooled.every((x) => x.shots > 0), 'a bot never finds out');
});

test('a bot does not see who is behind a closed door, but sees feet below it', () => {
  const door = (x: number): Box => ({ min: v3(x - 0.2, 0.7, -2), max: v3(x + 0.2, 2.6, 2), kind: 'cover', glass: 50, skin: 'door' }), shoots = (wall: Box[]): boolean => {
    const m = fight(0), bot = new Bot(3), floor = m.arena.boxes[0], [me, foe] = m.players;
    Object.defineProperty(m, 'arena', { value: { ...m.arena, boxes: [floor, ...wall], pads: [] } });
    let shot = false;
    for (let i = 0; i < 180; i++) {
      Object.assign(me, { pos: v3(-7, 0, 0), prev: v3(-7, 0, 0), vel: v3() });
      Object.assign(foe, { pos: v3(4, 0, 0), prev: v3(4, 0, 0), vel: v3(), hp: 1e6 });
      const cmd = bot.think(m, 0);
      shot ||= cmd.fire;
      m.step([{ ...cmd, moveX: 0, moveZ: 0, jump: false, fire: false }, idleCmd()]);
    }
    return shot;
  };
  const sill: Box = { min: v3(2.8, 0, -2), max: v3(3.2, 0.7, 2), kind: 'cover' };
  assert.ok(shoots([]) && shoots([door(3)]), 'it does not see the feet');
  assert.ok(!shoots([door(3), sill]), 'it sees through a door');
});
