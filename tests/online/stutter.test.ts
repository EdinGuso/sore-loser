// The sign for a bad connection: who gets it, when, and for how long.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../../src/sim/config.ts';
import { GuestLobby } from '../../src/sim/online/lobby-guest.ts';
import { HostLobby } from '../../src/sim/online/lobby-host.ts';
import type { LobbyEvents, LobbyLink } from '../../src/sim/online/lobby.ts';
import type { Message } from '../../src/sim/online/sync.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { decode, encode } from '../../src/sim/online/wire.ts';
import { Stutter } from '../../src/sim/online/stutter.ts';
import '../helpers/no-intro.ts';

const none = (): void => {}, on: LobbyEvents = { changed: none, start: none, stopped: none, left: none, back: none, rows: none };

/**
 * Host Kim and guests in the middle of a fight. late: every how many messages one takes 9 steps longer. delay: steps that a message
 * takes for the first guest, 2 more for each one after.
 */
function fight(names: string[], { late = 0, delay = 2, size = 2, seconds = 5 } = {}) {
  const host = new HostLobby('Kim', { startCards: 0, timeLimit: 0 }, [size, size], true, () => 1, on), held = new Set<string>();
  let now = 0, n = 0, frozen = false;
  const guests = names.map((name, k) => {
    const wires: { at: number; run: () => void }[] = [];
    const link = (to: (m: Message) => void): LobbyLink => ({ busy: false, silence: 0, ping: 40, close: none, send: (m) => {
      const data = encode(m);
      wires.push({ at: now + delay + 2 * k + (late && ++n % late === 0 ? 9 : 0), run: () => to(decode(typeof data === 'string' ? data : data.buffer)!) });
    } });
    const down = link((m) => guest.receive(m)), up = link((m) => host.receive(m, down)), guest = new GuestLobby(up, on);
    return { name, guest, wires, down, hidden: false };
  });
  const deliver = (): void => {
    for (const { name, wires } of guests) {
      if (held.has(name)) continue;
      const due = wires.filter((w) => w.at <= now);
      wires.splice(0, wires.length, ...wires.filter((w) => w.at > now));
      for (const w of due) w.run();
    }
  };
  /** Runs for this long. Returns who has the sign on each screen, whenever that changes on the one of the last guest. */
  const run = (seconds: number): string[] => {
    const seen: string[] = [];
    for (let i = 0; i < seconds / DT; i++) {
      now++;
      if (!frozen) { deliver(); if (!host.waitFor) host.play?.step(idleCmd); }
      for (const g of guests) if (g.guest.play && !g.hidden && !g.guest.waitFor) { g.guest.play.refresh(DT); g.guest.play.step(idleCmd); }
      const all = guests.at(-1)!.guest.state?.seats.filter((s) => s.stutters).map((s) => s.name).join() ?? '';
      if (all !== (seen.at(-1) ?? '')) seen.push(all);
    }
    return seen;
  };
  for (const g of guests) g.guest.hello(g.name, g.name);
  run(0.2);
  host.start();
  assert.deepEqual(run(seconds), []);
  assert.equal(host.play!.match.phase, seconds < 3 ? 'countdown' : 'fight');
  const signs = (): string[][] => [host, ...guests.map((g) => g.guest)].map((l) => l.state!.seats.filter((s) => s.stutters).map((s) => s.name));
  return { host, guests, run, signs, freeze: (on: boolean) => { frozen = on; }, hold: (name: string, on: boolean) => { if (on) held.add(name); else held.delete(name); } };
}

// Bug (2026-12-30): the gap of a guest who was given up still counted, so with one more short gap of somebody else all seemed to wait, and the host got the sign.
test('the gap of somebody who has left does not accuse the host', () => {
  const s = new Stutter(), step = (n: number, ids: number[], missing: number): void => { for (let i = 0; i < n; i++) s.update(ids.map((id) => ({ id, missing: id === missing, late: 0 }))); };
  step(60, [1, 2, 3], 0);
  step(20, [1, 2, 3], 3);
  step(12, [1, 2], 2);
  step(60, [1, 2], 0);
  assert.ok(!s.has(0));
  // The host does get it when really all wait.
  for (let i = 0; i < 20; i++) s.update([1, 2].map((id) => ({ id, missing: true, late: 0 })));
  step(60, [1, 2], 0);
  assert.ok(s.has(0));
});

test('nobody gets a sign for single late messages', () => {
  assert.deepEqual(fight(['Ana', 'Bo', 'Cy'], { late: 20 }).run(20), []);
});

test('when the page of the host stands still, everybody sees that it is the host, also with one guest', () => {
  for (const names of [['Ana', 'Bo', 'Cy'], ['Ana']]) {
    const f = fight(names);
    f.freeze(true);
    f.run(0.5);
    f.freeze(false);
    f.run(1);
    assert.deepEqual(f.signs(), [f.host, ...f.guests].map(() => ['Kim']));
    assert.deepEqual(f.run(8), ['Kim', ''], 'it stays a few seconds, without flickering');
  }
});

