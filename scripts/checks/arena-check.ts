// Lets bots fight in every arena, in the smallest and the largest teams it is made for. Fails when a fight does not
// end, warns when one side wins too often. More fights, or only some arenas: npm run check:arenas -- 200 Ring Lanes
import { ARENAS, layouts, SCORES } from '../../src/sim/arenas/arenas.ts';
import { Bot } from '../../src/sim/bots/bot.ts';
import { ROUND, TICK_RATE } from '../../src/sim/config.ts';
import { Match } from '../../src/sim/match/match.ts';
import { cleanRules, teamsOf } from '../../src/sim/rules.ts';

ROUND.intro = 0; // only the fights count
const args = process.argv.slice(2), [n = '12', ...names] = args.filter((x) => !x.startsWith('--part=')), fights = Number(n), LONGEST = 180;
const [part, parts] = (args.find((x) => x.startsWith('--part='))?.slice(7) ?? '1/1').split('/').map(Number); // --part=1/2 does one half of the arenas
const STILL = 1.2; // times that somebody stands still for 5 s, per fight in teams. Bots reach 0.6, with one that never moves it is 1.8 or more from 3 against 3 on

let turn = 0;
for (const [index, arena, title] of ARENAS.flatMap((a, i) => layouts(a).map((l, k) => [i, l, a.score ? `${a.name} ${SCORES[k].join(':')}` : a.name] as const))) {
  if (names.length && !names.includes(arena.name)) continue;
  for (const size of new Set(arena.fits)) {
    if (turn++ % parts !== part - 1) continue;
    // Without a time limit. Otherwise the energy field would end the fights of teams that never meet or stand still.
    const rules = cleanRules({ teams: teamsOf(size, size), timeLimit: 0 }), seconds: number[] = [], used = new Set<string>(), count: Record<string, number> = {};
    let first = 0, draws = 0, falls = 0, worked = 0, steps = 0, still = 0;
    for (let i = 0; i < fights; i++) {
      const m = new Match(rules, i + 1), bots = m.players.map((p) => new Bot(i * 16 + p.id));
      m.load({ ...m.save(), arenaIndex: index, fight: 1 + (i % 2) });
      Object.defineProperty(m, 'arena', { value: arena }); // also for a score that this match has not reached
      // Without the countdown, from the places in this arena. The sides change like in a match.
      m.players.forEach((p, k) => { p.pos = { ...arena.spawns[(p.team + i) % 2][((k >> 1) + i) % size] }; });
      const calm = m.players.map((p) => ({ ...p.pos, since: 0 }));
      while (m.phase !== 'fightOver') {
        if (m.clock > TICK_RATE * LONGEST) throw new Error(`${arena.name}, ${size} against ${size}, fight ${i} does not end`);
        const t = performance.now();
        m.step(bots.map((b, id) => b.think(m, id)));
        worked += performance.now() - t;
        steps++;
        for (const e of m.events) {
          count[e.type] = (count[e.type] ?? 0) + 1;
          if (e.type === 'death' && e.by === null) falls++;
        }
        m.events = [];
        for (const p of m.players) {
          const at = calm[p.id];
          if (Math.hypot(p.pos.x - at.x, p.pos.z - at.z) > 1.5 || !p.alive) Object.assign(at, p.pos, { since: m.clock });
          else if (m.clock - at.since > 5 * TICK_RATE) { still++; at.since = m.clock; if (process.env.STILL) console.log('  still at', p.pos); }
          if (!p.grounded) continue;
          const f = m.boxes.find((b) => b.kind === 'floor' && b.max.y === p.pos.y && p.pos.x > b.min.x && p.pos.x < b.max.x && p.pos.z > b.min.z && p.pos.z < b.max.z);
          if (f) used.add(String(f.src ?? [f.min.x, f.max.y, f.min.z]));
        }
      }
      seconds.push(m.clock / TICK_RATE);
      if (m.winner === null) draws++; else if ((m.winner + i) % 2 === 0) first++;
    }
    seconds.sort((a, b) => a - b);
    const q = (f: number): string => seconds[Math.floor((fights - 1) * f)].toFixed(0), won = fights - draws, floors = arena.boxes.filter((b) => b.kind === 'floor').length;
    const per = (x = 0): string => (x / fights).toFixed(1);
    console.log(`${title.padEnd(12)} ${size} against ${size}: seconds ${q(0.1)} | ${q(0.5)} | ${q(0.9)}, longest ${q(1)}, first side won ${Math.round((first / won) * 100)}% +- ${Math.round(50 / Math.sqrt(won))}, ` +
      `per fight ${per(count.fallBounce)} falls, ${per(falls)} deadly, ${per(count.pad)} pads, ${per(count.bump)} thrown back, ${per(count.glass)} glass, ${per(still)} times still, floors used ${used.size}/${floors}, ${(worked / steps).toFixed(3)} ms per step`);
    if (Math.abs(first / won - 0.5) > 1.5 / Math.sqrt(won)) console.warn(`  Warning: in ${arena.name}, one side wins more often.`);
    if (size > 1 && still / fights > STILL) { console.error(`${title}, ${size} against ${size}: bots stand still too often.`); process.exitCode = 1; }
  }
}
