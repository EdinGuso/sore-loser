// Two players with Switcheroo who swap twice within half a second stand where they began, and the picture says so.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { centre } from '../../src/sim/match/match.ts';
import type { GameEvent, Match } from '../../src/sim/match/match.ts';
import { add, norm, scale, sub, v3 } from '../../src/sim/math.ts';
import type { V3 } from '../../src/sim/math.ts';
import { bullet, fight, put } from '../helpers/fight.ts';
import { online } from '../helpers/online.ts';
import { mute } from '../helpers/view.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';

const file = '../../src/view/match/events.ts'; // as a value, or the type-check of the tests would want a page
const { showEvent } = await import(file) as { showEvent: (e: GameEvent, match: Match, screen: object, quiet: boolean, names: string[]) => void };
const SWAP: CardId[] = ['swap'], isSwap = (e: GameEvent): boolean => e.type === 'effect' && e.card === 'swap';

/** What a screen says over whom. Call draw after each picture, as the game does. */
function screen(m: Match) {
  const said: number[][] = [], spots = m.players.map(({ pos }) => new THREE.Vector3(pos.x, pos.y, pos.z));
  const view = { me: 0, watch: 0, spots, fx: mute(), shots: mute(), chars: m.players.map(() => ({ muzzle: new THREE.Vector3(), style: { pairs: new Set() } })), tags: { say: (ids: number[]) => said.push([...ids].sort()) } };
  return {
    said,
    show: (events: GameEvent[]): void => events.filter(isSwap).forEach((e) => showEvent(e, m, { view, hud: mute(), sound: mute() }, false, [])),
    draw: (): void => m.players.forEach(({ pos }, i) => spots[i].set(pos.x, pos.y, pos.z)),
  };
}
const idle = (m: Match) => m.players.map(idleCmd);
/** This player has a shield up, and a bullet of the other one is right before it. */
function shoot(m: Match, blocker: number, from: number): void {
  const p = m.players[blocker], way = norm(sub(centre(m.players[from]), centre(p)));
  Object.assign(p, { blockT: 0.1 });
  p.fx.swapped = 0;
  m.bullets.push(bullet(add(centre(p), way, 2.2), scale(way, -40), { id: 900 + blocker, owner: from, by: from }));
}
const PLACES = [v3(0, 20), v3(10, 20), v3(0, 20, 6), v3(10, 20, 6)];
const still = (m: Match): void => m.players.forEach((p) => { p.vel = v3(); });

/** Each entry is a swap: who blocks, whose bullet, and how many steps after the one before. What the screen has said, and where everybody is. */
function swaps(list: [blocker: number, from: number, later: number][], players = 2, match?: Match): { said: number[][]; at: V3[] } {
  const m = match ?? fight('Crossing', Array(players).fill(SWAP), { teams: players === 2 ? [0, 1] : [0, 1, 0, 1], help: false }), s = screen(m);
  put(m, ...PLACES.slice(0, players));
  s.draw();
  for (let i = 0; i < list.length;) {
    for (let k = 1; k < list[i][2]; k++) { still(m); m.step(idle(m)); s.draw(); }
    m.bullets = []; // the one before is still on its way
    const now = [list[i++]];
    while (list[i]?.[2] === 0) now.push(list[i++]);
    for (const [blocker, from] of now) shoot(m, blocker, from);
    m.events = [];
    still(m);
    m.step(idle(m));
    assert.equal(m.events.filter(isSwap).length, now.length, 'the test did not swap');
    s.show(m.events);
    s.draw();
  }
  return { said: s.said, at: m.players.map((p) => p.pos) };
}
const back = ({ at }: { at: V3[] }): boolean => at.slice(0, 2).every((p, i) => Math.hypot(p.x - PLACES[i].x, p.z - PLACES[i].z) < 1);

test('two swaps of the same two in one step: both stand where they began, and the words are over both', () => {
  const got = swaps([[0, 1, 1], [1, 0, 0]]);
  assert.ok(back(got), 'the rule has changed');
  assert.deepEqual(got.said, [[0, 1]]);
});

