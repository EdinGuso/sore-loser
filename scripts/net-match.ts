// One match of host against guest, both played by bots, over a simulated connection with delay, jitter and late messages.
import { Bot } from '../src/sim/bot.ts';
import { DT } from '../src/sim/config.ts';
import { dist } from '../src/sim/math.ts';
import { Match } from '../src/sim/match.ts';
import type { GameEvent } from '../src/sim/match.ts';
import { GuestSync, HostSync } from '../src/sim/sync.ts';

/** stall: the guest's messages are held back for 250 ms every 20 seconds. */
export const run = (rtt: number, late: number, seed: number, stall = false) => {
  const host = new Match(3, [false, false], seed), guest = new Match(3, [false, false], seed + 1);
  guest.predict = true;
  const hs = new HostSync(1), gs = new GuestSync(1);
  const bots = [new Bot(seed * 2), new Bot(seed * 2 + 1)];
  const wire: { at: number; to: 'h' | 'g'; data: string }[] = [];
  let now = 0, rs = seed * 7919;
  const rnd = () => ((rs = (rs * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  // A lost message on the real channel is sent again, so it arrives late instead of never.
  const send = (to: 'h' | 'g', m: unknown) => wire.push({ at: now + rtt / 2 + rnd() * 0.015 + (rnd() < late ? rtt + 0.05 : 0), to, data: JSON.stringify(m) });
  const shown = new Set<string>();
  let twice = 0;
  const show = (list: GameEvent[]) => { for (const e of list) if (e.type === 'shoot' && e.id === 1) { if (shown.has(e.key)) twice++; shown.add(e.key); } };
  const own: number[] = [], foe: number[] = [], ahead: number[] = [];
  const history = new Map<number, { x: number; y: number; z: number }>();
  let bytes = 0, states = 0, biggest = 0, hits = 0, guestDeaths = 0, hostDeaths = 0, picks = 0, i = 0, hostSawShots = 0;
  for (; host.phase !== 'matchOver' || guest.phase !== 'matchOver'; i++) {
    if (i > 60 * 60 * 20) throw new Error(`no end: rtt ${rtt} seed ${seed} host ${host.phase} guest ${guest.phase}`);
    now += DT;
    for (let k = wire.length - 1; k >= 0; k--) {
      if (wire[k].at > now || (stall && wire[k].to === 'h' && now % 20 < 0.25)) continue;
      const w = wire.splice(k, 1)[0], m = JSON.parse(w.data);
      if (w.to === 'h') m.t === 'pick' ? (host.phase === 'pick' && host.picker === 1 && m.round === host.round && (host.pick(m.i), picks++)) : hs.receive(m);
      else gs.receive(m);
    }
    // Host
    if (host.phase !== 'matchOver') {
      if (host.phase === 'pick' && host.picker === 0 && host.phaseT > 1) host.pick(0);
      host.step([bots[0].think(host, 0), hs.next(host)]);
      const ev = host.events; host.events = [];
      for (const e of ev) { if (e.type === 'hit') hits++; if (e.type === 'death') hostDeaths++; if (e.type === 'shoot' && e.id === 1) hostSawShots++; }
      const st = hs.after(host, ev);
      if (st) { const l = JSON.stringify(st).length; bytes += l; states++; biggest = Math.max(biggest, l); send('g', st); }
    }
    // Guest
    const seen = guest.players.map((p) => ({ ...p.pos })), r = guest.round, ph = guest.phase;
    const got = gs.apply(guest, DT);
    show(got);
    for (const e of got) if (e.type === 'death') guestDeaths++;
    if (ph === 'fight' && guest.phase === 'fight' && r === guest.round) {
      if (guest.players[1].alive) own.push(dist(seen[1], guest.players[1].pos));
      if (guest.players[0].alive) foe.push(dist(seen[0], guest.players[0].pos));
    }
    ahead.push(gs.ahead);
    if (guest.phase === 'pick' && guest.picker === 1 && guest.phaseT > 1 && !history.has(guest.round)) { history.set(guest.round, { x: 0, y: 0, z: 0 }); send('h', { t: 'pick', i: 1, round: guest.round }); }
    const o = gs.step(guest, bots[1].think(guest, 1));
    show(o.events);
    if (o.msg) send('h', o.msg);
  }
  if (guest.score.join() !== host.score.join()) throw new Error('scores differ');
  if (guestDeaths !== hostDeaths) throw new Error(`deaths differ ${guestDeaths} ${hostDeaths}`);
  if (guest.players.some((p, k) => p.cards.join() !== host.players[k].cards.join())) throw new Error('cards differ');
  return { own, foe, ahead, bytes, states, biggest, hits, seconds: i * DT, score: host.score, picks, myShots: shown.size, twice, hostSawShots };
};
