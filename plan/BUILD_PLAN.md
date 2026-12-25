# AI Atlas | Build plan

**23 December 2026** · [Product and campaign](MASTER_PLAN.md) · [Mission and Sage design](LIVING_WORLD_AND_SAGE.md) · [Session handoff](KICKOFF_PROMPT.md)

**Emberfall is the playable opening.** The [RPG](../web/src/rpg/Adventure.tsx) begins in a battle with a lesser demon. Four Python encounters lead to a neural network boss, a three-row bridge and a homecoming. Play solo with an authored Sage, saved quests, a spellbook and a hidden companion. Multiplayer and the live Sage service remain future work.

**Acceptance check.** Run `python -B tools/test_spells.py` from `web/`. In a fresh profile, try the starter spell unchanged, fix it, try a constant against the changing imp, vary the swarm loop and check heat 5. Train the ward with zero, one and two hidden neurons. Expect 2, 3 and 4 correct answers out of 4 for the fixed seed. Switch a gem inside the ward. Test one unsafe step, clear all three rows and reload after returning home. Check the optional coast and its previous saves separately.

**The Silent Lighthouse and its return mission are playable on the existing five stops.** First-time player observations and delayed transfer still need a playtest.

**The Attention Route now runs as a complete expedition.** Its five missions cover dot products, cosine similarity, attention scaling, residual connections, and a causal attention mask. Players can start, resume, replay, and reach an ending. The map and field guide provide a separate route through the source material. The remaining territories, Sage, and shared mission engine follow the expansion plan below.

## Baseline

The browser build includes Emberfall, Bellwood Road, the coast, and The Second Bell through the finale. Bellwood Road leads to the Launchpad. The 115 curriculum encounters use authored incident outcomes, 28 local instruments and five Python repairs. The Library exposes 575 depths from the original volumes. The delivery table records the intended expansions in simulation depth, tooling and services.

| Stage | Status | Evidence in the repository |
| Emberfall | Playable solo | [Story and controls](../web/src/rpg/Adventure.tsx), [ward](../web/src/rpg/Ward.tsx), [Python exercises](../web/src/rpg/spells.py), [tests](../web/tools/test_spells.py) |
| Second Bell campaign | Playable solo | [115 lesson encounter cases](../web/src/campaign/cases.txt), [instruments](../web/src/campaign/labs.ts), [quest catalogue](CAMPAIGN.md) and [coverage check](../web/tools/validate_campaign.py) |
| Library | All 115 lessons and 575 depths available | [Search and lesson reader](../web/src/campaign/Library.tsx) |
| Workshop | Playable solo | [115 Python challenges](../web/src/workshop/exercises.txt), [14 changed return patrols](../web/src/workshop/returns.txt), local drafts, private challenge links and portfolio exports |
| Apprentice project | Playable solo | [Seven player-written components](../web/src/workshop/Apprentice.tsx), [six integrated rescue scenarios](../web/src/workshop/project.py) and portable Python export |
| Expedition Atlas | Playable browser game | [Fourteen seeded dungeons](../web/src/expedition/Expeditions.tsx), alternate trails, gear, shared scenarios, journal and final expedition |
| Crew dispatch | Playable with shared briefings or solo | [Navigator and lookout](../web/src/expedition/Crew.tsx) solve the same stale-report case through private links and report codes |
| Bellwood Road | Playable solo | [Travel and encounters](../web/src/rpg/BellwoodRoad.tsx), [spell checks](../web/src/rpg/road.py), [fixtures](BELLWOOD_ROAD.md) |
| --- | --- | --- |
| A · Source to screen | Implemented | [Parser](../pipeline/parse_nodes.py), [extractor](../web/tools/extract_depths.py), [depth viewer](../web/src/atlas/DepthViewer.tsx) and [Attention depth file](../web/public/depths/attention.json) |
| B · Local numerical execution | Implemented | [Pyodide and NumPy](../web/src/atlas/pyodide.ts) load on demand. The original test recorded roughly 6.85 seconds cold and 1 ms warm on one machine. Remeasure on target devices. |
| C · Working road unlock | Implemented | [Trial](../web/src/atlas/GateView.tsx), [local progress](../web/src/atlas/progress.ts), [road logic](../web/src/atlas/layout.ts) and [guarded navigation](../web/src/Coast.tsx) |
| D · The Silent Lighthouse | Playable | [Harbor experiment](../web/src/atlas/LighthouseExperiment.tsx), [Python verifier](../web/src/atlas/attention.worker.ts) and the acceptance flow below |
| E · Return to the Lighthouse | Playable | [Maintenance log](../web/src/atlas/LighthouseReturn.tsx), the return cases in the Python verifier and [local observations](../web/src/atlas/progress.ts) |
| First-time and delayed playtest | Pending | Observe which clues players use and whether they apply the idea independently on a later visit. |

