> **Historical snapshot.** Kept for prior decisions and implementation notes. Follow the [current master plan](../MASTER_PLAN.md) and [current handoff](../KICKOFF_PROMPT.md) for new work.

# Claude Code Kickoff Prompt — AI Atlas (build phase)
*(paste everything below as the first message in a fresh session)*

---

You're continuing **AI Atlas** — an open-source, explorable, game-first world map of AI knowledge. Repo: `D:\My-Projects\DataMaster`. This file supersedes the direction described in `plan/MASTER_PLAN.md`, `plan/BUILD_PLAN.md`, and `plan/DESIGN_NOTES.md` for everything below. Read this file in full before touching those.

**Expansion design, 21 December 2026.** [A living world and its Sage](../LIVING_WORLD_AND_SAGE.md) covers the eight playstyles, the lighthouse and ferry playtests, the shared mission brief for Claude and Codex, and a proposed Firecrawl and LLM workflow for growing the world. Use it for future content and design discussions. The v1 implementation scope below stays in place.

## Why this file exists (read before anything else)

`BUILD_PLAN.md` and `DESIGN_NOTES.md` describe a v2 world-map plan — Astro 6 + Starlight, d3-zoom, a Python pipeline (networkx + shapely) computing PageRank importance and force-layout positions into `atlas.json`/`graph.json`/`journeys.json`. Sprint 1a (parser) and 1b (graph + geometry) were actually built. Then, on 2026-06-26, both docs were flagged with a banner: the map's visual direction was paused pending a brainstorm on a game-like learning layer, and the procedural world map was explicitly not to be built until that brainstorm landed.

**That brainstorm happened and resolved.** It is not reflected in `plan/` anywhere except this file. The resolution: game-first, not docs-first — and the map stays fully procedural (no hand-painted art), just built as cartography (territories, roads, landmarks) instead of a graph UI (boxes, edges, force layout). A working vertical slice was then built on top of that resolution, reviewed, and is sitting in this repo at `web/` right now.

**Practical consequence:** don't build Astro. Don't build d3-zoom. Don't resurrect the networkx/shapely force-layout pipeline for the map. `web/` is real, built, working code — read it before writing anything.

**2026-07-14 update:** a separate research/brainstorm pass (illustrated art, quiz-based assessment, Astro+Leaflet) ran without knowledge of the above resolution and reached opposite conclusions on art and assessment format. Reconciled as a **merge**: the procedural, real-gates core above stays exactly as-is (not relitigated), and specific mechanics that don't conflict with it were grafted in — see "Mechanics roadmap additions" below, after Sprint C. Full research archive with citations: `plan/GAME_MECHANICS_RESEARCH.md` (includes what was explicitly rejected and why).

