import { CARD_IDS, CARDS, mostPellets, painless, statsFor, TIERS } from './cards.ts';
import type { CardId, Family, Tier } from './cards.ts';
import { clamp } from './math.ts';

/** Chance of each tier in percent, common to legendary. One line per step, see oddsStep. The last two need card luck. */
export const ODDS = [[55, 30, 11, 4], [48, 32, 14, 6], [41, 34, 17, 8], [34, 36, 20, 10], [24, 36, 25, 15], [16, 34, 30, 20]];
/**
 * behind: rounds of the leaders minus rounds of the picker's team. One behind is normal, more gives up to three steps.
 * luck: the host's choice, 0 to 2, gives two steps each.
 */
export const oddsStep = (behind: number, luck = 0): number => Math.min(ODDS.length - 1, clamp(behind - 1, 0, 3) + luck * 2);
/** After this many offers without an epic card or better, the next one has one. */
const DRY = 2;

const rank = (id: CardId): number => TIERS.indexOf(CARDS[id].tier);
const familyOf = (id: CardId): Family => CARDS[id].family;

/** Whether one more of this card does something for a player with these cards, and still costs what it says. No list per card, it compares the values. */
export function useful(own: CardId[], id: CardId): boolean {
  const c = CARDS[id], families = own.map(familyOf);
  if (families.filter((f) => f === c.family).length >= c.max) return false;
  if (families.some((f) => c.not.includes(f) || CARDS[f].not.includes(c.family))) return false;
  if (c.family === 'box') return true;
  const old = statsFor(own), after = statsFor([...own, id]), now = old[c.main], next = after[c.main];
  if (old.pellets * (1 + (c.more?.pellets ?? 0)) > mostPellets(after)) return false; // with fewer bullets than it says, it would only cost damage
  if (c.plus?.last && after.ammo < 2) return false; // no other bullet makes the last one stronger
  return Math.abs(next - now) >= 0.05 * Math.abs(now) && next !== now && !painless(c, old, after);
}

/** The best card of the opponents that is any use, for Plagiarism: highest tier, then the newest. Null without the card. */
export function copied(own: CardId[], foes: CardId[][]): CardId | null {
  if (!own.includes('copy')) return null;
  let best: CardId | null = null, top = -1;
  for (const cards of foes) {
    cards.forEach((id, i) => {
      const score = rank(id) * 10000 + i;
      if (score > top && familyOf(id) !== 'copy' && useful(own, id)) { best = id; top = score; }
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
 * tiers: the only ones to choose from as long as they last, empty for all.
 */
export function makeOffer(rng: Rng, own: CardId[], foes: CardId[][], behind: number, dry: number, luck = 0, tiers: Tier[] = []): Offer {
  const odds = ODDS[oddsStep(behind, luck)], offer: CardId[] = [], copyable = foes.flat().some((id) => rank(id) > 0 && id !== 'copy');
  const allowed = (t: Tier): boolean => !tiers.length || tiers.includes(t);
  const extra = copied(own, foes), fits = (id: CardId): boolean => !extra || !(CARDS[id].more?.pellets || CARDS[id].plus?.echo) || useful([...own, extra], id); // the copy of Plagiarism also takes room in a shot
  const some = CARD_IDS.filter((id) => useful(own, id) && fits(id) && (id !== 'copy' || copyable) && (id !== 'box' || allowed('common')));
  const good = some.filter((id) => allowed(CARDS[id].tier)), groups = own.map((id) => CARDS[id].group);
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