The five-stop route uses [concepts.json](../web/public/concepts.json) and its [schema](../web/public/concepts.schema.json). The existing Vite, React and TypeScript app draws two territories with procedural SVG, curved roads, fog and five reusable landmark glyphs. The route spline is tuned for five stops. Retain the visual kit, keyboard navigation and a text path to every clue. Offer reduced motion and avoid color-only evidence.

The current web app has no accounts, server-side learner records, live tutor or Sage service. Emberfall uses the installed Pyodide package. The lighthouse downloads Pyodide and NumPy from a CDN. An offline pack requires caching the necessary assets and runtime. The local Python exercises in A.4 and A.5 are source material for a future expedition.

## Delivery order

Ship vertical slices that a player can finish. A release starts at a saved destination and ends at a new one. The earlier lettered checkpoints below describe specific engineering work. They support these releases, and the optional services can progress separately.

| Release | Player-facing result | Engineering work and exit evidence |
| --- | --- | --- |
| 0 · Emberfall | The five current encounters, ending, wisp, replays and optional coast | Preserve the current saves and the D/E lighthouse checks. Keep real Python output and neural training as regression cases. |
| 1 · Bellwood Road | Leave the inn, travel, learn lists and functions, rescue the convoy and revisit the bakery | Complete the [chapter brief](BELLWOOD_ROAD.md). Test old saves, a wrong fare, the expert route, the secret, a return case and both travel directions. |
| 2 · The Launchpad | First lesson-backed RPG region, working array spell, saved experiment and two routes to a discovery | Apply F/G to Emberfall, Bellwood and the coast. Ship stable quest IDs, Journal, source links, replay snapshots and a pack validator. |
| 3 · Finish Act I | Cross the isles, end winter and defeat the Giant with the visor | Introduce vectors, small datasets and model traces one at a time. A new profile and a migrated one reach the giant. Check held-out losses and a delayed transfer from Traptrix. |
| 4 · Act II | Integrate the coast as RPG encounters, train a pocket scribe and confront the herald | Reuse the numerical checks for 1.1, 4.2, 4.4, 4.7 and 4.8. Preserve old coast passes and record any new skill evidence separately. Test first and repeat journeys. |
| 5 · Act III | Operate the city, equip the apprentice and restore the birds | Ship Workshop modules for budgets, retrieval, tools, memory and media traces. Replay outages and difficult inputs with accessible equivalents. |
| 6 · Act IV and ending | Investigate the evidence, deliver the ferry crew and build a Sage | Complete the fourteenth region, K and a clean-install capstone export. Replay the last demon encounter and recover from either story choice. |
| 7 · Full catalogue | All primary and optional lesson quests can be completed and replayed | Fill remaining side stories alongside each act. At release compare shipped manifests against all 115 IDs, play through the story from a fresh profile and exercise every optional quest independently. |
| Ongoing · Sage and community | Reviewed rumors, shared cases, then optional cooperative restorations | H can begin with one saved source after the first packs. J requires replay and consent controls. Offer solo paths throughout. Defer simultaneous multiplayer until a specific encounter benefits from it. |

