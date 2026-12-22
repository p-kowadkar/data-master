# AI Atlas | Build plan

**21 December 2026** · [Product and campaign](MASTER_PLAN.md) · [Mission and Sage design](LIVING_WORLD_AND_SAGE.md) · [Session handoff](KICKOFF_PROMPT.md)

**The Silent Lighthouse is playable on the existing five stops.** Stage D now needs first-time player observations. Stage E tests retention and transfer on a later visit.

## Baseline

| Stage | Status | Evidence in the repository |
| --- | --- | --- |
| A · Source to screen | Implemented | [Parser](../pipeline/parse_nodes.py), [extractor](../web/tools/extract_depths.py), [depth viewer](../web/src/atlas/DepthViewer.tsx) and [Attention depth file](../web/public/depths/attention.json) |
| B · Local numerical execution | Implemented | [Pyodide and NumPy](../web/src/atlas/pyodide.ts) load on demand. The original test recorded roughly 6.85 seconds cold and 1 ms warm on one machine. Remeasure on target devices. |
| C · Working road unlock | Implemented | [Trial](../web/src/atlas/GateView.tsx), [local progress](../web/src/atlas/progress.ts), [road logic](../web/src/atlas/layout.ts) and [guarded navigation](../web/src/App.tsx) |
| D · The Silent Lighthouse | Playable | [Harbor experiment](../web/src/atlas/LighthouseExperiment.tsx), [Python verifier](../web/src/atlas/attention.worker.ts) and the acceptance flow below |
| Learning and replay | To test | One successful execution demonstrates a working answer on the tested cases. Understanding and delayed transfer need separate observations. |

The five-stop route uses [concepts.json](../web/public/concepts.json) and its [schema](../web/public/concepts.schema.json). The existing Vite, React and TypeScript app draws two territories with procedural SVG, curved roads, fog and five reusable landmark glyphs. The route spline is tuned for five stops. Retain the visual kit, keyboard navigation and a text path to every clue. Offer reduced motion and avoid color-only evidence.

The current web app has no accounts, server-side learner records, live tutor or Sage service. Pyodide downloads from a CDN. An offline pack requires explicitly caching the necessary assets and runtime. The local Python exercises in A.4 and A.5 are source material for a future expedition.

## Delivery order

| Stage | Deliverable | Depends on |
| --- | --- | --- |
| D | Honest measurement and one playable lighthouse mystery | A to C |
| E | An unfamiliar return case and a short retention study | D |
| F | Two more mission types and a tested variation rule | E, with paper trials possible earlier |
| G | Reusable mission engine, Journal and personal review | D to F |
| H | One reviewed Sage update and a local guide | G, with a manual editorial rehearsal possible earlier |
| I | Workshop, companion, Academy, region releases and bosses | G, with reviewed updates from H when available |
| J | Optional shared events, guilds and community missions | G and a playable I region |
| K | Become the Sage and export a portfolio project | H and I. Multiplayer is optional. |

### D · The Silent Lighthouse

**Implementation.** The mission opens from the Attention dossier. A player predicts the effect of a key-width change, then compares the observed beam and score table. The repair runs in a worker with five shapes, including the original three. Syntax errors, evaluation errors, mismatches and load failures receive distinct feedback. The attempt record stores cases, help shown, opened depths and the most recent prediction. It omits the submitted expression. Success lights the lighthouse, moves the boat to shore, compares repaired weights, links to L4 and opens the next road.

1. Replace the input placeholder that currently supplies the correct expression. Check every hint, placeholder and error message for premature disclosure. Keep the worked solution one deliberate action away.
2. Replace the inference that a pass without L3 means guessing. Record what happened locally, including case version, assistance shown, attempt outcome and observed failure. Preserve old unlocks. Treat earlier buckets as historical data. Distinguish unavailable runtime, syntax error and numeric mismatch. Review whether raw submissions need saving.
3. Put a four-tower experiment before the code. Let players change key width, inspect scores and compare signal weights. Capture a prediction before showing the next result. Offer a worked trace and a text table. The correct target is the reference attention computation. An evenly lit display alone proves nothing.
4. Retain the three existing shape checks and add held-out cases that distinguish scaling by key width from a constant or token count. Verify feedback by testing deliberate wrong implementations. Provide a retry path when Python fails to load.
5. Animate the boat arriving and open the road only on verified success. Reveal the multi-head clue inside Attention. Keep 4.5 nested. A reduced-motion view should expose the same change.

