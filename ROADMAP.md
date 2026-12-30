# Roadmap

What is planned and which bugs are known, in order. One line each where possible. Remove an entry when it is done. Decisions and their reasons go to CHANGELOG.md, numbers and sources to docs/research.md.

## Next
One pull request each, in this order:

1. A safety net of tests: a list of all numbers of cards, tuning and arenas, so that a wrong one shows. Lost messages to guests about effects, glass and cards get noticed, and so do bots that stand still in teams. One browser test opens every arena.
2. Two legendary cards and one arena less. Sore Loser: a ghost for 3.5 seconds, and whoever knocks somebody out in that time is back with a quarter of the health. Special Delivery: one large, very fast piano when an opponent drops below half health, once for
   each opponent and fight. Cinnamon Roll goes. And numbers that are wrong today: the hit rate at the end of a match, papers that leave out gravity and the option for falling, and "better cards" when only simple ones are allowed.
3. Playing with friends: change your name in the lobby. After a stutter people glide back instead of jumping, and a small sign shows whose connection it is. Guests are told when the host ends the match, and their note about the internet address is right. Open
   lists in the options close with the Tab key, and the keys 1 2 3 work on French keyboards.
4. Small things on the screen: a slider for the size of the crosshair. It is missing in Anger Management after leaving a match during the 3, 2, 1. An old WON over the next introduction, GO over "not ready", notes that disappear too soon, "better cards" behind the
   eyes, award papers that no longer fall, long arena names for guests, names of opponents that are missing up close or show above a doll, and small patterns that flicker in Hourglass and Going Up. Better words for Hourglass, Glass bones, Springs, Quick and
   Excuse Me, and Laundry Day is no longer in the group Calm.

After that:

5. A large clean-up of the code and the tests: less of both, and easier to find one's way. First, because everything after it gets easier. The safety net has to be there before.
6. Nicer menus and settings, with new ones for picture and sound. Ideas with pictures first. With it: the chosen word in the options that disappears (yellow on yellow), and whether the arena groups Small and Large still help, since most arenas have two sizes.
7. Arenas where moving around is the challenge, like parkour. Five or six ideas first. No place may need a jump card.
8. Mends in arenas: steam above the tiles of Occupied instead of walls that nobody sees, and starting places there where nobody is shot at once at 2 against 2. A more golden Market Day. A post in Going Up that looks like cover, but lets shots through.
9. Show new players how to block. Not together with the introduction of an arena, because both at once is confusing.
10. Six rare card cases, each one to be talked through first: the second Heavy Landing gives only half of what it says, Late Bloomer does not help explosions and small bullets, Rush Hour keeps an enemy Vacuum Cleaner open twice as long, one more quick gun can make
    a storm of bullets weaker, Switcheroo sometimes puts large players on a roof, and players above 240% cannot leave the street in Bad Neighbours.
11. Unpaid Intern shoots through ceilings, because it floats so high that it is already on the next floor.
12. Guests miss some of their own sounds and effects, see the known bugs.
13. A mark on GitHub for every published version, and a page to try a branch before it is merged.

Whenever there is time: play online with friends on different networks, each hosting once. Does the fairness fix feel right, above all being hit just after reaching cover? It was only tuned with bots and tested with several browsers on one PC.

## Later
- Free-for-all with up to 4 players.
- The host can remove somebody during a match, today only end it for everybody.
- More than 8 players. The computer of the host would have to send more, so this probably needs a rented server and larger arenas.
- Choose the colours of the teams. Today the own team is always orange.
- Old arenas with a twist: variants with a real change, and not only other colours.
- Three more ideas for arenas: a paper theatre where shots tear holes and one sees only shadows, a meadow where walking sheep are the only cover, and a barbecue.
- Shots at you sound louder than the rest of a wild fight.
- Test other browsers on GitHub: Firefox, and WebKit, which Safari is built on. A few tests first: start a match, pick a card, and play Edge against Firefox online.
- Watch in real matches, because bots cannot tell: epic Big Shot (two of them knock out somebody with 100 health in one hit), Umbrella Policy (in most of the strongest builds), Scatterbrain with Umbrella Policy, Excuse Me with Scatterbrain (154 damage a touch with two epic ones), Cold Feet (three copies leave 34% of the speed), giants, long matches now that percentages multiply, Seeker, One and Done with Big Shot, Glass Jaw or Straight Answer (one hit wins), all block cards together, Rush Hour, Blank Cheque with Vampire, how often Sore Loser makes a draw, and in 4 against 4 whether the losing team catches up too easily. First knobs are in `src/sim/cards.ts` and in `POWER` in `src/sim/config.ts`. Numbers are in docs/research.md.
- Watch among the new cards: Do Not Disturb and Clearance Sale (people can push off edges and choose the moment, bots do not), Vacuum Cleaner with a high
  fire rate, Clingy at narrow places, Echo Chamber with One and Done, and whether a piano every 4 seconds is funny or tiring.
