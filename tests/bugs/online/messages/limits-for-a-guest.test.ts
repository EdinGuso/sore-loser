// Limits for what a guest accepts from a host (2026-12-30): too many events, far places and too many early states are ignored.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../../../../src/sim/config.ts';
import { GuestLobby } from '../../../../src/sim/online/lobby-guest.ts';
import type { GameEvent, MatchState } from '../../../../src/sim/match/match.ts';
import { v3 } from '../../../../src/sim/math.ts';
import { cleanRules } from '../../../../src/sim/rules.ts';
import { EVENTS_PER_PICTURE, MOST_EVENTS, MOST_KEYS, MOST_PER_PICTURE } from '../../../../src/sim/online/sync.ts';
import type { Message, StateMsg } from '../../../../src/sim/online/sync.ts';
import { LONGEST_KEY } from '../../../../src/sim/online/wire.ts';
import { online, sent } from '../../../helpers/online.ts';

const lands = (n: number, pos = v3()): GameEvent[] => Array.from({ length: n }, () => ({ type: 'land', id: 0, pos }));

test('too many events are ignored, but not the start of a fight', () => {
  const o = online(0);
  o.step();
  const got = (n: number, e: GameEvent[]): GameEvent[] => { o.gs.receive({ t: 'st', g: 1, n, ack: 0, s: o.host.save(), e }); return o.gs.apply(o.guest, DT); };
  const pictures = (n: number, e: GameEvent[]): GameEvent[][] => [got(n, e), ...Array.from({ length: 20 }, (_, i) => got(n + 1 + i, []))];
  assert.equal(pictures(50, lands(900)).flat().length, 900, 'all events of a wild step must arrive');
  const shown = pictures(100, [{ type: 'fightStart' }, ...lands(2 * MOST_EVENTS)]);
  assert.equal(shown[0][0].type, 'fightStart');
  assert.equal(shown.flat().length, MOST_EVENTS);
  assert.equal(Math.max(...shown.map((e) => e.length)), EVENTS_PER_PICTURE);
});

// Found 2027-01-02, with 400 bullets for each player in the air: a guest showed 200 events a picture, more waited than it keeps, and it lost hits and deaths for good.
test('with very many bullets the events of impacts and hits come at once, others not', () => {
  const o = online(0), hits = (n: number): GameEvent[] => Array.from({ length: n }, () => ({ type: 'hit', id: 0, by: null, pos: v3(), dir: v3(1), damage: 1 }));
  o.step();
  let n = 200;
  const got = (e: GameEvent[]): number => { o.gs.receive({ t: 'st', g: 1, n: ++n, ack: 0, s: o.host.save(), e }); return o.gs.apply(o.guest, DT).length; };
  assert.deepEqual([got(hits(MOST_PER_PICTURE + 50)), got([])], [MOST_PER_PICTURE, 50]);
  assert.deepEqual([got([...hits(300), ...lands(EVENTS_PER_PICTURE + 50), ...hits(300)]), got([])], [300 + EVENTS_PER_PICTURE, 350]);
  const blocked = Array.from({ length: 400 }, (_, i): GameEvent => ({ type: 'reflect', id: 0, pos: v3(), key: `r${i}:1` })); // two shields and a large shot between them
  assert.equal(got(blocked), blocked.length);
  const caught = Array.from({ length: 400 }, (): GameEvent => ({ type: 'effect', id: 0, card: 'back', pos: v3(), to: v3() }));
  assert.equal(got(caught), caught.length);
});

test('when too many events wait, hits and deaths go last', () => {
  const o = online(0), state = (): MatchState => o.host.save(), hit: GameEvent = { type: 'hit', id: 0, by: null, pos: v3(), dir: v3(1), damage: 1 };
  const flashes = (from: number): GameEvent[] => Array.from({ length: MOST_EVENTS }, (_, i) => ({ type: 'impact', owner: 0, pos: v3(), n: v3(0, 1), size: 1, key: `i${from + i}` }));
  o.hs.after(state, [{ type: 'death', id: 0, by: null, pos: v3() }, hit, ...flashes(0)], true); // the line is busy, so they wait
  o.hs.after(state, [...flashes(MOST_EVENTS), { type: 'fightOver' }], true);
  const { e } = o.hs.after(state, []) ?? o.hs.after(state, [])!;
  assert.equal(e.length, MOST_EVENTS);
  assert.deepEqual([e[0].type, e[1].type, e.at(-1)!.type], ['death', 'hit', 'fightOver']);
  assert.equal((e.at(-2) as { key: string }).key, `i${2 * MOST_EVENTS - 1}`, 'the newest impact is gone');
});

test('a guest remembers only the newest keys', () => {
  const o = online(0), s = o.host.save(), { shown } = o.gs as unknown as { shown: Set<string> };
  for (let n = 1; n <= 5; n++) o.gs.receive({ t: 'st', g: 1, n, ack: 0, s, e: Array.from({ length: MOST_EVENTS }, (_, i) => ({ type: 'shoot', id: 1, pos: v3(), dir: v3(), look: 0, key: `s${n * MOST_EVENTS + i}` })) });
  assert.equal(shown.size, MOST_KEYS);
  assert.ok(shown.has(`${s.fight}s${6 * MOST_EVENTS - 1}`), 'the newest one is gone');
});

