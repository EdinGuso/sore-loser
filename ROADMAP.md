# Roadmap

What is planned and which bugs are known, in order. One line each where possible. Remove an entry when it is done. Decisions and their reasons go to CHANGELOG.md, numbers and sources to docs/research.md.

## Next
1. On GitHub, add `Rules` and `Browser` as required checks to the ruleset `main`, and require branches to be up to date. Only the owner can do this, and only after both checks have run once.
2. Play online with a friend, each hosting once: does the fairness fix feel right, above all being hit just after reaching cover? It was only tuned with bots.
3. Try a game with several real people on different networks. It was only tested with several browsers on one PC.
4. New interface in the "Big Mouth" style (designed and approved, not started): far less text, the creature's mouth runs through all screens, cards are paper tickets with symbols instead of sentences and details when pointing at them, health is a row of teeth with a large shield next to it.
5. New sounds and music (designed and approved, not started): generated, silly but not too much, music that grows with the match, separate volumes for music and effects.
6. Build-up by progress (approved, not started): pictures and sound depend on how far the match is, not on the number of rounds. Full chaos only in the last quarter, and each round starts a bit calmer. Today everything is at its maximum after 6 rounds, which is 90% of a match to 30.
7. Dash on Shift: the option is prepared in `Rules`, but nothing uses it yet. When it is built, take it out of `NOT_BUILT` in src/sim/rules.ts, and it shows up on the options screen.

## Later
- Watch in real matches, because bots cannot tell: Seeker (in most of the strongest builds), One and Done with Big Shot, Glass Jaw or Straight Answer (one hit wins), Umbrella Policy, all block cards together, Rush Hour, Blank Cheque with Vampire, how often Sore Loser makes a draw, and in 4 against 4 whether the losing team catches up too easily. First knobs are in `src/sim/cards.ts` and in `POWER` in `src/sim/config.ts`. Numbers are in docs/research.md, measured before the ten new arenas.
- Card ideas that are not built: bullets that break into three at a wall, bullets that stick and explode, a last bullet that pulls everybody in, keeping blocked bullets for the next shot, blocking that pushes everyone away.
- More variety in the arena colours: many of them lean towards purple and pink.
- Free-for-all with up to 4 players, and small extras from the design: titles for builds, the camera turning to the winner, dressed characters in the lobby.
- The damage on the end screen also counts what went beyond the opponent's health.
- Cheap ideas for more arenas: ice (less grip on marked floors) and bouncy walls.
- Online, a host cannot remove somebody during a match, only end it for everybody. And nobody can change their name in the lobby, also not who came by link for the first time.
- A rented server only if and when it is needed.
- Who loses the connection during a match gets their place back from the bot at the next fight, instead of waiting in the lobby until the match is over. One against one also waits up to a minute for them, with a button to play on with a bot. Today it waits 12 seconds.
- Bugs that only the guest sees are not in a recording. Record the guest's side too, if such bugs turn up.

## Known bugs
- Bots rarely use lift pads where a double jump also gets them up, and never fall off Night Shift or Market Day. (found 2026-12-28)
- Guests with a very high delay are at a disadvantage: against bots of the same strength, the host's team won 65% of the fights one
  against one at 250 ms and 59% when two guests with 200 ms played against two without delay. At 200 ms one against one it is even. (found 2026-12-28)
- If nobody does anything at all, both sides fall in the same step at the time limit. That is a draw, and it repeats for good. (found 2026-12-28)
- A recording takes about 210 MB of memory per hour with 8 players (measured over 10 minutes). Nobody has tried a match of several hours. (found 2026-12-28)
- The smaller team still loses more often in spite of its extra health: bots won 31% of the fights at 1 against 2 and at 2 against 3. (found 2026-12-28)
- The guest very rarely sees one of its own explosions twice: 1 of 535 in a test with explosive cards. Only the picture is affected. (found 2026-12-28)
