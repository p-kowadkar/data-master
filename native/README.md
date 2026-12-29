# AI Atlas -- The Awakening | Native build

Use **UE 5.8.4** and Git LFS. The Mac owns development on `awakening-mac`. The browser game remains in web/. This project is a playable blockout.

- [Windows Codex handoff for M0 and M1](WINDOWS_M0_M1_HANDOFF.md) pins both checkpoints, includes a safe pull workflow and separates testing from development.
- [Build commands and results](DEVELOPMENT_LOG.md) cover Mac and Windows. Use L_Emberfall for M1 through M3. A pull supplies the project, game assets and evidence. Build binaries locally.
- [M1 route](Evidence/M1-Mac.mp4) is a silent, fixed-step traversal. [M2 workshop](Evidence/M2-loop.png) and the [offline game mix](Evidence/M2-bells.wav) show what the current loop does.

## M3 | The living street

[Tea stall](Evidence/M3-market.png) · [The well](Evidence/M3-well.png) · [Nia](Evidence/M3-boot.png) · [The hidden track](Evidence/M3-wisp.png)

**You can move immediately.** Walk over to the lantern to the right of the well. Stay for Sage's demonstration, leave halfway and come back for a shorter version, or skip it. There is no countdown.

- **At the striped tea stall** press X / West to mend the awning or aim Spark at the rockets on the counter. The seller remembers the first choice. Check the [patch](Evidence/M3-patch.png) or [scorch mark](Evidence/M3-soot.png) on your return.
- **At the well** use X / West to inspect. F / North opens the inscription. Type the exact words inside the quotes, or use tokens or the left and right D-pad. Enter / South speaks. Esc / East backs out. A miss changes the rune. The words are literal text and never run as code.
- **On the roof** sound the tower bell with Spark to draw the imp away. The ladder stays down after a reload. **In the drain** open the brass sluice with X / West to uncover a second trail. Any approach clears the seal. Return to the well and press X. The Archive interior belongs to M4.

<details>
<summary>Optional secret at the blinking reflection</summary>

Speak `moonlight` at the well or select **moon** followed by **light**. Follow the wisp to the sluice. Speak the same word at the well again to dismiss or recall it. Its discovery and current state persist independently of the market decision.

</details>

The existing M2 draft and Echo preset carry forward. The game starts back in the square, with the saved clues, wisp and market outcome restored. Saves stay on the current machine. Use a fresh test profile for the other choice. The [Mac script](Tools/verify_m3_mac.sh) does this automatically.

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
