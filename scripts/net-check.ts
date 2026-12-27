// Plays host against guest over a simulated connection with delay, jitter and late messages.
import { Bot } from '../src/sim/bot.ts';
import { DT } from '../src/sim/config.ts';
import { Match } from '../src/sim/match.ts';
import { GuestSync, HostSync } from '../src/sim/sync.ts';
import { run } from './net-match.ts';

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
