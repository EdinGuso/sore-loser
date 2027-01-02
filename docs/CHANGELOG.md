# Changelog

Decisions and their reasons, by version, newest first. The date is the day on which the version went online. What raised no number, such as documents and tests, stands under the version of its time. Pull requests hold the details of each change. Old entries keep the old names of files.

## 0.48.3 (2027-01-02)

Only Anger Management changes, no rule of a match.

- Anger Management warns when no match could give you these cards, and marks the card that it is about (owner). Whoever takes a card off keeps the others, so this can happen: 8 Slow News and 3 Straight Answers, then one Straight Answer less. A build counts as impossible only when there is no order in which each card would have been offered.
- Two reasons on grey cards have new words. "One downside would cost you nothing" read like a reason to take the card, and "It would hardly change anything" was not true for a few builds.
- After three presses in a row that came too late, the sign for the block in the training comes 0.6 s before the shot and not 0.4 s (owner). Whoever needs 0.6 to 0.7 s to react hardly ever got past this step. In a model everybody up to 0.7 s does now, half of them within 15 s.
  An earlier sign for everybody was the other way, but then quick people press too early. Somebody who presses too early gets the normal sign back, and who only looks on has missed nothing.
- Three Turkish signs of the training are nearer to how people speak (owner): DİREKT DAL, KUKLAYI VUR, UZAKTAKİ: DAHA YUKARI.
- In first person the arrow of the training no longer covers the second sign of step 2.

## 0.48.2 (2027-01-02)

The numbers are in docs/research/picture-and-sound.md.

- The setting for effects has three steps: normal, calm and least. Old settings are taken over, and normal and calm look as before. With the third one bullets are dull with a dark rim, nothing glows or lights up, explosions are thin dark domes of their true size, the rings of lift pads stand still, and red gets paler.
  What flashes by itself is much less: with a camera that stands still, in the worst case 10% of the time above three flashes a second, with calm effects 65%. A player sees less of that help, 72 to 74% in place of 80 to 86%, because most of it comes from the view that moves. No flashes of a saturated red were left in 38 films, and red counts on its own.
  It is called "least" (owner), because that is true for a player too and promises no amount. "Much less" is only true for what flashes by itself. And it is not called "almost none", because the goal was less than 5% with the camera that stands still. Nearly grey bullets had 6.5%, but nobody saw whose they were.
- Everybody reads the note about flashes once more, because it names the third step now and says that it still flashes and is not safe for everybody.
- While the note is on the start screen, the fight behind it is drawn in the third step. Before, it flashed while the note said so.

## 0.48.1 (2027-01-02)

Nothing in the game looks or plays differently, two rules have one place now.

- One function, `holdMouse`, decides who has the mouse, and every new screen asks it. Before, eleven places caught it or let it go. A test goes through all screens and moments.
  Over a board of many cards the mouse is caught and let go at once, as before. Only to free it there was the simpler way, but then everybody has to click before the fight when 5 to 8 play.
- One function, `over`, answers whether a place is above or below a block. Before, 14 places had it written out. Whole bodies, edges that count and heights keep their own, because they round or mean something else.

## 0.48.0 (2027-01-02)

- Kept bullets of Keep the Change and the ring of Clearance Sale start as late as every other shot of somebody with delay, and catch up. On the screen of a guest they fell back after every shot, by about 2 m with 50 ms each way.
- When the connection service does not answer, inviting and joining ask again after 5 seconds, and after 10 seconds they give up whatever has no answer. When two requests in a row stay silent it still fails, because a browser lets only one through at a time. Before, a host could wait for a code without end, and a guest read after 20 seconds that a network blocks the connection. Now both read after 20 seconds that the service could not be reached.
  To wait longer for a slow service was the other way, but then everybody waits longer when it is silent.
- Calm effects really make the sound less deep: 9 dB less below 130 Hz. The filter for it was there since the first version of the sounds, but nothing went through it.
- The beam of Straight Answer also ends at edges that the shot only just hits. It was measured without the thickness of the bullet.
- Parts that turn or swing faster for a while no longer jump: the drill of Through and Through after a shot, the small ones of Family Pack, the wings of Boomerang Tax, the propeller of two Frequent Flyer, the watch of Perfect Timing, the cloth of the flag of Tactical Retreat, the hands of Fast Hands while they reload, and the tail of The Cat. They multiplied the speed of now with the whole time since the page was opened. Now each picture adds its own step.
- In Anger Management the drawer and its cards lie above the damage numbers, and whoever comes back, or stands on the podium as the loser, no longer glows white from the last hit.
- Bad Neighbours, Flamingo Crossing and Stuck Again have no stray line of light in the energy field.

## 0.47.0 (2027-01-02)

- Each player can have 400 bullets in the air, before 140. One shot has up to 125, before 45, and up to 75 with Echo Chamber, before 27. So a third epic Scatterbrain fits. The limit protects slow computers and the upload of the host (owner: as high as possible without harm). It was measured at 4 against 4 with 15 cards each and two players with as many bullets as possible: a weak laptop needs as long as before for a picture and a step of a guest together, within 10%. The numbers are in docs/research/online.md and docs/research/picture-and-sound.md.
- A host sends much less in wild fights: with the same bullets about 40% of before, and with the new limits still less than before. Events wait for the next state, 30 a second, except the end of a match. Most bullets take 20 bytes in place of 29. With more than 2,000 bullets in the air a state goes out every third step.
  Places are rounded on their way, and a bullet right before a wall can begin inside its edge. There a guest looks a bit closer to the wall, or it would see the bullet fly on behind it for a moment. That happened now and then before, too.
- With very many bullets, a guest no longer misses hits and deaths: what comes in large numbers may be up to 1,000 a picture, and when even that is not enough, only flashes are left out.
- With hundreds of bullets in the air, a step of a guest and the rules of a host take about a third of the time, and drawing them takes a third less. Results are the same to the last digit, and but for very many slimes the picture is, too.
- With more than 150 slimes the others have no drops, so that there is room to show all of them.
- Keep the Change still holds at most 140 blocked bullets (owner). It took its limit from the one in the air and would have grown to 400 with it. After three blocked shots of 125 bullets, the next shot would then do 720 damage 6 m away. With 140 it does 284. Before, with three shots of 45, the most there were, it was 275.
- Keep the Change and Clearance Sale count their bullets apart. With more than 200 of one card in the air, two could get the same number.

## 0.46.0 (2027-01-02)

- What a shot of a guest leaves at a near wall no longer jumps back on the guest's screen: small bullets of Family Pack, slime, a copy that bounces. The host let a late shot fly through the past up to now, but what it left on the way started only now. With 100 ms each way a small bullet was 2.7 m behind at a wall 2 m away. Now it catches up too, and hits what its shooter saw, like any other bullet. Only shots with delay change. The numbers are in docs/research/online.md.
- Laundry Day, The Carpet Is Lava and The Cat now begin like all other arenas and no longer with a long hitch. Their own shaders are made in the background soon after the page has loaded, like those of all other surfaces, and the cat herself too. A part of the hitch was not the graphics card but building the shapes, so all arenas are built faster now. The numbers are in docs/research/picture-and-sound.md.
  Everything is prepared in small pieces and not while a match starts. While pictures are slow, what waits for the graphics card comes only behind a screen such as the lobby or the card pick, or with high quality an arena is shown in jerks. All surfaces at once were a stop of 0.2 seconds on slow computers.
- That a guest sees up to a tenth fewer explosions than the host was no bug, and is off the list. The count was wrong: it stopped when the fight was over for the host, and the last explosion, which decides the fight, reaches the guest a moment later. Counted to the end, none is missing.

## 0.45.0 (2027-01-02)

- The awards at the end are chosen by what is furthest above normal, not by a fixed order (owner): Return to Sender won 98 of 100 duels. What is normal is measured with matches of bots, of a model of a person and of people, see docs/research/balance.md. A duel shows one and teams show two, beside Sore Loser, so most duels have one award where there were mostly two. The health that the host chooses and the help for a smaller team are taken into account. A tie goes to whoever did more damage in the match.
- New awards are Own Goal (most damage to oneself, from 100), One Punch (the strongest single hit) and Pacifist (least damage, below a third of the average). Own Goal and Pacifist never go to bots (owner).
- Sore Loser goes to the most damage in the team that lost, in a duel only with more than the winner (owner). Before, it went to the most cards, and whoever loses gets those anyway.
- Sharp Eye keeps its hit rate of 10% and its 30 bullets (owner), although people hit 1 to 11% and so get it seldom.
- Everybody gets a nickname at the end of a match, made from the cards (owner): a pair, the card one has most of, or its group. Cards without a good joke use their group: quality before number. Names and nicknames stand on the podium, under the winners and over the heads of the others, because there is no room under all.
- At the end of a match the camera flies to the winner (owner): whoever made the last knock-out, or the one of the team who stands with the most health. Everybody sees the same. Not chosen by knock-outs, because only the host counts them. With calm effects it is one cut, and then the camera stays there. WON and LOST get smaller and move up, because they covered the winner.
- Many bullets that hit sound like many things that hit (owner, chosen by ear from six): a sledgehammer on a steel door, then bolts that fall one by one. The more bullets of a shot hit, the more bolts, and the longer, deeper and louder: about 6 strikes for 9 bullets and 14 for 45. One bullet is the same crisp tick as before. Until now all hits within 0.07 seconds were one tick.
  Not chosen: a tick for each bullet in a quick row. 100 in a second are heard as one high, gentle tone, and 9 and 45 bullets sounded alike. So the gaps between the strikes are never even, and not every bullet has a strike of its own. A new shot ends the strikes of the last one, and a quick gun leaves a breath before it.
  All others are turned down much less when many bullets hit, because the slap of a hit comes once and no longer once for each bullet. With calm effects there are fewer strikes, and they are quieter.
- An award with a very long name no longer pushes the others under AGAIN.

## 0.44.2 (2027-01-02)

- At the first visit Anger Management asks: TRAINING or JUST SHOOT. Everybody sees it once, also who has played before, because nobody has chosen yet. It never starts by itself, later T starts it (owner).
- The training has four steps (owner). Its card pick is the real one, so that newcomers see what comes in every match. Its progress lives in the rules, or a change of the language would begin it anew.
  On the mat the keys jump 0.4 s before a shot, and only when the shield is ready. In a model, whoever reacts to the shot itself is always too late, and with 0.3 s slow people hardly managed it. While the training runs, the dummy shoots only in the step about blocking.
  The signs name the thing and not only the key, because two jumps from the floor or a hit on the near dummy do not count.
- Anger Management has a lift pad and a fourth dummy far away, for the training and to try aiming higher. The far one counts for itself in the damage a second, or stray pellets and blasts would show up to a third more for the same gun.
  The pad stands 12 m from the left edge and 10 m from the front one. Nearer was the other way: newcomers keep running while they fly, and in a model most who do that fell.
- "New here?" at ANGER MANAGEMENT goes when the training was done or a match has reached its end, not with a choice: who only shoots at dummies is still new.
- The mouse on the shield is gone (owner). The training shows the block with a try of one's own. Friends who come by a link see nothing about blocking.

## 0.44.1 (2027-01-02)

- Cards in Anger Management are grey when a match could not offer them now, and say why: you have it already, no room in one shot, it would hardly change anything, or one of its downsides would cost nothing (owner). Luck and tiers do not count. Before, one could try builds that no match can have.
  Cards in the hand stay when another one is taken off, also when a match would not offer them any more. To take them off too was the other way.
- In Anger Management, whoever is knocked out lies there for a second, and a button that is still held shoots only after it was let go once (owner). Before, somebody with a strong Boom at the own feet was knocked out 30 times a second, which also flashed. Dummies are still back at once, or the damage per second would be wrong.

## 0.44.0 (2027-01-02)

The numbers are in docs/research/cards.md.

- Through and Through goes through everything that stands up, from the side and, when it is small, from above, and through floors up to 2 m thick, from above and from below (owner). Before, only cover and glass let it through, so dominoes, drawers and slices of cheese stopped it, and nobody could see why. The number stays at two things with 20% less damage behind each.
  A thing may be 6 m thick from the side. A floor needs room below it, or the ground of many arenas would be open too. Pieces of ground up to 6 m wide and deep are open from above, as in Chessboard. Larger ground and the high walls around the closed rooms of Occupied, Say Aaah and Hourglass stop it. Before, it flew out through those walls.
- At each thing that it goes through, a bullet leaves its blast, its slime and its small ones, and flies on (owner). So whoever shoots Boom through the wall that they hide behind gets the blast on their own side, too. At people it leaves only the blast, as before.
- Through and Through leaves no slime any more in the empty air beside the narrow part of Hourglass. Where a wall lies inside another block, a bullet leaves nothing.
- Behind what was under the crosshair, a thing or a person, such a bullet flies on along the line of the crosshair (owner). Before, it went on along the line from the figure to that point: 10 m behind a wall that is 1 m away it was 12.3 m beside the crosshair, now less than 0.15 m.
- Tactical Retreat gives no jump any more, and runs 55% faster while reloading instead of 35% (owner). With two of them, or with One and Done, somebody could stay in the air for good. This takes back the decision of 0.37.0 to leave it so. It was one of the two weakest common cards. The reload stays 10% faster.
- One and Done: only cards for the reload shorten its reload, a faster gun does not (owner). This takes back a part of 0.37.0. Trigger Happy is still offered with it, because its bullets add damage, and after a hit, which loads the gun at once, the next shot comes sooner. The reload of the two together gets longer: 1.04 s instead of 0.80, 0.63 and 0.50 s with the common, rare and epic one.
- Shots that are paid with health never get the damage or the size of Last Word, only a loaded last bullet does (owner). With One and Done, Last Word and Blank Cheque every shot was a huge one.
- Last Word is offered to somebody with only one bullet, too (owner). It gives 1.5 times the damage and 3 times the size there, but after three Straight Answers it was hidden. This takes back the rest of a decision of 0.15.0.
- Last Word with Loyalty Card or Boomerang Tax: a bullet that comes back into an empty gun is a normal one, until the gun has reloaded (owner, for Loyalty Card). Whoever hit with the last bullet from very near got it back at once, so every shot was a huge last one. With Boomerang Tax the same happened to guests beside a wall or aiming at the ground. With room for only one bullet it stays a last one.
- Seeker and Last Word are epic now, with the same numbers. Family Pack is rare and has three small ones again instead of five (owner). The small ones still explode, stick and steer only when the bullets of the shooter do. Whoever has Family Pack carries three small ones, as its ticket says, not two.
- An echo of Echo Chamber always starts in the same step, so with some cards one step (17 ms) later than before. Rounding decided about that step, and bullets of others jumped on the screen of guests.
- Excuse Me is "Destur!" in Turkish and no longer "Yağlı Boya": porters shout that in a crowd, but here it only sounded like paint (owner).
- `check:balance` plays 300 fights for each build instead of 120. With so few, the strongest build went over the limit by chance, 90.1% in place of 84.6%.

