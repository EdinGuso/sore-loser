import { CARD_IDS, CARDS, mostPellets, painless, statsFor, TIERS } from './cards.ts';
import type { CardId, Family, Stats, Tier } from './cards.ts';
import { clamp } from '../math.ts';

/** Chance of each tier in percent, common to legendary. One line per step, see oddsStep. The last two need better cards as an option. */
export const ODDS = [[55, 30, 11, 4], [48, 32, 14, 6], [41, 34, 17, 8], [34, 36, 20, 10], [24, 36, 25, 15], [16, 34, 30, 20]];
/**
 * How good the cards are, chosen by the host: the tiers that are offered, and how many steps better the chances are.
 * Simple, no yellow, normal, better, the best.
 */
const QUALITY: { tiers: readonly Tier[]; steps: number }[] = [
  { tiers: ['common'], steps: 0 }, { tiers: ['common', 'rare', 'epic'], steps: 0 }, { tiers: TIERS, steps: 0 }, { tiers: TIERS, steps: 4 }, { tiers: ['epic', 'legendary'], steps: 4 },
];
/** behind: rounds of the leaders minus rounds of the picker's team. One behind is normal, more gives up to three steps. */
export const oddsStep = (behind: number, more = 0): number => Math.min(ODDS.length - 1, clamp(behind - 1, 0, 3) + more);
/** After this many offers without an epic card or better, the next one has one. */
const DRY = 2;

const rank = (id: CardId): number => TIERS.indexOf(CARDS[id].tier);
const familyOf = (id: CardId): Family => CARDS[id].family;

/** have: it is only switched on, and is already. room: no more bullets fit into one shot. little: the value that it is for hardly changes any more. free: it would still give a lot, but something that it costs is at the limit. */
export type Why = 'have' | 'room' | 'little' | 'free';
/** Why one more of this card is nothing for a player with these cards. null: it does something, and still costs what it says. No list per card, it compares the values. */
export function whyNot(own: CardId[], id: CardId, old = statsFor(own)): Why | null {
  const c = CARDS[id], families = own.map(familyOf);
  if (families.filter((f) => f === c.family).length >= c.max) return 'have';
  if (families.some((f) => c.not.includes(f) || CARDS[f].not.includes(c.family))) return 'have'; // shortcut: no two cards exclude each other today, the first two that do need a reason of their own
  if (c.family === 'box') return null;
  const after = statsFor([...own, id]);
  // With One and Done, more bullets mean more damage.
  const main = after.one && c.main === 'ammo' ? 'damage' : c.main, now = old[main], next = after[main];
  if (old.pellets * (1 + (c.more?.pellets ?? 0)) > mostPellets(after)) return 'room'; // with fewer bullets than it says, it would only cost damage
  if (Math.abs(next - now) < 0.05 * Math.abs(now) || next === now) return 'little';
  return painless(c, old, after) ? 'free' : null;
}
export const useful = (own: CardId[], id: CardId, old?: Stats): boolean => !whyNot(own, id, old);

/** Values that count for each other, see `statsFor` and `atLimit`. */
const TIED: Partial<Record<string, string[]>> = { one: ['ammo', 'damage', 'reload', 'rate'], last: ['ammo', 'damage', 'bulletSize'], echo: ['pellets'], blockTime: ['blockCooldown'] };
const valuesOf = (id: CardId): string[] => { const { plus, more, less } = CARDS[id]; return Object.keys({ ...plus, ...more, ...less }).flatMap((k) => [k, ...(TIED[k] ?? [])]); };
/**
 * A card that no match could have given together with the others, and why. Null when there is an order in which each one does something at its turn.
 * It only looks for an order among cards that share a value, or a few more cards would make it take half a second.
 */
export function misfit(cards: CardId[]): { id: CardId; why: Why } | null {
  const kinds = [...new Set(cards)], done = new Set<CardId>();
  let left = 20_000; // shortcut: with very many cards it gives up and says nothing, which takes about 40 ms
  for (const kind of kinds) {
    if (done.has(kind)) continue;
    const near = new Set([kind]), seen = new Set<string>();
    for (const a of near) for (const b of kinds) if (valuesOf(a).some((v) => valuesOf(b).includes(v))) near.add(b); // goes on with those that it adds
    near.forEach((id) => done.add(id));
    let most = -1, odd: { id: CardId; why: Why } | null = null;
    const fits = (own: CardId[], rest: CardId[]): boolean => {
      const key = [...own].sort().join(), old = statsFor(own);
      if (seen.has(key)) return false;
      seen.add(key);
      for (const id of new Set(rest)) {
        if ((left -= own.length + 1) < 0) return true;
        const why = whyNot(own, id, old);
        if (why && own.length > most) { most = own.length; odd = { id, why }; }
        if (!why && fits([...own, id], rest.filter((_, i) => i !== rest.indexOf(id)))) return true;
      }
      return !rest.length;
    };
    if (!fits([], cards.filter((id) => near.has(id)))) return odd;
  }
  return null;
}

