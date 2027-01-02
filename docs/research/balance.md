# Card balance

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

## Percentages that multiply, almost no limits (0.15.0)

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

## Second round of card values (0.15.0)

`node scripts/checks/balance.ts`, 900 fights one against one, +-3.3 points, on 2026-12-29. "Same tiers" means random cards of the same tiers.

| Card | 1 against no cards | 2, 3 and 5 against the same tiers |
| --- | --- | --- |
| Big Boy, epic | 66.8% | 52.9, 61.3, 63.0% (eight: 78.8%) |
| Scatterbrain, rare | 62.6% | 62.1, 69.4% |
| Scatterbrain, epic | 67.0% | 69.7% |
| Rubber Rounds, common | 51.3% | 43.2, 44.8% |
| Rubber Rounds, rare | 59.2% | 51.2, 50.4, 56.7% |
| Last Word | 54.2% | 45.8, 40.1% |
| Slow News | 61.2% | 45.2, 59.8, 69.6% |
| Boom, rare and epic (only the words) | 53.3, 63.3% | |
| Umbrella Policy (only the words) | 65.5% | |

- Strongest builds now (900 fights, +-3.3): two epic Scatterbrains with two Umbrella Policies 78.7%, also with a Big Boy and Perfect Timing 83.7%. Three epic Big Boys and an Umbrella Policy 74.2% (85% before),
  the best build with 8 cards from the search above 80.2%. One build with 6 cards is known that wins over 90%: Sore Loser with three Seekers, Echo Chamber and a rare Trigger Happy, 94% one against one. Since 0.47.0 there is another one with 94%: Sore Loser with three epic Scatterbrains and two Umbrella Policies, before 88% with two epic Scatterbrains. Of 1,000 simulated matches, at most one had Sore Loser and three of them together.
- **Why a shot has at most 125 bullets, and 75 with Echo Chamber:** each player can have 400 bullets in the air, and the oldest make room for new ones. So three shots of 125 fit, and they arrive up to 30 m away. Damage a second of somebody who holds the button at a target that stands still and never reloads, Scatterbrain only, 60 s each. With room for only 140, 125 in a shot gave 6 on 20 m. "140 > 400": the room in the air.

| Distance | 25 bullets a shot | 45 | 75 | 125 | 45, and an epic Trigger Happy, 140 > 400 | 125, and an epic Trigger Happy | 75, and Echo Chamber |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 6 m | 397 | 512 | 605 | 687 | 853 > 853 | 1145 | 907 |
| 12 m | 173 | 159 | 162 | 168 | 269 > 269 | 283 | 236 |
| 20 m | 61 | 57 | 59 | 62 | 10 > 96 | 21 | 59 |
| 30 m | 24 | 26 | 25 | 28 | 0 > 44 | 0 | 16 |

- Full matches between bots: 90 one against one to 10, 30 with 4 against 4 to 10 (5,294 fights). Median 6.8 and 13.9 s, the longest 59 s, no broken rule. The largest player had 207%.
- Two giants with seven epic Big Boys each fight for 57 s on average. Two who heal still do not finish within 90 s, see above.
- **Giants:** bots at 300% moved for 60 s in every arena, 6 times. None got stuck in a wall. They stand still 0 to 6% of the time and are as fast as normal ones. They fall off more often, for example 4.8 instead of 0.8
  times a minute in Crossing. In Treehouse only 58% reach the other half (100% normally), elsewhere 83 to 100%.
- **Eight players** with three epic Scatterbrains (125 bullets a shot, measured with room for 140 in the air) and 8 other cards each: a step takes 0.5 ms on average, 1.1 ms in the worst 5%, 4.2 ms at most. A state has 17 KB in the middle, 34 KB at most, with 1,120 bullets.
- **Flight:** all bullets up to 138 m. With whole steps the fastest ones get at least 92 m, and two players are never more than about 76 m apart. Slow News flies 7.5 s, two copies 18.8 s, from three on 20 s (59, 24 and 20 m).
- **Cards that are not offered because their downside is gone:** Big Boy from six epic ones on, a fourth Straight Answer (only one bullet is left), Slow News and Seeker with bullets at 1 m/s, Seeker also at the top speed, and Boom, epic Big Shot and Straight Answer
  at one shot per step. Of 1,200 random decks with 10 cards one hid something, with 40 cards five. At least 54 cards are always left.

## Living on the energy field (0.36.0)

Measured on 2027-01-01 with models of people, not with real ones, so look only at large differences. All numbers: before, and with the rule that a blocked fall stops the shield from recharging until the player lands. The same fights under both rules.

One against one in six arenas, 300 fights a line, +-6 points. The enemy is a good person on foot with cards of the same tiers.

