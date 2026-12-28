# Sore Loser

Browser arena shooter where the losers of each round get upgrade cards, inspired by ROUNDS and CRACKED. Play against a bot or online against a friend. Matches in teams of up to 4 work, but there is no menu for them yet (see Checks).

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
| Tab | Hold to see all players and their cards |
| Left, right mouse while out | Watch another teammate |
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

- Two won fights are a round. The loser of a round picks one of three cards. Cards stack.
- First to 5 rounds wins. The start screen accepts any number from 1 to 999.
- Online, picking takes at most 20 seconds, then a random card is taken.
- Falling off costs 30 health and throws you back up. A block at the right moment prevents the damage.
- If the last players of both teams go down at the same moment, the fight is a draw: no point and no card.

In teams:

- A fight ends when a whole team is down. Who is down stays out until the next fight and watches a teammate.
- Everyone in the losing team picks a card at the same time, from their own three.
- Shots and blasts do nothing to teammates, and teammates' shields let them pass. A setting can change that.
- A smaller team gets more health, for example 150% with 2 against 3.
- After 90 seconds the energy field rises until the fight is over. Nobody heals then, and after 30 more seconds a block no longer helps.
- Your own team is orange on your screen, the other team blue. You have a white ring under your feet, and teammates have a name over their heads.

## Arenas

There are 13. A match plays all that fit the larger team in a random order, and starts over when all were played.

| Arena | Made for | What happens there |
| --- | --- | --- |
| Crossing, Ring | 1v1, 2v2 | Platforms and gaps |
| Shoebox | 1v1, 2v2 | Tiny, you meet at once |
| Springs | 1v1, 2v2 | Lift pads throw you up to a tower |
| Ferry | 1v1, 2v2 | Ferries and lifts carry you |
| Glass House | 1v1, 2v2 | Walls and floor of glass |
| Lanes | 1v1 to 3v3 | Two lanes and a bridge |
| Night Shift | 2v2, 3v3 | Two belts carry you along |
| Moon Garden | 2v2, 3v3 | In the middle you jump high and fall slowly |
| Gatehouse | 2v2 to 4v4 | Three gates open in turn |
| Pistons | 2v2 to 4v4 | Twelve platforms rise and sink |
| Two Castles | 3v3, 4v4 | Two forts, pads lead up to the roofs |
| Market Day | 3v3, 4v4 | A wide square with stalls |

- A lift pad throws you straight up, as high as its rings of light rise. You steer in the air and have one more jump.
- Glass breaks after two normal bullets or a blast, and is back in the next fight. If the energy field throws you up, you break through glass above you.
- A gate blinks and ticks for a second before it moves. It lifts you when you stand on it.

## Where to change things

| File | Content |
| --- | --- |
| `src/sim/config.ts` | Speed, jump, gun, block, fall and bot values |
| `src/sim/cards.ts` | Cards and their effects |
| `src/view/cards.ts` | Icon of each card and how it changes the character |
| `src/sim/arenas.ts` | Arena layouts, colours, team sizes and a short text for people who choose |
| `src/sim/mechanics.ts` | Lift pads, belts, light air, glass and everything that moves |
| `src/sim/match.ts` | Game rules, 60 fixed steps per second |
| `src/sim/rules.ts` | Settings of a match: rounds, fights, teams, friendly fire, time limits |
| `src/sim/bot.ts` | Bot behaviour |
| `src/sim/play.ts` | Runs a match: behind the menu, solo, as host or as guest |
| `src/sim/lobby.ts` | Host and guest from the first hello to the rematch |
| `src/sim/recording.ts` | Saves a match and replays it exactly |
| `src/sim/sync.ts` | Keeps host and guests in sync and hides the delay |
| `src/sim/wire.ts` | How messages are packed |
| `src/net.ts` | Connection between the two browsers |
| `src/view/heads.ts`, `src/view/tags.ts` | What tells the players of a team match apart |
| `src/view/heat.ts` | How wild the match looks, from 0 to 1, worked out from score and cards |
| `src/view/arena.ts`, `surfaces.ts` | Platforms, pads, belts, glass, gates and how their surfaces look |
| `src/view/world.ts` | Sky, energy field, rocks and light |
| `src/view/effects.ts` | Particles, flashes and what each event looks like |
| `src/view/events.ts` | Pictures and sound for everything that happens in a match |
| `src/view/` | The rest of graphics, sound and screens |
| `src/main.ts` | Input, screens and the main loop |

`src/sim` does not use the browser or Three.js. Humans, bots and online players all send the same small command object.

## Checks

`npm run check` runs all checks without a browser, `npm run check:browser` the browser tests. Both must pass on every pull request.

| Command | Fails when |
| --- | --- |
| `typecheck` | Types do not fit, a card is incomplete, or `src/sim` uses something that only browsers have |
| `check:bugs` | A bug that was fixed before comes back (`tests/bugs/`), a recording no longer replays exactly, host and guest do not get from the invitation to a rematch, a rule of team matches is broken, or an arena has a place to get stuck or a side with an advantage in its layout |
| `check:rules` | Players doing random things with random cards, teams and settings break a rule, for example more health than the maximum, or a part of the state does not reach a guest |
| `check:fingerprints` | Eight fixed matches play differently than before |
| `check:sim` | A match between bots, alone or in teams, crashes or never ends |
| `check:arenas` | A fight between bots does not end in one of the arenas. Warns when one side wins too often. `npm run check:arenas -- 200 Ring` plays more fights in one arena |
| `check:net` | A host and up to 7 guests disagree with simulated delays and late messages, in any arena |
| `check:fair` | Equal bots win clearly more often as host than as guest, or the other way round. Also in teams where everyone has another delay |
| `check:browser` | A solo match or the replay of its recording, keyboard and mouse, aiming, drawing all bullets, a match of 4 against 4, an online match or the published version does not work in a real browser |

`check:fingerprints` also fails when the rules, cards, arenas, tuning values or the bot were changed on purpose. Then run `npm run fingerprints:update`, so the pull request shows that the rules changed.

The browser tests take about 2 minutes and need Microsoft Edge. They build the game again into `dist` and use the ports 5198, 5199 and 9199, so do not run them at the same time as `npm run build`.

When a browser test fails, it saves a trace: every step with pictures, errors and network traffic. Open it with `npx playwright show-trace <zip>`. The file is in `test-results/traces/`, or for a pull request in `traces` at the bottom of the run's page on GitHub.

http://127.0.0.1:5173/?auto lets a bot play for you. `?lag=80&late=5` adds 80 ms of delay and makes 5% of messages late. `?teams=4` starts matches of 4 against 4 with bots, `?teams=2-3` two against three, and with an invited friend bots fill the other places. `?fights=1` sets how many fights win a round. All of them work only in the local version.

## Report and fix a bug

1. Press F8, during the match or on the end screen. The game saves a recording in your downloads. It holds the commands of all players, but no names, addresses or invitation links. Online, only the host can do this.
2. `npm run replay -- <file>` plays it again without graphics, lists what happened and names the first fight that went differently, if any. A file from before a change to the rules, cards or arenas goes differently: check out the version of its date then. Two numbers after the file limit the list to those seconds.
3. Write a small test in `tests/bugs/` for the rule that was broken, not for the whole match. It has to fail.
4. Fix the bug. The test passes, and stays forever.

Bugs in pictures, sound or on the guest's side are not in a recording. They need a browser test or a test like the ones in `tests/bugs/`.

## Publishing

Each push to `main` runs all checks and then publishes the game with GitHub Pages (`.github/workflows/pages.yml`).

The build writes the license notices of the used packages to `licenses.md`, which is published with the game.
