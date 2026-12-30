# AI Atlas -- The Awakening | Native build

Use **UE 5.8.4** and Git LFS. The Mac owns development on `awakening-mac`. The browser game remains in web/. This project is a playable blockout.

- [Windows Codex handoff for M0 and M1](WINDOWS_M0_M1_HANDOFF.md) pins both checkpoints, includes a safe pull workflow and separates testing from development.
- [Build commands and results](DEVELOPMENT_LOG.md) cover Mac and Windows. Use L_Emberfall for M1 through M7. A pull supplies the project, game assets and evidence. Build binaries locally.
- [M1 route](Evidence/M1-Mac.mp4) is a silent, fixed-step traversal. [M2 workshop](Evidence/M2-loop.png) and the [offline game mix](Evidence/M2-bells.wav) show what the current loop does.

## M7 | The first playable

Open `Packages/Emberfall/AIAtlas.app` locally on the build Mac. The title screen should show **Begin journey** or **Continue**. Use **Journeys** for a fresh save. Journey 01 reads your original M6 checkpoint. The two other journeys use separate files. A copied source checkout needs a local build. [Build instructions and Windows handoff](DEVELOPMENT_LOG.md#2026-12-30--m7----player-build-on-mac) · [Playtest sheet](PLAYTEST.md)

![Emberfall title screen](Evidence/M7-cover.png)

Move as soon as you enter the square. Follow the objective above the journal prompt or take your own route. Inspect the well, visit the tea seller or try the rooftop. The field journal changes with the story. There is no timer.

| In play | What it does |
| --- | --- |
| Escape / Menu | Pause, read the field journal, adjust settings or save at your last safe landing. Escape closes a book first. |
| Arrows / D-pad | Move up and down, change a setting with left or right, or scroll with the mouse wheel. Enter / South selects. Escape / East goes back. |
| Keyboard & mouse / Controller | Select a field action and press its new button. Occupied buttons exchange actions. Esc and Menu remain emergency pause keys. Stick axes and menu navigation stay fixed. |
| Settings | Adjust music, effects, field of view, mouse and stick speed, aim mode, inverted look, motion, captions, graphics and the objective prompt. Settings apply across journeys. Dialogue is text. |
| Save checkpoint | The two most recent pages alternate within each journey. Travel and discoveries save automatically. Restarts use a safe room. After a save warning, try again before quitting. |
| After the vault | Ride the bell lift, inspect the counter and talk to Nia. Keep exploring after the closing page or save and quit. |

[Opening](Evidence/M7-start.png) · [First person](Evidence/M7-first.png) · [Field journal](Evidence/M7-notes.png) · [Controls](Evidence/M7-controls.png) · [Settings](Evidence/M7-settings.png) · [Pause](Evidence/M7-pause.png) · [Ending spoiler](Evidence/M7-ending.png)

The story uses the bounded Python subset below. No external interpreter or network account is required. The art is a mix of the original painting, a dressed template mannequin and modular prototype scenery. The local arm64 Development package is for playtesting. It is signed locally and has no network entitlements. This branch carries the project, checks and evidence. App binaries stay on the build machine.

## M6 | Traptrix and the stolen bell

[The general](Evidence/M6-general.png) · [First person](Evidence/M6-helmet.png) · [Swarm](Evidence/M6-chains.png) · [The fault](Evidence/M6-fault.png) · [Forecast](Evidence/M6-forecast.png) · [Final sweep](Evidence/M6-sweep.png) · [Bell restored](Evidence/M6-bell.png) · [Homecoming](Evidence/M6-inn.png)

At the far end of the Aqueduct, stand beneath the violet arch and press **X / West**. The courier gives an extra warning if rescued. Everyone gets the chain cue, orange arc and sweep marker. Press **G / D-pad down** to retreat to the threshold. Use it there to recall to the ring. Cleared phases persist.

| Beat | What to try |
| --- | --- |
| Read the swing | Take cover behind a blue diamond column or move and dodge with **Ctrl / East** as the bar approaches the diamond. Use **Spark** on the dropped bell twice, once per opening. |
| Interrupt | Combine two different actions such as taking cover and hitting the bell. Spend the single stored charge with **F / North** during the next opening wind-up. |
| Break the chains | Pull each bright anchor up close with **X / West**. Alternatively stagger the swarm with **R / D-pad up** or shock the flooded patch with **E / RB**, then shoot the anchors before the imps recover. |
| Forecast | Approach the blue lectern and press **X / West**. Adjust hidden units, train and commit Safe or Trap on two new readings. The ward needs to classify all eight examples. A miss shows the reading to review. Change motion speed in the book. |
| Cross the fault | Walk across all three rows. Both gems dark or both lit means a solid safe rim. Exactly one lit means a split rim with spikes. Wrong footing or a fall keeps the forecast. |
| Final swing | Dodge on the far platform, then Spark the dropped bell. **X / West** takes the lift home. Inspect the visor at the counter and speak to Nia. Re-entering the vault starts a mirrored rematch with a larger swarm. |

[Mac verification](Tools/verify_m6_mac.sh) uses isolated offscreen profiles. See the [development log](DEVELOPMENT_LOG.md) for test setup, timings and Windows reproduction.

## M5 | The flooded Aqueduct

[Arc](Evidence/M5-arc.png) · [Dry crossing](Evidence/M5-high.png) · [Spare pulse](Evidence/M5-constant.png) · [Five moving locks](Evidence/M5-five.png) · [Courier](Evidence/M5-courier.png)

Pass the sentinel trial in the Archive and press **X / West** at the blue arch on the right. The lantern stairs on the left lead over the swarm to the vault with no mana or combat required. To rescue the courier, turn the wheel by hand with **X / West** or power its relay with Arc. Opening the street sluice floods the second channel.

| Aqueduct controls | What to try |
| --- | --- |
| Spark -- left mouse / RT | Shoot the stones behind the shield bearer. Attack its back when it turns. Spark stays free. |
| Rain -- Q / LB | Wet the shield bearer and relay together for five seconds. Costs 20 mana, six-second recovery. |
| Arc -- E / RB | Strike an imp or its pool. Water can carry the hit to two more targets. Wet shocks break guards. Costs 15 mana, three-second recovery. |
| Spellbook -- Tab / View | Test the three-chime starter on two moving locks. Change the range and equip a loop that passes all six counts. A working Echo from town or the Archive is ready to use. |
| Echo -- R / D-pad up or North | Aim at a lock with the whole row visible. Cast once on two, then again on five when ready. The same spell staggers nearby imps. Costs five mana per pulse with a shared five-second recovery. |
| Recall -- G / D-pad down | Return to the ring from anywhere. Use E / RB at the ring and again at the landing to go home. |

Completed rows survive a restart. Losing sight of a lock breaks an unfinished sequence. A fall or defeat returns you to the bank with your spell and clears intact. The violet arch leads to Traptrix. The courier's warning carries into the fight.

Run the [Mac checks](Tools/verify_m5_mac.sh) on a packaged Development build. All sessions run offscreen in separate test profiles. The [development log](DEVELOPMENT_LOG.md) covers the three launches that share one rescue.

## M4 | The Turning Archive

[Landing](Evidence/M4-landing.png) · [Bells](Evidence/M4-loops.png) · [Prism](Evidence/M4-prism.png) · [Saved retry](Evidence/M4-retry.png) · [Ward](Evidence/M4-ward.png)

Open the well seal with **X / West** after any of the three street routes below. Use **E / RB** to descend. In the Archive the same button recalls the lift to the landing. Press it there to return to the well, even in the middle of a retry. Focus on a route to see its destination.

| From the lift | What to try |
| --- | --- |
| Straight ahead, amber star | Walk straight to the sentinel. Open the book with X / West. Preview stays here. **Submit trial** tests six rows. Print one move per step starting at zero. A wrong length turns the floor toward the bells. With the right length, a wrong decision sends you to the prism. |
| Left, turquoise arrows | Aim Spark at the clappers. Make the spell ring once per bell as the count changes. Test the rows to open the short bridge. Equip Echo only if you want to replace the preset you carry. |
| Right, violet fork | Walk across the first plate and jump over the next two. In the book, test the boundary at heat 5. Passing opens the second short bridge. A fall returns you to the nearest saved room. |
| Beyond the sentinel, paired sockets | Train a ward with zero to four hidden units. Compare scores and actual plates, then choose safe or trap. Check the next pair. The ward is optional. |

**Try again** by following a workshop bridge or the original path. Edit the ring draft using the previous miss and the new example together. Neither practice nor a demonstration awards a ring clear. The sentinel opens the Aqueduct seal.

**Book controls** -- type directly, or use Range and Boundary to swap individual tokens in the starters. Ctrl+Enter submits. Watch replays a trace and Sage demonstrates an input. Switch motion settings to slow playback and replace turns with a fade. Escape closes the book and saves. Each room has its own draft.

**Controller** -- D-pad left changes the range and right changes the comparison. Up toggles reduced motion and down cancels a run. South submits, West previews, North demonstrates, LB replays, RB changes the practice input and Menu equips a tested Echo. East closes the book. At the ward, left and right change width, South trains, West chooses safe and North chooses trap.

The [Mac check](Tools/verify_m4_mac.sh) runs a packaged Development build in isolated, silent offscreen profiles. See the [log](DEVELOPMENT_LOG.md) for build steps and evidence.

## M3 | The living street

[Tea stall](Evidence/M3-market.png) · [The well](Evidence/M3-well.png) · [Nia](Evidence/M3-boot.png) · [The hidden track](Evidence/M3-wisp.png)

**You can move immediately.** Walk over to the lantern to the right of the well. Stay for Sage's demonstration, leave halfway and come back for a shorter version, or skip it. There is no countdown.

- **At the striped tea stall** press X / West to mend the awning or aim Spark at the rockets on the counter. The seller remembers the first choice. Check the [patch](Evidence/M3-patch.png) or [scorch mark](Evidence/M3-soot.png) on your return.
- **At the well** use X / West to inspect. F / North opens the inscription. Type the exact words inside the quotes, or use tokens or the left and right D-pad. Enter / South speaks. Esc / East backs out. A miss changes the rune. The words are literal text and never run as code.
- **On the roof** sound the tower bell with Spark to draw the imp away. The ladder stays down after a reload. **In the drain** open the brass sluice with X / West to uncover a second trail. Any approach clears the seal. Return to the well and press X. Press E or the right shoulder button to descend.

<details>
<summary>Optional secret at the blinking reflection</summary>

Speak `moonlight` at the well or select **moon** followed by **light**. Follow the wisp to the sluice. Speak the same word at the well again to dismiss or recall it. Its discovery and current state persist independently of the market decision.

</details>

The existing M2 draft and Echo preset carry forward. A town save starts back in the square. An Archive save returns to the last safe room. Both retain clues, the wisp and the market outcome. Saves stay on the current machine. Use a fresh test profile for the other choice. The [Mac script](Tools/verify_m3_mac.sh) does this automatically.

## Try the spell

Start in the square. Open the workshop with **Tab** or the controller View button. You can also approach the small rack to the left of the well and press X or the West face button. Editing pauses solo play.

1. Run the initial loop on three bells. Change the row to two and try again. Look for a spare spark. Switch to four to see which bell stays silent.
2. Replace `3` in the range with `count` using the keyboard or the **range(count)** button. Run the loop or press **Step** for one pulse at a time. The optional **+ print i** line shows the index without making another sound.
3. Choose **Equip Echo**. Leave with Escape or Return. Facing the rack with a clear path, press **Q** or the left bumper. The equipped loop spends five mana per pulse and shares a five-second cooldown. Practice is free.
4. Reopen the book, change the row and return to town. Echo already has the validated sequence for each row of one through six bells. Editing the draft alone leaves the equipped revision intact.

This is a **bounded Python subset**. It supports one loop, count, i, bounded integer comparisons, a single level of if/else, simple print and the game's chime call. Full Python exercises remain in the browser Workshop. The evaluator never sends player text to Python, a shell or a web service.

## Traverse Emberfall

WASD and mouse or the two sticks move and look. Hold left Shift or left stick click to sprint. Space or South jumps and mantles. Left Ctrl or East dodges while moving. V or right stick click switches view. Hold right mouse or left trigger to focus and use left mouse or right trigger for Spark. Ring the distant tower bell through the roof opening to release the market ladder. X or West climbs it. The channel slopes return to the square.

Use offscreen, silent runs for all automated checks. Do not start a foreground test in the user's session.
