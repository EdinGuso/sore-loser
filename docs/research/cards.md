# Cards

## Damage that grows with a shot (0.17.0)

`node scripts/checks/balance.ts "<build>,<card>" "<build>"`, 900 fights one against one for each number, +-3.3 points, on 2026-12-29: how often a build with the card wins against the same build without it.
Strong shots: two rare Big Shots and Glass Jaw. Scatterbrain: epic and rare. One and Done: with Glass Jaw. Late mix: eight rare cards. Big magazine: two rare Deep Pockets.

| Card | No other cards | Strong shots | Scatterbrain | One and Done | Late mix | Big magazine |
| --- | --- | --- | --- | --- | --- | --- |
| Unpaid Intern | 66.9% | 58.7% | 62.4% | 64.0% | 58.3% | 67.8% |
| Special Delivery | 60.7% | 54.9% | 56.3% | 57.9% | 55.0% | 59.2% |
| Excuse Me | 55.3% | 53.0% | 60.8% | 56.5% | 54.6% | 60.4% |
| Do Not Disturb | 52.5% | 49.1% | 53.4% | 61.2% | 52.2% | 57.5% |
| Heavy Landing | 54.6% | 52.3% | 57.8% | 56.8% | 51.9% | 55.7% |
| Vacuum Cleaner | 64.4% | 54.1% | 52.9% | not possible | 55.1% | 68.0% |

- Before, Unpaid Intern won 61% without other cards, Special Delivery 50% with strong shots, and Vacuum Cleaner 63% without other cards and 52% with a big magazine.
- These numbers replace the ones for the same cards in the table of "The 16 cards from 60 to 75" below, which is older.
- **Vacuum Cleaner counts the whole shot (0.23.0):** the same command and number of fights in all arenas of 0.20.0, before and after. The burst counted one bullet before.

  | Added to | Before | After |
  | --- | --- | --- |
  | No other cards | 62.4% | 62.4% |
  | One rare Scatterbrain | 55.8% | 60.4% |
  | Two epic Scatterbrains | 53.3% | 55.2% |
  | Epic and rare Scatterbrain | not measured | 56.3% |

## Two legendary cards (0.26.0)

One of the players has the card and three random ones, the others four random ones, equal bots, at least 2088 fights for each number. Special Delivery above and below in this file is the older card, a piano every 4 seconds.

| Card | One against one, weak / normal / strong bots | 2 against 2, weak / normal bots | Draws |
| --- | --- | --- | --- |
| Sore Loser | 67.8% / 67.5% / 73.5% | 63.1% / 64.1% | 0.1 to 0.9% |
| Special Delivery | 64.1% / 61.7% / 63.2% | 65.2% / 63.1% | up to 0.2% |

- The new piano hits 66 to 79% of the time, and bots block 23 to 32%. The old one hit 10%. It hangs 6 m above the head for 0.65 s, then it falls in the open for about 0.1 s. The enemy is out before it falls 3 to 14% of the time.
- Tried before, with the same seeds: falling at once from 15 m won 62.2% (normal bots), 65.2% (strong bots) and 64.3% (2 against 2, normal bots). Hanging at 15 m for 0.5 s won 60.4%, 61.8% and 61.2%, but there it was above the screen of both players.
- When a press of block sends it back, in seconds after it appears on the screen of the player below, who stands still in the open. Below a roof of 3 m the end is 0.08 s earlier.

  | Player below | Seen | A press works |
  | --- | --- | --- |
  | Host | 0.70 s | 0.33 to 0.73 s |
  | Guest, 100 ms there and back | 0.63 s | 0.23 to 0.63 s |
  | Guest, 167 ms | 0.57 s | 0.17 to 0.57 s |
  | Guest, 300 ms | 0.43 s | 0.03 to 0.43 s |

- Sore Loser without its +25% damage won 62% one against one in the trial.

## The 16 cards from 60 to 75

One copy against no cards, 1,800 fights between normal bots in 13 arenas, +-2.4 points (`node scripts/checks/balance.ts <card>`). 50% means that a card
changes nothing. The design expects 50 to 62% for a common card, 51 to 68% rare, 54 to 74% epic and 55 to 76% legendary.

