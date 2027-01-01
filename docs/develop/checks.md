# Checks

`npm run check` runs all checks without a browser, as many at a time as the computer has processors, the longest first. Each line shows how long one took, and the last line names what has failed. `npm run check -- net-check tests/cards` runs only what has one of these words in its path. `npm run check:browser` runs the browser tests. They can grab the real mouse. Both must pass on every pull request. The checks need Node.js 22.18 or newer. Nearly all automatic tests with a browser run in Microsoft Edge, a few also in Firefox and WebKit.

| Command | Fails when |
| --- | --- |
| `typecheck` | Types do not fit, a card is incomplete, a text has no Turkish, or `src/sim` uses something that only browsers have |
| `check:bugs` | A bug that was fixed before comes back (`tests/bugs/`), a recording no longer replays exactly, a card does not do what it says, its ticket says something else than its numbers, it cannot be seen on the character or does not work with an arena or option, host and guests do not get from joining to a rematch, an option does not do what it says, a rule of team matches is broken, an arena has no photo, a place to get stuck or a side with an advantage in its layout, a sound is broken or too loud, or the music has a hole |
| `check:rules` | Players doing random things with random cards, teams and settings break a rule, for example more health than the maximum, or a part of the state does not reach a guest |
| `check:balance` | One of the 12 strongest known builds wins more than 90% against builds of the same tiers, or fights do not end |
| `check:fingerprints` | Eight fixed matches play differently than before, or a ticket or a number of a card, an arena or `src/sim/config.ts` is not the one in `tests/saved/numbers.txt` |
| `check:arenas` | A fight between bots, alone or in teams, does not end by itself within 3 minutes in one of the arenas, or bots in teams stand still too often. Warns when one side wins too often. `npm run check:arenas -- 200 Ring` plays more fights in one arena |
| `check:net` | A host and up to 7 guests disagree with simulated delays and late messages, in any arena, or a guest does not hear of every hit, knock-out, broken glass, card effect, picked card, and start and end of a fight |
| `check:fair` | Equal bots win clearly more often as host than as guest, or the other way round. Also in teams where everyone has another delay |
| `check:browser` | A solo match or the replay of its recording, the shooting range, keyboard and mouse, aiming, drawing all bullets, a match of 4 against 4, the picture of every arena, the options, health as teeth, the sounds, a game of a host with two guests or the published version does not work in a real browser |
| `check:others` | A solo match and the replay of its recording, keyboard and mouse, the card pick, the published version, or a match online against Edge, each side once as the host, does not work in Firefox or in WebKit, which Safari is built on. Runs only at GitHub |

`node scripts/checks/balance.ts` lets equal bots play every card against no cards, or one build against another: `node scripts/checks/balance.ts one,glass,big rush`. With `same` instead of the second build, the opponents have random cards of the same tiers. Bots aim badly and block too well, so a number is a question and not an answer.

`check:fingerprints` also fails when the rules, cards, tickets, arenas, tuning values or the bot were changed on purpose. Then run `npm run fingerprints:update`, so the pull request shows what changed. In `tests/saved/numbers.txt` it shows each changed number and ticket as one line: read them, because a typing mistake is saved like any other change.

`npm run photos` makes the photos of the arenas for the options, or only some: `npm run photos -- "Ring" "The Cat"`. Run it after a new arena or when one looks different. The photo of a new arena lands directly in `src/photos/`: move it into the folder of its theme, beside arenas like it. It needs Microsoft Edge.

The browser tests take several minutes and need Microsoft Edge. They build the game again into `dist` and use the ports 5198, 5199 and 9199, so do not run them at the same time as `npm run build`.

When a browser test fails, it saves a trace: every step with pictures and errors. Open it with `npx playwright show-trace <zip>`. With `--trace on`, a single test also saves the page at every step and the network traffic. The file is in `test-results/traces/`, or for a pull request in `traces-1` to `traces-3`, `traces-firefox` or `traces-webkit` at the bottom of the run's page on GitHub.

## On GitHub

Every pull request runs all checks (`.github/workflows/pages.yml`), `npm run check` on two machines and the browser tests on three. `Rules` and `Browser` are two small jobs at the end that pass only when each of their machines has said that it is done: one that never started, was stopped or ran out of time makes them red. The machines share the work by themselves (`--part=1/2`, `--shard=1/3`), so a new test needs no entry anywhere, only the right name: `.test.ts` below `tests/`, `.spec.ts` below `tests/browser/`, and `-check.ts` for a script below `scripts/checks/`. Nothing else is run, and nothing says so. For one more machine, add its number to `part` in `pages.yml` and a line to `outputs` below it. Without that line the last job is red.

- Two more machines run `check:others`, one with Firefox and one with WebKit. They are not part of `Rules` or `Browser`: when one is red, the pull request can still be merged and `main` is still published. Look at it anyway, because people play in these browsers. Only these machines download the browsers, in the versions that belong to the installed Playwright. Firefox runs with a window on a screen that nobody sees, because without one it has no WebGL there. The tests are those with the tag `@others` anywhere below `tests/`. The settings and the match against Edge are in `tests/other-browsers/`. On a PC, `npm run check:others -- --project=edge` runs the same tests in Edge alone and downloads nothing. It can grab the real mouse, too.
- The times in `LONG` in `scripts/checks/check.ts` only decide what starts first and on which machine. When one check takes more than a third of the whole run, split it.
- A new push stops the older run of the same pull request. Runs of `main` are never stopped.
- When only `*.md` files are different from `main`, and `main` itself has passed, nothing is tested (`.github/tested.sh`). So no check and no part of the game may read an `.md` file of this repository.

http://127.0.0.1:5173/?auto lets a bot play for you. `?lag=80&late=5` adds 80 ms of delay and makes 5% of messages late. `?teams=4` starts with teams of 4 against 4, `?teams=2-3` with two against three. `?rounds=2` and `?fights=1` set how many rounds win the match and how many fights win a round. `?intro=0` leaves out the arenas before the fights. All of them work only in the local version.
