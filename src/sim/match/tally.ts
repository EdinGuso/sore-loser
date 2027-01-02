import type { GameEvent, Match } from './match.ts';
import type { Rules } from '../rules.ts';

/**
 * What one player did in a match. Counted beside the rules, where the match runs, and sent to the guests at its end.
 * own: damage to oneself, punch: the strongest hit on an opponent, bot: 1 when a bot sits there at the end.
 */
export interface Row { damage: number; taken: number; outs: number; shots: number; hits: number; falls: number; reflects: number; clutch: number; own: number; punch: number; bot: number }
const NOTHING: Row = { damage: 0, taken: 0, outs: 0, shots: 0, hits: 0, falls: 0, reflects: 0, clutch: 0, own: 0, punch: 0, bot: 0 };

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
        if (e.by === e.id) rows[e.id].own += cost;
        if (!foes(e.by, e.id)) continue;
        rows[e.by].damage += cost;
        // Long matches reach billions. More digits have no room on the paper of the award, and cleanRows would refuse them at a guest.
        rows[e.by].punch = Math.min(99999, Math.max(rows[e.by].punch, e.damage));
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

export type AwardTitle = 'Return to Sender' | 'Last One Standing' | "Gravity's Friend" | 'Sharp Eye' | 'Bullet Rain' | 'Sponge' | 'Own Goal' | 'One Punch' | 'Pacifist' | 'Sore Loser';
/** value: the number that has won it. Its sentence is in src/view/menus/end.ts. */
interface Award { title: AwardTitle; id: number; value: number }
/** The middle of many matches, and what the best player of about one match in ten reaches. Smaller is rarer where the second number is the smaller one. */
type Normal = [number, number];

/**
 * Up to three awards, at most one per player. Sore Loser comes first: the most damage in the team that lost, in a duel only with more than the winner.
 * Then those that are the furthest above what is normal, one in a duel and two in teams. Only whoever has the most of something can win it, a tie goes to
 * whoever did more damage, and then to the lowest number. Everybody works this out alone, so no luck in here.
 */
export function awards(rows: Row[], { teams, health, help }: Pick<Rules, 'teams' | 'health' | 'help'>, score: number[], fights: number): Award[] {
  const duel = rows.length === 2, rounds = score[0] + score[1], average = rows.reduce((sum, r) => sum + r.damage, 0) / rows.length;
  const first = (of: (r: Row, id: number) => number): number => rows.reduce((top, r, id) => ((of(r, id) - of(rows[top], top) || r.damage - rows[top].damage) > 0 ? id : top), 0);
  // With more health a fight is longer, and there is more to take. The smaller team also gets more as a help.
  const [few, many] = [0, 1].map((t) => teams.filter((x) => x === t).length).sort((a, b) => a - b), long = (fights * health) / 100;
  // What is counted, what it is divided by, what is normal for that in a duel and in teams, and when it is worth an award. Measured with bots and recordings of people.
  const all: [AwardTitle, (r: Row) => number, number, Normal, Normal, (r: Row) => boolean][] = [
    ['Return to Sender', (r) => r.reflects, long, [3, 7.5], [7.5, 13], (r) => r.reflects >= 5],
    ['Last One Standing', (r) => r.clutch, fights, [0, 1], [0.19, 0.25], (r) => r.clutch >= 2],
    ["Gravity's Friend", (r) => r.falls, long, [0.2, 1], [0.5, 1.4], (r) => r.falls >= 4],
    ['Sharp Eye', (r) => (r.shots >= 30 ? hitRate(r) : 0), 1, [0.09, 0.2], [0.12, 0.24], (r) => r.shots >= 30 && hitRate(r) >= 0.1],
    ['Bullet Rain', (r) => r.shots, long, [30, 65], [55, 220], (r) => r.shots > 0],
    ['Sponge', (r) => r.taken, help ? (long * many) / few : long, [80, 97], [96, 112], (r) => r.taken > 0],
    ['Own Goal', (r) => r.own, long, [0, 4], [2, 16], (r) => r.own >= 100 && !r.bot],
    // With more cards every hit gets stronger, and every round brings cards. Without any everybody hits for 25.
    ['One Punch', (r) => r.punch, rounds, [6, 29], [17, 62], (r) => r.punch >= 50],
    ['Pacifist', (r) => r.damage, average, [0.85, 0.6], [0.6, 0.4], (r) => average >= 100 && r.damage < average / 3 && !r.bot],
  ];
  const sore = first((r, id) => (score[teams[id]] < score[1 - teams[id]] ? r.damage : -1));
  const won: Award[] = rows[sore].damage > (duel ? rows[1 - sore].damage : 0) ? [{ title: 'Sore Loser', id: sore, value: rows[sore].damage }] : [], most = won.length + (duel ? 1 : 2);
  const rest = all.flatMap(([title, value, each, inDuel, inTeams, enough]) => {
    const [middle, rare] = duel ? inDuel : inTeams, far = (r: Row): number => (value(r) / each - middle) / (rare - middle), id = first(far);
    return enough(rows[id]) ? [{ title, id, value: value(rows[id]), far: far(rows[id]) }] : [];
  }).sort((a, b) => b.far - a.far);
  // Whoever has one already blocks the next ones, or somebody with less would get them.
  for (const { far, ...a } of rest) if (won.length < most && !won.some((w) => w.id === a.id)) won.push(a);
  return won;
}
