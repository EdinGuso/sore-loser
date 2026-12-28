# Changelog

Decisions and their reasons, newest first. Pull requests hold the details of each change.

## 2026-12-28
- Every fixed bug gets a permanent test. Most tests run the rules without a browser, because that is fast and exact.
  Only four browser tests, no screenshot comparison and no retries, because those fail without a real reason.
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