## 0.43.0 (2027-01-02)

The numbers are in docs/research/bots.md and docs/research/arenas.md.

- Ski Lift has a narrow ledge at 3 m behind each mountain. Whoever fell off the back hardly got up again: the energy field throws to 3.8 m, the top is at 6 m. From the ledge it is a jump and a second jump. Deadly falls: bots 28% before and none now, a model of a person about 50% before and 14% now.
  The ledge goes a little way around the corners and down to the energy field. Only behind and thin was the other way: then a quarter of the falls of that person stayed deadly, and people came up below the ledge. Whoever runs over the edge and steers back at once lands on it without damage. So do most who are shot off the top near its edge, 65 to 98% of them in a model, depending on where they steer: such a fall mostly costs about a second and no health.
- No line of light runs below the mountains of Ski Lift any more. It lay inside the energy field.
- When two players with Switcheroo swap twice within half a second, both stand where they began. That stays (owner), and NEVER MIND stands over both for a moment now, because it looked as if the card had done nothing. An opponent behind a wall gets no words, or they would show where somebody hides.
- Bots that fall off beyond the two ends of Snack Machine go around the red side wall and shoot their way in. Before, they pushed against the wall until the energy field had killed them, in 41 to 56% of those falls. It counts for every wall, so they also get back more often behind the houses of Bad Neighbours.
- Bots go up and down steps through broken glass. Before, they walked around many single broken crates of Overpacked that stand on a step, and knew no way onto the parcel in the middle.
- Bots count a rise of 1.9 m as one jump at every height. The computer works out 1.9000000000000001 m between some heights, and that counted as a high jump. Only ways in Who Ate the Middle? change, and bots get a little weaker there.
- Against the bots of before, the new ones win half of their fights.

## 0.42.0 (2027-01-02)

- Right in front of a wall, a figure looks where its player looks. The camera is above and to the right of the figure, so the way to what is under the crosshair goes far up and aside there, and the others saw somebody look into the air: in a recording of a real match by 63 degrees in the middle of 107 shots. Messages of guests carry the direction of the view now.
  Shots still go to exactly what is under the crosshair, near things too (owner). Only the ring of Clearance Sale begins where the player looks now, and no longer where the shot goes. To aim at a far point instead was the other way, but then the crosshair would not always tell the truth.
- The beam of Straight Answer goes from the gun to where the shot arrives. Right in front of a wall it went past the wall into the sky, because the gun is beside the body. Past glass that breaks in the same shot it still goes on, and until 0.48.0 also past edges that the shot only just hit.
- The gun of somebody right at a wall slides back for the others. It came out on the other side of a thin wall and showed who stands there. The own gun stays as it was.
- The words "Fall blocked. No shield until you land" come only the first time ever in a browser (owner). Whoever has read them knows it, and the broken shield says it every time.
- F shows the pictures a second in the worst 1% of the time of the last 10 seconds (1% low), in place of the slowest frame (owner). That one was gone after half a second and never said more than 100 ms. The time in another tab and the building of a match do not count, or every match would begin with a bad number.

## 0.41.0 (2027-01-02)

- Slime of Clingy no longer hangs in the empty air. The outer walls of Occupied and Hourglass go on unseen above their tiles and their glass, so that nobody falls out, and slime stuck there. Now a bullet does there what it does without Clingy (owner). Slime that slides down to the edge was the other way.
  In Occupied, Clingy gets a little weaker: bots with it win about 2 of 100 fights less there. In Hourglass no difference can be measured, and everywhere else fights are as before.
  The list of bugs named Say Aaah, too. But its walls are drawn up to the roof, and nobody ever saw slime in the air there. Only Through and Through shoots through that roof, and no slime sticks up there any more either.
- How far up an outer wall is drawn stands in one place now, and both the picture and the rules take it from there.

## 0.40.2 (2027-01-02)

Less flashing, because more than three flashes a second can harm people with light-sensitive epilepsy. The numbers, and how they were counted, are in docs/research/picture-and-sound.md.

- Between many explosions some things wait now. From four explosions in a second on, three with calm effects, whole ones come only together with a strong light, so at most at three moments a second. The others still show their place and size. What bounces or ends at a wall then has only its small ring and no sparks. A single explosion looks as before.
- An explosion sends a ring over the ground only when the last ring is a second old, also in ordinary fights: between bots at 1 against 1, 41% of these rings are gone. They flashed more than anything else of the explosions.
  What did not help: a limit only for the lights and the glow, and no white figures when somebody is hit.
- Around an open Vacuum Cleaner fewer than two rings a second run into the middle, before it was more than six, and it no longer pulses. Up to about 3 m before the camera each ring was a flash, also with calm effects.
- The rings of lift pads always run as fast as at the start of a match, get no brighter when it is wild, and fade out close to the camera. In Occupied, where a pad can be right before the camera, they flashed nearly all the time, also without any cards.
- With calm effects the light of slime slowly gets brighter until the slime explodes (owner). Since 0.40.1 it only stayed on there, and nothing said that the explosion is near.
- Bullets stay as they are, also with calm effects (owner). With Family Pack, epic Boom, rare Rubber Rounds and epic Scatterbrain at 4 against 4 they are the largest part of what still flashes. Dimmer ones with calm effects were tried there: 61 in place of 70% of the time above three flashes a second.

## 0.40.1 (2027-01-01)

- The light of slime blinks again and does not flicker. Each slime of Clingy went on and off more than 10 times a second, 13 to 21 times in its last one, since the card came in, also with calm effects. The blinking gets faster with the age of the slime, and that speed was multiplied with the time since the page was opened, so every small change of the speed moved the light on by many blinks.
  Now it goes by the age of the slime alone, from once to not quite three times a second. Faster would say better that it is about to explode, but more than three flashes a second can harm people with light-sensitive epilepsy. With calm effects the light stays on.

## 0.40.0 (2027-01-01)

- Bots hit somebody who stays on a lift pad and only lets it throw them up and down, about as often as somebody who walks around there. Once a bot has seen them turn round in the air and come up again, it aims at that place, where people are slow. It shoots only while it sees them, and forgets it when they stand somewhere, so that jumping beside a pad does not fool it.
  Two other ways were tried or thought of and left out: to go on shooting at an empty chimney looks as if the bot knew who comes, and to shoot only at the right moment would hit far more often than it hits people who walk.
- Large bots, from 200% on, go through a broken wall of glass and no longer around it.
- Bots no longer push back before they slide over the edge of ice: with or without it they fall as often and win as often. Two other old rules stay, because measuring again showed that they matter. Waiting for a steady aim keeps easy bots easy with very fast guns, above all in the mode Sniper, and leaving by the nearest side brings bots back up that have got below a platform.
- Against the bots of before, the new ones win half of their fights, at every level and size of teams. The numbers are in docs/research/bots.md.

## 0.39.0 (2027-01-01)

- Whoever falls off gets back up more often, above all in Bad Neighbours, Who Ate the Middle?, Snack Machine and Going Up. A touch of the energy field costs as much as before. The numbers are in docs/research/arenas.md.
- Going Up: nobody is thrown below the street any more where it meets a house. The energy field throws people out over the nearest edge of the first platform above them, and that edge could lead below the next platform. Now it takes another edge less than 1 m away when that one leads into the open.
  This is a rule for all arenas and changes single falls in 17 others, mostly for the better. Moving the street would only have moved the place. Without the limit of 1 m, people between the houses of Bad Neighbours fell more often.
- The energy field no longer pushes people away from a platform that stands in it, because nobody can be below that. Beside the street of Bad Neighbours the push led below the house, again and again. It helps in Flamingo Crossing and The Carpet Is Lava, too.
- Thin Ice: at two against two both of a team begin on the same platform, the second one behind its block, so nobody sees an opponent at the start. Swapping two places, which mended Occupied, left an opponent in view of the camera.
- Bad Neighbours: the small piece of street in the middle stands in the energy field now, on a pillar. Whoever fell beside it was thrown up below it or below a house, hit the head and fell again, often until they were dead. Deeper houses were tried too and helped no more.
  Whoever falls at the outer side of a house still has to go around the corner, because the wall there is 8 m high. A ledge there would have been a new way around the houses.
- Who Ate the Middle? lies 1.1 m lower. The energy field threw people up to 3.8 m, but most of the edge was at 4.6 m. Inside the cake nothing has changed, and fights are as long and as fair as before. A plate that sticks out would have helped as well, but then hardly any fall would have cost anything.
- After a fall, bots no longer press against a wall or a window in front of the nearest ground, they take ground that is open.
- After a fall, bots shoot whole glass right in front of them, as people do, or they push against Snack Machine until they are dead. This takes nothing back from 0.35.0: on their way through an arena they still go around glass and never shoot it away. That was taken out because it hardly ever happened and changed nothing. Here there is no way around, because all of the front is glass.
  The arena itself stays as it was. Lower glass would have helped, too, but people who hop about would have fallen out twice as often, and a ledge in front would have been a new place outside.

## 0.38.0 (2027-01-01)

Three cards to try out in real matches (owner). Each one is a commit of its own, so that it can be taken back alone. Numbers are in docs/research/cards.md.

- Last Word: the last bullet does half a shot more for each bullet of the gun, 4 times the damage with 6, and is 3 times as large. It was the weakest of the rare cards that were measured. 33% more damage on average was the first idea and left it as weak as before. Also tried: a hit that loads the gun, and the last third of the bullets with double damage. Neither brought more than the size, and the size is what one sees.
  More copies multiply the damage, not the size, or two would already fill a door.
- Last Word goes together with One and Done: every shot is the last one, with 1.5 times the damage and 3 times as large. This takes back a decision of 0.15.0, that Last Word is not offered to somebody with only one bullet because no other bullet makes it stronger. Without One and Done that still counts, for whoever has three Straight Answers.
  The factor stands in the values of the player and not in the shot, because it counts for every shot. So the papers show the real damage, and everything that takes a part of a shot takes it from that.
- One and Done goes together with Blank Cheque, and the shots that cost health are as loud as the others. A version with small shots of a third of the damage was tried: it needs a rule and a sentence of its own, and the owner wants to feel the loud one first.
- Family Pack: five small ones instead of three, and they take over Boom, Clingy and Seeker of the shooter. It was the weakest epic card, and its small ones hit with 2 of 100 real shots. Small ones that always steer a little would be as strong, but feel like cheating (owner).
  The blasts of small ones push with 30% of the usual force (owner) and hurt as much as always. With all of it, whoever shot at the foot of a wall with Boom flew 23 m high, because five go off at once there, and enemies beside a wall flew through the arena.
  Each small one explodes only once and sticks only once. Without that, the wildest builds make a quarter more explosions. As slime it stays for good and does not bounce on, because a second slime of a small one is more than one can follow.
  When somebody has 140 bullets in the air, the oldest small ones make room first. The newest went until now, so with slime the new ones would have disappeared at once.
- A very large bullet of a very small player began inside the wall beside them and flew through it. It happened with two epic Big Shots and two Fun Size, and Last Word would have made it less rare.

## 0.37.0 (2027-01-01)

Cards that got in each other's way (owner). All 1,711 pairs of the 59 cards were looked at: where one took something away from the other, both do their part now. Numbers are in docs/research/cards.md, what happens when cards meet is in docs/play/rules.md.

- At a wall every card does its part: a bullet first leaves its blast, slime and small ones, then it bounces on or flies home. Before, one of Boom, Clingy, Family Pack, Rubber Rounds and Boomerang Tax took the wall for itself: with Boom and Rubber Rounds, a bullet bounced away from the feet of the enemy and exploded somewhere else.
  Every wall gets the full blast, slime and small ones (owner). A second blast of half the size and none after that was tried. One rule for all walls is easier to understand, and hardly stronger.
  Boomerang Tax still comes back from walls (owner). Without that, only 34 instead of 92 of 100 real shots would turn around. On its way home a bullet leaves only its blast, as before.
- At cover and glass, Rubber Rounds and Through and Through both work: one bullet goes through, a second one bounces off. Letting the angle decide was tried, but then Through and Through reached fewer people behind cover.
- Blasts, slime, the burst of Vacuum Cleaner and the small ones of Family Pack are hits for the cards of the shooter: Cold Feet, Highlighter, Personal Space, Loyalty Card, Spicy Rounds and One and Done. With Boom 64 of 100 hits of people were only the blast, with Clingy 75 only slime, and these cards did nothing then.
  What helps from the side still does not count, such as Unpaid Intern, pianos or the ring of Clearance Sale. Vampire already healed from blasts and slime, and now from the small ones too (owner), so that one rule is true for all seven cards. The own gun does everything there, and Unpaid Intern with Highlighter is strong enough. Personal Space makes only that part of the push of a blast stronger that comes from the damage, or people fly off the edge too often. A blast behind an enemy throws them at the shooter, now also harder with that card. That stays (owner) and is to be watched while playing.
- Late Bloomer also makes stronger what a bullet leaves. Fast bullets get nothing extra (owner): the ticket speaks of seconds.
- Boomerang Tax turns slow bullets around after 32 m and not after 0.7 seconds. The ball of Slow News turned after 13 m and never reached anybody farther away than 17 m.
- Blank Cheque pays while the gun reloads (owner). Whoever clicked for every shot never paid, and whoever held the button never reloaded, so cards for the reload did nothing. An empty gun now always reloads at once, and every shot until then costs 2 health. Last Word and Tactical Retreat can come together with it.
  The display shows a heart beside the arc of the reload when the next shot costs health. In first person the gun stays up while it pays.
- One and Done takes in the other cards for the gun (owner): 7% more damage for each bullet that they add, added up, and a faster gun reloads faster. The ticket says only the first, because the papers beside the card pick show the shorter reload. So Trigger Happy, Deep Pockets, Loyalty Card and Vacuum Cleaner can come together with it, and with Loyalty Card a hit loads two bullets.
  The lowest reload of 1 second is gone (owner), only the time between two shots limits it. 0.5 seconds was tried: with several cards for the reload, bots won 3 to 7 of 100 fights less.
- Second copies give what their tickets say (owner): Heavy Landing and Power Nap the full value, Tactical Retreat one jump for each copy. Through and Through comes only once, because three things in the way of one bullet are rare.
- Two Tactical Retreats alone are enough now to stay in the air for good: shoot once, reload, and jump twice more. Somebody who plays well stays up for 60 of 60 seconds, before 7. One and Done with one Tactical Retreat and one more card that shortens the reload does it too. Before, it took Tactical Retreat and rare Fast Hands. About 3 of 100 players have two Tactical Retreats after 10 cards.
  It stays for now (owner), to be judged in the playtest: does it annoy the others? The line in `stepPlayer` that gives the jumps with a reload would take it back, with one jump however many copies. Above 25 m there are no more jumps, as always.
