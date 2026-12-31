# Sore Loser

Browser arena shooter where the losers of each round get upgrade cards, inspired by ROUNDS and CRACKED. Play alone against bots or online with up to 7 friends, from one against one to 4 against 4.

Play: https://edinguso.github.io/sore-loser/

It needs a keyboard and a mouse. The automatic tests run only in Microsoft Edge.

## Run it locally

Needs Node.js 22.12 or newer. Run `npm start` in this folder, and the game opens at http://127.0.0.1:5173. Stop it with Ctrl+C.

If `node_modules` is missing, run `npm ci` first. Packages and the npm cache stay inside this folder (see `.npmrc`), so deleting the folder removes everything.

## Controls

| Input | Action |
| --- | --- |
| W A S D | Move |
| Space | Jump, again in the air for a double jump |
| Left mouse | Shoot |
| Right mouse or E | Block: reflects bullets, prevents fall damage. A mouse on the shield shows it until you have blocked once |
| R | Reload |
| Tab | Hold to see all players and their cards. In Anger Management: open and close the drawer with all cards. In the menus: go to the next button |
| Left, right mouse while out | Watch another teammate |
| V | Camera: behind you (TPS) or through your own eyes (FPS), also in the settings. It is remembered |
| 1 2 3 | Pick a card. Point at a card, or go there with Tab, to read what it does |
| M | Mute |
| F | Show or hide the frame rate |
| F8 | Save a recording of the match, for bug reports. Not in Anger Management |
| Esc | Pause, or close what is open |

## Try the cards

ANGER MANAGEMENT on the start screen is a shooting range: you alone, any cards, no rounds and no time limit. Three dummies take everything as a player does. One stands, one moves, and one shoots at you while you are on the round mat with the shield, so that you can try blocks. The first shot comes after a second, and stepping off stops it.

- Tab opens the drawer with all cards and frees the mouse. Click a card to get one more of it, as often as you like. Cards that are only switched on fit once. Click one of your own cards above the drawer to take one off, or the red cross to take all off. Arrow keys and Enter do the same.
- Point at a card to read it. The papers at the sides show what it would change, as in the card pick.
- Tab, Esc or a click into the game closes the drawer. New cards count at once, and your health is full again.
- Every hit shows its damage, burns are orange. Hits that come within 0.15 seconds are added up to one number. At the top is your damage per second, the average of the last 3 seconds. A hit counts in full, also when the dummy had less health left.
- Whoever is knocked out is full again at once.
- Mystery Box and Plagiarism are not there: one only holds other cards, and the dummies have nothing to copy.

## Play with friends

PLAY opens a lobby, first only on your PC, with bots. Press INVITE there and send the link, or tell your friends the code of 6 letters and numbers. They choose JOIN and type it. The link opens the same page with the code filled in, and connects only after a click on JOIN. Your name is on the headband of the start screen: click it to change it. In the lobby it stands on your own tooth, there everybody can change it too, and what is typed counts when the host presses GO. During a match it counts from the next lobby on, and for somebody new who still waits at once. Keep the page open. Up to 8 people fit in one game.

