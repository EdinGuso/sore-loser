# Roadmap

What is planned and which bugs are known, in order. One line each where possible. Remove an entry when it is done. Decisions and their reasons go to docs/CHANGELOG.md, numbers and sources to docs/research/.

## Next
1. Explore a better way to teach new players the game. A mouse on the shield shows how to block until somebody has done it once, but the owner feels that there is something better than a sign. Not together with the introduction of an arena, because both at once is confusing.
2. Four rare card cases, each one to be talked through first: the second Heavy Landing gives only half of what it says, Late Bloomer does not help explosions and small bullets, Rush Hour keeps an enemy Vacuum Cleaner open twice as long, and one more quick gun can make
    a storm of bullets weaker.
3. A mark on GitHub for every published version, and a page to try a branch before it is merged.

Whenever there is time: play online with friends on different networks, each hosting once. Does the fairness fix feel right, above all being hit just after reaching cover? It was only tuned with bots and tested with several browsers on one PC.

## Later
- Free-for-all with up to 4 players.
- The host can remove somebody during a match, today only end it for everybody.
- More than 8 players. The computer of the host would have to send more, so this probably needs a rented server and larger arenas.
- Choose the colours of the teams. Today the own team is always orange.
- Old arenas with a twist: variants with a real change, and not only other colours.
- Two more ideas for arenas: a paper theatre where shots tear holes and one sees only shadows, and a meadow where walking sheep are the only cover.
- Shots at you sound louder than the rest of a wild fight.
- Test other browsers on GitHub: Firefox, and WebKit, which Safari is built on. A few tests first: start a match, pick a card, and play Edge against Firefox online.
- Watch in real matches, because bots cannot tell: epic Big Shot (two of them knock out somebody with 100 health in one hit), Umbrella Policy (in most of the strongest builds), Scatterbrain with Umbrella Policy, Excuse Me with Scatterbrain (154 damage a touch with two epic ones), Cold Feet (three copies leave 34% of the speed), giants, long matches now that percentages multiply, Seeker, One and Done with Big Shot, Glass Jaw or Straight Answer (one hit wins), all block cards together, Rush Hour, Blank Cheque with Vampire, and in 4 against 4 whether the losing team catches up too easily. First knobs are in `src/sim/cards/cards.ts` and in `POWER` in `src/sim/config.ts`. Numbers are in docs/research/.
- Ask after some evenings whether cards for jumps still annoy with Frequent Flyer, or three epic Spring Chickens: with them somebody can still live on the energy field. Numbers are in docs/research/balance.md. (found 2027-01-01)
- Watch among the new cards: Do Not Disturb and Clearance Sale (people can push off edges and choose the moment, bots do not), Vacuum Cleaner with a high
  fire rate, Clingy at narrow places, Echo Chamber with One and Done. And Special Delivery: whether the 0.65 seconds in which its piano hangs are enough for people to get away or block, also below low roofs.
- Ideas for arenas that would need new mechanics or lose their joke without them: a room whose ceiling is the floor of the others, a tower without a bottom, the inside of a washing machine, a box that turns, foam up to the ears, a giant pudding, a seesaw, a lens that makes people bigger.
- More card ideas: Group Hug (slow healing near teammates, needs a limit per fight), and hits that pull the enemy closer.
- For any new arena: only with what the game has (lift pads, belts, light air, glass, ice, jelly, sheets, and platforms that move by the clock), or the owner decides first. No ramps, slides or automatic stairs, because a slope would change how everybody
  moves everywhere. No place may need a jump card, no two may feel alike, and there are four fair places to start, so that free-for-all can use it.
