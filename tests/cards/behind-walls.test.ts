// Through and Through with the camera of a person: behind what is under the crosshair a bullet flies on along the line of the crosshair.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as THREE from 'three';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { DT, GUN } from '../../src/sim/config.ts';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import { cover, floor } from '../../src/sim/arenas/kit.ts';
import { add, dot, len, norm, sub, v3 } from '../../src/sim/math.ts';
import type { Box, V3 } from '../../src/sim/math.ts';
import { MODE } from '../../src/sim/match/match.ts';
import type { Cmd, Match } from '../../src/sim/match/match.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { Lens, plain } from '../../src/view/match/lens.ts';
import { fight, put, step } from '../helpers/fight.ts';
import { online, sent } from '../helpers/online.ts';

const GROUND = floor(0, 0, 0, 120, 120, 3), ME = v3(0, 0, 0);
/** A wall across the way, so far from the middle of player 0 to its near side. */
const wall = (far: number, thick = 1): Box => cover(0, 0, -far - thick / 2, 60, 30, thick);
/** An open place with these blocks. */
const place = (...boxes: Box[]) => ({ ...ARENAS[0], boxes: [GROUND, ...boxes], large: undefined, pads: undefined });

/** What a person sends who stands there and looks this way. line: how far beside the line of the crosshair a place is. */
function look(m: Match, yaw = 0, pitch = 0, me = 0, first = false) {
  const lens = new Lens(), spots = m.players.map(({ pos }) => new THREE.Vector3(pos.x, pos.y, pos.z));
  Object.assign(lens, { yaw, pitch, firstPerson: first });
  for (let i = 0; i < 9; i++) lens.place(m, m.players[me], spots[me], { own: true, rise: 0, radius: 20, shake: 0, calm: false }, 1, 0); // whole seconds, so that the camera has arrived
  const eye = plain(lens.cam.position), dir = norm(plain(new THREE.Vector3(0, 0, -1).applyQuaternion(lens.cam.quaternion)));
  const cmd: Partial<Cmd> = { aim: lens.aimPoint(m, me, spots), view: lens.view, fire: true };
  return { cmd, at: (far: number): V3 => add(eye, dir, far), line: (p: V3): number => { const w = sub(p, eye); return len(sub(w, add(v3(), dir, dot(w, dir)))); } };
}

/** Player 0 with these cards and this size in front of the wall, and player 1 with the middle of the body on the line of the crosshair, so far behind it. Hits of the next second. */
function hits(far: number, behind: number, cards: CardId[], size: number, view: boolean, pitch = 0.04): number {
  const m = fight(place(wall(far)), [cards], { health: 300 }), [p, q] = m.players;
  p.stats = { ...p.stats, size, gravity: 0 };
  put(m, ME, v3(0, 50, 50));
  const { cmd, at } = look(m, 0, pitch);
  let t = 1;
  while (at(t).z > -far - 1 - behind) t += 0.05;
  const c = at(t), feet = v3(c.x, c.y - 0.75, c.z), was = q.hp;
  if (!view) delete cmd.view;
  for (let i = 0; i < 1 / DT; i++) { put(m, ME, feet); step(m, i ? {} : cmd); }
  return Number(q.hp < was);
}

test('whoever is under the crosshair behind a near wall is hit, at every size and with Scatterbrain', () => {
  let without = 0, all = 0;
  for (const far of [1, 2, 3, 5]) for (const behind of [2, 10, 20]) for (const size of [1, 0.23, 3]) for (const cards of [['pierce'], ['pierce', 'buck.e']] as CardId[][]) {
    if (far < size * 0.5 + 0.3 || (cards.length > 1 && behind > 10)) continue; // it does not fit there, or the spread is wider than a player, see the next test
    assert.equal(hits(far, behind, cards, size, true), 1, `${cards}, size ${size}, ${far} m before the wall, ${behind} m behind it`);
    without += hits(far, behind, cards, size, false);
    all++;
  }
  assert.ok(all > 50 && without < all / 2, `also without the view ${without} of ${all} hit, so this test shows nothing`);
});