test('the second swap comes 10 steps later: the same words', () => {
  const got = swaps([[0, 1, 1], [1, 0, 10]]);
  assert.ok(back(got));
  assert.deepEqual(got.said, [[0, 1]]);
});

test('two swaps of the same two, 2 s apart: no words', () => {
  const got = swaps([[0, 1, 1], [1, 0, 120]]);
  assert.ok(back(got));
  assert.deepEqual(got.said, []);
});

test('one swap alone says nothing, and the next fight does not remember it', () => {
  assert.deepEqual(swaps([[0, 1, 1]]).said, []);
  const m = fight('Crossing', [SWAP, SWAP]), first = swaps([[0, 1, 1]], 2, m), { clock } = m;
  m.fight++;
  m.clock = clock;
  assert.deepEqual([first.said, swaps([[1, 0, 1]], 2, m).said], [[], []]);
});

test('with four players, only the two who undid it, also when the others swap meanwhile', () => {
  for (const later of [0, 10]) {
    assert.deepEqual(swaps([[0, 1, 1], [1, 0, later]], 4).said, [[0, 1]], `${later} steps`);
    assert.deepEqual(swaps([[0, 1, 1], [2, 3, later], [1, 0, later]], 4).said, [[0, 1]], `${later} steps, with others`);
    assert.deepEqual(swaps([[0, 1, 1], [1, 2, later]], 4).said, [], `${later} steps, one goes on to a third`);
    assert.deepEqual(swaps([[0, 1, 1], [3, 0, later]], 4).said, [], `${later} steps, a third takes the place`);
  }
});

test('no words when the swap between was with somebody else, or the one before is undone already', () => {
  for (const later of [1, 10]) {
    const got = swaps([[0, 1, 1], [2, 1, later], [1, 0, later]], 4);
    assert.ok(!back(got), 'the test undid the first swap');
    assert.deepEqual(got.said, [], `${later} steps, through a third`);
    assert.deepEqual(swaps([[0, 1, 1], [0, 3, later], [1, 0, later]], 4).said, [], `${later} steps, the first one goes on`);
  }
  const three = swaps([[0, 1, 1], [1, 0, 21], [0, 1, 21]]);
  assert.ok(!back(three), 'after three swaps they have changed places');
  assert.deepEqual(three.said, [[0, 1]], 'only the second one undid anything');
  assert.deepEqual(swaps([[0, 1, 1], [1, 0, 21], [0, 1, 21], [1, 0, 21]]).said, [[0, 1], [0, 1]]);
});

test('a guest sees it as well, whatever the delay', () => {
  for (const delay of [1, 5, 9]) for (const later of [0, 10, 120]) {
    const o = online(delay), state = o.host.save();
    state.players.forEach((p) => { p.cards = SWAP; });
    o.host.load(state);
    while (o.host.phase !== 'fight' || o.guest.phase !== 'fight') o.step();
    const s = screen(o.guest), here = screen(o.host);
    let swapped = 0;
    const go = (): void => { still(o.host); const r = o.step(); swapped += r.shown.filter(isSwap).length; here.show(r.host); s.show(r.shown); here.draw(); s.draw(); };
    put(o.host, PLACES[0], PLACES[1]);
    for (let i = 0; i < 40; i++) { put(o.host, PLACES[0], PLACES[1]); go(); }
    shoot(o.host, 0, 1);
    if (!later) shoot(o.host, 1, 0);
    go();
    for (let i = 1; i < later; i++) { o.host.bullets = []; go(); }
    if (later) { shoot(o.host, 1, 0); go(); }
    for (let i = 0; i < 20; i++) { o.host.bullets = []; go(); }
    assert.equal(swapped, 2, `${delay} ${later}: the guest did not hear of both swaps`);
    const want = later > 30 ? [] : [[0, 1]];
    assert.deepEqual([here.said, s.said], [want, want], `delay ${delay}, ${later} steps later`);
  }
});
