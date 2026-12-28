// Plays matches with players who do random things and have random cards, and checks that no rule is ever broken.
import { CARD_IDS, statsFor } from '../src/sim/cards.ts';
import { cos, makeRng, sin, v3 } from '../src/sim/math.ts';
import { Match } from '../src/sim/match.ts';
import type { Cmd } from '../src/sim/match.ts';
import { idleCmd } from '../src/sim/sync.ts';
import { ruleChecker } from './rules.ts';

const matches = Number(process.argv[2] ?? 60);
const copy = new Match(5, [false, false], 0);
let steps = 0, failed = false;
for (let seed = 1; seed <= matches && !failed; seed++) {
  const r = makeRng(seed * 7717), m = new Match(5, [false, false], seed);
  const start = m.save();
  for (const p of start.players) {
    for (let n = Math.floor(r() * 12); n > 0; n--) p.cards.push(CARD_IDS[Math.floor(r() * CARD_IDS.length)]);
    const s = statsFor(p.cards);
    p.hp = s.maxHp; p.ammo = s.ammo;
  }
  m.load(start);
  const cmds: [Cmd, Cmd] = [idleCmd(), idleCmd()], broken = ruleChecker(m);
  for (let i = 0; i < 3600 && m.phase !== 'matchOver'; i++, steps++) {
    cmds.forEach((c, id) => {
      if (r() < 0.05) { const a = r() * 7, l = r(); c.moveX = cos(a) * l; c.moveZ = sin(a) * l; }
      if (r() < 0.1) { const f = m.players[1 - id].pos; c.aim = r() < 0.7 ? v3(f.x + r() - 0.5, f.y + r(), f.z + r() - 0.5) : v3(r() * 40 - 20, r() * 20 - 10, r() * 40 - 20); }
      c.fire = r() < 0.6; c.jump = r() < 0.04; c.block = r() < 0.05; c.reload = r() < 0.01;
    });
    if (m.phase === 'pick') m.pick(Math.floor(r() * 3));
    m.step(cmds);
    m.events = [];
    const b = broken();
    if (i % 5 === 0) { // what the host sends has to arrive complete at the guest
      const sent = JSON.stringify(m.save());
      copy.load(JSON.parse(sent));
      if (JSON.stringify(copy.save()) !== sent) b.push('Match.load loses a part of the state');
    }
    if (b.length) { console.error(`match ${seed}, step ${i}, arena ${m.arena.name}: ${b.join(', ')}`); failed = true; break; }
  }
}
if (failed) process.exitCode = 1;
else console.log(`no rule broken in ${matches} matches (${steps} steps)`);
