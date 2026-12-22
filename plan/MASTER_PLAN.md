# AI Atlas | Master plan

**21 December 2026 · Product direction for the game, curriculum and Sage**

[Playstyles](#eight-ways-into-the-same-adventure) · [Campaign](#campaign-and-curriculum) · [Companion](#your-companion) · [Bosses](#boss-encounters) · [World events](#shared-world-events) · [Mastery](#what-players-remember-and-keep) · [Sage](#a-world-that-keeps-learning) · [Final expedition](#the-final-expedition--become-the-sage)

You arrive in a civilization whose machines have begun to fail. At the first lighthouse, four towers are transmitting but one dominates the signal. Change a few inputs and watch the beams move. Repair the calculation and a boat reaches shore. The ferry brings a passenger who remembers a second lighthouse hidden under the first.

By the last expedition, you can build the intelligence that has guided you through this world.

## Where to start

| Question | Current document |
| --- | --- |
| What are we making, and why? | This plan |
| What works today, what comes next, and how do we test it? | [Build plan](BUILD_PLAN.md) |
| How does a mission play, and how does the Sage produce new ones? | [Living World and Sage](LIVING_WORLD_AND_SAGE.md) |
| Which subjects exist at each depth? | [Content index](CONTENT_INDEX.md) |
| How should a fresh Claude or Codex session begin? | [Working handoff](KICKOFF_PROMPT.md) |

**Current baseline.** AI Atlas is an open-source, browser-first learning adventure. The [Attention Route](../web/README.md) has five stops. The Silent Lighthouse has a signal experiment, an executable Python trial and a persistent road unlock. Attention also offers five readable depths. [The Last Ferry and the actor–critic exercise](../volumes/AppendixA_Agent_Layer.md#a4-multi-agent-orchestration) run from the curriculum. The first-time player study, expanded map, companion, Sage service, Workshop and multiplayer features are future stages.

**First decision to test.** Will a player who usually skips textbook explanations voluntarily investigate a broken machine, use the explanation they need and apply the idea to a different fault later? Measure that before expanding to all 115 concepts.

## What the player does

**Explore → encounter a problem → experiment → seek evidence → make a repair → see the world change → return to a new problem.**

- A short visit can mean following a clue, checking a formula or trying a new input. A longer session can mean reproducing a paper, optimizing a design or cooperating on a city.
- Give players something to manipulate before asking them to read. Let them inspect the actual inputs, intermediate values and consequences. Start with a visual control and offer code when precision matters.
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

The existing route through Linear Algebra, Embeddings, Attention, The Transformer Block and Transformers is the first playable slice. The following geography is the proposed full campaign. Part numbers identify source material. Routes can cross regions whenever prerequisites permit. Offer guided journeys for AI engineers, researchers and data scientists alongside free exploration.

| Territory | Source material | First meaningful world change |
| --- | --- | --- |
| The Launchpad | Part 0, tools and reproducible experiments | Repair an instrument and save a run |
| Mathematical Isles | Part 1, vectors, probability, optimization and numerics | Use projections to chart a passage and restore a forest |
| Machine Learning Lands | Part 2, learning, validation and metrics | Rescue a failing forecast by exposing leakage |
| Neural Territories | Part 3, gradients, representations and sequence models | Bring a power station back online by restoring gradient flow |
| Transformer Empire | Part 4, tokens, attention and architecture | Relight the Silent Lighthouse and discover its hidden chamber |
| Training Grounds | Parts 5 and 6, pretraining, post-training and alignment | Train a small system, test its behavior and expose a bad reward |
| Inference Foundry | Parts 7 and 8, serving, efficiency and adaptation | Deliver messages under a memory and latency budget |
| Data Kingdom | Part 9, retrieval, tools and memory | Reopen a railway by routing questions to the right evidence |
| Generative Realms | Part 10, multimodal models and self-supervision | Reconstruct a missing signal and compare predictions |
| Observatory | Part 11, evaluation, provenance, interpretability and safety | Recover a trustworthy public record from conflicting reports |
| Agent Kingdoms | Appendix A, orchestration, protocols, evaluation and operations | Restore ferry service, then coordinate a city |
| The Frontier | Part 12, open problems and research methods | Reproduce a disputed discovery and build a personal Sage |

Appendix B supplies the glossary everywhere. Hidden chambers reuse existing material until a dedicated node is authored. Multi-head attention is covered inside 4.4 L4. Its index entry 4.5 remains a nested topic. The full map layout is a later design decision.

### Agent Kingdoms and the Workshop

Turn Pranav's LLM Day NYC talk into a campaign about choosing among [twelve orchestration patterns](../volumes/AppendixA_Agent_Layer.md#a4-multi-agent-orchestration). Start with one scout. Measure the failure, choose a pattern and replay the same incident. A simple program that reliably solves the problem earns full credit. Later incidents combine misleading evidence, outages, a limited context window and an inference budget.

In the [framework workshops](../volumes/AppendixA_Agent_Layer.md#a5-agent-frameworks), rebuild a successful design in a different stack. Use LangChain for delegation, LangGraph for state and recovery, CrewAI for roles and flows, Pydantic AI for typed reports, and NVIDIA NOOA for object composition. Give a NOCA scout an isolated mock departures board to read. Compare tool use and latency with the NeMo Agent Toolkit. Explore MCP for tools and A2A for remote delegation when a port is run independently. Preserve a small offline simulation for each case. Live SDK labs are optional extensions with their own versioned tests.

### Your companion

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
| The Vanishing Giant | Gradients fade through deep layers | Recover usable gradients and improve the held-out task under the same budget |
| The Infinite Labyrinth | Agents repeatedly delegate to one another | Terminate cyclic cases safely while completing legitimate work |
| The Knowledge Thief | A new task erases earlier performance | Meet the published targets on old and new tasks |
| The False Prophet | Confident claims lack support | Ground answers and decline unsupported requests |
| The Silent Collapse | Representations lose useful distinctions | Recover separation on unseen examples while retaining meaningful similarity |
| The Eternal Winter | Input distributions shift | Detect the shift and recover performance on a future slice |
| The Memory Devourer | Context and KV cache exhaust memory | Fit a workload in memory without breaking output checks |
| The Thousand Voices | Several agents disagree or duplicate actions | Resolve evidence conflicts and achieve one verified outcome under a call limit |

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

**Sequence.** Fix measurement, prove the lighthouse is fun, test delayed transfer, prove variety with the ferry, build the shared mission engine, pilot the Sage, expand the campaign and Workshop, then test community play and the capstone. [The build plan](BUILD_PLAN.md) defines the checkpoints. [Earlier plans](archive/MASTER_PLAN.md) retain the project history and reference shelf.
