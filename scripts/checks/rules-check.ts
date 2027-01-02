// Plays matches with players who do random things and have random cards, in teams of any size and with random
// settings, and checks that no rule is ever broken.
import { ARENAS } from '../../src/sim/arenas/arenas.ts';
import { CARD_IDS } from '../../src/sim/cards/cards.ts';
import { ROUND } from '../../src/sim/config.ts';
import { cos, makeRng, sin, v3 } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import type { Cmd, MatchState } from '../../src/sim/match/match.ts';
import { cleanRules, FUN_IDS, teamsOf } from '../../src/sim/rules.ts';
import { idleCmd } from '../../src/sim/online/sync.ts';
import { decode, encode } from '../../src/sim/online/wire.ts';
import { ruleChecker } from './rules.ts';

/** The first place where two states differ, except for the last digits, which the packed message leaves out. Places of bullets come to 8 mm, their speeds to 3 cm/s. */
const diff = (a: unknown, b: unknown, at = 'state'): string | null => {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= (/bullets\.\d+\.pos/.test(at) ? 0.0041 : /bullets\.\d+\.vel/.test(at) ? 0.016 : 0.0011) + Math.abs(a) * 1e-6 ? null : `${at} (${a}, ${b})`;
  if (typeof a !== 'object' || a === null || b === null) return a === b ? null : at;
  const x = a as Record<string, unknown>, y = b as Record<string, unknown>, keys = Object.keys(x);
  if (keys.length !== Object.keys(y).length) return at;
  for (const k of keys) { const d = diff(x[k], y[k], `${at}.${k}`); if (d) return d; }
  return null;
};
/** Running times below 0 mean the same as 0 and are not sent. */
const timers = (s: MatchState): MatchState => ({ ...s, players: s.players.map((p) => ({ ...p, coyote: Math.max(0, p.coyote), jumpBuf: Math.max(0, p.jumpBuf) })) });

Object.assign(ROUND, { intro: 0.5, reveal: 0.8, revealMore: 0 }); // nothing happens in them, so that there is more time for the fights
const matches = Number(process.argv[2] ?? 60);
let steps = 0, failed = false;
for (let seed = 1; seed <= matches && !failed; seed++) {
  const r = makeRng(seed * 7717), any = (n: number): number => Math.floor(r() * n);
  // Every other match is one against one, the others have teams and a time limit that is reached. Half of all have wild settings.
  const wild = seed % 4 < 2 ? {} : {
    fun: r() < 0.7 ? [FUN_IDS[any(FUN_IDS.length)], FUN_IDS[any(FUN_IDS.length)]] : [], health: 50 + any(250), speed: 70 + any(80), gravity: 60 + any(61),
    bulletSpeed: 50 + any(150), fallDamage: any(101), startCards: any(3), cardsForAll: r() < 0.5, quality: any(5), arenas: [ARENAS[any(ARENAS.length)].name],
  };
  const rules = cleanRules({ ...wild, ...(seed % 2 ? {} : { teams: teamsOf(1 + any(4), 1 + any(4)), fights: 1 + any(3), friendlyFire: r() < 0.5, pickTime: any(3), timeLimit: any(20) }) });
  const m = new Match(rules, seed), copy = new Match(rules, 0), start = m.save();
  for (const p of start.players) for (let n = any(12); n > 0; n--) p.cards.push(CARD_IDS[any(CARD_IDS.length)]);
  m.load(start);
  for (const p of m.players) { p.hp = p.stats.maxHp; p.ammo = p.stats.ammo; }
  const cmds: Cmd[] = m.players.map(idleCmd), broken = ruleChecker(m);
  for (let i = 0; i < 3600 && m.phase !== 'matchOver'; i++, steps++) {
    cmds.forEach((c, id) => {
      if (r() < 0.05) { const a = r() * 7, l = r(); c.moveX = cos(a) * l; c.moveZ = sin(a) * l; }
      if (r() < 0.1) { const f = m.players[any(m.players.length)].pos; c.aim = r() < 0.7 ? v3(f.x + r() - 0.5, f.y + r(), f.z + r() - 0.5) : v3(r() * 40 - 20, r() * 20 - 10, r() * 40 - 20); }
      c.fire = r() < 0.6; c.jump = r() < 0.04; c.block = r() < 0.05; c.reload = r() < 0.01; c.lag = id ? any(20) : 0;
    });
    if (m.phase === 'pick' && r() < 0.1) m.pick(any(m.players.length), any(4)); // often someone who may not
    m.step(cmds);
    const events = m.events;
    m.events = [];
    const b = broken();
    if (i % 5 === 0) { // what the host sends has to arrive complete at the guest
      const sent = encode({ t: 'st', g: 1, n: i, ack: i, s: m.save(), e: events }) as Uint8Array<ArrayBuffer>;
      const got = decode(sent.buffer) as unknown as { n: number; s: MatchState; e: { type: string }[] } | null;
      if (!got) b.push('the packed state cannot be read');
      else {
        copy.load(got.s);
        { const lost = diff(timers(m.save()), timers(copy.save())); if (lost) b.push(`${lost} gets lost on the way to the guest`); }
        if (got.n !== i || got.e.map((e) => e.type).join() !== events.map((e) => e.type).join()) b.push('an event gets lost on the way to the guest');
      }
    }
    if (b.length) { console.error(`match ${seed}, step ${i}, arena ${m.arena.name}, ${JSON.stringify(rules)}: ${b.join(', ')}`); failed = true; break; }
  }
}
if (failed) process.exitCode = 1;
else console.log(`no rule broken in ${matches} matches (${steps} steps)`);