- Friends take the places of bots, and bots keep both teams equal. Everybody can switch their own team. The host can move and remove anybody, add bots and mix the teams. One click on 1v1 to 4v4 fills both teams up with bots. Whoever was removed can come back with the same code in a new tab. To prevent that, leave and invite again: that makes a new code.
- Everybody sees who is ready (white tooth with a tick) and who still sleeps (yellow tooth), and the words above GO and READY say it too. The host starts the match. When the host changes an option, everybody has to press Ready again.
- Who comes during a match takes over a bot at the start of the next fight, with everything it has: cards, points and team. New people go to the team with fewer people. Without a bot they wait in the lobby for the next match. In a match of two they come in only when they are not looking at another window, because the match would wait for them. When somebody leaves during a match, a bot plays on with their health and cards. When the host leaves, the game is over for everybody. So the game asks the host first, also before ending a match for everybody.
- Whoever drops out of a match and joins again gets the place back from the bot before the next fight, with the cards it has by then and the name from before. One against one, too, and also when 8 people are there by now. This works after a reload, after a lost connection (press JOIN AGAIN) and in a new tab of the same browser. The place is only given to somebody new when a fight begins and there is no other bot. Then whoever comes back later counts as new, too.
- When there are more than 8 people at the end of a match, those who were in it stay, and whoever came last reads that the game is full.
- A sign with an exclamation mark at a head and at a name shows whose connection stutters, for the host and all guests. With only one guest in the match nobody can tell, then both get it.
- When a guest switches to another window, a match with one guest and no bots waits. In all others a bot plays for them until they are back. Without a time limit for picking, it also picks their card after 20 seconds.
- Whoever reloads the page comes back to the same game, in the lobby also to the same team. When the same game is open in two copies of a tab, the newest one counts and the other one is sent away. Whoever opens the link in another tab while the first one is still in the game is a second player. When that one still waits and the first tab is closed, it gets the place of the first one at the next fight, unless the first one is back by then.
- Every guest connects directly to the host. The host's browser runs the match, so it has to stay open and visible.
- Up to a delay (ping) of about 150 ms, neither the host nor the guest has an advantage. Above that, the host has one.
- The host and each guest can see each other's internet address (IP). Guests cannot see those of other guests. Play only with people you know.
- There is no relay server for the match. On some strict networks, for example in offices, the connection fails and the game says so.
- A link from a locally started game only works on the same PC.

## Privacy

There are no accounts, no cookies, no ads and no counting of visitors. The browser remembers your name, language, settings and options on your own PC, whether you have blocked before and read the notes about flashes and the internet address, and the code of the last game you joined with a random number, so that you get your place back.

- GitHub serves the page, so it sees your internet address, as with every website. Playing alone needs no other service.
- When you press INVITE or JOIN, three more services see your internet address: the public PeerJS service, which introduces the browsers and knows the code of the game, and one server each of Google and Cloudflare, which tell your browser its own public address. No match data goes through them.
- The host and each guest see each other's address. The host also gets your name, two random numbers, and whether you look at another window. One number belongs to this browser tab, the other one to this browser, and both are different in every game. They tell the host who is back and who was removed, and also when two tabs belong to the same browser. The other guests see your name, but never the numbers.

## Rules

- Two won fights are a round. The loser of a round picks one of three cards. Cards stack without an end: every percentage counts from what you already have, so +100% always doubles it, and hardly any value has a limit.
- Before every fight, the camera shows the arena from above for 5 seconds, with its name and what is special there. Nobody can move yet. Then it flies down to you during the 3, 2, 1. With calm effects it stands still.
- There are 59 kinds of cards in four tiers. Some come in several tiers with other numbers, which makes 75 cards: 20 common, 30 rare, 15 epic and 10 legendary. From 2 rounds behind, better cards get more likely, and after two offers without an epic card the next one has one.
- A card is only offered when it does something for you, and when its downside still costs you something. One of the three leans towards what you already have.
- Every card changes how you look: hats pile up, things hang on your back, the gun grows. Certain pairs of cards have a surprise.
- First to 5 rounds wins.
- Once friends are invited, picking takes at most 20 seconds, then a random card is taken.
- When everybody has picked, all taken tickets stay on the screen: one or two for 4 seconds, three or four for 6, more for 8, and between two starting cards for 2. Whoever does not pick sees each ticket as soon as it is taken.
- Up to four of them say in words what they do. With more, point at one, or use Tab. While you still choose, point at a head at the top to see what that person has taken.
- Bullets fall a little on their way: hardly on 5 m, about 1.1 m on 20 m. Aim higher at somebody far away. The options for gravity and places with less gravity change nothing about that.
- Every bullet flies up to 138 m, however slow or fast it is. Only very slow ones, slower than 7 m a second, end earlier, after 20 seconds.
- Nobody gets larger than 300%. Who has no room at a starting place begins at the nearest free one.
- Falling off costs 30 health and throws you back up. A block at the right moment prevents the damage.
- From 25 m up, nobody can jump again in the air. The highest platform is at 17 m.
- After 180 seconds, in teams after 90, the energy field rises until the fight is over. Nobody heals then, and after 30 more seconds a block no longer helps.
- If the last players of both teams go down at the same moment, the fight is a draw: no point and no card. If nobody did anything in a fight that ends in a draw, the match waits until somebody moves.