- Ideas for arenas that would need new mechanics or lose their joke without them: a room whose ceiling is the floor of the others, a tower without a bottom, the inside of a washing machine, a box that turns, foam up to the ears, a giant pudding, a seesaw, a lens that makes people bigger, falling dominoes.
- More card ideas: Group Hug (slow healing near teammates, needs a limit per fight), and hits that pull the enemy closer.
- For any new arena: only with what the game has (lift pads, belts, light air, glass, ice, jelly, sheets, and platforms that move by the clock), or the owner decides first. No ramps, slides or automatic stairs, because a slope would change how everybody
  moves everywhere. No place may need a jump card, no two may feel alike, and there are four fair places to start, so that free-for-all can use it.
- The gust in Laundry Day has no sound yet.
- Bots do not run from an open Vacuum Cleaner and do not avoid slime.
- Bots do not plan ways over platforms that move, and do not shoot a wall of glass that is in their way. When a floor of glass has broken, they do not plan a jump across the hole. They jump at gaps that are too wide, above all in Springs.
- Small extras from the design: titles for builds, the camera turning to the winner, dressed characters in the lobby.
- The damage on the end screen also counts what went beyond the opponent's health.
- A rented server only if and when it is needed.
- Plagiarism is worked out again for every picture. That only costs time in matches of about 30 rounds.
- Bugs that only the guest sees are not in a recording. Record the guest's side too, if such bugs turn up.

## Known bugs
The most noticeable first.
- Guests miss some of their own events online, so a sound or an effect is sometimes missing for them. In three matches they got 6 to 23% fewer of their own jumps than the host, and in one match 21 of 63 and 18 of 63 of their own reflections. The cause is in src/sim. (found 2026-12-28)
- With 3 or 4 in a team, a bot hops at the end of a wall for 4 to 14 seconds in about every fourth fight in Under the Bed and Cheese. Rarer and shorter also at the start in Kitchen Scales, at the trunk of Treehouse and with giants in The Archive. (found 2026-12-29)
- In Going Up, whoever falls into the shaft while the lift is up is thrown under a house, hits it and falls again, which often costs 60 health or more. (found 2026-12-29)
- In first person, the camera of the introduction jumps instead of flying down at 4 of 8 places in Two Castles. (found 2026-12-28)
- The smaller team still loses more often in spite of its extra health: bots won 31% of the fights at 1 against 2 and at 2 against 3. (found 2026-12-28)
- Guests with a very high delay are at a disadvantage: against bots of the same strength, the host's team won 65% of the fights one
  against one at 250 ms and 59% when two guests with 200 ms played against two without delay. At 200 ms one against one it was 54%. (found 2026-12-28)
- Keep the Change throws many kept bullets in a wide fan: with 25 of them, 92 of 163 damage arrive 3.5 m away. (found 2026-12-29)
- With a delay of 150 ms, the host wins 57% of the fights in The Archive and 40% in Glass House between equal bots. The other arenas are close to 50%. (found 2026-12-29)
- In windows under 1000 pixels wide, some text of the card pick is only about 12 pixels high. (found 2026-12-29)
- If nobody does anything at all, both sides fall in the same step at the time limit. That is a draw, and it repeats for good. (found 2026-12-28)
- The guest very rarely sees one of its own explosions twice: 1 of 535 in a test with explosive cards. Only the picture is affected. (found 2026-12-28)
- A recording takes about 210 MB of memory per hour with 8 players (measured over 10 minutes). Nobody has tried a match of several hours. (found 2026-12-28)
- The counter of the starting cards is one too high when everybody has taken a Mystery Box, because that is two cards. Mend: put the number of the pick into the match state, with the next change of the messages. (found 2026-12-30)
- In Snack Machine, bots do not find their way when everybody is larger than about 190%, so some of these fights last until the energy field rises. People can get everywhere. (found 2026-12-29)
- Bots hardly ever fall off the arenas with a large floor. (found 2026-12-28)
