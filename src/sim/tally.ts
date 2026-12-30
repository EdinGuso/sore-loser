import type { GameEvent, Match } from './match.ts';

/** What one player did in a match. Counted beside the rules, where the match runs, and sent to the guests at its end. */
export interface Row { damage: number; taken: number; outs: number; shots: number; hits: number; falls: number; reflects: number; clutch: number }
const NOTHING: Row = { damage: 0, taken: 0, outs: 0, shots: 0, hits: 0, falls: 0, reflects: 0, clutch: 0 };

export class Tally {
  readonly rows: Row[];
  /** The bullets of this fight that have hit. */
  private landed = new Set<number>();

  constructor(players: number) { this.rows = Array.from({ length: players }, () => ({ ...NOTHING })); }

  /** Call after every step with what happened in it. */
  add(m: Match, events: GameEvent[]): void {
    const { rows } = this, foes = (a: number | null, b: number): a is number => a !== null && m.players[a].team !== m.players[b].team;
    for (const e of events) {
      if (e.type === 'fightStart') this.landed.clear();
      else if (e.type === 'shoot') { const { pellets, echo } = m.players[e.id].stats; rows[e.id].shots += echo ? 2 * pellets : pellets; }
      else if (e.type === 'fallBounce') rows[e.id].falls++;
      else if (e.type === 'reflect') rows[e.id].reflects++;
      else if (e.type === 'hit') {
        rows[e.id].taken += e.damage;
        if (!foes(e.by, e.id)) continue;
        rows[e.by].damage += e.damage;
        // Fire, helpers and blocked bullets are no shots of theirs. A bullet counts once, also when it goes through somebody or its blast reaches several.
        if (e.shot === undefined || this.landed.has(e.shot)) continue;
        this.landed.add(e.shot);
        rows[e.by].hits++;
      } else if (e.type === 'death' && foes(e.by, e.id)) rows[e.by].outs++;
      else if (e.type === 'fightOver' && m.winner !== null) {
        const team = m.players.filter((p) => p.team === m.winner), up = team.filter((p) => p.alive);
        if (team.length > 1 && up.length === 1) rows[up[0].id].clutch++;
      }
    }
  }
}

/** For rows from the network. */
export function cleanRows(x: unknown, players: number): Row[] {
  const list = Array.isArray(x) ? x as Partial<Record<keyof Row, unknown>>[] : [];
  return Array.from({ length: players }, (_, i) => Object.fromEntries(Object.keys(NOTHING).map((k) => {
    const v = list[i]?.[k as keyof Row];
    return [k, typeof v === 'number' && v > 0 && v < 1e9 ? v : 0];
  })) as unknown as Row);
}

/** Share of the fired bullets that hit, directly or with their blast. Rows from the network can claim more than all. */
export const hitRate = (r: Row): number => (r.shots ? Math.min(1, r.hits / r.shots) : 0);

export interface Award { title: string; id: number; text: string }

/** Up to three awards, at most one per player. The first ones in the list win, the last one always goes to the most cards. */
export function awards(rows: Row[], cards: number[]): Award[] {
  const n = (x: number, one: string): string => `${Math.round(x)} ${one}${Math.round(x) === 1 ? '' : 's'}`;
  const all: [string, (r: Row, id: number) => number, number, (x: number) => string][] = [
    ['Return to Sender', (r) => r.reflects, 5, (x) => `${n(x, 'bullet')} sent back`],
    ['Last One Standing', (r) => r.clutch, 2, (x) => `${n(x, 'fight')} won as the last of the team`],
    ["Gravity's Friend", (r) => r.falls, 4, (x) => `fell off ${n(x, 'time')}`],
    ['Sharp Eye', (r) => (r.shots >= 30 ? hitRate(r) : 0), 0.35, (x) => `${Math.round(x * 100)}% of all shots hit`],
    ['Bullet Rain', (r) => r.shots, 150, (x) => `${n(x, 'bullet')} fired`],
    ['Sponge', (r) => r.taken, 500, (x) => `took ${Math.round(x)} damage`],
  ];
  const won: Award[] = [], most = rows.length > 2 ? 3 : 2;
  const give = (title: string, value: (r: Row, id: number) => number, least: number, text: (x: number) => string): void => {
    let best = -1, top = 0;
    rows.forEach((r, id) => { const v = value(r, id); if (v >= least && v > top && !won.some((a) => a.id === id)) { top = v; best = id; } });
    if (best >= 0) won.push({ title, id: best, text: text(top) });
  };
  for (const [title, value, least, text] of all) if (won.length < most - 1) give(title, value, least, text);
  give('Sore Loser', (_, id) => cards[id], 1, (x) => `most cards: ${x}`);
  return won;
}
