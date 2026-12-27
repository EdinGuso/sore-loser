# Changelog

Decisions and their reasons, newest first. Pull requests hold the details of each change.

## 2026-12-28
- Matches stay player-hosted, also when trying more players. A rented server comes if and when it is needed.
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
