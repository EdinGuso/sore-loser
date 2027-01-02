# Roadmap

What is planned and which bugs are known, in order. One line each where possible. Remove an entry when it is done. Decisions and their reasons go to docs/CHANGELOG.md, numbers and sources to docs/research/.

## Next
1. Explore a better way to teach new players the game. A mouse on the shield shows how to block until somebody has done it once, but the owner feels that there is something better than a sign. Not together with the introduction of an arena, because both at once is confusing.
2. Raise the limit of bullets in the air, today 140 for each player, as far as speed and network allow. First send less: guests can work out flying bullets by themselves.
3. A mark on GitHub for every published version, and a page to try a branch before it is merged.

Whenever there is time: play online with friends on different networks, each hosting once. Does the fairness fix feel right, above all being hit just after reaching cover? It was only tuned with bots and tested with several browsers on one PC.

## Later
- Free-for-all with up to 4 players.
- The host can remove somebody during a match, today only end it for everybody.
- More than 8 players. The computer of the host would have to send more, so this probably needs a rented server and larger arenas.
- Choose the colours of the teams. Today the own team is always orange.
- Old arenas with a twist: variants with a real change, and not only other colours.
- Two more ideas for arenas: a paper theatre where shots tear holes and one sees only shadows, and a meadow where walking sheep are the only cover.
- Watch in real matches, because bots cannot tell: epic Big Shot (two of them knock out somebody with 100 health in one hit), Umbrella Policy (in most of the strongest builds), Scatterbrain with Umbrella Policy, Excuse Me with Scatterbrain (154 damage a touch with two epic ones), Cold Feet (three copies leave 34% of the speed), giants, long matches now that percentages multiply, Seeker, One and Done with Big Shot, Glass Jaw or Straight Answer (one hit wins), all block cards together, Rush Hour, Blank Cheque with Vampire, two Tactical Retreats (somebody can stay in the air for good), and in 4 against 4 whether the losing team catches up too easily. Clingy with rare Rubber Rounds, also with Boom, Late Bloomer or Sore Loser: models of people who aim badly win 69 to 86% one against one. First knobs are in `src/sim/cards/cards.ts` and in `POWER` in `src/sim/config.ts`. Numbers are in docs/research/.
- Ask after some evenings whether cards for jumps still annoy with Frequent Flyer, or three epic Spring Chickens: with them somebody can still live on the energy field. Numbers are in docs/research/balance.md. (found 2027-01-01)
- Watch among the new cards: Do Not Disturb and Clearance Sale (people can push off edges and choose the moment, bots do not), Vacuum Cleaner with a high
  fire rate, Clingy at narrow places, Echo Chamber with One and Done. And Special Delivery: whether the 0.65 seconds in which its piano hangs are enough for people to get away or block, also below low roofs.
- Ideas for arenas that would need new mechanics or lose their joke without them: a room whose ceiling is the floor of the others, a tower without a bottom, the inside of a washing machine, a box that turns, foam up to the ears, a giant pudding, a seesaw, a lens that makes people bigger.
- More card ideas: Group Hug (slow healing near teammates, needs a limit per fight), and hits that pull the enemy closer.
- For any new arena: only with what the game has (lift pads, belts, light air, glass, ice, jelly, sheets, and platforms that move by the clock), or the owner decides first. No ramps, slides or automatic stairs, because a slope would change how everybody
  moves everywhere. No place may need a jump card, no two may feel alike, and there are four fair places to start, so that free-for-all can use it.
- Every hit should tick, also with very fast guns: today, hits closer than 0.07 s are one tick, so from 13 shots a second on some are silent (at 0.05 s every hit would tick up to 15 a second). To be explored. (found 2026-12-31)
- Review the awards at the end of a match with the owner. Sore Loser (most cards) seems redundant, because whoever loses gets the cards anyway. The others are Return to Sender, Last One Standing, Gravity's Friend, Sharp Eye, Bullet Rain and Sponge.
- Mend these looks together with the new looks of the cards: Switcheroo colours the whole figure like the other team when somebody looks from that side, and in team matches that can cost a friend a bullet. With 5 or 6 of the same card, belts, straps and headbands stand away from the body, and the birds of Early Bird hang beside the head. The red end of the gun hides the barrels of Scatterbrain. Late Bloomer, Highlighter, Slow News and Spicy Rounds look nearly the same with every further copy, only larger. (found 2027-01-01)
- Small extras from the design: titles for builds, the camera turning to the winner.
- A rented server only if and when it is needed.
- Bugs that only the guest sees are not in a recording. Record the guest's side too, if such bugs turn up.
- Left over from the clean-up, to be taken when it helps:
  - Describe only one side of an arena and turn it for the other.
  - Names for questions that the rules ask again and again, such as whether a place is above a block.
  - One place that decides who holds the mouse.

