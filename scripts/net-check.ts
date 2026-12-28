// Plays host against guest over a simulated connection with delay, jitter and late messages.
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
  // Limits above today's values (own 0, opponent 0.2 at 150 ms), so that only a real change for the worse fails.
  const limit = (ok: boolean, text: string) => { if (!ok) { console.error(text); process.exitCode = 1; } };
  limit(q(join('own'), 0.95) < 0.01, 'The guest\'s own movement gets corrected.');
  limit(q(join('foe'), 0.95) < 0.25, 'The opponent jumps too much on the guest\'s screen.');
  limit(sum((r) => r.twice) === 0, 'The guest sees own shots twice.');
}
