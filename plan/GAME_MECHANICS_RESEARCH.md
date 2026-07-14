# AI Atlas — Game Mechanics Research (2026-07-14 pass)

> **What this file is:** the full findings from a research/brainstorm pass run on 2026-07-14, web-grounded (search dates July 2026), BEFORE it was known that a separate work session had already resolved the map-visual and assessment-format questions and shipped a working vertical slice at `web/`. Reconciled against that reality in `plan/KICKOFF_PROMPT.md` — **that file is authoritative for what was actually adopted.** This file is the archive: full detail + citations, including the parts that turned out to be dead ends, kept for the record and in case a future scale-up reopens them.

---

## What's dead (conflicts with locked decisions in KICKOFF_PROMPT.md) — summarized, not adopted

**Map tech (Leaflet + CRS.Simple + tile pyramid).** Moot — `web/` already solved pannable/zoomable cartography procedurally (hand-authored SVG, coastline generator, journey spline, fog roads), so there's no raster art to host and no tiling problem to solve. If the project ever needs illustrated raster art at real scale, the finding stands: Leaflet + `CRS.Simple` + a `libvips dzsave`/gdal2tiles tile pyramid is what real game maps use (Zelda Dungeon, Kongying Tavern's Genshin map, Teyvat.moe all confirmed on Leaflet), scene-per-territory beats one seamless deep-zoom pyramid for a small team, and canvas `destination-out` compositing is the practical fog-of-war technique. Sources: [Leaflet CRS.Simple](https://leafletjs.com/examples/crs-simple/crs-simple.html), [Zelda Dungeon maps](https://github.com/zeldadungeon/maps), [Kongying Tavern](https://github.com/kongying-tavern/map_front_v3), [fog-of-war via canvas](https://www.agalera.eu/leaflet-fog-of-war/).

**AI art pipeline (FLUX.2 + ControlNet + style LoRA).** Directly contradicts "No hand-painted or raster art in v1" — not adopted, not to be relitigated per the locked decisions. If ever revisited: FLUX.2 klein (Apache 2.0, clean for an OSS repo) conditioned on a layout render (our own procedural geometry rendered as lineart) via ControlNet-union, plus a self-trained style LoRA for consistency across territories and over time, was the recommended workflow — genuinely resolves the "art vs. scales-to-500" tension because new territories get inpainted into the master canvas conditioned on the same layout data that drives everything else. Sources: [FLUX.2 klein](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B), [FLUX.2-dev ControlNet-union](https://huggingface.co/alibaba-pai/FLUX.2-dev-Fun-Controlnet-Union), [licensing verdict — FLUX.2 klein / Qwen-Image both Apache 2.0](https://github.com/QwenLM/Qwen-Image/blob/main/LICENSE).

**MCQ-style quiz generation.** Contradicts "Real retrieval gates in v1, not quizzes." Not adopted for gate mechanics. The one piece that *did* survive in modified form: the misconception-grounded-distractor research is now used as failure-feedback copy (see below), not as a question format.

---

## What's adopted — full detail

### 1. Spaced review via FSRS (fading + patrol routes)

Anki's current default scheduler. Old SM-2 has a permanent "ease hell" failure mode — a card that lapses non-consecutively enough times gets stuck over-reviewing forever. FSRS instead fits a 3-variable memory model (Retrievability, Stability, Difficulty) to the learner's own review history — 20–30% fewer reviews for the same retention, no degenerate stuck state. Mature OSS implementations exist (`ts-fsrs`).

**How it plugs into AI Atlas:** a "patrol route" isn't a new content format — it's the *same* real Pyodide gate a node already has, re-surfaced on an FSRS-computed schedule once the node has been cleared. Zero new authoring per node; this is pure scheduling logic layered on the existing gate mechanic. Becomes relevant once there's more than one clearable node — i.e., right after Sprint C, when the second gate exists.

Sources: [Anki's own explanation](https://faqs.ankiweb.net/what-spaced-repetition-algorithm) · [FSRS vs SM-2](https://memoforge.app/blog/fsrs-vs-sm2-anki-algorithm-guide-2025/) · [HN engineering discussion](https://news.ycombinator.com/item?id=42908863)

### 2. Client-side mastery estimation: ELO scalar + FIRe partial credit

Three options were compared for tracking "how well does the learner know skill X" across a prerequisite graph, entirely client-side (no backend):

- **ELO-style scalar per skill** — literally Duolingo's original "Birdbrain" v1: two numbers (learner ability, exercise difficulty), updated like a chess rating after every attempt. Cheap, no matrix math, exactly the right complexity for a solo build. Use: answers "is the learner ready to *attempt* this gate" (prerequisite check).
- **Bayesian Knowledge Tracing** — closed-form Bayesian update, ~20 lines of JS, but assumes skill independence and has no built-in forgetting (would need FSRS bolted on anyway). Considered, not the pick — redundant once FSRS is already in the stack.
- **Math Academy's FIRe (Fractional Implicit Repetition)** — when a learner clears a downstream/harder skill, its prerequisites get *partial* credit proportional to how well-timed that implicit review was, rather than requiring every prerequisite to be separately re-tested. This is the piece that solves "N skills is too many to track independently" for a growing graph — genuinely designed for prerequisite-DAG structures, not isolated flashcards.

**Recommended combination:** ELO scalar answers "ready to attempt," FSRS memory-state per *mastered* skill answers "when does it need review," FIRe-style propagation gives prerequisites partial credit when a downstream skill is cleared. Relevant once the graph has real structure — i.e., past the single-node vertical slice.

Sources: [IEEE Spectrum on Duolingo's Birdbrain](https://spectrum.ieee.org/duolingo) · [Math Academy technical deep-dive incl. FIRe](https://frankhecker.com/2025/02/14/math-academy-part-7/) · [BKT formulas + weaknesses](https://www.emergentmind.com/topics/bayesian-knowledge-tracing)

### 3. Misconception-grounded failure feedback

When a real gate submission fails, name the *specific* shaky prerequisite or misconception it reflects, rather than a generic "incorrect." This is directly evidenced by Kapur's productive-failure research (struggle → awareness of the specific gap → instruction that resolves it beats generic correction) and by 2025–2026 work on formalizing skill-gap descriptions from prerequisite graphs. Our content already has a hand-written Misconceptions section per node — exactly the raw material this needs. The format doesn't change (still a real execution check), only the failure copy gets smarter: detect which known-wrong pattern the submission's actual output matches, and surface that misconception's explanation instead of a blank "try again."

Sources: [Kapur publications](https://www.manukapur.com/publications/) · [Kapur interview 2025](https://blogs.imperial.ac.uk/education-research/2025/10/20/learning-through-failure-professor-manu-kapur-on-turning-setbacks-into-success/) · [skill-gap description from prerequisite graphs](https://arxiv.org/pdf/2606.10736)

### 4. LLM-assisted (not LLM-graded) gate authoring at scale

The hard part of "real gates, not quizzes" is that hand-tuning one gate (the Attention √d_k scaling check) already took real design iteration per Sprint C's own DoD ("expect at least one round of difficulty tuning"). That doesn't scale to 115+ nodes by hand. The assessment-generation research found a workflow that stays 100% execution-graded: an LLM proposes *mutations* of a node's already-verified L5 code (off-by-one, wrong axis, missing normalization); a build-time runner *executes* the reference and every mutant for real; the actual captured stdout becomes the ground truth for predict-the-output and modify-to-target challenges. No hallucinated expected output, ever — validity comes from execution, not from the model's claim. Distractor "wrong answers" for predict-output formats are the real outputs of other plausible mutants, not invented text.

This is a future scale-up tool, not immediate Sprint A/B/C work — but worth knowing it exists before hand-authoring gate #2 through #115 one at a time.

Pitfalls to carry forward: never compare stdout with raw string equality (normalize whitespace, use float tolerance); grade modify-to-target by *behavior* (re-execute and compare output), never by code diff, since multiple valid solutions exist; re-verify the whole gate bank inside Pyodide specifically, not just CPython, since NumPy version drift between Pyodide and the build environment can silently break a comparator.

Sources: [BugSpotter — mutation-based code exercise generation, validated against outcomes](https://arxiv.org/pdf/2411.14303) · [autograder comparator practice](https://autograder-tests.readthedocs.io/en/latest/comparison.html)

### 5. Motivation layer: relics, map export, seals — kept because they don't require art or quiz formats

- **Relics** — landmark papers become collectibles, unlocked on gate-clear. Grounded in real set-completion psychology; unlike points, the "collectible" is real content (a paper), so it can't degrade into empty reward-chasing. Implementation: an unlock flag + a gallery view, no art assets.
- **Map/route export** — export the learner's own rendered SVG state (their charted progress) as a shareable image. Direct analogue to Strava's proven pride-driven share loop (intrinsic sharing measurably outperforms incentivized referrals). Pure client-side SVG-to-image, no backend, no art.
- **Seals / mastery tiers** — collapse the 5 depth levels into a small number of visible badge tiers (à la Khan Academy's 3-tier Familiar/Proficient/Mastery, which is what they kept *after* removing their fuller knowledge-map UI for being too much). Render with the existing capped glyph kit — procedural SVG, not new art.

Sources: [Strava-style social/viral loops](https://www.tapp.so/blog/social-viral-loops-for-apps/) · [Khan Academy mastery levels](https://support.khanacademy.org/hc/en-us/articles/5548760867853--How-do-Khan-Academy-s-Mastery-levels-work) · [Khan Academy removed its knowledge map](https://support.khanacademy.org/hc/en-us/community/posts/360027982751-What-happened-to-the-knowledge-map)

---

## Explicit kill list (guardrails against reinventing these)

| Mechanic | Verdict | Why |
|---|---|---|
| Hearts/energy gating *reading* access | **KILL** | Exactly Duolingo's July 2025 backlash mechanism (energy depletes regardless of correctness, caps free access). Directly contradicts "reading is never gated." |
| Streaks (zero-tolerance daily counter) | **KILL as designed** | Duolingo's most-documented anxiety vector; some users report genuine stress over multi-year streaks. If any cadence signal is wanted later, use a forgiving/soft version — a single missed day doesn't meaningfully hurt habit formation per the cited research. |
| XP / points-per-time as the primary visible metric | **KILL** | Directly contradicts "reward mastery, not time-on-app"; meta-analyses show points/badges measurably shift focus onto the reward instead of the learning. |
| Leaderboards | **KILL for v1** | Documented to *lower* performance for non-competitive learners; the version that works better (relative/nearby-only) needs a live population + accounts, which the project explicitly doesn't have. |
| Placement/diagnostic trial via rapid-fire MCQ | **KILL/defer** | Conflicts with "real gates, not quizzes" even harder than the general quiz-bank idea — a real-execution-style placement trial would be heavy to build pre-launch and low payoff since reading is already ungated. |
| Fog-of-war on travel (not reading) | **Independently validated, already built** | `web/`'s fog roads already do this. Confirmed by the metroidvania-gating literature and by the Duolingo counter-example (the thing that fails is gating *access*, not gating *travel/progression*). |

---

## Full source list

Map tech: [Leaflet CRS.Simple](https://leafletjs.com/examples/crs-simple/crs-simple.html), [Zelda Dungeon maps](https://github.com/zeldadungeon/maps), [Kongying Tavern](https://github.com/kongying-tavern/map_front_v3), [Teyvat.moe](https://github.com/EliteMasterEric/Teyvat.moe), [gdal2tiles-leaflet](https://github.com/commenthol/gdal2tiles-leaflet), [OpenSeadragon](https://github.com/openseadragon/openseadragon/releases), [fog of war techniques](https://www.agalera.eu/leaflet-fog-of-war/), [iOS canvas limits](https://pqina.nl/blog/canvas-area-exceeds-the-maximum-limit/).

Art pipeline: [FLUX.2 announcement](https://bfl.ai/blog/flux-2), [FLUX.2-klein-4B](https://huggingface.co/black-forest-labs/FLUX.2-klein-4B), [Qwen-Image](https://github.com/QwenLM/Qwen-Image), [ControlNet sketch-to-image](https://botmonster.com/ai/stable-diffusion-controlnet-generate-images-sketches-depth-maps/), [inpainting/outpainting 2026 roundup](https://upsampler.com/blog/best-ai-inpainting-outpainting-tools-online-free-2026), [licensing comparison](https://terms.law/ai-output-rights/stable-diffusion/), [Inkarnate bans AI art](https://blizzardwatch.com/2025/10/09/tabletop-map-making-website-inkarnate-allows-bans-ai-generated-art-user-driven-win-human-artists/).

Mechanics: [Duolingo energy backlash](https://www.myengineeringbuddy.com/blog/duolingo-reviews-pricing-alternatives-what-you-actually-need-to-know-in-2026/), [Math Academy how it works](https://www.mathacademy.com/how-it-works), [Math Academy FIRe deep-dive](https://frankhecker.com/2025/02/14/math-academy-part-7/), [Brilliant](https://brilliant.org/about/), [FSRS vs SM-2](https://memoforge.app/blog/fsrs-vs-sm2-anki-algorithm-guide-2025/), [metroidvania gating framework](https://www.researchgate.net/publication/346540910_A_Framework_for_Metroidvania_Games), [Khan Academy knowledge map removed](https://support.khanacademy.org/hc/en-us/community/posts/360027982751-What-happened-to-the-knowledge-map), [Kapur productive failure](https://www.manukapur.com/publications/), [K-12 gamification meta-analysis 2025](https://onlinelibrary.wiley.com/doi/10.1002/pits.70056), [Strava-style viral loops](https://www.tapp.so/blog/social-viral-loops-for-apps/), [leaderboard downsides](https://www.sciencedirect.com/science/article/abs/pii/S1041608024001651).

Assessment generation: [PLOS One LLM-MCQ meta-analysis](https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0340277), [Item-Writing-Flaws study, distractor quality](https://dl.acm.org/doi/10.1145/3657604.3664714), [misconception-grounded distractors, DiVERT](https://aclanthology.org/2024.emnlp-main.512/), [BugSpotter mutation-based code exercises](https://arxiv.org/pdf/2411.14303), [Parsons problems evidence](https://dl.acm.org/doi/10.1145/3571785.3574127), [mdbook-quiz — closest OSS precedent for git-reviewed question banks](https://github.com/cognitive-engineering-lab/mdbook-quiz).
