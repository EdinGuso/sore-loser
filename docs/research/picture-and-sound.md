# Picture and sound

The numbers are from 2026-12-28 where no other date or version stands.

## Pictures

Sky, field and rocks before and after the calm backgrounds, 1600 x 900 on a weak graphics card, one picture in the first and in the last round, better of two runs:

| Arena | Before | After |
| --- | --- | --- |
| Crossing | 9.3, 10.0 ms | 8.5, 8.4 ms |
| Pistons | 9.8, 9.9 ms | 9.3, 9.2 ms |
| Market Day | 9.8, 9.9 ms | 9.5, 9.5 ms |

## Faster drawing (0.36.1)

On a laptop in Edge, with nothing else running. Before is 0.36.0. Fast is a fast graphics card in the same laptop. Earlier runs, while other work kept the laptop busy, gave higher times and the same order.

One picture at 1920 x 1080 on its way to the screen, 12 cards each at 4 against 4, 4 cards in Shoebox:

| Card, arena | Before | After |
| --- | --- | --- |
| Weak graphics card, Flamingo Crossing, 4 against 4 | 15.0 ms | 12.2 ms |
| Weak graphics card, Shoebox, 1 against 1 | 12.2 ms | 9.3 ms |
| Fast, Flamingo Crossing, 4 against 4 | 2.9 ms | 2.5 ms |

- Most of it comes from the glow in the last step and 10 bits before the smoothing. A shadow map without colour and a canvas that one cannot see through save about 0.5 ms each on the weak graphics card.
- On the weak graphics card, about half of a picture is spent after the scene, also in an empty arena.
- 11 bits per colour for the scene: about 3 ms more, but what is just bright enough to glow falls below the limit by rounding. Not in the game.
- No gain: fewer reads for the smoothing, no work for the lights of explosions while they are off, characters before the arena, fewer calls to the graphics card.

Start of the page with nothing kept in the browser, and the picture that takes longest after GO:

| Weak graphics card, middle of 5 | Normal | Processor slowed down to a quarter |
| --- | --- | --- |
| First picture of the match behind the menu | 1.8 > 1.1 s | 3.5 > 2.5 s |
| Longest standstill until then | 1.07 > 0.61 s | 1.66 > 1.56 s |
| Longest picture after GO | 123 > 21 ms | 225 > 85 ms |

Arenas in their largest version, on a weak graphics card:

| | Before | After |
| --- | --- | --- |
| Building one, middle of 54 | 68 ms | 14 ms |
| Building the slowest: before Waffle, after Stuck Again | 271 ms | 73 ms |
| Arenas whose first picture takes more than 50 ms | 13 of 54 | 3 of 54: Laundry Day, The Carpet Is Lava, The Cat |
| Memory of the shapes of all 54 | 620 MB | 171 MB |

Work of the graphics card for one picture on a weak graphics card, 1600 x 900, 4 against 4: lobby 9.8 > 0 ms, card pick 10.7 > 0 ms, options 10.5 > 0.1 ms. The pictures right after a card pick are not slower than before, also at a quarter of the processor (longest 60 > 62 ms, middle of 7).

## First picture of an arena

Three arenas had shaders of their own that were made only in their first picture: 2 in Laundry Day, 1 in The Carpet Is Lava, 3 in The Cat. Building the shapes took a part of the time, too.
Longest time between two pictures at the first start of an arena in a match that is already running, on a laptop with a weak graphics card, 1920 x 1080, 4 against 4, on 2027-01-02. Before in 5 runs, after in 3, middle (longest):

| | Browser just opened | Page opened again |
| --- | --- | --- |
| Laundry Day | 184 (200) > 17 (17) ms | 50 (50) > 17 (17) ms |
| The Carpet Is Lava | 117 (117) > 33 (33) ms | 50 (67) > 33 (34) ms |
| The Cat | 117 (133) > 33 (34) ms | 83 (100) > 34 (50) ms |
| Shoebox, to compare | 17 (17) > 17 (33) ms | 17 (17) > 17 (17) ms |

- Before and after were measured one after the other, not in turn.
- The first match after opening the page has longer stops, because much more begins with it. GO about 9 s after loading, 2 visits each: 53 to 108 ms in these three arenas (before 177 to 337, once 835), 36 to 89 ms in others. GO within the first 2 s: about as before.
- Arenas whose first picture takes more than 50 ms of work, all 54 in their largest version, one run each on a busy laptop, with a state shortly before the last one: 25 > 1 (Stuck Again, 53 ms). The table for 0.36.1 was measured in another way, without the introduction of the arena, so the two do not compare.
- The start screen is as fast as before: 766 > 767 ms until it works, 1,155 > 1,147 ms until the first picture of the arena, middle of 7. With the processor slowed down to a quarter, 2,155 > 2,143 and 2,726 > 2,710 ms, middle of 5.
  With the same arena behind the menu, pictures of more than 50 ms in the first 9 s take as much time as before: 259 > 257 ms above that, with a quarter of the processor 1,128 > 1,080 ms, middle of 5.