test('behind a wall the bullets of Scatterbrain are as far around the line of the crosshair as its spread says', () => {
  for (const size of [0.23, 1, 3]) {
    const m = fight(place(wall(2)), [['pierce', 'buck.e']]), [p] = m.players, mid = v3();
    p.stats = { ...p.stats, size, gravity: 0 };
    put(m, ME, v3(0, 50, 50));
    const { cmd, line, at } = look(m, 0, 0.04);
    let n = 0;
    for (let shots = 0; shots < 20; shots++) {
      Object.assign(p, { ammo: 5, fireCd: 0, reloadT: 0 });
      step(m, cmd);
      for (let i = 0; i < 26; i++) { put(m, ME, v3(0, 50, 50)); step(m); }
      for (const b of m.bullets) {
        const way = -b.pos.z + 1, far = line(b.pos);
        assert.ok(b.pos.z < -10 && far < 1.1 * p.stats.spread * way + 0.15, `size ${size}: ${far} m beside the line after ${way} m`);
        const c = at(0), w = sub(b.pos, c), d = sub(at(1), c), off = sub(w, add(v3(), d, dot(w, d)));
        Object.assign(mid, add(mid, off));
        n++;
      }
      m.bullets = [];
    }
    assert.ok(n > 80, `only ${n} bullets`);
    assert.ok(len(mid) / n < 0.2, `size ${size}: their middle is ${len(mid) / n} m beside the line`);
  }
});

/** How far beside the line of the crosshair the first bullet is at most, from the far side of the blocks on. */
function beside(boxes: Box[], cards: CardId[], yaw = 0, pitch = 0.04, last = -20): number {
  const m = fight(place(...boxes), [cards]), [p] = m.players;
  p.stats = { ...p.stats, gravity: 0, spread: 0 };
  put(m, ME, v3(0, 50, 50));
  const { cmd, line } = look(m, yaw, pitch);
  step(m, cmd);
  const [b] = m.bullets, end = Math.min(...boxes.map((x) => x.min.z));
  let most = -1;
  for (let i = 0; i < 90 && m.bullets.includes(b) && b.pos.z > last; i++) { put(m, ME, v3(0, 50, 50)); step(m); if (b.pos.z < end - 0.1) most = Math.max(most, line(b.pos)); }
  assert.ok(most >= 0, 'it never came out behind the blocks');
  return most;
}

test('behind one wall, two walls, a thick one and at a slant it is on the line of the crosshair', () => {
  for (const [name, boxes] of [['one', [wall(1)]], ['two', [wall(1), wall(6)]], ['thick', [wall(1, 5)]], ['far', [wall(14)]]] as [string, Box[]][]) for (const yaw of [0, 0.5, -0.5])
    assert.ok(beside(boxes, ['pierce'], yaw) < 0.15, `${name}, yaw ${yaw}: ${beside(boxes, ['pierce'], yaw)} m`);
  assert.ok(beside([wall(1)], ['pierce', 'big.e', 'big.e', 'one']) < 0.3, 'a very large bullet');
});

test('a thing beside the crosshair does not turn it: it still goes to what is under the crosshair', () => {
  // A post beside the figure that the camera looks past, and a wall behind.
  const post = cover(0.25, 0, -2, 0.5, 30, 0.4), m = fight(place(post, wall(14)), [['pierce']]), [p] = m.players;
  p.stats = { ...p.stats, gravity: 0, spread: 0 };
  put(m, ME, v3(0, 50, 50));
  const { cmd } = look(m, 0, 0.04);
  assert.ok(cmd.aim!.z < -13, 'the post is under the crosshair');
  step(m, cmd);
  const [b] = m.bullets;
  let hit: V3 | null = null, through = 0;
  for (let i = 0; i < 60 && !hit; i++) { put(m, ME, v3(0, 50, 50)); for (const e of step(m)) if (e.type === 'impact') { through++; if (e.pos.z < -13) hit = e.pos; } }
  assert.deepEqual([through, b.pierce], [2, 0], 'it did not go through the post');
  assert.ok(hit && len(sub(hit, cmd.aim!)) < 0.15, `${hit && len(sub(hit, cmd.aim!))} m beside the crosshair`);
});

