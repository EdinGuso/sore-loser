# Roadmap

What is planned and which bugs are known, in order. One line each where possible. Remove an entry when it is done. Decisions and their reasons go to CHANGELOG.md, numbers and sources to docs/research.md.

## Next
1. On GitHub, add `Rules` and `Browser` as required checks to the ruleset `main`, and require branches to be up to date. Only the owner can do this, and only after both checks have run once.
2. Play online with a friend, each hosting once: does the fairness fix feel right, above all being hit just after reaching cover? It was only tuned with bots.
3. Try a game with several real people on different networks. It was only tested with several browsers on one PC.
4. Dash on Shift: the option is prepared in `Rules`, but nothing uses it yet. When it is built, take it out of `NOT_BUILT` in src/sim/rules.ts, and it shows up on the options screen.

## Later
- Watch in real matches, because bots cannot tell: Seeker (in most of the strongest builds), One and Done with Big Shot, Glass Jaw or Straight Answer (one hit wins), Umbrella Policy, all block cards together, Rush Hour, Blank Cheque with Vampire, how often Sore Loser makes a draw, and in 4 against 4 whether the losing team catches up too easily. First knobs are in `src/sim/cards.ts` and in `POWER` in `src/sim/config.ts`. Numbers are in docs/research.md, measured before the ten new arenas.
- Card ideas that are not built: bullets that break into three at a wall, bullets that stick and explode, a last bullet that pulls everybody in, keeping blocked bullets for the next shot, blocking that pushes everyone away.
- More polish.
- Cheap ideas for more arenas: ice (less grip on marked floors) and bouncy walls.
- A rented server only if and when it is needed.
- Who loses the connection during a match could get their place back at the next fight, instead of after the match.
- Bugs that only the guest sees are not in a recording. Record the guest's side too, if such bugs turn up.

## Known bugs
- Bots rarely use lift pads where a double jump also gets them up, and never fall off Night Shift or Market Day. (found 2026-12-28)
- The smaller team still loses more often in spite of its extra health: bots won 31% of the fights at 1 against 2 and at 2 against 3. (found 2026-12-28)
- The guest very rarely sees one of its own explosions twice: 1 of 535 in a test with explosive cards. Only the picture is affected. (found 2026-12-28)
