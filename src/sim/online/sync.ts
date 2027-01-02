import { isCardId } from '../cards/cards.ts';
import { MAX_LAG, REWIND } from '../config.ts';
import { add, clamp, copy, cos, dist, hypot, len, lerp, scale, segBoxes, sin, sub, v3 } from '../math.ts';
import type { V3 } from '../math.ts';
import { centre, inReach } from '../match/match.ts';
import type { Cmd, GameEvent, Match, MatchState } from '../match/match.ts';
import { standsOn } from '../mechanics.ts';
import { pace, wind } from '../cards/powers.ts';
import { SHORT } from './stutter.ts';

/*
 * How online play stays in sync:
 * - The host runs the real match. The guest sends its commands, numbered one per game step.
 * - The host sends the full state back, with the number of the last command it has used.
 * - The guest loads that state and replays its own newer commands on top. So its own actions show
 *   at once, and bullets appear where they will be when the guest's reaction reaches the host.
 * - All other players, and the bullets that cannot hit the guest, are shown a bit after the newest state (see
 *   GuestSync.follow). Each command says at which step, and the host lets the guest's shots start back
 *   there (see catchUp in match/bullets.ts). So both sides hit what they see, and both see enemy bullets already on
 *   their way.
 * - Every guest has its own HostSync with its own commands and delay. Guests know nothing of each other.
 * This file knows nothing about the actual connection, so it can be tested without one.
 */

/** Any message from the other browser. Only t is certain, the rest has to be checked. */
export type Message = { t: string } & Record<string, unknown>;
export interface Connection {
  /** Has to pack the message at once: a state holds the running match itself and not a copy. */
  send(m: object): void;
  /** True when messages pile up, so sending more would only add delay. */
  readonly busy: boolean;
  /** Seconds since the last message from the other side. */
  readonly silence: number;
}

export type Wire = [number, number, number, number, number, number, number, ...([] | [number, number])]; // the seventh is the step of the host that was on screen, the last two are Cmd.view
export interface InputMsg { t: 'in'; g: number; n: number; c: Wire[]; late?: number } // late: how many steps no state had come, see stutter.ts
export interface StateMsg { t: 'st'; g: number; n: number; ack: number; s: MatchState; e: GameEvent[] }

const REPEAT = 6; // each command is sent this often, so a late message rarely matters
const SNAPSHOT_EVERY = 2;
const MANY = 2000, MANY_EVERY = 3; // with more bullets in the air, states go out less often, or the upload of a host with 7 guests gets too large
const MAX_AHEAD = 60; // steps the guest may run ahead before it waits for the host
/** Limits for what a guest accepts from a host: events that wait, events in one picture, and keys that are remembered. Two players with as many bullets as possible reach 1100 in a step and 10000 a second, and a key comes again after up to 3800 others. */
export const MOST_EVENTS = 2000;
export const EVENTS_PER_PICTURE = 200;
export const MOST_PER_PICTURE = 1000;
/** What only flashes up for a moment. It goes first when too many events wait, see newest. */
const FLASHES: GameEvent['type'][] = ['explode', 'impact', 'bounce', 'reflect'];
/** What comes in large numbers and is cheap to show. Only this may be more than EVENTS_PER_PICTURE: a hundred deaths or pianos in one picture already stop the page for a moment. */
const often = (e: GameEvent): boolean => FLASHES.includes(e.type) || e.type === 'hit' || e.type === 'glass' || (e.type === 'effect' && e.card !== 'piano');
export const MOST_KEYS = 8000;
const APART = 10, AROUND = 20; // steps. Hardly anything happens to a player twice in less than the first. The same event comes up to the second earlier or later at the host
const GLIDE = 12, CORNER = 4; // metres. Whoever is further away than the first is there at once, further than the second only through a wall