| Card | Tier | What it does | Wins |
| --- | --- | --- | --- |
| Hang Time | common | Shooting in the air: fall at most 4 m/s. +12% jump height, +10% damage | 52.4% |
| Early Bird | common | First 6 s of a fight: +40% damage, +20% speed | 54.5% |
| Loyalty Card | common | A hit puts 1 bullet back. +10% damage | 51.4% |
| Do Not Disturb | rare | A block throws enemies within 5 m away and costs them 12 health, unless they block too. -20% block cooldown | 51.2% |
| Spicy Rounds | rare | A hit burns for 50% more damage over 3 s. A block puts it out | 52.4% |
| Power Nap | rare | Stand still for 1 s: heal 12 per second, up to 50 per fight | 52.1% |
| Family Pack | epic | 3 small bullets fly off at a wall, each with 50% damage, 5 since 0.38.0. +20% damage | 53.5% |
| Clingy | epic | Slime stays on a wall for 4 s and explodes within 2.2 m of an enemy | 60.9% |
| Keep the Change | epic | Blocked bullets also fly out with the next shot. -35% block cooldown | 55.1% |
| Echo Chamber | epic | Every shot comes again after 0.5 s from the same place, with 50% damage | 58.7% |
| Excuse Me | epic | Running into an enemy: 35 damage, and they fly. +20% speed | 59.7% |
| Boom | epic | Blast radius 3.6 m (rare 2.4 m), +30% damage, -25% fire rate | 63.5% |
| Spring Chicken | epic | +3 air jumps, +20% jump height, +15% speed | 64.2% |
| Vacuum Cleaner | legendary | The last bullet of a magazine pulls enemies within 10 m for 1.5 s, then bursts with up to 1.5 times the damage of a bullet. -20% reload time | 62.9% |
| Special Delivery | legendary | A piano falls every 4 s on the nearest enemy under the open sky: 55 damage. It can be blocked back | 60.3% |
| Clearance Sale | legendary | A reload throws 3 bullets for each used one in all directions, at least 9. +30% damage, -25% reload time | 57.5% |

- Measured again with other seeds in all 20 arenas (1,200 fights, +-2.9): the same within the error, between 51.2% (Loyalty Card) and 65.2% (Boom).
  Two copies: at most 70% (Spring Chicken 69.7%, Excuse Me 69.2%, Boom 69.0%), three of Boom 65.4% (600 fights each, +-4).
- They are worth more in teams when everybody in the team has the card. Four against four (300 fights, +-5.7): Boom 78.6%, Excuse Me 77.6%, Clingy 75.3%,
  Vacuum Cleaner 75.0%, Clearance Sale 67.9%.
- Bots cannot show the value of Do Not Disturb (they do not push anybody off on purpose), Clearance Sale (they do not run in before a reload) and Hang Time.
- In 23 builds of 2 to 4 cards against random cards of the same tiers (600 fights each, +-4), none was too strong. The best were Do Not Disturb with Quick Guard,
  Free Lunch and Umbrella Policy (65%), Echo Chamber with Seeker and Scatterbrain (65%) and Clearance Sale with Scatterbrain (63%). The weakest was Echo Chamber
  with One and Done and Glass Jaw (35%). 2 of the 13,800 fights took longer than 90 s.
- Each new card with 17 old ones and all new ones, in Glass House, Pistons, Moon Garden and Springs, some with a fun modifier, and 40 matches with up to
  30 cards for each of up to 8 players (2,152 fights): no broken rule, the same result when played twice, no fight over 90 s, at most 323 bullets.

## Kept bullets of Keep the Change (0.34.0)

Part of the damage that arrives, all bullets aimed at the middle of somebody of normal size who stands still, before and now (now all of it in every place of this table):

| Kept bullets | 2 m | 3.5 m | 6 m | 10 m | 15 m |
| --- | --- | --- | --- | --- | --- |
| 1 to 3 | 100% | 100% | 100% | 100% | 100% |
| 8 | 100% | 100% | 75% | 50% | 25% |
| 25 | 76% | 44% | 20% | 12% | 12% |
| 45 | 42% | 24% | 11% | 7% | 7% |

Equal bots one against one in all arenas of 0.28.3, 3016 fights each, +-1.8 points: against no card 56.7% before and 56.6% now, against an epic Scatterbrain 44.1 and 44.8%. Bots show little of it, because most of their throws hit nothing or are blocked.

## Bullet drop

How far a bullet falls, at the normal speed of 46 m/s: 0.07 m on 5 m, 0.3 m on 10 m, 1.1 m on 20 m, 2.6 m on 30 m. Before it was a third of that. A player is 1.5 m tall.
At half the bullet speed (an option) it is four times as much, 4.5 m on 20 m.

Shots of bots that hit a player who runs left and right, 4,000 shots each, +-1.5 points at most:

| Bots | 5 m | 10 m | 20 m | 30 m |
| --- | --- | --- | --- | --- |
| Easy, before and after | 30, 30% | 20, 20% | 8, 8% | 4, 4% |
| Normal, before and after | 43, 43% | 35, 35% | 14, 14% | 6, 5% |
| Hard, before and after | 72, 72% | 53, 53% | 25, 24% | 8, 7% |

They expect two thirds of the fall (`dropGuess`). With all of it, the hard ones hit 31% on 20 m and 17% on 30 m.

Cards whose bullets do not fall, one copy against no cards, 1,800 fights, +-2.4 points. The last column is with bots that do not aim higher at all (2,400 fights, +-2):

| Card | Before | After | Bots that aim straight |
| --- | --- | --- | --- |
| Straight Answer | 59.9% | 60.4% | 61.0% |
| Slow News | 62.8% | 63.1% | 63.1% |
| Seeker | 65.4% | 65.9% | 66.9% |

- Of all 73 cards measured, none moved by more than chance can explain. The largest was rare Scatterbrain, from 61.0 to 64.7%.
- Bots like to fight at 12 m, where the fall hardly matters. People who shoot from far away will feel more of a difference.
