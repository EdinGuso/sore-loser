// Plays a host against guests over simulated connections with delay, jitter and late messages.
import { ARENAS, fits } from '../../src/sim/arenas/arenas.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { cleanRules, teamsOf } from '../../src/sim/rules.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { run, TOLD } from './net-match.ts';
import type { Seen } from './net-match.ts';

const q = (a: number[], f: number): number => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * f)];
const duel = { rounds: 2 }, teams = (n: number): Partial<Rules> => ({ rounds: 1, teams: teamsOf(n, n) });
/** As many bullets as one player can have in the air. */
const STORM: CardId[] = ['buck.e', 'buck.e', 'buck.e', 'rapid.e', 'rapid.e', 'rapid.e', 'reload.r', 'reload.r', 'mag.r', 'mag.r', 'bounce.r', 'pack', 'boom.e', 'cling', 'pierce'];
const cases: { rules: Partial<Rules>; pings: number[]; late: number; matches: number; stall?: boolean; cards?: number; crazy?: CardId[] }[] = [
  { rules: duel, pings: [0], late: 0, matches: 8 },
  { rules: duel, pings: [40], late: 0.01, matches: 8 },
  { rules: duel, pings: [80], late: 0.05, matches: 8 },
  { rules: duel, pings: [80], late: 0.05, matches: 8, stall: true },
  { rules: duel, pings: [150], late: 0.05, matches: 8 },
  { rules: { ...teams(2), rounds: 2 }, pings: [30, 80, 150], late: 0.05, matches: 3 },
  { rules: { ...teams(3), rounds: 3, fights: 1 }, pings: [50, 100], late: 0.05, matches: 7 },
  { rules: teams(4), pings: [20, 40, 60, 80, 100, 150, 200], late: 0.02, matches: 5 },
  { rules: duel, pings: [80], late: 0.05, matches: 24, cards: 6 },
  { rules: teams(4), pings: [80, 150], late: 0.02, matches: 12, cards: 8 },
  { rules: teams(4), pings: [50], late: 0.16, matches: 4, cards: 15, crazy: STORM }, // large messages, so more of them are late
  { rules: teams(4), pings: [100], late: 0.16, matches: 4, cards: 15, crazy: STORM },
];
const unseen = new Set(ARENAS.map((a) => a.name)), untold = new Set<string>(TOLD);
for (const { rules, pings, late, matches, stall, cards, crazy } of cases) {
  const all = Array.from({ length: matches }, (_, s) => {
    // First in the arenas that were not played yet, so that a few matches are enough for all. Without any, in all that fit.
    const played = cleanRules(rules), next = ARENAS.filter((a) => unseen.has(a.name) && fits(a, played.teams.length / 2)).map((a) => a.name);
    const result = run({ ...played, arenas: next }, pings.map((p) => p / 1000), late, s + 1, stall, cards, crazy);
    for (const name of result.arenas) unseen.delete(name);
    for (const type of Object.keys(result.told)) untold.delete(type);
    return result;
  });
  const sum = (f: (r: (typeof all)[0]) => number): number => all.reduce((a, r) => a + f(r), 0);
  console.log(`ping ${pings.join(', ')} ms, ${late * 100}% late${stall ? ', with stalls' : ''}${cards ? `, ${cards} cards each${crazy ? ', two with very many bullets' : ''}` : ''}: ${JSON.stringify({
    hostUploadKBs: +(sum((r) => r.bytes) / sum((r) => r.seconds) / 1000).toFixed(1), biggestMessageKB: +(Math.max(...all.map((r) => r.biggest)) / 1000).toFixed(1),
    guestStepMs: +(sum((r) => r.guestStep) / matches).toFixed(3), score: [sum((r) => r.score[0]), sum((r) => r.score[1])],
  })}`);
  pings.forEach((ping, k) => {
    const mine = all.map((r) => r.guests[k]), join = (key: 'own' | 'foe' | 'ahead'): number[] => mine.flatMap((g) => g[key]);
    const total = (key: keyof Seen & ('twice' | 'unseen' | 'shots' | 'usedByHost' | 'picks')): number => mine.reduce((a, g) => a + g[key], 0);
    const own = q(join('own'), crazy ? 0.9 : 0.95), foe = q(join('foe'), 0.95);
    console.log(`  guest ${k + 1}: ${JSON.stringify({
      ownCorrectionCm: +(own * 100).toFixed(1), othersCorrectionCm: +(foe * 100).toFixed(1), stepsAhead: q(join('ahead'), 0.5),
      shots: total('shots'), shownTwice: total('twice'), usedByHost: total('usedByHost'), picks: total('picks'),
    })}`);
    // Limits above today's values (own 0, others 0.2 at 150 ms), so that only a real change for the worse fails.
    const limit = (ok: boolean, text: string): void => { if (!ok) { console.error(`ping ${ping} ms: ${text}`); process.exitCode = 1; } };
    // In a crowd, others push the guest from places it could only guess. So do hundreds of explosions, in single matches up to 10% of the time.
    limit(own < (pings.length > 1 ? 0.03 : 0.01), 'The guest\'s own movement gets corrected.');
    limit(foe < (ping > 150 ? 0.4 : 0.25), 'The others jump too much on the guest\'s screen.');
    limit(total('twice') === 0, 'The guest sees own shots twice.');
    limit(total('unseen') === 0, 'The guest does not see all of its own shots.');
    limit(total('usedByHost') >= total('shots') * 0.99 - 2, 'The host does not use all shots of the guest.');
  });
}
if (unseen.size) { console.error(`Not played in: ${[...unseen].join(', ')}. Add matches.`); process.exitCode = 1; }
if (untold.size) { console.error(`Never happened, so nobody knows whether guests hear of it: ${[...untold].join(', ')}. Add matches.`); process.exitCode = 1; }