test('when the connection of the host stutters, it is the host and not all the guests', () => {
  for (const seconds of [0.4, 0.5, 0.6, 0.7, 1, 1.5, 2.2]) {
    const f = fight(['Ana', 'Bo', 'Cy']), seen: string[] = [];
    for (const g of f.guests) f.hold(g.name, true);
    f.run(seconds);
    // They never come back in the same moment, and whoever is last must not get the blame.
    for (const g of f.guests) { f.hold(g.name, false); f.run(4 * DT); seen.push(...f.signs()[0]); }
    assert.deepEqual([...new Set([...seen, ...f.run(8)])], ['Kim', ''], `${seconds} s`);
  }
});

test('a guest whose gap goes on after the one of the host gets the sign too', () => {
  const f = fight(['Ana', 'Bo', 'Cy']);
  for (const g of f.guests) f.hold(g.name, true);
  f.run(0.5);
  for (const g of f.guests) f.hold(g.name, g.name === 'Bo');
  f.run(3);
  assert.ok(f.signs()[0].includes('Bo'));
});

test('when one guest stutters, everybody sees that it is this guest', () => {
  const f = fight(['Ana', 'Bo', 'Cy']);
  f.hold('Bo', true);
  f.run(0.8);
  assert.deepEqual(f.signs()[0], ['Bo'], 'already during a long gap');
  f.hold('Bo', false);
  f.run(0.5);
  assert.deepEqual(f.signs(), [f.host, ...f.guests].map(() => ['Bo']));
  assert.deepEqual(f.run(8), ['Bo', '']);
});

test('with a single guest, a gap in both directions gives both the sign, and one in one direction only one of them', () => {
  for (const [seconds, delay] of [[0.4, 2], [0.8, 2], [2, 2], [0.8, 8]]) {
    const f = fight(['Bo'], { size: 1, delay });
    f.hold('Bo', true);
    f.run(seconds);
    assert.deepEqual(f.signs()[0], [], 'too early to tell');
    f.hold('Bo', false);
    assert.deepEqual(f.run(8), ['Kim,Bo', ''], `${seconds} s with a delay of ${delay} steps`);
  }
  const f = fight(['Bo'], { size: 1 }), [bo] = f.guests;
  bo.hidden = true; // the page of the guest stands still
  f.run(0.6);
  bo.hidden = false;
  assert.deepEqual(f.run(8), ['Bo', '']);
});

test('no sign for a short gap, and none for somebody who looked at another window', () => {
  const f = fight(['Ana', 'Bo', 'Cy']), [ana] = f.guests;
  f.hold('Bo', true);
  f.run(0.15);
  f.hold('Bo', false);
  assert.deepEqual(f.run(3), []);
  ana.hidden = true;
  ana.guest.away(true);
  assert.deepEqual(f.run(2), []);
  ana.hidden = false;
  ana.guest.away(false);
  assert.deepEqual(f.run(3), []);
  // In a duel the match waits, and with a long delay both hear late that it goes on.
  for (const side of ['guest', 'host']) {
    const d = fight(['Bo'], { size: 1, delay: 9 }), [bo] = d.guests, away = (v: boolean): void => { if (side === 'host') { d.freeze(v); d.host.away(v); } else { bo.hidden = v; bo.guest.away(v); } };
    away(true);
    d.run(2);
    away(false);
    assert.deepEqual(d.run(4), [], side);
  }
});

test('the gap of one guest does not make the next ones be judged too early', () => {
  const s = new Stutter();
  for (let i = 0; i < 160; i++) s.update([[1, 0], [2, 65], [3, 73]].map(([id, from]) => ({ id, missing: i >= from && i < 120, late: 0 })));
  assert.deepEqual([0, 1, 2, 3].filter((id) => s.has(id)), [0, 1], 'first a guest alone, then the line of the host');
});

test('only gaps during a fight count', () => {
  const f = fight(['Ana', 'Bo', 'Cy'], { seconds: 1 });
  f.hold('Bo', true);
  f.run(0.8);
  f.hold('Bo', false);
  assert.deepEqual(f.run(4), []);
  assert.equal(f.host.play!.match.phase, 'fight');
  // A gap at the end of one fight is not added to a short one at the start of the next.
  const s = new Stutter(), play = (steps: number, missing: boolean): void => { for (let i = 0; i < steps; i++) s.update([{ id: 1, missing, late: 0 }, { id: 2, missing: false, late: 0 }]); };
  play(9, true);
  s.update([]);
  play(8, true);
  play(60, false);
  assert.equal(s.has(1), false);
  play(20, true);
  play(60, false);
  assert.equal(s.has(1), true, 'the test cannot see a sign at all');
});

test('a guest who tells nonsense accuses nobody else', () => {
  const f = fight(['Ana', 'Bo', 'Cy']);
  for (const late of ['x', null, -5, 0.5]) f.host.receive({ t: 'in', g: 1, n: 1, c: [], late }, f.guests[0].down);
  assert.deepEqual(f.run(1), []);
  f.host.receive({ t: 'in', g: 1, n: 1, c: [], late: 1e12 }, f.guests[0].down);
  assert.deepEqual(f.run(8), ['Ana', '']);
});
