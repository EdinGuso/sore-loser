import { Match } from '../src/sim/match.ts';
import type { Cmd, GameEvent } from '../src/sim/match.ts';
import { GuestSync, HostSync, idleCmd } from '../src/sim/sync.ts';
import { DT } from '../src/sim/config.ts';

/** Host and guest over a connection that delays every message by a number of steps. For small, exact tests. */
export function online(delay: number, seed = 1) {
  const host = new Match(3, [false, false], seed), guest = new Match(3, [false, false], seed + 1);
  guest.predict = true;
  guest.events = [];
  const hs = new HostSync(1), gs = new GuestSync(1);
  const wire: { at: number; run: () => void }[] = [];
  let now = 0;
  const send = (m: unknown, to: (m: never) => void): void => { const text = JSON.stringify(m); wire.push({ at: now + delay, run: () => to(JSON.parse(text) as never) }); };
  return {
    host, guest, hs, gs,
    /** One step on both sides. Returns what happened on the host and what the guest gets to see. */
    step(cmd: Cmd = idleCmd(), hostCmd: Cmd = idleCmd()): { host: GameEvent[]; shown: GameEvent[] } {
      now++;
      for (const w of wire.filter((x) => x.at <= now)) { wire.splice(wire.indexOf(w), 1); w.run(); }
      host.step([hostCmd, hs.next(host)]);
      const events = host.events;
      host.events = [];
      const state = hs.after(host, events);
      if (state) send(state, (m) => gs.receive(m));
      const shown = gs.apply(guest, DT);
      const r = gs.step(guest, cmd);
      if (r.msg) send(r.msg, (m) => hs.receive(m));
      return { host: events, shown: [...shown, ...r.events] };
    },
  };
}
