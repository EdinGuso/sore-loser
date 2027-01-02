// One match of a host with guests, all played by bots, over simulated connections with delay, jitter and late messages.
import { Bot } from '../../src/sim/bots/bot.ts';
import { CARD_IDS } from '../../src/sim/cards/cards.ts';
import type { CardId } from '../../src/sim/cards/cards.ts';
import { DT, ROUND } from '../../src/sim/config.ts';
import { dist } from '../../src/sim/math.ts';
import { Match } from '../../src/sim/match/match.ts';
import type { GameEvent, MatchState } from '../../src/sim/match/match.ts';
import type { Rules } from '../../src/sim/rules.ts';
import { GuestSync, HostSync } from '../../src/sim/online/sync.ts';
import type { InputMsg, StateMsg } from '../../src/sim/online/sync.ts';
import { decode, encode } from '../../src/sim/online/wire.ts';

Object.assign(ROUND, { intro: 0.5, reveal: 0.8, revealMore: 0 }); // nothing happens in them, and a check has to be quick
type Wire = { at: number; data: string | ArrayBuffer }[];

/** What comes once for everybody: what only the host decides, and the start. Of the others, for example blocks, guests show their own guess. */
export const TOLD = ['hit', 'death', 'glass', 'effect', 'picked', 'fightStart', 'go', 'fightOver', 'matchOver'] as const;
const count = (all: Record<string, number>, events: GameEvent[]): void => { for (const e of events) all[e.type] = (all[e.type] ?? 0) + 1; };

/** What is measured on the screen of one guest. */
export interface Seen { own: number[]; foe: number[]; ahead: number[]; twice: number; unseen: number; shots: number; usedByHost: number; picks: number }

/**
 * The guests are the players from 1 on, one for each entry of rtts (ping in seconds). Bots play the rest at the host.
 * stall: the messages of all guests are held back for 250 ms every 20 seconds. cards: how many random ones everybody
 * starts with. crazy: what the first guest and one opponent have in their place.
 */
