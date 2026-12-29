# AI Atlas | Master plan

For the native 3D game, use [The Awakening](awakening/README.md). This document preserves the browser campaign, its design rationale and source material for adaptation.

**23 December 2026 · Product direction for the game, curriculum and Sage**

[Playstyles](#eight-ways-into-the-same-adventure) · [Campaign](#campaign-and-curriculum) · [Companion](#your-companion) · [Bosses](#boss-encounters) · [World events](#shared-world-events) · [Mastery](#what-players-remember-and-keep) · [Sage](#a-world-that-keeps-learning) · [Final expedition](#the-final-expedition--become-the-sage)

A lesser demon blocks the road to Emberfall. Sage shows you how a wand speaks. Change the words inside `print("spark")` and cast the village’s banishing spell. The next imp changes its weakness every turn. By the time you reach General Traptrix, your party needs a neural network to find safe stones on a mined bridge.

This is the playable opening. **The encounter gives the lesson a purpose.** Sage demonstrates one move, the player tries it, and the creature or environment responds. A later encounter changes the situation so the player has to adapt.

By the last expedition, you can build the intelligence that has guided you through this world.

## Where to start

| Question | Current document |
| --- | --- |
| How does the game play now, and where is it going? | [Browser design](GAME_DESIGN.md) and [native direction](awakening/README.md) |
| What are we making, and why? | This plan |
| What happens from the first village to the final bell? | [Four acts and the complete quest catalogue](CAMPAIGN.md) |
| What exactly should we build after Emberfall? | [Bellwood Road](BELLWOOD_ROAD.md) |
| What works today, what comes next, and how do we test it? | [Build plan](BUILD_PLAN.md) |
| How does a mission play, and how does the Sage produce new ones? | [Living World and Sage](LIVING_WORLD_AND_SAGE.md) |
| Which subjects exist at each depth? | [Content index](CONTENT_INDEX.md) |
| How should a fresh Claude or Codex session begin? | [Working handoff](KICKOFF_PROMPT.md) |

**Current baseline.** AI Atlas is an open-source browser RPG with an end-to-end solo story. Emberfall and Bellwood Road use executable Python, and the [campaign](CAMPAIGN.md) gives all 115 lessons an encounter and a Library entry. Learner studies, more detailed instruments, live Sage authoring and multiplayer are future stages.

**First decision to test.** Can a new player cast a spell without coaching, adapt it when an enemy changes, and explain a later victory in their own words? Test that before expanding to all 115 concepts.

## What the player does

**Meet someone in trouble → learn one move from Sage → try it → see what happened → adapt the move → change the world.**

The default experience is a solo, story-led role-playing game. Aim for the feeling of a shared world through recurring characters, settlements, party roles and discoveries. Let multiplayer grow from specific encounters where two people bring different information. Keep the whole story finishable alone.

### What makes an encounter feel like Emberfall

1. **Start in the scene.** Show who needs help and what will happen if nothing changes. Give the first action a useful default. A player who immediately casts the starter spell should learn something.
2. **Teach through the companion.** Sage gets one observation and one small example before control returns. Nia cares about the person at risk. The apprentice makes plausible mistakes the player can spot. Put extra theory behind a deliberate question.
3. **Make the rule visible.** The uttered string appears over the hero. The number of imps matches the input. A bridge scan comes from the trained ward. A wrong answer changes the scene in a way that distinguishes a bad decision from a typo or a runtime failure.
4. **Build to a boss.** Give players safe practice with each component. A boss changes one important assumption, combines familiar skills and leaves time to inspect the first failure. The early Traptrix fight is a guided glimpse ahead. Players learn to implement its parts later.
5. **Let the win matter.** Return a passenger to the inn, uncover an entrance or teach the apprentice a usable skill. Summarize the lesson in one sentence. Offer a changed return encounter later. Let readers open the full volume immediately.
6. **Protect the moment.** Use one primary action, a visible target, Sage’s portrait and a compact editor or instrument. The map, quests, inventory, optional readings and social tools stay within the spellbook or at camp. Preserve the player's work when opening them.

### How a session feels

| Visit | Example | Stopping point |
| --- | --- | --- |
| One encounter | A traveler needs a spell that handles a new tag | The sign turns and the next camp is visible |
| One outing | Follow a rumor, learn two related moves and find a shortcut | The new location becomes a safe return point |
| One dungeon | Investigate clues, challenge a boss, try another approach and rescue the party | A place changes permanently and a skill joins the spellbook |
| A later visit | The same characters need a rule adapted to different constraints | Save a comparison, unlock a secret or suggest the next skill |

### The rules for play

- A short visit can mean following a clue, checking a formula or trying a new input. A longer session can mean reproducing a paper, optimizing a design or cooperating on a city.
- Give players something to try before asking them to read. A working line of Python makes a good first spell. Use visual controls for experiments like training a ward, and let players inspect the inputs and consequences.
- A failed attempt reveals useful evidence. Let players rewind, alter one decision and compare outcomes. Every hint, reference, solution and retry stays available.
- Earn progress by making something work. A route can require a verified repair while its source material remains searchable. A returning expert can demonstrate competence immediately.
- Progress changes the map. Restoring power grows a forest, repairing retrieval connects a railway, and reliable agents keep a city running. A visit after a long absence begins from the world the player left.

### Eight ways into the same adventure

There are no permanent classes. The harbor incident can start as an exploration, become a detective story and end as a build. Each activity produces evidence the other activities can use.

| Playstyle | Example | What counts as progress |
| --- | --- | --- |
| Explorer | Follow a beam into the hidden multi-head chamber | Discover a mechanism and predict what a control will do |
| Builder | Assemble a retrieval engine or a dispatch crew | A working artifact with reproducible tests |
| Challenger | Defeat a boss under a changing resource budget | Successful recovery on unfamiliar scenarios |
| Detective | Trace an unsupported departure to its first bad report | A diagnosis and a repair that prevents recurrence |
| Researcher | Reproduce a paper's result, then vary an assumption | A notebook of evidence and limitations |
| Competitor | Beat a friend's call budget on an identical case | A comparable result under shared rules |
| Collaborator | Combine the navigator's chart and the archivist's dated warning | A joint rescue with a meaningful role for each contributor |
| Collector | Recover a paper, instrument or field note | A cited relic that opens an experiment or reveals a clue |

### Four layers and five places

The product has four layers. The **World** provides exploration and consequences. The **Academy** holds reviewed explanations and evidence. The **Workshop** runs simulations and experiments. The **Sage** offers guidance and helps the authors maintain the content.

The player navigates five places. The **World** hosts the campaign, the **Workshop** is the sandbox, and the **Library** opens the Academy at any depth. The **Arena** offers optional bosses, shared challenges and comparisons. The **Journal** holds maps, evidence of mastery, discoveries, replays and a portfolio. The Sage can be summoned in context. A quick reference visit should take one search, even halfway through a mission.

## Campaign and curriculum

[The Second Bell](CAMPAIGN.md) is the story. The player follows Nia’s missing brother through a world where an enchanted bell erases voices. In the finale the player equips an apprentice with rules for evidence, recovery and reviewing corrections. [Bellwood Road](BELLWOOD_ROAD.md) fills the beginner gap before array programming.

| Act | Regions in travel order | Full lesson designs | What changes |
| --- | --- | ---: | --- |
| I · The bell that forgot | Launchpad, Mathematical Isles, Machine Learning Lands, Neural Territories | 31 | Find the road, end a false winter and discover how Traptrix’s ward learned |
| II · The drowned archive | Transformer Empire, Language Modeling Reach, Alignment Frontier | 30 | Carry an intact message into the capital and change how the court rewards its herald |
| III · The city of borrowed voices | Inference and Serving Coast, Efficiency Expanse, Knowledge Retrieval Basin, Multimodal Expanse | 31 | Give forgotten witnesses a way to be heard and teach the apprentice to find and use evidence |
| IV · The second bell | Evaluation Province, Agent Kingdoms, Frontier Isles | 23 | Hear the witnesses, coordinate the ferry, recover the last page and become the Sage |

The proposed split is **61 story quests and 54 optional quests** drawn from 115 full lessons. Emberfall, the beginner road, return cases, secret encounters and the final capstone are outside that count. Each primary quest has a named scenario, action and win check. The source ID provides a stable link despite differences between the parser’s territory labels and in-game names. Counts describe authored designs. Use the [build plan](BUILD_PLAN.md) to see what is playable.

Offer routes for AI engineers, researchers and data scientists through the same world. An engineer can follow the signal boxes into tool reliability. A researcher can chase a disputed result from the press to the Frontier. A data scientist can follow the winter rescue into model evaluation. Suggest the missing preparation before a detour, allow a direct challenge and preserve the way back.

Appendix B supplies the glossary everywhere. Hidden chambers reuse existing material until a dedicated node is authored. Multi-head attention is covered inside 4.4 L4. Its index entry 4.5 remains a nested topic. The full map layout is a later design decision.

### Agent Kingdoms and the Workshop

Turn Pranav's LLM Day NYC talk into a campaign about choosing among [twelve orchestration patterns](../volumes/AppendixA_Agent_Layer.md#a4-multi-agent-orchestration). Start with one scout. Measure the failure, choose a pattern and replay the same incident. A simple program that reliably solves the problem earns full credit. Later incidents combine misleading evidence, outages, a limited context window and an inference budget.

In the [framework workshops](../volumes/AppendixA_Agent_Layer.md#a5-agent-frameworks), rebuild a successful design in a different stack. Use LangChain for delegation, LangGraph for state and recovery, CrewAI for roles and flows, Pydantic AI for typed reports, and NVIDIA NOOA for object composition. Give a NOCA scout an isolated mock departures board to read. Compare tool use and latency with the NeMo Agent Toolkit. Explore MCP for tools and A2A for remote delegation when a port is run independently. Preserve a small offline simulation for each case. Live SDK labs are optional extensions with their own versioned tests.

### The party, gear and secrets

- **Sage** is the teacher. Keep Sage fallible in marked investigations where a player can challenge a hypothesis. The player can always ask for a worked example.
- **Nia and Pip** are proposed party members. Nia carries maps and testimony. Pip tries the player's new spells on fresh inputs. Camp conversations change after a rescue. These characters give voice to evidence the player can inspect.
- **Moon wisp** is a discoverable cosmetic companion in Emberfall. Later it can point toward hidden scenes. Always provide a second route to essential clues.
- **Gear** changes what the player can inspect or build. The silver bell replays a turn, the visor shows hidden signals and a portable scribe runs a small local experiment. Retain old capabilities when changing looks. Give each new instrument a safe practice case.
- **Rewards** favor tools, travel, personal keepsakes and new dialogue. A clear grants the lasting world change once. A repeat can reveal a new clue without paying the same reward twice. Hints cost nothing and a failure never consumes a scarce resource.

### Your companion

The Workshop’s playable apprentice uses code the player verified in seven lessons. It connects source selection, timely evidence, dispatch recovery, memory, scouting, independent evaluation and tool limits. The rescue rehearsal and its standalone Python export use local fixtures. Connectors for hosted models fit behind those same interfaces in a future service.

Your apprentice begins with a notebook and a habit of making plausible mistakes. Teach it by building capabilities in the Workshop. Each upgrade has an observable test and a way to inspect or undo it.

| Learn | Unlock | Show that it works |
| --- | --- | --- |
| Embeddings and similarity | Semantic search | Recover an item from a paraphrased clue |
| Retrieval and grounding | Consult the Library | Cite a supporting passage and abstain when it is missing |
| Tool calling | Operate an instrument | Select a permitted tool, validate input and handle failure |
| Memory | Recall a past expedition | Recall a relevant clue, update it and honor deletion |
| Orchestration | Lead a crew | Delegate, recover from a stale report and stop within budget |
| Evaluation | Check its own work | Detect a planted error using an independent check |

Players can inspect the rules, swap components and challenge the apprentice on new examples. The apprentice is the player's creation. The Sage remains the world's guide and editor. Their roles converge in the final project.

### Boss encounters

Each major encounter exposes a failure that ordinary play has prepared the player to investigate. The Arena accepts different valid repairs. A win needs evidence from a fresh run.

| Boss | Failure | Proof of victory |
| --- | --- | --- |
| Traptrix · playable | A simple classifier misses the paired-gem pattern | Pass four new pairs and cross the three-row bridge |
| The toll keeper · proposed | A loop bills the same passenger twice | Price several changed convoys, including missing tags and an empty arrival list |
| The Vanishing Giant | Gradients fade through deep layers | Recover usable gradients and improve the held-out task under the same budget |
| The Infinite Labyrinth | Agents repeatedly delegate to one another | Terminate cyclic cases safely while completing legitimate work |
| The Knowledge Thief | A new task erases earlier performance | Meet the published targets on old and new tasks |
| The False Prophet | Confident claims lack support | Ground answers and decline unsupported requests |
| The Silent Collapse | Representations lose useful distinctions | Recover separation on unseen examples while retaining meaningful similarity |
| The Eternal Winter | Input distributions shift | Detect the shift and recover performance on a future slice |
| The Memory Devourer | Context and KV cache exhaust memory | Fit a workload in memory without breaking output checks |
| The Thousand Voices | Crews boast of runs that do not hold up every time | Count only what passes on every run, then weigh accuracy against cost |

### Shared world events

**The Great Context Collapse** reduces the usable context budget of participating agents to 10% of normal. The city still needs reliable answers. One player compresses notices, another retrieves just enough evidence, and a third changes how agents delegate. Each receives a different incident. Check evidence quality and resource use against a common baseline. The city lights return district by district. Archive the event for late arrivals.

Guilds can build an intelligent city together, from data storage and recommendations to forecasts, agents, evaluation and monitoring. Each contribution must work alone and pass an integration test. Give solo players a sequence of jobs that produces the same restoration. Begin with shareable replays, clues in bottles and asynchronous cooperation. Consider live multiplayer only after observing a specific need for simultaneous play.

## What players remember and keep

| Journal entry | Evidence |
| --- | --- |
| Discovered | Located a mechanism or clue |
| Understood | Predicted or explained a consequence |
| Applied | Used it to solve a case |
| Engineered | Implemented, debugged and tested a solution |
| Mastered | Applied the idea independently in a new setting after a delay |

Use optional spaced patrols. An embedding journey might start with navigation, return through a recommender, surface in a retrieval incident, then reappear as a production debugging problem. Once multiple skills have playable trials, evaluate FSRS for timing. Use readiness estimates to suggest suitable challenges. A prerequisite inferred from later work can guide suggestions but needs its own evidence for mastery.

The **Museum of Mistakes** preserves a player's chosen failures as rewindable exhibits. A **Journal** entry can become a portfolio artifact with its test cases, explanation, limitations, source revisions and an export of the working design. Give players share previews and local deletion. Keep relics, seals and a shareable map as rewards. Avoid energy gates, lost progress, mandatory streaks, public ranking by default and XP for time spent.

## A world that keeps learning

The [Sage design](LIVING_WORLD_AND_SAGE.md#the-sage) separates a locally available guide from an editorial workflow. Firecrawl can monitor approved public sources. OpenAI or Anthropic models can draft and critique changes. Evaluate LangGraph if the workflow needs resumable review. A trusted simulator checks missions, and an editor approves new claims and mechanics before release. The game continues with the last approved pack when research services are unavailable.

The Sage can offer a clearly labeled hypothesis. Find a counterexample, compare it with primary evidence and earn a correction in your Journal. Reviewed findings can open new chambers or expeditions. The corpus evolves without model training. Learning from masked signals is a separate playable experiment in Part 10.

**Freshness means a new decision.** Personal missions rotate faults, constraints and available evidence. Exact replays and equal-condition Arena challenges stay available. An optional connected mode can reserve a case once across players while verified inventory lasts. Local saves cannot promise worldwide exclusivity. See the [worked ferry experiment](LIVING_WORLD_AND_SAGE.md#a-playable-experiment--the-last-ferry-second-crossing) for a test of meaningful variation.

## The final expedition | Become the Sage

The boat from the first lighthouse returns carrying a claim from beyond the charted world. The old Sage hands over its notebook. The player's companion must now investigate the claim, explain what changed and design a fair way for another explorer to test it.

Build a personal Sage from the components earned throughout the campaign. A player can finish using a supplied offline source pack and simulated tools. An optional connected version can use approved services.

1. Retrieve evidence, compare revisions, cite sources and state what remains uncertain.
2. Delegate work, remember an approved correction, recover from a tool failure and stay within a stated budget.
3. Produce a playable mission, a reference solution, an intentionally misleading approach and an unseen return case.
4. Demonstrate the system against a missing source, a false claim and an unfamiliar incident. Export a reproducible portfolio project.
5. Optionally submit the mission for editorial review and author credit. A local completion stands independently of publication.

## Content and release standard

The [index](CONTENT_INDEX.md) tracks written coverage. [The shared mission brief](LIVING_WORLD_AND_SAGE.md#working-with-claude-on-the-volumes) connects each concept to playable work. Preserve stable IDs and reviewed Markdown. Claude can draft volumes, equations, mission ideas and PDF editions. Codex can build simulations, validate examples and maintain the serving path. Pranav owns creative direction, acceptance and publication.

| Depth | Purpose |
| --- | --- |
| L1 · The Overlook | Plain-language intuition and a reason to care |
| L2 · The Workings | The mechanism, illustrated with a manipulable or worked example |
| L3 · The Foundations | Derivation, assumptions, shapes and edge cases |
| L4 · The Archives | Research, variants, historical context and tradeoffs |
| L5 · The Forge | Runnable implementation, dependencies and observable results |

Keep misconceptions, primary papers, study materials and prerequisite links alongside each concept. Document the environment needed by each implementation. Verify code before publication. Use a tested equivalent or a recorded experiment when a dependency cannot run in the browser. Preserve the source example in the Library. Track volatile tools and claims by revision and review date. Flag disputed claims before turning them into graded material.

**Sequence.** Preserve Emberfall, ship Bellwood Road, build the shared encounter and save systems around actual quests, then develop the four acts in playable chapters. Test the Sage editorial workflow alongside authoring. Multiplayer can follow the solo rescue and replay systems. [Build checkpoints](BUILD_PLAN.md) define what each release must demonstrate. [Earlier plans](archive/MASTER_PLAN.md) retain the project history and reference shelf.
