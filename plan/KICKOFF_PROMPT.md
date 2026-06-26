# Claude Code Kickoff Prompt — AI Atlas (build phase)
*(paste everything below as the first message in a fresh session)*

---

You're continuing **AI Atlas** — an open-source, explorable **world map of AI knowledge** (Parts = territories, concepts = cities, every concept explained at five depth levels L1-L5). Repo: `D:\My-Projects\DataMaster`.

> **⚠️ DIRECTION CHANGE — 2026-06-26 (read before the "Locked decisions" below).** The map's look pivoted from *procedural / no raster art* to **art-first: illustrative, fun, educational — a game-like learning experience.** The "Dark-only, all procedural, no raster art / maintainability over aesthetics" decision below is **SUPERSEDED for the map**. A brainstorm on the game-like learning experience is **PENDING** (Pranav is leading it) — do NOT build the procedural world map until it lands. The data pipeline, the L1-L5 depth-as-format model, and the content all still stand.

**Read these first, in order:**
1. `plan/BUILD_PLAN.md` — the sprint-by-sprint build plan. **This is the source of truth for what to build next.**
2. `plan/DESIGN_NOTES.md` — full design specs (world map, destination page, journeys, design system) with the actual algorithms.
3. `references/README.md` — the visual direction (manifest of the reference images; drop the image files into `references/` if not already there).
4. `plan/MASTER_PLAN.md` + `plan/CONTENT_INDEX.md` — original vision + canonical node index.

## Current state (June 2026)

- **Content is DONE:** 115 nodes complete and verified (Parts 0-12 + Appendix A, every node L1-L5 with runnable, tested L5 Python). Lives in `volumes/Part*.md` + `volumes/AppendixA_*.md`. (Legacy `volumes/Volume_*.md` are superseded — ignore them.)
- **Product was redesigned** from a docs site into the world-map experience. The depth levels are *different formats*: L1 prose, **L2 mechanism diagram**, L3 equations, L4 history, L5 code.
- **Sprint 1a + 1b done:** `pipeline/parse_nodes.py` → `pipeline/out/atlas.json` (115 nodes). `pipeline/derive_graph.py` → `pipeline/out/graph.json` (typed edges, PageRank importance, golden-angle territory colors, two-pass build-time force layout x/y, concave-hull territory paths) + enriched `atlas.json` + `map_preview.svg`. `pipeline/build_preview.py` → throwaway `atlas_preview.html`. **Sprint 1c (journeys) not built yet.** NOTE: `map_preview.svg` is a geometry-debug render, not the UI — and per the direction change above the map's final look is art-first, pending brainstorm.
- Existing FAISS RAG backend (`app.py`, `1_ingest.py`, `2_embed.py`) works but calls OpenAI directly — to be rewritten for OpenRouter in a later sprint.

## Locked decisions (don't relitigate)

- **Astro 6 + Starlight** (Starlight kept for Pagefind search + token bridge + glossary pages; custom full-bleed Astro layouts for the hero surfaces).
- **Layout + journeys are build-time artifacts** (Python pipeline emits x/y positions, territory hull SVG paths, importance scores, golden-angle territory colors, and `journeys.json`). The browser renders precomputed geometry — zero runtime graph work. This is what scales 115 → 500+ nodes.
- **Map render:** SVG + `d3-zoom` + semantic LOD. Cytoscape dropped from runtime. WebGL (Sigma) only past ~2k nodes.
- **Dark-only**, near-black `#0d0f14` + brass/gold + parchment cards. All procedural (CSS + SVG `feTurbulence`), no raster art.
- **Client state** via `nanostores` + `@nanostores/persistent` (localStorage, no backend).
- **Everything data-driven** from `atlas.json` / `graph.json` / `journeys.json`. Never hardcode layouts around example concepts.
- **LLM calls via OpenRouter** (`anthropic/claude-sonnet-4-6`; verify it's current).

## What's next (per `plan/BUILD_PLAN.md`)

**Finish Sprint 1:** extend the pipeline beyond the lean parser —
- `parse_nodes.py`: add structured `papers[]`/`misconceptions[]`/`study_materials{}`, capture each L5 block's stdout + a `pyodide_runnable` flag (no `torch`), render level markdown → HTML.
- `derive_graph.py` (DONE 2026-06-26): typed+weighted edges, PageRank importance, territory metadata + golden-angle colors, two-pass build-time force layout (networkx, warm-started) → x/y, `shapely.concave_hull` → territory `hullPath`.
- `build_journeys.py` (new): SCC → topo → critical-path pruning → `journeys.json` + `search.json`.

Then **Sprint 2** = the destination (node) page in Astro.

## Working agreement (Pranav's style)

- Architecture-first. Draft the approach in plain text, state tradeoffs, get a green light before writing big code. Achievable sprints with frequent testing — never a 500-line dump without checkpoints.
- **No AI attribution in commits.** Ever. Commits read as written by Pranav.
- Use " -- " not em dashes. Direct, casual tone.
- This project has **autonomy latitude** — make educated guesses, only stop for genuine/hard-to-reverse forks.

Start by reading `plan/BUILD_PLAN.md`, confirm the current state matches the repo, then propose the first concrete step of finishing Sprint 1.
