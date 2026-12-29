# Emberfall | The first playable adventure

[Overview](README.md) · [Explore route decisions](routes.html) · [Technical contracts](ENGINEERING.md) · [Playtests](PRODUCTION.md)

**Target** — a new player can finish in 20–30 minutes. They can also spend the whole session on the rooftops. These times guide pacing. No timer advances the plot.

## A single district worth revisiting

| Place | What draws the eye or ear | What the player can do | What persists |
| --- | --- | --- | --- |
| Festival and inn | Two cups, a runner with muddy boots, a visibly damaged lantern | Light a lamp, try a strange word, talk or walk away. Start moving before any dialogue. | A vendor recognises help or remembers a scorched awning. |
| Bell well | Music cuts out, one reflection keeps moving | Trigger the disappearance once from any entrance. Follow the wet prints, climb to the roof or take the direct path. | Arin's name survives in the book. Nia keeps the boot. |
| Roof and kitchen stair | A loose red banner and the ring of a handbell | Mantle onto a low roof. Sound a decoy to draw the imp. Drop a ladder for the rest of the visit. | A rooftop shortcut and a glimpse of the general's chain. |
| Drain and sluice | Footprints beneath a trickle of water | Open a sluice, see a hidden track and flank the imp. An arc jumps farther through a pool. | Water reaches a second channel in the aqueduct. |
| Well interior | Matching star engraved on the well and cloak | Speak the changing rune or get past the imp by stealth or combat. Descend to the Archive. | A lift back to the inn opens from below. |
| Aqueduct | A turning waterwheel powers a stranded cage | Rescue a courier, use a high dry route or lure imps through water. | A rescued courier rings a warning before the first vault sweep. The standard cue always plays. |
| Vault and inn | A bell-shaped shadow sweeps the floor | Survive the three phases, reclaim the bell and take its lift home. | A fixed awning or a repair job, the rescued courier if present, and Traptrix's visor. |

The landmark stays visible from the market. Alternate entrances share a single disappearance event. Backtracking, using the lift and skipping a conversation cannot create a second Arin or consume the only clue. After victory, listen to the restored street band. One instrument is still missing. Nia turns over her brother's boot and finds the Bellwood toll stamp.

## Controls and game feel

| Action | Keyboard and mouse | Controller proposal |
| --- | --- | --- |
| Move, aim camera, sprint | WASD, mouse, Shift | Left stick, right stick, left-stick click |
| Jump or mantle, dodge | Space, Ctrl with movement | South, East |
| Basic cast, focus aim | Left mouse, right mouse | Right trigger, left trigger |
| Interact, switch camera | X, V | West, right-stick click |
| Equipped spells and ultimate | Q, E, R, F | Left bumper, right bumper, North, both bumpers together |
| Spellbook and pause | Tab, Escape | View, Menu |

All actions remappable. Allow a single-button ultimate alternative and prevent a simultaneous bumper chord from firing its components. Support hold/toggle aiming, separate sensitivities, adjustable field of view, camera shake, reduced motion and subtitles. Let a player assemble the first loop using selectable tokens with a live code view or type it directly. Support an on-screen keyboard where available. Keep typed work on focus loss.

Prototype with a jogging speed near 5 m/s, a 1.2 m mantle, a 3 m dodge and a short input buffer. Tune to a player running the roof route. A missed jump should cost seconds. Use forgiving ledge catches. Begin the camera transition at the same target, check the rod's path against nearby cover and stop the cast at the first obstruction. Preserve sprint direction and cooldowns. In first person show hands and bracers, keep vision clear and make head bob optional.

## What the wand can do

The player starts with Spark. A small set of consistent interactions lets players discover combinations. Combat uses prepared spells. Editing pauses solo action. A quick cast never opens a text box.

| Ability | First use | Surprise use | Counter or cost |
| --- | --- | --- | --- |
| Spark | Light a wick or stagger an imp | Ring a distant brass bell | Free basic action with a short recovery, cannot stunlock |
| Rain | Reveal footprints and wet a patch of ground | Put out a stall fire or create a path for a discharge | 20 mana, 6 s cooldown, patch lasts 5 s |
| Arc | Strike an aimed target | Chain through wet targets, including a wheel relay | 15 mana, 3 s cooldown, at most three distinct hits |
| Echo | Repeat a prepared sequence once per sensed target | Sound bells, draw a patrol away or stagger a swarm | 5 mana per pulse, 1–6 pulses, 0.25 s apart, 5 s shared recovery |
| Resonance | Release stored impacts as a shock wave | Interrupt a bell swing during its wind-up | Charge by varied actions. One stored charge. Accessible without rapid tapping. |

Suggested initial loadout after discovery is Q Rain, E Arc, R Echo, F Resonance. The images show illustrative icons. Replace any misleading ice or wind icon with one matching the equipped action. Start at 100 mana. Restore 10/s after a short break. Aim to let the player try a combination twice before retreating. Keep the basic action and physical routes available at zero mana. Friendly characters react to disruption and remain safe.

![First-person spellcasting through the aqueduct.](../visual-references/ai-atlas/04-aqueduct.png)

**Enemy behaviour.** Echo Imps hear sounds, investigate a point and switch their rune when alerted. A shielded variant blocks frontal sparks, exposes its back on a turn and loses its guard when shocked in water. A small swarm disperses from the last impact, giving repeated shots and wet-area combinations different advantages. The sentinel in the Archive demonstrates tests and never attacks a player who is walking past.

