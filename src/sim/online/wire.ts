import { CARD_IDS } from '../cards/cards.ts';
import type { Family } from '../cards/cards.ts';
import { clamp, v3 } from '../math.ts';
import type { V3 } from '../math.ts';
import { MAX_BULLETS, MAX_CARDS, PHASES } from '../match/match.ts';
import type { Bullet, CardPick, GameEvent, MatchState } from '../match/match.ts';
import type { Turn } from '../match/state.ts';
import { FX, noFx } from '../cards/powers.ts';
import type { Fx } from '../cards/powers.ts';
import { TEAM_SIZE } from '../rules.ts';
import { MOST_EVENTS, ONLY_HOST } from './sync.ts';
import type { Message, StateMsg } from './sync.ts';

/*
 * How messages look on their way to the other browser. States are sent 30 times per second to every guest, so
 * they are packed as numbers. Everything else is rare or small and stays JSON.
 *
 * Each part is described once, for both directions: the writer takes the value it is given, the reader gives the
 * value from the message instead. So a field cannot be written and then forgotten when reading, and the
 * type-check names a new field that is missing here. Whether the values make sense is checked where they are used.
 */
interface Io {
  u8(x: number): number;
  u16(x: number): number;
  i16(x: number): number;
  u32(x: number): number;
  f32(x: number): number;
  f64(x: number): number;
  /** Metres to the millimetre, up to 8 km. Also for seconds, times ten: to a tenth of a millisecond, up to 14 minutes. */
  mm(x: number): number;
  /** Short, and only plain letters, digits and signs. */
  text(x: string): string;
  list<T>(items: T[], blank: T, max: number, each: (x: T) => T): T[];
}

class Writer implements Io {
  private view = new DataView(new ArrayBuffer(4096));
  private at = 0;

  private room(n: number): number {
    const at = this.at;
    this.at += n;
    if (this.at > this.view.byteLength) {
      const bigger = new Uint8Array(this.at * 2);
      bigger.set(new Uint8Array(this.view.buffer));
      this.view = new DataView(bigger.buffer);
    }
    return at;
  }
  u8(x: number): number { const at = this.room(1); this.view.setUint8(at, x); return x; }
  u16(x: number): number { const at = this.room(2); this.view.setUint16(at, x); return x; }
  i16(x: number): number { const at = this.room(2); this.view.setInt16(at, x); return x; }
  u32(x: number): number { const at = this.room(4); this.view.setUint32(at, x); return x; }
  f32(x: number): number { const at = this.room(4); this.view.setFloat32(at, clamp(x, -3e38, 3e38)); return x; } // more would arrive as infinite
  f64(x: number): number { const at = this.room(8); this.view.setFloat64(at, x); return x; }
  mm(x: number): number {
    const at = this.room(3), n = Math.round(x * 1000);
    this.view.setInt16(at, n >> 8);
    this.view.setUint8(at + 2, n);
    return x;
  }
  text(x: string): string { this.u8(x.length); for (let i = 0; i < x.length; i++) this.u8(x.charCodeAt(i)); return x; }
  list<T>(items: T[], _blank: T, max: number, each: (x: T) => T): T[] {
    this.u16(Math.min(items.length, max));
    for (let i = 0; i < items.length && i < max; i++) each(items[i]);
    return items;
  }
  add(bytes: Uint8Array): void { const at = this.room(bytes.length); new Uint8Array(this.view.buffer).set(bytes, at); }
  done(): Uint8Array<ArrayBuffer> { const bytes = new Uint8Array(this.view.buffer.slice(0, this.at) as ArrayBuffer); this.at = 0; return bytes; }
}

/** Throws a RangeError at the end of the data. */
/** One of the limits for what a guest accepts from a host. Real ones are at most about 23 signs long. */
export const LONGEST_KEY = 40;

class Reader implements Io {
  private view: DataView;
  private at = 0;

  constructor(data: ArrayBuffer) { this.view = new DataView(data); }

  private skip(n: number): number { this.at += n; return this.at - n; }
  u8(): number { return this.view.getUint8(this.skip(1)); }
  u16(): number { return this.view.getUint16(this.skip(2)); }
  i16(): number { return this.view.getInt16(this.skip(2)); }
  u32(): number { return this.view.getUint32(this.skip(4)); }
  f32(): number { return this.view.getFloat32(this.skip(4)); }
  f64(): number { return this.view.getFloat64(this.skip(8)); }
  mm(): number { const at = this.skip(3); return (this.view.getInt16(at) * 256 + this.view.getUint8(at + 2)) / 1000; }
  text(): string {
    const length = this.u8();
    if (length > LONGEST_KEY) throw new RangeError('text too long');
    return String.fromCharCode(...Array.from({ length }, () => this.u8()));
  }
  list<T>(_items: T[], blank: T, max: number, each: (x: T) => T): T[] {
    const n = this.u16();
    if (n > max) throw new RangeError('list too long');
    return Array.from({ length: n }, () => each(blank));
  }
}