### Bellwood Road implementation checklist

1. **Save compatibility and inn.** Write migration tests first. Give current finishers the inn welcome and preserve the old coast entrance. Let a new player start in the demon fight without a registration or planning screen.
2. **One route and one spell.** Deliver the signpost with a short walk, bindings for the new list operations and one useful out-of-range response. Verify the sign moves only after success. Check touch, keyboard and reduced motion.
3. **One optional discovery.** Add Nia, the owner lookup, the drawing and its two discovery paths. Let a player return to the road without opening a checklist.
4. **Practice and boss.** Add lamp iteration, the apprentice’s return-value exercise, the toll ledger and the bakery variation. Cover silent success, missing keys, repeated charges and equivalent solutions.
5. **Playtest and scale.** Offer an unprompted playthrough to a beginner and an experienced programmer. Record which action they try first, where they ask for help and whether they adapt the rule later. Fix misleading feedback and unreachable states before copying the mechanic to other regions.

**Browser verification.** The production chapter ran from legacy Emberfall saves through the toll and bakery. The checks covered old clear counts 0–5, the fresh opening through Traptrix, finding the hidden wagon with and without a wisp, wrong spells, ledger playback, session drafts, reload at camp, narrow layouts and a Python runtime restart. Learner observations are pending.

**Campaign verification.** A production playthrough started at the Bellwood launch house, completed all 61 story encounters and all 54 side encounters, replayed the ferry, exported the apprentice’s report and restored the ending after reload. The journal retained all 115 clears. An additional browser check loaded all 575 lesson depths and enumerated the configurations of all 31 lesson instruments and the ferry return. Each instrument had passing and failing configurations. The Library search and glossary were checked on a narrow viewport.

**Workshop verification.** The production Pyodide worker passed 392 expectations across 115 lesson scrolls and 14 return patrols. A desktop and mobile playthrough checked wrong and correct submissions, draft reload, a verified spell clearing its encounter, a changed patrol and returning to Emberfall. The apprentice passed six integration incidents inside the game and after exporting and running its Python program outside the browser.

**Expedition verification.** The test suite enumerates valid and invalid decisions for 10,808 generated rooms. It completes both routes in each district and both final expedition routes. Manual browser play covered the map, paid costs after a miss, found a hidden cache, cleared both boss phases, reviewed the miss in the Journal, combined the navigator and lookout reports, dispatched a valid crew, and reached the ending of a linked final expedition.

### Every quest a broken spell

All 115 lessons become repairs: the player fixes Python, and a replay shows what their own function did. The two-button choices and slider instruments are removed once nothing uses them.

A repair is finished when:

- The prompt states the exact rule. The starter is a believable mistake that runs, passes some visible cases and fails others.
- Hidden cases, at least three known shortcuts and one other correct answer are checked by the tests.
- The replay is built from the player's results, explains the selected case in words and survives errors and strange values.
- The insight agrees with the source volume, and says so when the puzzle is simpler than current practice.
- It plays at 360 and 1280 pixels wide without cut-off text or console errors.

| Sprint | Scope | Status |
| --- | --- | --- |
| 1 to 3 | 3.1, 3.2, 3.3, 3.7 and the two-phase 3.8 boss, with a full replay on new and old saves | Done |
| 4 | Quest folders, shared replay kit, generic spell tests, replay tests, browser player, and 4.10 as the reference quest | Done |
| 5 | Transformer Empire: 4.1 to 4.4, 4.6 to 4.9 and 4.11 | Done |
| 6 | Neural side quests: 3.4 to 3.6 and 3.9 to 3.11 | Done |
| 7 | Launchpad and Mathematical Isles: 0.1 to 1.6 | Done |
| 8 | Machine Learning Lands: 2.1 to 2.8 | Done |
| 9 | Language Modeling Reach: 5.1 to 5.8 | Done |
| 10 | Alignment Frontier: 6.1 to 6.12 | Done |
| 11 | Inference Coast and Efficiency Expanse: 7.1 to 8.7 | Done |
| 12 | Retrieval Basin and Multimodal Expanse: 9.1 to 10.9 | Done |
| 13 | Evaluation Province and Agent Kingdoms: 11.1 to 11.5 and A.1 to A.10 | Done |
| 14 | Frontier Isles: 12.1 to 12.8 | Planned |
| 15 | A two-phase boss with its own pixel art in every region | Art done. Fights built everywhere but the Frontier Isles (12.6) |
| 16 | Finale and ferry return as multi-phase repairs, then removal of the old labs | Finale and ferry done. The other labs go with the last region |
| 17 | Patrols: rewrite a cleared spell from a blank scroll after a gap | Done |
| 18 | Whole-game review: curriculum accuracy, phones, accessibility, old saves and full playthroughs | Planned |

