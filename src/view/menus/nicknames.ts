// The nicknames at the end of a match, made from the cards somebody has. Only for fun, and the same on every screen: no luck, nothing sent.
import { CARDS } from '../../sim/cards/cards.ts';
import type { CardId, Family, Group } from '../../sim/cards/cards.ts';
import type { Plain } from '../../words/words.ts';
import { pairsOf } from '../cards/pairs.ts';
import type { Pair } from '../cards/pairs.ts';
import { wornBy } from '../characters/looks/looks.ts';

/** Every pair and every group has one. A card gets its own only when it is a good one. */
const NICKNAMES: Record<Pair | Group, Plain> & Partial<Record<Family, Plain>> = {
  // ---------- Pairs ----------
  bees: 'Fired Beekeeper', popcorn: 'Popcorn Machine', planets: 'Retired Astronaut', line: 'Judge on Lunch Break', ice: 'Snowman in July', redMoon: 'Unpaid Werewolf', money: 'Toy Money Tycoon',
  dice: 'Casino Grandma', stones: 'Flying Fridge', ribbon: 'Marathon Deserter', ballet: 'Tiny Traffic Cop', holy: 'Holy Protractor', rocket: 'Jetpack Chicken', burning: 'Ghost With a Lawyer',
  // ---------- Cards ----------
  big: 'Meatball Cannon', rapid: 'Nervous Woodpecker', reload: 'Octopus Barista', mag: 'Hamster Cheeks', buck: 'Sneezing Elephant', sniper: 'Rude Optician', last: 'Last Slice Bandit', echo: 'Parrot on Repeat',
  bounce: 'Escaped Pinball', homing: 'GPS With a Grudge', boom: 'Fireworks Salesman', pierce: 'Drill Sergeant', orbs: 'Snail Postman', back: 'Homesick Boomerang', pack: 'Clown Car', cling: 'Runaway Glue Gun',
  vampire: 'Blood Bank Robber', chill: 'Penguin Landlord', knock: 'Library Bouncer', spicy: 'Heartburn Dragon',
  snack: 'Buffet Smuggler', brolly: 'Soaked Weatherman', parry: 'Kung Fu Waiter', swap: 'Seat Thief', pep: 'Overexcited Coach', change: 'Broken Cash Machine',
  shoes: 'Late for the Bus', jump: 'Airborne Omelette', stomp: 'Bouncing Bulldozer', recoil: 'Reversing Lorry', flyer: 'Lost Luggage', hang: 'Stuck Elevator', ram: 'Rhino in a Hurry',
  tank: 'Bouncy Castle', small: 'Angry Keychain', wrap: 'Fragile Parcel', nap: 'Mattress Tester',
  early: 'Rooster With a Watch', mood: 'Monday Morning', glass: 'Porcelain Boxer', coin: 'Coin-Operated Hero', retreat: 'Escaped Treadmill',
  sore: 'Table Flipper', one: 'One-Hit Wonder', angle: 'Angel on Probation', rush: 'Human Speed Bump', moon: 'Worst Boss Ever', cheque: 'Broke Millionaire', vacuum: 'Black Hole Butler', piano: 'Clumsy Piano Mover', sale: 'Captain Discount', copy: 'Sad Photocopier',
  // ---------- Groups, for all other cards ----------
  gun: 'Midnight Drummer', bullet: 'Gumball Machine', hit: 'Angry Dentist', block: 'Grumpy Doorman', move: 'Squirrel on Coffee', body: 'Sofa With Legs', risk: 'Stunt Accountant',
};
/** For people without cards. As many as there can be players, so that everybody gets one in every case. */
const PLAIN: Plain[] = ['Free Trial', 'Lost Tourist', 'Factory Settings', 'Plain Toast', 'Just Browsing', 'Hero in Pyjamas', 'Plus One', 'Tap Water'];

/** One for each hand of cards, no two the same: from a pair, or the card somebody has most of, or its group. Whoever comes later gets the next best. */
export function nicknames(hands: CardId[][]): Plain[] {
  const taken = new Set<Plain>();
  return hands.map((cards) => {
    const worn = wornBy(cards), most = [...worn.keys()].sort((a, b) => worn.get(b)!.level - worn.get(a)!.level);
    const mine = [...[...pairsOf(worn), ...most.flatMap((f) => [f, CARDS[f].group])].map((key) => NICKNAMES[key]), ...PLAIN].find((x) => x && !taken.has(x))!;
    taken.add(mine);
    return mine;
  });
}