- Switcheroo changes places once per block. A second bullet in the same block changed them back, with bots in every fourth such block. All bullets that are caught at the same moment fly at the enemy from the new place, before it was only one of a wide shot.
- Do Not Disturb with Switcheroo: whoever was thrown flies on after the swap, away from the new place (owner). The swap used to stop the throw. Whoever only ran still stops, or the bullet that is sent back flies past them.
- Rush Hour slows only what flies. Slime, an open Vacuum Cleaner and a waiting echo of an enemy stayed more than twice as long near somebody with the card.
- Kept bullets of Keep the Change fly like the own shot (owner): no drop with Slow News, they steer with Seeker, and bonuses such as Pep Talk count. They still do not explode, bounce or stick. Each bullet of the ring of Clearance Sale is as strong as the whole shot and not as one small bullet of Scatterbrain, because other cards already count the whole shot.
- Many explosions shake the picture only as much as the nearest one, and not as their sum. With a blast at every wall, and epic Boom, Clingy and rare Rubber Rounds for all eight players, it would have shaken for 65% of the time, and before this version for 12%. Whoever is hit turns white at most three times a second, as strong flashes do, because own blasts hurt a little and come far more often now. The eyes still close at every hit.
- Of many explosions at the same moment only four are drawn whole, two with calm effects. The others show their place and size, but few sparks and no light. With a blast at every wall, the picture of a fight of eight would have flashed far more than three times a second. A few explosions look as before. One shared clock for the lights alone was tried and hardly helped, because most of it comes from the white sparks.
- One shot is one hit for the numbers at the end, however much slime and however many bullets come from it. The numbers of what comes from a bullet are worked out in a new way: with slime and small ones at every wall, those of Echo Chamber got the numbers of a few shots before.
- Fix: what a bullet of Boomerang Tax leaves at a wall has numbers of its own, also after a block on its way home. Two bullets had the same one, and sparks flew between them.
- Left out (owner): Personal Space that always pushes away from the shooter, Hang Time that floats during a reload, and a piano of Special Delivery at exactly half health.

## 0.36.5 (2027-01-01)

- Fix: a browser that cannot draw in 3D (no WebGL2) says so. The start screen came, no button did anything, and nothing said why. Now there is the torn ticket of a connection that did not work, with one sentence on what helps: another browser, or hardware acceleration in the settings. It is the screen that was there already, without its button, because nothing else of the game has started.
- Fix: in Laundry Day the sheets come down while a match waits after a draw in which nobody did anything. Its clock stands still then, and when a gust had just lifted them they stayed up in the air until somebody pressed a key.
- Fix: the switches of full screen and calm effects touched each other since the rows of the settings are closer together (0.36.3). They are a little smaller now. More room between the rows would push the panel over GO in the lobby.
- Fix: with fewer than 13 pictures a second, a body that was hit jumped between flat and tall until the end of the fight. Long pictures are now worked out in two steps.

## 0.36.4 (2027-01-01)

- The published page tells the browser what it may do (owner): run only its own scripts, load only its own files, and contact only the PeerJS service. If a mistake ever let foreign code into the page, the browser would not run it. The build makes the policy, with the hash of the one script inside the page, so it cannot be forgotten. Styles on single elements stay allowed, because the eyes are drawn with them. Left out: Trusted Types, because the game writes its own drawings with innerHTML in many places.
- A few tests also run in Firefox and in WebKit, which Safari is built on (owner): a whole match with its recording, keyboard and mouse, the card pick, the published version, and a match online against Edge. Only GitHub downloads these browsers. The two jobs do not belong to the required ones, so that a browser that cannot be downloaded does not stop a merge or the publishing. One that was red runs again on `main`, or it would turn green there without a test. Firefox runs with a window on a screen that nobody sees, because without one it has no WebGL on a machine without a graphics card. WebKit runs without one, because with one it sometimes closed the page in the middle of a test. So it is not tested there whether it captures the mouse. Tried once with a window, it did.
- Nearly every limit for the messages between guests and hosts has a test that fails without it. Two limits were missing and are there now.

## 0.36.3 (2027-01-01)

- The field of view can be chosen, 60 to 90 degrees from the top of the screen to the bottom (owner). 75 is normal and stands in the middle of the slider, as before, and first person has 8 more. Below 60 the own character and the gun cover too much, above 90 the edges get very stretched.
  The aim and the place of the camera stay the same, so nobody sees further around a corner. Before a fight the camera above the arena keeps 75, because the whole arena has to fit. The picture behind the start screen shows the choice.
- The quality of the picture can be chosen: low, normal, high (owner, for weak computers). Low draws about a third fewer dots, 11 in place of 16 bits for each colour, a smaller shadow map and less decoration, and takes 27 to 43% less time on a weak graphics card. High draws one and a half times as many dots in each direction as the screen has, and sharper shadows. That shows most on screens larger than 1920 x 1080.
  Low keeps glow and shadows: without glow one sees opponents more clearly than others do, and without shadows nobody sees where somebody in the air comes down. It also keeps all sounds, which are fewer only when the computer really does not keep up. Where a browser cannot draw into 11 bits, low takes 16.
  Left out: four samples for each dot in place of more dots. Nobody could see them.
- Fix: on many screens, also at 1920 x 1080, what one looks through had blotches and a film of colour, such as the sheets in Laundry Day (owner, after seeing both pictures). The last step of a picture was one dot larger than the canvas, so the smoothing of edges read beside the dots. Now both have the same whole numbers. Where they were the same before, the picture has not changed.

## 0.36.2 (2027-01-01)

- The arrows on the papers beside the card pick say higher or lower, and the colour and shape of the label say better or worse. Before, up meant better, and a new player read the arrow at a shorter reload as "more". A change that is neither better nor worse has an arrow too, but no label.
- Fix: extreme values stay on these papers, such as an explosion that grows to 32 m. From 10 m on there are whole metres, and a unit that both numbers have stands only once.
- The gust in Laundry Day has a sound (owner, chosen by ear from three): a breath that says "wooo", sheets that flap and a line that squeaks. It begins 1.4 s before the sheets go up. It is a loop that follows the wind and not one long sound, so that it stops in the pause and while cards are chosen. Calm effects show less wind but do not make it quieter, because then it is the better sign.
  Not chosen: wet sheets that slap without a tone, and somebody very large who blows with full cheeks.
- The damage on the end screen counts only the health that was there. A shot with 250 damage at the last 10 health counted 250. The award Sponge counts in the same way, or one wild hit could win it alone. The number that flies up at a hit stays the whole one. Rows with equal knock-outs can stand in another order now.
- A recording replays also after a basic value of the gun or the shield was changed: the cards and The Wave had copied such values when they were loaded. A test names whatever does it again.
- 400 lines are no hard limit for a code file (owner). It may be larger when that makes sense, but not for no reason.
- Three points leave the roadmap without being built (owner): shots at you that sound louder than the rest, 3 instead of 7 fun modifiers for the replay of every arena, and the disadvantage of guests with a delay of 200 ms and more.

## 0.36.1 (2027-01-01)

- A pull request waits about 4 to 5 minutes for its tests and no longer 7 to 12 (owner: faster, without checking less). GitHub runs them on five machines at the same time, two for the rules and three for the browser. Two small jobs named Rules and Browser look at all of them at the end, because the rules of `main` ask for these names. Each machine has to report that it is done: GitHub's page does not say what a job with several machines counts as when one of them never starts.
  No test was taken out. 125 mistakes were put into the game, and each one that the old tests noticed is noticed by the new ones too. Left out, because they would check less: fewer fights per arena, 3 instead of 7 fun modifiers, a clock that runs four times faster, and fewer places for the test that both sides of an arena have the same ways. check:net stays in one piece: in parts its arenas come in another order, and then it missed one of the mistakes.
  All checks without a browser stand in one queue, the longest first, and each has a limit of 15 minutes. A test that hangs used to stop everything without a name.
- The game is faster and plays exactly as before (owner). Measured first, and only what brought something was built. The numbers are in docs/research/picture-and-sound.md and docs/research/online.md.
- Drawing: on a weak graphics card, half of every picture was spent after the scene, on the glow and on smooth edges. The glow is now added in the last step, and the smoothing reads 10 bits per colour instead of 16. 8 bits were not faster, and see-through things got stripes. Single pixels differ by rounding, everything else here leaves the picture exactly the same. New photos of the arenas would differ by a few bytes, so the old ones stay.
  The shadow map has no colour, and the page does not shine through the canvas, because nothing is behind it.
- No picture is drawn behind the lobby, joining, messages and the card pick, which cover everything. It took the graphics card as much work as a fight.
- Start: the graphics driver makes all shaders side by side, and those of all arenas soon after the start. Before, each one was waited for alone, and a new kind of surface stopped the game for up to 0.4 seconds at the beginning of a fight.
  three.js has a file of its own, because it changes far less often than the game. So a new version is a smaller download. The name of the file of PeerJS stays the same now: a page that was open while a new version went online can still connect to friends.
- Arenas stand about five times as fast and need about a quarter of the memory: each corner is kept once and not for every triangle.
- With many bullets a guest needs about 40% less time for a picture and the host about half for a step. All boxes of the arenas have the same fields, bullets look only at the boxes near them, and a state is packed without copying it first.
- Moving floors no longer make sparks in a pause. They stood still in the air, piled up and took the place of trails, and after GO ON all of them flew off at once.
- Left out: 11 bits per colour for the scene would save about 3 ms more on weak graphics cards, but the glow around dark things gets weaker. A recording kept in large blocks needs half the memory, but F8 then stops a running match for longer. Keeping the shapes of things in an arena for the next one saved hardly anything. Drawing nothing in a pause after ten seconds was tried and taken out again: the picture is not at rest then, because fuses and sparks go on, and nothing got faster.

## 0.36.0 (2027-01-01)

- Whoever blocks a fall has to land before the shield recharges (owner). With an epic Spring Chicken somebody touched the energy field only every 5 seconds, and the shield was ready again after 3.5, so every touch was blocked and they could stay up there for nothing. Cards for jumps stay as strong as they were for moving and coming back.
  Anything counts as ground, also a lift pad, and one step is enough. A touch without a block changes nothing: it has cost the full price, and counting it too cost people who are thrown off 5 to 12 more health a fall and stopped nobody who flies. So there is at most one free touch in each flight. A block that saves nothing does not count either, as when falls cost 0.
  The shield on the screen is then in two parts with an arrow down and has no number, because a number that stands still looks like a bug.
  Left out (owner): shots that bend towards whoever stays up, because that is hard to understand and annoying, and a change of Frequent Flyer. With several of them and cards for jumps one can still live on the field, but that is rare and costs health.

## 0.35.2 (2027-01-01)

- The same card in two rarities is two small cards, each with its own number: under Tab, below the offer and on the end screen. They were joined into the higher one, so a common and a rare Big Shot looked like two rare ones. They lie beside each other, the lower rarity first, or nobody would see that they belong together.
  The rarity also stands in the small box of the mouse and is read by screen readers, because two cards have the same name now. Anger Management already kept them apart. The looks of the characters still join them, because there a family of cards is one thing that grows.

## 0.35.1 (2027-01-01)

- F8 can save a match of any length. The whole recording became one text, and a browser can hold about 537 million letters in one: with 8 players that is full after about 3.5 hours, and then nothing was saved, without a word. Now the file is written and read in lines. Together they are still the same kind of file, older files can be read, and `npm run replay` reads long ones too.
- Tests for what no test had noticed until now. None of it was broken: with friendly fire, Vampire does not heal from teammates. A guest who sends too much is sent away. Every Big Shot makes the gun wider. In the third offer without an epic card one is certain. Nobody carries the wait for the shield into the next fight. The list under Tab shows whose connection stutters.
  The test that the rules import nothing from outside now also sees imports without a name, in the middle of the code, and of packages. They would have stopped the rules from running without a page.

## 0.35.0 (2027-01-01)

- Browser tests draw a picture only where a test also looks for errors in it. An error in a picture never failed the others. Friends wait a fifth of the time before, between and after fights there. What they play and send stays in real time.
- A pull request that changes only `*.md` files is not tested (owner), but only when `main` itself has passed. Otherwise a red `main` could be published with a change of texts. A new push stops the older run of the same pull request.
- Three small gaps in the tests are closed, none of them hid a bug: nothing heals while the energy field rises, a guest never sees the cards of the match it makes up until the host answers, and a key pressed just when the cards appear takes none.
- No code file has more than 400 lines any more (owner), because files with up to 1,753 lines were hard to read and to change. 18 had more. They were cut and not rewritten: scripts moved whole functions and tables, so that the finished game could be compared with the one before, and a mistake is easier to find than in code that was also improved.
  The arenas are split by the themes of the photos, in the rules and in the picture, and the looks of the cards by their groups. Walk the Plank has a file of its own in the picture, or the one for water would be too long. The old files stay and put the parts together, so nearly nothing that used them had to change.
  A name that stands in two parts of a table is no longer an error of the type-check, the later one would win. A small test names it now. The rule of 400 lines has no test.
- The files lie in folders by topic (owner), because folders with 20, 40 or 90 files were hard to look through. Now every folder has about 10 entries. A topic has the same name everywhere: arenas, bots, cards, match, online, and what all topics use lies beside them. Only places and paths have changed, by a script, and the finished game is the same. Older entries here keep the old names of files.
  The photos of the arenas and later the code of the arenas have the same themes, such as kitchen, town and water. `plain` and `tricks` are the early arenas without a theme. The game finds a photo by the name of its file alone, so a folder can change.
  The top still holds 17 entries, because the tools look for their files there. Only the two settings for the type-check of the rules and of the scripts moved into the folder they are for. No test counts the entries, it is a rule in CLAUDE.md.
- The documents have a new order (owner), because the README had 339 lines. It is now for somebody who opens the repository for the first time, with pictures. All others are in docs/, one file for one reader and one question. The text was moved and not rewritten, so that a script could compare every sentence.
  The map of the code is src/README.md, because GitHub shows it to whoever opens that folder. Research is split by subject. The changelog stays one file and is sorted by version instead of by day (owner), as in most projects. A script found the version of each entry in the history.
  CLAUDE.md stays at the top. It would also work in .claude, but people and tools look for it there first. The pictures of the README are on the branch pr-media, so they cost nothing in `main`.
- A mouse with a red right button stands on the shield until somebody has blocked once (0.35.0). A newcomer found running and shooting by habit, but blocking only by accident. The game need not know who is new: the browser remembers the first block, so people who have played before see the mouse once more, too.
  It counts when the key was pressed and a shield came up, so not in the 3, 2, 1 and not when a bot helps out. It is not there during the introduction of an arena, because both at once is confusing, nor while the shield loads or somebody watches a teammate. Signs for the other keys were left out, and the owner feels that there is a better way to teach new players, so that is on the roadmap.