const round = (x: number): number => Math.round(x * 1000) / 1000;
const angle = (x: number): number => Math.round(x * 1e4) / 1e4;
export const flags = (c: Cmd): number => Number(c.fire) | (Number(c.jump) << 1) | (Number(c.block) << 2) | (Number(c.reload) << 3);
const pack = (c: Cmd, seen: number): Wire => [
  round(c.moveX), round(c.moveZ), round(c.aim.x), round(c.aim.y), round(c.aim.z), flags(c), seen,
  ...(c.view ? [angle(c.view[0]), angle(c.view[1])] as const : [] as const),
];
export const unpack = (w: Wire): Cmd => ({
  moveX: w[0], moveZ: w[1], aim: v3(w[2], w[3], w[4]), view: w.length === 9 ? [w[7], w[8]] : undefined,
  fire: !!(w[5] & 1), jump: !!(w[5] & 2), block: !!(w[5] & 4), reload: !!(w[5] & 8),
});
export const idleCmd = (): Cmd => ({ moveX: 0, moveZ: 0, aim: v3(0, 1, 0), fire: false, jump: false, block: false, reload: false });

const finite = (...x: unknown[]): boolean => x.every((n) => typeof n === 'number' && Number.isFinite(n));
const isVec = (v: unknown): boolean => { const a = v as V3 | null; return !!a && finite(a.x, a.y, a.z) && inReach(a); };
/**
 * Every type of event, and whether only the host decides it. The others a guest shows for itself at once, from its own prediction. Whether
 * somebody was really hit is only certain on the host. The order decides the number that is sent.
 */
export const ONLY_HOST: Record<GameEvent['type'], boolean> = {
  shoot: false, jump: false, doubleJump: false, land: false, block: false, reload: false, reloaded: false, hit: true, reflect: false, impact: false, bounce: false, explode: false,
  fallBounce: false, death: true, picked: true, fightStart: true, go: false, fightOver: true, matchOver: true, pad: false, glass: true, effect: true, bump: false,
};
/** Every field that some event has. */
type Fields<E> = E extends unknown ? Exclude<keyof E, 'type'> : never;
/** Events come from the network, so their values are checked before anything is drawn from them. That no field is missing is certain, because wire.ts builds them. */
function validEvent(e: GameEvent | null, players: number): boolean {
  const isId = (n: unknown): boolean => Number.isInteger(n) && (n as number) >= 0 && (n as number) < players, any = (): boolean => true;
  const good: Record<Fields<GameEvent>, (x: unknown) => boolean> = {
    id: isId, owner: isId, by: (n) => n === null || isId(n), pos: isVec, to: isVec, dir: isVec, n: isVec, damage: finite, cost: finite, size: finite, radius: finite,
    card: isCardId, i: Number.isInteger, look: any, key: (k) => /^[a-z]\d+(:\d+)*$/.test(String(k)), direct: any, saved: any, broken: any, shot: any,
  };
  if (e?.type === 'bounce' && !String(e.key).includes(':')) return false; // one of the limits for what a guest accepts from a host
  return !!e && Object.hasOwn(ONLY_HOST, e.type) && Object.entries(e).every(([k, x]) => k === 'type' || good[k as Fields<GameEvent>]?.(x));
}

/**
 * If there are too many, first those go that only flash up for a moment, the oldest first: never a hit or a death before them. Then the oldest of the
 * others, but the last start of a fight stays, because the picture of the whole fight begins with it.
 */
function newest(events: GameEvent[]): GameEvent[] {
  let spare = events.length - MOST_EVENTS;
  if (spare <= 0) return events;
  const kept = events.filter((e) => spare <= 0 || !FLASHES.includes(e.type) || !spare--), from = kept.length - MOST_EVENTS + 1;
  return spare ? [...kept.slice(0, from).filter((e) => e.type === 'fightStart').slice(-1), ...kept.slice(from)] : kept;
}

/** The host's side of one guest. */
export class HostSync {
  private queue = new Map<number, { cmd: Cmd; seen: number }>();
  private last = 0;
  private lastCmd: Cmd | null = null;
  private lowest = 99;
  private empty = 0; // steps in a row without a command
  private ticks = 0;
  private events: GameEvent[];
  private game: number;

  /** events: what has happened already and the guest has to hear of. */
  constructor(game: number, events: GameEvent[] = []) { this.game = game; this.events = events; }

  receive(m: InputMsg): void {
    if (m.g !== this.game || !Number.isInteger(m.n) || !Array.isArray(m.c)) return;
    if (Number.isInteger(m.late)) this.late = Math.max(this.late, m.late!);
    m.c.slice(0, 20).forEach((w, i) => {
      const n = m.n + i;
      if (n <= this.last || n > this.last + 600 || !Array.isArray(w) || (w.length !== 7 && w.length !== 9) || !w.every((x) => Number.isFinite(x)) || !inReach(v3(w[2], w[3], w[4]))) return;
      if (w.length === 9 && (Math.abs(w[7]) > 7 || Math.abs(w[8]) > 1.6)) return; // nobody looks there
      this.queue.set(n, { cmd: unpack(w), seen: w[6] });
    });
  }

