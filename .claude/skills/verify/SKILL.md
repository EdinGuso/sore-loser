---
name: verify
description: Check a change in the running game, alone and online between two windows. Use after any change to graphics, input, screens, sound or online play, before calling it done.
---

# Verify a change in the running game

1. Start `npm run dev` from the folder that holds the change. It prints the address, and it does not exit.
2. **Make sure the page runs your code.** With several worktrees, a server can serve another folder. Fetch a
   changed file from the server, for example `curl -s <address>/src/main.ts`, and look for your change.
3. Open `<address>/?auto`, click `#play` and `#go`: a bot plays for you. `window.game` has `match`, `mode`, `lobby` and `view`.
4. Read the console for errors, and take a screenshot of what you changed. When words are in it, look at it in Turkish too (settings): they are often longer.

## Online
Two tabs do not work well, because a hidden tab stands still. Use one page with two frames:

1. Open `<address>/src/style.css`, a page without the game, and add two iframes with
   `/?auto&lag=80&late=5` side by side. For more guests add frames, but each guest needs its own address with the
   same port: `127.0.0.1`, `localhost`, `a.localhost` and so on. Frames on one address count as one browser, so a
   second guest would take the place of the first. Playwright can look into such frames, code in the page around them cannot.
2. In the first, click `#play`, then `#invite`, and read `#link`. Load the second with the part after `#`.
3. In the second, click `#joinGo`. When it shows `#ready`, click it, then `#go` in the first.
4. Compare `game.match.score`, `phase` and `players` in both frames until `game.mode` is `end`.

## Know the limits
- A hidden browser pane is held at 30 frames per second or less. Its frame rate says nothing. Time
  `game.view.composer.render` instead, after a warm-up.
- Mouse capture does not work in automated browsers. Ask the owner to check aiming.
- Nobody can judge fun, feel and sound from here. Say so and ask the owner to play.
- Stop the server you started.
