# Sore Loser

Browser 1v1 arena shooter. README.md has the commands, the rules and the file map.

## Workflow
- A merge to `main` publishes the game to players at once. Work on a branch and open a pull request.
  Only the owner merges.
- Before a pull request, run every `check:*` script in package.json and `npm run build`.
- After a visible change, look at it in the running game (`verify` skill).
- A bug fix starts with a check that fails without the fix.
- Suggest balance changes (damage, speed, card effects, bot strength), but change numbers only when the
  owner has approved them.
- Bugs that are not fixed right away go to the owner's follow-ups list, after asking.
- Record decisions in CHANGELOG.md with date and reason.

## How much code to write
The ponytail skill applies to every coding task. It decides how much code to write, not whether to ask.
Other rules win over it.

@.claude/skills/ponytail/SKILL.md

## Game rules (src/sim)
- No browser APIs and no Three.js: Node runs these files directly in the checks.
- Imports need the `.ts` extension. The type-check does not catch a missing one.
- Never use Math.random or the clock. Use `rand(player)` for a player's shots and `match.rng` for the
  rest. Otherwise checks are not repeatable and the guest predicts wrongly.
- One step is always `DT`. Do not slow or skip steps for effects, do that in src/view.

## Online play
- The host decides damage, deaths and match flow. The guest only predicts.
- Raise `VERSION` in src/main.ts when messages, match state, rules, cards, arenas or tuning values
  change. Otherwise an old open page can join a new one and drift apart.
- These fail without an error when forgotten:
  - new `Player` field: add it to `Match.load`
  - new event type: add it to `validEvent` and `fromHost` in src/sim/sync.ts
  - new `Cmd` field: add it to `pack` and `unpack`
- Everything from the other browser is untrusted. Validate it.
- Matches are player-hosted. Keep the way to a server open: nothing in src/sim may need a page.

## Content
- The `good` and `bad` texts of a card must match what `apply` does. Cards stack without a limit, so
  check many copies and add a cap in `statsFor` if needed.
- A new arena needs its own entry in `PALETTES` (src/view/world.ts), or it reuses older colours.

## Packages
- Ask before adding a package. Versions are exact, install scripts are off, nothing is installed globally.
- After adding one, check that dist/licenses.md lists it. Packages packed inside others need an entry in
  vite.config.ts.
- In a new worktree, run `npm ci` first.
