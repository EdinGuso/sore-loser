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
| `src/sim/arenas.ts` | Arena layouts |
| `src/sim/match.ts` | Game rules, 60 fixed steps per second |
| `src/sim/bot.ts` | Bot behaviour |
| `src/sim/sync.ts` | Keeps host and guest in sync and hides the delay |
| `src/net.ts` | Connection between the two browsers |
| `src/view/` | Graphics, sound and screens |

`src/sim` does not use the browser or Three.js. Human, bot and online opponent all send the same small command object.

## Checks

- `npm run check:sim` plays 40 bot against bot matches without graphics and prints statistics.
- `npm run check:net` plays host against guest with simulated delay and late messages.
- `npm run check:fair` fails when equal bots win clearly more often as host than as guest, or the other way round.
- `npm run build` type-checks and builds the game into `dist`.
- http://127.0.0.1:5173/?auto lets a bot play for you. `?lag=80&late=5` adds 80 ms of delay and makes 5% of messages late. Both work only in the local version.

## Publishing

Each push to `main` runs the checks and publishes the game with GitHub Pages (`.github/workflows/pages.yml`).

The build writes the license notices of the used packages to `licenses.md`, which is published with the game.