In teams:

- A fight ends when a whole team is down. Who is down stays out until the next fight and watches a teammate.
- Everyone in the losing team picks a card at the same time, from their own three.
- Shots and blasts do nothing to teammates, and teammates' shields let them pass.
- A smaller team gets more health, for example 150% with 2 against 3.
- Your own team is orange on your screen, the other team blue. You have a white ring under your feet, and teammates have a small arrow over their heads. Look at somebody to see their name.

## What the screen shows

The interface is made of the creature from the game: mouths are buttons, and words, players and health are teeth.

| Sign | Meaning |
| --- | --- |
| Balls at the top | Won rounds. The next ball fills up and opens one eye with the won fights of the running round |
| Faces at the top | Teammates with their health on the left, the other team on the right. Grey with crosses: out until the next fight |
| Teeth | 10 health each. White up to 100, gold up to 200, light blue up to 300, purple up to 400. With more than 400, each tooth of the lower row stands for more. The mouth turns red at 25 health or less |
| Shield | White: ready. Yellow with rays: active. Grey with a number: seconds to wait |
| Dots beside the crosshair | Bullets. While reloading, an arc that fills up |
| Papers beside the cards to pick | All values that you have for the next fight, with options and fun modifier. Pale: normal. Point at a card: the old number is small, the new one on a green label with an arrow up when it is better, on a red one with an arrow down when it is worse. From 1000% on it says 12x. MAX: it cannot get better. Point at a paper, or go there with Tab: words for every line |
| Black sign with a question mark | Point there, and it says in words what it means: the papers, and the cards of others |
| Small cards below them | Your own cards |
| Card, green, points up | Better for you |
| Card, red, points down, below the holes | Worse for you |
| Card, white, points to the sides | Different, neither good nor bad |
| Card, small arrow | When this happens, you get that |
| Paper of a card | White: common. Light blue: rare. Purple: epic. Yellow with rays: legendary |

## Arenas

There are 54. A match plays all that fit the larger team in a random order, and starts over when all were played. In the options you can choose arenas from a wall of photos, one by one or as a group: Calm (nothing moves, breaks or slips) or Wild. A chosen group also gets the arenas that come with a later version. Those that fit the teams come first. Chosen arenas that do not fit the larger team are left out, unless none fits: then they are played anyway.

An arena can have a small version for teams of up to two and a large one for teams of three and four. The larger team decides before the match. Both have the same name and colours.