/** The best card of the opponents that is any use, for Plagiarism: highest tier, then the newest. Null without the card. */
export function copied(own: CardId[], foes: CardId[][]): CardId | null {
  if (!own.includes('copy')) return null;
  const old = statsFor(own), tried = new Map<CardId, boolean>(); // each kind is tried only once, long matches have hundreds of cards
  const fits = (id: CardId): boolean => { if (!tried.has(id)) tried.set(id, useful(own, id, old)); return tried.get(id)!; };
  let best: CardId | null = null, top = -1;
  for (const cards of foes) {
    cards.forEach((id, i) => {
      const score = rank(id) * 10000 + i;
      if (score > top && familyOf(id) !== 'copy' && fits(id)) { best = id; top = score; }
    });
  }
  return best;
}

type Rng = () => number;
const oneOf = <T>(rng: Rng, list: T[]): T => list[Math.floor(rng() * list.length)];

/** A card of this tier, otherwise of the next lower one, otherwise of the next higher one. */
function ofTier(rng: Rng, pool: CardId[], tier: number): CardId {
  const order = [...TIERS.keys()].sort((a, b) => (a <= tier ? tier - a : 10 + a) - (b <= tier ? tier - b : 10 + b));
  for (const t of order) {
    const found = pool.filter((id) => rank(id) === t);
    if (found.length) return oneOf(rng, found);
  }
  throw new Error('no cards');
}

/** box: what is inside if a Mystery Box is taken. dry: offers in a row without an epic card, this one included. */
export interface Offer { offer: CardId[]; box: CardId[]; dry: number }

/**
 * Three different cards for one player, the best one last. Everything random is drawn here, so the clicks change nothing.
 * quality: the host's choice. Its tiers are the only ones to choose from as long as they last.
 */
export function makeOffer(rng: Rng, own: CardId[], foes: CardId[][], behind: number, dry: number, quality = 2): Offer {
  const { tiers, steps } = QUALITY[quality], odds = ODDS[oddsStep(behind, steps)], offer: CardId[] = [], copyable = foes.flat().some((id) => rank(id) > 0 && id !== 'copy'), now = statsFor(own);
  const extra = copied(own, foes), fits = (id: CardId): boolean => !extra || !(CARDS[id].more?.pellets || CARDS[id].plus?.echo) || useful([...own, extra], id); // the copy of Plagiarism also takes room in a shot
  const some = CARD_IDS.filter((id) => useful(own, id, now) && fits(id) && (id !== 'copy' || copyable) && (id !== 'box' || tiers.includes('common')));
  const good = some.filter((id) => tiers.includes(CARDS[id].tier)), groups = own.map((id) => CARDS[id].group);
  const unlike = (list: CardId[]): CardId[] => list.filter((id) => !offer.some((o) => familyOf(o) === familyOf(id)));
  const roll = (from: number): number => {
    let r = rng() * odds.slice(from).reduce((a, b) => a + b, 0);
    for (let t = from; t < 3; t++) if ((r -= odds[t]) < 0) return t;
    return 3;
  };
  for (let i = 0; i < 3; i++) {
    let pool = unlike(good);
    if (i === 2 && rng() < 0.5) { // one card leans towards what the player already has
      const same = pool.filter((id) => groups.includes(CARDS[id].group));
      if (same.length) pool = same;
    }
    if (!pool.length) pool = unlike(some);
    // After very many rounds everything can be at its limit. Then a card is offered although it adds little.
    if (!pool.length) pool = unlike(CARD_IDS.filter((id) => !['box', 'copy'].includes(id)));
    offer.push(ofTier(rng, pool, roll(i === 2 && dry >= DRY && offer.every((id) => rank(id) < 2) ? 2 : 0)));
  }
  const box: CardId[] = [];
  if (offer.includes('box')) {
    const commons = CARD_IDS.filter((id) => rank(id) === 0);
    for (let i = 0; i < 2; i++) {
      const pool = commons.filter((id) => useful([...own, ...box], id));
      box.push(oneOf(rng, pool.length ? pool : commons));
    }
  }
  offer.sort((a, b) => rank(a) - rank(b));
  return { offer, box, dry: offer.some((id) => rank(id) >= 2) ? 0 : dry + 1 };
}
