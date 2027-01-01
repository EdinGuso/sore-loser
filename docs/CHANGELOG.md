# Changelog

Decisions and their reasons, newest first. Pull requests hold the details of each change. When this page gets longer than about 200 lines, its oldest days move to a file of their own in changelog/. Do that only on the lowest open branch, because git keeps the lines of both sides.

## 2027-01-01

- The files lie in folders by topic (owner), because folders with 20, 40 or 90 files were hard to look through. Now every folder has about 10 entries. A topic has the same name everywhere: arenas, bots, cards, match, online, and what all topics use lies beside them. Only places and paths have changed, by a script, and the finished game is the same. Older entries here keep the old names of files.
  The photos of the arenas and later the code of the arenas have the same themes, such as kitchen, town and water. `plain` and `tricks` are the early arenas without a theme. The game finds a photo by the name of its file alone, so a folder can change.
  The top still holds 17 entries, because the tools look for their files there. Only the two settings for the type-check of the rules and of the scripts moved into the folder they are for. No test counts the entries, it is a rule in CLAUDE.md.
- The documents have a new order (owner), because the README had 339 lines. It is now for somebody who opens the repository for the first time, with pictures. All others are in docs/, one file for one reader and one question. The text was moved and not rewritten, so that a script could compare every sentence.
  The map of the code is src/README.md, because GitHub shows it to whoever opens that folder. Research is split by subject and the changelog by day: nobody reads the old days from top to bottom, and sorting more than 400 entries by subject would bring mistakes. Old entries keep the old names of files.
  CLAUDE.md stays at the top. It would also work in .claude, but people and tools look for it there first. The pictures of the README are on the branch pr-media, so they cost nothing in `main`.
- A mouse with a red right button stands on the shield until somebody has blocked once (0.35.0). A newcomer found running and shooting by habit, but blocking only by accident. The game need not know who is new: the browser remembers the first block, so people who have played before see the mouse once more, too.
  It counts when the key was pressed and a shield came up, so not in the 3, 2, 1 and not when a bot helps out. It is not there during the introduction of an arena, because both at once is confusing, nor while the shield loads or somebody watches a teammate. Signs for the other keys were left out, and the owner feels that there is a better way to teach new players, so that is on the roadmap.
- The host reads above GO in one sentence what the chosen mode is about. Guests could read it all the time, the host only by resting the mouse on a face. An empty team, the code to send and people who are still asleep come first, and rules of your own have no sentence. When everybody is ready, both stand there, or a host with friends would never see it.
- Bots no longer shoot away glass that is in their way. They hardly ever did, in 0 to 3 of 100 fights and only in Overpacked and Occupied, and without it they are as strong as before. They go around whole glass, shoot at people behind it as always, and walk through what is already broken.
  The middle stall of the large Occupied has a door of glass and no other way in, so three bots would have needed 90 instead of 13 seconds for somebody who stands still in there. Now the lift pad beside it leads there: a pad also leads to places that nothing else reaches.
- The barbecue is no longer an idea for an arena (owner).

## Older

- [2026-12-31](changelog/2026-12-31.md)
- [2026-12-30](changelog/2026-12-30.md)
- [2026-12-29](changelog/2026-12-29.md)
- [2026-12-28](changelog/2026-12-28.md), with 2026-12-27
