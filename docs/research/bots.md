# Bots

## Bots that find their way (0.19.0)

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

## Bots that get around better (0.32.0)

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

## Lift pads, broken glass and old rules (0.40.0)

Measured on 2027-01-01 against the bots of 0.36.1, both with the same seeds.

- Hits a minute by one bot, who is not shot at. One person only lets a lift pad throw them up and down, one walks around within 5 m of it, one stands beside it. All 30 arenas with pads, all 205 pads, 3 tries of 60 s, normal bots:

| | On the pad, before and after | Walks | Stands |
| --- | --- | --- | --- |
| All | 12.4, 23.0 | 17.4 | 46 |
| Stuck Again | 4.4, 9.8 | 25.7 | 40 |
| Flying Trapeze | 7.5, 20.8 | 7.6 | 40 |
| Hourglass | 6.0, 13.3 | 11.2 | 46 |
| Treehouse | 7.5, 15.7 | 14.2 | 42 |

- Easy bots hit somebody on a pad 7.4 and 12.8 times a minute, hard ones 17.2 and 29.9 (4 tries of 40 s). Of the shots at somebody on a pad 29% hit, of those at somebody who walks 25%. The walking and the standing person are hit as often as before, also somebody who jumps beside the pad and then stands there.
- A new bot against an old one, whole matches with real cards, every fight played twice with sides changed, 24,048 fights: 49.9% (+- 0.1), 49.6 to 50.2% for each level and team size, no arena that differs by more than chance, falls a fight 0.059 and 0.059. Everybody 200% large: 50.0% (+- 0.2) of 7,200 fights. At 75, 130, 170 and 240%, measured before the last small mends: 49.9% (+- 0.1) of 62,424.
- Large bots that still walk around broken glass although there is room: at 200% 154 and 104 of 868 ways, at 220% 225 and 93 of 838, at 240% 207 and 81 of 728. At normal size it is 74 of 972, nearly all over single crates in Overpacked. At 200 and 240% they win 50.0% (+- 0.1, 24,048 fights).
- Without braking on ice: 50.2% (+- 0.2) of 84,024 fights in the five arenas with ice, falls a fight 0.021 and 0.022.
- Without waiting for a steady aim, everybody with Straight Answer: 53.1% (+- 0.6) of 24,048 fights, easy bots 57.6%. With One and Done 51.8%, easy bots 53.5%.
- Without leaving by the nearest side below a platform: 50.0% of 48,024 fights. But of 10,018 bots put at random places in the energy field, 1,759 instead of 1,370 never got back up within 20 s, in The Wave 129 instead of 0 of 240 and in Going Up 128 instead of 33 of 240.
- A step takes as long as before.

## Ways after a fall and through broken glass (after 0.41.0)

Measured on 2027-01-02 against the bots of 0.41.0. Three mends: a rise of 1.9 m counts as one jump at every height, bots go up and down steps through broken glass, and they go around a wall after a fall. What the last one does to falls is in arenas.md.

- Ways through one broken pane, or all of them, in all arenas: how many lead around the glass, and for how many there is no way at all.

| Size | Ways | Around, before and after | No way, before and after |
| --- | --- | --- | --- |
| 100% | 972 | 74, 4 | 44, 12 |
| 120% | 1027 | 98, 7 | 69, 8 |
| 150% | 978 | 78, 12 | 40, 12 |
| 200% | 868 | 104, 34 | 32, 32 |
| 240% | 728 | 81, 19 | 33, 33 |

- A bot in the large Overpacked with one pane broken needs 0.73 instead of 1.07 s up a step, and 0.63 instead of 1.01 s down.
- Of all 92 layouts, the rise of 1.9 m changes ways only in the two of Who Ate the Middle?. There the new bots win 48.4% (+- 0.5) of 27,000 fights, so a little less than the old ones. Why is not known.
- All three together in every arena, each fight played twice with sides changed: 49.9% (+- 0.1) of 18,036 fights, 49.8 to 50.1% for each level and team size, falls a fight 0.054 and 0.054. In Ski Lift with its ledge all 9,000 fights end as with the old bots.
- To open one broken pane takes at most 0.37 ms at normal size and 0.73 ms at 240%, before 0.26 and 0.20, once for each pane and size (laptop).
