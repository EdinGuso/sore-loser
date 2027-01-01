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
        const cost = e.cost ?? e.damage;
        rows[e.id].taken += cost;
        if (!foes(e.by, e.id)) continue;
        rows[e.by].damage += cost;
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

export type AwardTitle = 'Return to Sender' | 'Last One Standing' | "Gravity's Friend" | 'Sharp Eye' | 'Bullet Rain' | 'Sponge' | 'Sore Loser';
/** value: the number that has won it. Its sentence is in src/view/menus/end.ts. */
interface Award { title: AwardTitle; id: number; value: number }

/** Up to three awards, at most one per player. The last one always goes to the most cards, with a tie to somebody whose team has lost. Of the others the first ones in the list win. */
export function awards(rows: Row[], cards: number[], lost: boolean[]): Award[] {
  const top = Math.max(...cards), most = cards.flatMap((n, id) => (n === top ? [id] : [])), sore = most.find((id) => lost[id]) ?? most[0];
  const all: [AwardTitle, (r: Row) => number, number][] = [
    ['Return to Sender', (r) => r.reflects, 5],
    ['Last One Standing', (r) => r.clutch, 2],
    ["Gravity's Friend", (r) => r.falls, 4],
    ['Sharp Eye', (r) => (r.shots >= 30 ? hitRate(r) : 0), 0.1],
    ['Bullet Rain', (r) => r.shots, 150],
    ['Sponge', (r) => r.taken, 500],
  ];
  const won: Award[] = [];
  for (const [title, value, least] of all) {
    if (won.length >= (rows.length > 2 ? 2 : 1)) break;
    let best = -1, high = 0;
    rows.forEach((r, id) => { const v = value(r); if (v >= least && v > high && !(top && id === sore) && !won.some((a) => a.id === id)) { high = v; best = id; } });
    if (best >= 0) won.push({ title, id: best, value: high });
  }
  if (top) won.push({ title: 'Sore Loser', id: sore, value: top });
  return won;
}
