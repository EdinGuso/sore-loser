// Plays host against guest over a simulated connection with delay, jitter and late messages.
import { Bot } from '../src/sim/bot.ts';
import { DT } from '../src/sim/config.ts';
import { dist } from '../src/sim/math.ts';
import { Match } from '../src/sim/match.ts';
import type { GameEvent } from '../src/sim/match.ts';
import { GuestSync, HostSync } from '../src/sim/sync.ts';

/** stall: the guest's messages are held back for 250 ms every 20 seconds. */
const run = (rtt: number, late: number, seed: number, stall = false) => {
  const host = new Match(3, [false, false], seed), guest = new Match(3, [false, false], seed + 1);
  guest.predict = true;
  const hs = new HostSync(1), gs = new GuestSync(1);
  const bots = [new Bot(), new Bot()];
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

const q = (a: number[], f: number) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * f)];
for (const [rtt, late, stall] of [[0, 0, false], [0.04, 0.01, false], [0.08, 0.05, false], [0.08, 0.05, true], [0.15, 0.05, false]] as const) {
  const all = Array.from({ length: 12 }, (_, s) => run(rtt, late, s + 1, stall));
  const join = (k: 'own' | 'foe' | 'ahead') => all.flatMap((r) => r[k]);
  const sum = (f: (r: (typeof all)[0]) => number) => all.reduce((a, r) => a + f(r), 0);
  console.log(`ping ${rtt * 1000} ms, ${late * 100}% late${stall ? ', with stalls' : ''}: ` + JSON.stringify({
    ownCorrectionCm: { p95: +(q(join('own'), 0.95) * 100).toFixed(1), p99: +(q(join('own'), 0.99) * 100).toFixed(1) },
    foeCorrectionCm: { p50: +(q(join('foe'), 0.5) * 100).toFixed(1), p95: +(q(join('foe'), 0.95) * 100).toFixed(1) },
    stepsAhead: q(join('ahead'), 0.5), hostToGuestKBs: +(sum((r) => r.bytes) / sum((r) => r.seconds) / 1000).toFixed(0),
    biggestMessageKB: +(Math.max(...all.map((r) => r.biggest)) / 1000).toFixed(1),
    guestShots: sum((r) => r.myShots), shownTwice: sum((r) => r.twice), usedByHost: sum((r) => r.hostSawShots), roundsHostGuest: [sum((r) => r.score[0]), sum((r) => r.score[1])], guestPicks: sum((r) => r.picks),
  }));
}

// Broken messages must be ignored, not crash the guest.
{
  const h = new Match(3, [false, false], 5), g = new Match(3, [false, false], 6), hs = new HostSync(1), gs = new GuestSync(1);
  g.predict = true;
  const feed = (m: unknown) => { gs.receive(m as never); gs.apply(g, DT); gs.step(g, new Bot().think(g, 1)); };
  h.step([new Bot().think(h, 0), hs.next(h)]);
  const good = () => JSON.parse(JSON.stringify(hs.after(h, h.events) ?? { t: 'st', g: 1, n: 2, ack: 0, s: h.save(), e: [] }));
  feed(good());
  for (const bad of [{ e: [null, { type: 'hit', id: 7 }, { type: 'x' }] }, { s: null }, { s: {} }, { n: 1e300 }, { n: 'a' }, { s: { ...h.save(), players: [] } }, { s: { ...h.save(), score: ['<b>', 0] } }]) feed({ ...good(), n: 50, ...bad });
  feed({ ...good(), n: 60 });
  if (g.round !== h.round || !Number.isFinite(g.players[1].pos.x)) throw new Error('guest did not recover');
  for (const bad of [{}, { n: 1, c: [null, [1], ['a', 0, 0, 0, 0, 0]] }, { n: NaN, c: [] }]) hs.receive({ t: 'in', g: 1, ...bad } as never);
  console.log('broken messages: ignored');
}