const NONE = 255; // instead of null
const orNull = (io: Io, x: number | null): number | null => { const n = io.u8(x ?? NONE); return n === NONE ? null : n; };
const point = (io: Io, p: V3): V3 => ({ x: io.mm(p.x), y: io.mm(p.y), z: io.mm(p.z) });
/** parts: of one unit. For numbers up to 32767 / parts. */
const shortPoint = (io: Io, p: V3, parts: number): V3 => {
  const part = (x: number): number => io.i16(Math.round(x * parts)) / parts;
  return { x: part(p.x), y: part(p.y), z: part(p.z) };
};
const direction = (io: Io, d: V3): V3 => {
  const part = (x: number): number => (io.u8(Math.round(x * 127) + 127) - 127) / 127;
  return { x: part(d.x), y: part(d.y), z: part(d.z) };
};
const cards = (io: Io, ids: (typeof CARD_IDS)): typeof CARD_IDS =>
  io.list(ids, CARD_IDS[0], MAX_CARDS, (id) => CARD_IDS[io.u8(CARD_IDS.indexOf(id))]);

/** Few of them run at the same time. They stay exact for the same reason as the timers of a player. */
const effects = (io: Io, fx: Fx): Fx => {
  const running = io.u32(FX.reduce((n, k, i) => n | (Number(fx[k] !== 0) << i), 0)), got = noFx(); // room for 31
  FX.forEach((k, i) => { if (running & (1 << i)) got[k] = io.f64(fx[k]); });
  return got;
};

type NetPlayer = MatchState['players'][0];
const TIMERS = ['coyote', 'jumpBuf', 'reloadT', 'fireCd', 'blockT', 'blockCd'] as const;
const player = (io: Io, p: NetPlayer): NetPlayer => {
  const bits = io.u16(Number(p.alive) | (Number(p.grounded) << 1) | (p.jumpsLeft << 2));
  // Most timers are not running, and all of them mean the same at 0 and below. They stay exact, because
  // the guest predicts its own shots with them.
  const running = io.u8(TIMERS.reduce((n, k, i) => n | (Number(p[k] > 0) << i), 0));
  const [coyote, jumpBuf, reloadT, fireCd, blockT, blockCd] = TIMERS.map((k, i) => (running & (1 << i) ? io.f64(p[k]) : 0));
  return {
    id: io.u8(p.id), alive: !!(bits & 1), grounded: !!(bits & 2), jumpsLeft: bits >> 2,
    // The height is exact, because a player a hair below the top of a platform would be inside it.
    pos: { x: io.f32(p.pos.x), y: io.f64(p.pos.y), z: io.f32(p.pos.z) },
    vel: { x: io.f32(p.vel.x), y: io.f32(p.vel.y), z: io.f32(p.vel.z) },
    yaw: io.f32(p.yaw), pitch: io.f32(p.pitch), hp: io.f32(p.hp), ammo: io.u16(p.ammo),
    coyote, jumpBuf, reloadT, fireCd, blockT, blockCd,
    seed: io.u32(p.seed), shots: io.u32(p.shots), cards: cards(io, p.cards), fx: effects(io, p.fx), dry: io.u8(Math.min(255, p.dry)),
  };
};
const NO_PLAYER: NetPlayer = {
  id: 0, pos: v3(), vel: v3(), yaw: 0, pitch: 0, hp: 0, alive: false, grounded: false, jumpsLeft: 0, coyote: 0, jumpBuf: 0,
  ammo: 0, reloadT: 0, fireCd: 0, blockT: 0, blockCd: 0, cards: [], fx: noFx(), dry: 0, seed: 0, shots: 0,
};

type NetBullet = MatchState['bullets'][0];
/** What many bullets of the same gun have in common. */
type Kind = Pick<Bullet, 'owner' | 'by' | 'child' | 'look' | 'damage' | 'size' | 'homing' | 'blast' | 'pierce' | 'skip' | 'back' | 'mode' | 'thrown' | 'turn'>;
const NO_KIND: Kind = { owner: 0, by: 0, child: false, look: 0, damage: 0, size: 0, homing: 0, blast: 0, pierce: 0, skip: -1, back: 0, mode: 0, thrown: 0, turn: null };
const alike = (a: Kind, b: Kind): boolean => a.by === b.by && a.owner === b.owner && a.damage === b.damage && a.size === b.size && a.child === b.child && a.look === b.look && a.mode === b.mode &&
  a.homing === b.homing && a.blast === b.blast && a.pierce === b.pierce && a.skip === b.skip && a.back === b.back && a.thrown === b.thrown && a.turn === b.turn; // all bullets of a shot have the same one