- The host reads above GO in one sentence what the chosen mode is about. Guests could read it all the time, the host only by resting the mouse on a face. An empty team, the code to send and people who are still asleep come first, and rules of your own have no sentence. When everybody is ready, both stand there, or a host with friends would never see it.
- Bots no longer shoot away glass that is in their way. They hardly ever did, in 0 to 3 of 100 fights and only in Overpacked and Occupied, and without it they are as strong as before. They go around whole glass, shoot at people behind it as always, and walk through what is already broken.
  The middle stall of the large Occupied has a door of glass and no other way in, so three bots would have needed 90 instead of 13 seconds for somebody who stands still in there. Now the lift pad beside it leads there: a pad also leads to places that nothing else reaches.
- The barbecue is no longer an idea for an arena (owner).

## 0.34.2 (2026-12-31)

- Whoever comes by a link sees the note about flashes and shaking on the page to join (0.34.2). It was only on the start screen, but counted as read there. Settings and controls can be opened on that page too, because the note names the settings. Everybody sees it once more, because nobody can tell any more who had really seen it.
- The award Sore Loser goes to whoever has the most cards, with a tie to the team that lost. It was given last, and nobody gets two awards: in 30 of 150 matches between bots the number was not the highest, and in 60 the winner got it.
- A name that is still being typed counts when the host presses GO. It is sent while typing, at most every 0.4 seconds, because the host ends a connection that sends too much.
- Calm and Wild get the arenas that are new since they were chosen, also for whoever chose them before the nine arenas of 0.33.0. Their names are saved, not the group, so the number of arenas is saved with them. New arenas therefore have to come last in the list, and a test checks that.
- People and animals that move give no sparks and dust like machines. In The Wave there were 56 bursts a second, which left less room for the sparks of hits, also with calm effects.
- The introduction of an arena no longer says "Glass:" and "Ice:" about its floor and walls, because the fun modifiers are called that now. Two other ways were to give the modifiers longer names again, or to leave the name out of their line.
- Bots remember the ways of large players only for the arena of now. The fight behind the start screen needed 216 MB after an hour, now 37.
- Small ones: at match point the name of the fun modifier is no longer covered, the delay stands inside of the own tooth, "The energy field is rising" says which field, and a guest no longer reads "1 rounds to win", or "The match is over" after AGAIN.

## 0.34.1 (2026-12-31)

- New menus (0.34.1): start, lobby, options, pause, settings and the page to join, chosen by the owner from three sketches of each screen.
- In the lobby both teams pull at the ticket with the code. Whoever is not ready sleeps, and the words above GO say who. Every mode has a face of its own, and rules of your own are a purple creature everywhere.
- A mode keeps the arenas and the strength of the bots that the host has chosen (owner). No mode says anything about these two. Before, a click on a mode threw them away.
- The options are a page of pictures that the creature of the mode holds, one click each. What is rarely changed is in a drawer, where health, running, bullet speed and gravity are sliders again. Before, everything was always visible and had buttons. Four fun modifiers have shorter names (Ice, Rubber, Boom, Glass), because they stand under a small face.
- Arenas are chosen from a wall of photos that scrolls, first those that fit the teams: a list of names said nothing about an arena, and 100 have room. The photos come from a script (`npm run photos`), so a new arena costs one command, and are loaded only when they come on the screen. While the wall is open they keep their places, or a friend who joins would push another photo under the mouse.
- In the pause the opponent draws on your sleeping face, more the longer it lasts, and every pause begins with a clean face. Online nobody sleeps, because the match goes on. The word LOSER on the forehead was left out (owner).
- The settings have a word for every row, and new ones for the camera (FPS or TPS, remembered) and full screen. Escape always ends full screen, that is a rule of the browser, so GO ON brings it back after a pause. Not built: a slider for the loudness of hits (owner).
- A code without a game says so on the page to join, where it can be mended. Before, a message came and then the start screen.
- The button for the controls shows a controller instead of a question mark, so that it is clear what it is about.
- Fix: names on the teeth of the lobby are no longer cut off at the bottom.

## 0.34.0 (2026-12-31)

- After a draw in which nobody did anything, the match waits until somebody does something (0.34.0). Both sides fell in the same step at the time limit, so it was a draw again and again, for good. Ending the match was the other way, but then two people who went to get a drink would lose their score and cards.
  Nothing is recorded meanwhile, or the recording would grow by 200 MB an hour with 8 players, and what moves in the arena stands still.
- Keep the Change: kept bullets fly in a fan that is never wider than with three of them, about as wide as Scatterbrain. Before, each one made it wider: of 25 bullets 44% arrived 3.5 m away and 12% at 10 m, now all of them. The damage is the same, and bots win as often as before.
- The camera of the introduction flies down to every player. In first person it jumped in Two Castles, because no way led below the roof, and for tiny players everywhere, because it wanted more room above the ground than their eyes have. It no longer goes on circling during the flight, because then it left the way that was found free, and it does not swing round when the player turns the mouse meanwhile.
- In small windows (under 1152 x 648) the text of the card pick is larger than the rest of the screen, at least 13 pixels from 800 x 600 on. Before it was down to 10. The picture of an opened card is smaller there to make room.
- Fix: new values stay on the papers beside the card pick in Turkish, too. "0,77 sn" is longer than "0.77s" and ran up to 14 units over the edge.
- Fix: the red cap of Scatterbrain stays on. Its clip shape had the same name in every picture of the card, and a browser takes the first of that name, also from a hidden screen. Now each picture has its own.

## 0.33.1 (2026-12-31)

- The game speaks Turkish beside English (0.33.1). English stays in the code and is the key to its Turkish, so a new card, arena or text without Turkish does not build. The other way, ids and two tables, would have changed every line. The rules and the messages know no language: friends with different ones play together.
- Turkish cards and arenas have names and jokes of their own, never word for word, and say "sen" as a friend does. Seeker is a credit offer that finds you after you change your number: the first idea, an ex who does that, is not funny for everybody. SORE LOSER stays the title.
- The first visit is in the language of the browser: Turkish browsers get Turkish, all others English. It is changed only in the settings, not on the start screen (owner). The choices are always written English and Türkçe, so that everybody finds their own.
- Turkish players see no words on the buttons until the game has loaded, instead of English ones that flip. OYNA, KATIL, TEKRAR and TEKRAR KATIL have smaller letters, because the round corners of the mouths cut them off. AGAIN is TEKRAR and not YİNE, although it is wider (owner).
- Large numbers say "12 bin" in Turkish and not "12 B", the short form of browsers, which many read as a billion.
- Both fonts got the letters that Turkish needs, made from their own parts. All other letters are unchanged. Londrina Solid is a reserved name, so the changed font is called Sore Loser Small.
- Fix: names above the card pick and in the list with Tab are no longer cut off at the bottom, where an s with a hook looked like a plain s.

## 0.33.0 (2026-12-31)

- Nine new arenas in which one has to jump to get around (0.33.0), because the friends who play it asked for that: The Carpet Is Lava, Flamingo Crossing, The Wave, Stuck Again, Who Ate the Middle?, Domino Effect, Flying Trapeze, Walk the Plank and Belly Flop. There are 54 now. Each has a small and a large version, a slow way that is safe and quicker ones that need a good jump. A miss costs time or height and seldom the fight. They use only what the game had before: no new rule and no new message.
- The Carpet Is Lava: the energy field itself is the lava, so the fall is part of the place.
- Flamingo Crossing: the river is wider than two jumps, so that nobody gets across without a bird, a leaf or a log. The leaves below the birds lie close together: with gaps between them easy bots drowned in 40% of the fights one against one, now in 6%. The birds are still the quickest way.
- The Wave: the wave runs as fast as people, so whoever runs with it stays on the heads. Two walls of footballers break up the pitch, which was the faster way in the sketch. The banner behind the last row is so low that whoever falls off there gets back over it.
- Stuck Again: in at the fireplace and out at the chimney. The way over the roofs is shorter than the street. The houses in the canal stand on its ground, or whoever fell beside them was thrown up below them again and again. An icicle is one spike, and what is hidden inside the houses is not built. It took longer to draw than The Cat, and the owner wanted it lighter.
- Who Ate the Middle?: every layer of the cake is one jump high and has its own colour. It is a landscape and not a rim around a pit, because on a rim nobody has a reason to jump.
- Domino Effect: hop up the white dominoes, or run over the red ones before they sink. They go straight down: stones that topple over would be a new mechanic. The hole between the table and the first red one is narrow, or large players fall in and are thrown against the finger.
- Flying Trapeze: swings meet in the middle, below is a net, above a wire. In the first version the swings were the slowest way, because one only waited, so there are more of them now.
- Walk the Plank: nothing joins the two ships, every way over needs a jump, and a miss lands on the back of the monster.
- Belly Flop: the end of each diving board throws you to the next one, on the other side.
- Fix: the energy field is seen rising at the end of a long fight. Its picture stayed at the bottom. It is drawn exactly at the height where it burns, before it was 0.4 m lower.
- Fix: whoever falls into the rising field beside something tall is no longer set on its top.
- The names in the list of arenas are closer together, so that 54 of them leave room for the OK button. (Until 0.34.1, now there is the wall of photos.)
- Each of these arenas is introduced by its own trick and not by a general line.
- Fix: every lift pad has its rings. The first arena with lift pads that the page drew decided how many rings there could be, so in arenas with more pads some had none.
- Lift pads throw with 24.6 instead of 24.5, 21.1 instead of 21 and 14.1 instead of 14, also in Dirty Dishes and Gatehouse. Such a throw came down exactly at the end of a step, where rounding decides, so guest and host did not agree: about 200 corrections a minute, now 3 at most. A test forbids such numbers.
- Decoration is drawn before floors and walls. It lies on them, so what it covers is not worked out for nothing. No arena looks different: all 54 were compared from 8 places each, and only single pixels changed (more only below The Wave, where nobody is). Stuck Again gains most.

## 0.32.0 (2026-12-31)

- Bots get around much better (0.32.0). Each level is nearly as strong as before: against those of 0.28.3 it wins 49 to 53% of 3000 fights, depending on the size of the teams, and the approved numbers for reaction, aim, block and dodge are the same. A first version was weaker, because it braked before every landing and whoever is slow in the air gets hit.
  Now normal bots keep 85% of their speed where nobody can fall off, hard ones all of it. Easy ones brake, or they would have become too strong.
- Bots no longer hop on one spot. Their ways kept too little distance to the ends of walls, at a wall for two jumps they used only one, and they never gave up. After 1.2 seconds on one spot they now go back a little and try something else. They also saw an edge where two floors meet exactly at a whole metre, and hopped there, worst with 1 against 4 in Overpacked.
- Bots fall far less often. They look along the straight line to their goal instead of measuring from box to box, brake before an edge, keep the second jump until they need it, and come up beside a platform after a fall. A hop on the way to a lift pad no longer carries them past it, which happened above all at the new pads in the street of Bad Neighbours.
- Bots plan ways over floors that move: they wait at the edge until one is near enough at the end of the jump. Each moving floor is only one place in the search, so that planning stays quick. The folds of Squeeze Box are left out: they are stairs that move together, and nobody rides a single step. Bots walk over them as before. When a floor of glass has broken, they look for a jump across the hole or a way down through it.
- Bots shoot away a wall of glass in their way when the way around is much longer (16 m, until 0.34.2), walk around slime of an enemy, and run from an open Vacuum Cleaner. Each level notices it at another time (1.2, 0.5 and 0.25 seconds) instead of by chance: simpler, and nothing random. They do not block the burst of a Vacuum Cleaner, although that would stop all of its damage, because it would make them stronger.
- Large bots find their way. The grid of ways had places only in the middle of a square metre, where a large body often has no room. Places beside the middle are only for large bodies, so the ways of all others stay the same.
- Bots that are pressed on a large floor sometimes back away over the edge (easy 60%, normal 40%, hard 20% of the times they choose where to go), because the edge had no meaning against them. They notice it as late as slime (1.2, 0.5 and 0.25 seconds) and only stop in the air until then, so they drop about 1.5 m beside the edge. A first version leapt up to 6 m out and sometimes fell three times. Hard ones nearly always save themselves with a jump. Not in overtime, and not when a fall costs half of the health they have.
- Bots who have not seen anybody for 6 seconds go somewhere else half of the time. Two of them could run around the same block after each other for 3 minutes.
- Bots work out the ways of an arena bit by bit during its introduction. All at once, as before, stopped the picture for up to 160 ms on a busy PC, and the better ways take twice as long. The other way, coarser sizes of bodies, would have closed ways to large ones again. Whoever takes over in the middle of a fight still does it at once.

## 0.31.0 (2026-12-31)

- Unpaid Intern shoots from below the ceiling (0.31.0). It floated 2.4 m above the feet, so in low rooms and for large players it was already on the next floor, shot at people there (1.6% of its shots one against one, 2.8% three against three, with bots) and did not see the enemy in the same room.
  It now stays below floors, glass and moving platforms, as the piano does, and is drawn there. Below a roof the own one is see-through, because it is beside the crosshair.
- Switcheroo puts whoever does not fit into the new place aside, to the nearest free place, and no longer on top of what is in the way. With one Big Boy that could be the roof of Going Up, 17 m above. Up only as far as one jump, never through a wall of a closed room, and not over an edge when there is ground near. A small player who takes the place of a giant at an edge stands on the ground now.
- Bad Neighbours has two lift pads in the street. Players above 227% could not get out of it, in the large version only through the energy field. Steps were tried and changed less for others, but giants hardly got out over them. Fights of normal bots are 7 to 12% shorter, both sides are as equal as before.

## 0.30.0 (2026-12-31)

- Guests hear and see all their own jumps, landings, shots and reflections, each one once (0.30.0, the messages have changed). A guest ended the countdown only when the host told it to, so the first jump of a fight had no sound (14% of the jumps from the ground at 150 ms) and the own place was put right by up to 1.75 m. Now it ends the countdown itself. Keys of events were used again: for a bullet thrown back twice, and for the first shot after a last one that did not count.
  The host's message now carries the keys, so a guest shows what it did not guess itself. What it guessed wrongly (1 to 2%) is still shown, because waiting for the host would delay every sound.

## 0.29.0 (2026-12-31)

- Occupied: steam rises above the tiles where the walls go on, so that everybody sees why bullets and people stop there (0.29.0). Rows of round puffs, chosen over soft mist, in which one did not see the border. With calm effects it is slower and thinner. At two against two nobody begins in the line of fire any more: two places are swapped. Bots with cards hit somebody in the first second in 16% instead of 68% of these fights.
- Going Up: the lift hangs on cables. The post below it looked like cover and let every shot through. A plate comes up in the shaft with the lift, as below the paws of The Cat, so nobody who falls into the shaft is thrown under a house by the field again and again. The way out through the field could not be mended: the lift closes the hole before the throw arrives. Bots do not see the plate as a floor, or they would go and stand on it.
- The sofa is drawn nearly as high as it stops shots, in Going Up and Bad Neighbours.
- Market Day is golden now. Its sky was yellow at less than half of its light, and dark yellow is brown, so no other yellow would have helped. An arena can now have a low sun (`sun` in its palette): a bright pale sky, light from the side, rose shade. It stands beside the arena, so that no team looks into it more than the other. The blocks became stalls and boxes of fruit.

