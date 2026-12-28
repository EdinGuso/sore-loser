// Plays bots against bots without graphics, one against one and in teams. Catches crashes, broken numbers and stuck fights.
import { Bot } from '../src/sim/bot.ts';
import { TICK_RATE } from '../src/sim/config.ts';
import { Match } from '../src/sim/match.ts';
import { cleanRules, FUN_IDS, teamsOf } from '../src/sim/rules.ts';
import type { Rules } from '../src/sim/rules.ts';

const LONGEST = 180; // seconds. Bots who need longer do something wrong

function play(name: string, matches: number, make: (i: number) => Partial<Rules>): void {
  const count: Record<string, number> = {}, lengths: number[] = [], wins = [0, 0];
  let fallDeaths = 0, saved = 0, draws = 0, ticks = 0, slowest = 0, stepTime = 0, botTime = 0, mostBullets = 0;
  for (let s = 1; s <= matches; s++) {
    const m = new Match(cleanRules(make(s)), s), bots = m.players.map((p) => new Bot(s * 10 + p.id));
    while (m.phase !== 'matchOver') {
      if (m.clock > TICK_RATE * LONGEST) throw new Error(`${name}, match ${s}, fight ${m.fight} in ${m.arena.name} does not end`);
      if (m.phase === 'pick') for (const p of m.picks) { const i = p.chosen === null ? bots[p.id].pick(m) : null; if (i !== null) m.pick(p.id, i); }
      const a = performance.now();
      const cmds = bots.map((b, id) => b.think(m, id));
      const b = performance.now();
      m.step(cmds);
      const c = performance.now();
      botTime += b - a; stepTime += c - b;
      slowest = Math.max(slowest, c - a);
      mostBullets = Math.max(mostBullets, m.bullets.length);
      ticks++;
      for (const p of m.players) if (!Number.isFinite(p.pos.x + p.pos.y + p.pos.z + p.hp + p.vel.x)) throw new Error(`${name}, bad number in match ${s}`);
      for (const e of m.events) {
        count[e.type] = (count[e.type] ?? 0) + 1;
        if (e.type === 'fallBounce' && e.saved) saved++;
        if (e.type === 'death' && e.by === null) fallDeaths++;
        if (e.type === 'fightOver') { lengths.push(m.clock / TICK_RATE); if (m.winner === null) draws++; }
      }
      m.events = [];
    }
    wins[m.score[0] > m.score[1] ? 0 : 1]++;
  }
  lengths.sort((a, b) => a - b);
  const q = (f: number): string => lengths[Math.floor((lengths.length - 1) * f)].toFixed(1);
  console.log(`${name}: ${matches} matches, won ${wins.join(' : ')}, ${lengths.length} fights with ${draws} draws, seconds per fight ${q(0.1)} | ${q(0.5)} | ${q(0.9)}, longest ${q(1)}`);
  console.log(`  ${JSON.stringify({ ...count, fallDeaths, fallSaves: saved })}`);
  console.log(`  per step: rules ${(stepTime / ticks).toFixed(3)} ms, bots ${(botTime / ticks).toFixed(3)} ms, slowest ${slowest.toFixed(1)} ms, most bullets ${mostBullets}`);
}

const n = Number(process.argv[2] ?? 20);
play('1 against 1', n, () => ({}));
play('4 against 4', n / 4, () => ({ teams: teamsOf(4, 4) }));
play('uneven teams', n / 2, (i) => ({ rounds: 3, teams: teamsOf(1 + (i % 3), 2 + (i % 3)), friendlyFire: i % 2 === 0 }));
play('fun modifiers', FUN_IDS.length * 2, (i) => ({ rounds: 2, fun: [FUN_IDS[i % FUN_IDS.length]], bots: i % 3, speed: 70 + (i % 3) * 40, startCards: i % 2 }));
