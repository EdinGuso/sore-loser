# Changelog

Decisions and their reasons, newest first. Pull requests hold the details of each change.

## 2026-12-28
- Balance test of all cards by bots with three levels of skill. Changed only what is also clear without bots:
  - Perfect Timing halves the cooldown once per block, not once per caught bullet, and always leaves 0.8 seconds without
    a shield. Five bullets of Scatterbrain left no cooldown at all, so the shield never went down.
  - Switcheroo changes places once per block. With two bullets at once, both changed back and nothing happened.
  - Glass Jaw gives +100% damage instead of +75%. Before, both sides needed 3 hits instead of 4, so the risk had no reward.
  - One and Done reloads 20% faster. It was worth less than an average common card for bots of every skill. Its damage
    stays, because more would win with a single hit without any other card.
  - Sore Loser gives +25% damage. Being a ghost saves only about one lost fight in seven.
  - A bullet of Boomerang Tax that comes back ends the reload of One and Done. Before, catching it did nothing.
  - One against one has a time limit too, 180 seconds. Two players with many healing cards could fight for over 10 minutes.
  - Words that hid something: Boom also hurts you, Pep Talk reaches only teammates nearby, Bubble Wrap ignores small
    hits, Blank Cheque stops at 10 health.
- Not changed although they win often: Seeker, Umbrella Policy and other block cards. Bots aim badly and block by reflex,
  so only people can tell.
- `check:balance` only looks at the ten strongest known builds and at 90%, far above what they reach (up to 80%). A
  narrow limit would fail for reasons that are only luck.
- 45 kinds of cards in four tiers instead of 10 cards. Simple number cards exist in several tiers, special ones in one.
  The losers get better chances only from 2 rounds behind: enough to notice, not worth losing on purpose.
- Cards are data. Bonuses add up and penalties multiply, so the order never matters and nothing explodes in long matches.
  The words on a card are made from its numbers, so they cannot be wrong.
- No list says which card is a wasted pick. The game compares the values with and without it and does not offer it when
  its main value gets less than 5% better.
- Changed numbers of old cards: common Big Shot +35% damage, because +20% never saves a hit. Quick Guard has no health
  any more, it was the strongest card because of it. The block always leaves at least 1.3 seconds without a shield.
  Seeker stops at two. Buckshot is now called Scatterbrain, because ROUNDS has a Buckshot.
- What is in a Mystery Box is drawn with the offer, not with the click, so the order of the clicks still changes nothing.
- The moon of Night Shift numbers its bullets apart from the shots of its owner. Otherwise a guest would see own shots twice.
- Switcheroo changes places at the end of a step, because during a step the others can stand at their places of the past.
- One player has at most 140 bullets in the air. Fewer were planned (120), but then the test for invisible bullets could
  no longer reach the numbers it was written for.
- Perfect Timing and One and Done do not stop the picture, as first planned. The camera jumps closer for a moment, which
  needs no second clock.
- All parts of all characters are drawn with one call per shape. 8 players with 8 cards each have about 840 parts and
  take about 15 ms per picture on an Intel UHD at 1600 x 900, without cards about 13.
- With many effects at once, each one gets weaker. Otherwise a late fight turned white instead of colourful.
- Bots take the best card, and one that fits if there is a choice. Balance tests let them take any.
- Teams of 1 to 4 players a side, uneven allowed. One against one is a team match with one player per team, not a second
  mode: 177 fights recorded before the change replay exactly with the same settings.
- Two won fights are a round by default, as in ROUNDS, so cards come less often. The owner's choice. The other settings of
  a match are one plain object that the recording and the network carry too, so new ones cost little.
- All losers pick at the same time, and everything random is drawn before, so the order of the clicks cannot change a
  replay. Bots pick from outside like people do. The rules no longer know who is a bot.
- The chosen card is shown for 0.8 seconds before the next fight. The bot now needs 1 to 3 seconds instead of 3.
- States are packed numbers instead of JSON, because 8 players would need 37 Mbit/s and many browsers refuse messages
  above 256 KB. Commands stay JSON: small, and easier to read when something goes wrong.