## 0.28.5 (2026-12-31)

- Heavy fights are cheaper to draw (0.28.5). Many explosions in one step made thousands of particles although only 2,200 fit, up to 48 ms in one picture. Now at most 1,600 are made in a picture, and a knock-out always has all of its sparks. While pictures are slow there is also less room for flat pictures and shells.
  A plain limit hid explosions in wild fights, so the star and the ring that show their place and size stay for a tenth of a second, once per place. While pictures are fast, few explosions look exactly as before.
- The arena groups Small and Large are gone, because most arenas have two sizes and those that do not fit are left out anyway. Old choices stay as a list of arenas. The chosen word in the options stays readable under the mouse (it was yellow on yellow), and chosen arenas that do not fit the teams are easier to read.

## 0.28.4 (2026-12-31)

- A hit has a new marker (0.28.4): one hard, thin tick of metal. The two dry clicks came too late and too quiet, the slap of the hit covered them. The own slap is a little quieter for it, and pellets within 0.07 s are one tick. Whoever knocks somebody out hears two short notes on top, higher with every quick one.
  The owner chose both by ear, out of nine sounds for a hit and four for a knock-out.

## 0.28.3 (2026-12-30)

- The second click of a double click counts only on the same button (0.28.3). It hit whatever the first click had just brought to this place: BACK after JOIN AGAIN, GO after OK in the options, and the next player after the cross that removes one. One rule for the whole page instead of an exception for each pair, so new screens have it, too. Fast clicks on the same button all count, whoever goes on clicking gets through after half a second, and keys and screen readers are not affected.
- The arena group Calm no longer says that nothing throws you back, because 8 of its 12 arenas have lift pads.
- The browser tests notice an end screen that stays open after AGAIN, empty or wrong numbers on it, and a camera that stands still in a fight.

## 0.28.2 (2026-12-30)

- Less code in the pictures, the sounds and the menus (0.28.2). Nothing looks, sounds or feels different: all sounds are the same bit for bit, and all arenas and the screens were compared before and after.
- Length and finish of a sound are values beside its recipe. One place makes the empty track and closes the end, so a new sound cannot forget it.
- The camera has its own file, so its mistakes are found without a browser. Four slow browser tests became quick ones.
- First person shows the gun of the own character. Before, the game built the whole outfit a second time for it, and that is where the bug with the missing gun came from. New parts and copied cards look there as before.
- The type-check names a setting that is missing on the options screen. Before, it was forgotten without a message.

## 0.28.1 (2026-12-30)

- Every card is described only once (0.28.1). It had a second set of words that no player ever saw and that only a test read. Now the finished tickets stand in `tests/numbers.txt`, where a wrong number is a line of its own: of 63 planted ones the old test and the new list both notice 63. A changed word on a ticket needs `npm run fingerprints:update`, too.
- Recordings from before 2026-12-29 are no longer supported. 18 files of six old versions were tried, and none replayed, because arenas and cards have changed since.
- All that the screen says about a value of a player stands in one table, and which events only the host decides in another. The type-check names what is forgotten there, and in the states that a guest takes over.
- Bug tests start a fight with `tests/fight.ts` instead of building it by hand each time. Five tests that a neighbour covers are gone, and two bug tests have moved into the ones that test the same rule, agreed by the owner. Of 72 planted mistakes the shorter tests notice the same ones as before.

## 0.28.0 (2026-12-30)

- The start of a match, who has left, who is back and whether the host looks at another window come with the list that everybody gets after each change anyway (0.28.0, so everybody has to reload the page). Before, these were five kinds of messages, and messages can overtake each other: when the host stopped a match right after its start, a guest could sit in the match that was over.
  Now the newest list is always right. In 4000 random lobbies with late, mixed-up and doubled messages the old way left wrong names, wrong bots or a match that was over on some screen, the new one on none. In the right order both ways tell everybody the same news. A list during a match of 8 grows from about 0.8 to 1.2 kB, and one goes out about every 2 seconds.
- A guest who joins or comes back while the host looks at another window hears of it, too.
- More limits for what a guest accepts from a host.
- Ice Sculpture (Cold Feet and Glass Jaw) and Bullet Ballet (Rush Hour and Fun Size) have a surprise at last, both chosen by the owner out of three. Until now they only had a name. The first one carries a swan of ice, as on a cold buffet, which melts with the health. It stands where its owner aims, so they look through it. With the second one,
  enemy bullets that are slowed down dance in a tutu. They keep their bright middle and the colour of whoever shot them. In first person they fly at the eye and hid the shooter, so there only a skirt is left, to look through. Only the picture changes.
- Sore Loser has its surprise with every legendary card. Vacuum Cleaner, Special Delivery and Clearance Sale were missing in a list by hand, now the tier decides.
- The match state has the number of the starting card that is picked now. The counter guessed it from the cards before, and was one too high when everybody had taken a Mystery Box, which is two cards. All fingerprints changed, but only because of the new number: without it they are the same as before.
- What Plagiarism copies is worked out for the picture only when somebody has a new card, no longer in every picture.
- The signs for a bad connection stay at the start of a team match, and the podium is freed from the memory of the graphics card after a match.

## 0.27.3 (2026-12-30)

- After a merge, the tests do not run a second time when `main` has exactly the files that passed on the pull request (0.27.3). Players get a new version after 1 to 2 minutes instead of 12 to 13, as estimated from earlier runs. In doubt the tests run, and starting the workflow by hand always runs them. The jobs `Rules` and `Browser` themselves always run, because GitHub counts a job that is left out as passed. This needs the rule on GitHub that a branch is up to date before a merge.
- The rules look only at blocks near a player, and the values of a player are worked out once for each card offer. Matches and offers stay exactly the same, but every check and the browser of a guest have less to do.
- The checks without a browser run at the same time. The check for fair online play stops after a third of its fights when host and guest win about equally often. The price, approved by the owner: when the host really wins 55.7%, that is noticed in 82 instead of 86 of 100 cases.
- `check:sim`, where bots played normal matches, is gone. 11 mistakes were planted, and the normal tests noticed every one that it noticed. The slowest tests do fewer steps and still notice the same planted mistakes.
- The browser tests hardly draw any pictures any more, except the two that open every arena. Most of them look at words, places and clicks, and drawing took about half of their time. A failed test keeps its pictures and errors, but no copies of the page and no network traffic, because Playwright has one setting for both.
- Git keeps the changelog lines of both sides in a merge, because this file stopped more merges than any other. A line that both sides have changed can then stand here twice, so look over it afterwards.

## 0.27.2 (2026-12-30)

- 20 sounds are new (0.27.2). The owner listened to all 76, found 20 of them annoying, too loud or not quite right, and chose each new one out of three. Everything is still made by code.
- The normal shot is a little quieter and clearer, because it is heard most and sounded damp. Large bullets are quieter, explosions scratch less, and the fanfare for a yellow card is softer and shorter. The last bullet of Last Word and the loaded One and Done have more punch.
- Straight Answer has a rifle of its own instead of a small crack on top of the normal shot. Up to twelve of them sound at once, twice as many as of the normal shot, because its echo is long and others would be silent.
- The hit marker is always the same two dry clicks, as in other shooters. Before, quick hits climbed a scale, and that did not feel like having hit somebody. Hits of 45 damage or more get a heavy blow instead of a rubber duck.
- Heads or Tails is only heard when a shot is lucky, and only shortly. The sound for bad luck came too often and is gone.
- Whoever is knocked out gets a bonk on the head and little birds. The bicycle bell of Excuse Me is a thud with an "oof", Free Lunch bites and swallows, Switcheroo sucks somebody away and pops, Spicy Rounds sizzle, and Power Nap snores.
- The Cat sounds like a real cat, made by code and not recorded. Her two meows, of a house cat and of an old tomcat, take turns. After a purr as large as a house comes a small happy "mrrr?", which is the joke.
- The piano of Special Delivery jingles with its keys while it hangs, and they run down when it falls. It is heard from below it, so for whoever stands there the fall is not quieter than the hanging.
- The silence at the end of every sound is cut off. It took 1.5 MB and one of the 24 places for sounds.

## 0.27.1 (2026-12-30)

- The size of the crosshair can be set from 50 to 150%. Only the size, no shapes and colours, decided by the owner.
- Small faults on the screen are gone: the crosshair that was missing in Anger Management after leaving a countdown, old words over the next introduction, GO over the words beside it, long notes that disappeared too soon (now 60 ms for each letter, 2 to 6 seconds), "better cards" behind
  the eyes, award papers that did not fall, a long arena name over the "+3" beside it, names of opponents that were missing up close or stood above dolls, and patterns that flickered in Hourglass, Going Up, Pop-up Book and Sock Drawer.
- Laundry Day counts as wild and not as calm, because a gust lifts its sheets. Whoever had chosen one of these groups before sees a number of arenas until they click the group again.
- The mode Quick no longer promises two minutes: bots need about 111 seconds one against one and 164 seconds with 4 against 4.

## 0.27.0 (2026-12-30)

- Everybody can change their name in the lobby, because who came by a link never saw the start screen where it is set. A match keeps the names it has started with, so that nobody turns into somebody else in the middle of it. Whoever comes back does so under the name from before, also in another tab, and somebody new who takes over a bot plays under their own name.
- Corrections of up to 12 metres glide in about 0.3 seconds, because people felt thrown back after a stutter. Before, everything over 4 metres was a jump. A new fight, swapped places, and longer or walled ways are still there at once. Only the picture glides, the rules do not know of it.
- A sign shows whose connection stutters. The host decides, because only it can compare its guests: when all wait at the same time, it is the host itself. With only one guest nobody can compare, so both get the sign when both directions fail. Whoever takes over a player begins without a sign, because the one from before belongs to another connection.
- Guests read that the host has ended the match, and that only the host sees their internet address. Open lists in the options close with the Tab key. The keys 1 2 3 go by their place, so they work on French keyboards.

## 0.26.0 (2026-12-30)

- Sore Loser is about revenge, decided by the owner: 3.5 seconds as a ghost instead of 2.5, and whoever knocks somebody out in that time is back with 25% health. Before, a ghost could at best make a draw, and 10 to 14% of the fights ended in one. Now it is less than 1%.
- Special Delivery is one large, fast piano for an opponent who drops below half health, once for each opponent and fight, decided by the owner. The rain of pianos every 4 seconds hit only 10% of the time and was annoying more than strong. It comes for whoever drops
  below half, however that happened. First it hangs 6 m above their head for 0.65 s, with a growing shadow and a sound, and follows them, also decided by the owner: when it fell at once from 15 m,
  a host saw it for 0.3 s and a guest for 0.1 to 0.2 s, so hardly anybody could block it. At 6 m both players can see it, at 15 m it hung above their screens. Below a roof, also of glass, it hangs right under it. It still falls when its sender is out, and is gone when its target is. Numbers are in docs/research.md.
- Cinnamon Roll is taken out, 45 arenas are left. In real matches it was annoying to find one's way in it.
- The hit rate at the end counts every fired bullet once at most, directly or with its blast. Fire, helpers and blocked bullets counted before, so it showed up to twice the truth. An echo is a shot of its own.
- The award Sharp Eye needs a hit rate of 10% instead of 35%, decided by the owner. With the right rates nobody reached 25%: four people had 3 to 11% on the first evening with friends, and the best of two bots 10 to 18%.
- The papers of the card pick count gravity, Moon and the option for falling. "Better cards" is not shown when only simple cards are allowed, because then nothing gets better.

## 0.25.0 (2026-12-30)

- All numbers of the cards, the arenas and `src/sim/config.ts` are saved as a readable list in `tests/numbers.txt`, next to the fingerprints and updated with the same command. The eight fixed matches meet 33 of 75 cards and 36 of 46 arenas, and Blank Cheque
  with ten times its bonus passed every check. A fingerprint also only says that something changed, not what. Names, texts and colours are not in the list, or every change of looks would need an update.
- `check:arenas` plays without the time limit. In teams the energy field ended the fights before the check could complain, so it passed even with bots that only stood still. It also fails when bots in teams stand still for 5 s more than 1.2 times per fight: today they reach 0.6 at most, and one of six who never moves makes it 1.8 or more.
- Whoever drops out of a running match gets the place back from the bot before the next fight, with the cards that place has by then, decided by the owner. A friend had dropped out and had to wait for the end of the match. It works after a reload, after a lost
  connection and in another tab of the same browser, and in every team size. One against one still waits up to 12 seconds for a silent connection, then the bot plays on there, too. No longer waiting and no button.
- The place is given back while nobody can fight yet: at the start of the next fight, or at once when the introduction of the current one still runs. So there are always at least the 3, 2, 1 to look around.
- Random numbers tell the host who is back, not the name, because everybody could type that. One belongs to the tab and one to the browser. They are never sent to other guests, and are others in every game, so that a host cannot use them elsewhere.
- The number of the browser is there because people close a tab and open the link again, decided by the owner. It counts only when the tab is unknown and the one before is gone or has been silent for 3 seconds, as after a crash. So a second tab beside an open one is still a player
  of its own, for two people on one PC or for testing alone. When it still waits and the first one is closed or its crash is noticed, it gets that place and name, because many open the new tab first.
  That is decided when the next fight begins, and the same tab goes first: loading a page again also looks like closing it, and coming back matters most. The browser keeps it only for the last game. Whoever was removed is somebody new in a new tab, as before.
- Somebody new takes over a bot at the start of the next fight, with everything it has, decided by the owner. Before, they waited for the end of the match. It is the same moment and the same way as for whoever comes back, and those go first. New people go to the team with fewer people. In a match of two, somebody new who looks at another window is passed over, or the match would stand still for the host.
- The place of somebody who has dropped out is given to somebody new only when there is no other bot, decided by the owner, and only at the first moment of a fight. So whoever loads the page again during the introduction does not lose the place to somebody who waits. After that, whoever dropped out is somebody new, also for their team after the match.
- Whoever has a place in the match gets in when 8 people are there, too. Before, the game was full as soon as somebody else had come. After the match those who were in it have the places, and whoever came last reads that the game is full.
- The time to pick is limited as soon as friends are invited, not only when some are there at the start. The rules of a match cannot change while it runs, and a friend can now join a match that the host has started alone.
- When the same number comes twice, the newest connection counts and the old one is closed. After a crash or a lost line the host would otherwise keep the old one for 12 seconds. So a copied tab takes over instead of being a second player.
- Whoever comes back keeps the name from before for the rest of the match. A name that a bot stands in for is not given to somebody else.
- When a match ends, whoever still has a place in it gets a seat first, then who was there before, then somebody new. Otherwise a stranger could take the place in the team of a friend who was just coming back.
- Whoever is coming back sees their own team on the left and its points first, as in the match, and reads it when the match ends before that. After a lost connection one button joins the same game again. The code is still there, too, even after loading the page again.
- Whoever reloads in the lobby is in the same team again. A guest who played with the host against bots came back as an opponent.
- A guest whose connection was given up reads that it was lost, and not that the host has left the game.

