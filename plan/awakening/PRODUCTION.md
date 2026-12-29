# Production | Build the smallest convincing adventure

[Overview](README.md) · [Encounter design](EMBERFALL.md) · [Technical plan](ENGINEERING.md) · [Regional roadmap](WORLD.md)

**Current status** — planning only. The playable software is the [browser version](../../web/README.md). The six concept frames establish direction. Nothing in this schedule has been measured in a native build.

## First assignment

A player stands at a festival well, spots a cloth banner on the roof, runs up a kitchen stair, vaults a parapet, aims through a gap in first person, rings the bell, switches back, drops into the street and returns through a second route. The bell drops a ladder that stays down. Put a stopwatch on that experience before producing a finished street.

**Milestone 0 and 1 backlog** — do in order until a real dependency allows overlap. Each row should produce reviewable evidence.

| Ticket | Work | Acceptance |
| --- | --- | --- |
| A01 | Check disk, engine patch, SDKs, graphics driver and source control on both hosts. Record versions. | One version pair can compile and package an empty native C++ map on both hosts. Log any platform still untested. |
| A02 | Add the native project beside the web app with scoped ignore and LFS rules. | A second clean checkout opens the map and rebuilds without copying generated files or credentials. Browser saves and boot URL still work. |
| A03 | Block out the well, large belfry silhouette, stair, roof, drop, drain and a return ramp. | Two traversable routes, one optional shortcut and no unmarked dead end. A simple collision view proves the paths. |
| A04 | Bind walking, sprinting, jump, mantle, dodge and one interaction. | Run the loop ten times without getting stuck. Test a missed jump and a low ceiling. |
| A05 | Add a shared targeting trace, toggle first and third person, then bind Spark to the bell and ladder. | Swapping while sprinting or aiming keeps the target. No shooting through walls. The ladder drops once. |
| A06 | Package, play and record frame timings and input issues on both machines. | A two-minute uncut route, build log and performance row for each tested platform. Record one thing the player tried without prompting. |

**Review here.** If running, aiming or switching camera feels poor, tune it now. If the Mac build stalls, keep Windows gameplay work moving and isolate the Mac issue. Avoid producing two separate projects.

## Route to the first playable

These are rough planning ranges in focused individual workdays for someone comfortable with Unreal, using placeholder art and reusable, licensed assets. They exclude learning the engine, custom character production, paid asset acquisition, player recruitment and waiting for hardware. Replace estimates with measured throughput after M1 and M2. A small team can share art and tests, but the table assumes one person does the work sequentially.

| Step | Days | Playable result | Evidence before moving on |
| --- | ---: | --- | --- |
| M0 · Build | 2–4 | A native package starts from the desktop. | A01–A02, logs and a rebuild on the other host. |
| M1 · Movement | 5–8 | Run both paths, switch camera and drop the ladder. | A03–A06, movement review and initial profiles. |
| M2 · Spell proof | 5–10 | Edit one loop, hear real outputs and equip it. | A changed count alters the chimes. Bad input, cancelled execution and a stalled runner keep the scene usable. Decide the runtime path. |
| M3 · Living street | 6–10 | Interruptible Sage demonstration, disappearance, three approaches, one market decision and the wisp. | Complete the scene in different orders. The secret and decision survive a return. One finished corner sets the art budget. |
| M4 · Turning Archive | 9–16 | Landing, two practice rooms, mixed trial, ward bench prototype and return bridges. | Pass directly, fail by count, fail at equality, resume a saved retry and freely leave. No other skill is erased. |
| M5 · Aqueduct | 6–10 | Wet ground, Arc, Rain, Echo, imp variants, alternate route and courier. | A moving target and a dry route both work. The new task exposes a constant-count solution. |
| M6 · Traptrix | 8–14 | All three boss beats, working ward, reachable safe path, bell restored and changed inn. | Combat and knowledge failures take distinct routes. Beat the fight in both cameras, then reload. |
| M7 · Player build | 7–12 | A self-contained 20–30 minute playthrough with key art, sound, controls, saves and settings. | Package, run the checks below, observe people and fix the most common obstacle. |
| **First playable** | **48–84** | **Roughly 10–17 full-time working weeks under these assumptions** | **A decision about expansion, separate from any release date.** |

M2 is an investigation with a time limit. If the runner is unresolved, choose the documented limited evaluator for the prologue or revise the estimate before continuing. Keep a clear label on what actually executes. Combat and blockout work can proceed with test events. Mark Python acceptance pending until a real edit changes play.

## The first playtest

First observe a new player alone for ten minutes. Ask *“What would you like to do next?”* rather than explaining the route. If possible, recruit five initial players across programming experience and action-game familiarity. This is a small diagnostic sample. Report raw observations and assistance, even when the target is missed. Do not treat five sessions as statistical proof.

| Question | Proposed decision threshold | If it misses |
| --- | --- | --- |
| Is moving around enjoyable? | Four of five find a second route unaided. Both cameras get used across the group. | Improve landmark visibility, acceleration, camera collision and landing recovery. |
| Does the opening invite curiosity? | Three of five try an extra spell, secret or route after the obvious objective is complete. | Add a visible environmental reaction before adding more dialogue. |
| Is practice useful? | Four of five can show what changed after returning from a workshop. Nobody is stuck in a return loop. | Show the first mismatching event and shorten the bridge. |
| Does the idea transfer? | Three of five adapt the chime loop to a changed count without copying the solution. Repeat after 24–72 hours on a different task. | Separate controller trouble from conceptual trouble. Adjust the demonstration. |
| Is the boss demanding and readable? | Every observed defeat has a visible cause. At least three can name a tactic to change. | Improve telegraphs, checkpoint placement or available counters. |
| Is the ending remembered? | Three of five point out a lasting change and name a reason to visit Bellwood. | Strengthen the physical consequence or the final clue. |