**2026-08-22 update: Sprint A is done.** Attention (4.4) is now enterable — real L1-L5 depth content, extracted byte-exact from `volumes/Part4_Transformer_Architecture.md` via a new `web/tools/extract_depths.py` (reuses `pipeline/parse_nodes.py`'s parser, per the advice below) into `web/public/depths/attention.json`, provenance-checked on every `npm run validate` by `web/tools/validate_depths.py`. Rendered by a new `DepthViewer.tsx` — one shared react-markdown + remark-math/rehype-katex + rehype-highlight pipeline for all five levels (real KaTeX math, real syntax-highlighted code, not per-level bespoke renderers) — reached via depth chips in `DetailPanel.tsx` that only appear once a `depths/<id>.json` actually exists; the other 4 nodes are untouched. Found and fixed a real bug along the way: the source markdown writes display equations as single-line `$$formula$$`, which remark-math parses as *inline* math, not block/display — fixed with a render-time normalization (skips code fences) that will matter for every future node with block equations, not just this one. Verified in a live browser (DOM/console inspection, not just `npm run build`) per the working agreement below.

**2026-08-23 update: Sprint B, Sprint C, and the gating closure are all done. This is v1** against the stated win condition below — verified live end-to-end, not just built. `web/src/atlas/pyodide.ts` lazy-loads Pyodide 314.0.4 (the version scheme changed after 0.29 — 314.x tracks CPython 3.14, verify before assuming an old `0.2x` string means anything) plus numpy (loaded explicitly; it ships in the distribution but isn't auto-imported) as a session singleton — measured cold start ~6.85s once, ~1ms every call after. `web/src/atlas/GateView.tsx` is the real Attention trial: since the shipped L5 code imports torch (which can't run in Pyodide), the gate is a torch-free numpy reimplementation of the identical mechanism, graded by executing the learner's fill against three different `(n_tokens, d_k)` shapes and comparing real numeric output — a hardcoded divisor passes at most one shape. `web/src/atlas/progress.ts` logs every attempt bucketed cleared-after-descent / cleared-by-guessing / bounced (localStorage) and tracks which depths were opened per concept (sessionStorage). **Passing the gate is now what actually opens the road**: `computeLockedIds` in `layout.ts` walks route order and locks everything after an unpassed gate; `App.tsx` centralizes the lock check in one guarded `onSelect` so it can't be bypassed from the map, the itinerary, or the next-waypoint card. All of it verified live in-browser: locked nodes are inert on a fresh session, a hardcoded near-miss answer (`sqrt(8)` as a literal constant) correctly bounces on the other two shapes, passing unlocks immediately with no reload, and the unlock persists across an actual reload. Pranav is testing this v1 next.

## Current state (as of 2026-07-02, see the 2026-08-22 note above for what's changed since)

- **Content is done and unchanged:** 115 real nodes (Parts 0-12 + AppendixA, every node L1-L5 with runnable, tested L5 Python) in `volumes/Part*.md` + `volumes/AppendixA_*.md`. `plan/CONTENT_INDEX.md` checks out at 150/150 (115 real nodes + 34 Appendix-B glossary terms + one phantom Part-4 "Chapter 5," per `BUILD_PLAN.md`'s own note). Legacy `volumes/Volume_*.md` are superseded — ignore them.
- **Product direction is resolved:** game-first. The map is explorable procedural cartography, not a docs site and not a node-graph diagram.
- **A vertical slice is built and working**, at `web/` — five real nodes forming "The Attention Route" (linear-algebra → embeddings → attention → transformer-block → transformers), rendered as a working map: two organic territories, curved trail roads, fog roads dissolving into the unknown for out-of-slice neighbors, five reusable landmark glyphs by node type, Attention marked as current destination, Transformers marked as capital. Reviewed twice, screenshots approved both times.
- **Stack, for real:** Vite + React + TypeScript + hand-authored SVG. Not Astro, not Starlight, not d3-zoom, not nanostores. `cd web && npm install && npm run dev`.
- **Data contract, for real:** `web/public/concepts.json` validated against `web/public/concepts.schema.json` (JSON Schema draft 2020-12) by `web/tools/validate_concepts.py` — structure plus semantic checks plus content provenance (opens the real `volumes/*.md` file for each node and confirms a heading matching `source.anchor` actually exists). Run `npm run validate` from `web/`. This is a *different, smaller* contract than the old pipeline's `atlas.json`/`graph.json` — see "parked" below.
- **Environment note:** on this machine, `python` is the working Python 3.11 binary; `python3` resolves to the Microsoft Store alias stub and fails. `web/package.json`'s validate script already accounts for this.

## What's parked, not deleted

- `pipeline/parse_nodes.py`, `pipeline/derive_graph.py`, and their outputs (`pipeline/out/*.json`) — the Astro-era pipeline. Not in use for the vertical slice. **`parse_nodes.py` specifically is worth reading before Sprint A below** — it already tackles L1-L5-out-of-markdown parsing (format variants, optional metadata blocks, bare vs. suffixed headers, trailing-section drift). Reusing what works there is a real time-save; don't rebuild a parser from scratch out of habit.
- `plan/BUILD_PLAN.md`, `plan/DESIGN_NOTES.md`, `plan/MASTER_PLAN.md` — earlier planning snapshots, kept for history and because some design thinking in `DESIGN_NOTES.md` (e.g. the concave-hull territory approach) may become relevant again at real scale. Not authoritative for current direction or stack.
- The Astro + Starlight + d3-zoom + networkx + shapely approach as a whole — not ruled out forever. If this project ever scales past the 5-node vertical slice toward the full 115 nodes, whether the hand-authored `web/` approach extends or the old pipeline's computed-layout approach takes over is a real, undecided fork. Don't resolve it by default; flag it and ask.

## Locked creative decisions (don't relitigate)

- **Game-first, not GfG/docs-first.**
- **Procedural cartography, not procedural graph UI:** regions, not boxes; roads, not edges; places, not cards. A capped, reusable visual kit — one coastline generator, one road-curve function, one fog treatment, five landmark glyphs (one per node type: foundation/representation/mechanism/structure/architecture). No bespoke per-node art. No sixth or seventh glyph. No force-directed layout, ever.
- **No hand-painted or raster art in v1.** Fully procedural — SVG, CSS, inline filters only.
- **Real retrieval gates in v1, not quizzes.** This is the load-bearing defense against the "rewards completion without understanding" trap (the thing Duolingo-style apps fall into). A gate has to require producing or executing something checked against real behavior — not picking from options, not a string match dressed up as a code editor.
- **v1 scope is exactly one vertical slice:** the 5-node Attention route. Multi-Head Attention stays a nested L4 chamber inside Attention — on the map it renders as a fogged, unselectable district, not a route stop — until a later expansion promotes it to its own node.
- **No Oracle, no backend, no accounts in v1.**
- **Win condition:** a playtester orients on the map with no help from you, voluntarily descends into the depth levels, clears the Attention gate by actually learning the material (not guessing), and continues toward Transformers.

## Next build: three sprints, each with a real Definition of Done

Work through these in order. Each has explicit acceptance criteria — treat every item as load-bearing. If something can only be done by cutting a corner (shortening real content, faking a check, skipping the measurement), that's a checkpoint to raise, not a decision to make silently and move on.

### Sprint A — Make Attention enterable (the depth renderer) — DONE 2026-08-22

Goal: descend from the map into a node and read its real L1-L5, for Attention only.

- Parse the real Attention section (node 4.4, heading "Chapter 4: Attention — The Core Mechanism") out of `volumes/Part4_Transformer_Architecture.md`. Read `pipeline/parse_nodes.py` first — see "parked," above.
- Render all five depth levels, each a genuinely distinct format: L1 plain prose, L3 real rendered math (not a plain-text approximation of equations), L5 the actual code from the source file, syntax-highlighted, unmodified.
- **Non-negotiable:** depth content is the real markdown content from the file, not a summary or a shortened stand-in "for now." Verify each level against the source the same way `validate_concepts.py` verifies provenance for node metadata — string-match the real content, don't eyeball it. If a depth level is long, render it long.
- Reachable by clicking the Attention node on the existing map. Don't rebuild the map to get there.

**DoD:** `npm run build` passes · all 5 levels render for Attention and are individually reachable · L5's rendered code matches the source file's L5 code exactly · switching depth is a client-side interaction, not a page reload · the rest of the map (other 4 nodes, fog roads, zoom controls) is untouched and still works.

### Sprint B — Pyodide, with a real go/no-go checkpoint — DONE 2026-08-23

Goal: get Python executing in-browser, and know its actual cost before building the gate on top of it.

- Load Pyodide, run one trivial Python snippet client-side, and **measure and report the cold-start time as a real number** — not "it works," an actual figure.
- This is a checkpoint, not a pass-through step. If the cold-start cost is bad enough to change the plan (lazy-load only on gate entry, an explicit loading state, a shared worker across the session), that's worth a short conversation before Sprint C starts, not something to quietly route around.

**DoD:** a real Python snippet executes in-browser and returns a real result · cold-start time is measured and reported as a number · a loading state exists so the UI doesn't appear frozen during the load.

### Sprint C — The Attention gate (the actual mechanic under test) — DONE 2026-08-23 (gating closure included)

Goal: the √d_k scaling code-fill gate on Attention, built for real.

- The learner fills in the scaling line of scaled dot-product attention. The submission runs in Pyodide and is checked against real numeric behavior — not a string match, not multiple choice wearing a code-editor costume.
- Instrument all three buckets from day one: **cleared-after-descent** (read depth levels first, then passed), **cleared-by-guessing** (passed without reading depth), **bounced** (didn't pass). This instrumentation is the actual signal the "real gates beat quizzes" bet depends on — the gate isn't done without it, even if the check itself works.
- **Non-negotiable:** the gate has to be genuinely resistant to guessing. If an early version can be brute-forced or pattern-matched without engaging with the variance argument for √d_k, that's a real design problem — flag it, don't ship it anyway because the code runs.

**DoD:** the gate is reachable from the Attention node · a correct submission passes by actually executing in Pyodide and checking real output · an incorrect one fails with real, specific feedback (not a silent no) · all three buckets log on every attempt · expect at least one round of difficulty tuning after your own first pass at it — that's normal for a mechanic like this, not a sign the first draft was wrong.

## Mechanics roadmap additions — 2026-07-14 research pass (merged onto the built core)

Not new sprints, not a reason to touch Sprint A/B/C. These are mechanics for *after* the single-gate vertical slice — once there's more than one clearable node to have a "graph" or a "schedule" over. Full detail + citations in `plan/GAME_MECHANICS_RESEARCH.md`. Everything below was checked against the two locked decisions above (no raster art, real gates not quizzes) — nothing here violates either.

- **Spaced review ("patrol routes") via FSRS**, not a homebrew decay function. A patrol re-triggers the *same* real Pyodide gate a node already has, on an FSRS-computed schedule — zero new content format, zero new authoring per node. Relevant starting the moment a second gate exists.
- **Client-side mastery tracking**: an ELO-style scalar per skill (two numbers, arithmetic — this is literally what Duolingo's original "Birdbrain" was) answers "is the learner ready to attempt this gate"; FSRS memory-state per *cleared* skill answers "when does it need review." Math Academy's **FIRe** — clearing a downstream skill gives its prerequisites partial credit — is the mechanism worth stealing once the prerequisite graph has real shape; it's specifically designed for DAG structures, not isolated flashcards.
- **Misconception-grounded failure feedback.** When a real gate submission fails, detect which documented misconception the actual (wrong) output pattern matches and surface *that* explanation, not a generic "incorrect." The content already has a hand-written Misconceptions section per node — this is free raw material, and it's evidence-backed (Kapur's productive-failure research: naming the specific gap beats generic correction). Doesn't change the check itself, only the failure copy.
- **LLM-assisted (never LLM-graded) gate authoring**, for when hand-tuning gate #2 through #115 one at a time (like Sprint C's Attention gate) stops scaling. The pattern that stays honest: an LLM proposes *mutations* of a node's already-verified L5 code; a build-time runner *executes* the reference and every mutant for real; captured stdout is the ground truth, never a model's claim about what the output should be. Not needed yet — worth knowing before hand-authoring gate #2.
- **Relics** (papers-as-collectibles, unlocked on gate-clear), **map/route export** (export the learner's own rendered SVG progress as a shareable image — the Strava pattern, intrinsic pride beats incentivized referral), and **seals** (collapse the 5 depth levels into a few visible mastery-tier badges, rendered with the existing capped glyph kit — no new art). All lightweight, all SVG/data-native, none require raster art or a quiz format.
- **Explicit kill list, so nobody reinvents these later:** hearts/energy gating *reading* access (this is precisely Duolingo's July 2025 backlash mechanism — directly contradicts the whole "reading is free" premise); punitive zero-tolerance streaks; XP/points-per-time as the primary visible metric (measurably shifts focus off learning in the cited meta-analyses); leaderboards (documented to lower performance for non-competitive learners, and needs accounts anyway, which this project doesn't have).

## Working agreement (Pranav's style, unchanged)

- Architecture-first. Draft the approach in plain text, state tradeoffs, get a green light before writing big code. Achievable sprints with frequent testing — never a large dump without a checkpoint.
- No AI attribution in commits. Ever. Commits read as written by Pranav.
- Use " -- " not em dashes. Direct, casual tone.
- Autonomy latitude on reversible, easy calls. Stop and ask for genuinely hard-to-reverse forks — the tech-stack/data-contract question under "What's parked" is exactly that kind of fork if it ever comes up again.

## Start here

1. Read this file in full.
2. `cd web && npm install && npm run build && npm run validate` — confirm the baseline is green before touching anything.
3. Skim `pipeline/parse_nodes.py` for reusable L1-L5 parsing logic.
4. Propose the concrete first step of Sprint A. Get a green light before writing the parser.
