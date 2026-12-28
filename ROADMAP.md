# Roadmap

What is planned and which bugs are known, in order. One line each where possible. Remove an entry when it is done. Decisions and their reasons go to CHANGELOG.md, numbers and sources to docs/research.md.

## Next
1. Finish and merge the test setup (branch `test/setup`). Still open:
   - The four browser tests (`playwright.config.ts`, `tests/browser/`), the `check:browser` script and `test-results/` in `.gitignore`.
   - A browser test that saves a recording with F8 and replays it.
   - The new `.github/workflows/pages.yml`, which runs all checks on pull requests.
2. On GitHub, add `Rules` and `Browser` as required checks to the ruleset `main`, and require branches to be up to date. Only the owner can do this, and only after both checks have run once.
3. Play online with a friend, each hosting once: does the fairness fix feel right, above all being hit just after reaching cover? It was only tuned with bots.
4. Clean-ups before new game features, one small pull request each, gameplay unchanged:
   1. Type-check `scripts/` and `tests/`, and check `src/sim` without browser types.
   2. Typed card ids, an icon map the compiler checks for completeness, and arena colours stored with the arena.
   3. Move `onEvent` out of `src/main.ts` into its own file.
   4. Move match control (solo, host, guest) out of `src/main.ts` into code that needs no page. The most valuable of the four.

## Later
- More polish, cards and arenas.
- 8 or more players per match, first player-hosted, to see how it works. A rented server only if and when it is needed. Before that:
  1. Move input and screens out of `src/main.ts`.
  2. One file for all network messages, a small interface around the connection, and a version number that raises itself.
  3. Players as a list instead of a pair, same behaviour.
  4. Compact state messages instead of JSON. Needed from about 4 players.
  5. Decide: everyone against everyone or teams, and who picks cards. Today the whole match waits for one player.
- Bugs that only the guest sees are not in a recording. Record the guest's side too, if such bugs turn up.

## Known bugs
- The guest very rarely sees one of its own explosions twice: 1 of 535 in a test with explosive cards. Only the picture is affected. (found 2026-12-28)
- Some bullets are invisible but still hit when more than 400 fly at once, for example 468 with 4 Buckshot and 3 Trigger Happy each. `MAX_BULLETS` in `src/view/view.ts` is 400. Counted in the rules, not seen on screen. (found 2026-12-28)
