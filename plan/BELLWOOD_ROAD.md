# Bellwood Road | Chapter design and implementation brief

**Proposed next release · 23 December 2026** · [Campaign](CAMPAIGN.md) · [Build order](BUILD_PLAN.md)

This chapter follows the five playable Emberfall encounters. It bridges the jump from printing a spell to working with arrays in [0.1](../volumes/Part0_Prerequisites_Tooling.md). These are new introductory exercises. Keep their evidence separate from completing the full Python for ML lesson.

## The cold open

At the inn, Nia brings you two bowls of stew. The second one is for somebody she can no longer remember. A pair of wet boots sits under his chair. Then the inn bell rings on its own. One boot disappears.

> **Nia** — “Please tell me there were two.”
>
> **Sage** — “Quick. Write down what’s left before it rings again.”

The player can inspect the boots, talk to Nia or leave for the road. Picking up the surviving boot reveals a caravan tag. Talking gives the same lead through the innkeeper. The moon wisp reveals a child's drawing under the table, a clue to a hidden wagon. It is also visible by inspecting the reflection in the stew. Missing the secret in Emberfall never blocks play.

**Release goal.** Give a first-time coder a reason to use lists, lookups, functions and conditions together. Give a returning coder a direct attempt at the caravan. Keep the whole road playable with local fixtures and a keyboard. Suggested visit length is 15–25 minutes, to be measured with players.

## Travel and controls

Use one illustrated scene at a time. A door, a lantern and a muddy trail are actual destinations. Focus or touch shows a name. Press Enter or tap to visit. Provide the same destinations as a text list. Put the current short objective under the place name. Keep the spellbook, sound control, Sage portrait and gold action button in their Emberfall positions. No timed decisions.

```text
Emberfall inn ── broken sign ── Bellwood camp ── the toll keeper ── Launchpad
       │              │              │                  │
       └─ old coast   └─ hollow tree └─ lantern shed     └─ rescued wagon
                           optional       practice          return case
```

The inn remains the place to change routes. The next unfinished story beat is always available there. Entering the toll fight early offers the same inputs and tests. An independent victory opens the launch house and leaves the roadside lessons available. Guide the player to a relevant practice scene after a failed attempt. Return with the player's draft intact for that session.

## Five encounters

### BR1 · The broken sign

> **Nia** — “The first arrow still points home. Which way did the last wagon go?”

Sage shows a list of destinations. Tapping a name lights its index. Number the first slot zero. Start with `print(stops[0])`. The first wagon turns back toward the inn. The player must speak the final destination, regardless of how many stops remain.

- **Try** · `["inn", "oak", "ford"]` gives `ford`. Then `["mill", "bridge"]` gives `bridge`. A single-stop case must work. This quest guarantees a nonempty list.
- **Sage** · “Counting from the front only works if you know how long the road is.” Then “In Python, −1 counts one place back from the end.” Offer `print(stops[-1])` as the worked spell. Accept `print(stops[len(stops) - 1])` too.
- **World change** · The sign swings toward camp. One old hoofprint appears on the road. An out-of-range index highlights the nonexistent position and keeps the list visible.

### BR2 · Names in the hollow tree

> **Sage** — “The bell took the names off the tags. The tree still remembers which symbol belongs to which traveler.”

Match a traveler to a tag with a dictionary. Start with `print(owners["fox"])`. Nia points to a different symbol on the second tag. The chalk name in the tree should change each time.

- **Try** · `owners = {"fox": "Nia", "owl": "Pip"}`. With `tag = "owl"`, print `Pip`. Swap the two owners and repeat. Also supply a new tag known to the dictionary. All required keys exist here.
- **Sage** · “Which part of this spell is stuck on the fox?” Then “The tag already holds a word.” Worked spell `print(owners[tag])`. A missing key in player code points to the available keys.
- **World change** · A rescued passenger adds a name to the camp register. Inspect a tag twice to find the optional carved name “Arin”.

### BR3 · Keep the lanterns burning

> **Nia** — “Some wagons have children asleep inside. Only wake the ones with failing lamps.”

The previous swarm loop counted imps. This loop visits actual lamp readings. Start by printing every reading. The player changes the loop body to call for oil only below the threshold.

```python
for light in lamps:
    if light < limit:
        print("oil")
```

- **Try** · With limit 3, readings `[1, 3, 2, 5]` require two calls. An empty list and `[3, 4]` require silence. Change the limit to 5 on a later case. Display each wagon and a live count of oil calls.
- **Sage** · “That lamp has exactly enough oil.” Then compare `<` and `<=`. A valid silent result moves the caravan. A crash or missing execution is a failed run.
- **World change** · The illuminated wagon shadows point to the toll keeper. A sound cue has a text equivalent. The player can step through the trace with motion disabled.

### BR4 · The keeper’s apprentice

> **Pip** — “I can hear your spell, but I need the answer in my hand. Can you give it back to me?”

Give Pip a reusable function. The editor supplies the header `def fare(passengers):`. A ticket costs two coins per passenger plus one for the wagon. Start with a body that prints the correct amount. The till stays empty because the caller received no value.

