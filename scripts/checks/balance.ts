// How often equal bots win with some cards against others. Bots aim badly, block too well and seldom dodge, so a number
// is a question and not an answer. Only --check is part of the checks.
//   node scripts/checks/balance.ts                        every card once against no cards
//   node scripts/checks/balance.ts one,glass,big rush     one build against another, "-" for no cards, "same" for random ones of the same tiers
//   node scripts/checks/balance.ts --check                fails when one of the strongest known builds wins almost always, or fights do not end
//   options: --fights=1800 (900 is +-3.3 points), --team=2 (each player has the build), --threads=6
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { arenasFor } from '../../src/sim/arenas/arenas.ts';
import { Bot } from '../../src/sim/bots/bot.ts';
import { CARD_IDS, CARDS, isCardId, TIERS } from '../../src/sim/cards/cards.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { ROUND, TICK_RATE } from '../../src/sim/config.ts';
import { Match } from '../../src/sim/match/match.ts';
import { makeRng } from '../../src/sim/math.ts';
import { useful } from '../../src/sim/cards/offer.ts';
import { cleanRules, teamsOf } from '../../src/sim/rules.ts';

ROUND.intro = 0; // only the fights count
interface Job { name: string; a: CardId[]; b: CardId[] | null } // b null: random cards of the same tiers as a
interface Sum { won: number; fights: number; draws: number; long: number; seconds: number }
const option = (name: string, normal: number): number => Number(process.argv.find((x) => x.startsWith(`--${name}=`))?.split('=')[1] ?? normal);
const LONGEST = 90; // seconds. A fight that takes longer counts as a draw
/** The strongest builds found by a search on 2026-12-28. They won 60 to 80% against random builds of the same tiers. */
const STRONG = ['reload,jump,homing,homing', 'brolly,guard.r,buck,tank.e', 'jump,homing,bloom,big.e', 'wrap,bloom,homing,orbs', 'jump,homing,buck.e,cheque',
  'brolly,buck,tank.e,angle', 'angle,parry,guard.r,brolly', 'parry,snack.r,guard.r,brolly', 'snack.r,snack.r,guard.r,brolly', 'sore,buck.e,homing,rapid.e',
  'shove,guard.r,snack.r,brolly', 'echo,homing,buck.e'];
const TOO_STRONG = 90, TOO_LONG = 0.05; // win chance in percent, and share of the fights that take longer than LONGEST

function sameTiers(a: CardId[], seed: number): CardId[] {
  const rng = makeRng(seed);
  for (;;) {
    const b = a.map((x) => { const all = CARD_IDS.filter((y) => CARDS[y].tier === CARDS[x].tier && y !== 'box' && y !== 'copy'); return all[Math.floor(rng() * all.length)]; });
    if (b.every((x, i) => useful(b.filter((_, j) => j !== i), x))) return b;
  }
}

/** One seed plays every arena that fits from both sides. */
function play({ a, b: other }: Job, seed: number, size: number): Sum {
  const sum: Sum = { won: 0, fights: 0, draws: 0, long: 0, seconds: 0 }, b = other ?? sameTiers(a, seed);
  const arenas = arenasFor(size);
  for (let i = 0; i < 2 * arenas.length; i++) {
    const m = new Match(cleanRules({ rounds: 999, fights: 1, teams: teamsOf(size, size) }), seed), start = m.save(), side = i % 2;
    start.players.forEach((p) => { p.cards = [...(m.players[p.id].team === side ? a : b)]; });
    // The places to start belong to the arena, so a new fight has to begin with it.
    // Victory Lap needs to know who won before. Here it is each side in turn.
    m.load({ ...start, winner: (seed + side) % 2, arenaIndex: arenas[i >> 1], phase: 'reveal', phaseT: 99 });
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
  const check = process.argv.includes('--check'), [a, b = '-'] = process.argv.slice(2).filter((x) => !x.startsWith('--'));
  const jobs: Job[] = check ? STRONG.map((x) => ({ name: x, a: cards(x), b: null })) : a ? [{ name: `${a} against ${b}`, a: cards(a), b: b === 'same' ? null : cards(b) }]
    : CARD_IDS.filter((id) => id !== 'box' && id !== 'copy').sort((x, y) => TIERS.indexOf(CARDS[x].tier) - TIERS.indexOf(CARDS[y].tier)).map((id) => ({ name: `${CARDS[id].tier.padEnd(9)} ${id}`, a: [id], b: [] }));
  const fights = option('fights', check ? 120 : 1800), threads = option('threads', 6), size = option('team', 1), seeds = Math.ceil(fights / (2 * arenasFor(size).length));
  const sums = jobs.map((): Sum => ({ won: 0, fights: 0, draws: 0, long: 0, seconds: 0 }));
  await Promise.all(Array.from({ length: threads }, (_, k) => new Promise<void>((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { jobs, k, threads, seeds, size } });
    w.on('message', ({ i, sum }: { i: number; sum: Sum }) => { for (const key of Object.keys(sum) as (keyof Sum)[]) sums[i][key] += sum[key]; });
    w.on('error', fail);
    w.on('exit', () => done());
  })));
  jobs.forEach(({ name }, i) => {
    const { won, fights: n, draws, long, seconds } = sums[i], share = (100 * (won + draws / 2)) / n;
    if (check && (share > TOO_STRONG || long > n * TOO_LONG)) { console.error(`${name}: wins ${share.toFixed(0)}%, ${long} of ${n} fights took over ${LONGEST} s`); process.exitCode = 1; }
    else if (!check) console.log(`${name.padEnd(26)} ${share.toFixed(1).padStart(5)}% +-${(100 / Math.sqrt(n)).toFixed(1)} | ${(seconds / n).toFixed(1).padStart(4)} s per fight | ${draws} draws${long ? `, ${long} over ${LONGEST} s` : ''}`);
  });
  if (check && !process.exitCode) console.log(`none of the ${jobs.length} strongest known builds wins more than ${TOO_STRONG}%`);
} else {
  const { jobs, k, threads, seeds, size } = workerData as { jobs: Job[]; k: number; threads: number; seeds: number; size: number };
  jobs.forEach((job, i) => { for (let s = k; s < seeds; s += threads) parentPort!.postMessage({ i, sum: play(job, 1000 + s, size) }); });
}
