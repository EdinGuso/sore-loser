# Roadmap

What is planned and which bugs are known, in order. One line each where possible. Remove an entry when it is done. Decisions and their reasons go to CHANGELOG.md, numbers and sources to docs/research.md.

## Next
High priority:
1. Two quick fixes. A jump must never make somebody slower: today it replaces the speed upwards instead of adding to it, so whoever presses jump from 0.1 s before to about 0.3 s after the energy field throws them up falls straight back into it (-7.1 m instead of 3.8 m in a test). Jump pads have the same problem. And bullets should fly out of the gun: they start at the head, and the picture slides over to there, so early in a match they seem to come out of the mouth.
2. New players understand which cards teammates and opponents take. Today those tickets show only symbols and numbers when several people pick. Without much text, mock-ups first. Also fix the tiny names and numbers with 8 people picking in a small window (1024 x 640, about 10 pixels).
3. Many more arenas: about 30 for every team size. Today it is 9 for 1 against 1, 17 for 2 against 2, 12 for 3 against 3 and 7 for 4 against 4, but a normal match has 10 to 27 fights. One task in these steps:
   - Experiments first, and the owner chooses what stays: ramps, stairs and slides, because jumping is the only way up today, two platforms far apart with narrow ways between them, a closed box, and other crazy ideas. Also arenas that open or close parts to fit the size of the teams, so that fewer than 44 new ones are needed.
   - New arenas by hand, and variants of the old ones with a real twist. No two may feel alike or like the same one in other colours.
   - Bots learn the new ways up, and to use lift pads. They rarely do where a double jump also gets them up.
   - Every new arena has four fair places to start, so that free-for-all can use it.
   - Lanes, Glass House, Market Day and Springs have a very similar pink sky since the backgrounds are calm. Three of them get their own colours.

Middle priority:

4. Tidy up the options. Nothing exists twice: gravity and the modifier Moon, health and Glass bones, more damage and less health. One option for how good the cards are instead of "card luck" and "which cards". Modes and fun modifiers are clearly different: Moon is both, and Chaos is mostly Surprise. The setting `dash` that nothing uses goes away.
5. Who loses the connection during a match gets their place back from the bot at the next fight, instead of waiting in the lobby until the match is over. One against one also waits up to a minute for them, with a button to play on with a bot. Today it waits 12 seconds.
6. Free-for-all with up to 4 players.
7. The host can remove somebody during a match, today only end it for everybody. And players can change their name in the lobby, also who came by link for the first time.

Low priority:

8. The known bugs below, from the top.

Whenever there is time: play online with friends on different networks, each hosting once. Does the fairness fix feel right, above all being hit just after reaching cover? It was only tuned with bots and tested with several browsers on one PC.

## Later
- Watch in real matches, because bots cannot tell: Seeker (in most of the strongest builds), One and Done with Big Shot, Glass Jaw or Straight Answer (one hit wins), Straight Answer, Slow News and Seeker (their bullets do not fall, which helps people from far away more than bots), Umbrella Policy, all block cards together, Rush Hour, Blank Cheque with Vampire, how often Sore Loser makes a draw, and in 4 against 4 whether the losing team catches up too easily. First knobs are in `src/sim/cards.ts` and in `POWER` in `src/sim/config.ts`. Numbers are in docs/research.md, measured before the ten new arenas.
- Watch among the new cards: Do Not Disturb and Clearance Sale (people can push off edges and choose the moment, bots do not), Vacuum Cleaner with quick
  reloads, Clingy at narrow places, Echo Chamber with One and Done, and whether a piano every 4 seconds is funny or tiring.
- More card ideas: Group Hug (slow healing near teammates, needs a limit per fight), and hits that pull the enemy closer.
- Bots do not run from an open Vacuum Cleaner and do not avoid slime.
- Small extras from the design: titles for builds, the camera turning to the winner, dressed characters in the lobby.
- The damage on the end screen also counts what went beyond the opponent's health.
- A rented server only if and when it is needed.
- Bugs that only the guest sees are not in a recording. Record the guest's side too, if such bugs turn up.

## Known bugs
The most noticeable first.
- Guests miss some of their own events online, so a sound or an effect is sometimes missing for them. In three matches they got 6 to 23% fewer of their own jumps than the host, and in one match 21 of 63 and 18 of 63 of their own reflections. The cause is in src/sim. (found 2026-12-28)
- In first person, the camera of the introduction jumps instead of flying down at 4 of 8 places in Two Castles. (found 2026-12-28)
- Tactical Retreat with a very fast reload climbs without end at the lowest gravity (40%): 522 m in a test. Each reload gives a jump back, and nothing limits the height. (found 2026-12-28)
- The smaller team still loses more often in spite of its extra health: bots won 31% of the fights at 1 against 2 and at 2 against 3. (found 2026-12-28)
- Guests with a very high delay are at a disadvantage: against bots of the same strength, the host's team won 65% of the fights one
  against one at 250 ms and 59% when two guests with 200 ms played against two without delay. At 200 ms one against one it is even. (found 2026-12-28)
- If nobody does anything at all, both sides fall in the same step at the time limit. That is a draw, and it repeats for good. (found 2026-12-28)
- The guest very rarely sees one of its own explosions twice: 1 of 535 in a test with explosive cards. Only the picture is affected. (found 2026-12-28)
- A recording takes about 210 MB of memory per hour with 8 players (measured over 10 minutes). Nobody has tried a match of several hours. (found 2026-12-28)
- Bots hardly ever fall off the arenas with a large floor. (found 2026-12-28)