- All of this was measured while the preparing began 2.5 s after loading and took until about 8 s. Now it begins after 1 s, is done after about 4 s and waits while a match starts. While pictures are slow, the questions to the shaders wait for a screen that hides the picture.
  GO about 2 s after loading, longest stop, middle of 3: Shoebox 90 > 90 ms, Treehouse 89 > 72 ms, Market Day 90 > 71 ms.
- Not measured: other computers and Firefox.

## Quality of the picture (0.36.3)

Time for one picture on a weak graphics card, until the card is done, middle of 15 rounds in turn. 12 cards each at 4 against 4, 4 cards in Shoebox:

| Window, arena | Low | Normal | High |
| --- | --- | --- | --- |
| 1920 x 1080, Flamingo Crossing, 4 against 4 | 7.1 ms | 11.3 ms | 25.5 ms |
| 1920 x 1080, Shoebox, 1 against 1 | 5.8 ms | 10.1 ms | 23.6 ms |
| 1920 x 1080, Market Day, 4 against 4 | 7.0 ms | 11.1 ms | 26.0 ms |
| 1366 x 768, Flamingo Crossing, 4 against 4 | 5.3 ms | 7.3 ms | 15.3 ms |
| 1366 x 768, Shoebox, 1 against 1 | 4.0 ms | 6.2 ms | 13.5 ms |
| 1366 x 768, Market Day, 4 against 4 | 5.0 ms | 7.1 ms | 15.4 ms |

- At 1920 x 1080 fewer dots alone save about 2.9 ms, fewer bits 1.5 and the smaller shadow map 0.5.
- With high, such a card does not reach 60 pictures a second at 1920 x 1080 (16.7 ms), so the game lowers the resolution by itself.

What is drawn for one picture, counted and worked out:

| Window | Quality | Dots of the scene | Scene with its depth | Shadow map |
| --- | --- | --- | --- | --- |
| 1920 x 1080 | low | 1.30 million | 9.9 MB | 768 x 768, 2.2 MB |
| | normal | 2.00 million | 22.9 MB | 1536 x 1536, 9.0 MB |
| | high | 4.67 million | 53 MB | 3072 x 3072, 36 MB |
| 1366 x 768 | low | 0.67 million | 5.1 MB | 768 x 768, 2.2 MB |
| | normal | 1.05 million | 12.0 MB | 1536 x 1536, 9.0 MB |

- Most dots: low 1.3 million and at most 0.8 in each direction for each of the screen, normal 2 million and 1, high 8.3 million and 1.5.
- Triangles and calls of one frozen moment are the same with all three: 554,000 and 59 in Flamingo Crossing at 4 against 4, 95,000 and 47 in Shoebox at 1 against 1.
- Low begins with 60% of the decoration. Below 60% of what somebody has chosen the computer counts as slow, and then the sound has fewer voices and no echo.
- Four samples for each dot of the scene looked the same as none, because the edges are smoothed afterwards anyway.

## Many bullets

Time per picture to place and send bullets, 1600 x 900, weak graphics card, median of 80 pictures:

| Bullets | Before | After |
| --- | --- | --- |
| 468 | 0.8 ms | 0.3 ms |
| 1170, then the most in 1v1 | 1.9 ms | 0.5 ms |
| 4680, then the most in 4v4 | 7.8 ms | 1.9 ms |

The whole picture takes 12.5 ms without bullets, 13.5 ms with 1170 and 19.8 ms with 4680.

## 400 bullets for each player (0.47.0)

4 against 4, 15 cards each, two players with as many bullets as possible, on a laptop with a weak graphics card, 1920 x 1080, low quality, calm effects, on 2027-01-02. 95 of 100 are below these times, before (140 in the air, 45 in a shot) and now (400 and 125):

| | Before | Now |
| --- | --- | --- |
| A picture in Chessboard | 12.4 ms | 12.9 ms |
| A picture in Market Day | 11.3 ms | 12.7 ms |
| One step of a guest | 7.0 ms | 6.9 ms |
| Both together, Chessboard | 19.4 ms | 19.8 ms |
| Both together, Market Day | 18.3 ms | 19.6 ms |