## 0.24.1 (2026-12-30)

- The faults that hurt most in the first evening with friends (0.24.1). The rules and the online messages stay as they were.
- The host is asked before something ends for friends: with the door in the pause, the door on the end screen, the arrow in the lobby and the button that ends the match. One click on a door closed the game for everybody, and it only said "Leave the game". It is a
  pop-up with the safe answer chosen first, decided by the owner. The second click within four seconds that ended a match before is gone, so there is one way of asking and not two. Nobody is asked while no friend is there, and guests who leave are not asked either.
- The camera stays below ceilings and slides along them. When looking down it comes closer, so that the crosshair stays in front of the player. In low rooms every jump showed the ceiling or the room above for a moment. Very small players no longer see through walls, which had the same cause.
- In first person the gun stays visible after the first match. It was gone until the page was loaded again.
- The seconds of the card pick and the counter of the starting cards are no longer behind the mouth when three or more people pick. The counter does not say 4 / 3 after a Mystery Box any more.
- The opened cards in the overview have more room below them.
- AGAIN sleeps for one second on the end screen, and the mouse waits one second before it can take a card. A key that is held since the fight does not count either. Whoever still jumped or shot at the end of a fight closed the result or took a card without reading it.
- Limits for what a guest accepts from a host: events, places and early states. On a normal line, matches of 8 players with 30 random cards each lose nothing by them.
- Unpaid Intern, Loyal Rounds and other things that aim by themselves find people behind the sheets of Laundry Day on purpose, decided by the owner.
- Perfect Timing may double a bullet again and again between two shields, up to 32 times the damage was seen. It stays, decided by the owner, because it is rare and funny.
- The next pull requests are chosen from the play test and a review of the whole game, see ROADMAP.md.

## 0.24.0 (2026-12-29)

- Tidier options, approved by the owner. The rule: numbers are for fine tuning, fun modifiers are for extremes, and nothing exists twice. The page has two groups with a line between them, and everything stays visible.
- Gravity goes from 60 to 120% instead of from 40%, because 40% was the same as Moon. Moon stays as strong as it was. The option for damage is gone: 200% damage did nearly the same as 50% health. So is the setting for a dash, which nothing used.
- One option for how good the cards are instead of "card luck" and "which cards", which could contradict each other. Better and The best have the chances of the old luck Wild. With the normal ones, The best showed legendary cards less often than Better (12% and 39% of the offers), so the owner chose the same chances. The old luck High is gone.
- The mode Moon is gone, because it was the fun modifier with one more card. Sniper is Glass bones with fast bullets now, 25 health against 25 damage, so one normal hit still knocks out. Falling costs 15 there and not 30, or every fall would be the end. The smaller team gets no extra health there, or somebody alone against two would survive a hit.
- Options that an older version has saved are ignored when they are gone, and too little gravity becomes 60%. A saved mode Moon or Sniper turns into own rules.
- The list of arenas is sorted by name, has seven columns and ends above the OK button with 46 arenas. With 33 its end was already below the edge. For how many players an arena is made stands in the line below, together with its words. The arrow keys move through the list.
- Guests can open all options to read about them, also the arenas. Before, the buttons were switched off for them.

## 0.23.0 (2026-12-29)

- The third dummy of Anger Management shoots only while somebody is on a round mat in front of it, decided by the owner after a play test: it shot from the moment one came in, also at people who only wanted to try a card.
  The first shot comes one second after stepping on, so that one is ready. The mat is 7.4 m away from the dummy, off the straight way from the start to it, and whoever is knocked out comes back beside it and not on it.
- The mat shows a shield and lights up green while somebody is on it. Nothing on it moves, because light that runs inwards or upwards means a lift pad. A jump on it does not stop the shots, or every jump would start the wait again.
- That dummy never reloads. Otherwise the first shot was sometimes missing for somebody who left the mat and came back at once.
- The burst of Vacuum Cleaner does up to 1.5x the damage of the whole shot, decided by the owner after a play test. It counted one bullet, so it was the only one of these cards that got weaker with Scatterbrain. Only the first bullet
  of a shot is the Vacuum Cleaner, so its burst now stands for all of them. Without more bullets nothing changes. A lucky coin or the last bullet of a magazine counts once, as before.
  Adding it to a rare Scatterbrain wins 60% of the fights instead of 56%.
- A Vacuum Cleaner never makes room for newer bullets. It waits 1.5 s for its burst, so it was the oldest of the 140 bullets a player can have in the air, and with much Scatterbrain and a quick gun or Echo Chamber it vanished without a burst.

## 0.22.0 (2026-12-29)

- Six new arenas in two sizes, the last of four waves: Sock Drawer, Snack Machine, Laundry Day, Waffle, Under the Bed and Squeeze Box. The owner approved a sketch of each. Barbecue from the same list is left out, its joke was too weak.
- Sock Drawer: the drawers slide right through a huge chest between the teams. There is also a way through below the shelf in the middle, one around each end and a lift to the top, so that whoever waits in front of a drawer never has the only good
  place. The fronts of the drawers are only drawn, because a front that is a block would push large players against the wood.
- Snack Machine has three shelves above each other and glass that keeps people in until somebody shoots it. The four shelves of the sketch locked in everybody above 180%. The camera looks through this glass, because there is no room behind the player.
- Laundry Day: bed sheets stop eyes, but neither bullets nor bodies, as approved by the owner. A gust lifts all of them for 2 seconds, first after 7 and then every 12 seconds, because half of all fights are over after 16. Names hide behind sheets,
  the mark of Highlighter does not. Bots do not see through sheets, but notice feet below them from up to 9 m.
- Waffle: two people who both wait in a hole would be boring, so almost every hole leads into the next one, and lift pads throw out of the dead ends. The holes without a ground are at the rim, because whoever fell through one in the middle came up
  below the other holes again and again. It is a chocolate waffle: golden brown is too close to the orange team.
- Under the Bed: 3.05 m below the mattress and not 2.7 as in the sketch, so that players up to 200% fit and the camera has room. Larger ones get up on pads beside the bed. Without those, two giants needed 68 seconds to finish a fight, now 6.
- Squeeze Box: the folds of the accordion are stairs with steps of 28 cm, and steps that low lift people. So a fold that closes lifts out whoever hides in it. The sketch had gaps to fall through instead, but a gap that closes squeezes people.
- The sliding blocks of Slap Shot leave 3.05 m beside the boards. It was 2.7 m, and the largest players are 3 m wide.
- Whoever falls off beside a thick block is thrown up by the energy field as everywhere else. They used to stand on top of the block at once. That was meant only for the rising field at the end of a long fight.

## 0.21.0 (2026-12-29)

- The shots of a delayed player reach back by the whole delay, at most 200 ms as before, while the nearest opponent is within 9 m, and by three quarters as before from 16 m on. The old setting was measured in open arenas. In the new closed ones people fight much closer,
  and the host won 55.7% of the fights at 150 ms instead of 49.5% now. Numbers in docs/research.md. Approved by the owner.
- `check:fair` plays three times as many fights, because it noticed this only after two waves of arenas.
- Seven new arenas, the third of four waves, all from sketches that the owner approved: Big Numbers, The Cat, Plughole, Kitchen Scales, Hourglass, Going Up and Cheese. All but Big Numbers come in two sizes.
- In Big Numbers you fight on the score, written once for each side as giant digits. Every round builds the next one, so everybody knows why the place changes. From 10 on only the last digit counts, decided by the owner, because two digits
  would not fit. Where a digit has gaps there are low dark stones, like the dark parts of a scoreboard. With stones in all gaps and not only at 1 and 7, a third fewer people fell.
- Your number is green and theirs is pink on every screen, so the same arena looks different to the two teams. Nothing is sent for it, because the arena follows from the score.
- The Cat is a picture and every screen has its own: her eyes follow whoever sits there. Only her paws are blocks. The plates sink with the paws, so whoever stands there is pushed under the table and not crushed.
- In Plughole the water runs along both long sides and from both ends into the drain. In the first version it ran in circles and stopped just before the edge, so nobody who stood still ever fell in. Now that happens from at least 7 of 10
  places, and a test says so. Ducks, soap and bottles stand where the water begins or behind each other, so that they stop only few people.
- Kitchen Scales has only four pans, and both of a scale hang on one beam of their own colour, because Pistons already has many small platforms. The pans are as deep as the way up, so nobody walks in below a raised one and falls. A plank and
  the middle always stay.
- Hourglass has no lift pad at the hole as in the sketch: with light air two jumps from the pile of sand are enough, and whoever comes up is no easy target on a fixed line. The pads below thin glass throw people through the floor of the upper
  room, so waiting at the hole does not pay off. It has sand and purple blocks and not the other way round, and the camera of the introduction stands further away, because at first nobody saw an hourglass in it.
- In the sketch of Going Up fights took 28 to 36 seconds, and in the large one people fell 13 to 18 times. A street beside the lift joins the houses on the ground, the large one also has two bridges on the first floor, and three floors
  are left of four. Now it is 14 to 24 seconds and less than one fall.
- The tunnels of Cheese go along below, on wood, and across above, on cheese, so that people know where they are. They are 4.4 m wide with caves between them, which leaves room for the camera. What one can hide behind are grapes, because
  yellow blocks looked like walls. Teams start outside on the board, because the camera has to reach them. The large one has 57 boxes instead of the 87 of the sketch.
- Everywhere in the new arenas there are at least 4.5 m below a ceiling, which is enough for players of 300%.
- One rule for whoever is inside a block, because something came to them or carried them there: they take the shortest way to a free place, over at most three blocks, and a step below 0.3 m lifts them. Before, several special cases did parts
  of this, and each new arena found a gap: the lift of Going Up threw people at its edge up to 21 m away. It replaces what was decided for the ship in Pop-up Book: people go aside there and not on top.
- `check:net` plays first in the arenas that it has not seen yet. With 40 arenas the random order would have needed many more matches to see each one.

## 0.20.0 (2026-12-29)

- Seven new arenas, the second of four waves, all from sketches that the owner approved: Say Aaah, Pop-up Book, The Archive, Cinnamon Roll, Checkout, Overpacked and Bad Neighbours. All but Pop-up Book come in two sizes.
- Say Aaah is a closed room, the inside of a huge mouth. The throat is only a picture, because nobody should be thrown out there. The roof is so high that the largest players fit on everything.
- Rooms can have a roof now. It pushes down whoever changes places below it, a wall pushes back to the side somebody came from, and the rising field stops people below the roof. Before, changing places near a corner could loop for ever, and
  the field pushed people out of the room.
- Pop-up Book has one clock of 20 seconds: 8 castle, 2 turning, 8 sea, 2 turning. The page is a picture made from the same clock, see-through and gone after about a second, so that it hides opponents as short as possible. No piece of
  the castle stands where one of the sea comes up, or somebody could be lifted from one onto the other.
- The aisles of The Archive are never narrower than 3.1 m, which is enough for the largest players. In the sketch it was 1.8 m, and the shelves could have pushed them into each other.
- Cinnamon Roll has crumbs on the floor that get larger towards the middle and a candle that is higher than all walls, because people could get lost. In the first version somebody who does not know the way still needed 32 seconds in
  the large one until they saw an opponent. A gap in each arm of the roll made it 7.5. Its walls are pale and its floor dark, so that it looks like a slice of a roll from above although all blocks are straight.
- The goods of Checkout stand on plates between the belts, where the till reads them, or on the strips beside them. In the sketch they stood still on running belts, which looked wrong. Its belts are slower than those of Night Shift, 4 m
  a second instead of 5, because they cover nearly the whole floor. The last piece of a lane goes on for 1.6 m beyond the floor, unseen, or people would stop at the edge as soon as their middle is past it.
- What is left in Overpacked when all glass is gone is meant as cover: steps, angles of foam around the corners and packing peanuts. Fights between bots take about as long there without any glass from the start.
- In Bad Neighbours inner walls hide the back of the rooms from the other side of the street. So shooting across is not enough and people have to go over: more than half of the bots do. Everybody starts in a garden behind the own
  house instead of inside it, and its lift pads are the stairs. The sketch had holes in the ceilings, but the largest players did not fit into the rooms and the camera had no way in.
- Fixed: whoever stood on a block that sinks into the floor, like a gate in Gatehouse or a bumper in Pinball, was put up to 21 m away. Those blocks end a bit below the floor and took people along into it. Now nobody is carried deeper than the ground.
- What comes down where the floor leaves no room lifts people on top of it now. The ship in Pop-up Book pressed very small players into the page, and they flew up to 28 m away. And whoever jumps in a gap exactly as high as
  they are keeps the feet on the floor. They used to get 0.1 mm into it, and a step to the side then put them outside of Say Aaah.
- Fixed: bots below a platform jumped against its underside again and again, because they took a place on it for one they can reach.

## 0.19.0 (2026-12-29)

- Six new arenas in two sizes, the first of four waves. The owner approved a sketch of each: Doll Shop, Occupied, Last Bus, Chessboard, Dirty Dishes and Baguette. In the last four nobody sees an opponent at the start, and no place needs a jump card.
- An arena can now have a small version for up to two players in a team and a large one from three on, as planned with the owner. The larger team decides before the match. Name, text and colours are the same,
  and nothing new is sent, because it follows from the teams.
- Decoration comes from data in src/view/props.ts and not from the rules. A box only names how it looks, so nothing more is sent, and bullets, bots and recordings know nothing about it.
- Doll Shop: for the rules a doll is glass of the size of a player, so nothing new is sent. Everything else is a picture: a still opponent is drawn as a copy of the same model as the dolls, so that no detail can tell them apart.
  Names, health bars and the clouds around players with many cards are hidden, but not the mark of Highlighter: somebody paid a card for it.
- Dolls stare at whoever waits longer than 4 seconds, asked for by the owner, because otherwise waiting would be the best plan. Dolls that stand for very small or very large players are between 60% and 140% of the
  normal size, because their glass always has the same size.
- Far dolls have fewer corners and simple shadows, and those outside the picture are left out. With 34 of them and 8 players the picture takes as long as in Treehouse.
- Occupied is a closed room. Its walls are higher than anybody can get, and are only drawn from the inside, so that the picture from above shows the room.
- The squares of Chessboard are wider than in the sketch, so that they meet along an edge of one metre. Somebody who runs without looking and jumps when the ground is gone now falls 12 times a minute, with the sketch 15 times, on Ring 18 times.
- Dirty Dishes has pots that do not break, so that the end of a long fight is not a flat table. Its plates are clear in the middle, because bots look through glass and people should see as much as they do.
- In the large Baguette, slices of bread lie between the two loaves. So the ends of the second one are a way around the middle and not a dead end.
- What slides sideways above somebody pushes them down and no longer sideways, if there is room below: a rook threw people who were falling through a hole up to 17 m away.
- Glass House is a grey greenhouse now, Market Day has a golden sky above grey cobbles, and Springs is a green meadow under a blue sky. Together with Lanes, which keeps its pink, they were hard to tell apart.
- Bots find their way around walls. They used to run straight at a random place beside them and got stuck at long walls: in a sketch of an arena like a snail, 73 of 96 fights had not ended after 90 seconds, now all do.
  A bot searches a way only when a wall is between it and its goal, or when it sees nobody. In the open it moves as before, because that is what makes it fallible. Glass does not count as a wall there: with detours around the dolls of Doll Shop, the new bots won only 44% against the old ones, now 51%.
