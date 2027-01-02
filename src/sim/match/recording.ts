import * as config from '../config.ts';
import { does, Match } from './match.ts';
import type { Cmd, MatchState } from './match.ts';
import { cleanRules } from '../rules.ts';
import type { Rules } from '../rules.ts';
import { flags, unpack } from '../online/sync.ts';
import type { Wire } from '../online/sync.ts';

/*
 * A match is fully decided by its rules, its seed, the commands of all players and the card picks. So a
 * recording of those replays the match exactly, without graphics. See docs/develop/bugs.md.
 */
export interface Recording {
  format: 2; date: string; seed: number; rules: Rules;
  config: Record<string, unknown>; // the values of config.ts, so later balance changes do not break the replay
  picks: [number, number, number][]; // before which step, which player, which of the offered cards
  cmds: Wire[][]; // one per player and step, like network commands, but exact, and with Cmd.lag in place of the step on screen
  prints: number[]; // a fingerprint of every fight, to see whether a replay is exact
  end: MatchState; // how the match stood when it was saved
}

const row = (c: Cmd): Wire => [c.moveX, c.moveZ, c.aim.x, c.aim.y, c.aim.z, flags(c), c.lag ?? 0, ...(c.view ?? [] as const)];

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
    if (this.match.waits && !cmds.some(does)) return; // nothing changes, and it can take hours until somebody is back
    this.cmds.push(cmds.map(row));
    this.match.step(cmds);
    addPrint(this.prints, this.match);
  }

  pick(id: number, i: number): boolean {
    if (!this.match.pick(id, i)) return false;
    this.picks.push([this.cmds.length, id, i]);
    return true;
  }

  /** A copy, because the match goes on while the file is written. */
  save(): Recording {
    const { seed, picks, cmds, prints, match } = this;
    return { format: 2, date: new Date().toISOString(), seed, rules: match.rules, config: { ...config }, picks: [...picks], cmds: cmds.slice(), prints: [...prints], end: match.save() };
  }
}

/** The text of the file in lines, together one JSON. As one text, 8 players have too much for a browser after about 3.5 hours. */
export function* linesOf({ cmds, ...rest }: Recording): Generator<string> {
  yield `${JSON.stringify(rest).slice(0, -1)},"cmds":[\n`;
  for (let i = 0; i < cmds.length; i += 1000) yield `${i ? ',' : ''}${JSON.stringify(cmds.slice(i, i + 1000)).slice(1, -1)}\n`;
  yield ']}\n';
}
/** Reads them again, also an older file, which is a single line. */
export async function fromLines(lines: AsyncIterable<string> | Iterable<string>): Promise<Recording> {
  let r: Recording | null = null;
  for await (const line of lines) {
    if (!r) r = JSON.parse(/"cmds":\[\s*$/.test(line) ? `${line}]}` : line) as Recording;
    else if (!line.startsWith(']')) r.cmds.push(...JSON.parse(`[${line.replace(/^,/, '')}]`) as Wire[][]);
  }
  if (!r) throw new Error('This file is empty.');
  return r;
}

/**
 * Plays a recording again. It switches config.ts to the recorded values for the rest of the process.
 * fight: the first fight that went differently, or null.
 */
export function replay(r: Recording, each: (m: Match, step: number) => void = () => {}): { match: Match; exact: boolean; fight: number | null } {
  for (const [k, v] of Object.entries(r.config)) {
    const now = (config as Record<string, unknown>)[k];
    if (typeof now === 'object') Object.assign(now as object, v);
    else if (now !== v) throw new Error(`${k} in config.ts was ${v}, now it is ${now}. Set it back to replay this recording.`);
  }
  const m = new Match(cleanRules(r.rules), r.seed), prints: number[] = [], picks = [...r.picks];
  const pick = (step: number): void => {
    for (; picks[0]?.[0] === step; picks.shift()) m.pick(picks[0][1], picks[0][2]);
  };
  r.cmds.forEach((cmds, i) => {
    pick(i);
    m.step(cmds.map((c) => ({ ...unpack(c), lag: c[6] })));
    addPrint(prints, m);
    each(m, i);
    m.events = [];
  });
  pick(r.cmds.length);
  const wrong = prints.findIndex((h, i) => h !== r.prints[i]), same = JSON.stringify(m.save()) === JSON.stringify(r.end);
  return { match: m, exact: wrong < 0 && same, fight: wrong < 0 ? null : wrong + 1 };
}