Transformer Empire puzzles that were checked against the Python sandbox before building:

| Quest | Broken spell | Repair |
| --- | --- | --- |
| 4.1 The Word Toll | Takes the first vocabulary piece that fits | Take the longest piece that fits, and return None when nothing fits |
| 4.3 The Backward Procession | Penalizes a score by absolute place | Penalize by distance from the listener, as ALiBi does. Most current models use RoPE, and the insight says so |
| 4.4 The Silent Lighthouse, phase 1 | Keeps only the value of the loudest score | Blend values with a stable softmax |
| 4.4 The Silent Lighthouse, phase 2 | Attention without scaling | Divide the dot products by the square root of the key size |
| 4.9 The Unfinished Oath | Never feeds the new word back | Use each new word as the next input until the stop word or the limit |

Still to check by hand: sound, a real phone, screen readers and whether real players find the clues fair.

**Curriculum errata found while building**, to fix in sprint 18:

- Part 4, chapter 1, level 2 says tokenizer encoding chops text into the fewest known tokens. Neither BPE merge replay nor greedy longest match guarantees that.
- Part 4, chapter 1, level 5: `merge_pair` uses a plain string replace on space-separated symbols, so merging (e, s) would also turn `xe s` into `xes`. It needs symbol boundaries.
- Part 0, section 0.4 presents Papers with Code as current "as of mid-2026". A quest reviewer found that the site shut down in July 2025 and now redirects to Hugging Face. Confirm, then rewrite.
- Part 6, section 6.6 says twice that o1-style models and DeepSeek-R1 use PPO. Its own later section says R1 used GRPO and that o1's training details are proprietary.
- Part 6, section 6.6, level 2 spreads the reward as r / T over every token, then says only the final token gets the full score.
- Part 6, section 6.2 says Alpaca's data came from GPT-4 in one place and GPT-3.5 in another. Stanford generated it with text-davinci-003.
- Part 7, section 7.3 calls RadixAttention vLLM's. It is SGLang's, as the same file says later. vLLM's feature is automatic prefix caching.
- Part 7, section 7.7 says a stop string split across two tokens never triggers. vLLM checks stop strings against the decoded text, so that holds only for a token-by-token matcher. A quest reviewer's finding, to confirm.
- Part 7, section 7.5 calls TGI a good default. A quest reviewer found that Hugging Face's TGI docs now say it is in maintenance mode. Confirm, then reword.
- Part 8, section 8.1, level 5: the outlier demo does not work. With 64 weights and one at 50, the 99.5th percentile is about 34, so the clipped scale barely differs from the naive one (a reviewer ran it).
- Part 8, section 8.3, level 3 says that as T goes to 1 soft targets carry nothing beyond hard ones. The teacher still gives a full distribution. The gradient is also shown with 1/T^2 where the exact one has 1/T.
- Part 8, section 8.4: the 2x on A100 and H100 is the sparse-core peak, not the whole model. The hardware needs at least two zeros per four, not exactly two, and the level 5 code keeps ties.
- Part 8, section 8.4, level 2 calls early layers the less critical ones to drop. A reviewer cites layer-pruning work finding the deeper ones are. To confirm.
- Part 8, section 8.5: level 5 prints an ideal of 1.0 where its own formula gives 2.0 with top-2. Level 4 gives 160 experts, top-6, for DeepSeek-V2 and V3, which is V2 only.
- Part 8, section 8.6, level 2 says TIES picks signs by majority vote. It uses the larger total magnitude.
- Part 8, section 8.7, levels 1 and 2 say a KV cache grows with the square of the length ("2TB"). It grows linearly, as level 3 says.
- Part 9, section 9.1 calls InfoNCE equivalent to maximizing mutual information. It maximizes a lower bound.
- Part 9, section 9.2: the IVF recall estimate rises for farther neighbors, which is backwards, and a radius of sqrt(d) is impossible on the unit sphere. The PQ error is called independent of M and then said to fall as M grows.
- Part 9, section 9.3 has CRAG search the web on "ambiguous". In the paper "incorrect" does that. A reviewer's recollection, to confirm.
- Part 9, section 9.4, level 5: the tool schema uses the types "str" and "int", where JSON Schema needs "string" and "integer". Level 2 and level 5 also disagree on the role of the tool call message.
- Part 9, section 9.5 lists instructor among the token-masking libraries, then describes it as prompt, parse and retry.
- Part 9, section 9.6 dates A-MEM to 2024 and calls it attention-based. It is Xu et al., 2025 (arXiv 2502.12110), a system of linked notes.
- Part 9, sections 9.4 to 9.6 state figures with no source (90%+ correct tool calls, under 5% retries, near-lossless 10 to 20 times summaries) and call invalid JSON mathematically impossible, which ignores cut-off output.
- Part 10, section 10.1 calls BYOL contrastive without negatives, against its own definition. A reviewer also says MoCo v3 has no queue and that SimSiam avoids collapse without an EMA target. To confirm.
- Part 10, section 10.2 says going from 196 to 784 patches quadruples the cost. It is 16 times. Level 2 gives ViT-Ti and ViT-S 12 heads; level 5 has the right 3 and 6.
- Part 10, section 10.3 divides by tau twice and calls 1/0.07 both temperature and logit scale. A reviewer doubts its level 4 claims on SigLIP, the CLIP variants, DataComp and the EVA-CLIP-18B date. To confirm.
- Part 10, section 10.4: the projection matrix has the wrong shape, and level 1 puts Gemini in the projector recipe that levels 2 and 4 say it does not use.
- Part 10, section 10.5 calls latent diffusion 8 times faster per step, then prints a 48 times data-size ratio as the speedup. SNR is not infinite at index 0 in its code.
- Part 10, section 10.6: only Whisper's second convolution has stride 2, the token count divides by 4 and gets 750 where the text says 1500, the decoder does cross-attend to the encoder, and distil-whisper is a smaller model, not a streaming one.
- Part 10, sections 10.7 and 10.9 date V-JEPA to 2024 and 2023 and credit Assran. A reviewer found it is Bardes et al., 2024.
- Part 10, section 10.8 says GPT-4o uses one vocabulary and also that its design is undisclosed, gives two audio codebook sizes, and credits the 2022 Unified-IO with audio and video.
- Part 10, section 10.9: the two encoders cannot both share weights and be an EMA copy, the loss is smooth L1 in one level and squared L2 in another, mask variety alone cannot prevent collapse, and 49 of 196 patches is 25%, not 50%.
- Part 11, section 11.1, level 5: the bootstrap scores labelled 72% accuracy average 84.2% when run.
- Part 11, section 11.2 credits "Scaling and evaluating sparse autoencoders" to Anthropic. That paper is OpenAI's (Gao et al.). Anthropic's work on Claude 3 Sonnet is "Scaling Monosemanticity" (Templeton et al.). Level 2 also has an induction head attending to the previous occurrence rather than the token after it, and level 5's probe baseline scores 78% on its own training data.
- Part 11, section 11.3, level 3 treats 98% precision as a 2% false positive rate and gets 200,000 false blocks a day. They are different measures, and the level 5 code prints 193.
- Part 11, section 11.4: level 2 says equalized odds adds to demographic parity (it asks for equal true and false positive rates instead), and level 3 says temperature scaling lowers confidence, which holds only for T above 1.
- Part 11, section 11.5 says paraphrasing removes a watermark. Kirchenbauer et al. (arXiv 2306.04634) report it stays detectable after strong paraphrasing given enough text. Level 3's false positive rate at z = 4 is about 0.0032%, not under 0.003%.
- Appendix A, section A.1: levels 2 and 3 give different bars for when voting helps, and level 5's temperature sweep does not fit its own vote model.
- Appendix A, section A.2 says Karpathy coined "context engineering". He endorsed a term already in use. In level 5, `primacy_w` weights the U-shaped curve, not the primacy term.
- Appendix A, section A.3, level 5: the reflection lesson is printed and never passed to the retry.
- Appendix A, section A.6, level 4 lists ACP as a rival protocol. It merged into A2A in August 2025. A quest builder also reports that MCP now has a tasks extension and A2A an auth-required state. To confirm.
- Appendix A, section A.7 says strict mode and parallel tool calls are mutually exclusive. A reviewer checked OpenAI's current guide: that limit applies only to fine-tuned models.
- Appendix A, section A.9, level 3 has it backwards that correlated runs make pass^k worse (positive correlation raises it), and overstates when a cheaper model wins.

