// Plays six fixed matches and compares a fingerprint of every round with the saved ones. Any change to the rules,
// cards, arenas, tuning values or the bot shows up here. If the change was meant: npm run fingerprints:update
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { Bot } from '../src/sim/bot.ts';
import { Match } from '../src/sim/match.ts';

const FILE = 'tests/fingerprints.json';
const now: Record<string, string[]> = {};
for (let seed = 1; seed <= 6; seed++) {
  const m = new Match(5, [true, true], seed), bots = [new Bot(seed * 2), new Bot(seed * 2 + 1)];
  let hash = createHash('sha1');
  now[seed] = [];
  while (m.phase !== 'matchOver') {
    m.step([bots[0].think(m, 0), bots[1].think(m, 1)]);
    hash.update(JSON.stringify(m.save()));
    if (m.events.some((e) => e.type === 'roundOver')) { now[seed].push(hash.digest('hex').slice(0, 10)); hash = createHash('sha1'); }
    m.events = [];
  }
}
if (process.argv.includes('--update')) {
  writeFileSync(FILE, `${JSON.stringify(now, null, 2)}\n`);
  console.log(`saved ${FILE}`);
} else {
  const saved = JSON.parse(readFileSync(FILE, 'utf8')) as typeof now;
  const changed = Object.keys(now).filter((s) => now[s].join() !== saved[s]?.join());
  for (const s of changed) console.error(`match ${s} differs from round ${now[s].findIndex((h, i) => h !== saved[s]?.[i]) + 1} on`);
  if (changed.length) { console.error('The rules play differently now. If that was meant, run: npm run fingerprints:update'); process.exitCode = 1; }
  else console.log('six matches play exactly as before');
}