- The goal of 16.7 ms for both together is missed, before and now.
- When all eight have such cards, the longest picture took 36 ms.

## Many explosions (0.37.0)

Since every wall gets a blast and slime, there can be many more explosions. Time for a picture on a weak graphics card in full HD, 0.36.1 and 0.37.0:

| Fight | Before | After |
| --- | --- | --- |
| A normal one | 11.8 ms | 12.2 ms |
| Everybody has epic Boom, Clingy, rare Rubber Rounds and epic Scatterbrain and holds the button, 1 against 1 | 14.2 ms | 15.2 ms |
| The same, 4 against 4 | 14.1 ms | 17.1 ms |

- In the last one, 1 of 20 pictures takes over 24.7 ms, the longest 32. The game takes away decoration by itself when pictures get slow.
- Most explosions in half a second with these cards in the two arenas that were filmed: 54 at 1 against 1 (before 7) and 193 at 4 against 4 (before 17). Other arenas had up to 69 and 256.
- In ordinary matches between bots that pick their cards, 20 or more in half a second come up in 0.8% of the fights of 1 against 1 to 10 rounds (before 0.3%) and in 2.7% of 4 against 4 (before 1.1%).
- Part of the time in which the picture is turned by more than 1 degree, in fights between bots: with epic Boom, Clingy and rare Rubber Rounds 17% at 1 against 1 and 65% at 4 against 4 when every explosion adds to the shaking. With the nearest one as the limit 5 and 19%, and in 0.36.1 it was 4 and 12%.

## Flashing (0.40.2)

How much of the time the picture flashes more than three times a second. Counted after the rule of [WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) by a program of our own, not by a certified tool: a change of a tenth of white over a quarter of a field as wide and high as a third of the picture, up and down again. Filmed with a camera that stands still beside the fight, because with the camera of a player every turn counts as well. Everybody has the same cards, holds the button and is never knocked out, so this is a hard case. 10 s for each fight, the same fights in all versions, in brackets the worst second.

| Cards, effects | Before, 0.36.2 | 0.40.1 | 0.40.2 |
| --- | --- | --- | --- |
| Epic Boom, Clingy, rare Rubber Rounds, epic Scatterbrain, 1 against 1 | 5% (5.5) | 20% (6) | 14% (5.5) |
| The same, calm | 4% (5.5) | 8% (7) | 5% (5.5) |
| The same, 4 against 4 | 52% (20.5) | 63% (12) | 54% (14) |
| The same, calm | 34% (10.5) | 46% (14) | 41% (12) |
| Family Pack, epic Boom, rare Rubber Rounds, epic Scatterbrain, 1 against 1 | 14% (9) | 21% (8.5) | 17% (8.5) |
| The same, calm | 7% (6) | 17% (7.5) | 14% (7) |
| The same, 4 against 4 | 55% (12.5) | 74% (18) | 71% (18) |
| The same, calm | 33% (11.5) | 69% (16) | 65% (16) |

- 9 fights in The Archive, Shoebox and Lanes for 1 against 1, 12 in Chessboard, Market Day, Crossing and Going Up for 4 against 4. Up to 10 points can be chance. Measured again with other fights, 0.40.2 had 19, 14, 54, 39, 17, 11, 68 and 60% in these rows, and the same direction.
- Occupied is left out above, because its lift pads are close to the camera. Without cards it flashed 98% of the time there, in 0.40.2 not at all. With Family Pack and the other three cards at 1 against 1 it is still 68 to 79%, before 92 to 98%, and with calm effects 57 to 66%, before 72 to 77% (two times 3 fights).
- In ordinary matches between bots with the cards that they pick, 41% of the rings over the ground that explosions sent before are gone at 1 against 1, and 60% at 4 against 4.
- What explosions and sparks alone add to the same pictures is at the level of 0.36.2 or below it in most rows: at 4 against 4, normal effects, 24, 34 and 19% with the first cards and 41, 48 and 33% with the others. The rest comes from bullets and figures that fly by.
- Without its bright bullets, Family Pack at 4 against 4 with calm effects had 35 in place of 64% (6 fights, a trial shortly before 0.40.2).
- An open Vacuum Cleaner, 3 m before the camera: 22 to 33% of the time in three arenas, now 0 to 2%. At 1.5 m still up to 26%, before 54 to 61%.

### The least flashing (the third step)

**What a player sees: some help, but most of it stays.** Fights filmed along recorded ways and turns of people (12 pieces of 10 s in 11 arenas, always the same fight), share of the time above three flashes a second, in brackets how many a second on average:

