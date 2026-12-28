# Roadmap

What is planned and which bugs are known, in order. One line each where possible. Remove an entry when it is done. Decisions and their reasons go to CHANGELOG.md, numbers and sources to docs/research.md.

## Next
1. On GitHub, add `Rules` and `Browser` as required checks to the ruleset `main`, and require branches to be up to date. Only the owner can do this, and only after both checks have run once.
2. Play online with a friend, each hosting once: does the fairness fix feel right, above all being hit just after reaching cover? It was only tuned with bots.
3. Team matches for people: several guests in one lobby, a bot for someone who leaves, names, and a screen for the settings. The rules, the network messages and the picture are ready, but only `?teams=4` in the local version uses them.

## Later
- Arenas for 3 against 3 and 4 against 4. The three of today are made for fewer players, but can be played.
- A menu switch for calm effects: set `calm` on `view.world` and `view.fx`.
- Watch in real matches, because bots cannot tell: Seeker (in most of the strongest builds), One and Done with Big Shot, Glass Jaw or Straight Answer (one hit wins), Umbrella Policy, all block cards together, Rush Hour, Blank Cheque with Vampire, how often Sore Loser makes a draw, and in 4 against 4 whether the losing team catches up too easily. First knobs are in `src/sim/cards.ts` and in `POWER` in `src/sim/config.ts`. Numbers are in docs/research.md.
- Card ideas that are not built: bullets that break into three at a wall, bullets that stick and explode, a last bullet that pulls everybody in, keeping blocked bullets for the next shot, blocking that pushes everyone away.
- More polish and arenas.
- A rented server only if and when it is needed. Before more screens: move input and screens out of `src/main.ts`.
- Bugs that only the guest sees are not in a recording. Record the guest's side too, if such bugs turn up.

## Known bugs
- The smaller team still loses more often in spite of its extra health: bots won 31% of the fights at 1 against 2 and at 2 against 3. (found 2026-12-28)
- The guest very rarely sees one of its own explosions twice: 1 of 535 in a test with explosive cards. Only the picture is affected. (found 2026-12-28)
