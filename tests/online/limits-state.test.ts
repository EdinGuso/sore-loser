// What a guest takes from the states and events of a host: each limit on its own. The lists of the lobby are in limits-list.test.ts.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import { DT } from '../../src/sim/config.ts';
import { MAX_BULLETS, MAX_CARDS } from '../../src/sim/match/match.ts';
import type { GameEvent, MatchState } from '../../src/sim/match/match.ts';
import { v3 } from '../../src/sim/math.ts';
import { idleCmd, MOST_EVENTS } from '../../src/sim/online/sync.ts';
import { decode, encode } from '../../src/sim/online/wire.ts';
import { online, sent } from '../helpers/online.ts';

const bullet: MatchState['bullets'][0] = { id: 1, owner: 0, by: 0, pos: v3(0, 5), vel: v3(0, 0, 9), damage: 1, size: 1, bounces: 0, homing: 0, blast: 0, life: 3, child: false, look: 0, pierce: 0, skip: -1, back: 0, mode: 0, thrown: 0, turn: { x: 0, y: 0.5, z: 0, at: 0.2 } };
const pick: MatchState['picks'][0] = { id: 0, offer: ['tank', 'shoes', 'jump'], box: [], fallback: 0, chosen: 1 };
const good = online(0).host.save(), [player] = good.players, land: GameEvent = { type: 'land', id: 0, pos: v3() };
const bytes = (s: Partial<MatchState>, e: GameEvent[] = []): Uint8Array<ArrayBuffer> => encode({ t: 'st', g: 1, n: 1, ack: 0, s: { ...good, ...s }, e }) as Uint8Array<ArrayBuffer>;
const firstChange = (a: Uint8Array, b: Uint8Array): number => a.findIndex((x, i) => x !== b[i]);
const glassAt = ARENAS.findIndex((a) => a.boxes.some((b) => b.glass)), pane = ARENAS[glassAt].boxes.findIndex((b) => b.glass);

test('a message with a longer list than allowed is not read', () => {
  // The same message with one thing in the list and with two: the first byte that differs is the number of things.
  const lists: [string, number, Uint8Array, Uint8Array][] = [
    ['events', MOST_EVENTS, bytes({}, [land]), bytes({}, [land, land])],
    ['score', 8, bytes({ score: [0] }), bytes({ score: [0, 0] })],
    ['fights', 8, bytes({ fights: [0] }), bytes({ fights: [0, 0] })],
    ['picks', 8, bytes({ picks: [pick] }), bytes({ picks: [pick, pick] })],
    ['panes', 255, bytes({ panes: [[0, 1]] }), bytes({ panes: [[0, 1], [0, 1]] })],
    ['players', 8, bytes({ players: [player] }), bytes({ players: [player, player] })],
    ['cards', MAX_CARDS, bytes({ players: [{ ...player, cards: ['tank'] }] }), bytes({ players: [{ ...player, cards: ['tank', 'tank'] }] })],
    ['kinds of bullets', MAX_BULLETS, bytes({ bullets: [bullet] }), bytes({ bullets: [bullet, { ...bullet, damage: 2 }] })],
    ['bullets', MAX_BULLETS, bytes({ bullets: [bullet] }), bytes({ bullets: [bullet, bullet] })],
  ];
  for (const [name, most, one, two] of lists) {
    const at = firstChange(one, two);
    const arrives = (n: number): boolean => {
      const long = new Uint8Array(400_000); // enough for the longest list
      long.set(one.subarray(0, at - 1));
      new DataView(long.buffer).setUint16(at - 1, n);
      return !!decode(long.buffer);
    };
    assert.deepEqual([arrives(most), arrives(most + 1)], [true, false], name);
  }
});

test('what is no message is not read, and states only come packed', () => {
  for (const x of ['', '{', 'null', '5', '[]', '{}', '{"t":5}', JSON.stringify({ t: 'st', g: 1, n: 1, ack: 0, s: good, e: [] }), 7, null, new ArrayBuffer(0)]) assert.equal(decode(x), null, String(x).slice(0, 40));
  const event = bytes({}, [{ type: 'go' }]), at = firstChange(event, bytes({}, [{ type: 'fightStart' }]));
  event[at] = 99;
  assert.equal(decode(event.buffer), null, 'an event of a kind that does not exist');
});

test('numbers that do not fit into a message arrive as the largest one', () => {
  const [p] = sent({ t: 'st', g: 1, n: 1, ack: 0, e: [], s: { ...good, players: [{ ...player, hp: 1e300, dry: 300 }] } }).s.players;
  assert.ok(p.hp > 1e38 && Number.isFinite(p.hp) && p.dry === 255, `${p.hp} ${p.dry}`);
});

test('each number of a state has to be one, and each player has to exist', () => {
  const { guest } = online(0), full: MatchState = { ...good, arenaIndex: glassAt, phase: 'pick', panes: [[pane, 5]], picks: [pick], bullets: [bullet] };
  const wrong = (path: string[], x: unknown): void => {
    const s = structuredClone(full), last = path.at(-1)!;
    (path.slice(0, -1).reduce((o, k) => o[k] as Record<string, unknown>, s as unknown as Record<string, unknown>))[last] = x;
    assert.throws(() => guest.load(s), /^Error: bad/, `${path.join('.')}: ${String(x)}`);
  };
  const numbers = (o: object, path: string[] = []): string[][] => Object.entries(o).flatMap(([k, x]) => (typeof x === 'number' ? [[...path, k]] : x && typeof x === 'object' ? numbers(x as object, [...path, k]) : []));
  // These cannot be wrong: the last two are only looked up, and a player is known by the place in the list.
  const all = numbers(full).filter((p) => !/^players\.\d\.id$|^picks\.0\.chosen$|^panes\.0\.0$/.test(p.join('.')));
  assert.ok(all.length > 100 && all.some((p) => p[0] === 'bullets') && ['fx', 'turn'].every((k) => all.some((p) => p.includes(k))), `${all.length}`);
  for (const path of all) for (const x of [NaN, Infinity, '1']) wrong(path, x);
  for (const path of [['picks', '0', 'id'], ['bullets', '0', 'owner'], ['bullets', '0', 'by']]) for (const x of [2, -1, 0.5]) wrong(path, x);
  assert.doesNotThrow(() => guest.load(full));
});

