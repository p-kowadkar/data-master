# AI Atlas | A living world and its Sage

**22 December 2026.** This is the mission design companion to the [master plan](MASTER_PLAN.md). In the playable RPG, Sage is an authored character who responds to specific outcomes. The automated research and publishing service described below is planned.

## The first ten minutes

> A lesser demon! Quick, cast **demon destructo** to save the village!

1. Sage gives you a working spell. Cast it unchanged and the demon gets singed eyebrows. Change its words to banish the demon.
2. A second imp changes its weakness. A quoted word succeeds once. A variable adapts to the next disguise.
3. A bell calls a swarm. A loop casts one spark per imp as the waves change size. A hidden passage opens.
4. The stairs burn at 5 or hotter. Sage's spell misses the boundary. Change the condition to reach the vault.
5. General Traptrix lays paired gems across a bridge. Train a ward from four examples. Inspect which pair it got wrong, then change the network and train again. Cross the bridge with its predictions. At the inn, the spellbook keeps every learned skill.

Write future encounters around a character in trouble, a skill Sage can demonstrate, a move the player can change, a consequence they can see, and a later twist that tests the same skill. Keep explanations short while a fight is in progress.

## After Emberfall

The next planned chapter is [Bellwood Road](BELLWOOD_ROAD.md). Its inn, road, camp, phantom toll keeper and changed return case establish how the player travels between encounters. The [full campaign](CAMPAIGN.md) carries the same loop into all fourteen regions. The existing coastal route remains directly accessible from the spellbook.

## The coastal expedition

> At dusk you find four signal towers and a lighthouse that can hear only one. A little boat circles just beyond the fog. The Sage offers you its last working chart. Someone has crossed out a line of mathematics.

1. **Follow your curiosity.** Trace the signal, turn a dial or inspect the chart. All three lead to the same real attention calculation. The first action should change something on screen within seconds.
2. **Experiment.** Vary the key width and inspect how scores and weights change on sample inputs. In one of the current trial's examples a tower gets about 99.9% of the weight before scaling and 76.8% after. A concentrated distribution can be correct. The puzzle asks what keeps the scale of the scores stable as width changes.
3. **Ask for a clue.** The Sage can show a contrasting example, draw the dot products, or open the relevant passage of the [Attention volume](../volumes/Part4_Transformer_Architecture.md). Let the player decide how far to descend through L1 to L5.
4. **Repair the lighthouse.** Execute the player's rule against unfamiliar inputs. Show where the signals went and which case failed. On success the boat reaches shore, the road opens, and a submerged chamber hints at multi-head attention.
5. **Leave a question behind.** On the way out, the player sees two beams from the same tower pointing in different directions. That mystery is the invitation to return.

The long campaign follows a civilization rebuilding its own intelligence. Vectors become instruments, networks become machines, agents become crews. The final expedition asks the player to build a system that can solve an unfamiliar problem, demonstrate where it fails, and leave a working version for another explorer.

## One world for eight ways to play

Players can change activities mid-mission. The same harbor, underlying rules and saved state support each of these experiences.

| If the player wants to… | Give them something to do | What they leave with |
| --- | --- | --- |
| Explore | Follow a lighthouse beam into a hidden chamber | A shortcut and a question about multiple heads |
| Build | Wire a working scout, reviewer and dispatcher in the Workshop | A reusable design and, later, exportable Python with tests |
| Take on a boss | Keep a ferry service running through a sequence of failures | A replay showing which decisions saved the crossing |
| Investigate | Trace a bad departure back to yesterday's notice | The first faulty step and a fix |
| Research | Reproduce a paper's result on a small example, then change an assumption | A notebook with the claim's limits |
| Compete | Beat a friend's time or call budget under the same rules | A shareable challenge and comparable results |
| Collaborate | Combine the navigator's chart with the archivist's weather report | A joint rescue, with a solo path to retrieve both clues |
| Collect | Recover a lost paper, instrument or field note | A cited relic that opens a new experiment |

The **World** holds the places and their secrets. The **Workshop** lets you build and break systems. The **Library** keeps the volumes, papers, five depths and search open at all times. The **Arena** hosts optional challenges. The **Journal** remembers discoveries, progress, hints and saved experiments. A returning visitor can jump straight to a reference or a five-minute expedition.

Start in the current browser app with procedural SVG and local saves. Later, package offline expeditions for an installable web app, use touch controls for short mobile missions, and consider a desktop companion for local models. Try asynchronous crew play and guild expeditions before considering a persistent multiplayer server. Every core discovery remains reachable solo.

## The Sage

The Sage has two jobs. In the game it remembers discoveries on the player's device and gives clues from reviewed material. Behind the scenes it helps the authors expand the world. The first job should work from a downloaded mission pack even when the second is unavailable.