  private pop(): Cmd | null {
    let n = Infinity;
    for (const k of this.queue.keys()) n = Math.min(n, k);
    const c = this.queue.get(n);
    if (!c) return null;
    this.queue.delete(n);
    this.last = n;
    // The guest's word on what it saw is not trusted further back than MAX_LAG.
    return { ...c.cmd, lag: clamp(Math.round(this.ticks - 1 - c.seen), 0, MAX_LAG) };
  }

  /** The guest's command for the next step. Repeats the last one when nothing has arrived in time. */
  next(match: Match): Cmd {
    this.ticks++;
    this.lowest = Math.min(this.lowest, this.queue.size);
    let c = this.pop();
    // Catch up when commands have been piling up, so the delay does not grow over time.
    const check = this.ticks % 30 === 0, shrink = check && this.lowest >= 3;
    if (check) this.lowest = 99;
    while (c && (this.queue.size > 14 || (shrink && this.queue.size > 1))) {
      const d = this.pop()!;
      c = { ...d, fire: c.fire || d.fire, jump: c.jump || d.jump, block: c.block || d.block, reload: c.reload || d.reload };
      if (this.queue.size <= 14) break;
    }
    if (c) {
      this.lastCmd = c;
      this.empty = 0;
      return c;
    }
    this.empty++;
    const l = this.lastCmd;
    if (!l) return { ...idleCmd(), aim: copy(match.players[0].pos) };
    // Bridge short gaps only. A guest who stays silent stops shooting, then stops moving.
    const moving = this.empty <= 10;
    return { ...idleCmd(), aim: l.aim, view: l.view, lag: l.lag, fire: l.fire && this.empty <= 3, moveX: moving ? l.moveX : 0, moveZ: moving ? l.moveZ : 0 };
  }

  /** The longest time without a state that the guest has told of, in steps. Whoever reads it sets it back to 0. */
  late = 0;
  /** Whether the last step had to do without a command, although some had come before. */
  get missing(): boolean { return this.empty > 0 && !!this.lastCmd; }

  /** Call after every step. Returns a message to send, or null when it is not time yet. state is asked each time, so it should give all guests the same one. */
  after(state: () => MatchState, events: GameEvent[], busy = false): StateMsg | null {
    this.events = newest([...this.events, ...events]);
    if (busy) return null; // events are kept for the next message
    const s = state();
    // Events wait for the next state. Only the end of the match does not: after it, the host takes no more steps.
    if (this.ticks % (s.bullets.length > MANY ? MANY_EVERY : SNAPSHOT_EVERY) && !this.events.some((e) => e.type === 'matchOver')) return null;
    const e = this.events;
    this.events = [];
    return { t: 'st', g: this.game, n: this.ticks, ack: this.last, s, e };
  }
}

export class GuestSync {
  readonly me: number;
  /** Leftover corrections per player. They glide to nothing within a third of a second, so they are not visible as jumps. */
  offset: V3[];
  private drift: V3[]; // how fast they change
  started = false;
  private pending: { n: number; w: Wire }[] = [];
  private n = 0;
  private newest = 0;
  private quiet = 0; // steps since then
  private late = 0; // the same before the newest state, for the host
  private seen = 0; // step of the host at which the others are shown
  private spare = 99; // smallest lead of seen over the states that arrived lately
  private loads = 0;
  private state: StateMsg | null = null;
  private remote: GameEvent[] = [];
  private guess: Cmd[]; // what the other players probably do
  private shown = new Set<string>();
  /** Own events without a key that were shown, with the number of the command. told: the host has told of it too. */
  private noted: { type: GameEvent['type']; n: number; told: boolean }[] = [];
  private used = 0; // newest command that the host has used
  private game: number;

  constructor(game: number, me: number, players: number) {
    this.game = game;
    this.me = me;
    this.offset = Array.from({ length: players }, () => v3());
    this.drift = this.offset.map(() => v3());
    this.guess = this.offset.map(idleCmd);
  }