| | Normal | Calm | Least | The same view, nothing flies |
| --- | --- | --- | --- | --- |
| No cards | 86% (6.4) | 80% (6.1) | 72% (5.6) | 67% (5.2) |
| Everybody with Family Pack, epic Boom, rare Rubber Rounds and epic Scatterbrain | 91% (7.6) | 86% (7.2) | 74% (5.8) | 66% (5.1) |

- Most of it is the view that moves, and no setting for effects can take that away. Of what calm effects add to it, the least flashing takes away about 60%. It was lower by more than 5 points in 4 of 12 pieces without cards and 8 of 12 with them, and higher by more than 5 in none. The most in Two Castles (84 to 40, 97 to 47%), nothing in Chessboard, Doll Shop, Belly Flop and Snack Machine, where it is 95 to 100% with both. The count takes each edge that moves past as a flash, also when the eye follows it. Whether turning is as bad as a light that flashes, it cannot say.
- With bots the order is the same, with larger differences between fights: no cards 65 to 94% with calm effects and 44 to 87% with the least flashing (6 fights), with the cards 31 to 93 and 11 to 86% (8 fights). In three of these 14 fights the least flashing was not better. A smoothed view of the bots changes little.
- **Red:** flashes of a saturated red have a limit of their own. With the least flashing there are none: red gets paler in the last step of the picture. None in 38 films, 24 of them along the turns of people, counted after WCAG 2.0 and 2.2. Before that, the red walls of Say Aaah flashed for 23 to 56% of the time, because no glow lay over them. Normal and calm effects have them, for example in Pinball (9 to 55%) and Market Day (6 to 22%), and calm effects along the turns of people without cards in 5 of 12 pieces, in Snack Machine for 71%.
- **Screen:** everything here counts for a field as wide as a third of the picture. On a 24 inch screen 60 cm away, a field of 10 degrees is a fifth of it, and the numbers are larger: with the least flashing 21 in place of 7%, with calm effects 49 in place of 33% (4 fights, still camera).

**What flashes by itself: much less than with calm effects.** With a camera that stands still beside the fight, calm and least always in the same fight. Family Pack, epic Boom, rare Rubber Rounds and epic Scatterbrain for everybody, 4 against 4. Normal and calm effects draw the same as before the third step: no cell differed in 24 films.

| Arena | Calm | Least | Fights |
| --- | --- | --- | --- |
| Market Day | 40% (9.5) | 16% (7) | 3 |
| Chessboard | 52% (12.5) | 11% (6) | 3 |
| Crossing | 80% (14) | 0% (3) | 3 |
| Going Up | 86% (16) | 12% (6.5) | 3 |
| These four together | 65% (16) | 10% (7) | 12 |
| The Wave | 83% (17) | 44% (5.5) | 2 |
| Say Aaah | 98% (20) | 39% (7) | 2 |
| Belly Flop | 94% (18.5) | 33% (13) | 1 |
| The Cat | 78% (13.5) | 24% (12.5) | 2 |
| Pyramid | 36% (14) | 22% (8) | 1 |
| Laundry Day | 61% (10) | 21% (11) | 2 |
| Who Ate the Middle? | 85% (16.5) | 19% (7) | 2 |
| Cheese | 66% (16) | 5% (4.5) | 2 |
| Flamingo Crossing | 37% (12.5) | 3% (4) | 2 |
| Lemon Jelly, 2 against 2 | 3% (4) | 0% (1) | 1 |

- So the four usual arenas are not the worst ones. With 1 or 2 fights a number can be off by 10 points and more. In The Wave a part of the stand moves through the place of the camera, also without a fight, so a part of its number is the arena. 35 arenas were not measured.
- With the still camera no fight was worse than with calm effects: 46 pairs. The table was measured when Family Pack still had five small bullets and each player could have 140 in the air. With three and 400, as in this version, there are 11 pairs: one fight for each of the four usual arenas has 66% with calm effects and 10% with the least flashing, and when all eight have 15 cards for many bullets it is 83 and 40% (three arenas).
- Ordinary fights, without cards and with Boom and Rubber Rounds, one or two fights for each of the seven arenas named above this part: 14 of 15 never had more than three a second, the other one (Chessboard, Boom and Rubber Rounds) for 9% of the time, at most 4.
- The goal was less than 5% of the time in the four usual arenas and never more than three a second in ordinary fights. Both were missed, so it is not called "almost none". It was called "much less" until the numbers with the view of a player were there. "Least" is true in both, and promises no amount (owner).
- Dull bullets are dark spots in front of a bright sky: in Market Day 35% with them, in one of three fights more than with calm effects. So they are lighter where the sky is bright. Lighter ones everywhere would be wrong: in Going Up 30 and 51% in place of 0.
- Nearly grey bullets flashed less, but on a bright floor nobody could tell whose they were. Explosions have a rim that covers what is behind it, because without it nobody saw them on a bright floor.
- Whoever is thrown by lift pads again and again, without cards, is above three a second nearly all the time: in Under the Bed 86% with the least flashing and 96% with calm effects, in Occupied 92 and 94% (2 fights each, with an earlier look of the bullets). Without any rings it is 82 and 89% in Under the Bed: the view that jumps is the cause.
- Not measured with the least flashing in its last look: the cards with Clingy, Family Pack at 1 against 1, Occupied, and first person.
- The program counts flashes of known speed right. Things that fly by it can count too often or miss.

