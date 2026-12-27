# Sore Loser

Browser MVP of a 1v1 arena shooter with upgrade cards, inspired by ROUNDS and CRACKED. You play against one bot.

## Start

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
| `src/view/` | Graphics, sound and screens |

`src/sim` does not use the browser or Three.js. Human and bot both send the same small command object, which is where network input would connect for online play.

## Checks

- `npm run check:sim` plays 40 bot against bot matches without graphics and prints statistics.
- `npm run build` type-checks and builds the game into `dist`.
- http://127.0.0.1:5173/?auto lets a bot play for you.
