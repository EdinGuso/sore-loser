# The code

One line for each folder here:

- `app/`: what the page does: screens, lobby, pause and main loop, and also connections, keyboard and mouse, and what the browser remembers
- `sim/`: the rules. No browser in here
- `view/`: everything you see
- `sound/`: which sound belongs to what, and how sounds and music are made and played
- `words/`: the two languages
- `photos/`: one small photo of each arena, for the options, in folders by theme
- `fonts/`: the two fonts and their licenses

`main.ts` only starts the page. The same topic has the same name in `sim/`, `view/` and `tests/`:

| Topic | The rules, in `sim/` | The picture, in `view/` |
| --- | --- | --- |
| `arenas/` | Their layouts | How they look. `props/`: the things in them |
| `cards/` | What they do, and which are offered | The card pick, tickets and pictures |
| `match/` | The fight, the shooting range, numbers and recordings | The camera, bullets and effects |
| `bots/` | How they think and find their way | |
| `online/` | Joining, and how host and guests stay in sync | |
| `characters/` | | The body, hats and name tags. `looks/`: what the cards change on it |
| `hud/` | | What is on the screen during a fight, and the introduction of an arena |
| `menus/` | | The lobby, the pause and the end. `options/`: the options |

What all topics use lies beside these folders. A file with the name of its folder, such as `cards/cards.ts`, puts the files beside it together, and `kit.ts` holds what those files share. Most files say at the top what is in them.

## Where to change things

What a new card, arena or text needs is in [CLAUDE.md](../CLAUDE.md), under Content and Words. The type-check and the tests name most of what is missing.

### The rules

| File | Content |
| --- | --- |
| `src/sim/config.ts` | Speed, jump, gun, block, fall and bot values, and the numbers of special cards (`POWER`) |
| `src/sim/rules.ts` | Options of a match, and the fun modifiers |
| `src/sim/mechanics.ts` | Lift pads, belts, light air, glass, everything that moves, and whether a place is above a block |
| `src/sim/math.ts` | Vectors, random numbers, and `sin` and the like that give the same in every browser |
| `src/sim/arenas/` | Arena layouts, colours, team sizes and a short text for people who choose, one file for each theme. `arenas.ts` has their order |
| `src/sim/cards/kinds.ts`, `src/sim/cards/cards.ts` | All cards as data, and how they add up: what everybody starts with, and the few limits that are left |
| `src/sim/cards/offer.ts` | Which three cards are offered, and the chances of the tiers |
| `src/sim/cards/powers.ts`, `src/sim/cards/powers-bullets.ts` | What the special cards do, and what they do with bullets. Called from `src/sim/match/` |
| `src/sim/match/match.ts` | Game rules, 60 fixed steps per second. Its parts: `state.ts` what a match is made of, `rounds.ts` between the fights, `player.ts`, `body.ts` and `bullets.ts` one step of each |
| `src/sim/match/play.ts` | Runs a match: behind the menu, solo, as host or as guest |
| `src/sim/match/range.ts` | The shooting range: its place, the dummies and the damage per second |
| `src/sim/match/training.ts` | The steps of the training there, and when each one is done |
| `src/sim/match/tally.ts` | Numbers and awards for the end screen |
| `src/sim/match/recording.ts` | Saves a match and replays it exactly |
| `src/sim/bots/bot.ts`, `walker.ts` and `ground.ts` beside it | What bots decide, how they walk, and what they remember |
| `src/sim/bots/paths.ts`, `src/sim/bots/grid.ts` | How bots find their way: where somebody can stand in an arena, and the ways between these places |
| `src/sim/online/lobby-host.ts`, `src/sim/online/lobby-guest.ts` | Who plays with whom: joining, teams, bots, ready, start, leaving, rematch. `lobby.ts` has what both share, and the version |
| `src/sim/online/sync.ts` | Keeps host and guests in sync and hides the delay |
| `src/sim/online/wire.ts`, `src/sim/online/snapshot.ts` | How messages are packed, and the state of a match that the host sends |
| `src/sim/online/stutter.ts`, `src/sim/online/limit.ts` | Finds out whose connection stutters, and counts how much somebody may send |

`src/sim` does not use the browser or Three.js. Humans, bots and online players all send the same small command object.

### The picture

