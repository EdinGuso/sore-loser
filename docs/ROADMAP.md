# Roadmap

What is planned and which bugs are known, in order. One line each where possible. Remove an entry when it is done. Decisions and their reasons go to docs/CHANGELOG.md, numbers and sources to docs/research/.

## Next
1. Guests work out all flying bullets by themselves, so that the host sends much less. Then more than 400 bullets for each player could fit: today the host sends the place of every bullet 20 to 30 times a second.
2. A mark on GitHub for every published version, and a page to try a branch before it is merged.

Whenever there is time: play online with friends on different networks, each hosting once. Does the fairness fix feel right, above all being hit just after reaching cover? It was only tuned with bots and tested with several browsers on one PC.

## Later
- Free-for-all with up to 4 players.
- The host can remove somebody during a match, today only end it for everybody.
- More than 8 players. The computer of the host would have to send more, so this probably needs a rented server and larger arenas.
- Choose the colours of the teams. Today the own team is always orange.
- Old arenas with a twist: variants with a real change, and not only other colours.
- Two more ideas for arenas: a paper theatre where shots tear holes and one sees only shadows, and a meadow where walking sheep are the only cover.
- Watch in real matches, because bots cannot tell: epic Big Shot (two of them knock out somebody with 100 health in one hit), Umbrella Policy (in most of the strongest builds), Scatterbrain with Umbrella Policy, Excuse Me with Scatterbrain (154 damage a touch with two epic ones), Cold Feet (three copies leave 34% of the speed), giants, long matches now that percentages multiply, Seeker, One and Done with Big Shot, Glass Jaw or Straight Answer (one hit wins), all block cards together, Rush Hour, Blank Cheque with Vampire, and in 4 against 4 whether the losing team catches up too easily. Clingy with rare Rubber Rounds, also with Boom, Late Bloomer or Sore Loser: models of people who aim badly win 69 to 86% one against one. First knobs are in `src/sim/cards/cards.ts` and in `POWER` in `src/sim/config.ts`. Numbers are in docs/research/.
- Ask after some evenings whether cards for jumps still annoy with Frequent Flyer, or three epic Spring Chickens: with them somebody can still live on the energy field. Numbers are in docs/research/balance.md. (found 2027-01-01)
- Watch among the new cards: Do Not Disturb and Clearance Sale (people can push off edges and choose the moment, bots do not), Vacuum Cleaner with a high
  fire rate, Clingy at narrow places, Echo Chamber with One and Done. And Special Delivery: whether the 0.65 seconds in which its piano hangs are enough for people to get away or block, also below low roofs.
- Watch since 0.44.0: Through and Through with Clingy or epic Boom (models of people who know where the others are win 61 to 66%), Excuse Me with three epic Scatterbrains (about 323 damage a touch), and Recoil Therapy in light air, where somebody with Fast Hands or a second copy can stay up for good. (found 2027-01-02)
- Ideas for arenas that would need new mechanics or lose their joke without them: a room whose ceiling is the floor of the others, a tower without a bottom, the inside of a washing machine, a box that turns, foam up to the ears, a giant pudding, a seesaw, a lens that makes people bigger.
- More card ideas: Group Hug (slow healing near teammates, needs a limit per fight), and hits that pull the enemy closer.
- For any new arena: only with what the game has (lift pads, belts, light air, glass, ice, jelly, sheets, and platforms that move by the clock), or the owner decides first. No ramps, slides or automatic stairs, because a slope would change how everybody
  moves everywhere. No place may need a jump card, no two may feel alike, and there are four fair places to start, so that free-for-all can use it.
- Mend these looks together with the new looks of the cards: Switcheroo colours the whole figure like the other team when somebody looks from that side, and in team matches that can cost a friend a bullet. With 5 or 6 of the same card, belts, straps and headbands stand away from the body, and the birds of Early Bird hang beside the head. The red end of the gun hides the barrels of Scatterbrain. Late Bloomer, Highlighter, Slow News and Spicy Rounds look nearly the same with every further copy, only larger. (found 2027-01-01)
- Mend the look of Switcheroo first among the looks: since 0.45.0 the camera flies to the winner, and then half of them has the colour of the other team. (found 2027-01-02)
- Say on the end screen what each award counts. Today there is a sign, a number and a title, and the rest comes only with the mouse. (found 2027-01-02)
- New photos of the arenas with lift pads, with `npm run photos`: they still show the rings from before 0.40.2. (found 2027-01-02)
- A rented server only if and when it is needed.
- Bugs that only the guest sees are not in a recording. Record the guest's side too, if such bugs turn up.
- Left over from the clean-up, to be taken when it helps: describe only one side of an arena and turn it for the other.

