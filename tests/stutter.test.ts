// The sign for a bad connection: who gets it, when, and for how long.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DT } from '../src/sim/config.ts';
import { GuestLobby, HostLobby } from '../src/sim/lobby.ts';
import type { LobbyEvents, LobbyLink } from '../src/sim/lobby.ts';
import type { Message } from '../src/sim/sync.ts';
import { idleCmd } from '../src/sim/sync.ts';
import { decode, encode } from '../src/sim/wire.ts';
import './no-intro.ts';

const none = (): void => {}, on: LobbyEvents = { changed: none, start: none, stopped: none, left: none, rows: none };

/** Host Kim and guests in the middle of a fight. Every message takes 3 steps, and some take 12. */
function fight(names: string[], late = 0) {
  const host = new HostLobby('Kim', { startCards: 0, timeLimit: 0 }, [2, 2], true, () => 1, on), held = new Set<string>();
  let now = 0, n = 0, frozen = false;
  const guests = names.map((name) => {
    const wires: { at: number; run: () => void }[] = [];
    const link = (to: (m: Message) => void): LobbyLink => ({ busy: false, silence: 0, ping: 40, close: none, send: (m) => {
      const data = encode(m);
      wires.push({ at: now + (late && ++n % late === 0 ? 12 : 3), run: () => to(decode(typeof data === 'string' ? data : data.buffer)!) });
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
      if (!frozen) { deliver(); host.play?.step(idleCmd); }
      for (const g of guests) if (g.guest.play && !g.hidden) { g.guest.play.refresh(DT); g.guest.play.step(idleCmd); }
      const all = guests.at(-1)!.guest.state?.seats.filter((s) => s.stutters).map((s) => s.name).join() ?? '';
      if (all !== (seen.at(-1) ?? '')) seen.push(all);
    }
    return seen;
  };
  for (const g of guests) g.guest.hello(g.name, g.name);
  run(0.2);
  host.start();
  assert.deepEqual(run(5), []);
  assert.equal(host.play!.match.phase, 'fight');
  const signs = (): string[][] => [host, ...guests.map((g) => g.guest)].map((l) => l.state!.seats.filter((s) => s.stutters).map((s) => s.name));
  return { host, guests, run, signs, freeze: (on: boolean) => { frozen = on; }, hold: (name: string, on: boolean) => { if (on) held.add(name); else held.delete(name); } };
}

test('nobody gets a sign for single late messages', () => {
  assert.deepEqual(fight(['Ana', 'Bo', 'Cy'], 20).run(20), []);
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
  const f = fight(['Ana', 'Bo', 'Cy']);
  for (const g of f.guests) f.hold(g.name, true);
  f.run(0.6);
  for (const g of f.guests) f.hold(g.name, false);
  assert.deepEqual(f.run(8), ['Kim', '']);
});

test('when one guest stutters, everybody sees that it is this guest', () => {
  for (const names of [['Ana', 'Bo', 'Cy'], ['Bo']]) {
    const f = fight(names);
    f.hold('Bo', true);
    f.run(0.8);
    assert.deepEqual(f.host.state.seats.filter((s) => s.stutters).map((s) => s.name), ['Bo'], 'already during a long gap');
    f.hold('Bo', false);
    f.run(0.5);
    assert.deepEqual(f.signs(), [f.host, ...f.guests].map(() => ['Bo']));
    assert.deepEqual(f.run(8), ['Bo', '']);
  }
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
});

test('a guest who tells nonsense accuses nobody else', () => {
  const f = fight(['Ana', 'Bo', 'Cy']);
  for (const late of ['x', null, -5, 0.5]) f.host.receive({ t: 'in', g: 1, n: 1, c: [], late }, f.guests[0].down);
  assert.deepEqual(f.run(1), []);
  f.host.receive({ t: 'in', g: 1, n: 1, c: [], late: 1e12 }, f.guests[0].down);
  assert.deepEqual(f.run(8), ['Ana', '']);
});