| Arena | Made for | What happens there |
| --- | --- | --- |
| Crossing, Ring | 1v1, 2v2 | Platforms and gaps |
| Shoebox | 1v1, 2v2 | Tiny, you meet at once |
| Springs | 1v1, 2v2 | Lift pads throw you up to a tower |
| Ferry | 1v1, 2v2 | Ferries and lifts carry you |
| Glass House | 1v1, 2v2 | Walls and floor of glass |
| Lemon Jelly | 1v1, 2v2 | A small room with bouncy walls, and you are light |
| Thin Ice | 1v1, 2v2 | A frozen pond with a middle of glass |
| Lanes | 1v1 to 3v3 | Two lanes and a bridge |
| Doll Shop | 1v1 to 4v4, two sizes | The dolls look like the players of the match. Stand still and you pass for one |
| Occupied | 1v1 to 3v3, two sizes | A washroom. Doors hide you but not your feet, toilets throw you over the walls. Steam shows where the walls go on |
| Last Bus | 1v1 to 4v4, two sizes | An empty square, only the buses that drive back and forth are cover. You can ride on them |
| Chessboard | 1v1 to 4v4, two sizes | Only the dark squares are there, and rooks slide across |
| Dirty Dishes | 1v1 to 4v4, two sizes | Three layers of plates that break, pads lead back up |
| Baguette | 1v1 to 4v4, two sizes | One narrow sandwich with bites, or two that cross |
| The Archive | 1v1 to 4v4, two sizes | Shelves full of books slide to and fro, so your hiding place opens |
| Checkout | 1v1 to 4v4, two sizes | Belts carry you off the edge, unless you stand on a strip with a till or where the goods are read |
| Overpacked | 1v1 to 4v4, two sizes | A parcel in a parcel in a parcel with walls of glass. Foam stays as cover when they are gone |
| Bad Neighbours | 1v1 to 4v4, two sizes | Two houses with open fronts and a narrow street. Everybody starts in the garden behind the own house |
| Plughole | 1v1 to 4v4, two sizes | A bathtub. The water takes whoever stands still down the drain, ducks and soap stay where they are |
| Kitchen Scales | 1v1 to 4v4, two sizes | Two scales with huge pans. When one pan goes up, the other one on its beam comes down |
| Hourglass | 1v1 to 4v4, two sizes | Two rooms, one above the other, and a hole between them. Thin spots of glass become new holes |
| Going Up | 1v1 to 4v4, two sizes | Two houses with three floors and a big lift between them. Pads outside are the stairs, and a plate in the shaft brings back who falls in |
| Cheese | 1v1 to 4v4, two sizes | Inside a block of cheese. Tunnels go along below and across above |
| Sock Drawer | 1v1 to 4v4, two sizes | Drawers slide right through a huge chest and take you to the other side |
| Snack Machine | 1v1 to 4v4, two sizes | Three narrow shelves behind glass, which keeps you in until somebody shoots it |
| Waffle | 1v1 to 4v4, two sizes | Deep square holes and thin edges between them. The holes at the rim have no ground |
| Under the Bed | 1v1 to 4v4, two sizes | Below the bed you cannot jump twice, on top springs throw you high and there is hardly any cover |
| Squeeze Box | 1v1 to 4v4, two sizes | An accordion is pulled apart and pushed together. You can hide in its folds until they close |
| The Carpet Is Lava | 1v1 to 4v4, two sizes | A living room where only the furniture is safe. A robot in rubber boots carries you along the shelves |
| Flamingo Crossing | 1v1 to 4v4, two sizes | A river without a bridge. Hop over the backs of flamingos, or go round over the logs |
| The Wave | 1v1 to 4v4, two sizes | A stadium of giant fans who stand up one after the other. Run over their heads with the wave |
| Stuck Again | 1v1 to 4v4, two sizes | Snowy roofs. In at the fireplace, out at the chimney, and somebody is stuck in the one in the middle |
| Who Ate the Middle? | 1v1 to 4v4, two sizes | An eaten birthday cake: hop through its layers, run across on the candles, or let the cream throw you up |
| Domino Effect | 1v1 to 4v4, two sizes | White dominoes are stairs, red ones sink one after the other when the finger pushes |
| Flying Trapeze | 1v1 to 4v4, two sizes | Swings that meet in the middle, a net below and a wire above |
| Walk the Plank | 1v1 to 4v4, two sizes | Two pirate ships with a sea monster between them, which has eaten the middle of every plank |
| Belly Flop | 1v1 to 4v4, two sizes | A pool with boards at 3, 6 and 9 m. The green end of each one throws you to the next |
| Night Shift | 2v2, 3v3 | Two belts carry you along |
| Moon Garden | 2v2, 3v3 | In the middle you jump high and fall slowly |
| Pinball | 2v2, 3v3 | Bumpers throw you across the table, three of them come and go |
| Ski Lift | 2v2, 3v3 | Two icy mountains, a valley and two gondolas |
| Pop-up Book | 2v2, 3v3 | Every ten seconds the page turns, and the castle is a sea, or the other way round |
| Say Aaah | 2v2 to 4v4, two sizes | Inside a mouth. Teeth are cover, the tongue throws you back, pads lead to the upper gums |
| Big Numbers | 2v2 to 4v4 | You walk on the score, written as giant digits. Every round builds other ones |
| The Cat | 2v2 to 4v4, two sizes | A table laid for dinner, and a cat as big as a house. Every ten seconds her paws come down on two plates |
| Laundry Day | 2v2 to 4v4, two sizes | Bed sheets on long lines hide you, but stop no bullets, and now and then a gust lifts them |
| Gatehouse | 2v2 to 4v4 | Three gates open in turn |
| Pistons | 2v2 to 4v4 | Twelve platforms rise and sink |
| Treehouse | 2v2 to 4v4 | Branches wind up around a huge tree |
| Pyramid | 2v2 to 4v4 | Everybody wants the top |
| Two Castles | 3v3, 4v4 | Two forts, pads lead up to the roofs |
| Market Day | 3v3, 4v4 | A wide square with stalls |
| Slap Shot | 3v3, 4v4 | An ice rink with bouncy boards and goals of glass |

