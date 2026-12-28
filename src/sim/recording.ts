import * as config from './config.ts';
import { Match } from './match.ts';
import type { Cmd, MatchState } from './match.ts';
import { flags, unpack } from './sync.ts';
import type { Wire } from './sync.ts';

/*
 * A match is fully decided by its seed, the commands of both players and the card picks. So a recording of
 * those replays the match exactly, without graphics. See "Report and fix a bug" in README.md.
 */
export interface Recording {
  format: 1; date: string; seed: number; target: number; isBot: [boolean, boolean];
  config: Record<string, unknown>; // the values of config.ts, so later balance changes do not break the replay
  picks: [number, number][]; // before which step, which of the offered cards
  cmds: [Wire, Wire][]; // like network commands, but exact, and the last value is Cmd.lag
  prints?: number[]; // a fingerprint of every round, to see whether a replay is exact. Missing in older files
  end: MatchState; // how the match stood when it was saved
}

const row = (c: Cmd): Wire => [c.moveX, c.moveZ, c.aim.x, c.aim.y, c.aim.z, flags(c), c.lag ?? 0];

// x + 0 turns -0 into 0, because JSON does not keep the difference.
const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
/** Mixes what can be seen of the match after a step into the fingerprint of its round. */
function addPrint(prints: number[], m: Match): void {
  let h = prints[m.round - 1] ?? 0;
  const mix = (x: number): void => { f64[0] = x + 0; h = Math.imul(Math.imul(h ^ u32[0], 0x01000193) ^ u32[1], 0x01000193); };
  for (const p of m.players) for (const x of [p.pos.x, p.pos.y, p.pos.z, p.yaw, p.pitch, p.hp, p.ammo, p.blockT]) mix(x);
  for (const b of m.bullets) { mix(b.pos.x); mix(b.pos.y); mix(b.pos.z); }
  prints[m.round - 1] = h;
}

/** Runs a match and remembers everything that went into it. */
export class Recorder {
  readonly match: Match;
  private seed: number;
  private picks: [number, number][] = [];
  private cmds: [Wire, Wire][] = [];
  private prints: number[] = [];

  constructor(target: number, isBot: [boolean, boolean], seed: number) {
    this.match = new Match(target, isBot, seed);
    this.seed = seed;
  }

  step(cmds: [Cmd, Cmd]): void {
    this.cmds.push([row(cmds[0]), row(cmds[1])]);
    this.match.step(cmds);
    addPrint(this.prints, this.match);
  }

  pick(i: number): void {
    this.picks.push([this.cmds.length, i]);
    this.match.pick(i);
  }

  save(): Recording {
    const { target, isBot } = this.match, { seed, picks, cmds, prints } = this;
    return { format: 1, date: new Date().toISOString(), seed, target, isBot, config: { ...config }, picks, cmds, prints, end: this.match.save() };
  }
}

/**
 * Plays a recording again. It switches config.ts to the recorded values for the rest of the process.
 * round: the first round that went differently, or null.
 */
export function replay(r: Recording, each: (m: Match, step: number) => void = () => {}): { match: Match; exact: boolean; round: number | null } {
  for (const [k, v] of Object.entries(r.config)) {
    const now = (config as Record<string, unknown>)[k];
    if (typeof now === 'object') Object.assign(now as object, v);
    else if (now !== v) throw new Error(`${k} in config.ts was ${v}, now it is ${now}. Set it back to replay this recording.`);
  }
  const m = new Match(r.target, r.isBot, r.seed), picks = [...r.picks], prints: number[] = [];
  const pick = (step: number): void => { while (picks[0]?.[0] === step) m.pick(picks.shift()![1]); };
  r.cmds.forEach((c, i) => {
    pick(i);
    m.step([{ ...unpack(c[0]), lag: c[0][6] }, { ...unpack(c[1]), lag: c[1][6] }]);
    addPrint(prints, m);
    each(m, i);
    m.events = [];
  });
  pick(r.cmds.length);
  const wrong = r.prints ? prints.findIndex((h, i) => h !== r.prints![i]) : -1;
  return { match: m, exact: wrong < 0 && JSON.stringify(m.save()) === JSON.stringify(r.end), round: wrong < 0 ? null : wrong + 1 };
}