- The ways go over a grid of places one metre apart, made once in the introduction before the first fight in an arena. When a floor of glass breaks, its places are only left out: to make all ways again
  took 10 to 40 ms in the middle of a fight. Platforms that move are not in the grid: to and from them bots jump as before. Blocks that move count as open, but as a long way, so bots prefer to go around them.
- Of equally long ways a bot takes the one on its left. With any fixed order, one side of an arena won more often.
- Bots use lift pads more. A jump that needs both jumps counts as 12 m more, so a pad nearby is the better way, and a goal further away gets the time that it takes to reach the pad.
  They also bounced on the same pad again and again, because somebody who is thrown up never stands, and only who stood thought about where to go.
  With many jumps in the air they also jumped again while they walked down an edge, and never got down.
- The strength of the bots stays about as it is. A new one wins 53% against an old one, most of it in arenas where the old ones fell off. If they turn out too strong, `reactionTicks` in src/sim/config.ts is the first number to change.
- In Doll Shop, bots do not know which one is real until the dolls stare. They see nobody through a closed door in Occupied, but feet below it. Otherwise both jokes would not work when playing alone.

## 0.18.0 (2026-12-29)

- A shooting range, Anger Management, on the start screen: alone, with any cards at any time and three dummies. It replaces the planned page that shows all cards, decided by the owner, because there one can read
  every card and also try what it does. Of two drawers the owner chose the one with all pictures at once.
- The range is a normal match with other cards, places and commands, so every card does there what it does in a match. It is not recorded and never sent, because in a match nobody can change cards during a fight.
- Everything that an offer would hide may be tried there, also cards that exclude each other. Only cards that are just switched on fit once. Mystery Box is left out, because it only holds other cards, and Plagiarism,
  because the dummies have nothing to copy.
- The damage per second is the average of the last 3 seconds. A hit counts in full, also beyond the health that was left, and burns, pianos and the intern count too. What the energy field does to a dummy does not.
- A dummy that is knocked out is full again at once. First it was away for 1.5 seconds, and a gun that is 5 times as strong showed only 1.6 times the damage per second.
- Hits on a dummy within 0.15 seconds are one number, and the range has no comic words like SPLAT. With many small bullets, a heap of numbers hid the dummy and the crosshair.
- The dummy that shoots does 10 damage and not 25, and waits while the drawer is open. With 25 it knocked out whoever tried something every 6 seconds.
- Victory Lap and Early Bird work in the range from the start and again with every new card, because nobody wins or starts a fight there.

## 0.17.0 (2026-12-29)

- Whatever else a player does grows with the damage of a whole shot, decided by the owner: Unpaid Intern 40%, Special Delivery 2.2x, Excuse Me 1.4x, Do Not Disturb 0.5x, Heavy Landing 0.32x to 1.4x.
  They had fixed numbers, so they were worth less with every other card. Without other cards they are what they were, only Unpaid Intern does 10 instead of 8, because it felt too weak, and Do Not Disturb 12.5 instead of 12.
- It counts the whole shot with all its bullets and not one bullet, because Scatterbrain makes each bullet weaker and would have made these cards weaker than before. Bonuses that come and go count too,
  now also for the bullets of Clearance Sale.
- Vacuum Cleaner is every 6th shot and no longer the last bullet of a magazine, decided by the owner. A big magazine made it weaker: adding it won 52% of the fights, now 68%. The count goes on after a reload,
  so reloading early costs nothing, and starts new in every fight. The strength is the same.
- A sign below the bullets says how many shots come before the next Vacuum Cleaner, and turns large and purple when the next shot is it. The count no longer follows from the magazine, so nobody could see it otherwise.
- The tickets of these cards say "0.4x" and not "40%", because a percentage beside the symbol for damage means that much more damage on all other tickets.
- The card pick shows four more values, so 26: how much hits slow, how much they burn, bullets back for each hit, and healing from a block. The rule, approved by the owner: a value is shown if it is a number, always counts
  (every shot, hit or block) and grows with more cards. What needs a condition, like Early Bird, or is a trick of its own, like Last Word, stays on its ticket. The lines are closer together for it, nothing else is smaller.
- Pointing anywhere at a receipt opens it with words on every line. Before, one had to rest the mouse on one line and wait for a small box of the browser, and new players may not find that out. The numbers stay in their places, and the
  words come on the side towards the middle.
- A round question mark shows where pointing helps: on the receipts, on each card of a board with five or more, and at the heads while choosing. Not chosen: a folded corner, because it needs the room beside the last
  numbers, and one sign for all cards, because it does not say where to point.

## 0.16.0 (2026-12-29)

- Plan for the arenas, set by the owner after three free explorations with 23 ideas: 26 new ones in four waves. Ideas that need hard new mechanics stay out, because they bring new bugs. That also ends ramps and slides: the game
  knows only straight blocks. Simple arenas get two sizes, otherwise one against one and 4 against 4 would need about twice as many.
- The card pick shows all 22 values, always and each in its own place, on two receipts beside the cards: gun and you on the left, bullets and block on the right.
  Before, a bar at the bottom had 8 of them and put others in between while somebody pointed at a card, so everything moved. Of several versions the owner chose
  this one, because it is the clearest and says the most. The price: the cards to pick are 5% smaller.
- Only the numbers change while somebody points at a card. What a card changes has a label with an arrow, like on the cards, so it does not depend on the colour.
- Pale means as in a normal game without cards. So a value also stands out when an option or the next fun modifier changed it.
- Where MAX stands, the old number goes away while pointing. There is no room for both.
- Everybody can read what the others have taken. New players did not know the symbols, and with several people the tickets showed nothing else. The owner's idea:
  point at anybody's card to see its words, like at the own ones, on the board and at the heads at the top while choosing.
- Up to four taken tickets have room for words, so they always show them and nobody has to discover anything. A Mystery Box shows the words of both cards.
- Taken tickets stay longer when there are more to read: 4 seconds for one or two, 6 for three or four, 8 from five on. Between two starting cards it is still 2.
- What somebody has taken hangs flat below the head while choosing. It covers part of the own first card, but only while pointing, and a tall one would cover more.
- The mouse stays free on a board with five or more cards, and only there, because only there pointing does something. The page takes it once with the own click
  or key and lets it go again: browsers give it back for the fight without a click only when the page itself has let it go before. When that fails, the usual hint asks for a click.
- Spread is the width of a shot 10 m away, 0.1 m for the normal gun. As a percentage it was 933% with one card, which nobody can imagine.
- Where a limit is left, the card pick says MAX.

## 0.15.0 (2026-12-29)

- Every card gives exactly what it says, decided by the owner. "+100% damage" used to count from the starting value, so for somebody with other damage cards
  it was +50% or less: 17% of the offered cards gave more than a fifth less than their ticket said. Now every percentage multiplies, also the bonuses that come and go.
  They used to add up, with limits, so that long matches stay playable. The owner prefers late rounds that get wild.
- Not chosen: tickets that show what a card does for you right now, because then the same card always looks different, and a second percentage in the bar, which confuses.
- Almost all limits are gone: health, healing, speed, block cooldown, size, bonuses, copies and more. The owner: "If you made a good healing build you should get
  rewarded for it, you can make this argument for most of them." What is left is mostly what the computer needs, in `LIMITS` in src/sim/cards.ts: one shot per step, a bullet that crosses an
  arena in one step, 140 bullets in the air, sizes and amounts that make sense. Players can only get so fast that no wall is jumped over in one step.
- A second copy of a card that is only switched on, for example Switcheroo, is still not offered: it could not do what it says.
- Big Shot makes the reload 8, 15 and 27% longer instead of 0.1, 0.2 and 0.35 s. That is the same without other cards. An amount and a percentage of the same value cannot both be
  exact, whatever the order.
- Last Word gives +40% damage for each other bullet of the magazine, and Late Bloomer +200% for each second in flight. Before, both ended at a limit that stood on the ticket.
- Special cards with a percentage count their copies in the match, because "+40% damage, +20% speed" twice is +96% and +44%, and one number cannot hold both.
- Vampire, Echo Chamber and Spicy Rounds still add up. They give a share of the damage, so two of them give exactly two shares.
- The gun shoots and reloads exactly as fast as the card pick says. The time between shots was rounded up to whole steps: 6.7 instead of 7.5 shots a second with an epic Trigger Happy.
  What is left of a step counts for the next shot, but only while the button is held, so nobody saves up shots.
- Slow News makes bullets twice as large and not three times. Three copies made a bullet 9 m wide that hit through walls, and five won 95% against cards of the same tiers, now 65%.
  The damage stays at +100%, because less of it changed nothing.
- After every block there are at least 0.7 s without a shield. With five Quick Guards the next block began before the last one was over, so nobody could hit that player. A bot
  that held the button won all of 60 fights with four Quick Guards and an Umbrella Policy, now about half.
- At that limit a longer block also means a later next one. It is shown without red, because Umbrella Policy does not take anything away.
- Players can grow to 300%, decided by the owner, instead of 200% as first planned. At that size up to 208 of 800 starts would be partly inside a wall or a teammate, so whoever has no room
  is moved to the nearest free place on the same platform, at most 3.2 m away. Both sides are moved alike, and nobody who fits is moved. The health goes on growing.
- The own body is hidden when the camera has no room behind a large player. Before, a giant with a wall behind saw only itself.
  A large teammate right in front of the camera is hidden from further away than a small one, because it covers more.
- A card is not offered when its downside would cost nothing any more, decided by the owner: Big Boy at the largest size would be health for free. The rule compares the values, so it needs no
  list of cards. When only something good is at its limit, the card still comes. The limits of One and Done do not count, because they are written on the card. Less than 5% until the limit counts as nothing: six epic Big Boys have 299%.
- Epic Big Boy gives +50% health instead of +65%, decided by the owner. Three won 72% and five 86%, now 61 and 63%.
- Scatterbrain multiplies the bullets of a shot, 3 times and 5 times, decided by the owner. They only added up while the damage loss multiplied, so two copies were weaker than one.
- A shot has at most 45 bullets, and Scatterbrain is only offered while all of its bullets fit, decided by the owner. One that Plagiarism copies counts too. With 125 bullets, each shot pushed the last one out of the air, because at most 140 bullets
  of one player fly: on 20 m a third epic one did 6 damage a second instead of 57. Not chosen: fewer bullets that take over the damage of the others, because the card would say one thing and do another.
  Kept bullets of Keep the Change and the small ones of Family Pack make room first.
- With Echo Chamber a shot has at most 27 bullets, and neither card is offered beyond that, decided by the owner. The echoes are in the air too: with 45 bullets somebody did 161 damage a second on 20 m, and 210 without Echo Chamber.
- Last Word is not offered to somebody with only one bullet, decided by the owner: no other bullet makes that one stronger.
- Rubber Rounds: +1 bounce and +15% damage, rare +3 and +35%, decided by the owner. Bots hardly ever hit after a second bounce, and with +30% a knock-out still takes four hits.
- Last Word is as strong as before, but the ticket says it: the last bullet of 6 deals 3 times the damage, and more bullets give more. "+40% x bullets" was read as only +40%.
- Every bullet flies up to the same distance, 138 m, decided by the owner. Before it was 3 s for all, and Slow News gave 2 s more, which nobody noticed. The value is gone from the cards and the receipts.
  Bullets slower than 7 m a second end after 20 s: three Slow News would otherwise stay in the air for 47 s and five for over two minutes. That is still longer than before with up to eight copies.
- What cards make of bullets keeps its own time: slime, the vacuum cleaner, pianos, the small ones of Family Pack and Clearance Sale, kept bullets and the moon. A blocked bullet lives at least as long as it
  needs for 138 m, because very fast ones come back slower.
- Boom and Umbrella Policy show their size in metres.
- From 25 m up, nobody jumps again in the air. Tactical Retreat with a fast reload climbed without end, and so did many Spring Chickens. It is the height where shooting down already
  ended, and the highest platform is at 15 m.
- Bonuses of many copies end at a factor of 1,000,000,000, and a message holds no number above 3 * 10^38. Beyond that a guest refused every state and stood still.

## 0.14.0 (2026-12-28)

- A jump never makes anybody slower. It used to set the speed upwards, so pressing it when the energy field or a lift pad threw somebody up took most of the
  throw away: -7.1 m instead of 3.8 m, and whoever pressed it all the time never came back. Now such a jump waits, and stays for later when it comes too early.
- Bullets are drawn on a straight way from the gun to where they really are, which they reach after 10 m. They still start at the head, so what they hit is the
  same. Slime on a wall is drawn where it is from the start.

## 0.13.0 (2026-12-28)

- New order of the next tasks, set by the owner after more matches with friends: two quick fixes, cards that new players understand, and about 30 arenas for
  every team size, because a match of 1 against 1 repeats its 9 arenas. Then tidier options, returning players, free-for-all and what the host can do.
- There will be no dash: players are fast enough. Returning players moved from high to middle, because nobody has lost the connection in a match so far.
- Before every fight the arena is shown for 5 seconds, because in the first play test people jumped into things they did not know. With the longer look at
  the cards, bots now need 7.7 minutes for a match to 5 instead of 6.0, in 4 against 4 10.6 instead of 7.7. The time is `ROUND.intro`.
- The camera looks from the side of the player, so that the way down is short and needs no turn. It goes around walls and roofs, from behind or from above.
- The lines about an arena come from its data. An arena without anything special shows its short text, so three of those texts are shorter now.
- What moves in an arena moves during the introduction too, and reaches its first place just in time. The rules do not know about that.
- The bar in the card pick shows the values for the next fight, with its fun modifier and not with the one of the last fight. Otherwise a card would
  promise values that nobody ever has.
- Taken tickets stay for 4 seconds instead of 0.8. Between two starting cards it is 2: with five of them everybody would wait 20 seconds, no fight comes in
  between, and Tab shows all cards later.
- In a duel the winner still sees all three tickets while the other one thinks. With more people there is a board with everybody.
- The news about a legendary card only comes to those who still choose. For everybody else the ticket is on the screen.
- The match behind the menu skips the introduction and the taken cards, because nobody would know what it waits for.
- Recordings from before the introduction play without it.

## 0.12.0 (2026-12-28)

- Bullets fall 1.1 m on 20 m instead of 38 cm, chosen by the owner after the first play test with friends: shots felt almost straight. The crosshair stays
  where it is, and 5 m away a shot still hits what it points at. Neither light air nor the gravity option changes the fall, as before.