- A lift pad throws you straight up, as high as its rings of light rise. You steer in the air and have one more jump.
- Glass breaks after two normal bullets or a blast, and is back in the next fight. If the energy field throws you up, you break through glass above you.
- Ice is dark blue with white scratches. Getting going and stopping take long, unless you have a foot beside it.
- Bouncy walls have diamonds of light on their sides. They throw you back, and every bullet flies off them without using up a bounce, also one that explodes or goes through walls. Their top is an ordinary block.
- A gate blinks and ticks for a second before it moves. It lifts you when you stand on it.
- In Doll Shop an opponent who has not moved for half a second has no name and no health bar, and looks exactly like the dolls with their face. Moving, shooting, blocking or being hit shows them again at once.
  After 4 seconds without moving, all dolls within 8 m slowly turn their heads and look at that person. A doll breaks after two normal bullets. The mark of Highlighter always shows.
  Bots are fooled, too: they look at one of the nearby dolls after the other and sometimes shoot at one.
- The doors in Occupied are not see-through, end 0.7 m above the floor and break after two normal bullets.
- Say Aaah has a roof. In overtime the energy field stops below it, so nobody is pushed out of the room.
- In Pop-up Book the corner of the page lifts and ticks before it turns, and thin lines on the floor show what comes up where. The page itself is only a picture and hides the view for about a second, not at all with calm effects.
- In Hourglass the walls look like glass, but nobody can break them, only the thin spots in the floor. The lift pads below two of these spots throw you through the glass. You are light at the hole, so two jumps from the pile of sand lead up.
- Big Numbers shows your own rounds in green and those of the opponents in pink, on every screen. From 10 on only the last digit counts. Low dark stones stand where a digit has gaps.
- Under a paw of The Cat nobody gets hurt: the plate sinks with it, and two jumps lead back up. You can also ride on a paw.
- The sheets in Laundry Day stop only eyes: you and all bullets go through. They end half a metre above the ground, so feet show. A gust lifts all of them for 2 seconds, and before it they flap and foam flies by. Bots do not see through sheets either.
- What moves never squeezes anybody: a low step lifts you, everything else pushes you aside.
- With less gravity, lift pads and the energy field throw you as high as always, only slower. Your own jumps get higher.

## Options

In the lobby, for whoever opened it. The options are the same alone and online, and the browser remembers them.

- Five modes, always visible, each with its own face: Classic, Quick, Sniper (Glass and fast bullets, one hit is enough, also for a smaller team), Hockey and Chaos. A mode sets all options but the arenas and the strength of the bots, which stay as you have chosen them. Everything can be changed afterwards. What a mode is about stands in one sentence above GO, when nothing more important does.
- The button with the sliders opens all options on one page. It is yellow when something is chosen beside the mode.
  - As pictures, what people change often: rounds to win (1 to 100), fights per round, strength of the bots, arenas, one fun modifier (Moon, Ice, Rubber, Boom, Glass, Tiny, Vampires, or another one every round), how good the cards are, starting cards and who gets cards.
  - In a drawer, behind "9 more": health (50 to 300%), running speed, bullet speed, gravity (60 to 120%), fall damage, time to pick, time limit of a fight, friendly fire and help for the smaller team.
- The cards have five steps: Simple (only common ones), No yellow (no legendary ones), Normal, Better (epic and legendary ones more often) and The best (only those two).
- An orange dot marks what is different from the normal game. Guests can open and read all options, but only the host changes them.

The game speaks English and Turkish. The first time it takes the language of your browser. Change it in the settings.

