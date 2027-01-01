# Research

Numbers behind the decisions. They are from 2026-12-28 where no other date or version stands. Prices and tools change, so check them again before relying on them.

## More than two players

Measured with bots on an i9-11900H while other work was running (`npm run check:sim`, which is gone since, and `npm run check:net`). The JSON values are from an earlier copy with 4 cards each.

| Players | Rules per step | Bots per step | Host upload as JSON | Host upload, packed |
| --- | --- | --- | --- | --- |
| 2 | 0.004 ms | 0.003 ms | 0.5 to 0.9 Mbit/s | 0.08 Mbit/s |
| 4 | not measured | not measured | 7.6 Mbit/s | 0.4 Mbit/s |
| 8 | 0.011 ms | 0.007 ms | 37 Mbit/s | 1.8 Mbit/s |

Eight players with many cards, 170 ms ping, median and worst 5% of the steps. A step may take 16.7 ms:

| Cards each | Most bullets | Largest state | Rules | Packing | One guest, with prediction |
| --- | --- | --- | --- | --- | --- |
| 10 mixed | 150 | 5 KB | 0.08, 0.17 ms | 0.1, 0.2 ms | 0.4, 1.0 ms |
| 20 mixed | 412 | 12 KB | 0.2, 0.4 ms | 0.3, 0.4 ms | 1.4, 2.2 ms |
| 15, all for more bullets | 1109 | 32 KB | 0.2, 0.6 ms | 0.5, 1.0 ms | 1.4, 3.3 ms |