Optional local event log with consent. Track time to control, first voluntary detour, first free edit, hint requests, trial inputs by case ID, relocation reason, retry, checkpoint, outcome and first spontaneous comment. Avoid source code, names, keystrokes, credentials and cloud telemetry. Provide a way to clear observations.

### Technical acceptance

- **Performance.** Use each plugged-in laptop at the same 1920 × 1080 render target and medium preset. Record cold start separately. After warm-up, run the roof, chamber transition and worst swarm three times in packaged builds. Aim for 60 FPS with typical GPU and game-thread times within 16.7 ms and 95th percentile frame time below 25 ms. Identify every hitch over 100 ms. Record memory pressure, VRAM on Windows and swap on Mac. These are goals. Keep a reduced preset as a fallback and record its visual compromises.
- **Scalability.** Lower shadow resolution, particles, post-processing and distant props before changing simulation or hazard readability. Compare the same input trace on both builds. Do not require a cloud GPU for a player's ordinary playthrough.
- **Input.** Keyboard, mouse, controller, rebinding, focus after editing, pause during traversal, held inputs across room changes and camera obstruction. Check cues with sound off, motion reduced and without colour. Inspect HUD at 720p and 1080p.
- **Learning.** Exercise all six [continuity fixtures](ENGINEERING.md#six-continuity-tests), fixed and variable counts, equality, a limit beyond the final step, four gem states, noisy readings, multiple failures and retries. Never award verified work for a canned replay.
- **Recovery.** Quit before, during and after relocation. Test interrupted saves, older content, a missing destination and duplicate boss rewards. Start without internet. No sign-in, paid model or cloud entitlement may prevent the local ending.
- **Regression.** Run the existing web checks when changing shared content. In `web/` use `npm test`, `npm run validate` and `npm run build`. Exercise previous saves and the browser opening after any spell or progression change. Keep native evidence separate from these results.

Record each run in the build log with revision, platform, patch, packaged configuration, route, expected result, observed result, metrics, assist settings, defect and next decision. Until execution, all native rows remain untested.

## After the slice

| Release | Scope | What unlocks further investment |
| --- | --- | --- |
| First district | Bellwood Road, Launchpad, reusable mission authoring and one changed-rule patrol | A second encounter can be authored from a fixture and environment without rewriting movement or the runner. |
| Act I | Mathematical Isles, ML Lands, Neural Territories. Hatch the companion, restore transport, add first faction reactions. | A held-out trail exposes overfitting. The same solved route remains playable without a companion. |
| Act II | Lenses, language, city incentives, guardian rematches and era changes | Returning home feels different and an old spell helps solve a new problem. |
| Act III | Serving, efficiency, retrieval, multimodality and railway | An offline retrieval rehearsal survives a changed document. Prototype one real portfolio trial separately. |
| Act IV | Public hearing, dispatch crew, Arin, the page, endings, editable apprentice | Different decisions yield visible endings. Old saves reach a valid resolution. |
| Portfolio | Prove the RAG trial and return path first, then ML, MCP, agent, chatbot and evaluation | Verify every repository revision, every live check, an honest failure, a technical outage and recovery. |
| Release candidate | Compatibility, controls, accessibility, localisation readiness, licences, installer, save migrations and rollback | Test on clean machines. Resolve blockers, publish known limitations and choose distribution deliberately. |

No dates for all fourteen regions yet. Measure actual art, implementation and test cost for the first two districts. Re-estimate at that point. Review scope before adding multiplayer, a hosted tutor, procedural missions or remote rendering.

## Cost and risk decisions

**Incremental infrastructure target for M0–M7 is ₹0.** Use the two machines already owned, local fixtures, free tools and original or properly licensed assets. This target excludes labour and existing hardware. Track large-file storage separately before pushing assets. Keep an asset register with path, creator, source, permitted uses and attribution. Review engine, marketplace and distribution terms before commercial release.

| Risk | Early check | Response |
| --- | --- | --- |
| 24 GB Mac memory or 6 GB Windows VRAM becomes tight | Profile one market corner, one arch transition and a full-screen spell before dressing the district. | Reduce texture and shader variants, unload interiors, simplify lights and test again. |
| The prototype feels like homework | Observe unprompted play after the gate opens. | Shorten instruction and give existing powers a surprising second use. |
| A geometric puzzle strands a player | Validate a reachable exit and a reachable return target from every landing. | Fall back to a stable lift and replay the saved demand. |
| Python integration takes longer than the combat loop | Complete M2 before authoring more workshops. | Use the bounded prologue option and re-estimate the full runner. |
| A region needs unique production work for every lesson | Measure the effort to build a second district using the existing kit. | Share interactions and fixtures. Vary player goals, terrain and consequences. |
| Solo production grows beyond capacity | Review days spent after every milestone. | Cut extra buildings, outfits, cinematic coverage, additional enemies and weather first. Preserve free movement, one working editable spell, two routes, meaningful failure and a return home. |

**Cloud policy for this plan.** Leave GCP off by default. If a measured workload justifies a comparison, price one short on-demand test including disk, licence and outbound data. Check the actual billing account, [promotional exclusions](https://cloud.google.com/skus/exclusions) and GPU quota before estimating any saving. Do not count an advertised trial as available funding. Confirm the price and spending decision separately, set a [hard stop time](https://docs.cloud.google.com/compute/docs/instances/limit-vm-runtime) and account for stored disks after shutdown. Compare the same workload locally. Avoid spending money to mask a client performance problem.