Language, calm effects, sound, mouse speed, the size of the crosshair (50 to 150%), the camera and the name belong to each person and stay in their browser. Full screen is in the settings too, but a browser allows it only after a click, so it is not remembered. Only the name is sent to others, see Privacy. Volume counts for everything, and effects and music have their own sliders below it. Calm effects reduce flashing, shaking and movement, make the sound less deep and sudden and keep the music small. They start switched on when the system asks for less motion.

Pictures, sound and music get wilder with the share of the match that is played, so full chaos comes at the end of a match of any length. The background stays calm and only gets a few beams of light and a little more colour. Every new round starts a bit calmer than the last one ended.

## Where to change things

What a new card, arena or text needs is in CLAUDE.md, under Content and Words. The type-check and the tests name most of what is missing.

| File | Content |
| --- | --- |
| `src/sim/config.ts` | Speed, jump, gun, block, fall and bot values, and the numbers of special cards (`POWER`) |
| `src/sim/cards.ts` | All cards as data: tiers, numbers, and the few limits that are left |
| `src/sim/offer.ts` | Which three cards are offered, and the chances of the tiers |
| `src/sim/powers.ts` | What the special cards do, called from `match.ts` |
| `src/view/looks.ts` | How each card changes the character |
| `src/view/draw.ts` | The creature that the interface is made of: faces, hats, eyes, mouths, paper |
| `src/view/pictures.ts` | The picture on each card |
| `src/view/symbols.ts`, `chips.ts` | The small symbols, and one table for all values of a player: how a ticket and the papers beside it show them |
| `src/view/pick.ts` | The card pick, and the board with the taken cards |
| `src/view/values.ts` | The numbers on the papers beside the card pick |
| `src/view/intro.ts`, `lines.ts` | The introduction of an arena, and the line for each special thing |
| `src/view/lens.ts` | The camera: behind the player, in first person, and on its way down from above |
| `src/view/flight.ts` | The way of the camera down to the player |
| `src/view/hud.ts` | Everything on the screen during a fight |
| `src/view/look.ts` | Eyes that follow the mouse, and the panels for settings and controls |
| `src/view/shots.ts`, `pairs.ts` | How the cards change bullets, and pairs of cards with a special look |
| `src/view/crowd.ts` | Draws all parts of all characters, one call per shape |
| `src/style.css`, `src/view/hud.css`, `pick.css`, `intro.css`, `range.css` | How the menus, the fight, the card pick, the introduction and the shooting range look |
| `src/fonts/` | The two fonts and their licenses. `scripts/letters.py` added the Turkish letters |
| `src/words/words.ts`, `page.ts` | The two languages: `t`, and the texts of index.html |
| `src/words/tr-*.ts` | All Turkish words: cards, what they do, arenas, menus. `tests/words.test.ts` checks that every text is in both languages |
| `src/view/dolls.ts` | Doll Shop: the dolls, and opponents who pass for one |
| `src/view/sheets.ts` | The bed sheets of Laundry Day |
| `src/view/character.ts` | A character: the body, and everything that the cards put on it |
| `src/sim/arenas.ts` | Arena layouts, colours, team sizes and a short text for people who choose |
| `src/sim/mechanics.ts` | Lift pads, belts, light air, glass and everything that moves |
| `src/sim/match.ts` | Game rules, 60 fixed steps per second |
| `src/sim/rules.ts` | Options of a match, and the fun modifiers |
| `src/view/options.ts`, `choices.ts` | How the options are shown, and the pictures of the choices |
| `src/view/modes.ts` | The five modes, what they keep, and which arenas are calm |
| `src/view/who.ts` | The creature of each mode and fun modifier, arms and hands |
| `src/photos`, `src/view/photos.ts`, `scripts/photos.ts` | The photo of every arena for the options, the name of its file, and the script that makes it |
| `src/sim/bot.ts` | Bot behaviour |
| `src/sim/paths.ts` | How bots find their way: where somebody can stand in an arena, and the ways between these places |
| `src/sim/play.ts` | Runs a match: behind the menu, solo, as host or as guest |
| `src/sim/range.ts`, `src/view/range.ts` | The shooting range: its place, the dummies and the damage per second, and the drawer with all cards |
| `src/view/lobby.ts` | The two teams in the lobby |
| `src/view/pause.ts` | What the opponent draws on your face in the pause |
| `src/view/sure.ts` | The pop-up that asks the host before something ends for friends |
| `src/sim/lobby.ts` | Who plays with whom: joining, teams, bots, ready, start, leaving, rematch |
| `src/sim/tally.ts`, `src/view/end.ts` | Numbers and awards for the end screen, and how they are shown |
| `src/sim/recording.ts` | Saves a match and replays it exactly |
| `src/sim/sync.ts` | Keeps host and guests in sync and hides the delay |
| `src/sim/wire.ts` | How messages are packed |
| `src/sim/stutter.ts` | Finds out whose connection stutters |
| `src/sim/limit.ts` | Counts how much somebody may send |
| `src/sim/math.ts` | Vectors, random numbers, and `sin` and the like that give the same in every browser |
| `src/net.ts` | Codes and connections between the browsers, and how much a guest may send |
| `src/input.ts`, `src/settings.ts` | Keyboard and mouse, and what the browser remembers |
| `src/view/heads.ts`, `src/view/tags.ts` | What tells the players of a team match apart |
| `src/view/heat.ts` | How wild the match looks and sounds, from 0 to 1, worked out from the score |
| `src/view/audio.ts` | What is heard of everything that happens in a match, how loud and from where |
| `src/sound/sounds.ts`, `instruments.ts` | How every sound and every instrument is made. There are no audio files |
| `src/sound/dsp.ts` | The tools for that: waves, noise, filters |
| `src/sound/band.ts` | The music: tunes, who plays at which heat, pauses |
| `src/sound/bank.ts`, `worker.ts` | Works out all sounds in the background, the most important ones first |
| `src/sound/mixer.ts`, `music.ts` | Plays them: volumes, echo, how many at once, nothing over the limit |
| `src/view/arena.ts`, `surfaces.ts` | Platforms, pads, belts, glass, ice, bouncy walls, gates and how their surfaces look |
| `src/view/props.ts` | What is only drawn in an arena: how a box with a `skin` looks (a bus, a chess piece, a plate), and things that belong to no box. Decoration has no light on its edges, and `tests/props.test.ts` checks that it never looks like a place to stand or to hide |
| `src/view/leaf.ts` | The page that turns in Pop-up Book |
| `src/view/cat.ts` | The Cat: the cat behind the table. Only her paws are blocks for the rules |
| `src/view/view.ts` | Puts the picture of a match together |
| `src/view/world.ts` | Sky, energy field, rocks and light |
| `src/view/effects.ts` | Particles, flashes and what each event looks like |
| `src/view/events.ts` | Pictures and sound for everything that happens in a match |
| `src/view/` | The rest of the graphics |
| `src/main.ts` | Moves between the screens, and the main loop |

