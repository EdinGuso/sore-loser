// How often equal bots win with some cards against others. Not part of the checks: bots aim badly, block too well and
// never dodge, so a number is a question and not an answer.
//   node scripts/balance.ts                        every card once against no cards
//   node scripts/balance.ts one,glass,big rush     one build against another, "-" for no cards
//   options: --fights=1800 (900 is +-3.3 points), --team=2 (each player has the build), --threads=6
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { ARENAS } from '../src/sim/arenas.ts';
import { Bot } from '../src/sim/bot.ts';
import { CARD_IDS, CARDS, isCardId, TIERS } from '../src/sim/cards.ts';
import type { CardId } from '../src/sim/cards.ts';
import { TICK_RATE } from '../src/sim/config.ts';
import { Match } from '../src/sim/match.ts';
import { cleanRules, teamsOf } from '../src/sim/rules.ts';

interface Job { name: string; a: CardId[]; b: CardId[] }
interface Sum { won: number; fights: number; draws: number; long: number; seconds: number }
const option = (name: string, normal: number): number => Number(process.argv.find((x) => x.startsWith(`--${name}=`))?.split('=')[1] ?? normal);
const LONGEST = 90; // seconds. A fight that takes longer counts as a draw

/** One seed plays every arena from both sides. */
function play({ a, b }: Job, seed: number, size: number): Sum {
  const sum: Sum = { won: 0, fights: 0, draws: 0, long: 0, seconds: 0 };
  for (let i = 0; i < 2 * ARENAS.length; i++) {
    const m = new Match(cleanRules({ rounds: 999, fights: 1, teams: teamsOf(size, size) }), seed), start = m.save(), side = i % 2;
    start.arenaIndex = i >> 1;
    start.players.forEach((p) => { p.cards = [...(m.players[p.id].team === side ? a : b)]; });
    // The places to start belong to the arena, so a new fight has to begin with it.
    m.load({ ...start, arenaIndex: ((i >> 1) + ARENAS.length - 1) % ARENAS.length, phase: 'reveal', phaseT: 99 });
    const bots = m.players.map((p) => new Bot(seed * 20 + p.id));
    do { m.step(bots.map((x, id) => x.think(m, id))); m.events = []; } while ((m.phase === 'countdown' || m.phase === 'fight') && m.clock < LONGEST * TICK_RATE);
    sum.fights++;
    sum.seconds += m.clock / TICK_RATE;
    if (m.phase === 'fight') sum.long++;
    if (m.phase === 'fight' || m.winner === null) sum.draws++;
    else if (m.winner === side) sum.won++;
  }
  return sum;
}

if (isMainThread) {
  const cards = (text: string): CardId[] => (text === '-' ? [] : text.split(',').map((id) => { if (!isCardId(id)) throw new Error(`no card ${id}, there are: ${CARD_IDS.join(' ')}`); return id; }));
  const [a, b = '-'] = process.argv.slice(2).filter((x) => !x.startsWith('--'));
  const jobs: Job[] = a ? [{ name: `${a} against ${b}`, a: cards(a), b: cards(b) }]
    : CARD_IDS.filter((id) => id !== 'box' && id !== 'copy').sort((x, y) => TIERS.indexOf(CARDS[x].tier) - TIERS.indexOf(CARDS[y].tier)).map((id) => ({ name: `${CARDS[id].tier.padEnd(9)} ${id}`, a: [id], b: [] }));
  const fights = option('fights', 1800), threads = option('threads', 6), seeds = Math.ceil(fights / (2 * ARENAS.length));
  const sums = jobs.map((): Sum => ({ won: 0, fights: 0, draws: 0, long: 0, seconds: 0 }));
  await Promise.all(Array.from({ length: threads }, (_, k) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { jobs, k, threads, seeds, size: option('team', 1) } });
    w.on('message', ({ i, sum }: { i: number; sum: Sum }) => { for (const key of Object.keys(sum) as (keyof Sum)[]) sums[i][key] += sum[key]; });
    w.on('error', fail);
    w.on('exit', () => done());
  })));
  jobs.forEach(({ name }, i) => {
    const { won, fights: n, draws, long, seconds } = sums[i];
    console.log(`${name.padEnd(26)} ${((100 * (won + draws / 2)) / n).toFixed(1).padStart(5)}% +-${(100 / Math.sqrt(n)).toFixed(1)} | ${(seconds / n).toFixed(1).padStart(4)} s per fight | ${draws} draws${long ? `, ${long} over ${LONGEST} s` : ''}`);
  });
} else {
  const { jobs, k, threads, seeds, size } = workerData as { jobs: Job[]; k: number; threads: number; seeds: number; size: number };
  jobs.forEach((job, i) => { for (let s = k; s < seeds; s += threads) parentPort!.postMessage({ i, sum: play(job, 1000 + s, size) }); });
}
