# Version and publishing

## Version

The version stands in the corner of the start screen, for example 0.9.0. Two people can play together when the first two numbers are the same. Otherwise the game asks both to reload the page.

- The last number goes up for looks, sound, texts and small fixes.
- The middle number goes up when rules, cards, arenas, balance or the online messages change.
- The first number stands for a big milestone.

## Publishing

Each push to `main` publishes the game with GitHub Pages (`.github/workflows/pages.yml`). Before that all checks run, except when the files are exactly those that have passed them on the pull request (`.github/tested.sh`). Starting the workflow by hand always runs them. A pull request that changes only `*.md` files is not tested either when `main` has passed. The rule on GitHub that a branch has to be up to date before a merge must stay on for both. Only the newest commit of `main` is published: a run that was overtaken by a later merge skips the last step and still counts as passed. If the checks of the newest commit fail, nothing is published until that is fixed.

The build writes a content policy into `index.html` (`vite.config.ts`). The page runs only its own scripts, loads only its own files, and contacts only itself and the PeerJS service. Whoever changes the connection service has to change the policy too. It does not cover STUN and the connections between players, and it cannot forbid that another site shows the game in a frame, because GitHub Pages sends no headers of our own. The development server has no policy. The test build has one that also allows the connection server of the tests and `eval`, which Playwright needs.

The build writes the license notices of the used packages and fonts to `licenses.md`, which is published with the game. The fonts are Bagel Fat One and Sore Loser Small, both changed: letters for Turkish were added. Sore Loser Small was made from Londrina Solid, whose name is reserved for the original. Both are under the SIL Open Font License.