`src/sim` does not use the browser or Three.js. Humans, bots and online players all send the same small command object.

## Checks

`npm run check` runs all checks without a browser, most of them at the same time. `npm run check:browser` runs the browser tests. They can grab the real mouse. Both must pass on every pull request. The checks need Node.js 22.18 or newer.

| Command | Fails when |
| --- | --- |
| `typecheck` | Types do not fit, a card is incomplete, a text has no Turkish, or `src/sim` uses something that only browsers have |
| `check:bugs` | A bug that was fixed before comes back (`tests/bugs/`), a recording no longer replays exactly, a card does not do what it says, its ticket says something else than its numbers, it cannot be seen on the character or does not work with an arena or option, host and guests do not get from joining to a rematch, an option does not do what it says, a rule of team matches is broken, an arena has no photo, a place to get stuck or a side with an advantage in its layout, a sound is broken or too loud, or the music has a hole |
| `check:rules` | Players doing random things with random cards, teams and settings break a rule, for example more health than the maximum, or a part of the state does not reach a guest |
| `check:balance` | One of the 12 strongest known builds wins more than 90% against builds of the same tiers, or fights do not end |
| `check:fingerprints` | Eight fixed matches play differently than before, or a ticket or a number of a card, an arena or `src/sim/config.ts` is not the one in `tests/numbers.txt` |
| `check:arenas` | A fight between bots, alone or in teams, does not end by itself within 3 minutes in one of the arenas, or bots in teams stand still too often. Warns when one side wins too often. `npm run check:arenas -- 200 Ring` plays more fights in one arena |
| `check:net` | A host and up to 7 guests disagree with simulated delays and late messages, in any arena, or a guest does not hear of every hit, knock-out, broken glass, card effect, picked card, and start and end of a fight |
| `check:fair` | Equal bots win clearly more often as host than as guest, or the other way round. Also in teams where everyone has another delay |
| `check:browser` | A solo match or the replay of its recording, the shooting range, keyboard and mouse, aiming, drawing all bullets, a match of 4 against 4, the picture of every arena, the options, health as teeth, the sounds, a game of a host with two guests or the published version does not work in a real browser |

