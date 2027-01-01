# Report and fix a bug

1. Press F8, during the match or on the end screen. The game saves a recording in your downloads. It holds the commands of all players, but no names, addresses or invitation links. Online, only the host can do this.
2. `npm run replay -- <file>` plays it again without graphics, lists what happened and names the first fight that went differently, if any. A file from before a change to the rules, cards or arenas goes differently: check out the version of its date then. Changed numbers in `src/sim/config.ts` do no harm, because the old ones are in the file. Two numbers after the file limit the list to those seconds.
3. Write a small test, in the folder of its topic below `tests/bugs/`, for the rule that was broken, not for the whole match. It has to fail. `tests/helpers/fight.ts` has a quick start for it: a fight that is already on, one step, players at a place, a bullet.
4. Fix the bug. The test passes, and stays forever.

Bugs in pictures, sound or on the guest's side are not in a recording. They need a browser test or a test like the ones in `tests/bugs/`.
