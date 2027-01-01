# Sore Loser

Browser arena shooter, one against one up to 4 against 4. docs/README.md lists all documents, src/README.md is the map of the code. Read docs/ROADMAP.md at the
start of every task: it has the next steps in order and the known bugs.

## Workflow
- A merge to `main` publishes the game to players at once. Work on a branch and open a pull request.
  Only the owner merges.
- On the owner's PC, run only the type-check and what covers the change: single files with `node --test`, one part of `check`
  (for example `check:net` for messages, or `npm run check -- tests/cards`). Browser tests can grab the real mouse: ask the owner before each time you run them there, and
  then only the ones you need, `npx playwright test -g "<name>"`. GitHub runs everything on
  each pull request, except when only `*.md` files changed: so no check may read one. Call a pull request ready only when `Rules` and `Browser` have passed there.
- Pull request descriptions follow .github/pull_request_template.md, in simple words. Visible changes need pictures
  or short clips of the game. The files go to the branch `pr-media`, which is never merged, and are linked from there.
- After a visible change, look at it in the running game (`verify` skill).
- A bug fix starts with a test that fails without the fix, in the folder of its topic below tests/bugs/. Test the rule that was broken, not
  a whole match, and make sure the test notices when its situation did not happen. Never delete these tests.
- After a draw in which nobody did anything, a match waits until somebody does something. A test that goes on after one has to let a player press a key, or it never ends, also with `--test-timeout`.
- A bug report with a `.json.gz` file is a recording: `npm run replay -- <file>`.
- `check:fingerprints` fails on any rule change and on any change of a ticket. Run `npm run fingerprints:update` only if the change was
  meant, and say so in the pull request.
- Suggest balance changes (damage, speed, card effects, bot strength), but change numbers only when the
  owner has approved them.
- Follow-ups and bugs that are not fixed right away go to docs/ROADMAP.md, after asking. In this project it
  replaces the owner's private follow-ups list. The repository is public: tell the owner about a security
  problem privately instead of writing it down, and never store anything personal.
- Record decisions in docs/CHANGELOG.md with the reason, below the version that they come with, and numbers or sources in docs/research/.
  In a merge git keeps the changelog lines of both sides: look for lines that stand there twice afterwards.

## How much code to write
The ponytail skill applies to every coding task. It decides how much code to write, not whether to ask.
Other rules win over it.

@.claude/skills/ponytail/SKILL.md

## Game rules (src/sim)
- No browser APIs and no Three.js: Node runs these files directly in the checks.
- Imports need the `.ts` extension.
- Never use Math.random or the clock. Use `rand(player)` for a player's shots and `match.rng` for the
  rest. The bot has its own numbers. Otherwise recordings do not replay and the guest predicts wrongly.
- Use `sin`, `cos`, `atan2`, `asin` and `hypot` from src/sim/math.ts, not from Math: browsers round those differently.
- Change a match only through `step` and `pick` of a `Play` (src/sim/match/play.ts), or recordings miss it.
- One step is always `DT`. Do not slow or skip steps for effects, do that in src/view.

## Version
`VERSION` in src/sim/online/lobby.ts is the only place. Every pull request that changes the game raises it once, not one with only
docs, tests or tools. A higher number sets the ones after it back to 0. Write the new version into the pull request.
- Last number (0.9.1): looks, sound, texts, and fixes that leave the rules and the online messages alone.
- Middle number (0.10.0): messages, match state, rules, cards, arenas or tuning values change, even in a fix. Otherwise an old open
  page can join a new one and drift apart.
- First number (1.0.0): only when the owner says so.

## Online play
- The host decides damage, deaths and match flow. The guest only predicts.
- States travel as packed numbers (src/sim/online/wire.ts), one description for both directions. The type-check names
  what is missing there, in `ONLY_HOST` (src/sim/online/sync.ts: which events only the host decides) and in `load` (src/sim/online/snapshot.ts), but not optional fields.
- These fail without an error when forgotten:
  - new `Player` field: set it back at the start of a fight, if it should not stay: in `ready` (src/sim/match/match.ts) or `placePlayers` (src/sim/match/rounds.ts)
  - new event type: what it looks like goes to src/view/match/events.ts, the type-check names only its sound. If only the host decides it, add it to
    `TOLD` in scripts/checks/net-match.ts, or `check:net` does not notice when a guest never hears of it
  - new switch in `Cmd`: add its bit to `flags` in src/sim/online/sync.ts
- The type-check names a new setting in `Rules` that is missing in `cleanRules` or on the options screen. The host's choice is `Options`:
  only what was changed, so that a new normal value reaches everybody.
- Everything from the other browser is untrusted. Validate it. Names go through `cleanName` and are written only with
  `textContent` or `make`, never with `innerHTML`.
