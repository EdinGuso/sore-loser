# Sore Loser

Browser 1v1 arena shooter where the loser of each round gets an upgrade card, inspired by ROUNDS and CRACKED. Play against a bot or online against a friend.

Play: https://edinguso.github.io/sore-loser/

## Run it locally

Needs Node.js 22.12 or newer. Run `npm start` in this folder, and the game opens at http://127.0.0.1:5173. Stop it with Ctrl+C.

If `node_modules` is missing, run `npm ci` first. Packages and the npm cache stay inside this folder (see `.npmrc`), so deleting the folder removes everything.

## Controls

| Input | Action |
| --- | --- |
| W A S D | Move |
| Space | Jump, again in the air for a double jump |
| Left mouse | Shoot |
| Right mouse or E | Block: reflects bullets, prevents fall damage |
| R | Reload |
| V | Switch between third and first person |
| 1 2 3 | Pick a card |
| M | Mute |
| F | Show or hide the frame rate |
| F8 | Save a recording of the match, for bug reports |
| Esc | Pause |

## Play with a friend

Choose "Play with a friend", send the link and keep the page open. The match starts when both players are ready.

- The two browsers connect directly to each other. The host's browser runs the match, so it has to stay open and visible.
- Up to a delay (ping) of about 150 ms, neither the host nor the guest has an advantage. Above that, the host has one.
- Both players' internet addresses (IP) are visible to each other. Share links only with people you know.
- The public PeerJS service introduces the two browsers. No match data goes through it.
- There is no relay server. On some strict networks, for example in offices, the connection fails and the game says so.
- A link from a locally started game only works on the same PC.

## Rules

- The loser of a round picks one of three cards. Cards stack.
- First to 5 rounds wins. The start screen accepts any number from 1 to 999.
- Falling off costs 30 health and throws you back up. A block at the right moment prevents the damage.
- If both players die at the same moment, the round is a draw: no point and no card.

## Where to change things

| File | Content |
| --- | --- |
| `src/sim/config.ts` | Speed, jump, gun, block, fall and bot values |
| `src/sim/cards.ts` | Cards and their effects |
| `src/view/cards.ts` | Icon of each card and how it changes the character |
| `src/sim/arenas.ts` | Arena layouts and colours |
| `src/sim/match.ts` | Game rules, 60 fixed steps per second |
| `src/sim/bot.ts` | Bot behaviour |
| `src/sim/play.ts` | Runs a match: behind the menu, solo, as host or as guest |
| `src/sim/lobby.ts` | Host and guest from the first hello to the rematch |
| `src/sim/recording.ts` | Saves a match and replays it exactly |
| `src/sim/sync.ts` | Keeps host and guest in sync and hides the delay |
| `src/net.ts` | Connection between the two browsers |
| `src/view/heat.ts` | How wild the match looks, from 0 to 1, worked out from score and cards |
| `src/view/world.ts`, `surfaces.ts` | Sky, energy field, rocks and platforms |
| `src/view/effects.ts` | Particles, flashes and what each event looks like |
| `src/view/events.ts` | Pictures and sound for everything that happens in a match |
| `src/view/` | The rest of graphics, sound and screens |
| `src/main.ts` | Input, screens and the main loop |

`src/sim` does not use the browser or Three.js. Human, bot and online opponent all send the same small command object.

## Checks

`npm run check` runs all checks without a browser, `npm run check:browser` the browser tests. Both must pass on every pull request.

| Command | Fails when |
| --- | --- |
| `typecheck` | Types do not fit, a card is incomplete, or `src/sim` uses something that only browsers have |
| `check:bugs` | A bug that was fixed before comes back (`tests/bugs/`), a recording no longer replays exactly, or host and guest do not get from the invitation to a rematch |
| `check:rules` | Players doing random things with random cards break a rule, for example more health than the maximum |
| `check:fingerprints` | Six fixed matches play differently than before |
| `check:sim` | A match between two bots crashes or never ends |
| `check:net` | Host and guest disagree with simulated delay and late messages |
| `check:fair` | Equal bots win clearly more often as host than as guest, or the other way round |
| `check:browser` | A solo match or the replay of its recording, keyboard and mouse, aiming, drawing all bullets, an online match or the published version does not work in a real browser |

`check:fingerprints` also fails when the rules, cards, arenas, tuning values or the bot were changed on purpose. Then run `npm run fingerprints:update`, so the pull request shows that the rules changed.

The browser tests take about 2 minutes and need Microsoft Edge. They build the game again into `dist` and use the ports 5198, 5199 and 9199, so do not run them at the same time as `npm run build`.

When a browser test fails, it saves a trace: every step with pictures, errors and network traffic. Open it with `npx playwright show-trace <zip>`. The file is in `test-results/traces/`, or for a pull request in `traces` at the bottom of the run's page on GitHub.

http://127.0.0.1:5173/?auto lets a bot play for you. `?lag=80&late=5` adds 80 ms of delay and makes 5% of messages late. Both work only in the local version.

## Report and fix a bug

1. Press F8, during the match or on the end screen. The game saves a recording in your downloads. It holds the commands of both players, but no names, addresses or invitation links. Online, only the host can do this.
2. `npm run replay -- <file>` plays it again without graphics, lists what happened and names the first round that went differently, if any. Two numbers after the file limit the list to those seconds.
3. Write a small test in `tests/bugs/` for the rule that was broken, not for the whole match. It has to fail.
4. Fix the bug. The test passes, and stays forever.

Bugs in pictures, sound or on the guest's side are not in a recording. They need a browser test or a test like the ones in `tests/bugs/`.

## Publishing

Each push to `main` runs all checks and then publishes the game with GitHub Pages (`.github/workflows/pages.yml`).

The build writes the license notices of the used packages to `licenses.md`, which is published with the game.
