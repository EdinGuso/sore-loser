// Plays eight fixed matches, the last two in teams, and compares a fingerprint of every fight with the saved ones. Any change to the rules,
// cards, arenas, tuning values or the bot shows up here. Also compares the list of all numbers, see numbers.ts. If the change was meant: npm run fingerprints:update
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { Bot } from '../../src/sim/bots/bot.ts';
import { Match } from '../../src/sim/match/match.ts';
import { cleanRules, teamsOf } from '../../src/sim/rules.ts';
import { numbers } from './numbers.ts';

const FILE = 'tests/saved/fingerprints.json', NUMBERS = 'tests/saved/numbers.txt';
const now: Record<string, string[]> = {};
for (let seed = 1; seed <= 8; seed++) {
  const rules = cleanRules(seed <= 6 ? {} : { rounds: 2, teams: seed === 7 ? teamsOf(4, 4) : teamsOf(2, 3), friendlyFire: seed === 8 });
  const m = new Match(rules, seed), bots = m.players.map((p) => new Bot(seed * 10 + p.id));
  let hash = createHash('sha1');
  now[seed] = [];
  while (m.phase !== 'matchOver') {
    if (m.phase === 'pick') for (const p of m.picks) { const i = p.chosen === null ? bots[p.id].pick(m) : null; if (i !== null) m.pick(p.id, i); }
    m.step(bots.map((b, id) => b.think(m, id)));
    hash.update(JSON.stringify(m.save()));
    if (m.events.some((e) => e.type === 'fightOver')) { now[seed].push(hash.digest('hex').slice(0, 10)); hash = createHash('sha1'); }
    m.events = [];
  }
}
if (process.argv.includes('--update')) {
  writeFileSync(FILE, `${JSON.stringify(now, null, 2)}\n`);
  writeFileSync(NUMBERS, numbers());
  console.log(`saved ${FILE} and ${NUMBERS}`);
} else {
  const saved = JSON.parse(readFileSync(FILE, 'utf8')) as typeof now;
  const changed = Object.keys(now).filter((s) => now[s].join() !== saved[s]?.join());
  for (const s of changed) console.error(`match ${s} differs from fight ${now[s].findIndex((h, i) => h !== saved[s]?.[i]) + 1} on`);
  if (changed.length) { console.error('The rules play differently now. If that was meant, run: npm run fingerprints:update'); process.exitCode = 1; }
  else console.log('eight matches play exactly as before');
  const old = readFileSync(NUMBERS, 'utf8').replaceAll('\r\n', '\n'), list = numbers();
  if (old !== list) {
    const [was, is] = [old, list].map((x) => x.split('\n'));
    if ([...was].sort().join() === [...is].sort().join()) console.error('Only the order of the lines is different.');
    for (const [sign, some, others] of [['-', was, is], ['+', is, was]] as const) for (const l of some.filter((x) => !others.includes(x)).slice(0, 20)) console.error(`${sign} ${l}`);
    console.error(`These numbers differ from ${NUMBERS} (at most 20 of each are shown). If that was meant, run: npm run fingerprints:update`);
    process.exitCode = 1;
  }
}
