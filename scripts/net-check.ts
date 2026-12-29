// Plays a host against guests over simulated connections with delay, jitter and late messages.
import { ARENAS } from '../src/sim/arenas.ts';
import { cleanRules, teamsOf } from '../src/sim/rules.ts';
import type { Rules } from '../src/sim/rules.ts';
import { run } from './net-match.ts';
import type { Seen } from './net-match.ts';

const q = (a: number[], f: number): number => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * f)];
const duel = { rounds: 2 }, teams = (n: number): Partial<Rules> => ({ rounds: 1, teams: teamsOf(n, n) });
interface Case { rules: Partial<Rules>; pings: number[]; late: number; matches: number; stall?: boolean; cards?: number }
const cases: Case[] = [
  { rules: duel, pings: [0], late: 0, matches: 8 },
  { rules: duel, pings: [40], late: 0.01, matches: 8 },
  { rules: duel, pings: [80], late: 0.05, matches: 8 },
  { rules: duel, pings: [80], late: 0.05, matches: 8, stall: true },
  { rules: duel, pings: [150], late: 0.05, matches: 8 },
  { rules: { ...teams(2), rounds: 2 }, pings: [30, 80, 150], late: 0.05, matches: 3 },
  { rules: { ...teams(3), rounds: 3, fights: 1 }, pings: [50, 100], late: 0.05, matches: 7 },
  { rules: teams(4), pings: [20, 40, 60, 80, 100, 150, 200], late: 0.02, matches: 5 },
  { rules: duel, pings: [80], late: 0.05, matches: 24, cards: 6 },
  { rules: teams(4), pings: [80, 150], late: 0.02, matches: 3, cards: 8 },
];
const unseen = new Set(ARENAS.map((a) => a.name));
function check({ rules, pings, late, matches, stall, cards }: Case): void {
  const all = Array.from({ length: matches }, (_, s) => run(cleanRules(rules), pings.map((p) => p / 1000), late, s + 1, stall, cards));
  for (const { arenas } of all) for (const name of arenas) unseen.delete(name);
  const sum = (f: (r: (typeof all)[0]) => number): number => all.reduce((a, r) => a + f(r), 0);
  console.log(`ping ${pings.join(', ')} ms, ${late * 100}% late${stall ? ', with stalls' : ''}${cards ? `, ${cards} cards each` : ''}: ${JSON.stringify({
    hostUploadKBs: +(sum((r) => r.bytes) / sum((r) => r.seconds) / 1000).toFixed(1), biggestMessageKB: +(Math.max(...all.map((r) => r.biggest)) / 1000).toFixed(1),
    guestStepMs: +(sum((r) => r.guestStep) / matches).toFixed(3), score: [sum((r) => r.score[0]), sum((r) => r.score[1])],
  })}`);
  pings.forEach((ping, k) => {
    const mine = all.map((r) => r.guests[k]), join = (key: 'own' | 'foe' | 'ahead'): number[] => mine.flatMap((g) => g[key]);
    const total = (key: keyof Seen & ('twice' | 'shots' | 'usedByHost' | 'picks')): number => mine.reduce((a, g) => a + g[key], 0);
    const own = q(join('own'), 0.95), foe = q(join('foe'), 0.95);
    console.log(`  guest ${k + 1}: ${JSON.stringify({
      ownCorrectionCm: +(own * 100).toFixed(1), othersCorrectionCm: +(foe * 100).toFixed(1), stepsAhead: q(join('ahead'), 0.5),
      shots: total('shots'), shownTwice: total('twice'), usedByHost: total('usedByHost'), picks: total('picks'),
    })}`);
    // Limits above today's values (own 0, others 0.2 at 150 ms), so that only a real change for the worse fails.
    const limit = (ok: boolean, text: string): void => { if (!ok) { console.error(`ping ${ping} ms: ${text}`); process.exitCode = 1; } };
    // In a crowd, others push the guest from places it could only guess.
    limit(own < (pings.length > 1 ? 0.03 : 0.01), 'The guest\'s own movement gets corrected.');
    limit(foe < (ping > 150 ? 0.4 : 0.25), 'The others jump too much on the guest\'s screen.');
    limit(total('twice') === 0, 'The guest sees own shots twice.');
    limit(total('usedByHost') >= total('shots') * 0.99 - 2, 'The host does not use all shots of the guest.');
  });
}
cases.forEach(check);
// Arenas that chance left out get a match of their own.
for (const { name, fits } of ARENAS) if (unseen.has(name)) { console.log(name); check({ rules: { ...teams(fits[0]), arenas: [name] }, pings: [80], late: 0.05, matches: 1 }); }
if (unseen.size) { console.error(`Not played in: ${[...unseen].join(', ')}.`); process.exitCode = 1; }
