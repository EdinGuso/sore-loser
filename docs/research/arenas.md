# Arenas

The numbers are from 2026-12-28 where no other date or version stands.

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

## The seven arenas of the second wave (0.20.0)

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

## The seven arenas of the third wave (0.21.0)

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

## The six arenas of the fourth wave (0.22.0)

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