- The gust in Laundry Day has no sound yet.
- Every hit should tick, also with very fast guns: today, hits closer than 0.07 s are one tick, so from 13 shots a second on some are silent (at 0.05 s every hit would tick up to 15 a second). To be explored. (found 2026-12-31)
- A setting for the field of view, and one for the picture quality (low, normal, high) for weak computers.
- The arrows on the papers beside the card pick say higher or lower, and the colour and shape of the label say better or worse. Today an arrow up means better, so a reload time that gets shorter has one, and a new player read it as "more". The same everywhere where a value of a player changes.
- Review the awards at the end of a match with the owner. Sore Loser (most cards) seems redundant, because whoever loses gets the cards anyway. The others are Return to Sender, Last One Standing, Gravity's Friend, Sharp Eye, Bullet Rain and Sponge.
- Small extras from the design: titles for builds, the camera turning to the winner, dressed characters in the lobby.
- The damage on the end screen also counts what went beyond the opponent's health.
- A rented server only if and when it is needed.
- Bugs that only the guest sees are not in a recording. Record the guest's side too, if such bugs turn up.
- More tests for the limits for what a guest accepts from a host. (found 2026-12-30)
- Left over from the clean-up, to be taken when it helps:
  - Two browser tests at the same time on GitHub, and a new push stops the older run of the same pull request.
  - Replay every arena with 3 instead of 7 fun modifiers. Only if the tests are still too slow, because some pairs are then never played.
  - Describe only one side of an arena and turn it for the other.
  - Names for questions that the rules ask again and again, such as whether a place is above a block.
  - One place that decides who holds the mouse.
  - Take out three rules of the bots that changed nothing before 0.32.0, after measuring again: braking on ice, waiting for a steady aim, and leaving by the nearest side below a platform.
  - The tests on several machines at GitHub. Hardly needed once they are faster.

## Known bugs
The most noticeable first.
- In Going Up, whoever falls off the outer edge where the street meets a house (0.75 m at four places) can be thrown under the ground and lose 60 health or more. (found 2026-12-29)
- Thin Ice at two against two: opponents see each other at the start, and in 45% of the fights somebody is hit in the first second. Occupied was mended by swapping two places. (found 2026-12-31)
- Whoever falls between or behind the houses of Bad Neighbours often needs more than 12 seconds to get back up: in 77% of the tries in the small version and 40% in the large one. (found 2026-12-31)
- Falls in Snack Machine and Who Ate the Middle? are deadly for bots in 66 to 82% of the tries, from random places at the edge and in the holes. (found 2027-01-01)
- Bots hardly hit somebody who stands on a lift pad and only lets it throw them up and down: in the chimneys of Stuck Again, on most pads of Flying Trapeze, also in Hourglass and Treehouse. The end of a long fight stops it. (found 2026-12-31)
- The smaller team still loses more often in spite of its extra health: bots won 31% of the fights at 1 against 2 and at 2 against 3. (found 2026-12-28)
- Guests with a very high delay are at a disadvantage: against bots of the same strength, the host's team won 65% of the fights one
  against one at 250 ms and 59% when two guests with 200 ms played against two without delay. At 200 ms one against one it was 54%. (found 2026-12-28)
- With a delay of 150 ms, the host wins 57% of the fights in The Archive and 40% in Glass House between equal bots. The other arenas are close to 50%. (found 2026-12-29)
- In Flying Trapeze and Walk the Plank the player with delay has an advantage: with 150 ms a guest won 57% of the fights between two equal bots, without delay both are even. (found 2026-12-31)
- A recording takes about 210 MB of memory per hour with 8 players (measured over 10 minutes). Nobody has tried a match of several hours. (found 2026-12-28)
- A recording does not replay correctly any more after a basic value of the gun or the shield in `src/sim/config.ts` was changed, although the recording holds the old values, because `src/sim/cards/cards.ts` copies them when it is loaded. (found 2026-12-30)
- Extreme values, such as explosions of 32 m, run off the paper of the receipts. (found 2026-12-31)
- Bots from 200% size walk around a wall of glass that is already broken, because `leaveOut` in `src/sim/bots/grid.ts` looks only 1.5 m around it. Half of the body and 1.05 m instead was tried and mends nearly all of it. For the next pull request about bots. (found 2027-01-01)