## Known bugs
The most noticeable first.
- Whoever opens the options right after the page has loaded sees the picture stand still for 0.3 to 1.2 seconds, two or three times. Probably the photos of the arenas, not proven. (found 2027-01-02)
- Now and then the picture stops once for 0.5 to 1.1 seconds, about a second after GO. The cause is not known, and it happened before 0.46.0, too. (found 2027-01-02)
- Bots lose clearly against somebody who jumps twice all the time in the open: 70% for the jumper in Ski Lift, 79% against hard bots. Tried only there. (found 2027-01-02)
- The smaller team still loses more often in spite of its extra health: bots won 31% of the fights at 1 against 2 and at 2 against 3. (found 2026-12-28)
- With a delay of 150 ms, the host wins 57% of the fights in The Archive and 40% in Glass House between equal bots. The other arenas are close to 50%. (found 2026-12-29)
- In Flying Trapeze and Walk the Plank the player with delay has an advantage: with 150 ms a guest won 57% of the fights between two equal bots, without delay both are even. In Thin Ice at two against two it is smaller: guests with 150 ms won 52 to 54%. (found 2026-12-31)
- Strong builds still make the picture flash more often than three times a second. Worst at 4 against 4, when everybody has Family Pack, epic Boom, rare Rubber Rounds and epic Scatterbrain: with calm effects 65% of the time, before 0.37.0 33%, and with the least flashing 10%, in the brightest arenas up to 44% (The Wave, calm effects 83%). Most of it comes from the many bright bullets, which stay as they are with normal and calm effects (owner). That is for a camera that stands still: with the view of a player it is 86% with calm effects and 74% with the least flashing, and 66% come from the moving view alone. One against one with Clingy in place of Family Pack it is 14%, before 5%, and with calm effects 5%, before 4%. In Occupied it is worse: 68 to 79% at 1 against 1 with the cards of the worst case. Up to 10 points can be chance. Most of this was measured before 0.44.0: since then Family Pack has three small bullets and not five, and since 0.47.0 each player can have 400 bullets in the air and not 140. Numbers are in docs/research/picture-and-sound.md. (found 2027-01-01)
- Normal and calm effects have flashes of a strong red, for example in Pinball and Market Day. They count on their own, also when they are weak. Numbers are in docs/research/picture-and-sound.md. Old. (found 2027-01-02)
- With a delay of 150 ms, one shot of a guest at near cover with epic Boom, two Family Packs, epic Scatterbrain and Through and Through does a third more damage than without delay, and throws the shooter 3 m up. (found 2027-01-02)
- Two open tabs: the one that saves last writes its old settings over the newer ones, also the choice of less flashing. (found 2027-01-02)
- The connection to the host sometimes never opens. Seen only on GitHub's machines. One cause is mended since 0.48.0: nothing tried again when the connection service did not answer. Not known whether it was that one. (found 2026-12-28)
- When the connection service falls silent for a host who already has a code, new friends cannot join for about 4 minutes, and read that there is no open game with this code. Whoever is in plays on. Seen in Edge, and it was always so. (found 2027-01-02)
- End screen, all rare: a loser with a tower of hats can have their name on the score (3 of 53 long matches at 4 against 4), a tiny loser behind a giant winner cannot be seen, and "... has left" covers the nickname of the winner. (found 2027-01-02)
- A recording takes about 210 MB of memory per hour with 8 players (measured over 10 minutes). Nobody has tried a match of several hours. (found 2026-12-28)
- In many arenas the energy field can still throw somebody against a platform from below, in gaps between platforms. Rare, and each place needs its own mend. (found 2027-01-01)
- Bots of 240% size and more often do not get back up after a fall in the large Bad Neighbours: 97 of 142 falls in front of the houses are deadly. (found 2027-01-01)
- At 180% size, 5.5% of the bots push against something for 2 seconds in Snack Machine. (found 2027-01-02)
- Four presses of Tab within 60 ms in Anger Management can end in the pause. (found 2027-01-02)
