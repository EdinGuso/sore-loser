# Research

Numbers behind the decisions, as of 2026-12-28. Prices and tools change, so check them again before relying on them.

## More than two players

Measured with bots on an i9-11900H while other work was running (`npm run check:sim`, `npm run check:net`). The JSON values are from an earlier copy with 4 cards each.

| Players | Rules per step | Bots per step | Host upload as JSON | Host upload, packed |
| --- | --- | --- | --- | --- |
| 2 | 0.004 ms | 0.003 ms | 0.5 to 0.9 Mbit/s | 0.08 Mbit/s |
| 4 | not measured | not measured | 7.6 Mbit/s | 0.4 Mbit/s |
| 8 | 0.011 ms | 0.007 ms | 37 Mbit/s | 1.8 Mbit/s |

Eight players with many cards, 170 ms ping, median and worst 5% of the steps. A step may take 16.7 ms:

| Cards each | Most bullets | Largest state | Rules | Packing | One guest, with prediction |
| --- | --- | --- | --- | --- | --- |
| 10 mixed | 150 | 5 KB | 0.08, 0.17 ms | 0.1, 0.2 ms | 0.4, 1.0 ms |
| 20 mixed | 412 | 12 KB | 0.2, 0.4 ms | 0.3, 0.4 ms | 1.4, 2.2 ms |
| 15, all for more bullets | 1109 | 32 KB | 0.2, 0.6 ms | 0.5, 1.0 ms | 1.4, 3.3 ms |

- Before walls far away were skipped early, the guest needed 9.9 and 19.6 ms in the last two rows. Larger arenas and more cards make this worse again, so measure then.
- A picture with 8 players and 8 cards each takes 13 ms in Pistons and 14 ms in Market Day at 1600 x 900 on Intel UHD graphics (median, worst 10% above 14 and 16 ms). Without cards 1 to 2 ms less.
- Uneven teams of equal bots without cards, share of fights the smaller team won, 150 fights each, +- 4 points: 31% at 1 against 2, 31% at 2 against 3, 45% at 3 against 4. Without the extra health: 13% at 2 against 3, 16% at 3 against 4.
- Half of the home connections in [Germany](https://telecomlead.com/broadband/germany-isp-performance-2026-deutsche-glasfaser-tops-broadband-speeds-as-fiber-rollout-accelerates-126828) upload less than about 38 Mbit/s.
- Every guest needs a direct connection to the host. In [data from 2015-16](https://webrtchacks.com/usage-stats/), 22% of sessions needed a relay.

**Player-hosted or server:** hosting by a player is free and works for 8. But the match ends when the host leaves, the host can cheat, and every guest has to reach the host directly. A server solves all three. It starts to make sense from about 5 players.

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
- The rule uses only the shooter's own delay, so it also fits more players: a pair without delay won 49% of 253 fights against a pair with 80 and 150 ms.

## Many bullets

Time per picture to place and send bullets, 1600 x 900, Intel UHD graphics, median of 80 pictures:

| Bullets | Before | After |
| --- | --- | --- |
| 468 | 0.8 ms | 0.3 ms |
| 1170, the most in 1v1 | 1.9 ms | 0.5 ms |
| 4680, the most in 4v4 | 7.8 ms | 1.9 ms |

The whole picture takes 12.5 ms without bullets, 13.5 ms with 1170 and 19.8 ms with 4680.

## Arenas

Equal bots without cards, 500 to 600 fights per arena and team size, +- 2 points for the share of one side:

- A fight takes 10 to 22 s (median), the longest 59 s. One side won 47 to 55% everywhere. The 55% are Market Day with 3 against 3, which is the same after half a turn, so this is probably chance.
- Falls per fight: 0 in Night Shift and Market Day, up to 8 in Two Castles with 4 against 4.
- One step of the rules with 8 bots takes 0.03 to 0.05 ms, most in Pistons.
- A picture with 8 players at 1600 x 900 on Intel UHD graphics takes 12.5 to 13.1 ms at the start of a match and 13.2 to 14.3 ms when it is at its wildest (median of 300, Crossing, Pistons and Two Castles). Shadows take about 2 ms of that, the glow 2 ms, the characters 2 ms and the arena 1 ms.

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