- Before walls far away were skipped early, the guest needed 9.9 and 19.6 ms in the last two rows. Larger arenas and more cards make this worse again, so measure then.
- A picture with 8 players and 8 cards each takes 13 ms in Pistons and 14 ms in Market Day at 1600 x 900 on Intel UHD graphics (median, worst 10% above 14 and 16 ms). Without cards 1 to 2 ms less.
- Uneven teams of equal bots without cards, share of fights the smaller team won, 150 fights each, +- 4 points: 31% at 1 against 2, 31% at 2 against 3, 45% at 3 against 4. Without the extra health: 13% at 2 against 3, 16% at 3 against 4.
- Half of the home connections in [Germany](https://telecomlead.com/broadband/germany-isp-performance-2026-deutsche-glasfaser-tops-broadband-speeds-as-fiber-rollout-accelerates-126828) upload less than about 38 Mbit/s.
- Every guest needs a direct connection to the host. In [data from 2015-16](https://webrtchacks.com/usage-stats/), 22% of sessions needed a relay.

**Player-hosted or server:** hosting by a player is free and works for 8. But the match ends when the host leaves, the host can cheat, and every guest has to reach the host directly. A server solves all three. It starts to make sense from about 5 players.

| Server | Price | Browser connection |
| --- | --- | --- |
| [Fly.io](https://docs.fly.io/about/pricing) (best fit: runs `src/sim` in plain Node) | from $2.19 a month plus traffic, about 2 cents per hour with 8 players (estimate) | WebSocket |
| [Cloudflare Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) | free for about 1 to 2 hours a day with 8 players, then from $5 a month. Not known whether it keeps 60 steps per second | WebSocket |
| [Hetzner CPX02](https://www.hetzner.com/cloud/regular-performance/) | from EUR 5.49 a month plus VAT | any, managed by ourselves |

## Card balance

Measured on 2026-12-28 with about 2 million fights between bots, in the three arenas there were then and from both sides. The bots had three levels: as in the game ("bot"),
better aim and half the blocks ("human", an estimate, not measured with people), and very good aim ("sharp").

- **Value of a card in a real build:** 60,000 fights of random builds with 4 cards against each other for each level, then a fit that
  gives every card its share. Replacing an average common card with this one wins this often (+-1.5 points):

| Tier | Average: bot, human, sharp | Lowest (human) | Highest (human) |
| --- | --- | --- | --- |
| Common | 50, 50, 50 | Tactical Retreat, Cold Feet 48 | Umbrella Policy 56 |
| Rare | 51, 51, 52 | Through and Through 49 | Seeker 62 |
| Epic | 55, 56, 55 | Switcheroo 51 | Slow News 60 |
| Legendary | 55, 55, 56 | One and Done 50 | Guardian Angle 60 |

- **Strongest builds:** a search over about 6,000 builds of 3 to 5 cards found none above 80% against random builds of the same tiers.
  The best were Spring Chicken, Seeker, epic Scatterbrain and Blank Cheque (72 to 80%) and Umbrella Policy, rare Quick Guard, Scatterbrain and epic Big Boy (78%).
  The weakest won about a third. 90% of random builds are between 35 and 65%.
- **Shield:** at most 16% of the time in any tested build. Since 0.15.0 it can be more, see below.
- **Length of a fight** with 4 cards each: median 10 s, 99% under 37 s. Two players with 8 cards for health and healing fought for more than
  10 minutes in 7 of 150 fights, so one against one now has a time limit too.
- **In teams** every card moves closer to the average, because more cards are in play. Of the 15 cards that could
  grow with more players, none gained more than about 8 points from 1v1 to 4v4 (+-6).

Whole matches to 5 with 2 fights a round, equal bots that take the best card:

| | 1 against 1 | 2 against 2 | 4 against 4 |
| --- | --- | --- | --- |
| Matches measured | 900 | 300 | 300 |
| Time without picking, median | 5.6 min | 6.7 min | 7.5 min |
| Loser of a round wins the next one | 56% | 57% | 59% |
| Same, after the first round | 62% | 66% | 69% |
| Same, when 2 rounds behind | 70% | 75% | 81% |
| Match still won after being 2 behind | 26% | 34% | 33% |
| Goes to the last possible round | 44% | 52% | 57% |
| A legendary is offered to somebody | 70% | 90% | 98% |

- The first lost round helps more than it hurts. For comparison: with a coin toss for every round, 27% of the matches go to the last round.
- The swings come from the number of cards, not from the better odds: without better odds the numbers are the same within the error,
  except that comebacks from 2 behind in 4 against 4 fall from 33 to 27% (+-6).

### Percentages that multiply, almost no limits (0.15.0)

Bots against bots on 2026-12-29, all arenas for the team size, both sides in turn. "Same tiers" means random cards of the same tiers.

Full matches, before and with 0.15.0. Damage is what a player could do in a second with every shot hitting. The rows with a star were played before the four changes below. The other two were
played before and after them, with the same result within the error:

| Match | Rounds | Median damage | 9 of 10 below | Median length of a fight | Under 3 s |
| --- | --- | --- | --- | --- | --- |
| 1 against 1 to 5 * | 4 to 6 | 59, 61 | 107, 112 | 8.9, 8.4 s | 8, 8% |
| 1 against 1 to 10 | from 11 on | 103, 113 | 210, 250 | 6.3, 5.6 s | 15, 22% |
| 1 against 1 to 20 * | from 11 on | 146, 191 | 326, 650 | 5.5, 4.7 s | 18, 27% |
| 2 against 2 to 10 * | from 11 on | 109, 124 | 231, 276 | 8.7, 8.1 s | 3, 5% |
| 4 against 4 to 10 | from 11 on | 104, 111 | 211, 237 | 13, 12 s | 0, 0% |

- None of these fights took over 50 s and no rule was broken. A step took more than 4 ms in at most 0.07% of the steps, the largest state had 9 KB.

What the four changes against broken builds do:

| Change | Without it | With it |
| --- | --- | --- |
| Slow News makes bullets twice as large, not three times | 2, 3 and 5 copies win 60, 74 and 95% against the same tiers | 45, 56, 65% (600 fights, +-4) |
| At least 0.7 s without a shield after a block | Button always held: shielded 79% of the time with four rare Quick Guards, always with five or with an Umbrella Policy | 35%, 43% with an Umbrella Policy, 53% with three Quick Guards and three of those |
| Whoever has no room at the start is moved, largest size 300% | In all arenas with teams of 1 to 4, 208 of 800 starts partly inside a wall or a teammate at 300%, 76 at 249% | 0, moved by 3.2 m at most |
| No jump in the air above 25 m | Five epic Spring Chickens reach 87 m. Tactical Retreat with two rare Fast Hands never comes down, 105 m in 20 s | 30 m and 27 m |

- One copy of each card against no cards (400 fights, +-5): 48 to 68%. The strongest known builds win 66 to 74% against the same tiers.
- 3 and 5 copies of one card against the same tiers: epic Big Shot 68, 79%, Umbrella Policy 68, 77%. The changed cards are in the next part.
  More of the same is often weaker than a mix: five of Glass Jaw 34%, rare New Shoes 26%.
- Strongest builds from a search over about 500 of each size, before the second round (400 fights, +-5): with 4 cards three epic Big Boys and an Umbrella Policy (85%), or two of those with Perfect Timing and Bubble Wrap (80%).
  With 8 cards, and at most two of the same epic and three of any other card, two Umbrella Policies, Perfect Timing, three rare Big Boys, New Shoes and Tactical Retreat (86%).
  With any number of copies, seven epic Big Shots (95%).
- The width of the bullet matters more than its damage: five epic Big Shots win as often with half of the extra damage, but 65% with 70% instead of 110% more size.
- How many copies somebody gets who always takes a card when it is offered (15 offers): one epic card at most 1 for 9 of 10 people and 3 for 1 of 100, any Big Boy 2 in the middle and 4 for 1 of 10.
- **Two who heal:** with 4 rare Vampires and 4 epic Big Boys on both sides, 96% of the fights take over 90 s (3% before 0.15.0), with Free Lunch, Quick Guard and Big Boy 98% (2%).
- **Tiny:** a normal bot hits somebody who runs on 12 m with 13% of its shots, with one Fun Size 9%, with two 6%, three 5%, six 2%.
- Eight players who all have 9 to 11 cards for more bullets reach the limit of 1,120 bullets as before: 34 KB for a state instead of 32, because it holds larger numbers.

### Second round of card values (0.15.0)

`node scripts/balance.ts`, 900 fights one against one, +-3.3 points, on 2026-12-29. "Same tiers" means random cards of the same tiers.

| Card | 1 against no cards | 2, 3 and 5 against the same tiers |
| --- | --- | --- |
| Big Boy, epic | 66.8% | 52.9, 61.3, 63.0% (eight: 78.8%) |
| Scatterbrain, rare | 62.6% | 62.1, 69.4% (a fourth is not offered) |
| Scatterbrain, epic | 67.0% | 69.7% (a third is not offered) |
| Rubber Rounds, common | 51.3% | 43.2, 44.8% |
| Rubber Rounds, rare | 59.2% | 51.2, 50.4, 56.7% |
| Last Word | 54.2% | 45.8, 40.1% |
| Slow News | 61.2% | 45.2, 59.8, 69.6% |
| Boom, rare and epic (only the words) | 53.3, 63.3% | |
| Umbrella Policy (only the words) | 65.5% | |

- Strongest builds now (900 fights, +-3.3): two epic Scatterbrains with two Umbrella Policies 78.7%, also with a Big Boy and Perfect Timing 83.7%. Three epic Big Boys and an Umbrella Policy 74.2% (85% before),
  the best build with 8 cards from the search above 80.2%. No build of up to 8 cards that was tried wins over 90%.
- **Why a shot has at most 45 bullets:** damage a second of somebody who holds the button at a target that stands still, never reloads and has only epic Scatterbrains. With 125 bullets, 86% vanished on 20 m.

| Distance | Two copies, 25 bullets | Three copies, 125 bullets, no longer possible |
| --- | --- | --- |
| 6 m | 397 | 690 |
| 12 m | 163 | 157 |
| 20 m | 57 | 6 |
| 30 m | 27 | 0 |

- Full matches between bots: 90 one against one to 10, 30 with 4 against 4 to 10 (5,294 fights). Median 6.8 and 13.9 s, the longest 59 s, no broken rule. The largest player had 207%.
- Two giants with seven epic Big Boys each fight for 57 s on average. Two who heal still do not finish within 90 s, see above.
- **Giants:** bots at 300% moved for 60 s in every arena, 6 times. None got stuck in a wall. They stand still 0 to 6% of the time and are as fast as normal ones. They fall off more often, for example 4.8 instead of 0.8
  times a minute in Crossing. In Treehouse only 58% reach the other half (100% normally), elsewhere 83 to 100%.
- **Eight players** with three epic Scatterbrains (125 bullets a shot, before the limit of 45) and 8 other cards each: a step takes 0.5 ms on average, 1.1 ms in the worst 5%, 4.2 ms at most. A state has 17 KB in the middle, 34 KB at most, with 1,120 bullets.
- **Flight:** all bullets up to 138 m. With whole steps the fastest ones get at least 92 m, and two players are never more than about 76 m apart. Slow News flies 7.5 s, two copies 18.8 s, from three on 20 s (59, 24 and 20 m).
- **Cards that are not offered because their downside is gone:** Big Boy from six epic ones on, a fourth Straight Answer (only one bullet is left), Slow News and Seeker with bullets at 1 m/s, Seeker also at the top speed, and Boom, epic Big Shot and Straight Answer
  at one shot per step. Of 1,200 random decks with 10 cards one hid something, with 40 cards five. At least 54 cards are always left.

### Damage that grows with a shot (0.17.0)

`node scripts/balance.ts "<build>,<card>" "<build>"`, 900 fights one against one for each number, +-3.3 points, on 2026-12-29: how often a build with the card wins against the same build without it.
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
- These numbers replace the ones for the same cards in the next table, which is older.
- **Vacuum Cleaner counts the whole shot (0.23.0):** the same command and number of fights in all arenas of 0.20.0, before and after. The burst counted one bullet before.

  | Added to | Before | After |
  | --- | --- | --- |
  | No other cards | 62.4% | 62.4% |
  | One rare Scatterbrain | 55.8% | 60.4% |
  | Two epic Scatterbrains | 53.3% | 55.2% |
  | Epic and rare Scatterbrain | not measured | 56.3% |

### Two legendary cards (0.26.0)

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

### The 16 cards from 60 to 75

One copy against no cards, 1,800 fights between normal bots in 13 arenas, +-2.4 points (`node scripts/balance.ts <card>`). 50% means that a card
changes nothing. The design expects 50 to 62% for a common card, 51 to 68% rare, 54 to 74% epic and 55 to 76% legendary.

| Card | Tier | What it does | Wins |
| --- | --- | --- | --- |
| Hang Time | common | Shooting in the air: fall at most 4 m/s. +12% jump height, +10% damage | 52.4% |
| Early Bird | common | First 6 s of a fight: +40% damage, +20% speed | 54.5% |
| Loyalty Card | common | A hit puts 1 bullet back. +10% damage | 51.4% |
| Do Not Disturb | rare | A block throws enemies within 5 m away and costs them 12 health, unless they block too. -20% block cooldown | 51.2% |
| Spicy Rounds | rare | A hit burns for 50% more damage over 3 s. A block puts it out | 52.4% |
| Power Nap | rare | Stand still for 1 s: heal 12 per second, up to 50 per fight | 52.1% |
| Family Pack | epic | A bullet breaks into 3 at the first wall, each with 50% damage. +20% damage | 53.5% |
| Clingy | epic | Bullets stick to walls for 4 s and explode within 2.2 m of an enemy | 60.9% |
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

### Kept bullets of Keep the Change (0.34.0)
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

## Pictures

Sky, field and rocks before and after the calm backgrounds, 1600 x 900 on Intel UHD graphics, one picture in the first and in the last round, better of two runs:

| Arena | Before | After |
| --- | --- | --- |
| Crossing | 9.3, 10.0 ms | 8.5, 8.4 ms |
| Pistons | 9.8, 9.9 ms | 9.3, 9.2 ms |
| Market Day | 9.8, 9.9 ms | 9.5, 9.5 ms |

## Letters (0.33.1)
Turkish needs ğ, ş, İ (and ı in the small font), which were missing. They are built from parts of the same fonts with fontTools 4.65.0 (`scripts/letters.py`): the bow of ğ is the capital U with short arms, hook and dot come from ç and i. The 237 and 211 old letters have the same outline and width as before, and about 59,000 pairs of letters the same distance. Bagel Fat One grew from 24,376 to 24,916 bytes, the small font from 30,892 to 31,288. The license of Londrina Solid (SIL OFL) reserves its name, the one of Bagel Fat One reserves none.

## Host advantage

Rounds won by the host, equal bots, about 1,450 to 2,000 rounds each, +- 2 to 3 points:

| Delay (ping) | Before | After |
| --- | --- | --- |
| 40 ms | 56% | 49% |
| 80 ms | 63% | 50% |
| 150 ms | 69% | 50% |

- Causes: the guest aimed at a guessed position, and saw enemy bullets late. Each was worth about 10 points at 80 ms.
- `REWIND` far away is 0.75 because, without cards, 1 gave the guest the advantage (host 43%) and 0.5 the host (56 to 63%).
- That was measured in open arenas. In closed ones half of all hits happen within 5.5 m, and there the host won 61% at 150 ms, in The Archive 69%. One share for all distances is never right: with 1 it was 53% in closed arenas, but 45% in open ones.
  So the share is 1 while the nearest opponent is within 9 m, and 0.75 from 16 m on. All 30 arenas for one against one, cards without effect, 13,500 fights each (200 and 250 ms: 3,000 and +- 1 point), +- 0.5 points, on 2026-12-29:

| Delay (ping) | 0.75 everywhere | 1 up to 9 m, 0.75 from 16 m |
| --- | --- | --- |
| 0 ms | 53.1% | 52.5% |
| 80 ms | 55.1% | 49.4% |
| 150 ms | 55.7% | 49.5% |
| 200 ms | 57.7% | 53.6% |
| 250 ms | 64.1% | 65.3% |
| 150 ms, bots that never block or dodge a bullet, 6,700 fights | 56.0% | 53.1% |

- Single arenas still lean to one side at 150 ms: The Archive 57%, Glass House 40%. Without a network they are even, so it comes from the delay.
- Two of the nine arenas for jumping (0.33.0) lean to the guest, measured with an early version of the bots of 0.32.0: at 150 ms the host won 42.3% of 1,317 fights in Flying Trapeze and 43.0% of 1,336 in Walk the Plank, without a network 50.6 and 49.0%. The other seven: 45.8 to 54.0%.
- Not the cause: the new bots (with the bots of 0.17 still 58% in the six worst arenas), things that move, and who sees the other first.
- In teams with 150, 0 and 80 ms for the guests, the host's team won 46.5% of 1,833 fights two against two (before 53.4% of 1,087), and 49.6% instead of 56.7% three against three (about 260 fights each).
- Limits: above 150 ms the advantage returns. The furthest hits on a host who had reached cover, with a guest at 5 m who aims at the corner: 0.25 m behind it at 80 ms (before 0.10 m), 0.85 m at 150 ms (before 0.55 m), and 1 m at 250 ms or with many
  late messages, as before. At 20 m nothing changed.
- The rule uses only the shooter's own delay, so it also fits more players: a pair without delay won 49% of 253 fights against a pair with 80 and 150 ms.

## Many bullets

Time per picture to place and send bullets, 1600 x 900, Intel UHD graphics, median of 80 pictures:

| Bullets | Before | After |
| --- | --- | --- |
| 468 | 0.8 ms | 0.3 ms |
| 1170, the most in 1v1 | 1.9 ms | 0.5 ms |
| 4680, the most in 4v4 | 7.8 ms | 1.9 ms |

The whole picture takes 12.5 ms without bullets, 13.5 ms with 1170 and 19.8 ms with 4680.

## Build-up of a match

`heatOf` (src/view/heat.ts) drives how wild pictures and sound are. Worked out for matches with two fights a round of 10 s each, as a share of the time
in fights, before (by number of rounds and cards) and now (by share of the match). Even: both teams win rounds in turns, each 2 : 1. One-sided: one team wins everything.

| Rounds to win | Course | Above 0.5: before, now | At the maximum: before, now | Maximum first reached after: before, now | Average: before, now |
| --- | --- | --- | --- | --- | --- |
| 3 | even | 80%, 72% | 40%, 27% | 60%, 67% | 0.63, 0.68 |
| 3 | one-sided | 67%, 51% | 33%, 15% | 67%, 85% | 0.51, 0.51 |
| 5 | even | 67%, 66% | 33%, 22% | 67%, 65% | 0.65, 0.66 |
| 5 | one-sided | 60%, 52% | 20%, 10% | 80%, 90% | 0.51, 0.52 |
| 10 | even | 84%, 64% | 68%, 19% | 32%, 71% | 0.83, 0.62 |
| 10 | one-sided | 70%, 54% | 40%, 10% | 60%, 85% | 0.65, 0.54 |
| 20 | even | 92%, 61% | 85%, 16% | 15%, 76% | 0.92, 0.60 |
| 20 | one-sided | 85%, 55% | 70%, 10% | 30%, 83% | 0.83, 0.54 |
| 30 | even | 95%, 60% | 90%, 15% | 10%, 77% | 0.95, 0.59 |
| 30 | one-sided | 90%, 55% | 80%, 10% | 20%, 82% | 0.88, 0.55 |

- A match to 5 stays about as it was, start and end of each round of an even one: 0 to 0.19, 0.07 to 0.44, 0.19 to 0.52, 0.38 to 0.73, 0.45 to 0.78,
  0.65 to 1, 0.69 to 1, 0.82 to 1, 0.82 to 1. Before, a round had one value: 0, 0.25, 0.33, 0.5, 0.67, 0.83, 1, 1, 1.
- In an even match to 3 or 5 the maximum comes a little before the last quarter, because a single round is a large part of it. It lasts shorter than a quarter
  or close to it, because every new round starts at 0.82 or less.

## Sound

Measured in Edge without a window on an i9-11900H, before by the first design, which the owner heard. Loudness is LUFS over the whole piece at 100% volume. At 50%
everything is 4.5 dB less. Nobody can hear these numbers: whether it sounds good is for ears to decide.

| | First design | Game | Game, calm effects |
| --- | --- | --- | --- |
| 8 players without cards, start of a match, with music | -16.6 | -18.4 | -21.8 |
| 8 players with 12 worth of cards, end of a match, with music | -14.4 | -16.1 | -20.6 |
| Music in the menu | -26.1 | -26.5 | |
| Music in a fight at heat 0, 0.5, 1 | -25.4, -22.1, -17.1 | -27.6, -25.8, -22.1 | |
| Share of pauses in the music at heat 0, 0.5, 1 | 0 | 30%, 13%, 6% | |
| Most sounds at once | 32 | 24 | |
| Highest peak in the worst moment: 8 cannons, 8 explosions, fanfares and music at once | | -0.9 dB | |
| Work of the sound with 8 players, share of one core | 20% | 16% | 12% |
| Making all sounds | 8.5 s, on the page | 4.3 to 4.9 s, in a worker | |
| Until every sound of a fight can be heard once | | 0.4 to 0.8 s | |
| Memory | 60 MB | 30 MB | |

- While the sounds are made, 99% of the pictures come within 17 ms, the same as with the sound off.
- The browser's compressor makes everything 1.65 times louder with these settings, and 3.03 times with those for calm effects. That cannot be turned off, so it is taken back afterwards.
- All instruments are in tune within 12 cents.
- The silence at the end of a sound is cut off below -68 dB. All sounds together are 30.9 MB, without the cut 32.4 MB.
- The base tone of a real meow lies at about 400 to 1200 Hz (Nicastro and Owren 2003). The house cat in the game goes from about 400 to 750 Hz, the tomcat from 240 to 490 Hz, because she is as big as a house.
- Creating the audio context takes 0.1 s. It happens while the page loads, because at the first click it was seen as a hitch.

## Very long matches

34 matches between bots to 30 and 60 to 3 that started with 30 cards each, from 1 against 1 to 4 against 4: at the end up to 59 cards each. Every match ended, no broken numbers, and everything
reached the guest. Fights lasted 3 to 13 s in the middle, 40 s at most. At most 740 bullets and 23 KB for a state, 0.01 to 0.17 ms per step. Once a player had 142 bullets in the air instead of 141 because of
blocked ones, which does no harm.

## Arenas

Equal bots without cards, 500 to 600 fights per arena and team size, +- 2 points for the share of one side:

- A fight takes 10 to 22 s (median), the longest 59 s. One side won 47 to 55% everywhere. The 55% are Market Day with 3 against 3, which is the same after half a turn, so this is probably chance.
- Falls per fight: 0 in Night Shift and Market Day, up to 8 in Two Castles with 4 against 4.
- One step of the rules with 8 bots takes 0.03 to 0.05 ms, most in Pistons.
- The seven arenas with ice and bouncy walls, 500 fights each for the smallest and the largest teams: 11 to 24 s (median), the longest 82 s. One side won 47 to 56%.
  The 56% were Slap Shot with 4 against 4: another 2099 fights there gave 47%, together 49%, so it was chance.
- Bots are thrown back 1.4 times per fight and bot in Lemon Jelly, 3 in Pinball and 1.2 in Slap Shot. With an opponent that never dies they fell off the ice of Thin Ice
  6 times in 360 s, in Ski Lift and Slap Shot never.
- Pinball one against one: 32 s (median of 200 fights), so it is only for larger teams.
- On ice, somebody who stops at full speed slides on for almost 3 m, on other floors less than 0.6 m.
- A picture with 8 players at 1600 x 900 on Intel UHD graphics takes 12.5 to 13.1 ms at the start of a match and 13.2 to 14.3 ms when it is at its wildest (median of 300, Crossing, Pistons and Two Castles). Shadows take about 2 ms of that, the glow 2 ms, the characters 2 ms and the arena 1 ms.
- Last Bus, Chessboard, Dirty Dishes and Baguette, 200 fights for each size from 1 to 4, before bots could find their way around walls: 14 to 34 s (median), the longest 100 s, one side won 46 to 54%.
  Dirty Dishes gave 61% one against one, another 1,500 fights there 50.0%, so it was chance. With the bots that find their way, Chessboard takes 19 to 30 s instead of 21 to 34 s.
- Falls a minute of somebody who runs in random directions without looking at the ground and jumps as soon as it is gone: Chessboard 12, Pistons 12, Lanes 15, Crossing 17, Ring 18.
- A picture of the new arenas with 8 players at 1600 x 900, measured in turn on a busy PC: Dirty Dishes, Chessboard and Baguette 17.2 to 18.1 ms, Last Bus 19.0, Treehouse 16.9, Two Castles 15.4.

### The seven arenas of the second wave (0.20.0)

Measured on 2026-12-29 with 200 fights between equal bots without cards for each size, +- 4 points for the share of one side. Seconds of the shortest tenth, the median, the longest tenth and the longest fight:

| Arena | Teams | Seconds | Longest | First side won |
| --- | --- | --- | --- | --- |
| The Archive | 1v1 | 7, 11, 17 | 27 | 49% |
| The Archive | 2v2 | 6, 10, 14 | 31 | 50% |
| The Archive | 3v3 | 8, 12, 19 | 28 | 49% |
| The Archive | 4v4 | 9, 13, 20 | 30 | 51% |
| Checkout | 1v1 | 6, 11, 20 | 35 | 51% |
| Checkout | 2v2 | 9, 13, 20 | 35 | 54% |
| Checkout | 3v3 | 9, 13, 18 | 28 | 48% |
| Checkout | 4v4 | 10, 13, 18 | 22 | 46% |
| Say Aaah | 2v2 | 10, 18, 30 | 43 | 51% |
| Say Aaah | 3v3 | 15, 22, 34 | 50 | 55% |
| Say Aaah | 4v4 | 15, 24, 37 | 71 | 56% |
| Overpacked | 1v1 | 8, 14, 23 | 38 | 50% |
| Overpacked | 2v2 | 11, 16, 26 | 34 | 52% |
| Overpacked | 3v3 | 16, 23, 30 | 45 | 54% |
| Overpacked | 4v4 | 17, 23, 31 | 40 | 52% |
| Bad Neighbours | 1v1 | 7, 13, 25 | 76 | 51% |
| Bad Neighbours | 2v2 | 10, 16, 26 | 42 | 48% |
| Bad Neighbours | 3v3 | 14, 23, 33 | 54 | 48% |
| Bad Neighbours | 4v4 | 14, 22, 34 | 46 | 50% |
| Pop-up Book | 2v2 | 10, 14, 21 | 39 | 51% |
| Pop-up Book | 3v3 | 10, 16, 23 | 31 | 48% |

- How long somebody who does not know the way needs until they first see an opponent, median of 40 tries: Cinnamon Roll (taken out in 0.26.0) 11 s in the small one, 32 s in the large one with closed walls and 7.5 s with a gap in each arm. In other arenas 0.1 to 4.3 s.
- Bad Neighbours has two pads in the street since 0.31.0, which makes its fights 7 to 12% shorter than in the table: 14.4 instead of 16.3 s on average at 1v1 (1500 fights, first side 49%).
- Bad Neighbours, 30 fights for each size: 59 to 65% of the bots went over to the other house, and 61 to 65% of the knock-outs came from inside the same house.
- A picture with 8 players at 1600 x 900, all arenas in turn in one browser on a busy PC, median of 6, against Treehouse: The Archive and Overpacked 1.1 times as long, Bad Neighbours and Checkout 1.2.
  Before small parts got sharp edges, The Archive and Bad Neighbours took 1.4 times as long.
- Overpacked with all glass gone from the start, 30 fights for each size: median 17 to 29 s, longest 46 s.

### The seven arenas of the third wave (0.21.0)

Measured on 2026-12-29 with 200 fights between equal bots without cards for each size, +- 4 points for the share of one side. Seconds of the shortest tenth, the median and the longest tenth, then the longest fight. Big Numbers with the
score before the fight:

| Arena | Teams | Seconds | Longest | First side won | Falls in a fight |
| --- | --- | --- | --- | --- | --- |
| Plughole | 1v1 | 5, 12, 20 | 32 | 47% | 0.0 |
| Plughole | 2v2 | 8, 13, 24 | 33 | 49% | 0.1 |
| Plughole | 3v3 | 12, 17, 26 | 43 | 53% | 0.3 |
| Plughole | 4v4 | 13, 19, 26 | 44 | 51% | 0.3 |
| Kitchen Scales | 1v1 | 10, 16, 24 | 37 | 50% | 0.3 |
| Kitchen Scales | 2v2 | 11, 17, 25 | 35 | 50% | 0.8 |
| Kitchen Scales | 3v3 | 15, 21, 31 | 52 | 48% | 0.2 |
| Kitchen Scales | 4v4 | 17, 22, 33 | 43 | 50% | 0.3 |
| Hourglass | 1v1 | 6, 12, 27 | 43 | 56% | 0.0 |
| Hourglass | 2v2 | 11, 18, 31 | 46 | 49% | 0.0 |
| Hourglass | 3v3 | 16, 23, 36 | 70 | 54% | 0.0 |
| Hourglass | 4v4 | 15, 24, 35 | 53 | 52% | 0.0 |
| Going Up | 1v1 | 9, 14, 24 | 47 | 46% | 0.0 |
| Going Up | 2v2 | 12, 19, 32 | 53 | 51% | 0.0 |
| Going Up | 3v3 | 14, 22, 34 | 50 | 50% | 0.8 |
| Going Up | 4v4 | 15, 24, 35 | 46 | 57% | 0.7 |
| Cheese | 1v1 | 7, 12, 21 | 49 | 51% | 0.0 |
| Cheese | 2v2 | 10, 15, 23 | 42 | 51% | 0.0 |
| Cheese | 3v3 | 16, 21, 32 | 49 | 50% | 0.0 |
| Cheese | 4v4 | 15, 21, 31 | 58 | 47% | 0.0 |
| Big Numbers 0:0 | 2v2 | 12, 20, 32 | 41 | 48% | 1.5 |
| Big Numbers 0:0 | 4v4 | 14, 20, 31 | 44 | 51% | 2.7 |
| Big Numbers 1:1 | 2v2 | 14, 22, 34 | 57 | 52% | 3.5 |
| Big Numbers 1:1 | 4v4 | 14, 21, 34 | 81 | 53% | 4.5 |
| Big Numbers 2:1 | 2v2 | 13, 20, 31 | 56 | 49% | 1.4 |
| Big Numbers 2:1 | 4v4 | 15, 22, 33 | 47 | 50% | 2.3 |
| Big Numbers 4:7 | 2v2 | 14, 21, 35 | 56 | 47% | 1.1 |
| Big Numbers 4:7 | 4v4 | 15, 21, 34 | 48 | 46% | 2.0 |
| Big Numbers 8:8 | 2v2 | 14, 21, 33 | 55 | 55% | 0.6 |
| Big Numbers 8:8 | 4v4 | 15, 23, 36 | 60 | 50% | 1.3 |
| Big Numbers 9:9 | 2v2 | 14, 21, 32 | 43 | 53% | 0.9 |
| Big Numbers 9:9 | 4v4 | 15, 23, 35 | 56 | 49% | 1.3 |
| Big Numbers 10:12 | 2v2 | 14, 22, 35 | 56 | 50% | 1.2 |
| Big Numbers 10:12 | 4v4 | 14, 22, 34 | 51 | 46% | 1.8 |
| The Cat | 2v2 | 10, 17, 27 | 39 | 47% | 0.0 |
| The Cat | 3v3 | 15, 22, 33 | 54 | 53% | 0.0 |
| The Cat | 4v4 | 16, 23, 32 | 56 | 49% | 0.0 |

- Somebody who stands still in the water of Plughole goes down the drain from 96% of the places in the small one and 80% in the large one, within 13 s. In the first version from none.
- Hourglass, one against one, 150 fights for each of three places: a bot that waits above the hole and only shoots wins 2 to 14% against one that plays. Who starts in the upper room wins 56% of 200 fights, +- 4.
- Bots stand on the lift of Going Up only 2 to 3% of the time. They are on the ground 48 to 56%, on the first floor 22 to 32% and on the roof 18 to 20%.
- A picture with 8 players at 1600 x 900 against Treehouse, in turn on a busy PC: Plughole and Kitchen Scales as long, Going Up and Hourglass 1.1 to 1.2 times, The Cat 1.2, Cheese 1.2 to 1.3. With finer grapes and dents Cheese took 1.4 to 1.5 times as long.

### The six arenas of the fourth wave (0.22.0)

Measured on 2026-12-29 with 200 fights between equal bots without cards for each size, +- 4 points for the share of one side. Seconds of the shortest tenth, the median, the longest tenth and the longest fight:

| Arena | Teams | Seconds | Longest | First side won |
| --- | --- | --- | --- | --- |
| Waffle | 1v1 | 3, 9, 17 | 29 | 44% |
| Waffle | 2v2 | 9, 15, 24 | 36 | 54% |
| Waffle | 3v3 | 14, 21, 31 | 49 | 58% |
| Waffle | 4v4 | 16, 23, 31 | 43 | 55% |
| Under the Bed | 1v1 | 5, 11, 19 | 32 | 47% |
| Under the Bed | 2v2 | 8, 13, 19 | 26 | 50% |
| Under the Bed | 3v3 | 12, 18, 28 | 51 | 48% |
| Under the Bed | 4v4 | 14, 19, 28 | 41 | 54% |
| Squeeze Box | 1v1 | 6, 10, 17 | 27 | 47% |
| Squeeze Box | 2v2 | 8, 12, 18 | 27 | 49% |
| Squeeze Box | 3v3 | 11, 17, 23 | 40 | 48% |
| Squeeze Box | 4v4 | 12, 17, 23 | 34 | 48% |
| Sock Drawer | 1v1 | 7, 16, 28 | 47 | 51% |
| Sock Drawer | 2v2 | 10, 18, 30 | 46 | 46% |
| Sock Drawer | 3v3 | 14, 23, 35 | 50 | 54% |
| Sock Drawer | 4v4 | 17, 23, 36 | 48 | 56% |
| Snack Machine | 1v1 | 4, 9, 15 | 27 | 47% |
| Snack Machine | 2v2 | 7, 11, 17 | 27 | 46% |
| Snack Machine | 3v3 | 10, 14, 18 | 24 | 52% |
| Snack Machine | 4v4 | 12, 15, 20 | 31 | 54% |
| Laundry Day | 2v2 | 9, 14, 20 | 31 | 53% |
| Laundry Day | 3v3 | 12, 17, 24 | 38 | 49% |
| Laundry Day | 4v4 | 14, 20, 27 | 36 | 48% |

- The first side of Waffle won 58% in 200 fights of 3v3 and 44% of 1v1. In 800 fights each it was 51% and 50%, +- 2 points.
- Size in 1v1, 40 fights each. Under the Bed: two players of 300% need 6 s in the median, at most 18, and without the pads beside the bed 68 and 165. Two of 35% need 51 s, at most 93. Squeeze Box, 24 fights each: 5 s, at most 6, and 22 s, at most 74.
- Nobody was inside a block or moved further than the blocks move in Squeeze Box: 6 sizes from 35% to 300%, 60 rounds of 15 s for each size and version, repeated with other random numbers.
- A step of the rules with 8 players, version 0.20.0 and this one in turn on a busy PC, median of 6: Treehouse 106 and 117 us, Dirty Dishes 204 and 159, Pistons 120 and 156, The Archive 171 and 139. No difference beyond noise.
- A picture with 8 players on a busy PC, against Treehouse: Squeeze Box 1.1 times as long, Under the Bed 1.2, Waffle between 0.95 and 1.3.

### The nine arenas for jumping (0.33.0)

Measured on 2026-12-31 with 400 fights between equal normal bots of 0.32.0 without cards for each size, sides changing, +- 2.5 points for the share of the first side. Seconds: median, 95% and the longest:

| Arena | Teams | Boxes | Seconds | First side won | Falls a fight (deadly) |
| --- | --- | --- | --- | --- | --- |
| The Carpet Is Lava | 1v1 | 34 | 15, 29, 45 | 49.0% | 0.04 (0.00) |
| | 2v2 | 34 | 18, 29, 44 | 50.8% | 0.15 (0.02) |
| | 3v3 | 54 | 25, 39, 61 | 47.3% | 0.32 (0.04) |
| | 4v4 | 54 | 25, 38, 62 | 50.0% | 0.52 (0.08) |
| Flamingo Crossing | 1v1 | 48 | 18, 32, 50 | 50.3% | 0.19 (0.03) |
| | 2v2 | 48 | 21, 34, 52 | 50.0% | 0.54 (0.07) |
| | 3v3 | 58 | 23, 39, 54 | 49.5% | 0.33 (0.05) |
| | 4v4 | 58 | 22, 38, 47 | 49.9% | 0.42 (0.07) |
| The Wave | 1v1 | 52 | 15, 28, 43 | 51.3% | 0.00 (0.00) |
| | 2v2 | 52 | 18, 33, 49 | 50.3% | 0.00 (0.00) |
| | 3v3 | 74 | 26, 38, 52 | 53.3% | 0.01 (0.00) |
| | 4v4 | 74 | 26, 40, 72 | 58.0% | 0.02 (0.00) |
| Stuck Again | 1v1 | 41 | 19, 42, 60 | 49.3% | 0.02 (0.00) |
| | 2v2 | 41 | 23, 40, 76 | 49.5% | 0.04 (0.00) |
| | 3v3 | 63 | 28, 46, 66 | 51.8% | 0.06 (0.01) |
| | 4v4 | 63 | 28, 45, 66 | 47.4% | 0.10 (0.02) |
| Who Ate the Middle? | 1v1 | 54 | 20, 35, 54 | 51.0% | 0.00 (0.00) |
| | 2v2 | 54 | 23, 40, 53 | 51.3% | 0.01 (0.00) |
| | 3v3 | 84 | 26, 41, 51 | 49.5% | 0.00 (0.00) |
| | 4v4 | 84 | 27, 42, 54 | 49.4% | 0.00 (0.00) |
| Domino Effect | 1v1 | 55 | 15, 28, 43 | 50.4% | 0.15 (0.02) |
| | 2v2 | 55 | 16, 27, 39 | 49.5% | 0.37 (0.07) |
| | 3v3 | 95 | 17, 32, 42 | 47.5% | 1.10 (0.20) |
| | 4v4 | 95 | 19, 32, 56 | 45.8% | 1.63 (0.25) |
| Flying Trapeze | 1v1 | 30 | 17, 33, 46 | 49.3% | 0.00 (0.00) |
| | 2v2 | 30 | 21, 35, 53 | 51.8% | 0.01 (0.00) |
| | 3v3 | 55 | 25, 38, 58 | 51.5% | 0.01 (0.00) |
| | 4v4 | 55 | 26, 38, 54 | 49.5% | 0.01 (0.00) |
| Walk the Plank | 1v1 | 50 | 18, 34, 53 | 52.8% | 0.04 (0.01) |
| | 2v2 | 50 | 20, 34, 48 | 54.8% | 0.10 (0.02) |
| | 3v3 | 70 | 21, 34, 63 | 53.5% | 0.29 (0.06) |
| | 4v4 | 70 | 21, 35, 65 | 48.5% | 0.42 (0.07) |
| Belly Flop | 1v1 | 53 | 13, 30, 43 | 49.8% | 0.00 (0.00) |
| | 2v2 | 53 | 16, 30, 42 | 49.5% | 0.01 (0.00) |
| | 3v3 | 65 | 21, 33, 51 | 51.1% | 0.00 (0.00) |
| | 4v4 | 65 | 20, 35, 56 | 49.5% | 0.00 (0.00) |

- The most uneven lines again with other seeds: The Wave 4v4 49.1% (2,400 fights) and 3v3 47.9% (1,000), Walk the Plank 2v2 46.8% (1,000) and 3v3 51.1% (1,000), Domino Effect 4v4 49.1% (2,400) and 3v3 47.3% (1,200). Only Domino Effect 3v3 stays a little below the middle, although the arena is the same after half a turn.
- No fight of normal bots lasted until the energy field rises. A few of easy ones in Stuck Again did, in teams, up to 100 s. Somebody stayed on one spot for 4 seconds in 6 (easy), 2 (normal) and 1 (hard) of 2,160 fights each.
- A fall was the last hit in 6% (easy) and 5% (normal) of the fights one against one in Flamingo Crossing, in 0 to 2% in the other eight.
- Domino Effect, large version, players of 173% (three epic Big Boys): in 69 of 120 fights somebody was thrown against the finger for 4 seconds and more, because the hole below it was 2.2 m wide. With 1.2 m, as in the small version, 1 of 120.
- Does the brave way pay? Quickest runs that a search over real steps found, small and large version. The Wave: 4.4 and 6.0 s over the heads, 5.1 to 5.7 and 6.6 to 7.2 s on the pitch. Flamingo Crossing: 3.7 to 3.9 and 4.3 to 4.4 s over the birds, 4.2 to 4.4 and 4.7 to 4.9 s over the leaves. Walk the Plank: 2.0 s over the plank, 4 to 5 s over the monster (small).
  Domino Effect: 3.0 to 3.1 against 3.2 to 3.3 s in the small one, 4.1 to 4.3 against 6.4 to 7.2 s in the large one. Who Ate the Middle?: 4.8 and 5.1 s over the candles, 6.2 and 8.3 s round.
  Only as quick as the easy way: the swings of Flying Trapeze (6.2 and 7.7 to 8.1 s, net 6.1 and 8.2 s). Stuck Again saves 0.1 and 0.3 s and pays with height.
- Flamingo Crossing, share of the fights one against one that end in the water, easy and normal bots, 150 fights each: 40 and 19% with four leaves of 4.2 x 3.6 m in a row and gaps between them, 21 and 9% without gaps, 6 and 5% with leaves of 5 x 4.8 m without gaps. Leaves half a metre higher gave 12 and 11%, but the birds would push people there.
- Bots seldom use the brave ways: the 9 m board about 1% of the time, the robot 0.5 to 0.8%, the swings 5%.
- Falls into the rising field at random places, 11 arenas, 5,458 tries: 20,305 times burnt and 262 steps inside a block, 20,275 and 262 with the old rule. The first try at the new rule had 20,514 and 338, because it left people in the holes of The Cat.
- Time for a picture with 8 players at 1920 x 1080 on Intel UHD graphics, one run on a quiet PC: Treehouse 12.3 ms, Flamingo Crossing 12.6, Domino Effect 12.7, The Wave, Who Ate the Middle? and Belly Flop 13.3, The Carpet Is Lava 13.4, Stuck Again 13.7 to 13.8, Flying Trapeze 14.0, Walk the Plank 14.1, and The Cat, an older one, 14.2 to 14.4.
- Stuck Again took 14.9 ms before it was made lighter, with The Cat at 14.1. 18% fewer triangles alone changed little. What cost time was a street and walls painted over surfaces that were worked out first. Decoration drawn first saves about 8% there.

### Bots that find their way (0.19.0)

Measured on 2026-12-29. A fight between bots in sketches of planned arenas with many walls, 24 fights each, at most 90 s. Median and longest in seconds, and how many were not over:

| Sketch | Teams | Before | After |
| --- | --- | --- | --- |
| Cinnamon Roll, small | 1v1 | 60, 90, 8 not over | 16, 62 |
| | 2v2 | 90, 90, 17 not over | 17, 37 |
| Cinnamon Roll, large | 3v3 | 90, 90, 24 not over | 24, 49 |
| | 4v4 | 90, 90, 24 not over | 24, 41 |
| Cheese, small | 1v1 | 13, 63 | 13, 47 |
| | 2v2 | 26, 79 | 16, 32 |
| Cheese, large | 3v3 | 41, 90, 4 not over | 16, 27 |
| | 4v4 | 46, 90, 2 not over | 17, 33 |
| Snack Machine, small | 1v1 | 16, 90, 1 not over | 8, 21 |
| | 2v2 | 18, 90, 1 not over | 8, 19 |
| Snack Machine, large | 3v3 | 48, 90, 2 not over | 15, 29 |
| | 4v4 | 49, 90, 2 not over | 16, 32 |
| Bad Neighbours, small | 1v1 | 16, 83 | 13, 25 |
| | 2v2 | 18, 61 | 15, 32 |
| Bad Neighbours, large | 3v3 | 21, 35 | 20, 37 |
| | 4v4 | 22, 36 | 22, 29 |

- The 20 arenas of the game, 24 fights for the smallest and the largest teams, mean of all: median 15.9 s before and 15.3 s after, longest 34 s and 33 s, falls per fight 1.1 and 0.6, throws by a lift pad 0.7 and 1.6.
- A new bot against an old one, 100 fights in each of 40 arenas and team sizes, both sides: the new one won 53.3%, +- 0.8. Most in Two Castles (66%), where old ones fell 9 times per fight with 4 against 4, now once. The three levels
  are as far apart as before: normal wins 80% against easy (before 76%), hard 74% against normal (76%), 400 fights each.
- Of equally long ways a bot takes the one on its left. With a fixed order, one side of Occupied won 53.7% of 2400 fights, now 49.6%, and 49.9% of 2000 in Glass House, +- 1.
- When glass breaks, the grid is kept. The longest step in 20 fights of Dirty Dishes with 8 players was 5.4 ms, and 1 of 35,245 took more than 4 ms.
- A step of the rules with bots takes 6 to 13% longer, with 8 players 0.095 ms instead of 0.087 ms. The grid takes 2 to 15 ms in most arenas and 20 to 30 ms in the large Dirty Dishes. It is made once, in the introduction before the fight. Since 0.32.0 it takes about twice as long, see below.
  One search takes 0.05 to 0.3 ms, about one for each bot every two seconds at most.

### Bots that get around better (0.32.0)

Measured on 2026-12-31 against the bots of 0.28.3. All arenas, both layouts, with all team sizes they are made for, 40 fights each, 5520 fights of normal bots without cards. Number of fights in which a bot stayed on one spot without a shot, falls a fight, and the time to think for one step of one bot (in five arenas, 680 fights):

| Teams | 4 s on one spot, before and after | 2 s on one spot | Falls | Thinking |
| --- | --- | --- | --- | --- |
| 1v1 | 1, 1 | 74, 7 | 0.23, 0.03 | 5.6, 8.2 us |
| 2v2 | 5, 2 | 113, 30 | 0.42, 0.08 | 4.2, 6.1 us |
| 3v3 | 61, 1 | 299, 34 | 0.43, 0.06 | 5.1, 7.7 us |
| 4v4 | 61, 4 | 316, 50 | 0.54, 0.12 | 5.0, 7.8 us |
| all | 128, 8 | 802, 121 | | |

- What is left is The Cat, where bots wait on a paw until it comes up (5 of the 8 fights). The other three are one fight each in Pop-up Book, Kitchen Scales and Sock Drawer.
- Falls in Springs two against two: 185 and 23 in 40 fights. In Bad Neighbours four against four, with the pads in its street: 5.3 and 0.1 a fight.
- Everybody 150, 190 or 240% large, 68 layouts, 8 fights each: no fight over 60 s. Before, 22 of 3264 fights lasted that long (16 fights each). At exactly 300%, 12 of 544 do, all in Bad Neighbours one against one and Cheese three against three.
- A new bot against an old one of the same level, whole matches with real cards, every fight played twice with sides changed, 3000 fights a line, share the new one wins (+- 1.7):

| Level | 1v1 | 2v2 | 3v3 | 4v4 |
| --- | --- | --- | --- | --- |
| Easy | 51.4% | 52.5% | 52.0% | 52.2% |
| Normal | 49.0% | 51.5% | 52.0% | 52.7% |
| Hard | 50.9% | 49.6% | 50.6% | 51.3% |

- The first version braked before every landing. In the air it flew 5.3 instead of 6.4 m/s, and normal and hard bots won only 46 to 47%. Without any braking on open ground, easy and normal ones won 53 to 54%. So each level keeps another part of its speed there (`swift` in `BOT`).
- To work out the ways of an arena once takes 15 instead of 8 ms on average for normal size and 22 to 26 instead of 7 to 8 ms for large bodies (all arenas, shortest of 4 tries on a busy PC, longest 49 and 135 ms). Bit by bit in the introduction, the longest step there with 4 against 4 and 4 random cards each is 16 instead of 163 ms (60 fights),
  and one against one 4 instead of 22 (29 fights). In the first step after it, all bots look for their first way at once: 8 ms in the middle, at most 38, before 1 and 4.
- Somebody stands still for 45 s near something that moves or breaks, 30 places in each such arena, 1830 places in all: 9 were never hit before, 1 now (on the beam above the lift of Going Up). Shots a minute at them: 60 and 65 in Squeeze Box one against one. In Overpacked, Last Bus and Sock Drawer 3 to 5% fewer than before, in Going Up 11 to 15% more (150 places each).
- Somebody who stays beside the end of the accordion in Squeeze Box: 16 to 34 shots a minute before, 0 with the first version, 27 to 50 now that its folds are no floors to ride on.
- Steps over an edge, two against two, 336 fights a level: one fall in 11 (easy) and 42 fights (normal), none with hard ones, who all saved themselves. About 1.5 m beside the edge, and always up again after one fall. The first version went up to 6 m out, and 13% of its falls were two or three in a row.
- A bot that did not get 7 m away from its start for more than 5 s, normal level, in Overpacked: 20% before, 60% in the first version and 0 of 200 now with 1 against 4, and 50%, 30% and 0 of 200 with 2 against 4 (200 fights each).
- Most damage of slime and Vacuum Cleaners cannot be avoided, because slime near somebody bursts at once and a hole pulls almost as fast as people run: 114 and 105 damage a minute from slime, 88 and 78 from a Vacuum Cleaner.
- Time that bots press against glass in Overpacked: 4.5% and 1.9%.
- Bots that shot away glass in their way (0.32.0 to 0.34.2): only Overpacked and the large Occupied have a way that leads through glass, and they aimed at it in 0 to 3 of 100 fights.
  Without that (0.35.0), against the bots of 0.34.2, whole matches, every fight played twice with sides changed: 49.9 to 50.1% in each level and team size (3000 fights each, +- 0.1), the same number of falls and of bots that stay on one spot for 4 s. In Overpacked, Occupied and Doll Shop alone 50.0% (36,000 fights each, +- 0.2), falls and stops the same, too. With all glass broken, their ways are as long as before in every arena.
  Somebody who stood still in the middle stall of the large Occupied was hit until out after 13 s on average by three bots in 0.34.2, 90 without a way in there, and 7 now that the lift pad leads there (300 fights each).

## Testing

- Replaying commands alone matched 0 of 40 matches while the bots shared the match's random numbers, and 40 of 40 with their own.
- Matches recorded in Node differed in Chromium and Firefox until `src/sim` got its own sin, cos, atan2, asin and hypot.
- Ten screenshots of the same moment gave ten different pictures.

## Rejected

- **Relay server:** direct connections worked. PeerJS's free relays no longer exist, so it would mean an account and a server part.
- **Delaying the host's input:** feels worse, and cannot be fair with many players and different delays.
- **Entity system, framework, monorepo:** do not pay off at this size.
- **Ready-made skill sets for Three.js, game design or architecture:** general, or built around their own project template. `threejs-performance` from [cloudai-x/threejs-skills](https://github.com/cloudai-x/threejs-skills) may help if the frame rate becomes a problem.
- **The ponytail plugin's scripts, review and audit skills:** a cost board we do not need, and overlap with `/simplify`.
- **Hooks for type-checking or blocking pushes:** the build and GitHub's ruleset already do it reliably.
- **Screenshot comparison, automatic retries, the public PeerJS service in tests:** fail or pass without a real reason.