- **Try** · 0, 1 and 4 passengers cost 1, 3 and 9. Use an unseen nonnegative count. Require an integer return and reject a boolean masquerading as an integer. Accept equivalent arithmetic.
- **Sage** · Show the spoken number next to the empty hand. Then “Use return to give Pip the number.” Worked body `return 2 * passengers + 1`. Try changing a passenger count before submitting.
- **World change** · Pip can price a wagon without calling you back. A new spellbook page pairs the last two examples of printing and returning.

### BR5 · The toll keeper with two ledgers

A gatekeeper waves through one paid wagon twice. A phantom collector demands a second fare and the real passengers begin to vanish. Nia holds a list of arriving wagon tags and Pip holds the fares. Some tags repeat. A missing fare means the wagon needs the innkeeper’s help.

**First move.** Run a supplied total that charges every entry. The second copy of the same wagon darkens its lantern. Press rewind and follow the two coins. Before editing, Sage demonstrates `if tag not in seen` on two paper tokens and shows how `seen.add(tag)` records a paid wagon.

**Contract.** Supply `def toll(arrivals, fares):`. Return the integer sum of known fares, once per distinct arriving tag. Missing tags pay zero. Do not bill absent wagons. Input order may change. Names are strings, fares are nonnegative integers and each case uses a fresh scope.

| Arrivals | Fares | Expected | What it catches |
| --- | --- | ---: | --- |
| fox, owl, fox | fox 3, owl 9 | 12 | Charging twice |
| owl, owl, owl | owl 1, fox 5 | 1 | Summing the entire price book |
| mist, fox | fox 4 | 4 | Crashing on an unknown tag |
| None | fox 3 | 0 | Assuming at least one arrival |
| ash, mist, ash, oak | ash 0, oak 7 | 7 | Treating zero as missing or assuming fixed names |

Shuffle and rename the fixtures in tests, then include a new mixed convoy. Verify the visible running total when a trace is available. Judge correct alternatives by their return value across cases. An optional route can build the same function with blocks and view the emitted source.

<details>
<summary>Reference spell and escalation</summary>

```python
def toll(arrivals, fares):
    seen = set()
    total = 0
    for tag in arrivals:
        if tag in fares and tag not in seen:
            total += fares[tag]
            seen.add(tag)
    return total
```

1. Point to the first duplicate charge or the first missing tag.
2. Walk through a two-tag ledger and let the player mark a paid wagon.
3. Show the worked spell. Keep the rescue reward and put a new case in optional practice.

The empty ledger is valid. On failure restore the wagon before the disputed charge. On success clear the phantom, seat Pip beside Nia and unlock the launch house. Replaying cannot duplicate companions or rewards.

</details>

## The return and the secret

**Return visit** · The village bakery pays once per delivery, even when the same wagon returns. Sum every known fare this time. The first and last fixtures alone are insufficient, so include a repeated positive fare. For fox, owl, fox at 3 and 9, the total becomes 15. The old answer of 12 fails for an understandable reason. Offer the return later or immediately on request. Only record delayed independent success when the relevant conditions are actually met.

**Secret** · Match the drawing under the table to the carved name in the tree. A spectral wagon appears at camp. Inside is a second passenger ledger with a torn corner. It unlocks a conversation with Nia and a cosmetic paper lantern. The story route supplies all evidence needed to finish the campaign.

## Implementation and acceptance

| Work | Existing code to extend | Exit test |
| --- | --- | --- |
| Travel and save | [Adventure](../web/src/rpg/Adventure.tsx), [quests](../web/src/rpg/quests.ts) | Import every old clear count from 0 through 5, preserve wisp and sound, offer the road to current finishers and keep the coast accessible. |
| Fixtures and checks | [Spell runner](../web/src/rpg/spells.py), [worker](../web/src/rpg/spell.worker.ts) | Add separate output and return-value checks. Cover all fixtures above, wrong boundary, duplicate, empty list, syntax error, index error, missing key, no return and worker restart. |
| Language support | [Magic](../web/src/rpg/magic.ts), [spell tests](../web/tools/test_spells.py) | The existing subset does not yet support these quests. Add only the required per-quest constructs, bounded collections, indexing, arithmetic, membership, one fixed-signature function and a reviewed set operation. Retain execution limits. No arbitrary imports, attribute access or unbounded calls. |
| Art and feedback | [Scene](../web/src/rpg/Scene.tsx), [battle styles](../web/src/rpg/emberfall.css) | Inn, road and camp backgrounds, Nia and Pip portraits, distinct wagon tags, phantom collector, paid and unpaid lantern states. Reuse existing hero, Sage, wisp, speech and audio controls. Make every state legible without color or sound. |
| Regression | [Web guide](../web/README.md) | Play from a clean profile and a completed Emberfall save at 360 px and desktop width. Test keyboard, touch, motion reduction, a failed cast, reload at camp, expert rescue, secret, return, older route and full replay. |

**First merge target** · Inn, signpost and BR1 with the saved route choice and index-error feedback. Ship the remaining road encounters behind that working loop. Keep the existing end screen as a fallback until the inn can safely resume an older save.