## Build-up of a match

`heatOf` (src/view/match/heat.ts) drives how wild pictures and sound are. Worked out for matches with two fights a round of 10 s each, as a share of the time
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

Measured in Edge without a window on a laptop, before by the first design, which the owner heard. Loudness is LUFS over the whole piece at 100% volume. At 50%
everything is 4.5 dB less. Nobody can hear these numbers: whether it sounds good is for ears to decide.

| | First design | Game | Game, calm effects |
| --- | --- | --- | --- |
| 8 players without cards, start of a match, with music | -16.6 | -18.4 | -21.8 |
| 8 players with 12 worth of cards, end of a match, with music | -14.4 | -16.1 | -20.6 |
| Music in the menu | -26.1 | -26.5 | |
| Music in a fight at heat 0, 0.5, 1 | -25.4, -22.1, -17.1 | -27.6, -25.8, -22.1 | |
| Share of pauses in the music at heat 0, 0.5, 1 | 0 | 30%, 13%, 6% | |
| Most sounds at once | 32 | 24, and beside them up to 36 strikes of your own hits | |
| Highest peak in the worst moment: 8 cannons, 8 explosions, fanfares and music at once | | -0.9 dB | |
| Work of the sound with 8 players, share of one core | 20% | 16% | 12% |
| Making all sounds | 8.5 s, on the page | 4.3 to 4.9 s, in a worker | |
| Until every sound of a fight can be heard once | | 0.4 to 0.8 s | |
| Memory | 60 MB | 30 MB | |

- The numbers for calm effects are from before 0.48.0. Since then everything below 130 Hz is 9 dB quieter with them.
- While the sounds are made, 99% of the pictures come within 17 ms, the same as with the sound off.
- The browser's compressor makes everything 1.65 times louder with these settings, and 3.03 times with those for calm effects. That cannot be turned off, so it is taken back afterwards.
- All instruments are in tune within 12 cents.
- Many bullets of a shot that hit, for 1, 9, 45 and 125 of them: 1, 6, 14 and 21 strikes that one can tell apart, 32 to 68 ms from one to the next in the middle, each gap up to half shorter or longer. The whole shot has -25, -21, -17 and -15 LUFS. With 45, the middle of the spectrum lies at 460 Hz, and when one shoots every 0.28 s, each new shot stands out by 7 dB.
  A row of ticks 10 ms apart, which the owner refused by ear, has 1 and 4 strikes that one can tell apart with 9 and 45 bullets, its middle at 3,000 Hz for any number, and a new shot stands out by 1.4 dB.
- When 45 bullets hit at once, the compressor turns everything down by up to 4 dB. With a slap for each bullet it was 13 dB.
- The silence at the end of a sound is cut off below -68 dB. All sounds together are 31.4 MB, without the cut 33.1 MB.
- The base tone of a real meow lies at about 400 to 1200 Hz (Nicastro and Owren 2003). The house cat in the game goes from about 400 to 750 Hz, the tomcat from 240 to 490 Hz, because she is as big as a house.
- Creating the audio context takes 0.1 s. It happens while the page loads, because at the first click it was seen as a hitch.

## Letters (0.33.1)

Turkish needs ğ, ş, İ (and ı in the small font), which were missing. They are built from parts of the same fonts with fontTools 4.65.0 (`scripts/letters.py`): the bow of ğ is the capital U with short arms, hook and dot come from ç and i. The 237 and 211 old letters have the same outline and width as before, and about 59,000 pairs of letters the same distance. Bagel Fat One grew from 24,376 to 24,916 bytes, the small font from 30,892 to 31,288. The license of Londrina Solid (SIL OFL) reserves its name, the one of Bagel Fat One reserves none.
