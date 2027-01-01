import { Match } from '../../src/sim/match/match.ts';
import type { Cmd, GameEvent } from '../../src/sim/match/match.ts';
import { cleanRules } from '../../src/sim/rules.ts';
import { GuestSync, HostSync, idleCmd } from '../../src/sim/online/sync.ts';
import type { InputMsg, StateMsg } from '../../src/sim/online/sync.ts';
import { decode, encode } from '../../src/sim/online/wire.ts';
import { DT } from '../../src/sim/config.ts';

/** What arrives on the other side of a connection. */
export const sent = <T extends object>(m: T): T => {
  const data = encode(m);
  return decode(typeof data === 'string' ? data : data.buffer) as unknown as T;
};

/** Host and guest over a connection that delays every message by a number of steps. For small, exact tests. */
export function online(delay: number, seed = 1) {
  const rules = cleanRules({ rounds: 3 }), host = new Match(rules, seed), guest = new Match(rules, seed + 1);
  guest.predict = true;
  guest.events = [];
  const hs = new HostSync(1), gs = new GuestSync(1, 1, 2);
  const wire: { at: number; run: () => void }[] = [];
  let now = 0;
  const send = <T extends object>(m: T, to: (m: T) => void): void => { const got = sent(m); wire.push({ at: now + delay, run: () => to(got) }); };
  return {
    host, guest, hs, gs,
    /** One step on both sides. Returns what happened on the host and what the guest gets to see. */
    step(cmd: Cmd = idleCmd(), hostCmd: Cmd = idleCmd()): { host: GameEvent[]; shown: GameEvent[] } {
      now++;
      for (const w of wire.filter((x) => x.at <= now)) { wire.splice(wire.indexOf(w), 1); w.run(); }
      host.step([hostCmd, hs.next(host)]);
      const events = host.events;
      host.events = [];
      const state = hs.after(() => host.save(), events);
      if (state) send<StateMsg>(state, (m) => gs.receive(m));
      const shown = gs.apply(guest, DT);
      const r = gs.step(guest, cmd);
      if (r.msg) send<InputMsg>(r.msg, (m) => hs.receive(m));
      return { host: events, shown: [...shown, ...r.events] };
    },
  };
}
