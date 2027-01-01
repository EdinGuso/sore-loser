# Testing and rejected ideas

The numbers are from 2026-12-28 where no other date or version stands. Prices and tools change, so check them again before relying on them.

## Testing

- Replaying commands alone matched 0 of 40 matches while the bots shared the match's random numbers, and 40 of 40 with their own.
- Matches recorded in Node differed in Chromium and Firefox until `src/sim` got its own sin, cos, atan2, asin and hypot.
- Ten screenshots of the same moment gave ten different pictures.

## Rejected

- **Relay server:** direct connections worked. PeerJS's free relays no longer exist, so it would mean an account and a server part.
- **Delaying the host's input:** feels worse, and cannot be fair with many players and different delays.
- **Entity system, framework, monorepo:** do not pay off at this size.
- **Ready-made skill sets for Three.js, game design or architecture:** general, or built around their own project template. `threejs-performance` from [cloudai-x/threejs-skills](https://github.com/cloudai-x/threejs-skills) may help if the frame rate becomes a problem.
- **The ponytail plugin's scripts, review and audit skills:** a cost board we do not need, and overlap with `/simplify`.
- **Hooks for type-checking or blocking pushes:** the build and GitHub's ruleset already do it reliably.
- **Screenshot comparison, automatic retries, the public PeerJS service in tests:** fail or pass without a real reason.