### What an explorer sees

- **Ask for a hint.** First show an observation, then offer a counterexample, then open the source. Keep a worked solution available. After seeing it, earn independent mastery on a fresh case.
- **Challenge the Sage.** Occasionally the Sage brings a disputed field note clearly marked as a hypothesis. Prove it wrong with an executable counterexample. The Journal records the corrected rule and your evidence.
- **Follow a rumor.** A reviewed development in the field opens a temporary research expedition. Keep the mission in the archive afterward so nobody has to log in on a deadline.
- **Teach an apprentice.** Give an apprentice a rule. Watch it use that rule on an unseen case. When it fails, revise the rule together. A player who can teach an agent to recover from a mistake has a good reason to revisit the evidence.

### How the world grows

Treat these as responsibilities in one scheduled authoring workflow. Begin with one provider and ordinary code for routing. Add a second model when comparison uncovers useful disagreements.

| Job | Input and action | Output |
| --- | --- | --- |
| Scout | Use [Firecrawl](https://docs.firecrawl.dev/features/crawl) on approved public documentation, papers and release notes. Use [change tracking](https://docs.firecrawl.dev/features/change-tracking) to compare repeat visits. | URL, date, revision, changed passage and relevant concept IDs |
| Librarian | Compare the change with the current volumes and prior sources. Flag conflicts, retractions, version boundaries and unsupported claims. | A short evidence record or a request for review |
| Designer | Ask an OpenAI or Anthropic model for a mission proposal using approved mechanics. | Structured draft with a goal, clues, constraints, misconception and proposed world change |
| Critic | Look for ambiguity, an answer leak, an equivalent old mission or a shortcut that avoids the skill. | Concrete failing examples or questions for the author |
| Verifier | Run the trusted simulator or reference solution. Test known errors, boundary cases, solvability and alternate valid strategies. | Reproducible results, a difficulty estimate and a novelty check |
| Editor | Review new facts, mission families and new executable code. Release approved packs with their source versions. | A versioned expedition, a visible change history and a rollback point |

**Example.** A framework changes how interrupted work resumes. The Scout notices a documentation change. The Librarian records which releases it applies to. The Designer proposes a harbor where resuming a dispatch might issue two tickets. The Verifier replays an interruption and requires exactly one ticket. Once reviewed, the new expedition appears at the harbor. An old save keeps its original rules.

Use [OpenAI structured outputs](https://developers.openai.com/api/docs/guides/structured-outputs) or [Claude structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs) for the same small draft format. A valid shape still needs factual review. Provider disagreement sends a claim back to the evidence. The simulation decides whether a repair works. Open-ended reflections can receive feedback without controlling unlocks.

Keep source text separate from instructions. The crawler gets no publishing rights. Follow [agent workflow safety guidance](https://developers.openai.com/api/docs/guides/agent-builder-safety) and pass only the required fields between stages. Keep credentials in the authoring environment. Never run code copied from a page or generated draft automatically. Generated variants select parameters for reviewed functions. Limit pages, model calls and spending per batch. A failed or over-budget batch leaves the last good pack in place.

By default, keep learner code, notes and history local. Players can explicitly share a sanitized replay. With consent, aggregate which cases led to delayed success, confusion or repeated hints. Use those signals to prioritize new examples. This grows the curriculum and adapts practice without changing model weights. [Self-supervised learning](https://ai.meta.com/blog/self-supervised-learning-the-dark-matter-of-intelligence/) is a separate training technique. Turn that distinction into a mission where the player masks part of a signal and learns to predict it.

## Fresh challenges that are worth playing twice

Keep the geography and physics familiar. Vary the information the player can see, the fault, available tools, competing objectives, resource budget and dependencies. A color, name or random seed alone earns no novelty credit.

- **Personal expeditions.** Pick a skill due for practice, then a different decision that exercises it. Avoid previously seen cases and near-duplicates using local history. Prefer a different action, such as diagnosing bad scaling after previously implementing it. The player can always request an exact replay.
- **First discoveries.** For a future online mode, reserve each validated challenge once across the whole community. Compare the actual decision structure and outcomes after removing cosmetic changes and equivalent relabelings. Use a shared registry with an atomic uniqueness check. If the supply runs out, offer a different expedition or a clearly labeled replay. A finite pack cannot promise infinite unique puzzles. Offline saves cannot coordinate a worldwide guarantee.
- **Crew expeditions.** Friends experience the same storm with different evidence. One can see sailing times, another can verify dates. Give each a meaningful action. A solo player can earn both views.
- **Arena and replays.** Intentionally share an identical case for fair comparison. Save the pack version, rules, seed, resolved inputs and permitted actions. Keep the exact snapshot when a generator changes. Sharing a challenge should reveal neither the answer nor the player's private work.

### A playable experiment | The Last Ferry, second crossing

A proposed sequel to [A.4](../volumes/AppendixA_Agent_Layer.md#a4-multi-agent-orchestration). This variant adds scout assignments and a seven-tick deadline. The original eight-tick lesson stays intact.

> The Sage whispers, "I remember the fastest crew from yesterday." The ferryman shakes his head. "Read today's warning first."

Three scouts leave together. Assign a different scout to each pier. Wait for all three reports. Exactly one of the two piers named in the warning will return a stale report. Send its original scout back once, at the same cost. Final verification takes one tick. You have four calls and seven ticks. Choose a dispatch that works **whichever report is stale**.

| Pier | Scout A | Scout B | Scout C |
| --- | ---: | ---: | ---: |
| North | 2 | 3 | 3 |
| East | 4 | 2 | 4 |
| West | 4 | 2 | 4 |

1. A warning names **North and East**. Place your three scouts.
2. Tomorrow you return to the same harbor. The warning now names **North and West**. Do you still trust yesterday's dispatch?

<details>
<summary>Open the logbook after trying both crossings</summary>

List scouts in North, East, West order. The first day only **ABC** works. The slow West crossing takes four ticks but cannot need a retry. Either possible retry costs two ticks, then verification costs one. The second day only **ACB** works. Keeping yesterday's order risks a four-tick retry at West, for nine ticks total. The key is which slow work can happen twice.

To make this cooperative, give one player the table and another the warning. To make it a boss encounter, ask the player to write a policy that handles unfamiliar tables and holds dispatch when no safe assignment exists.

</details>

### What the experiment actually yields

Each of nine travel times can be 2, 3 or 4 ticks. Each board has three possible warning pairs and six possible dispatches. Exhaustive enumeration gives **59,049** board and warning combinations. **9,666** are impossible under the deadline. **14,436** have exactly one safe dispatch. Those collapse to **348** distinct ordered sets of six worst-case finish times. Even those can include equivalent puzzles after renaming scouts. On **378** boards, changing only the warning produces two different uniquely safe dispatches. These make good return visits.

For a single-answer puzzle, admit only the uniquely safe cases. For a sandbox, accept every valid schedule. For a rescue mission, teach the player to recognize an impossible deadline and negotiate another boat. Each is a different objective.

<details>
<summary>Reproduce the counts with standard Python</summary>

```python
from collections import Counter
from itertools import combinations, permutations, product

orders = list(permutations(range(3)))  # scout for North, East, West
counts, profiles = Counter(), set()
twins = 0
for board in product((2, 3, 4), repeat=9):
    winners = set()
    for pair in combinations(range(3), 2):
        times = []
        for order in orders:
            d = [board[3*p + scout] for p, scout in enumerate(order)]
            times.append(max(d) + max(d[p] for p in pair) + 1)
        safe = [i for i, time in enumerate(times) if time <= 7]
        counts[len(safe)] += 1
        if len(safe) == 1:
            winners.add(safe[0])
            profiles.add(tuple(times))
    twins += len(winners) >= 2

print(sum(counts.values()), counts[0], counts[1], len(profiles), twins)
```

Expected output is `59049 9666 14436 348 378`.

</details>

## How the world remembers

A saved repair changes what the player sees next time. The lighthouse beam stays lit, restored rail lines offer shortcuts, and an operating city can show the player's own dispatcher handling traffic. Derive each change from a completed action and apply it once. Let players temporarily rewind the old failure in the Museum without losing a road or undoing their progress.

**The apprentice and the Sage.** The apprentice is the player's [companion](MASTER_PLAN.md#your-companion). Every working module you teach it is available for inspection in the Workshop. The Sage offers sources and optional hints. When the apprentice repeats a false claim from a disputed note, the player can trace it to the evidence, teach a correction and test whether it generalizes.

**The Great Context Collapse.** Preserve a working baseline, then give each agent a tenth of its original context budget. For example, a mission with a 10,000-token input allowance now has 1,000 tokens including tool results. Publish the counting rule and the same evidence requirements before play.

| Role | What changes | What must still hold |
| --- | --- | --- |
| Archivist | Summarize ten reports | Preserve every closure and its date |
| Navigator | Retrieve just the relevant notices | Cite the correct source for each route |
| Dispatcher | Split work between specialists | Respect each agent's limit and the total call budget |
| Inspector | Try a missing source and a conflicting update | Hold dispatch until the conflict is resolved |

A solo player can swap roles. Crews can work asynchronously against one incident snapshot. After the event, archive the rules and examples, keep earned repairs and offer a replay with a new bottleneck. The [boss roster](MASTER_PLAN.md#boss-encounters) provides related standalone tests.

## A world shaped by its players

- **Messages in bottles.** After a discovery, leave an optional clue, a failed trace or a challenge for a friend. Preview exactly what is shared. A recipient can play the incident before opening your explanation.
- **Restoration projects.** A guild rebuilds a lost observatory. Builders design its retrieval engine, detectives find wrong citations, researchers reproduce claims and explorers recover missing sources. Each piece must pass its own checks. A solo expedition can recover the same observatory over several sessions.
- **The museum of mistakes.** Turn a memorable failure into an interactive exhibit. Visitors can rewind to the first bad decision, change one thing and compare outcomes. A local exhibit stays private until its creator chooses to share it.
- **Become the Sage.** In the [final expedition](MASTER_PLAN.md#the-final-expedition--become-the-sage) the player builds a personal Sage, then uses it to design a challenge, supply a working solution and show how a tempting wrong solution fails. Apply the same editorial process to community submissions. Credit the author on accepted expeditions.

## Working with Claude on the volumes

Keep reviewed `volumes/Part*.md` and `volumes/AppendixA_*.md` as the learning source. Derive PDFs from the reviewed text where possible. For an independently authored PDF, record its edition and reconcile the relevant claims before importing. Keep mission drafts separate so a new edition cannot silently change an active game.

For each concept, start with its [quest row](CAMPAIGN.md). Ask Claude or another author to fill in this brief. One good brief can serve several playstyles.

**Handoff to an author**

> Use the selected source lesson and its quest row. Write a short opening in the voice of a named character who needs help. Give Sage one example the player can immediately change. Describe what appears on the screen for a useful mistake and for a correct move. Include starting inputs, a worked solution, an alternative solution, a failing shortcut, edge cases and a return case where the original tactic fails. Mark every new claim for review and include source locations. Keep optional theory, derivations, dependency versions and the complete implementation in the five-depth lesson. List any missing prerequisites and a small practice scene for each.

Store the draft with its lesson ID and source revision. Review text, references and executable examples before updating a volume or PDF. Record the tested fixtures and named reviewer when the quest ships. The published pack keeps its own version, so a revised volume can coexist with older saves.

| Field | What the author supplies |
| --- | --- |
| Identity | Stable node ID, source revision, prerequisites, evidence links and date checked |
| Discovery | Something visible the player can change before reading, plus a hidden consequence |
| Skill | The exact behavior the learner should demonstrate and one plausible misconception |
| Mission | Initial state, allowed actions, constraints, success and failure conditions |
| Variation | What stays true, what can vary and two scenarios that require different decisions |
| Proof | A trusted reference or simulator ID, positive and negative examples, edge cases and acceptable alternatives |
| Help | Three progressively clearer clues, an accessible text equivalent, a worked solution and L1 to L5 links |
| Return | A delayed challenge in a different setting, a world change and an optional artifact to keep |

Use the [mechanics research](GAME_MECHANICS_RESEARCH.md) for patrol scheduling and the [content index](CONTENT_INDEX.md) for coverage. Revisit the same skill with a changed decision. [Research on varied retrieval](https://pubmed.ncbi.nlm.nih.gov/29265856/) motivates this choice. Test it in Atlas. Leave cleared roads open and make review voluntary.

### Worked brief for authors

**4.4 Attention, return mission.** A technician copied a patch that divides scores by the number of towers. It happens to work on an example with four tokens and a key width of sixteen. The player sees the old trace and must predict which change breaks it. Vary token count and width independently, then have them repair the rule.

- Use reviewed Q, K and V fixtures with distinct values and a nontrivial score distribution. Expose a table of weights alongside the beam display.
- Start at `(n, d_k) = (4, 16)`. Try `(3, 16)` and `(4, 9)`, then draw a held-out case. Compare the output with the trusted scaled attention reference. Accept equivalent implementations.
- Deliberately test raw scores, a constant divisor of four, division by token count and division by key width. Check that each fails on at least one intended case before admitting the exercise.
- Offer three clues in sequence. Compare two traces at the same width. Inspect the spread of the dot products. Open the variance derivation in L3. A worked solution stays available and the next independent attempt uses a different case.
- Let an explorer follow the signal or a builder repair the function directly. Keep a voluntary Journal prediction, the resulting evidence and a clue to the hidden chamber. Do not infer a player's reasoning from which pages they opened.

Use the [build checkpoints](BUILD_PLAN.md) to promote a brief to a playable mission. Reading and retries stay open. The [Journal criteria](MASTER_PLAN.md#what-players-remember-and-keep) separate discovery, application and delayed mastery.