  /** True while the host is too far behind. Input should wait then. */
  get blocked(): boolean { return !this.started || this.pending.length >= MAX_AHEAD; }

  /** Number of steps the guest shows ahead of the last state from the host. */
  get ahead(): number { return this.pending.length; }

  receive(m: StateMsg): void {
    if (m.g !== this.game || !Number.isInteger(m.n) || !Number.isInteger(m.ack) || m.n > this.newest + 3600) return;
    // Nobody takes them while the page is in the background.
    if (Array.isArray(m.e)) this.remote = newest([...this.remote, ...m.e.filter((e) => validEvent(e, this.offset.length) && (!this.isOwn(e) || this.missed(e, m)))]);
    this.used = Math.max(this.used, m.ack);
    if (m.n <= this.newest || !m.s) return; // overtaken by a newer state
    this.newest = m.n;
    this.late = Math.max(this.late, this.quiet);
    this.quiet = 0;
    this.state = m;
  }

  /** Events that are not up to the host alone, and that belong to nobody else. */
  private isOwn(e: GameEvent): boolean { return !ONLY_HOST[e.type] && ('owner' in e ? e.owner : 'id' in e ? e.id : this.me) === this.me; }

  /** True only once for each key. The number of a last shot that the host no longer had is used again in the next fight. */
  private isNew(key: string, fight: number): boolean {
    const { size } = this.shown, isNew = this.shown.add(fight + key).size > size;
    if (this.shown.size > MOST_KEYS) this.shown.delete(this.shown.values().next().value!); // the oldest
    return isNew;
  }

  /** The start of a fight comes once in each, so its name is enough. */
  private keyOf(e: GameEvent): string | null { return 'key' in e ? e.key : e.type === 'go' ? 'go' : null; }

  /** Whether the host tells of an own event that was not shown here, because the prediction was wrong. */
  private missed(e: GameEvent, { ack, s }: StateMsg): boolean {
    const key = this.keyOf(e);
    if (key) return this.isNew(key, s?.fight);
    const first = Math.min(this.used, ack), off = (n: number): number => Math.max(first - n, n - ack, 0); // it belongs to a command between these two
    const kind = (type: string): string => (type === 'doubleJump' ? 'jump' : type); // at an edge, one side can take a jump for the other kind
    const same = this.noted.filter((x) => !x.told && kind(x.type) === kind(e.type) && off(x.n) <= AROUND).sort((a, b) => off(a.n) - off(b.n))[0];
    if (same) same.told = true;
    return !same;
  }

  /** Own events from this side's prediction, each one only once. */
  private own(match: Match, replay: boolean): GameEvent[] {
    const events = match.events.filter((e) => {
      if (!this.isOwn(e) || (e.type === 'explode' && e.direct)) return false; // only the host knows whether a bullet has hit
      const key = this.keyOf(e);
      if (!key) {
        // After a correction the same one can come again a moment later. Only jumps in the air really follow each other so fast.
        if (replay || this.noted.some((x) => x.type === e.type && this.n - x.n < (e.type === 'doubleJump' ? 4 : APART))) return false;
        this.noted = [...this.noted, { type: e.type, n: this.n, told: false }].slice(-50);
        return true;
      }
      return this.isNew(key, match.fight);
    });
    match.events = [];
    return events;
  }

  /**
   * Chooses the step at which the others are shown: REWIND of the way back from the guest's own step to
   * the newest state n. The rest is a guess. Runs evenly although messages do not.
   */
  private follow(n: number, match: Match): void {
    const delay = this.pending.length, me = match.players[this.me], { near, far, from, to } = REWIND;
    const metres = Math.min(to, ...match.enemies(me).filter((p) => p.alive).map((p) => dist(p.pos, me.pos)));
    const share = lerp(near, far, clamp((metres - from) / (to - from), 0, 1));
    const want = n + Math.max(1, delay - Math.min(MAX_LAG, Math.round(delay * share)));
    this.spare = Math.min(this.spare, this.seen - want);
    if (this.spare < 0 || this.seen > want + 12) { this.seen = want; this.spare = 0; }
    if (++this.loads % 10) return; // so often that it keeps up when somebody comes closer
    if (this.spare > 0) this.seen--;
    this.spare = 99;
  }