| Cards | Wins on foot | Wins without ever landing | Wins with one touch, one step on the ground and out again | Longest flight of somebody who never lands, mean |
| --- | --- | --- | --- | --- |
| None | 49, 49% | 12, 10% | 41, 36% | 12, 9 s |
| Two common Spring Chickens | 50, 50% | 43, 10% | 40, 39% | 18, 14 s |
| Epic Spring Chicken | 54, 54% | 58, 17% | 46, 46% | 19, 16 s |
| Three epic Spring Chickens | 28, 28% | 60, 40% | 48, 45% | 21, 21 s |
| Rare Quick Guard | 42, 42% | 41, 10% | 41, 34% | 17, 9 s |
| Frequent Flyer | 46, 45% | 45, 25% | 54, 50% | 18, 18 s |
| Two epic Spring Chickens, Frequent Flyer, New Shoes, Fun Size | 32, 32% | 53, 40% | 39, 38% | 26, 30 s |
| Eight cards with two Frequent Flyers and a Spring Chicken | 53, 53% | 77, 77% | 64, 62% | 13, 16 s |

- **Not solved:** two Frequent Flyers with cards for jumps. A touch costs 2.7 health then, so nobody needs the shield.
- Without an enemy and without a mistake, 60 seconds on the field cost 0 health before with an epic Spring Chicken and 330 now, with a rare Quick Guard 0 and 630.
- Counting every touch, also one without a block, changed nothing for those who fly (17 and 18% with an epic Spring Chicken), but cost more for whoever is thrown off.

Thrown off without any cards for jumps: somebody stands near an edge and is hit straight outwards. The enemy is good, shoots on and cannot be hurt. About 600 throws a line in all arenas with a field, +-3 to 4 points for deaths.

| Who, and how many Personal Space the enemy has | Touch the field at all | Touches until they stand again | Of them blocked | Health lost to the field | Die |
| --- | --- | --- | --- | --- | --- |
| Good person, none | 1, 1% | 0.0, 0.0 | 0.0, 0.0 | 0, 0 | 1, 1% |
| Good person, one | 28, 28% | 0.3, 0.3 | 0.2, 0.1 | 5, 5 | 3, 3% |
| Good person, three | 94, 94% | 2.2, 2.2 | 1.1, 0.9 | 35, 38 | 14, 18% |
| The same, but nobody shoots after the hit | 94, 94% | 1.8, 1.8 | 0.9, 0.8 | 29, 29 | 2, 2% |
| Good person, five | 95, 95% | 3.2, 3.0 | 1.5, 0.9 | 51, 62 | 25, 34% |
| Good person, three, two enemies | 95, 95% | 2.5, 2.4 | 1.2, 0.9 | 40, 45 | 36, 42% |
| Clumsy person, three | 94, 94% | 2.8, 2.7 | 1.1, 0.8 | 54, 57 | 29, 33% |
| Normal bot, three | 94, 94% | 2.1, 2.1 | 0.5, 0.5 | 47, 48 | 16, 18% |

- With three Personal Space everybody flies to the outer limit, 31 to 34 m from the middle, and needs two touches to come back. The shield was seldom ready for both, so little changes. Only those who are thrown farther again and again need three or more.
- In small arenas more die than in large ones: with three of them 17, 23% and 7, 11%.

## What is normal for an award

Measured on 2027-01-02 with 5,400 matches of bots and of a model of a person, and with three recordings of people (30 fights), whose fights were put together to matches by chance. The best value in a match: the middle, and what one match in ten reaches.
Measured again after the cards of that day changed, with 1,500 duels and 384 team matches: the same within chance.

| For each fight, the last two and the share of hits for the whole match | Duel | Teams |
| --- | --- | --- |
| Bullets sent back | 4.6, 10.3 | 7.6, 15.6 |
| Fights won as the last of a team | never | 0.14, 0.25 |
| Falls | 0.19, 0.78 | 0.44, 1.4 |
| Bullets that hit, of at least 30 | 9, 19% | 13, 22% |
| Bullets fired | 36, 70 | 56, 155 |
| Damage taken | 79, 100 | 98, 134 |
| Damage to oneself | 0, 4.4 | 2.2, 12.4 |
| Strongest hit | 54, 221 | 160, 800 |
| Least damage, as a share of the average | 84, 60% | 61, 39% |

- The numbers in `src/sim/match/tally.ts` are moved a little from these, so that no award wins too often. The strongest hit is divided by the rounds there, because every round brings cards.
- Weak: falls and damage to oneself. People fall 0.14 to 2.1 times a fight, and most of the damage to oneself comes from the model. None of the seven people in the recordings reached 100 in a match.
- Pacifist, below a third of the average and never for a bot, comes in 0.7% of duels and 7% of team matches with people, mostly models of them. Sharp Eye, which needs a hit rate of 10%, comes in 7% and 24% of those.
- With a fixed order, as before, Return to Sender won 98% of duels.
