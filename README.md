# Sore Loser

A browser arena shooter for 2 to 8 players. Whoever loses a round gets an upgrade, so losing makes you stronger and stranger. Inspired by ROUNDS and CRACKED.

**[Play now](https://edinguso.github.io/sore-loser/)**: no account, no download, no ads. You need a keyboard and a mouse.

![The start screen: three round creatures whose mouths are the buttons](https://raw.githubusercontent.com/EdinGuso/sore-loser/pr-media/readme/start.png)

- **Two won fights are a round.** Each loser picks one of three cards. First to 5 rounds wins.
- **More than 70 cards**, and they pile up without an end: on your gun, on your back and on your head.
- **More than 50 arenas**: a bathtub, a waffle, a half eaten birthday cake, a dinner table with a very large cat.
- **Alone or with friends**: bots, or up to 7 friends online, from one against one to 4 against 4.
- **Anger Management**: a [shooting range](docs/play/rules.md#try-the-cards) with every card, to try them without an opponent. Whoever is new finds a training of about a minute there.
- **In English and Turkish**, each with its own jokes.

<img alt="A fight on a dinner table: an orange creature with a cape stands on the paw of a giant cat" src="https://raw.githubusercontent.com/EdinGuso/sore-loser/pr-media/readme/fight.jpg" width="49%"> <img alt="The card pick: three tickets, the first one drops a piano on somebody" src="https://raw.githubusercontent.com/EdinGuso/sore-loser/pr-media/readme/cards.png" width="49%">

## Play with friends

Press PLAY, then INVITE, and send the link or the code of 6 letters and numbers. Your friends open the link, or press JOIN and type the code. The match runs in your browser, so keep the page open and visible.

Play only with people you know: you and each guest can see each other's internet address. More in [Play with friends](docs/play/friends.md) and [Privacy](docs/play/privacy.md).

## Controls

| Input | Action |
| --- | --- |
| W A S D | Move |
| Space | Jump, again in the air for a double jump |
| Left mouse | Shoot |
| Right mouse or E | Block: reflects bullets, prevents fall damage |
| R | Reload |
| Tab | Hold to see all players and their cards. In Anger Management: open and close the drawer with all cards. In the menus: go to the next button |
| Left, right mouse while out | Watch another teammate |
| V | Camera: behind you (TPS) or through your own eyes (FPS), also in the settings. It is remembered |
| T | In Anger Management: start the training, or end it |
| 1 2 3 | Pick a card. Point at a card, or go there with Tab, to read what it does |
| M | Mute |
| F | Show or hide the frame rate. 1% low: the rate in the worst 1% of the last 10 seconds |
| F8 | Save a recording of the match, for bug reports. Not in Anger Management |
| Esc | Pause, or close what is open |

## Read more

- To play: [rules](docs/play/rules.md), [arenas](docs/play/arenas.md), [options](docs/play/options.md) and [what the screen shows](docs/play/screen.md)
- To look inside: [map of the code](src/README.md), [checks](docs/develop/checks.md) and [how to report a bug](docs/develop/bugs.md)
- [What comes next, and the known bugs](docs/ROADMAP.md), or [the list of all documents](docs/README.md)

## Run it locally

Needs Node.js 22.12 or newer. Run `npm start` in this folder, and the game opens at http://127.0.0.1:5173. Stop it with Ctrl+C.

If `node_modules` is missing, run `npm ci` first. Packages and the npm cache stay inside this folder (see `.npmrc`), so deleting the folder removes everything.