| File | Content |
| --- | --- |
| `src/style.css`, and `.css` files in `src/view/hud/` and `src/view/cards/` | How the menus, the fight, the card pick, the introduction and the shooting range look |
| `src/view/dom.ts` | Small helpers for the page |
| `src/view/draw.ts` | The creature that the interface is made of: faces, hats, eyes, mouths, paper |
| `src/view/symbols.ts` | The small symbols |
| `src/view/arenas/arena.ts`, `pieces.ts` and `surfaces.ts` beside it | Platforms, pads, belts, glass, ice, bouncy walls, gates and how their surfaces look |
| `src/view/arenas/props/` | What is only drawn in an arena, one file for each theme of `src/sim/arenas/` that has such things (`tricks` has none, Walk the Plank has its own): how a box with a `skin` looks (a bus, a chess piece, a plate), and things that belong to no box. Decoration has no light on its edges, and `tests/arenas/props.test.ts` checks that it never looks like a place to stand or to hide |
| `src/view/arenas/world.ts` | Sky, energy field, rocks and light |
| `src/view/arenas/lines.ts` | The line for each special thing of an arena, for its introduction |
| `src/view/arenas/cat.ts`, `leaf.ts` and `sheets.ts` beside it | The cat behind the table of The Cat, of which only the paws are blocks for the rules, the page that turns in Pop-up Book, and the bed sheets of Laundry Day |
| `src/view/characters/character.ts` | A character: the body, and everything that the cards put on it |
| `src/view/characters/looks/` | How each card changes the character, one file for each group of cards |
| `src/view/characters/crowd.ts` | Draws all parts of all characters, one call per shape |
| `src/view/characters/heads.ts`, `src/view/characters/tags.ts` | What tells the players of a team match apart |
| `src/view/characters/dolls.ts` | Doll Shop: the dolls, and opponents who pass for one |
| `src/view/cards/pick.ts`, `src/view/cards/tickets.ts` | The card pick, and the board with the taken cards. What a ticket is made of |
| `src/view/cards/pictures.ts` | The picture on each card |
| `src/view/cards/chips.ts` | One table for all values of a player: how a ticket and the papers beside it show them |
| `src/view/cards/values.ts` | The numbers on the papers beside the card pick |
| `src/view/cards/pairs.ts` | Pairs of cards with a special look |
| `src/view/cards/range.ts` | The drawer with all cards in the shooting range |
| `src/view/cards/training.ts` | The signs of the training, and the arrow to where |
| `src/view/match/view.ts` | Puts the picture of a match together |
| `src/view/match/lens.ts`, `src/view/match/flight.ts`, `src/view/match/finale.ts` | The camera: behind the player, in first person, on its way down from above, and at the end of a match to the winner |
| `src/view/match/quality.ts` | What low, normal and high quality change in a picture |
| `src/view/match/events.ts` | Pictures and sound for everything that happens in a match |
| `src/view/match/effects.ts`, `src/view/match/particles.ts` | What each event looks like, and how particles and flashes are drawn |
| `src/view/match/shots.ts` | How the cards change bullets |
| `src/view/match/heat.ts` | How wild the match looks and sounds, from 0 to 1, worked out from the score |
| `src/view/hud/hud.ts` | Everything on the screen during a fight |
| `src/view/hud/intro.ts` | The introduction of an arena |
| `src/view/menus/lobby.ts` | The two teams in the lobby |
| `src/view/menus/modes.ts` | The five modes, what they keep, and which arenas are calm |
| `src/view/menus/who.ts` | The creature of each mode and fun modifier, arms and hands |
| `src/view/menus/options/list.ts` | All options as data: their words and choices |
| `src/view/menus/options/options.ts`, `src/view/menus/options/choices.ts` | How the options are shown, and the pictures of the choices |
| `src/photos/`, `src/view/menus/options/photos.ts`, `scripts/photos.ts` | The photo of every arena for the options, the name of its file, and the script that makes it |
| `src/view/menus/look.ts` | Eyes that follow the mouse, and the panels for settings and controls |
| `src/view/menus/nicknames.ts` | Which nickname somebody gets at the end, from the cards |
| `src/view/menus/pause.ts`, `src/view/menus/end.ts` | What the opponent draws on your face in the pause, and how the numbers and awards are shown at the end |
| `src/view/menus/sure.ts` | The pop-up that asks the host before something ends for friends, and a newcomer about the training |

### The page, the sound and the words

| File | Content |
| --- | --- |
| `src/main.ts`, `src/app/setup.ts` | Starts the page, and what it has once: the picture, the signs, the sound |
| `src/app/loop.ts` | The match on the screen, its banners, and the main loop |
| `src/app/frame-rate.ts` | What the display behind F counts |
| `src/app/screens.ts` | Moves between the screens, the pause, the full screen |
| `src/app/lobby-screen.ts` | The lobby, and the way into a game and out of it |
| `src/app/controls.ts`, `src/app/settings-panel.ts` | What the keys do and who holds the mouse, and the personal settings with the language |
| `src/app/net.ts` | Codes and connections between the browsers, and how much a guest may send |
| `src/app/input.ts`, `src/app/settings.ts` | Reads keyboard and mouse, and what the browser remembers |
| `src/sound/audio.ts`, `src/sound/hits.ts` | What is heard of everything that happens in a match, how loud and from where, and how many bullets sound that hit together |
| `src/sound/sounds/`, `src/sound/instruments.ts` | How every sound and every instrument is made. There are no audio files. `src/sound/dsp.ts` has the tools for that: waves, noise, filters |
| `src/sound/band.ts` | The music: tunes, who plays at which heat, pauses |
| `src/sound/bank.ts`, `src/sound/worker.ts` | Works out all sounds in the background, the most important ones first |
| `src/sound/mixer.ts`, `src/sound/music.ts` | Plays them: volumes, echo, how many at once, nothing over the limit |
| `src/words/words.ts`, `src/words/page.ts` | The two languages: `t`, and the texts of index.html |
| `src/words/tr-*.ts` | All Turkish words: cards, what they do, arenas, menus, nicknames. `tests/view/words.test.ts` checks that every text is in both languages |
| `src/fonts/` | The two fonts and their licenses. `scripts/letters.py` added the Turkish letters |