- What aims by itself reckons with the fall: the moon of Unpaid Intern and blocked bullets, also after Switcheroo, which should still fly back to whoever fired them. Pianos keep their old fall.
- Bots expect only two thirds of the fall. That makes them exactly as good as before. With all of it, the hard ones would hit twice as often on 30 m.
- The backgrounds are calm, also chosen by the owner after the play test: they distracted from the fight. Only the background: players, shots, platforms and
  confetti get as wild as before. Rocks are few, dark, far away and above eye level, so that nobody takes them for a player.

## 0.11.2 (2026-12-28)

- Whoever joins tries again every 5 seconds, for 20 seconds in all, and the first connection that opens counts. Sometimes one never opens although nothing
  blocks it: it happened twice on GitHub to a guest who reloaded the page, who then read that no connection was possible.

## 0.11.1 (2026-12-28)

- After the first match with friends: everybody sees their own name instead of "You", so all screens and screenshots say the same. In the lobby the own tooth
  has a yellow frame, elsewhere the own name is underlined. Names go up to 16 letters, not 12.
- The code in the lobby is smaller, and the sign for copying stands beside it, so that the code itself is in the middle.

## 0.11.0 (2026-12-28)

- A block also protects from Do Not Disturb, as it does from blasts, Heavy Landing and Excuse Me: one rule for everything that throws.
- 16 new cards make 75. 14 are new kinds, because a stronger number is less fun than a new idea. Only Boom and Spring Chicken get an epic tier.
- What the new cards leave in the world are bullets that do not fly. Lists of their own would have needed their own saving, sending, checks and limits.
- Keep the Change sends a blocked bullet back and keeps a copy. When it only kept them, bots lost 60% of their fights with it, because a returned
  bullet always flies straight at the enemy.
- Small bullets of Family Pack, Clearance Sale and Keep the Change trigger no other cards, but bounce on. Otherwise nine bullets with Boom would become 27 explosions.
  Echo Chamber is the exception: an echo is the same shot again, with everything.
- Pianos fall on the host's word, only under the open sky, and a red ring shows where. A roof or a block is the answer to them.
- Slime and the small bullets of Family Pack have the colour of the team, and the ring under a piano is red only for whoever it can hit. In teams nobody
  could tell the dangerous ones from the others.
- The fire of Spicy Rounds goes on in its rhythm while more hits follow. Before, every hit started the three seconds again, and it burnt only after the last one.
- Power Nap heals at most 50 in a fight, so nobody can wait forever. Group Hug, the healing near teammates, stays on the list for later for the same reason.

## 0.10.0 (2026-12-28)

- Seven new arenas, 20 in all. Each has one idea that nobody has to explain and its own strong colour, because the older ones lean towards purple and pink.
- Ice gives exactly as little grip as the fun modifier, so there is one number to learn. One foot on something else is enough for grip.
- Ice is dark in every arena. White ice was so bright that light players and the blue team disappeared on it, above all late in a match.
- Bouncy walls throw everybody back at least as fast as 15 m/s, also those who only lean against them, so that the same thing always happens. Only the sides
  do it. Every bullet flies off them for free, whatever cards it has: a rule without exceptions can be seen at the first shot.
- A bouncy wall throws up with 7.1 m/s and not 7. With 7 one landed exactly at the starting height, and rounding decided on each side whether that was one step sooner or later.
- The diamonds on the boards of Slap Shot are a darker red. For people who cannot tell red from green, the first red was as bright as the board behind it.
- Bots brake on ice before an edge, and rather choose ways without a bouncy wall in between.
- Pinball is not made for one against one: bots needed 32 seconds for a fight there, twice as long as elsewhere.

## 0.9.0 (2026-12-28)

- The game has a version with three numbers and shows it on the start screen. It starts at 0.9.0, because the plain number before was 9. Libraries raise the
  middle number for new features. Here it means that old and new pages cannot play together any more, because that is what players notice. 1.0.0 comes when the owner says so.

## Before 0.9.0

The game had no version number yet.

### 2026-12-28

- An invitation link fills in the code and waits for a click on JOIN. It used to connect at once, so whoever had made the link could see the internet
  address of everybody who opened it, before the note about that was on screen. Reloading the page still goes straight back into the game.
- README has a part about privacy that names every service and everything that is sent. PeerJS alone was not the whole truth.
- A match goes to 100 rounds at most, not 999. Nobody plays longer, and it allows a lower limit for the cards that a guest reads from the network.
- A guest with a changed page could freeze the picture of the other guests with an extreme aim, and a host with a changed page could keep the tab of a guest busy
  for many seconds. Both have a limit now.
- The start screen has two choices: PLAY always opens a lobby, and JOIN takes a code. There is one kind of lobby. It stays on the own PC, with a real
  pause and without internet, until somebody presses INVITE. Before, the big button started a match against a bot at once, and the way to friends was hidden behind another page.
- The joke of a card stands under its name like a subtitle. Between the good and the bad side it read like one of them.
- Who knocks out whom is shown with names in the colours of the teams. The faces were hard to tell apart in a fight.
- Volume and mouse speed are thin lines with a ball. The row of thick balls looked clumsy. Calm effects are only in the settings, not a second time on the start screen.
- The news that somebody took a legendary card moves to the corner while one still chooses. It covered the own cards.
- The "Big Mouth" interface is built. The symbols on a card come from its numbers, and a test compares them with its words, so that they cannot
  promise something else. The words and the joke only show on the card one points at.
- Health above 200 lies on top of the second row of teeth in light blue, above 300 in purple. A tooth always stands for 10 health. Otherwise the
  same hit would knock out a different number of teeth for each player.
- The next score ball fills up and opens one eye with the fights won in the running round, so no second row of points is needed.
- The notes about flashing lights and about the internet address are shown in words once. After that a symbol is enough, which says it again.
- Sliders in the options became buttons with the possible values. One click is enough, and it is the same for every option.
- Teammates have only a small arrow over their heads. The name shows on whoever one looks at, their health stands beside their face at the top.
- The lists of cards during a fight and the row of cards at match point are gone. Tab shows all cards.
- When several people pick at the same time, the tickets are a bit smaller, so that the row of the others never covers what a card costs.
- The two fonts are served by the game itself, not by Google, so no other company hears who plays.
- New order of the next tasks, set by the owner: first more content (20 arenas, 75 card versions) and returning players, then free-for-all, small
  online features and known bugs, then the dash. The 75 count every tier of a card, as the 59 of today do.
- All sounds and the music are made by code in a worker while the start screen is open, and then played like recordings. A sound that is not
  ready is not played, so nothing is ever late. Dark sounds have half the samples and most are mono: 30 MB instead of 60 in the first version.
- The owner likes the direction, silly in a fun way, but it must not get tiring. So the silly extras come only at special moments: the slide whistle
  for the knock-out that decides a round, the squeak for hits of 45 damage or more, choir and brass for the first shot after a moment
  of quiet, the full fanfare or the sad horn at the end of a match and a short one after a round. The music pauses for a few bars, more often when the match is calm.
- At half volume, which is the normal setting, everything is about 4 dB quieter than the old sounds in a fight of 8, and the volume no longer changes how it sounds.
- At most 24 sounds at once, and a limit for each kind. The most important ones win: own before others, near before far.
- Every change in the music waits for the next bar. Only a knock-out stops it at once.
- Pictures and sound build up by the share of the match and not by the number of rounds. In an even match to 30 everything was at its maximum
  for 90% of the time. The number of cards no longer counts: every character already shows its own.
- The build-up also climbs with the time of a fight. Otherwise a match with one fight per round could not start calmer and climb again.
- Calm effects also cover sound. Without that they were only half done.
- Before publishing, a run asks GitHub whether its commit is still the newest one of `main`, and otherwise skips publishing. After two
  merges within a few minutes the older run finished last, and the older version replaced the newer one (pull requests 8 and 9).
  It asks twice: before it gets in line, because GitHub lets only one job wait there and throws out the one before, and when it is its turn.
- The interface gets its own style, "Big Mouth": the creature itself is the interface. The first one had too much text and looked generated. Chosen
  from four drawn directions, because it fits only this game and shows the least during a fight.
- Cards show a picture, a name and symbols with numbers. Good points up and is green, bad points down and is red, neutral is an outline, so that it
  does not depend on colour alone. Tiers: white, light blue, purple, glowing yellow. Blue and not green for rare, because green means good.
- Sounds and music are generated by code, not recorded: one style, no licenses, and they can grow with the match.
- Long matches with 30 cards each may be crazy and unbalanced. They only have to run without errors.
- Being at a disadvantage above 200 ms of delay is accepted: with such a delay the game is not playable anyway.
- All pull request descriptions have the same parts: a short explanation, what is important to know, the code changes and
  pictures. The pictures are on the branch `pr-media`, so that they do not make the game's code larger.
- Cards, arenas and options together. A fun modifier and the cards that do the same add up, but stay within the limits of
  the cards. Only health and damage may go beyond them, because the host asks for it.
- The damage option also counts for Heavy Landing and Unpaid Intern, and the bullet speed option for the latter.
- Frequent Flyer also helps when falling is set to cost everything: a fall then costs 30% of the health. Otherwise the card
  would promise something that is not true.
- Once the field rises, a fall costs at least 30% of the full health instead of 30, and no card lowers it. With all cards
  and options for health, a fight could otherwise go on for minutes.
- Through and Through also goes through glass, and Unpaid Intern shoots at whoever it sees through it.
- Card luck moves the chances by two or four steps of the same table that helps teams that are behind. The host can also
  choose the tiers. When none of the chosen tiers has a useful card left, others are offered.
- Perfect Timing doubles a bullet to at most 8 times the damage of its maker. Between two shields
  close to each other a bullet flies back and forth in every step, and its damage grew to billions. (No longer true: this limit is gone, up to 32 times was seen, see 2026-12-30.)
- The glow is worked out with half the pixels. It looks the same and saves 1.6 ms per picture. 8 players with 8 cards
  each now take 13 to 14 ms in Pistons and Market Day on a weak graphics card at 1600 x 900, before it was 16.
- On the end screen the camera goes back until everybody fits between the title and the awards, also with a tower of hats.
- The legendary card Night Shift is now called Unpaid Intern, because an arena has the same name.
- `check:net` leaves out what a guest fires after going down at the host, before hearing of it. With many cards that
  happened often enough to look like lost shots.
- Calm effects also cover the cards: fewer sparks on characters and parts that fly off, no images left behind, no words in
  the air, and cards that fade in instead of turning over.
- Chosen arenas that do not fit the larger team are skipped, unless none fits. So "Wild" works for every team size, and
  who chooses only Market Day for one against one gets it. The options screen says what will be played.
- Lift pads throw to the same height with any gravity, like the energy field: their rings of light show it. The speed that
  breaks glass follows the gravity too, but only from below. Otherwise a jump against a glass wall breaks it on a moon.
- Upwards there is a speed limit as downwards. Blasts with little gravity threw players more than 80 m high.
- Slow or heavy bots still jump over the narrowest gaps. Before, they stayed in their castle and a fight never ended.
- Ten new arenas in several sizes, and five mechanics: lift pads, belts, light air, glass, and things that move. All of
  them follow from the arena, the clock of the fight and the state that is sent anyway, so replays stay exact and guests
  predict them. Only broken glass adds something to the messages. The research and the first layouts were tried with bots.
- Every arena says which team sizes it is made for. All that fit take turns in a random order, so none comes twice in a
  row. Before, it was always the same order. Recordings from before this change therefore no longer replay.
- Lift pads throw straight up. A sideways throw would be eaten by the control in the air.
- Light air changes only players, not bullets, so aiming stays the same.
- Only the host decides which glass breaks. A guest sees it a moment later, instead of glass that comes back.
- Whoever the energy field throws up breaks through glass above. Otherwise they would hit the floor of Glass House from
  below and fall again and again.
- What moves never crushes anybody. The layouts leave room, and a test checks them.
- Others are shown to a guest a moment late, but on a lift they are drawn standing on it. On ferries they may stand up to
  0.8 m beside their place at a very long delay, because the shot has to hit where they are drawn.
- The bots needed few changes: use pads, know how high they jump in light air, look through glass, and take their goal
  along when it moves.
- The lights of an arena may not come near the players' colours, also not where they mix. A test measures it: yellow and
  pink gave orange edges in three of the new arenas.
- All platforms of an arena with the same surface are one mesh. That leaves room for the larger arenas.
- Teleporters were rejected: they would break the hiding of network corrections, bullet rewind and homing at once.
- An independent test of online play, lobby and options found ten bugs, all fixed with a test. The most important ones: after 12
  rejected guests nobody could join any more, and typing a number of rounds was disturbed every 2 seconds.
- Without a time limit for picking, a bot picks for a guest who is away after 20 seconds, the normal time to pick. A guest who is
  there may still think as long as they like, because the host has chosen that.
- The address keeps the code while somebody is in a game, so that reloading the page leads back to it.
- One lobby for everything: alone it is a game without guests. So teams, bots and options work the same everywhere, and
  there is only one screen to maintain. The host's list is the only true one, and the whole list is sent after each change.
- Codes have 6 letters and numbers instead of 12, so that they can be told and typed. There are about 480 million, no
  vowels (no accidental words) and nothing that looks alike. A code works only as long as the game is open.
- When a guest leaves during a match, a bot always takes over, also one against one. Stopping the match would punish the
  others. Joining works only between matches, because a new player without cards would have no chance.
- The host can start although somebody is not ready. Otherwise one absent person blocks everybody.
- New options take back Ready from everybody, new teams do not: everybody sees the teams change, but not every option.
- A fun modifier is an option and not a card, because it changes the round for everybody. The order for "Surprise" is drawn
  before the match and is part of the settings, so recordings and guests need nothing more.
- With the time limit reached, falling into the field always costs at least 30, also when falling is set to cost nothing.
  Otherwise such a fight would never end.
- In low gravity the energy field throws players as high as always, only slower. With the normal push they flew 32 m high.
- What everybody did in a match is counted beside the rules, not in the state of the match. So it cannot change a match, and
  is sent only once at the end.
- Guests may send about twice as much as they need, and only short messages. Who sends more is disconnected.
- Names are shortened to 12 characters, cleaned, and always written as text. The name and all personal settings stay in the
  browser's storage, without an account.
- The screens and banners get wilder with the match too, in four steps. Crosshair, health and ammo never move.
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
- The moon of Unpaid Intern numbers its bullets apart from the shots of its owner. Otherwise a guest would see own shots twice.
- Switcheroo changes places at the end of a step, because during a step the others can stand at their places of the past.
- One player has at most 140 bullets in the air. Fewer were planned (120), but then the test for invisible bullets could
  no longer reach the numbers it was written for.
- Perfect Timing and One and Done do not stop the picture, as first planned. The camera jumps closer for a moment, which
  needs no second clock.
- All parts of all characters are drawn with one call per shape. 8 players with 8 cards each have about 840 parts and
  take about 15 ms per picture on a weak graphics card at 1600 x 900, without cards about 13.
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

### 2026-12-27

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
