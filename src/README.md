# The code

One line for each folder here:

- `sim/`: the rules. Arenas, cards, bots, the match, and how host and guests stay in sync. No browser in here
- `view/`: everything you see. The arenas, the characters, and the screens with their styles. Also which sound belongs to what
- `sound/`: how sounds and music are made and played
- `words/`: the two languages
- `photos/`: one small photo of each arena, for the options
- `fonts/`: the two fonts and their licenses

`main.ts` starts everything. Beside it are the connections (`net.ts`), keyboard and mouse (`input.ts`) and what the browser remembers (`settings.ts`).

## Where to change things

What a new card, arena or text needs is in [CLAUDE.md](../CLAUDE.md), under Content and Words. The type-check and the tests name most of what is missing.

| File | Content |
| --- | --- |
| `src/sim/config.ts` | Speed, jump, gun, block, fall and bot values, and the numbers of special cards (`POWER`) |
| `src/sim/cards/cards.ts` | All cards as data: tiers, numbers, and the few limits that are left |
| `src/sim/cards/offer.ts` | Which three cards are offered, and the chances of the tiers |
| `src/sim/cards/powers.ts` | What the special cards do, called from `match.ts` |
| `src/view/characters/looks/looks.ts` | How each card changes the character |
| `src/view/draw.ts` | The creature that the interface is made of: faces, hats, eyes, mouths, paper |
| `src/view/cards/pictures.ts` | The picture on each card |
| `src/view/symbols.ts`, `chips.ts` | The small symbols, and one table for all values of a player: how a ticket and the papers beside it show them |
| `src/view/cards/pick.ts` | The card pick, and the board with the taken cards |
| `src/view/cards/values.ts` | The numbers on the papers beside the card pick |
| `src/view/hud/intro.ts`, `lines.ts` | The introduction of an arena, and the line for each special thing |
| `src/view/match/lens.ts` | The camera: behind the player, in first person, and on its way down from above |
| `src/view/match/flight.ts` | The way of the camera down to the player |
| `src/view/hud/hud.ts` | Everything on the screen during a fight |
| `src/view/menus/look.ts` | Eyes that follow the mouse, and the panels for settings and controls |
| `src/view/match/shots.ts`, `pairs.ts` | How the cards change bullets, and pairs of cards with a special look |
| `src/view/characters/crowd.ts` | Draws all parts of all characters, one call per shape |
| `src/style.css`, `src/view/hud/hud.css`, `pick.css`, `intro.css`, `range.css` | How the menus, the fight, the card pick, the introduction and the shooting range look |
| `src/fonts/` | The two fonts and their licenses. `scripts/letters.py` added the Turkish letters |
| `src/words/words.ts`, `page.ts` | The two languages: `t`, and the texts of index.html |
| `src/words/tr-*.ts` | All Turkish words: cards, what they do, arenas, menus. `tests/view/words.test.ts` checks that every text is in both languages |
| `src/view/characters/dolls.ts` | Doll Shop: the dolls, and opponents who pass for one |
| `src/view/arenas/sheets.ts` | The bed sheets of Laundry Day |
| `src/view/characters/character.ts` | A character: the body, and everything that the cards put on it |
| `src/sim/arenas/arenas.ts` | Arena layouts, colours, team sizes and a short text for people who choose |
| `src/sim/mechanics.ts` | Lift pads, belts, light air, glass and everything that moves |
| `src/sim/match/match.ts` | Game rules, 60 fixed steps per second |
| `src/sim/rules.ts` | Options of a match, and the fun modifiers |
| `src/view/menus/options/options.ts`, `choices.ts` | How the options are shown, and the pictures of the choices |
| `src/view/menus/modes.ts` | The five modes, what they keep, and which arenas are calm |
| `src/view/menus/who.ts` | The creature of each mode and fun modifier, arms and hands |
| `src/photos`, `src/view/menus/options/photos.ts`, `scripts/photos.ts` | The photo of every arena for the options, the name of its file, and the script that makes it |
| `src/sim/bots/bot.ts` | Bot behaviour |
| `src/sim/bots/paths.ts` | How bots find their way: where somebody can stand in an arena, and the ways between these places |
| `src/sim/match/play.ts` | Runs a match: behind the menu, solo, as host or as guest |
| `src/sim/match/range.ts`, `src/view/cards/range.ts` | The shooting range: its place, the dummies and the damage per second, and the drawer with all cards |
| `src/view/menus/lobby.ts` | The two teams in the lobby |
| `src/view/menus/pause.ts` | What the opponent draws on your face in the pause |
| `src/view/menus/sure.ts` | The pop-up that asks the host before something ends for friends |
| `src/sim/online/lobby.ts` | Who plays with whom: joining, teams, bots, ready, start, leaving, rematch |
| `src/sim/match/tally.ts`, `src/view/menus/end.ts` | Numbers and awards for the end screen, and how they are shown |
| `src/sim/match/recording.ts` | Saves a match and replays it exactly |
| `src/sim/online/sync.ts` | Keeps host and guests in sync and hides the delay |
| `src/sim/online/wire.ts` | How messages are packed |
| `src/sim/online/stutter.ts` | Finds out whose connection stutters |
| `src/sim/online/limit.ts` | Counts how much somebody may send |
| `src/sim/math.ts` | Vectors, random numbers, and `sin` and the like that give the same in every browser |
| `src/app/net.ts` | Codes and connections between the browsers, and how much a guest may send |
| `src/app/input.ts`, `src/app/settings.ts` | Keyboard and mouse, and what the browser remembers |
| `src/view/characters/heads.ts`, `src/view/characters/tags.ts` | What tells the players of a team match apart |
| `src/view/match/heat.ts` | How wild the match looks and sounds, from 0 to 1, worked out from the score |
| `src/sound/audio.ts` | What is heard of everything that happens in a match, how loud and from where |
| `src/sound/sounds/sounds.ts`, `instruments.ts` | How every sound and every instrument is made. There are no audio files |
| `src/sound/dsp.ts` | The tools for that: waves, noise, filters |
| `src/sound/band.ts` | The music: tunes, who plays at which heat, pauses |
| `src/sound/bank.ts`, `worker.ts` | Works out all sounds in the background, the most important ones first |
| `src/sound/mixer.ts`, `music.ts` | Plays them: volumes, echo, how many at once, nothing over the limit |
| `src/view/arenas/arena.ts`, `surfaces.ts` | Platforms, pads, belts, glass, ice, bouncy walls, gates and how their surfaces look |
| `src/view/arenas/props/props.ts` | What is only drawn in an arena: how a box with a `skin` looks (a bus, a chess piece, a plate), and things that belong to no box. Decoration has no light on its edges, and `tests/arenas/props.test.ts` checks that it never looks like a place to stand or to hide |
| `src/view/arenas/leaf.ts` | The page that turns in Pop-up Book |
| `src/view/arenas/cat.ts` | The Cat: the cat behind the table. Only her paws are blocks for the rules |
| `src/view/match/view.ts` | Puts the picture of a match together |
| `src/view/arenas/world.ts` | Sky, energy field, rocks and light |
| `src/view/match/effects.ts` | Particles, flashes and what each event looks like |
| `src/view/match/events.ts` | Pictures and sound for everything that happens in a match |
| `src/view/` | The rest of the graphics |
| `src/main.ts` | Moves between the screens, and the main loop |

`src/sim` does not use the browser or Three.js. Humans, bots and online players all send the same small command object.
