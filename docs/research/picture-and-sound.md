# Picture and sound

The numbers are from 2026-12-28 where no other date or version stands.

## Pictures

Sky, field and rocks before and after the calm backgrounds, 1600 x 900 on Intel UHD graphics, one picture in the first and in the last round, better of two runs:

| Arena | Before | After |
| --- | --- | --- |
| Crossing | 9.3, 10.0 ms | 8.5, 8.4 ms |
| Pistons | 9.8, 9.9 ms | 9.3, 9.2 ms |
| Market Day | 9.8, 9.9 ms | 9.5, 9.5 ms |

## Faster drawing (0.36.1)

Before is 0.35.0. On the owner's laptop in Edge, while other work was running, so compare only inside one line. RTX is the RTX 3050 Ti of the same laptop.

One picture at 1920 x 1080 on its way to the screen, 12 cards each at 4 against 4, 4 cards in Shoebox:

| Card, arena | Before | After |
| --- | --- | --- |
| Intel UHD, Flamingo Crossing, 4 against 4 | 26.9 ms | 23.6 ms |
| Intel UHD, Market Day, 4 against 4 | 26.4 ms | 20.7 ms |
| Intel UHD, Shoebox, 1 against 1 | 21.6 ms | 16.8 ms |
| RTX, Waffle, 4 against 4 | 23.6 ms | 20.0 ms |
| RTX, Shoebox, 1 against 1 | 14.1 ms | 12.0 ms |

- Of that, the glow in the last step and 10 bits before the smoothing save 3 to 4 ms on Intel and 1.6 ms on the RTX, a shadow map without colour 0.5 ms, a canvas that one cannot see through 0.5 to 0.7 ms on Intel.
- On Intel, about half of a picture is spent after the scene, also in an empty arena.
- 11 bits per colour for the scene: about 3 ms more, but what is just bright enough to glow falls below the limit by rounding. Not in the game.
- No gain: fewer reads for the smoothing, no work for the lights of explosions while they are off, characters before the arena, fewer calls to the graphics card.

Start of the page with nothing kept in the browser, and the picture that takes longest after GO:

| | Intel UHD | Intel UHD, processor slowed down to a quarter | RTX |
| --- | --- | --- | --- |
| First picture of the match behind the menu | 3.4 > 2.3 s | 7.4 > 4.7 s | 11.2 > 7.8 s |
| Longest standstill until then | 2.0 > 1.3 s | 3.6 > 3.2 s | 5.7 > 5.5 s |
| Longest picture after GO | 401 > 57 ms | 452 > 244 ms | 440 > 62 ms |

Arenas in their largest version, Intel UHD:

| | Before | After |
| --- | --- | --- |
| Building one, mean of 15 | 147 ms | 28 ms |
| Building the slowest: before Waffle, after Stuck Again | 271 ms | 73 ms |
| Arenas whose first picture takes more than 50 ms | 12 of 54 | 3 of 54: Laundry Day, The Carpet Is Lava, The Cat |
| Memory of the shapes of all 54 | 620 MB | 171 MB |

Work of the graphics card for one picture, Intel UHD, 1600 x 900, 4 against 4: lobby 14.2 > 0 ms, card pick 14.6 > 0 ms, options 18.6 > 0.1 ms, a pause after 10 seconds 20.5 > 1.3 ms.

## Many bullets

Time per picture to place and send bullets, 1600 x 900, Intel UHD graphics, median of 80 pictures:

| Bullets | Before | After |
| --- | --- | --- |
| 468 | 0.8 ms | 0.3 ms |
| 1170, the most in 1v1 | 1.9 ms | 0.5 ms |
| 4680, the most in 4v4 | 7.8 ms | 1.9 ms |

The whole picture takes 12.5 ms without bullets, 13.5 ms with 1170 and 19.8 ms with 4680.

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

## Letters (0.33.1)

Turkish needs ğ, ş, İ (and ı in the small font), which were missing. They are built from parts of the same fonts with fontTools 4.65.0 (`scripts/letters.py`): the bow of ğ is the capital U with short arms, hook and dot come from ç and i. The 237 and 211 old letters have the same outline and width as before, and about 59,000 pairs of letters the same distance. Bagel Fat One grew from 24,376 to 24,916 bytes, the small font from 30,892 to 31,288. The license of Londrina Solid (SIL OFL) reserves its name, the one of Bagel Fat One reserves none.