**Acceptance.** Start from a clean save. A constant repair fails, a correct rule passes, and a failed trial blocks progression from map, itinerary and next-stop card. Reload preserves the successful road unlock. Viewing a solution is recorded separately from independent success. An old save still opens the same roads.

**Playtest.** Ask a first-time player to explore for 10 to 15 minutes without explaining the controls. Observe the first voluntary experiment, what made them seek help, their prediction and whether they follow the next clue. Ask them to explain the last change in their own words. If players merely copy a shown answer or get lost in navigation, revise this encounter before expanding it.

### E · A return trip that tests understanding

Invite players back after a few days. Show a new trace where an implementation divides by the sequence length. Vary sequence length and key width independently. Ask for a diagnosis, a repair and a prediction on an unfamiliar input. Let the player request help at any time. Keep assisted and unassisted results separate.

| Question | Record | How it informs the next iteration |
| --- | --- | --- |
| Was discovery enjoyable? | Voluntary experiments, departures and return visits among invited players | Rework the first interaction when instructions are needed to start |
| Did the idea transfer? | Independent correct diagnoses and repairs out of attempted return cases, plus non-returns | Change the exercise when recall of a line works only in the original setting |
| Did assistance help? | Which clue was opened, next action and eventual independent success | Replace clues that give an answer without explaining the fault |
| Was grading fair? | Valid alternatives rejected, faulty solutions accepted, runtime failures | Fix the verifier before counting player outcomes |

**Acceptance.** Demonstrate one full return session with unseen inputs. Review where players predicted correctly, failed or needed prompts. Record observations and sample sizes. Decide whether to revise or expand with Pranav. Keep doors open after missed visits.

### F · Prove variety before building a generator

