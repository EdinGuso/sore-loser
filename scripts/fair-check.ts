// Two equal bots must win equally often as host and as guest. Fails when one side has an advantage.
import { availableParallelism } from 'node:os';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { CARDS } from '../src/sim/cards.ts';
import { run } from './net-match.ts';

const PINGS = [80, 150], MATCHES = 100;
const jobs = PINGS.flatMap((ping) => Array.from({ length: MATCHES }, (_, i) => ({ ping, seed: 101 + i })));

if (isMainThread) {
  const wins = new Map(PINGS.map((ping) => [ping, [0, 0]]));
  const threads = availableParallelism();
  await Promise.all(Array.from({ length: threads }, (_, k) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % threads === k) });
    w.on('message', ({ ping, score }) => wins.get(ping)!.forEach((_, side, all) => { all[side] += score[side]; }));
    w.on('error', fail);
    w.on('exit', () => done());
  })));
  for (const [ping, [host, guest]] of wins) {
    const rounds = host + guest, share = host / rounds;
    // Three standard errors: an even match stays inside in 997 of 1000 cases. The seeds are fixed, so only a code change rolls again.
    const limit = 1.5 / Math.sqrt(rounds);
    const text = `ping ${ping} ms: host won ${(share * 100).toFixed(1)}% of ${rounds} rounds, allowed 50 +- ${(limit * 100).toFixed(1)}%`;
    console.log(text);
    if (Math.abs(share - 0.5) > limit) { console.error('One side has an advantage.'); process.exitCode = 1; }
  }
} else {
  // Cards help the loser of a round and so hide an advantage. Here they do nothing.
  for (const c of Object.values(CARDS)) c.apply = () => {};
  for (const { ping, seed } of workerData) parentPort!.postMessage({ ping, score: run(ping / 1000, 0.05, seed).score });
}
