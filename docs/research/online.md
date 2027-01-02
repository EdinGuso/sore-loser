# Online play

The numbers are from 2026-12-28 where no other date or version stands. Prices and tools change, so check them again before relying on them.

## More than two players

Measured with bots on a laptop while other work was running (`npm run check:sim`, which is gone since, and `npm run check:net`). The JSON values are from an earlier copy with 4 cards each.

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

- **The times of the guest are older than the arenas and bots of today.** On 2027-01-01 (0.35.0, the same PC, 200 ms ping, other cards and arenas, so not the same test) a guest in the last row needed 8.1 ms on average and 17.4 ms in the worst 5%.
- Before walls far away were skipped early, the guest needed 9.9 and 19.6 ms in the last two rows. Larger arenas and more cards make this worse again, so measure then.
- **Faster in 0.36.1.** Time of one step of the host (bots, rules, recording, packing for 7 guests, or 1 in a duel) and of one picture of a guest (unpacking, prediction), without drawing. Mean and worst 1%, on the same PC while other work was running, before and after in turns. Differences under 9% can be chance:

  | 8 players, if not said otherwise | Host | Host, worst 1% | Guest | Guest, worst 1% |
  | --- | --- | --- | --- | --- |
  | No cards | 0.17 > 0.15 ms | 0.67 > 0.58 ms | 0.16 > 0.14 ms | 0.49 > 0.41 ms |
  | 1 against 1, 8 random cards each | 0.08 > 0.07 ms | 0.47 > 0.38 ms | 0.12 > 0.12 ms | 0.52 > 0.48 ms |
  | 8 random cards each | 0.29 > 0.26 ms | 0.94 > 0.94 ms | 0.31 > 0.28 ms | 1.04 > 0.99 ms |
  | 15 random cards each | 0.59 > 0.39 ms | 1.6 > 1.1 ms | 0.91 > 0.65 ms | 2.7 > 2.1 ms |
  | 15 each, all for more bullets, up to 1120 bullets | 3.5 > 1.8 ms | 6.9 > 3.8 ms | 10.1 > 6.0 ms | 20.5 > 13.2 ms |
- **Upload of a host with 7 guests**, 4 against 4, 15 cards each, button always held, nobody is knocked out, 3 fights of 10 s. A player can have 400 bullets in the air, 125 in a shot. Before, 140 and 45, 29 bytes for a bullet, and a state in nearly every step:

  | Cards | Bullets, mean | Mbit/s | States a second | Before: bullets | Mbit/s |
  | --- | --- | --- | --- | --- | --- |
  | none, ordinary fights | 6 | 1.6 | 30 | 6 | 2.3 |
  | 15 random each | 172 | 9.1 | 30 | 163 | 20 |
  | two players with as many bullets as possible | 907 | 35 | 30 | 388 | 42 |
  | all eight like that | 3,200 | 78 | 20 | 1,120 | 111 |

  A bullet takes 20 bytes. Events wait for the next state, and with more than 2,000 bullets a state goes out only every third step. The largest message was 126 KB, browsers allow 256. With two players like that, a guest gets up to 1,100 events in a step and 10,000 a second.
- A picture with 8 players and 8 cards each takes 13 ms in Pistons and 14 ms in Market Day at 1600 x 900 on a weak graphics card (median, worst 10% above 14 and 16 ms). Without cards 1 to 2 ms less.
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
- `REWIND` far away is 0.75 because, without cards, 1 gave the guest the advantage (host 43%) and 0.5 the host (56 to 63%).
- That was measured in open arenas. In closed ones half of all hits happen within 5.5 m, and there the host won 61% at 150 ms, in The Archive 69%. One share for all distances is never right: with 1 it was 53% in closed arenas, but 45% in open ones.
  So the share is 1 while the nearest opponent is within 9 m, and 0.75 from 16 m on. All 30 arenas for one against one, cards without effect, 13,500 fights each (200 and 250 ms: 3,000 and +- 1 point), +- 0.5 points, on 2026-12-29:

