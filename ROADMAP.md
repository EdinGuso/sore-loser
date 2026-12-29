# Roadmap

What is planned and which bugs are known, in order. One line each where possible. Remove an entry when it is done. Decisions and their reasons go to CHANGELOG.md, numbers and sources to docs/research.md.

## Next
High priority:
1. Many more arenas: about 30 for every team size. Today it is 15 for 1 against 1, 23 for 2 against 2, 18 for 3 against 3 and 12 for 4 against 4, but a normal match has 10 to 27 fights. The first of four waves is done. 20 new ones are left in three waves, one pull request each. The owner has seen sketches of all of them and chosen:

   | Wave | With a special idea | Simple ones | For 1 against 1 afterwards | For 4 against 4 |
   | --- | --- | --- | --- | --- |
   | 2 | Pop-up Book (a page turns, and the castle is a sea), Say Aaah (inside a mouth) | The Archive, Bad Neighbours, Checkout, Cinnamon Roll, Overpacked | 20 | 18 |
   | 3 | The Cat (sits at the table, the paw comes down at fixed times), Big Numbers (the arena is the score) | Cheese, Going Up, Hourglass, Kitchen Scales, Plughole | 25 | 25 |
   | 4 | Laundry Day (sheets stop eyes, not bullets) | Sock Drawer, and four of Barbecue, Snack Machine, Squeeze Box, Under the Bed and Waffle, chosen after playing the others | 30 | 31 |

   - Only with what the game has: lift pads, belts, light air, glass, ice, jelly and platforms that move by the clock. If one needs more, the owner decides first. No ramps, slides or automatic stairs, because a slope would change how everybody moves everywhere.
   - Each simple arena has a small and a large version (`large` in src/sim/arenas.ts), and the size of the teams decides before the match. No place may need a jump card.
   - No two may feel alike. Every new arena has four fair places to start, so that free-for-all can use it.

Middle priority:

2. Tidy up the options. Nothing exists twice: gravity and the modifier Moon, health and Glass bones, more damage and less health. One option for how good the cards are instead of "card luck" and "which cards". Modes and fun modifiers are clearly different: Moon is both, and Chaos is mostly Surprise. The setting `dash` that nothing uses goes away.
3. Who loses the connection during a match gets their place back from the bot at the next fight, instead of waiting in the lobby until the match is over. One against one also waits up to a minute for them, with a button to play on with a bot. Today it waits 12 seconds.
4. Free-for-all with up to 4 players.
5. The host can remove somebody during a match, today only end it for everybody. And players can change their name in the lobby, also who came by link for the first time.

Low priority:

6. The known bugs below, from the top.

Whenever there is time: play online with friends on different networks, each hosting once. Does the fairness fix feel right, above all being hit just after reaching cover? It was only tuned with bots and tested with several browsers on one PC.

## Later
- Watch in real matches, because bots cannot tell: epic Big Shot (two of them knock out somebody with 100 health in one hit), Umbrella Policy (in most of the strongest builds), Scatterbrain with Umbrella Policy, Cold Feet (three copies leave 34% of the speed), giants, long matches now that percentages multiply, Seeker, One and Done with Big Shot, Glass Jaw or Straight Answer (one hit wins), all block cards together, Rush Hour, Blank Cheque with Vampire, how often Sore Loser makes a draw, and in 4 against 4 whether the losing team catches up too easily. First knobs are in `src/sim/cards.ts` and in `POWER` in `src/sim/config.ts`. Numbers are in docs/research.md.
- Watch among the new cards: Do Not Disturb and Clearance Sale (people can push off edges and choose the moment, bots do not), Vacuum Cleaner with a high
  fire rate, Clingy at narrow places, Echo Chamber with One and Done, and whether a piano every 4 seconds is funny or tiring.
- Ideas for arenas that would need new mechanics or lose their joke without them: sheep as cover that run away, shadows on paper walls, a room whose ceiling is the floor of the others, a tower without a bottom, the inside of a washing machine, a box that turns, foam up to the ears, a giant pudding, a seesaw, a lens that makes people bigger, falling dominoes.
- More card ideas: Group Hug (slow healing near teammates, needs a limit per fight), and hits that pull the enemy closer.
- Bots do not run from an open Vacuum Cleaner and do not avoid slime.
- Bots do not plan ways over platforms that move, and do not shoot a wall of glass that is in their way. When a floor of glass has broken, they do not plan a jump across the hole.
- Small extras from the design: titles for builds, the camera turning to the winner, dressed characters in the lobby.
- The damage on the end screen also counts what went beyond the opponent's health.
- A rented server only if and when it is needed.
- Bugs that only the guest sees are not in a recording. Record the guest's side too, if such bugs turn up.

## Known bugs
The most noticeable first.
- Guests miss some of their own events online, so a sound or an effect is sometimes missing for them. In three matches they got 6 to 23% fewer of their own jumps than the host, and in one match 21 of 63 and 18 of 63 of their own reflections. The cause is in src/sim. (found 2026-12-28)
- In first person, the camera of the introduction jumps instead of flying down at 4 of 8 places in Two Castles. (found 2026-12-28)
- The smaller team still loses more often in spite of its extra health: bots won 31% of the fights at 1 against 2 and at 2 against 3. (found 2026-12-28)
- Guests with a very high delay are at a disadvantage: against bots of the same strength, the host's team won 65% of the fights one
  against one at 250 ms and 59% when two guests with 200 ms played against two without delay. At 200 ms one against one it is even. (found 2026-12-28)
- Keep the Change throws many kept bullets in a wide fan: with 25 of them, 92 of 163 damage arrive 3.5 m away. (found 2026-12-29)
- In windows under 1000 pixels wide, some text of the card pick is only about 12 pixels high. (found 2026-12-29)
- If nobody does anything at all, both sides fall in the same step at the time limit. That is a draw, and it repeats for good. (found 2026-12-28)
- The guest very rarely sees one of its own explosions twice: 1 of 535 in a test with explosive cards. Only the picture is affected. (found 2026-12-28)
- A recording takes about 210 MB of memory per hour with 8 players (measured over 10 minutes). Nobody has tried a match of several hours. (found 2026-12-28)
- Bots hardly ever fall off the arenas with a large floor. (found 2026-12-28)