test('where it turns it does not get into the ground or the wall behind: both stop it, at every size', () => {
  const outer = { ...cover(0, -3, -4, 60, 120, 1), seen: 4 }; // as around a closed room, right behind a crate
  let low = 0, near = 0;
  for (const size of [0.23, 1, 3]) for (const cards of [['pierce'], ['pierce', 'sniper'], ['pierce', 'big.e', 'big.e']] as CardId[][]) for (let yaw = -1; yaw <= 1; yaw += 0.1) for (let pitch = -0.9; pitch < 0.3; pitch += 0.04) {
    const m = fight(place(cover(0, 0, -3, 8, 3, 1), outer), [cards]), [p] = m.players;
    p.stats = { ...p.stats, size, spread: 0 };
    put(m, ME, v3(0, 50, 50));
    const { cmd } = look(m, yaw, pitch), { x, y, z } = cmd.aim!;
    if (z > -2.4 || z < -3.6 || Math.abs(x) > 4) continue; // not at the crate
    if (y < 0.3) low++; else near++;
    step(m, cmd);
    const [b] = m.bullets;
    for (let i = 0; i < 40 && m.bullets.includes(b); i++) {
      assert.ok(b.pos.y > -0.01 && b.pos.z > -3.51, `size ${size}, ${cards}, yaw ${yaw.toFixed(1)}, pitch ${pitch.toFixed(2)}: it is at ${b.pos.y.toFixed(2)}, ${b.pos.z.toFixed(2)}`);
      put(m, ME, v3(0, 50, 50));
      step(m);
    }
  }
  assert.ok(low > 20 && near > 100, `the test aimed only ${low} and ${near} times at the crate`);
});

test('behind a person it also flies along the line of the crosshair', () => {
  const m = fight(place(), [['pierce'], []], { health: 300 }), [p, q] = m.players, near = v3(0.6, 0.9, -2.2); // the crosshair is on the body
  p.stats = { ...p.stats, gravity: 0, spread: 0 };
  put(m, ME, near);
  const { cmd, line } = look(m, 0, 0);
  assert.ok(cmd.aim!.z > -3, 'nobody is under the crosshair');
  step(m, cmd);
  const [b] = m.bullets;
  let most = 0;
  for (let i = 0; i < 30; i++) { put(m, ME, near); step(m); if (b.pos.z < -4) most = Math.max(most, line(b.pos)); }
  assert.ok(q.hp < 300, 'nobody was hit');
  assert.ok(b.pos.z < -15 && most < 0.3, `${most} m`);
});

test('the echo of a shot flies along the line of the crosshair too, on the host and after a state from the network', () => {
  let echoes = 0;
  for (const cards of [['pierce', 'echo'], ['pierce', 'echo', 'sniper', 'sniper'], ['pierce', 'echo', 'big.e']] as CardId[][]) for (let far = 1; far <= 12; far += 0.5) for (const net of [false, true]) {
    const m = fight(place(wall(far)), [cards]), [p] = m.players;
    p.stats = { ...p.stats, gravity: 0, spread: 0 };
    put(m, ME, v3(0, 50, 50));
    const { cmd, line } = look(m, 0, 0.04);
    step(m, cmd);
    for (let i = 0; i < 10; i++) { put(m, ME, v3(0, 50, 50)); step(m); }
    if (net) m.load(sent({ t: 'st', g: 1, n: 1, ack: 1, s: m.save(), e: [] }).s); // rounds its life
    Object.assign(p, { stats: { ...p.stats, gravity: 0, spread: 0 } });
    const b = m.bullets.find((x) => x.mode === MODE.wait);
    assert.ok(b, `${cards}: no echo waits`);
    let most = -1;
    for (let i = 0; i < 90 && m.bullets.includes(b) && b.pos.z > -far - 9; i++) { put(m, ME, v3(0, 50, 50)); step(m); if (b.pos.z < -far - 1.1) most = Math.max(most, line(b.pos)); }
    assert.ok(most >= 0 && most < 0.2, `${cards}, wall at ${far} m${net ? ', from the network' : ''}: ${most} m beside the line`);
    echoes++;
  }
  assert.equal(echoes, 138);
});

test('only for a shot with a view, and only until it is used: bounces, slime, small ones, and what a shield throws back have none', () => {
  const m = fight(place(wall(1)), [['pierce', 'bounce', 'cling', 'pack', 'boom', 'echo']]);
  put(m, ME, v3(0, 50, 50));
  const { cmd } = look(m, 0, 0.04);
  step(m, { ...cmd, view: undefined });
  assert.ok(m.bullets.length && m.bullets.every((b) => b.turn === null));
  Object.assign(m, { bullets: [] });
  Object.assign(m.players[0], { fireCd: 0, reloadT: 0, ammo: 5 });
  step(m, cmd);
  for (let i = 0; i < 5; i++) { put(m, ME, v3(0, 50, 50)); step(m); }
  assert.ok(m.bullets.length > 4, 'it never got to the wall');
  for (const b of m.bullets) assert.equal(b.turn !== null, b.mode === MODE.wait, 'only the echo that still waits has one');
  const n = fight(place(), [['pierce']]), q = n.players[1];
  put(n, ME, v3(0, 0, -6));
  step(n, look(n, 0, 0).cmd);
  const [b] = n.bullets;
  for (let i = 0; i < 20 && !b.thrown; i++) { put(n, ME, v3(0, 0, -6)); q.blockT = 0.3; step(n); }
  assert.deepEqual([b.thrown, b.turn], [1, null]);
});