`node scripts/balance.ts` lets equal bots play every card against no cards, or one build against another: `node scripts/balance.ts one,glass,big rush`. With `same` instead of the second build, the opponents have random cards of the same tiers. Bots aim badly and block too well, so a number is a question and not an answer.

`check:fingerprints` also fails when the rules, cards, tickets, arenas, tuning values or the bot were changed on purpose. Then run `npm run fingerprints:update`, so the pull request shows what changed. In `tests/numbers.txt` it shows each changed number and ticket as one line: read them, because a typing mistake is saved like any other change.

`npm run photos` makes the photos of the arenas for the options, or only some: `npm run photos -- "Ring" "The Cat"`. Run it after a new arena or when one looks different. It needs Microsoft Edge.

The browser tests take several minutes and need Microsoft Edge. They build the game again into `dist` and use the ports 5198, 5199 and 9199, so do not run them at the same time as `npm run build`.

When a browser test fails, it saves a trace: every step with pictures and errors. Open it with `npx playwright show-trace <zip>`. With `--trace on`, a single test also saves the page at every step and the network traffic. The file is in `test-results/traces/`, or for a pull request in `traces` at the bottom of the run's page on GitHub.

http://127.0.0.1:5173/?auto lets a bot play for you. `?lag=80&late=5` adds 80 ms of delay and makes 5% of messages late. `?teams=4` starts with teams of 4 against 4, `?teams=2-3` with two against three. `?rounds=2` and `?fights=1` set how many rounds win the match and how many fights win a round. `?intro=0` leaves out the arenas before the fights. All of them work only in the local version.

## Report and fix a bug

1. Press F8, during the match or on the end screen. The game saves a recording in your downloads. It holds the commands of all players, but no names, addresses or invitation links. Online, only the host can do this.
2. `npm run replay -- <file>` plays it again without graphics, lists what happened and names the first fight that went differently, if any. A file from before a change to the rules, cards or arenas goes differently: check out the version of its date then. Two numbers after the file limit the list to those seconds.
3. Write a small test in `tests/bugs/` for the rule that was broken, not for the whole match. It has to fail. `tests/fight.ts` has a quick start for it: a fight that is already on, one step, players at a place, a bullet.
4. Fix the bug. The test passes, and stays forever.

Bugs in pictures, sound or on the guest's side are not in a recording. They need a browser test or a test like the ones in `tests/bugs/`.

## Version

The version stands in the corner of the start screen, for example 0.9.0. Two people can play together when the first two numbers are the same. Otherwise the game asks both to reload the page.

- The last number goes up for looks, sound, texts and small fixes.
- The middle number goes up when rules, cards, arenas, balance or the online messages change.
- The first number stands for a big milestone.

## Publishing

Each push to `main` publishes the game with GitHub Pages (`.github/workflows/pages.yml`). Before that all checks run, except when the files are exactly those that have passed them on the pull request (`.github/tested.sh`). Starting the workflow by hand always runs them. The rule on GitHub that a branch has to be up to date before a merge must stay on for this. Only the newest commit of `main` is published: a run that was overtaken by a later merge skips the last step and still counts as passed. If the checks of the newest commit fail, nothing is published until that is fixed.

The build writes the license notices of the used packages and fonts to `licenses.md`, which is published with the game. The fonts are Bagel Fat One and Sore Loser Small, both changed: letters for Turkish were added. Sore Loser Small was made from Londrina Solid, whose name is reserved for the original. Both are under the SIL Open Font License.