Try three mechanics across the first experiments. Manipulate signals at the lighthouse, plan a constrained dispatch in [The Last Ferry](LIVING_WORLD_AND_SAGE.md#a-playable-experiment--the-last-ferry-second-crossing), then investigate the actor and reviewer in [A.5](../volumes/AppendixA_Agent_Layer.md#a5-agent-frameworks). Use the NYC talk's twelve patterns and failure matrix to pick the next fault.

Keep the original ferry's eight-tick budget separate from the seven-tick sequel. Reproduce both warnings, test a case with no solution and accept every valid answer in open-ended scenarios. Validate the reviewer's evidence check against all eight scripted disputes. Swap who has the chart and who can see today's warning in a paired test.

**Acceptance.** Show a case where copying a prior solution fails, a different strategy succeeds and the player can explain the changed constraint. Verify the [enumeration](LIVING_WORLD_AND_SAGE.md#what-the-experiment-actually-yields) independently before using its cases in a pack. A new random seed alone does not qualify as a new challenge.

### G · Shared mission engine and Journal

Use the three pilots to define a small versioned mission format. Agree the interface before converting more chapters. Keep the concept file and the mission records separate.

| Record | Minimum information | Check |
| --- | --- | --- |
| Mission family | Skill ID, source revision, prerequisites, objectives, controls, evidence, allowed variation, hints and world effect | Source resolves and alternative inputs are accessible |
| Published pack | Version, reviewed family IDs, simulator versions, references, supported runtime and fallback | Rebuild a known case and roll back to the prior pack |
| Case | Family, seed, resolved inputs, constraints, available evidence and decision signature | Same snapshot replays exactly. Reject trivial relabelings in discovery mode. |
| Verifier | Trusted function ID, tolerances, reference behavior, known faulty examples, valid alternatives | Pass correct cases and expose the targeted misconception |
| Journal | Local progress, assistance, outcomes, due skills, artifacts and discovered secrets | Restore through upgrades, export on request and allow local deletion |

Run numerical checks outside the rendering path with time and resource limits. Treat learner execution, trusted checks and future shared submissions as separate concerns. Keep secrets out of the browser. Resolve world changes once on success, including across reloads. Label unsupported exercises and give a local Python path for dependencies unavailable in the browser.

Add optional FSRS patrols once multiple skills have trials. Use a different example of the due skill. Evaluate readiness estimates such as Elo and partial prerequisite credit separately from scheduling. Start with visible evidence and reversible suggestions. Keep seals, collectible papers, Journal exhibits and SVG map exports independent of unlock eligibility.

**Acceptance.** Run the three pilots using the shared format. Restore an earlier save, replay an older pack, handle missing runtime assets and switch playstyles without erasing work. Check near-duplicate rejection, replay on demand and an honest fallback when fresh cases run out.

### H · A small, auditable Sage

Start with one approved public source, one concept and one candidate mission. Follow the [editorial workflow](LIVING_WORLD_AND_SAGE.md#how-the-world-grows). Rehearse first on saved, permitted examples. Later connect Firecrawl change tracking and a single OpenAI or Anthropic provider in the authoring environment. Consider LangGraph for review pauses and retries. Add another model only when its criticism improves the drafts.

Test an unchanged page, a meaningful revision, a removed source, conflicting evidence, instructions embedded in source text, invalid output and a provider outage. Limit the run by pages, elapsed time, calls and cost. Record provenance, editorial effort, rejections and cost per accepted mission. Keep automated tests independent of model judgment. A reviewer approves new claims, executable changes and mission families. Approved rules can generate fresh local variants without a network call.

**Acceptance.** Trace one candidate from the recorded source change to a reviewed pack and a cited clue. Reject an unsupported claim and an unsolvable draft. Demonstrate rollback, cached play during an outage and a correction to a clearly labeled Sage hypothesis. No credentials, raw learner histories or unreviewed content enter the release.

### I · Regions, Workshop and companion

- Before expanding the map, compare a second authored route with procedural route placement on the same test set. Check readability, stable landmarks, crossings, performance and keyboard travel. Bring any change to the map contract to Pranav.
- Start the next region with one complete chain of discovery, experiment, trial, restoration and return. Add searchable Library depth links, accessible worked examples and verified source revisions. Repeat by campaign need across Parts 0 to 12 and Appendix A.
- Teach the companion the six [capabilities](MASTER_PLAN.md#your-companion) through working components. Let players wire a model, retriever, tools, memory and crews, compare budgets, inspect failures and export tested Python. Reuse the [eight encounters](MASTER_PLAN.md#boss-encounters) as integration tests.
- Introduce mobile controls for shorter visits, then test installable offline packs. Consider a desktop companion if local model work justifies it.

**Acceptance.** A player carries a component into a different region, uses it to beat a boss, inspects the lasting world change and runs the exported project with documented dependencies. Verify one offline expedition after initial download before advertising offline access.

### J · A shared world at the player's pace

Begin with private replay links or files, share previews, messages in bottles and opt-in Museum exhibits. Compare performance only on equal cases. For an online first-discovery pool, reserve a normalized case atomically, handle simultaneous requests and explicitly offer replays when supply runs out. Preserve versioned snapshots for old challenges.

Pilot the Great Context Collapse, then a guild city with individually testable jobs. Give each role different information, a recovery path for absent teammates and a solo equivalent. Archive events. Agree the service, privacy, abuse reporting, moderation and deletion model before opening publication to a community.

**Acceptance.** Two players can contribute independently, restore the same city and replay the event later. A solo player can reach the same outcome. A public export omits private notes and answer keys. Shared competitive results need independent verification before they are trusted.

### K · Become the Sage

Use the [final expedition](MASTER_PLAN.md#the-final-expedition--become-the-sage) as the integration test. Supply a self-contained source bundle, tools, budget and held-out cases. The player's system must cite evidence, handle uncertainty, reject a false claim, recover from failure and leave another player a solvable challenge.

**Acceptance.** Another person can run the exported project, reproduce its tests and identify its limits. An offline completion earns the same campaign outcome. Submitting a mission to the editorial queue is optional.

## Release checks

From `web/`, run `npm run build` and `npm run validate` for app changes. See the [web setup](../web/README.md) for prerequisites. Verify behavioral changes in a real browser, including a fresh profile, reload, failure, recovery, keyboard use and a narrow viewport. For curriculum work, check source IDs and levels, run the relevant reviewed Python examples in their stated environment and refresh any extracted depths affected. Record what was tested, what remains uncertain and the next decision in the handoff.

[Earlier interface proposal](archive/BUILD_PLAN.md) · [Historical design studies](DESIGN_NOTES.md) · [Mechanics research](GAME_MECHANICS_RESEARCH.md)
