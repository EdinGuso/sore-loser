// Equal bots must win equally often as host and as guest, whatever their delays. Fails when one side has an advantage.
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { CARDS } from '../src/sim/cards.ts';
import { cleanRules, teamsOf } from '../src/sim/rules.ts';
import { run } from './net-match.ts';

/** Delays of the guests, who are the players from 1 on. Teams take turns, so the last case is a pair with 0 ms against one with 150 and 80. */
const CASES = [{ pings: [80], matches: 300 }, { pings: [150], matches: 300 }, { pings: [150, 0, 80], matches: 180 }];
const jobs = CASES.flatMap(({ matches }, k) => Array.from({ length: matches }, (_, i) => ({ k, seed: 101 + i })));

if (isMainThread) {
  const wins = CASES.map(() => [0, 0]);
  const threads = availableParallelism();
  await Promise.all(Array.from({ length: threads }, (_, k) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % threads === k) });
    w.on('message', ({ k: job, score }) => wins[job].forEach((_, side, all) => { all[side] += score[side]; }));
    w.on('error', fail);
    w.on('exit', () => done());
  })));
  for (const [k, [host, guest]] of wins.entries()) {
    const fights = host + guest, share = host / fights;
    // Three standard errors: an even match stays inside in 997 of 1000 cases. The seeds are fixed, so only a code change rolls again.
    const limit = 1.5 / Math.sqrt(fights);
    const text = `ping ${CASES[k].pings.join(', ')} ms: the host's team won ${(share * 100).toFixed(1)}% of ${fights} fights, allowed 50 +- ${(limit * 100).toFixed(1)}%`;
    console.log(text);
    if (Math.abs(share - 0.5) > limit) { console.error('One side has an advantage.'); process.exitCode = 1; }
  }
} else {
  // Cards help the loser of a round and so hide an advantage. Here they do nothing.
  for (const c of Object.values(CARDS)) Object.assign(c, { plus: {}, more: {}, less: {} });
  for (const { k, seed } of workerData) {
    const { pings } = CASES[k], half = (pings.length + 1) / 2;
    // With one fight per round and no cards, every fight counts and is as long as any other.
    const rules = cleanRules({ rounds: 3, fights: 1, teams: teamsOf(half, half) });
    parentPort!.postMessage({ k, score: run(rules, pings.map((p) => p / 1000), 0.05, seed).score });
  }
}