  /** A spring that starts and ends gently and never swings back. Weaker for large corrections, so that one sees the way. */
  private glide(dt: number): void {
    this.offset.forEach((o, i) => {
      const w = lerp(28, 16, clamp((len(o) - 0.5) / 3, 0, 1)), fade = Math.exp(-w * dt), c = add(this.drift[i], o, w);
      this.offset[i] = scale(add(o, c, dt), fade);
      this.drift[i] = scale(add(this.drift[i], c, -w * dt), fade);
    });
  }

  /** Draws this player where they are. */
  private settle(i: number): void { this.offset[i] = v3(); this.drift[i] = v3(); }

  /** Takes over the newest state, if any, and replays own commands the host has not used yet. */
  apply(match: Match, dt: number): GameEvent[] {
    this.glide(dt);
    const m = this.state;
    let n = 0, others = 0;
    while (n < this.remote.length && n < MOST_PER_PICTURE && (often(this.remote[n]) || ++others <= EVENTS_PER_PICTURE)) n++;
    const e = this.remote.splice(0, n); // the rest comes in the next pictures
    this.state = null;
    for (let i = e.map((x) => x.type).lastIndexOf('fightStart') - 1; i >= 0; i--) if (e[i].type === 'fightStart') e.splice(i, 1); // the picture of a fight begins anew with each, so only the last one counts
    if (m) {
      const before = match.players.map((p) => copy(p.pos)), fight0 = this.started ? match.fight : -1;
      try { match.load(m.s); } catch { return e; } // broken state: wait for the next one
      this.started = true;
      // Best guess for the others: they keep going the way they are going.
      this.guess = match.players.map((p) => {
        const belt = standsOn(match.arena.belts, p), pull = wind(match, p), x = p.vel.x - (belt?.vx ?? 0) - (pull?.x ?? 0), z = p.vel.z - (belt?.vz ?? 0) - (pull?.z ?? 0); // without what carries them
        const speed = hypot(x, z), top = Math.max(speed, pace(match, p)), aim = v3(-sin(p.yaw) * cos(p.pitch), sin(p.pitch), -cos(p.yaw) * cos(p.pitch));
        return {
          ...idleCmd(), aim: add(add(p.pos, v3(0, 1.02 * p.stats.size, 0)), aim, 30),
          moveX: speed > 1 ? x / top : 0, moveZ: speed > 1 ? z / top : 0,
        };
      });
      this.pending = this.pending.filter((p) => p.n > m.ack);
      let t = m.n; // step at which the others are during the replay
      for (const p of this.pending) {
        const seen = p.w[6], lag = Math.max(0, t - seen);
        match.step(this.cmds({ ...unpack(p.w), lag }), lag ? this.me : null);
        if (!lag) t++;
      }
      this.follow(m.n, match);
      e.push(...this.own(match, true));
      match.players.forEach((p, i) => {
        const d = sub(before[i], p.pos), sum = add(this.offset[i], d), far = len(sum);
        this.offset[i] = sum;
        // Who already glides is not stopped by a wall that only comes between on the way.
        if (fight0 !== match.fight || far > GLIDE || (far > CORNER && len(d) > 1 && segBoxes(centre(p), sum, match.boxes))) this.settle(i);
      });
    }
    // Nobody glides where a card puts them. A newer state can be here before the message that tells of it.
    if (e.some((x) => x.type === 'effect' && x.card === 'swap')) this.offset.forEach((o, i) => { if (len(o) > 1) this.settle(i); });
    return e;
  }

  private cmds(mine: Cmd): Cmd[] { return this.guess.map((c, id) => (id === this.me ? mine : c)); }

  /** Runs one step with the player's command right away and returns the message for the host. */
  step(match: Match, cmd: Cmd): { msg: InputMsg | null; events: GameEvent[] } {
    if (this.blocked) return { msg: null, events: [] };
    const w = pack(cmd, this.seen++);
    this.pending.push({ n: ++this.n, w });
    match.step(this.cmds(unpack(w)));
    const events = this.own(match, false);
    const tail = this.pending.slice(-REPEAT), { late } = this;
    this.late = 0;
    this.quiet++;
    return { msg: { t: 'in', g: this.game, n: tail[0].n, c: tail.map((p) => p.w), ...(late >= SHORT && { late }) }, events };
  }
}