**Secret.** The moon reflection in the well blinks. Speak `moonlight` into the well and a wisp follows, reacts at a hidden passage and can be dismissed. It never supplies a required answer.

## The Turning Archive

![A workshop to the left, an arena in front and a logic room on the right.](../visual-references/ai-atlas/02-turning-archive.png)

The castle is a physical map of related skills. A bell motif, moving bridges and sightlines back to the arena orient the player. A quiet portal at the landing always returns to the well. Put symbols on the floor and doorway, give each route a unique sound and display the destination on focus.

| Identity | Space and interaction | Direct connection |
| --- | --- | --- |
| Two turquoise arrows | Loop workshop. Ring each of three bells, then animate an orbit once for every bell in a new row. | Swarm rack and arena |
| Split violet prism | Branching room. Walk or jump a heat strip. The middle plate sits exactly at the threshold. | Burning stair and arena |
| Amber four-point star | Trial ring. A sentinel varies the number of steps and the first dangerous step. | Both workshops, aqueduct and return lift |
| Paired sockets | Ward bench at the vault. Inspect mismatched gems, adjust a small ward and try a new row. | Vault threshold and shortcut to the ring |

**No required tour.** A practiced player can go straight to the ring. Practice before assessment is free and reversible. To open the aqueduct from this side, pass the ring. To go home, use the lift at any time. Reaching an area and demonstrating a skill are separate records.

### A worked encounter

Start a moving mechanism with three bells. Touch each clapper. Sage demonstrates one iteration as the bead passes overhead. Let the player change `count` using the device, step through the motion or edit the spell.

```python
for i in range(count):
    cast("chime")
```

`cast` is a function supplied by the game. Each call requests one chime from the machine. It cannot grant items or access the world directly. The starter works with three. The mechanism then changes to two or four. A fixed three produces a missed chime or a spare spark that wakes a sleeping imp. Show the mismatch in the room before offering an explanation. A working spell unlocks an editable Echo preset. On a later rescue, the input counts moving cages instead of bells.

![The loop bench and its immediate bridge back to the trial.](../visual-references/ai-atlas/03-loop-workshop.png)

### What counts as failure

1. **Experiment or typo.** Stay at the bench. Show the exact line or the first unexpected effect. Keep the draft. A timeout or unavailable interpreter also stays local and records a technical issue.
2. **Formal trial.** The hero explicitly starts a test and commits a runnable answer. Observe its trace on a changed input. A valid but incorrect result causes the floor to rotate, then relocates the hero to the matching workshop. Offer a short fade under reduced motion. No manual walk of shame.
3. **Diagnosis.** Probe output length against the count, then the decision at equality. A wrong count goes to loops. A correct count with a bad boundary goes to branching. A mismatched gem classification goes to the ward bench. For multiple errors, fix the earliest demonstrated prerequisite first and retest. If evidence is ambiguous, run a single neutral probe before deciding.
4. **Return.** Preserve other clears, gear, draft, pulse timing and a safe trial checkpoint. A different short example swings a bridge straight back. Retest with a different valid input. Leave and explore, save or return to practice freely. A retry shows the original failed example alongside the new one in the book.
5. **Enemy hit, bad dodge or fall.** Restore the nearby checkpoint. A timed movement error cannot diagnose a Python mistake. Damage never retracts a learned spell.

After repeated misses offer an optional ghost demonstration and a slower mode. A repeat clear never duplicates loot. Replacement inputs must test the same concept and stay within previously taught limits.

## Traptrix | Proposed first major trial at level 10

[Vault concept image](../visual-references/ai-atlas/05-traptrix.png) · [Source fixtures](../../web/src/rpg/spells.py) · [Ward explanation](../../web/src/rpg/Ward.tsx)

**Art correction before production.** The concept image reverses the tested gem rule. Two matching gem states are safe, both dark or both lit. Exactly one lit is a trap. Give a safe slab a solid rim and a trap a split rim. Preserve the rule in art, audio, collision and the ward. Use fixed fixtures for the first encounter, including the original noisy readings. The model offers a prediction. The underlying trap layout stays fixed regardless of its answer.

| Beat | What the general does | What the player can do |
| --- | --- | --- |
| Read the swing | Drags the stolen bell across the room. Chain noise and a projected arc precede the impact. | Sprint to cover, dodge through the opening or interrupt the wind-up. Learn the cue before platforms break. |
| Break the chains | Calls a variable swarm to hold his shield. Two chain anchors are exposed. | Lure the swarm into a flooded patch, use Echo to disrupt the formation or reach the anchors on foot. |
| Cross the fault | Shatters the floor into three rows. A protected alcove offers the ward bench. | Submit a forecast at the bench, then move across the safe tiles. Dodge his final swing and ring the bell against him. |

The bench check is untimed. A wrong forecast brings the player to the bench with one reading to inspect. A failed jump retries the crossing. Keep earlier phases cleared within the encounter. Opening the pause menu, changing camera, reloading or falling through a moving seam cannot skip the forecast or replay a reward.

**Win.** Return the bell, notice the street has changed and find Sage's seal inside the visor. The player can revisit the well, follow Nia to Bellwood Road or rematch the general with a different layout. End the prototype here.