const NO_BULLET: NetBullet = { id: 0, pos: v3(), vel: v3(), bounces: 0, life: 0, ...NO_KIND };
/** Nearly all bullets fit into the short form: 20 bytes, with the place to 8 mm and the speed to 3 cm/s. The others keep the long one. */
const SHORT = { place: 125, speed: 32, life: 3000 }; // parts of a metre, of a m/s and of a second. The last one has to be exact for whole steps
const within = (p: V3, most: number): boolean => Math.abs(p.x) < most && Math.abs(p.y) < most && Math.abs(p.z) < most;
const fitsShort = (b: NetBullet): boolean => within(b.pos, 260) && within(b.vel, 1000) && b.bounces < 256 && b.life >= 0 && b.life < 21;
/** short: how the bullets of this kind are written. So a kind can be there twice. */
interface Group { short: boolean; kind: Kind }
const NO_GROUP: Group = { short: false, kind: NO_KIND };
const NO_TURN: Turn = { ...v3(), at: 0 };
/** 12 bytes, to a millionth, because the bullet still flies far with it. */
const turn = (io: Io, given: Turn | null): Turn | null => {
  const has = io.u8(Number(!!given)), t = given ?? NO_TURN, fine = (x: number): number => io.mm(x * 1000) / 1000;
  return has ? { x: fine(t.x), y: fine(t.y), z: fine(t.z), at: io.mm(t.at * 10) / 10 } : null;
};
function bullets(io: Io, all: NetBullet[]): NetBullet[] {
  const found: Group[] = [], index: number[] = [];
  let k = 0, at = 0;
  for (const b of all) {
    const short = fitsShort(b), same = (g: Group): boolean => g.short === short && alike(g.kind, b);
    // Most are of the same kind as the one before.
    if (!found[k] || !same(found[k])) k = found.findIndex(same);
    if (k < 0) k = found.push({ short, kind: b }) - 1;
    index.push(k);
  }
  const groups = io.list(found, NO_GROUP, MAX_BULLETS, ({ short, kind: k }) => ({
    short: !!io.u8(Number(short)),
    kind: {
      owner: io.u8(k.owner), by: io.u8(k.by), child: !!io.u8(Number(k.child)), look: io.u8(k.look), damage: io.f32(k.damage), size: io.f32(k.size),
      homing: io.f32(k.homing), blast: io.f32(k.blast), pierce: io.u16(k.pierce), skip: io.u8(k.skip + 1) - 1, back: io.u8(k.back), mode: io.u8(k.mode), thrown: io.u16(k.thrown), turn: turn(io, k.turn),
    },
  })), few = groups.length < 256;
  return io.list(all, NO_BULLET, MAX_BULLETS, (b) => {
    const g = index[at++] ?? 0, { short, kind } = groups[few ? io.u8(g) : io.u16(g)] ?? NO_GROUP, id = io.u32(b.id);
    return short ? { ...kind, id, bounces: io.u8(b.bounces), life: io.u16(Math.round(b.life * SHORT.life)) / SHORT.life, pos: shortPoint(io, b.pos, SHORT.place), vel: shortPoint(io, b.vel, SHORT.speed) }
      : { ...kind, id, bounces: io.u16(b.bounces), life: io.mm(b.life * 10) / 10, pos: point(io, b.pos), vel: point(io, b.vel) };
  });
}

const NO_PICK: CardPick = { id: 0, offer: [], box: [], fallback: 0, chosen: null };
const state = (io: Io, s: MatchState): MatchState => ({
  phase: PHASES[io.u8(PHASES.indexOf(s.phase))], phaseT: io.f64(s.phaseT), clock: io.u32(s.clock),
  fight: io.u32(s.fight), arenaIndex: io.u8(s.arenaIndex), winner: orNull(io, s.winner), opened: io.u8(s.opened),
  score: io.list(s.score, 0, 8, (x) => io.u16(x)), fights: io.list(s.fights, 0, 8, (x) => io.u8(x)),
  picks: io.list(s.picks, NO_PICK, 2 * TEAM_SIZE, (p) => ({ id: io.u8(p.id), offer: cards(io, p.offer), box: cards(io, p.box), fallback: io.u8(p.fallback), chosen: orNull(io, p.chosen) })),
  panes: io.list(s.panes, [0, 0], 255, ([i, hp]) => [io.u8(i), io.f32(hp)]),
  players: io.list(s.players, NO_PLAYER, 2 * TEAM_SIZE, (p) => player(io, p)),
  bullets: bullets(io, s.bullets),
});
const NO_STATE: MatchState = {
  score: [], fights: [], phase: 'countdown', phaseT: 0, clock: 0, fight: 0, arenaIndex: 0, winner: null, opened: 0, picks: [], panes: [], players: [], bullets: [],
};