## Known bugs
The most noticeable first.
- Whoever is knocked off the back of a mountain in Ski Lift often does not get back up: the edge is at 6 m, and the energy field throws only up to 3.7 m. Of all falls in this arena, 26% were deadly for bots and 53% for a model of a person, nearly all at the two back edges. (found 2027-01-01)
- The smaller team still loses more often in spite of its extra health: bots won 31% of the fights at 1 against 2 and at 2 against 3. (found 2026-12-28)
- With a delay of 150 ms, the host wins 57% of the fights in The Archive and 40% in Glass House between equal bots. The other arenas are close to 50%. (found 2026-12-29)
- In Flying Trapeze and Walk the Plank the player with delay has an advantage: with 150 ms a guest won 57% of the fights between two equal bots, without delay both are even. In Thin Ice at two against two it is smaller: guests with 150 ms won 52 to 54%. (found 2026-12-31)
- Strong builds still make the picture flash more often than three times a second. Worst at 4 against 4, when everybody has Family Pack, epic Boom, rare Rubber Rounds and epic Scatterbrain: with calm effects 65% of the time, before 0.37.0 33%, and with much less flashing 10%, in the brightest arenas up to 44% (The Wave, calm effects 83%). Most of it comes from the many bright bullets, which stay as they are with normal and calm effects (owner). That is for a camera that stands still: with the view of a player it is 86% with calm effects and 74% with much less flashing, and 66% come from the moving view alone. One against one with Clingy in place of Family Pack it is 14%, before 5%, and with calm effects 5%, before 4%. In Occupied it is worse: 68 to 79% at 1 against 1 with the cards of the worst case. Up to 10 points can be chance. Numbers are in docs/research/picture-and-sound.md. (found 2027-01-01)
- Three arenas still begin with a hitch: Laundry Day, The Carpet Is Lava and The Cat. Their first picture takes more than 50 ms on weak graphics. (found 2027-01-01)
- After the page was loaded again, the connection to the host sometimes never opens. Seen twice, only on GitHub's machines, and the cause is not known. Joining tries again every 5 seconds since 0.11.2. (found 2026-12-28)
- A recording takes about 210 MB of memory per hour with 8 players (measured over 10 minutes). Nobody has tried a match of several hours. (found 2026-12-28)
- In real fights one against one, a guest sees up to a tenth fewer explosions than the host. The cause is not known, and it was so before 0.37.0, too. (found 2027-01-01)
- When two players with Switcheroo both block, they change places twice and stand where they began. Rare. (found 2027-01-01)
- Bots that fall off beyond the two ends of Snack Machine often do not find back around the side wall: 41 to 56% of those falls are deadly. In fights hardly anybody gets there. (found 2027-01-01)
- The way search of bots counts a rise above 1.9 m as a high jump without room for rounding (`rise > 1.9 / air` in `src/sim/bots/grid.ts`). So an arena that is moved up or down as a whole can change the ways of bots. (found 2027-01-01)
- With a delay of 100 ms or more, the small bullets of Family Pack jump half a metre once on the screen of a guest. (found 2027-01-01)
- In many arenas the energy field can still throw somebody against a platform from below, in gaps between platforms. Rare, and each place needs its own mend. (found 2027-01-01)
- Bots of 240% size and more hardly ever get back up after a fall in the large Bad Neighbours: 92% of those falls are deadly. (found 2027-01-01)
- Bots walk around single broken crates in Overpacked, on 8 to 10% of their ways. Harmless. (found 2027-01-01)
