# Research

Numbers behind the decisions, as of 2026-12-28. Prices and tools change, so check them again before relying on them.

## More than two players

Measured with an N-player copy of `src/sim`, bots, 4 cards each, on an i9-11900H while other work was running. The compact size is counted from a field layout, not from working code.

| Players | Time per step | State as JSON | Host upload today | Host upload, compact |
| --- | --- | --- | --- | --- |
| 2 | 0.06 ms | 3.0 KB | 0.9 Mbit/s | 0.09 Mbit/s |
| 4 | not measured cleanly | 7.4 KB | 7.6 Mbit/s | 0.5 Mbit/s |
| 8 | 0.38 ms | 13.4 KB | 37 Mbit/s | 2.0 Mbit/s |
| 16 | 0.73 ms | 24.1 KB | 169 Mbit/s | 7.5 Mbit/s |

- A step may take 16.7 ms. Arenas with four times as many blocks reach 10.7 ms with 16 players and 10 cards each, so large arenas need a faster collision search.
- Guests may hit a limit first, because they replay the whole match after each state. Later, they should replay only their own player and bullets. (estimate)
- Half of the home connections in [Germany](https://telecomlead.com/broadband/germany-isp-performance-2026-deutsche-glasfaser-tops-broadband-speeds-as-fiber-rollout-accelerates-126828) upload less than about 38 Mbit/s.
- Every guest needs a direct connection to the host. In [data from 2015-16](https://webrtchacks.com/usage-stats/), 22% of sessions needed a relay.

**Player-hosted or server:** hosting by a player is free and works for 8 with compact messages. But the match ends when the host leaves, the host can cheat, and every guest has to reach the host directly. A server solves all three. It starts to make sense from about 5 players.

| Server | Price | Browser connection |
| --- | --- | --- |
| [Fly.io](https://docs.fly.io/about/pricing) (best fit: runs `src/sim` in plain Node) | from $2.19 a month plus traffic, about 2 cents per hour with 8 players (estimate) | WebSocket |
| [Cloudflare Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/) | free for about 1 to 2 hours a day with 8 players, then from $5 a month. Not known whether it keeps 60 steps per second | WebSocket |
| [Hetzner CPX02](https://www.hetzner.com/cloud/regular-performance/) | from EUR 5.49 a month plus VAT | any, managed by ourselves |

## Host advantage

Rounds won by the host, equal bots, about 1,450 to 2,000 rounds each, +- 2 to 3 points:

| Delay (ping) | Before | After |
| --- | --- | --- |
| 40 ms | 56% | 49% |
| 80 ms | 63% | 50% |
| 150 ms | 69% | 50% |

- Causes: the guest aimed at a guessed position, and saw enemy bullets late. Each was worth about 10 points at 80 ms.
- `REWIND` is 0.75 because, without cards, 1 gave the guest the advantage (host 43%) and 0.5 the host (56 to 63%).
- Limits: above 150 ms the advantage returns (58% at 220 ms, 66% at 300 ms). The host can be hit about 0.8 m after reaching cover at 80 ms, at most 1.8 m.
- The rule uses only the shooter's own delay, so it also fits more players. In a simplified model, pairs with 0 to 200 ms gave 47 to 54%.

## Many bullets

Time per picture to place and send bullets, 1600 x 900, Intel UHD graphics, median of 80 pictures:

| Bullets | Before | After |
| --- | --- | --- |
| 468 | 0.8 ms | 0.3 ms |
| 1170, the most in 1v1 | 1.9 ms | 0.5 ms |
| 4680, the most in 4v4 | 7.8 ms | 1.9 ms |

The whole picture takes 12.5 ms without bullets, 13.5 ms with 1170 and 19.8 ms with 4680.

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