- A guest can leave in every phase, and a bot takes the place. Nothing may wait for a certain person.
- Never write "the other player" or `1 - id`. Ask `enemies`, `canHit` or `team`, there can be 8 players.
- Every guest has its own `HostSync` with its own delay. What a guest may do is decided by the connection a
  message came through, never by what the message says.
- Matches are player-hosted. Keep the way to a server open: nothing in src/sim may need a page.

## Content
- Cards are data in src/sim/cards/kinds.ts. `plus` adds up, `more` and `less` multiply, so the order never matters. A value gets
  either whole amounts or percentages, never both, or a card cannot give exactly what it says. The words
  of a ticket come from the numbers through `VALUES` in src/view/cards/chips.ts.
- Cards stack: check many copies. Values have no limit, except in `LIMITS` (src/sim/cards/cards.ts) where the computer needs one. `max: 1` is for cards that
  are only switched on. A card that gives a percentage for a while counts its copies, see `times` in src/sim/cards/powers.ts. Host options and fun modifiers
  come after the cards, in `applyRules` (src/sim/rules.ts), and keep to the same limits.
- A new card needs an entry in src/sim/cards/kinds.ts, a look in the file of its group in src/view/characters/looks/ and a drawing in src/view/cards/pictures.ts. A
  new kind of value also needs an entry in `VALUES` in src/view/cards/chips.ts. The type-check names what is missing. What a special card does goes to src/sim/cards/powers.ts,
  or to powers-bullets.ts beside it when a bullet does it, its numbers to `POWER` in src/sim/config.ts.
- What a card leaves in the world (slime, an open vacuum cleaner, a waiting echo, a piano) is a bullet with a `mode` or a `look`.
  So it is saved, sent, limited and removed without extra code.
- What cards and players do must use `m.boxes` (moves and breaks), `m.speed` and `m.gravityAt`, not the
  plain values of the arena and src/sim/config.ts. tests/match/together.test.ts has examples.
- No card has a fixed number for damage. It takes a part of `shotDamage` (src/sim/cards/powers.ts), where the other cards are in.
- New effects need a weaker version for `calm`.
- A new arena goes into the file of its theme in src/sim/arenas/, and its name with the next number into `PLACES` in arenas.ts there. The `skin` of its blocks and its props go into
  the file of the same theme in src/view/arenas/props/. A skin needs a name that no other theme has: the later one would win without an error of the type-check, only tests/view/parts.test.ts names it.
- A new mechanic of an arena needs a line in src/view/arenas/lines.ts. The type-check names it when it is missing.
  An arena with a trick of its own gets its own line there, by the `skin` of its blocks. Nothing names it.
- A new arena, or one that looks different, needs its photo: `npm run photos -- "<name>"`. It writes a new one into src/photos/: move it into the folder of its theme. A test names an arena without one, not one with an old photo. Nothing names its missing row in docs/play/arenas.md.
- The papers beside the card pick show a value when it is a number, counts always (every shot, hit or block) and grows with more cards.
  Then its entry in `VALUES` also gets `part`, `words` and `say`. Nothing names it when they are missing.

## Words
- The game speaks English and Turkish. English stands in the code and is the key to its Turkish in src/words. Every text that somebody can see or a screen reader can read goes
  through `t('English {hole}', { hole })`, or has the type `Plain` in data and goes through `t` where it is shown. Names of cards and arenas: `cardName`, `arenaName`.
- The type-check names a card, arena, line, option or text of `t` without Turkish. `tests/view/words.test.ts` names the texts of index.html and sentences that go around `t`.
- Turkish has its own jokes, never word for word. Casual, with "sen". No ending behind a hole, because it changes with the word before it.
- src/sim knows no language, and nothing about it is sent: friends with different languages play together. Browser tests run in English.
- What draws a text has to draw it again when the language changes, also behind the pause: `setLanguage` in src/app/settings-panel.ts.

## Folders
- A folder has about 10 entries, a code file about 300 lines. 400 is no hard limit, but a file is larger only when that makes sense. The same topic has the same name in src/sim, src/view and tests.
  tests/view has the rest of the picture, and tests/bugs is sorted by what went wrong.
- A file with the name of its folder, such as cards/cards.ts, puts the files beside it together. kit.ts holds what those files share.
- The files in src/app use each other. What runs while the page loads goes into the start function of its file, never beside it, or the page stops before it begins.
- When a folder in tests/bugs reaches 13, split it by kind.

## Packages
- Ask before adding a package. Versions are exact, install scripts are off, nothing is installed globally.
- After adding one, check that dist/licenses.md lists it. Packages packed inside others need an entry in
  vite.config.ts.
- In a new worktree, run `npm ci` first.