test('what a state has too much of is left out', () => {
  const { guest } = online(0), load = (s: object): typeof guest => { guest.load({ ...good, ...s }); return guest; }, { length } = ARENAS[glassAt].boxes;
  assert.deepEqual([load({ arenaIndex: 1e9 }).arenaIndex, load({ arenaIndex: -5 }).arenaIndex, load({ arenaIndex: 1.5 }).arenaIndex], [ARENAS.length - 1, 0, 1]);
  assert.deepEqual([load({ opened: 99 }).opened, load({ winner: 7 }).winner, load({ winner: null }).winner, load({ phase: 'x' }).phase], [0, 0, null, 'countdown']);
  assert.deepEqual(load({ players: good.players.map((p) => ({ ...p, cards: [undefined, 'x', 'tank', 'constructor'] })) }).players[0].cards, ['tank']);
  const solid = ARENAS[glassAt].boxes.findIndex((b) => !b.glass);
  assert.deepEqual(load({ arenaIndex: glassAt, panes: [[pane, 5], [solid, 5], [length, 5], [-1, 5], ['length', 5]] }).panes, [[pane, 5]]);
  assert.equal(load({ arenaIndex: glassAt, panes: Array(length + 9).fill([pane, 5]) }).panes.length, length);
  const [first, ...more] = load({ picks: Array(9).fill({ ...pick, offer: [...pick.offer, 'big'], box: ['big', 'mag', 'last'], chosen: 3 }) }).picks;
  assert.deepEqual([first, more.length], [{ ...pick, box: ['big', 'mag'], chosen: null }, 1]);
  assert.equal(load({ bullets: Array(MAX_BULLETS + 9).fill(bullet) }).bullets.length, MAX_BULLETS);
});

test('a guest only takes the states of its own match, and never an older one', () => {
  const o = online(0), fight = (m: object): number => { o.gs.receive({ t: 'st', g: 1, n: 50, ack: 0, s: { ...good, fight: 9 }, e: [], ...m } as never); o.gs.apply(o.guest, DT); return o.guest.fight; };
  const before = fight({ n: 20, s: good });
  for (const wrong of [{ g: 2 }, { n: 50.5 }, { n: NaN }, { n: '50' }, { ack: NaN }, { ack: 0.5 }, { n: 20 }, { n: 19 }, { n: 20 + 3601 }]) assert.equal(fight(wrong), before, JSON.stringify(wrong));
  for (const e of [undefined, null, 5, {}]) assert.doesNotThrow(() => fight({ n: 10, e }));
  assert.equal(fight({}), 9);
});

test('each part of an event is checked', () => {
  const o = online(0), pos = v3(1, 2, 3), dir = v3(0, 1, 0), card = 'tank';
  let n = 0;
  const shown = (e: object): number => { o.gs.receive({ t: 'st', g: 1, n: ++n, ack: 0, s: good, e: [e as GameEvent] }); return o.gs.apply(o.guest, DT).length; };
  const events: GameEvent[] = [
    { type: 'hit', id: 0, by: 0, pos, dir, damage: 5 }, { type: 'impact', owner: 0, pos, n: dir, size: 1, key: 'i1' }, { type: 'explode', owner: 0, pos, radius: 2, direct: true, key: 'e1' },
    { type: 'picked', id: 0, card }, { type: 'effect', id: 0, card: 'swap', pos, to: pos }, { type: 'glass', i: 1, pos, broken: true },
  ];
  const player = [-1, 2, 0.5, '0', undefined], place = [v3(NaN), v3(0, Infinity), v3(0, 0, 1e5), {}, null], number = [NaN, Infinity, '5', null];
  const wrong: Record<string, unknown[]> = {
    type: ['x', 'constructor', undefined], id: [...player, null], owner: [...player, null], by: player, pos: place, to: place, dir: place, n: place,
    damage: number, size: number, radius: number, card: ['x', 'constructor', undefined], i: [0.5, ...number], key: ['', '1', 's1<b>', null],
  };
  const tried = new Set<string>();
  for (const e of events) {
    assert.equal(shown(e), 1, e.type);
    for (const k of Object.keys(e)) for (const x of wrong[k] ?? []) { tried.add(k); assert.equal(shown({ ...e, [k]: x }), 0, `${e.type}: ${k} ${JSON.stringify(x)}`); }
    assert.equal(shown({ ...e, more: 1 }), 0, 'something that no event has');
  }
  assert.deepEqual([...tried].sort(), Object.keys(wrong).sort());
});

test('a guest waits when nothing comes from the host', () => {
  const o = online(0);
  o.gs.receive({ t: 'st', g: 1, n: 1, ack: 0, s: good, e: [] });
  o.gs.apply(o.guest, DT);
  const sends = Array.from({ length: 100 }, () => Number(!!o.gs.step(o.guest, idleCmd()).msg));
  assert.deepEqual([sends.indexOf(0), o.gs.blocked], [60, true]);
});
