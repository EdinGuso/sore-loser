import * as config from './config.ts';
import { ROUND } from './config.ts';
import { Match } from './match.ts';
import type { Cmd, MatchState } from './match.ts';
import { cleanRules } from './rules.ts';
import type { Rules } from './rules.ts';
import { flags, unpack } from './sync.ts';
import type { Wire } from './sync.ts';

/*
 * A match is fully decided by its rules, its seed, the commands of all players and the card picks. So a
 * recording of those replays the match exactly, without graphics. See "Report and fix a bug" in README.md.
 */
export interface Recording {
  format: 2; date: string; seed: number; rules: Rules;
  config: Record<string, unknown>; // the values of config.ts, so later balance changes do not break the replay
  picks: [number, number, number][]; // before which step, which player, which of the offered cards
  cmds: Wire[][]; // one per player and step, like network commands, but exact, and the last value is Cmd.lag
  prints: number[]; // a fingerprint of every fight, to see whether a replay is exact
  end: MatchState; // how the match stood when it was saved
}

/** Files from before there were teams: always two players and one fight per round. */
interface OldRecording {
  format: 1; date: string; seed: number; target: number; isBot: [boolean, boolean];
  config: Record<string, unknown>; picks: [number, number][]; cmds: Wire[][]; prints?: number[];
}

const row = (c: Cmd): Wire => [c.moveX, c.moveZ, c.aim.x, c.aim.y, c.aim.z, flags(c), c.lag ?? 0];

// x + 0 turns -0 into 0, because JSON does not keep the difference.
const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
/** Mixes what can be seen of the match after a step into the fingerprint of its fight. */
function addPrint(prints: number[], m: Match): void {
  let h = prints[m.fight - 1] ?? 0;
  const mix = (x: number): void => { f64[0] = x + 0; h = Math.imul(Math.imul(h ^ u32[0], 0x01000193) ^ u32[1], 0x01000193); };
  for (const p of m.players) for (const x of [p.pos.x, p.pos.y, p.pos.z, p.yaw, p.pitch, p.hp, p.ammo, p.blockT]) mix(x);
  for (const b of m.bullets) { mix(b.pos.x); mix(b.pos.y); mix(b.pos.z); }
  prints[m.fight - 1] = h;
}

/** Runs a match and remembers everything that went into it. */
export class Recorder {
  readonly match: Match;
  private seed: number;
  private picks: [number, number, number][] = [];
  private cmds: Wire[][] = [];
  private prints: number[] = [];

  constructor(rules: Rules, seed: number) {
    this.match = new Match(rules, seed);
    this.seed = seed;
  }

  step(cmds: Cmd[]): void {
    this.cmds.push(cmds.map(row));
    this.match.step(cmds);
    addPrint(this.prints, this.match);
  }

  pick(id: number, i: number): boolean {
    if (!this.match.pick(id, i)) return false;
    this.picks.push([this.cmds.length, id, i]);
    return true;
  }

  save(): Recording {
    const { seed, picks, cmds, prints, match } = this;
    return { format: 2, date: new Date().toISOString(), seed, rules: match.rules, config: { ...config }, picks, cmds, prints, end: match.save() };
  }
}

/**
 * Plays a recording again. It switches config.ts to the recorded values for the rest of the process.
 * fight: the first fight that went differently, or null. Files without prints cannot tell.
 */
export function replay(r: Recording | OldRecording, each: (m: Match, step: number) => void = () => {}): { match: Match; exact: boolean; fight: number | null } {
  const then = r.config.ROUND as Partial<typeof ROUND>;
  // From before there were these.
  if (then.intro === undefined) Object.assign(ROUND, { intro: 0, revealNext: then.reveal });
  if (then.revealMore === undefined) ROUND.revealMore = 0;
  for (const [k, v] of Object.entries(r.config)) {
    const now = (config as Record<string, unknown>)[k];
    if (typeof now === 'object') Object.assign(now as object, v);
    else if (now !== v) throw new Error(`${k} in config.ts was ${v}, now it is ${now}. Set it back to replay this recording.`);
  }
  const old = r.format === 1 ? r : null;
  const m = new Match(r.format === 1 ? cleanRules({ rounds: r.target, fights: 1, pickTime: 0 }) : cleanRules(r.rules), r.seed), prints: number[] = [];
  // Before there were teams, the next fight began with the pick, and a bot's pick was not in the file.
  if (old) ROUND.reveal = 0;
  const picks = r.format === 1 ? r.picks.map(([step, i]) => [step, null, i] as const) : [...r.picks];
  const oldBotPick = (): void => {
    const p = m.picks[0];
    if (m.phase === 'pick' && old!.isBot[p.id] && m.phaseT >= (old!.config.ROUND as { botPickTime: number }).botPickTime) m.pick(p.id, p.fallback);
  };
  const pick = (step: number): void => {
    for (; picks[0]?.[0] === step; picks.shift()) m.pick(picks[0][1] ?? m.picks[0].id, picks[0][2]);
  };
  r.cmds.forEach((cmds, i) => {
    pick(i);
    m.step(cmds.map((c) => ({ ...unpack(c), lag: c[6] })));
    if (old) oldBotPick();
    addPrint(prints, m);
    each(m, i);
    m.events = [];
  });
  pick(r.cmds.length);
  const wrong = r.prints ? prints.findIndex((h, i) => h !== r.prints![i]) : -1;
  // The end of an old file looks different, but its prints cover everything up to there.
  const same = r.format === 1 ? !!r.prints : JSON.stringify(m.save()) === JSON.stringify(r.end);
  return { match: m, exact: wrong < 0 && same, fight: wrong < 0 ? null : wrong + 1 };
}