test('in one picture only the last start of a fight is shown', () => {
  const o = online(0), start: GameEvent = { type: 'fightStart' }, [land] = lands(1);
  o.step();
  o.gs.receive({ t: 'st', g: 1, n: 50, ack: 0, s: o.host.save(), e: [start, start, land, start, land] });
  assert.deepEqual(o.gs.apply(o.guest, DT).map((e) => e.type), ['land', 'fightStart', 'land']);
});

test('a key that is too long is not read', () => {
  const s = online(0).host.save(), read = (length: number): StateMsg | null => sent<StateMsg>({ t: 'st', g: 1, n: 1, ack: 0, s, e: [{ type: 'shoot', id: 1, pos: v3(), dir: v3(), look: 0, key: 's'.padEnd(length, '1') }] });
  assert.equal(read(LONGEST_KEY)?.e.length, 1);
  assert.equal(read(LONGEST_KEY + 1), null);
});

test('a host keeps no more events than a guest takes, and its message arrives', () => {
  const o = online(0), state = (): ReturnType<typeof o.host.save> => o.host.save();
  o.hs.after(state, [{ type: 'fightStart' }], true);
  for (let i = 0; i < 5; i++) assert.equal(o.hs.after(state, lands(MOST_EVENTS / 2), true), null, 'the connection was not busy');
  const { e } = sent(o.hs.after(state, [{ type: 'go' }])!);
  assert.deepEqual([e.length, e[0].type, e[1].type, e.at(-1)!.type], [MOST_EVENTS, 'fightStart', 'land', 'go'], 'the newest ones count');
});

test('places far outside of the arena are ignored', () => {
  const o = online(0), good = o.host.save(), from = { ...good.players[0].pos };
  const bullet = { id: 1, owner: 0, by: 0, pos: v3(0, 3999), vel: v3(), damage: 1, size: 1, bounces: 0, homing: 0, blast: 0, life: 3, child: false, look: 0, pierce: 0, skip: -1, back: 0, mode: 0, thrown: 0, turn: null };
  let n = 50;
  const load = (s: object, e: GameEvent[] = []): GameEvent[] => { o.gs.receive({ t: 'st', g: 1, n: ++n, ack: 0, s: { ...good, ...s }, e }); return o.gs.apply(o.guest, DT); };
  load({});
  for (const x of [1e5, -1e5, 1e300]) {
    for (const pos of [v3(x), v3(0, x), v3(0, 0, x)]) {
      load({ players: good.players.map((p) => ({ ...p, pos })) });
      assert.deepEqual(o.guest.players[0].pos, from);
      load({ bullets: [{ ...bullet, pos }] });
      assert.equal(o.guest.bullets.length, 0);
      assert.equal(load({}, lands(1, pos)).length, 0);
    }
  }
  load({ bullets: [bullet] });
  assert.equal(o.guest.bullets.length, 1, 'the farthest real bullet must arrive');
});

test('of too many early states only the first and the newest are kept', () => {
  const none = (): void => {}, lobby = new GuestLobby({ busy: false, silence: 0, ping: 0, close: none, send: none }, { changed: none, start: none, stopped: none, left: none, back: none, rows: none });
  const s = online(0).host.save();
  // The very first one is late, as it happens online.
  for (const n of [2, 3, 1, ...Array.from({ length: 87 }, (_, i) => i + 4)]) lobby.receive({ t: 'st', g: 1, n, ack: 0, s: { ...s, phaseT: n }, e: [n === 1 ? { type: 'fightStart' } : { type: 'land', id: 0, pos: v3() }] } satisfies Message);
  lobby.receive({ t: 'lobby', n: 1, seats: [], playing: true, match: { g: 1, you: 1, rules: cleanRules({}), names: ['A', 'B'] } });
  const { play } = lobby, e = play!.refresh(DT);
  assert.equal(play!.match.phaseT, 90);
  assert.equal(e[0].type, 'fightStart');
  assert.ok(e.length > 1 && e.length <= 10, `${e.length} were kept`);
});

test('a guest begins a match only as a player that exists', () => {
  const none = (): void => {}, lobby = new GuestLobby({ busy: false, silence: 0, ping: 0, close: none, send: none }, { changed: none, start: none, stopped: none, left: none, back: none, rows: none });
  const wrong = [undefined, null, -1, 2, 0.5, '0', '1', 'length', 'map', '__proto__', [1], {}];
  const list = (you: unknown, n: number): void => lobby.receive({ t: 'lobby', n, seats: [], playing: true, match: { g: n, you, rules: { teams: [0, 1] }, names: ['A', 'B'] } });
  wrong.forEach((you, i) => { list(you, i + 1); assert.equal(lobby.play, null, String(you)); });
  list(1, 99);
  assert.equal(lobby.play!.me, 1);
});