| Delay (ping) | 0.75 everywhere | 1 up to 9 m, 0.75 from 16 m |
| --- | --- | --- |
| 0 ms | 53.1% | 52.5% |
| 80 ms | 55.1% | 49.4% |
| 150 ms | 55.7% | 49.5% |
| 200 ms | 57.7% | 53.6% |
| 250 ms | 64.1% | 65.3% |
| 150 ms, bots that never block or dodge a bullet, 6,700 fights | 56.0% | 53.1% |

- Single arenas still lean to one side at 150 ms: The Archive 57%, Glass House 40%. Without a network they are even, so it comes from the delay.
- Two of the nine arenas for jumping (0.33.0) lean to the guest, measured with an early version of the bots of 0.32.0: at 150 ms the host won 42.3% of 1,317 fights in Flying Trapeze and 43.0% of 1,336 in Walk the Plank, without a network 50.6 and 49.0%. The other seven: 45.8 to 54.0%.
- Not the cause: the new bots (with the bots of 0.17 still 58% in the six worst arenas), things that move, and who sees the other first.
- In teams with 150, 0 and 80 ms for the guests, the host's team won 46.5% of 1,833 fights two against two (before 53.4% of 1,087), and 49.6% instead of 56.7% three against three (about 260 fights each).
- Limits: above 150 ms the advantage returns. The furthest hits on a host who had reached cover, with a guest at 5 m who aims at the corner: 0.25 m behind it at 80 ms (before 0.10 m), 0.85 m at 150 ms (before 0.55 m), and 1 m at 250 ms or with many
  late messages, as before. At 20 m nothing changed.
- The rule uses only the shooter's own delay, so it also fits more players: a pair without delay won 49% of 253 fights against a pair with 80 and 150 ms.

## Explosions on the screen of a guest

A guest sees every explosion of the host. In five runs of 6 matches, with 0 to 100 ms each way and messages that overtake each other, the host had 1,084 to 3,805 in each run and not one was missing.
An older count said up to a tenth fewer. It stopped for both when the fight was over for the host, and the last explosion, which decides the fight, reaches the guest a moment later. Counted to the end, the host has 28.3 a second and the guest 28.5.

## Late shots at a near wall

The host lets the shot of a guest start in the past and fly up to now, and what it leaves at a wall on the way as well: small bullets, slime, a copy that bounces. Farthest place of a small bullet of Family Pack from its real way, on the screen of the guest, when those started only now, and today. Delay each way, 3 tries each:

| Wall | 50 ms | 100 ms | 150 ms |
| --- | --- | --- | --- |
| 2 m | 0.54 > 0 m | 2.71 > 0 m | 4.69 > 0 m |
| 4 m | 0 > 0 m | 1.09 > 0 m | 3.15 > 0 m |
| 7 m | 0 > 0 m | 0 > 0 m | 1.06 > 0 m |

With messages that overtake each other, up to 0.77 m is left now and then with Echo Chamber at 150 ms.

Since 0.48.0 kept bullets of Keep the Change and the ring of Clearance Sale catch up as well. Fights that guests won against the host, equal bots, both with the same cards, 150 ms of ping, 3,000 fights each, +-1.8:

| Cards | Before | Now |
| --- | --- | --- |
| Keep the Change | 48.5% | 49.6% |
| Clearance Sale | 44.2% | 48.2% |
| Both | 43.7% | 49.1% |

## Very long matches

34 matches between bots to 30 and 60 to 3 that started with 30 cards each, from 1 against 1 to 4 against 4: at the end up to 59 cards each. Every match ended, no broken numbers, and everything
reached the guest. Fights lasted 3 to 13 s in the middle, 40 s at most. At most 740 bullets and 23 KB for a state, 0.01 to 0.17 ms per step. Once a player had 142 bullets in the air instead of 141 because of
blocked ones, which does no harm.