**Quests reviewers called thin or narrower than their CAMPAIGN.md row**, to deepen in sprint 18:

- Near one-word fixes: 1.1, 2.2, 2.5 and 5.5.
- Missing part of the lesson: 2.4 has no L2 versus weight decay, 5.6 no shipping limit, 5.7 no retry or recovery log, 5.8 no contaminated or mismatched texts.
- Inference Coast: 7.1 takes the roll as an input, 7.2 skips the destination check, 7.3 never compares with an uncached run, 7.4 measures no memory traffic, 7.5 has no new arrivals or memory capacity, 7.7 skips the sampling controls.
- Efficiency Expanse: 8.1 has no byte budget, 8.2 no dialect test set, 8.3 trains no pupil, and 8.4 models the runtime instead of showing a trace.
- Retrieval Basin: 9.6 is thin (the guest's last event is the answer, and a Workshop 9.6 spell wins it at once), 9.4 has no timeout or duplicate dispatch, 9.5 no second phrasing, 9.2 no lookup cost.
- Multimodal Expanse: 10.2 has no shifted picture, 10.3 trains no matcher, 10.4 never asks the witness to decline, and 10.9 teaches the EMA target encoder where the campaign row asks for an ambiguous future, which the lesson does not cover.
- Evaluation Province: 11.1 never asks when the sample cannot settle the dispute, 11.3 matches requests exactly (real filtering is far harder), and the first phase of 11.5 is close to a one-word fix.
- Agent Kingdoms: A.1 teaches voting over many tries where the row asks for instructions, one example and a stop condition. A.2 covers ordering only, not the budget or quoted notes. A.5 merges late reports where the row asks to reject an unsupported claim. A.7 checks only strings and integers.

**Campaign rows and lessons that disagree.** The quests follow the lesson. CAMPAIGN.md, `cases.txt` and the Workshop exercise still describe something else, so a verified Workshop spell does not carry into these quests. To decide in sprint 18 which side changes.

| Section | The campaign row teaches | The lesson and quest teach |
| --- | --- | --- |
| 11.4 | Finishing an interrupted dispatch once | Calibration, hallucination and bias |
| 11.5 | Tracing claims that cite each other | Watermarks and AI-text detection |
| A.8 | Finding a repeated tool call in a trace | Which call on the critical path is worth speeding up |
| A.9 | Settling a stale majority with fresh evidence | Success on every run, and accuracy weighed against cost |
| A.10 | A kit that reproduces a success, an outage and a safe stop | Taking the cheapest allowed action that clears its confidence bar |

**Drawing fixes for sprint 18.** The kit's Chart leaves almost no left margin, so a ring at the first point can cover the y-axis labels, and long negative labels run off the picture. r1b works around it in its own style.css. The kit's case cards also cut list answers to 14 characters, so different wrong answers can read alike, and a very long wrong answer makes a very long message. A returned NaN shows as the text nan. A.3 is crowded at 360 pixels wide, where hold badges hide parts of the arrows. The shown answers for A.8 and A.9's first phase have lines that wrap on a phone, and A.9's first phase draws odd bars for negative or huge returns.

**Neural Territories verification.** Automated browser play covered all five quests at 1280 and 360 pixels wide. It checked the starter, shortcuts, syntax and name errors, an endless loop, hints, draft reload, keyboard casting, old and damaged saves, and Workshop spells carried into the story. A new save then played all 61 story encounters and the finale at both widths. Saves from before the giant, during his fight and after beating him opened in the right place. Sound, a real phone and screen readers still need a check by hand.

### Proposed runtime and saves

| Boundary | Responsibility | Failure and recovery |
| --- | --- | --- |
| Campaign manifest | Stable quest ID, pack revision, source ID or named introductory skill, prerequisites, scene, controls, trusted check ID, reward and next locations | Reject missing references, duplicate names within a pack, inaccessible main exits, cycles without a way out and required secrets. |
| Encounter | Present story, accept an action, run a check, play back each input and its consequence, offer help or resolve a victory | On timeout preserve the draft, restart the worker and offer retry. A broken checker grants neither failure evidence nor victory. |
| Simulation | Local Python subset, small deterministic simulations or labeled recorded traces for expensive workloads | Fix seeds for tests, keep hidden cases separate, cap resources and validate inputs. Avoid putting credentials or privileged operations in the game. |
| Player state | Store location, cleared quest IDs, unlocked paths, inventory, secrets, settings, companion state, assistance and replay references | Reconcile rewards by quest and reward ID. Preserve prior saves when migration fails, offer recovery and keep an in-memory mode. |
| Presentation | One background, actors, readable status, one action, optional Sage help, transcript and scene exits | Support portrait layouts, zoom, keyboard focus, touch, readable contrast, mute and motion reduction. Every outcome has a text equivalent. |
| Packs and tools | Parse reviewed lessons, check coverage, validate manifests, test fixtures, package content and keep prior revisions | Retain a working local pack if an update fails. Treat generated suggestions as drafts. Undo a content release independently of a save. |

For the first migration read `aiatlas:emberfall:v1` once. Map its cleared prefix to the fixed sequence `demon, echo, swarm, floor, ward`, preserve wisp and sound and resume at the first unfinished quest or inn. Save the successor under a new versioned key. Read back and validate before using it. Leave the old key untouched for rollback. Preserve `aiatlas:expedition` and `aiatlas:gate-attempts` independently. Reordering a new manifest must never reinterpret a numeric clear count. Test repeated migration, refresh during a victory, corrupt storage, unavailable storage and two tabs completing different quests.

### Producing a region

1. **Story pass** · Write the local problem, party roles, safe hub, main path, optional routes, at least one discoverable secret, boss, visible restoration and a changed return. Use the catalogue's source IDs and check prerequisite skills.
2. **Mechanics pass** · Prototype with a tiny fixture. Select a spell, diagnosis, routing problem, training exercise, evidence investigation or a construction task. Write the trusted result, a plausible wrong answer and an alternative success first. For stochastic tasks publish seeds, budgets, tolerances and a reference distribution.
3. **Sage and content pass** · Use the [mission brief](LIVING_WORLD_AND_SAGE.md#working-with-claude-on-the-volumes). Write one observed consequence per common error, escalating clues, a worked route, a takeaway and links to L1–L5. Verify version-specific claims before grading them.
4. **Art and sound pass** · List required environments, portraits, sprites, interactable props and state changes. Use the [Emberfall assets](../web/src/art/README.md) as the scale and palette reference. Reuse silhouettes and animations where appropriate. Record sources, license or generation prompts, compress assets and load later areas on demand.
5. **Release pass** · Verify a clean path, detour, secret, deliberate failure, assisted clear, alternate solution, repeat visit, migration and route back. Track design, implemented, browser verified and learner tested separately. Keep evidence of the latest checks with the release.

### Scope when a chapter runs long

Keep the encounter, feedback, ability to retry, world consequence, save and accessible text path together. Reduce scenery variants, voice acting, additional languages, live services or competitive extras first. For GPU-heavy lessons ship a verified miniature or clearly labeled trace with links to the full experiment. A player should never have to buy model access to finish a chapter.

## Existing engineering checkpoints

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

**Implementation.** Open the return mission after the first lighthouse pass. The maintenance log begins with a four-tower, width-sixteen trace where dividing by tower count happens to work. Players predict the effect of removing a tower and narrowing the keys, then choose a diagnosis and check their repair on five input shapes separate from the displayed traces. The log stores the predictions, diagnosis, assistance and elapsed time since the first pass. The mission is available immediately so players can replay it or choose a later visit.

**Browser verification, 22 December 2026.** Verified both traces, a wrong expression, a correct expression with an incorrect diagnosis, and a full completion. Also checked help tracking, reload, a narrow viewport and access from an older save. This run verifies the interaction. The learner study is still pending.

Invite players back after a few days. Show a new trace where an implementation divides by the sequence length. Vary sequence length and key width independently. Ask for a diagnosis, a repair and a prediction on an unfamiliar input. Let the player request help at any time. Keep assisted and unassisted results separate.

| Question | Record | How it informs the next iteration |
| --- | --- | --- |
| Was discovery enjoyable? | Voluntary experiments, departures and return visits among invited players | Rework the first interaction when instructions are needed to start |
| Did the idea transfer? | Independent correct diagnoses and repairs out of attempted return cases, plus non-returns | Change the exercise when recall of a line works only in the original setting |
| Did assistance help? | Which clue was opened, next action and eventual independent success | Replace clues that give an answer without explaining the fault |
| Was grading fair? | Valid alternatives rejected, faulty solutions accepted, runtime failures | Fix the verifier before counting player outcomes |

**Acceptance.** Demonstrate one full return session with unseen inputs. Review where players predicted correctly, failed or needed prompts. Record observations and sample sizes. Decide whether to revise or expand with Pranav. Keep doors open after missed visits.

### F · Prove variety before building a generator

Begin with two rules on Bellwood Road. The toll keeper charges once per wagon. The bakery pays per arrival. Ask players to carry the rule across settings and change it when evidence demands it. Keep the ferry as the later orchestration test.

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

The coding route is available from the finale and the Workshop. It assembles seven verified Python spells, runs six rescue incidents and exports a single reproducible Python program. The dialogue route remains available with its smaller report export.

Use the [final expedition](MASTER_PLAN.md#the-final-expedition--become-the-sage) as the integration test. Supply a self-contained source bundle, tools, budget and held-out cases. The player's system must cite evidence, handle uncertainty, reject a false claim, recover from failure and leave another player a solvable challenge.

**Acceptance.** Another person can run the exported project, reproduce its tests and identify its limits. An offline completion earns the same campaign outcome. Submitting a mission to the editorial queue is optional.

## Release checks

From `web/`, run `npm test`, `npm run build` and `npm run validate` for app changes. See the [web setup](../web/README.md) for prerequisites. Verify behavioral changes in a real browser, including a fresh profile, reload, failure, recovery, keyboard use and a narrow viewport. For curriculum work, check source IDs and levels, run the relevant reviewed Python examples in their stated environment and refresh any extracted depths affected. Record what was tested, what remains uncertain and the next decision in the handoff.

[Earlier interface proposal](archive/BUILD_PLAN.md) · [Historical design studies](DESIGN_NOTES.md) · [Mechanics research](GAME_MECHANICS_RESEARCH.md)
