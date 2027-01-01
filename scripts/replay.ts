// Replays a recording saved with F8 and prints what happened: npm run replay -- <file> [from second] [to second]
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { createGunzip } from 'node:zlib';
import { TICK_RATE } from '../src/sim/config.ts';
import { fromLines, replay } from '../src/sim/match/recording.ts';
import { ruleChecker } from './checks/rules.ts';

const [file, from = '0', to = 'Infinity'] = process.argv.slice(2);
if (!file) throw new Error('usage: npm run replay -- <file> [from second] [to second]');
const r = await fromLines(createInterface({ input: createReadStream(file).pipe(createGunzip()) }));
console.log(`saved ${r.date}, seed ${r.seed}, ${JSON.stringify(r.rules)}, ${(r.cmds.length / TICK_RATE).toFixed(1)} s`);
if (!r.prints) { // the first files had none
  console.error(`This file is too old for this version. Check out the version of ${r.date} to replay it.`);
  process.exit(1);
}
let broken: (() => string[]) | null = null, last = '';
const { exact, fight } = replay(r, (m, i) => {
  const at = i / TICK_RATE, show = (text: string): void => { if (at >= Number(from) && at <= Number(to)) console.log(`${at.toFixed(2).padStart(7)} s  step ${i}  fight ${m.fight}  ${text}`); };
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
if (!exact) console.log(`The replay differs ${fight ? `from fight ${fight} on` : 'at the end'}: the rules have changed since. Check out the version of ${r.date} to see the original.`);
else console.log('The replay is exact.');