- Guests still predict everything. A smaller prediction was planned for 8 players, but faster wall tests made it cheap enough.
- In a team match, names are ordinary page text and not part of the 3D picture, so they stay sharp when the resolution goes down.
- Opponents show no health in team matches, and their name only where they can be seen. One against one keeps the health bar.
- Bots no longer turn back in the middle of a jump to a higher platform, and save the second jump for the gap. Fights in Lanes
  took up to 72 seconds because of that, now about 30.
- The picture gets wilder as a match goes on. One number, `heat`, drives sky, energy field, platforms and effects.
  Every screen works it out from score and cards, so nothing is sent and no rule depends on it.
- Each arena has three clearly different light colours: `glow`, `accent` and `field`. None may be close to the orange
  or blue of the players, also not when mixed: yellow light on pink looked like the orange player.
- Effects get fewer by themselves while pictures are slow, before the resolution goes down.
- `calm` in world and effects limits flashes, shaking and motion. Strong light flashes come at most three times per
  second for everyone.
- `src/sim` is type-checked without browser types, so that Node and a later server can run it. Scripts and tests are
  type-checked with the Node types that come with the `peer` package. No new package.
- A card lives in two places, rules and look, because the rules must not know the graphics. The type-check names the
  missing one. Arena colours are part of the arena.
- Match control lives in `src/sim`, although it is not a rule: there it is checked to need no page.
- Screen shake is only a picture. The aim ignores it, so stronger effects cannot change who hits.
- Recordings hold one number per round. The whole state of every round would be exact too, but make files larger.
- At most 5000 bullets are drawn and sent, enough for 4 against 4 with today's card limits. Growing without a limit was
  not chosen, because a broken message could then fill the guest's memory.
- Every fixed bug gets a permanent test. Most tests run the rules without a browser, because that is fast and exact.
  Only a few browser tests, no screenshot comparison and no retries, because those fail without a real reason.
- The browser tests use the installed Edge and a connection server on the same PC, so they download nothing and do not
  depend on a public service.
- The browser test for recordings compares every step with the replay in Node, not only the end: each round starts
  fresh, so a changed command in round 1 was not noticed at the end.
- Only `main` can be published, also when the workflow is started by hand, and only after both test jobs.
- The goal is 8 or more players per match later. They are tried player-hosted first, and a rented server comes
  if and when it is needed.
- Fairness between host and guest never comes from slowing down anyone's controls. That feels worse, and cannot
  work with many players who all have different delays. Instead, a guest's shots count against what was on the
  guest's screen, at most 0.2 seconds back.
- Four clean-ups come before new game features (see ROADMAP.md). No rewrite: the base is sound.
- Everything about the game is kept in this repository, also follow-ups and known bugs.
- `main` is protected on GitHub: pull requests only, nobody can skip the rules. Merge is for commits worth keeping
  apart, squash for branches with small corrections. No rebase.
- Branches are tried out on the owner's PC. A preview page for a branch was not wanted for now.
- Every change goes through a pull request with checks, and only the owner merges, because a merge publishes.
- Balance numbers change only with the owner's approval.
- Shared Claude rules and skills live in the repository. The ponytail skill is a copy without the plugin's
  scripts (v5.4.0, MIT, https://github.com/DietrichGebert/ponytail), because only its instructions are needed.
  Update it by hand after reading the changes.

## 2026-12-27
- No relay server for online play. Direct connections worked in the first real test.
- GitHub Pages and a public repository, without a license: all rights stay with the owner.
- The host's browser runs the match, because it is free and needs no server.
- Third person by default with a switch to first person.
- The name is Sore Loser, because losing a round makes you stronger. A web search found no game with that name. That
  was not a trademark check.
- Falling off an arena hurts and throws you back up instead of killing you, and a well-timed block prevents the
  damage, as in ROUNDS and CRACKED.
- One bot with a fixed strength. Sound effects without music. All graphics and sounds are made in code.
- The first to 5 rounds wins by default, and any other number can be entered.
