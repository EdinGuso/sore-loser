// Plays bot against bot without graphics. Catches crashes, broken numbers and stuck rounds.
import { Bot } from '../src/sim/bot.ts';
import { TICK_RATE } from '../src/sim/config.ts';
import { Match } from '../src/sim/match.ts';

const matches = Number(process.argv[2] ?? 40);
const count: Record<string, number> = {};
const lengths: number[] = [];
let fallDeaths = 0, saved = 0, wins = [0, 0], ticks = 0, slowest = 0;
const t0 = performance.now();
for (let s = 1; s <= matches; s++) {
  const m = new Match(5, [true, true], s);
  const bots = [new Bot(s * 2), new Bot(s * 2 + 1)];
  let lastHitByFall = false, fight = 0;
  for (let i = 0; m.phase !== 'matchOver'; i++) {
    if (i > TICK_RATE * 60 * 30) throw new Error(`match ${s} did not finish, round ${m.round}, arena ${m.arena.name}`);
    const a = performance.now();
    m.step([bots[0].think(m, 0), bots[1].think(m, 1)]);
    slowest = Math.max(slowest, performance.now() - a);
    ticks++;
    if (m.phase === 'fight') fight++;
    for (const p of m.players) if (!Number.isFinite(p.pos.x + p.pos.y + p.pos.z + p.hp + p.vel.x)) throw new Error(`bad number in match ${s}`);
    for (const e of m.events) {
      count[e.type] = (count[e.type] ?? 0) + 1;
      if (e.type === 'fallBounce') { lastHitByFall = !e.saved; if (e.saved) saved++; }
      else if (e.type === 'hit' && e.dir.y !== 1) lastHitByFall = false;
      if (e.type === 'death' && lastHitByFall) fallDeaths++;
      if (e.type === 'roundOver') { lengths.push(fight / TICK_RATE); fight = 0; }
    }
    m.events.length = 0;
  }
  wins[m.score[0] > m.score[1] ? 0 : 1]++;
}
lengths.sort((a, b) => a - b);
const q = (f: number) => lengths[Math.floor((lengths.length - 1) * f)].toFixed(1);
console.log({ matches, wins, rounds: lengths.length, roundSeconds: { p10: q(0.1), median: q(0.5), p90: q(0.9), max: q(1) }, fallDeaths, fallSaves: saved });
console.log(count);
console.log(`average tick ${((performance.now() - t0) / ticks).toFixed(4)} ms, slowest ${slowest.toFixed(2)} ms`);
