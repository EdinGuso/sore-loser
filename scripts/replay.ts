// Replays a recording saved with F8 and prints what happened: npm run replay -- <file> [from second] [to second]
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { TICK_RATE } from '../src/sim/config.ts';
import { replay } from '../src/sim/recording.ts';
import type { Recording } from '../src/sim/recording.ts';
import { ruleChecker } from './rules.ts';

const [file, from = '0', to = 'Infinity'] = process.argv.slice(2);
if (!file) throw new Error('usage: npm run replay -- <file> [from second] [to second]');
const r = JSON.parse(gunzipSync(readFileSync(file)).toString()) as Recording;
console.log(`saved ${r.date}, seed ${r.seed}, first to ${r.target}, ${r.isBot[1] ? 'against the bot' : 'online, as host'}, ${(r.cmds.length / TICK_RATE).toFixed(1)} s`);
let broken: (() => string[]) | null = null, last = '';
const { exact, round } = replay(r, (m, i) => {
  const at = i / TICK_RATE, show = (text: string): void => { if (at >= Number(from) && at <= Number(to)) console.log(`${at.toFixed(2).padStart(7)} s  step ${i}  round ${m.round}  ${text}`); };
  for (const e of m.events) {
    if (['impact', 'bounce', 'land', 'jump', 'doubleJump'].includes(e.type)) continue;
    const { type, ...rest } = e;
    show(`${type} ${JSON.stringify(rest, (_, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v))}  health ${m.players.map((p) => Math.round(p.hp)).join(' : ')}`);
  }
  broken ??= ruleChecker(m);
  const b = broken().join(', ');
  if (b && b !== last) show(`RULE BROKEN: ${b}`);
  last = b;
});
if (!exact) console.log(`The replay differs ${round ? `from round ${round} on` : 'at the end'}: the rules have changed since. Check out the version of ${r.date} to see the original.`);
else console.log(r.prints ? 'The replay is exact.' : 'The replay ends the same. This older file does not tell whether earlier rounds were exact too.');