export function run(rules: Rules, rtts: number[], late: number, seed: number, stall = false, cards = 0, crazy: CardId[] = []) {
  const host = new Match(rules, seed), bots = rules.teams.map((_, i) => new Bot(seed * 10 + i));
  let now = 0, rs = seed * 7919, bytes = 0, biggest = 0, i = 0, guestTime = 0;
  const told: Record<string, number> = {};
  const arenas = new Set<string>();
  const rnd = () => ((rs = (rs * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  // A lost message on the real channel is sent again, so it arrives late instead of never.
  const send = (to: Wire, rtt: number, m: object): number => {
    const data = encode(m);
    to.push({ at: now + rtt / 2 + rnd() * 0.015 + (rnd() < late ? rtt + 0.05 : 0), data: typeof data === 'string' ? data : data.buffer });
    return typeof data === 'string' ? data.length : data.byteLength;
  };
  const arrive = (from: Wire, held: boolean, take: (m: Record<string, unknown>) => void): void => {
    for (let k = from.length - 1; k >= 0; k--) if (from[k].at <= now && !held) take(decode(from.splice(k, 1)[0].data)!);
  };
  if (cards) {
    const start = host.save();
    for (const p of start.players) p.cards = Array.from({ length: cards }, () => CARD_IDS[Math.floor(rnd() * CARD_IDS.length)]);
    if (crazy.length) for (const i of [1, rules.teams.findIndex((t) => t !== rules.teams[1])]) start.players[i].cards = [...crazy];
    host.load(start);
    for (const p of host.players) Object.assign(p, { hp: p.stats.maxHp, ammo: p.stats.ammo });
  }
  const guests = rtts.map((rtt, k) => {
    const id = k + 1, match = new Match(rules, seed + id), hs = new HostSync(1), gs = new GuestSync(1, id, rules.teams.length);
    match.predict = true;
    match.events = [];
    const seen: Seen = { own: [], foe: [], ahead: [], twice: 0, unseen: 0, shots: 0, usedByHost: 0, picks: 0 };
    return { id, rtt, match, hs, gs, seen, up: [] as Wire, down: [] as Wire, keys: new Set<string>(), used: new Set<string>(), late: new Set<string>(), told: {} as Record<string, number>, picked: 0 };
  });
  const show = (g: (typeof guests)[0], list: GameEvent[]): void => {
    count(g.told, list);
    for (const e of list) {
      if (e.type !== 'shoot' || e.id !== g.id) continue;
      const key = `${g.match.fight} ${e.key}`; // the numbers of shots that came too late are used again in the next fight
      if (g.keys.has(key)) g.seen.twice++;
      g.keys.add(key);
      if (host.phase !== 'fight' || !host.players[g.id].alive) g.late.add(key);
    }
  };
  let rest = 30; // steps after the end, for what is still on its way or waits to be shown
  for (; host.phase !== 'matchOver' || guests.some((g) => g.match.phase !== 'matchOver') || rest-- > 0; i++) {
    if (i > 60 * 60 * 20) throw new Error(`no end: rtts ${rtts} seed ${seed} host ${host.phase}`);
    now += DT;
    for (const g of guests) {
      arrive(g.up, stall && now % 20 < 0.25, (m) => {
        if (m.t !== 'pick') g.hs.receive(m as unknown as InputMsg);
        else if (m.fight === host.fight && host.pick(g.id, m.i as number)) g.seen.picks++;
      });
      arrive(g.down, false, (m) => g.gs.receive(m as unknown as StateMsg));
    }
    if (host.phase !== 'matchOver') {
      for (const p of host.phase === 'pick' ? host.picks : []) {
        const c = p.chosen === null && !guests[p.id - 1] ? bots[p.id].pick(host) : null;
        if (c !== null) host.pick(p.id, c);
      }
      host.step(bots.map((b, id) => guests[id - 1]?.hs.next(host) ?? b.think(host, id)));
      const events = host.events;
      arenas.add(host.arena.name);
      host.events = [];
      count(told, events);
      for (const e of events) {
        if (e.type === 'shoot') guests[e.id - 1]?.used.add(`${host.fight} ${e.key}`);
        // What a guest fires until it hears that it is out, or that the fight is over, cannot count.
        for (const g of guests) if (e.type === 'fightOver' || (e.type === 'death' && e.id === g.id)) for (const k of g.keys) if (!g.used.has(k)) g.late.add(k);
      }
      let state: MatchState | null = null;
      for (const g of guests) {
        const m = g.hs.after(() => state ??= host.save(), events);
        if (m) { const n = send(g.down, g.rtt, m); bytes += n; biggest = Math.max(biggest, n); }
      }
    }
    for (const g of guests) {
      const { match, gs, id, seen } = g, before = match.players.map((p) => ({ ...p.pos })), fight = match.fight, wasFight = match.phase === 'fight';
      const t = performance.now();
      show(g, gs.apply(match, DT));
      guestTime += performance.now() - t;
      if (wasFight && match.phase === 'fight' && fight === match.fight) {
        for (const p of match.players) if (p.alive) (p.id === id ? seen.own : seen.foe).push(dist(before[p.id], p.pos));
      }
      seen.ahead.push(gs.ahead);
      if (match.phase === 'pick' && match.phaseT > 1 && g.picked !== match.fight && match.picks.some((p) => p.id === id)) {
        g.picked = match.fight;
        send(g.up, g.rtt, { t: 'pick', i: 1, fight: match.fight });
      }
      const cmd = bots[id].think(match, id), t2 = performance.now(), o = gs.step(match, cmd);
      guestTime += performance.now() - t2;
      show(g, o.events);
      if (o.msg) send(g.up, g.rtt, o.msg);
    }
  }
  for (const { match, told: heard, id, keys, used, late, seen } of guests) {
    seen.shots = [...keys].filter((k) => used.has(k) || !late.has(k)).length;
    seen.usedByHost = used.size;
    seen.unseen = [...used].filter((k) => !keys.has(k)).length;
    if (match.score.join() !== host.score.join()) throw new Error(`the score of guest ${id} differs`);
    for (const type of TOLD) if (heard[type] !== told[type]) throw new Error(`guest ${id} was told of ${heard[type] ?? 0} events "${type}", the host had ${told[type] ?? 0}`);
    if (match.players.some((p, k) => p.cards.join() !== host.players[k].cards.join())) throw new Error(`the cards of guest ${id} differ`);
  }
  return { arenas, guests: guests.map((g) => g.seen), bytes, biggest, told, seconds: i * DT, score: host.score, guestStep: guestTime / i / guests.length };
}