test('a guest with delay hits whoever is under the crosshair behind a wall, at every size and with Scatterbrain, and sees its own bullet fly there without a jump', () => {
  const many = (id: CardId, n: number): CardId[] => Array<CardId>(n).fill(id), sizes: [number, CardId[]][] = [[1, []], [0.2, many('small', 7)], [3, many('tank.e', 7)]];
  for (const far of [1, 3, 8, 14]) for (const delay of [1, 3, 6]) for (const [size, body] of sizes) for (const gun of [[], ['buck.e']] as CardId[][]) { // steps each way: 33, 100 and 200 ms there and back
    if ((size !== 1 || gun.length) && delay !== 3 || far < size * 0.5 + 0.3 || (gun.length && far > 3)) continue; // as above: it does not fit there, or the spread is wider than a player
    const o = online(delay), st = o.host.save(), [foe, p] = o.host.players, arena = place(wall(far)), name = `wall at ${far} m, delay ${delay}, size ${size}, ${gun}`;
    for (const m of [o.host, o.guest]) Object.defineProperty(m, 'arena', { value: arena });
    st.players[1].cards = ['pierce', ...body, ...gun];
    o.host.load({ ...st, arenaIndex: 0 });
    p.ammo = p.stats.ammo;
    assert.ok(Math.abs(p.stats.size - size) < 0.05, `${name}: it is ${p.stats.size}`);
    let id = -1, fired = -1, jump = 0, seen = 0, hit = false, last: V3 | null = null, cmd: Partial<Cmd> = {}, feet = v3(0, 50, 50);
    for (let i = 0; i < 600 && (fired < 0 || i < fired + 70); i++) {
      Object.assign(foe, { hp: 100, pos: { ...feet }, vel: v3() });
      Object.assign(p, { pos: { ...ME }, vel: v3() });
      for (const m of [o.host, o.guest]) Object.assign(m.players[1].stats, { gravity: 0 }); // or it falls below somebody 20 m away
      if (o.guest.phase === 'fight' && i === 260) { // the other one steps behind the wall, and everybody sees it
        const { at } = look(o.guest, 0, 0.02, 1);
        let t = 1;
        while (at(t).z > -far - 9) t += 0.05;
        feet = v3(at(t).x, at(t).y - 0.75, at(t).z);
      }
      if (fired < 0 && i === 320) { fired = i; cmd = look(o.guest, 0, 0.02, 1).cmd; }
      o.step({ ...idleCmd(), ...(fired >= 0 ? { ...cmd, fire: i === fired } : {}) });
      hit ||= foe.hp < 100;
      const b = o.guest.bullets.find((x) => x.by === 1 && (id < 0 || x.id === id));
      if (!b) { last = null; continue; }
      id = b.id;
      if (last) { seen++; jump = Math.max(jump, len(sub(b.pos, last)) - GUN.bulletSpeed * DT); } // with 200 ms every bullet may stand still for a step, also without this card
      last = { ...b.pos };
    }
    assert.ok(fired > 0 && seen > 8, `${name}: the test saw no shot`);
    assert.ok(hit, `${name}: nobody was hit`);
    assert.ok(jump < 0.2, `${name}: the bullet jumped ${jump} m`);
  }
});

test('a state keeps the turn of a bullet to a millionth', () => {
  const m = fight(place(wall(14)), [['pierce', 'buck.e']]);
  put(m, ME, v3(0, 50, 50));
  step(m, look(m, 0, 0.04).cmd);
  const s = sent({ t: 'st', g: 1, n: 1, ack: 1, s: m.save(), e: [] }).s.bullets;
  assert.ok(s.length > 2 && s.every((b) => b.turn));
  s.forEach(({ turn }, i) => { const t = m.bullets[i].turn!; assert.ok(len(sub(turn!, t)) < 1e-5 && Math.abs(turn!.at - t.at) < 1e-3); });
});