const EVENTS = Object.keys(ONLY_HOST) as GameEvent['type'][];
const NO_EVENT = {
  type: 'go', id: 0, by: null as number | null, owner: 0, pos: v3(), dir: v3(), n: v3(), damage: 0, size: 0, radius: 0, direct: false, saved: false, key: '', i: 0, broken: false, card: CARD_IDS[0], look: 0, to: v3(),
};
function event(io: Io, given: GameEvent): GameEvent {
  const e = { ...NO_EVENT, ...given }, type = EVENTS[io.u8(EVENTS.indexOf(given.type))];
  const key = (): string => io.text(e.key), id = (): number => io.u8(e.id), owner = (): number => io.u8(e.owner), pos = (): V3 => point(io, e.pos);
  switch (type) {
    case 'shoot': return { type, id: id(), pos: pos(), dir: direction(io, e.dir), look: io.u8(e.look), key: key() };
    case 'reflect': return { type, id: id(), pos: pos(), key: key() };
    case 'effect': return { type, id: id(), card: CARD_IDS[io.u8(CARD_IDS.indexOf(e.card))] as Family, pos: pos(), to: point(io, e.to) };
    case 'jump': case 'doubleJump': case 'land': case 'block': case 'reload': case 'reloaded': case 'pad': return { type, id: id(), pos: pos() };
    case 'bump': return { type, id: id(), pos: pos(), n: direction(io, e.n) };
    case 'hit': return { type, id: id(), by: orNull(io, e.by), pos: pos(), dir: direction(io, e.dir), damage: io.f32(e.damage) };
    case 'impact': case 'bounce': return { type, owner: owner(), pos: pos(), n: direction(io, e.n), size: io.f32(e.size), key: key() };
    case 'explode': return { type, owner: owner(), pos: pos(), radius: io.f32(e.radius), direct: !!io.u8(Number(e.direct)), key: key() };
    case 'fallBounce': return { type, id: id(), pos: pos(), saved: !!io.u8(Number(e.saved)) };
    case 'death': return { type, id: id(), by: orNull(io, e.by), pos: pos() };
    case 'glass': return { type, i: io.u8(e.i), pos: pos(), broken: !!io.u8(Number(e.broken)) };
    case 'picked': return { type, id: id(), card: CARD_IDS[io.u8(CARD_IDS.indexOf(e.card))] };
    case 'fightStart': case 'go': case 'fightOver': case 'matchOver': return { type };
    default: throw new RangeError(`unknown event ${type satisfies never}`);
  }
}

const head = (io: Io, m: StateMsg): Omit<StateMsg, 's'> => ({
  t: 'st', g: io.u32(m.g), n: io.u32(m.n), ack: io.u32(m.ack), e: io.list(m.e, { type: 'go' }, MOST_EVENTS, (e) => event(io, e)),
});

const out = new Writer();
let packed: { s: MatchState; bytes: Uint8Array } | null = null; // the last one, because all guests get the same state

/** What goes through the connection for a message. */
export function encode(m: object): string | Uint8Array<ArrayBuffer> {
  if (!('t' in m) || m.t !== 'st') return JSON.stringify(m);
  const msg = m as StateMsg;
  if (packed?.s !== msg.s) {
    state(out, msg.s);
    packed = { s: msg.s, bytes: out.done() };
  }
  head(out, msg);
  out.add(packed.bytes);
  return out.done();
}

/** Null for anything that is not a message. The content still has to be checked. */
export function decode(raw: unknown): Message | null {
  try {
    if (raw instanceof ArrayBuffer) {
      const io = new Reader(raw);
      return { ...head(io, { t: 'st', g: 0, n: 0, ack: 0, e: [], s: NO_STATE }), s: state(io, NO_STATE) };
    }
    const m = typeof raw === 'string' ? JSON.parse(raw) as Message | null : null;
    return m && typeof m.t === 'string' && m.t !== 'st' ? m : null; // states only come packed
  } catch { return null; }
}
