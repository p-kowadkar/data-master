> **Historical snapshot.** Kept for prior decisions and implementation notes. Follow the [current master plan](../MASTER_PLAN.md) and [current handoff](../KICKOFF_PROMPT.md) for new work.

# AI Atlas — Interface Layer Build Plan (v2: World-Map Redesign)

> **📌 SUPERSEDED — 2026-07-02.** The "pending brainstorm" mentioned in the direction-change note below happened and resolved: game-first, still fully procedural (no hand-painted art after all), built as cartography not a graph UI. A working vertical slice exists at `web/` (Vite + React + TS, not Astro). Read `plan/KICKOFF_PROMPT.md` for the current, accurate state and build plan. This file is kept for the Sprint 1 pipeline work and design thinking, which is parked, not deleted — but its stack choices and locked decisions below are no longer current.

> **⚠️ DIRECTION CHANGE — 2026-06-26.** The map's visual direction pivoted from *procedural / data-driven, no raster art* to **art-first: illustrative, fun, and educational — a game-like learning experience.** The "all-procedural / no-raster-art / maintainability-over-aesthetics" calls in the design below are NO LONGER the agreed look for the map; **Sprint 4 (procedural SVG world map) is ON HOLD** pending a brainstorm on the game-like learning layer (Pranav is leading that). What still holds: the data pipeline (`atlas.json` / `graph.json` / `journeys.json`) feeds *any* visual direction, so Sprint 1 is not wasted; the L1-L5 depth-as-format model, the content, and the territory / city / journey concepts all stand. **Status:** Sprint 1a (parser) + 1b (graph + geometry) done; 1c (journeys) not built yet.

## Context

The **115 fully-written** AI Atlas content nodes (Parts 0-12 + AppendixA, every node L1-L5 with verified L5 code) are committed. This plan builds the interface layer on top of them. After a design pass against reference art, the product is no longer a docs site — it's an **explorable fantasy world map of AI knowledge**: Parts become Territories, concept nodes become cities/observatories/ports, navigation feels like traveling, and the L1-L5 depth levels are *different formats* (L1 prose, L2 mechanism-diagram, L3 equations, L4 history, L5 runnable code), not just denser text.

The architectural keystone from the design pass: **the Python pipeline produces geometry and journeys as build-time artifacts, so the browser does zero layout/graph work and the whole thing stays data-driven from 115 → 500+ nodes.** Layout is data, not runtime behavior.

Node count note: the index claims 150 (= 115 real nodes + 34 Appendix B glossary terms + a phantom Part-4 "Chapter 5"). The pipeline reports truth per-Part. Content is complete and rich, **not** stubs.

## Locked decisions

- **Product:** explorable world map. Two-level drill: **World → Territory → Destination (node page)**. Auto-generated guided **Journeys**, an **Explorer Journal** (visited/completed/unlocked, client-side), progressive L1-L5 depth, paper trail, recommended-next, breadcrumbs.
- **Visual identity:** "Gemini structure + ChatGPT palette." Dark-only (near-black `#0d0f14`, brass/gold accents, parchment cards). All procedural — **no raster art, no hand-placed coordinates**. Build the feeling from CSS + inline SVG filters (`feTurbulence` parchment), not images.
- **Frontend:** Astro 6 + Starlight. Starlight kept for **Pagefind search + token bridge + glossary/contributor pages**; the landing/territory/destination heroes are **custom full-bleed Astro layouts** (drop Starlight chrome). React islands only where state/events live.
- **Layout & journeys are build-time** (Python pipeline), emitted as JSON. Browser renders precomputed geometry.
- **Map render:** SVG + `d3-zoom` single-transform + semantic LOD (CSS class per zoom band). Reserve WebGL (Sigma) only past ~2k nodes — not needed at 500. **Cytoscape dropped from runtime.**
- **Territory colors generated** via golden-angle (`hue = hash(territory_id) * 137.508 mod 360`), low saturation, surfaced as `accent_hsl`/`tint_hsl` fields — scales to any N with zero per-Part work.
- **LLM calls via OpenRouter** (`anthropic/claude-sonnet-4-6`; verify current). Existing `app.py` (OpenAI `gpt-4o`) gets rewritten.
- **Client state:** localStorage via `nanostores` + `@nanostores/persistent` (no backend, no auth). Inline `<head>` script to avoid unlock/progress hydration flicker.
- **Defaults I chose** (reversible config, flagged for later tuning): completion = "reached L3"; map **default-unlocked** with an optional opt-in "Journey mode" gating toggle (default-locked annoys the look-something-up use case); ~15-25 auto-journeys at 115 nodes; display font **Cinzel** (one-token swap if it feels wrong).

## Repo layout (monorepo)

```
DataMaster/
  volumes/                 # 115 nodes (source of truth)
  pipeline/                # Sprint 1 — parser + geometry + journeys -> out/*.json
    parse_nodes.py         # 1a: markdown -> structured records + raw edges + validation
    derive_graph.py        # 1b: typed/weighted edges, importance, territories, layout(x/y), hulls
    build_journeys.py      # 1c: SCC -> topo -> critical-path -> journeys.json
    schema.py              # dataclasses / JSON schema (single source of truth)
    out/atlas.json, graph.json, journeys.json, search.json, validation_report.json   # gitignored
  backend/                 # relocate existing scripts
    app.py                 # rewrite: OpenRouter + streaming + (node_id, level) citations + CORS
    ingest_nodes.py        # replaces 1_ingest.py — one Document per node+depth-level
    embed.py               # = current 2_embed.py, reused as-is (BGE + FAISS)
  web/                     # Astro 6 + Starlight (Sprints 2+)
    src/styles/atlas-tokens.css, starlight-overrides.css
    src/components/         # ScrollPanel, BrassFrame, DepthBadge, DepthSwitcher, RoadLine,
                            #   Sigil, NodeCard, PaperTrail, Breadcrumbs (mostly static Astro)
    src/components/islands/ # MapCanvas, NeighborGraph, CodeRunner, JournalPanel, SearchScroll, Chat
  docs/DESIGN_NOTES.md     # the 4 design specs, persisted as reference
  LICENSE, CONTRIBUTING.md # add in Sprint 2 (open-source from day one)
```

## Critical files to reuse

- `_verify_code.py` — reuse its ```` ```python ```` extractor + header-backtrack; **lift its exec-in-sandbox loop** to capture L5 stdout and detect `import torch` (→ `pyodide_runnable`).
- `2_embed.py` — reuse as-is in `backend/embed.py` (BGE `bge-large-en-v1.5` + FAISS `save_local`).
- `1_ingest.py` — replace with `backend/ingest_nodes.py` (node+level Documents).
- `app.py` — rewrite `/chat` (OpenRouter, stream, citations, CORS).
- `01_CONTENT_INDEX.md` — per-Part expected counts + `🔗` cross-links + flags.

---

## Sprint sequence (each ends runnable/testable)

### Sprint 1 — Content & Geometry Pipeline (Python, build-time) — split into 3 checkpoints

**1a · Parser → content + raw edges + validation.** Pure Python (stdlib + `re`). Parse every node in `volumes/Part*.md` + `AppendixA_*.md` (skip legacy `Volume_*.md`). Handle format variants: `## X.Y` / `## Chapter N:` / `## A.X` (synth `4.<n>` ids); optional metadata block (Part4 has none); bare vs suffixed `### L1..L5`; trailing-section drift (`Common misconceptions`, `Papers`, `Study Materials?`, `Read Next`/`Read next (graph edges)`). Per node emit: id, territory_id, title, **tagline** (parse L1 first sentence / blockquote), available_depths, levels L1-L5 (markdown→HTML at build with remark/rehype + remark-math/rehype-katex), **structured papers[]** (split `Author -- *Title* (year), arXiv:ID -- significance`), **misconceptions[]**, **study_materials{}**, tags/flags (CANON/SURFACE/OWNED/⏳), and L5 `{code, stdout (run once & capture), pyodide_runnable (no torch)}`. Raw edges from explicit `**Prerequisites:**`/`**Builds toward:**` wikilinks + `Read next` wikilinks; derive Part4's. **Testable:** `python pipeline/parse_nodes.py` → 115 records, Part-4/Chapter-5 flagged, dangling links listed, pytest on 3 fixtures (dotted/Chapter/A.x).

**1b · Graph derivation + geometry.** With `networkx` + `shapely`: type+weight edges (prerequisite{strong|link|sequential} / builds_toward / read_next); **importance** = PageRank on the *reversed* prerequisite DAG (+ degree, +CANON bonus); territory metadata (name, golden-angle `accent_hsl`/`tint_hsl`, cityCount, centroidAngle); **two-pass force layout** (Pass A: 14 territory super-nodes; Pass B: cities within each territory, `forceCollide` no-overlap), seeded + **warm-started** from the prior build's x/y for stable adds; **concave hulls** (`shapely.concave_hull`) → offset → smoothed SVG `hullPath` per territory; per-node `unlocks[]` (union of read_next+builds_toward targets). Enriches atlas.json/graph.json. **Testable:** positions deterministic across runs (git-diff stable); a quick matplotlib/SVG dump shows 14 non-overlapping territories.

**1c · Journeys.** SCC condensation (Tarjan) → DAG → topo order (Part.section tiebreak) → **critical-path pruning** (longest weighted prereq chain, MAX_STOPS=12, MIN_STOPS=4) → difficulty bucket (depth + part_spread + length) → hub dedup (cluster + Jaccard>0.8). Emit `journeys.json` (~15-25 journeys) + per-node `suggestedJourneyIds`. Also emit `search.json` (id, type, title, summary, territory, isHub, depths, flags, aliases, url). **Testable:** journeys.json has sane named roads ("The Road to Self-Attention", 4-12 stops, difficulty), no 30-stop slogs.

### Sprint 2 — Destination (node) page — the reading core
Astro + Starlight token bridge; custom destination layout. **DepthSwitcher** island (URL `?depth=l2`, keyboard 1-5, localStorage pref, presence-aware, all 5 panels SSR'd + CSS-toggled). Per-level renderers: L1/L4 prose, L3 KaTeX (build-time), L5 static highlighted code + **captured stdout** ("Expected output"). L2 = **NeighborGraph island** (auto local graph from graph.json, click-to-travel) + build-time mermaid passthrough where authored. Panels: Breadcrumbs, Hero (tagline/importance/canon-surface), Paper Trail (timeline cards), Related-Unlocks. Graceful empty-states. `LICENSE`+`CONTRIBUTING`. **Testable:** browse all 115 nodes, switch L1-L5 (formats change), math renders, captured output shows, neighbor graph navigates.

### Sprint 3 — Design system + landing scaffold
`atlas-tokens.css` (primitive/semantic/territory token layers, golden-angle colors, depth ramp), `starlight-overrides.css` (remap `--sl-*`, force dark). Self-hosted fonts (Cinzel display / Inter body / JetBrains mono). Motion tokens (transform/opacity only, `prefers-reduced-motion`). Primitive kit: ScrollPanel, BrassFrame/Cartouche, DepthBadge, RoadLine, Sigil (procedural per-territory emblem from seed), NodeCard, AffordanceBar. Static landing shell (welcome scroll + journal scroll + affordance bar) — no live map yet. **Testable:** landing renders on-brand desktop+mobile; Storybook-ish page shows every primitive themed by tokens.

### Sprint 4 — The World Map (signature surface)
`MapCanvas` island: SVG render of precomputed territories (hullPath + cartouche + Sigil), cities (glyphs sized by importance), roads (edges styled by type via RoadLine). `d3-zoom` single-transform pan/zoom; **semantic LOD** (`.lod-world/.lod-territory/.lod-detail` CSS classes by `transform.k`); procedural parchment (one shared `feTurbulence` rect). City = `<a href={node.url}>` (works without JS). Mobile **TerritoryIndex** accordion fallback (same data). `nanostores` atom for hovered/selected/zoom shared with search. **Testable:** pan/zoom the world, drill World→Territory, click city → destination; mobile shows territory list.

### Sprint 5 — Pyodide code runner
`CodeRunner` island: lazy-load Pyodide **on click only** for `pyodide_runnable` L5; captured-stdout is canonical for torch nodes (hide Run, offer copy + Colab). Shared worker, NumPy preloaded once. **Testable:** run a NumPy L5 in-browser; torch node shows captured output + copy.

### Sprint 6 — Journeys + Explorer Journal (the gamified layer)
`nanostores`+`@nanostores/persistent` state (`aiatlas:journal:v1`: visited/maxDepth, completed, unlocked, currentJourney, history, prefs) + tiny helper API. `JournalPanel` island (progress, next stop, unlock reward), "Where this path leads" roads from journeys.json, landing "Recently Discovered / Continue your journey", completion(≥L3)→unlock cascade. Inline `<head>` no-flash script. **Testable:** start a journey, advance stops, complete a node → neighbors unlock; reload without flicker.

### Sprint 7 — Search
`search.json` + **Fuse.js** island (`SearchScroll`): categorized Concepts/Destinations/Journeys, L1-L5 depth badges, "found in N territories", did-you-mean, alias/acronym resolution, **map highlight** on hover. Layer **Pagefind** for deep full-text. **Testable:** type "rope"/"MHA" → right node, category tabs, map pulses the territory.

### Sprint 8 — Node-aware RAG chat (backend, the "earn-later" tutor)
`backend/ingest_nodes.py` from atlas.json (one Document per depth level, rich metadata) → reuse `embed.py` → rebuild FAISS. Rewrite `/chat`: OpenRouter client, `stream=True`, citations to `(node_id, depth_level)`, CORS. `Chat` island streams + renders clickable citations deep-linking to `/atlas/<id>?depth=l3`. **Testable:** ask in UI, watch stream, click citation → right node+level.

### Sprint 9+ — Earned later
Authored hub mechanism diagrams (optional L2 React components for Attention/RLHF/RoPE/MoE…), learning-path enhancements, simulators, WebGL city layer only if >2k nodes.

---

## Full schema (Sprint 1 output — the data contract)

**atlas.json** (per node): `id, slug, title, territory_id, territoryLabel, partIndex, sectionIndex, tagline, summary, importance(0-1), glyph(city|observatory|library|port), canon_surface, is_surface, discovered_year, status, x, y, available_depths[], levels{l1..l5: {html, + l2.mermaid?, l5.{code,stdout,pyodide_runnable}}}, misconceptions[], papers[{title,authors,year,arxiv,significance,surface}], study_materials{book,video,blog,visual}, tags[], aliases[], unlocks[], suggestedJourneyIds[], url`.

**graph.json**: `nodes[{id,slug,title,territory_id,importance}]`, `edges[{source,target,type,weight}]` (typed+weighted), `territories[{id,name,centroid,bounds,hullPath,accent_hsl,tint_hsl,colorToken,cityCount,centroidAngle}]`, `dangling[]`.

**journeys.json**: `journeys[{id,title,slug,destinationId,destinationTerritory,difficulty,difficultyScore,stopCount,partSpread,stops[{nodeId,segment,optional}],segments[],unlockReward}]`, `generatedAt,nodeCount,version`.

**search.json**: one entry per node + journey (id,type,title,summary,territory,isHub,depths,flags,aliases,url).

## Library decisions (verified June 2026)

Python pipeline: `networkx` (layout, pagerank, SCC, journeys), `shapely 2.0+` (`concave_hull`), stdlib+`re`, existing `numpy`. Frontend: Astro 6 + `@astrojs/starlight` + `@astrojs/react`; `d3-zoom@3`, `d3-force@3` (or networkx-only build-time), `d3-delaunay@6` (optional), `concaveman@2` (if not using shapely), `nanostores`+`@nanostores/persistent`+`@nanostores/react`, `fuse.js`, Pagefind (via Starlight), Pyodide 0.28/0.29 (lazy), `remark-math`+`rehype-katex`, `mermaid` (build-time SSR for ~5 authored diagrams). **Dropped:** Cytoscape/fcose from runtime; `hull.js` (deprecated); `react-svg-pan-zoom`.

## Verification (end-to-end)
- **Sprint 1:** run each stage; confirm 115 nodes, deterministic layout (stable git diff), ~15-25 sane journeys, all four JSONs valid; pytest fixtures pass; eyeball a few records vs source.
- **Sprints 2-7:** `npm run dev`; verify depth-as-format switching, KaTeX, captured stdout + Pyodide run, world map pan/zoom/drill + mobile list, journey progress + unlock without flicker, categorized search + map highlight.
- **Sprint 8:** rebuild FAISS, `curl /chat` for node+level citations, then stream + citation deep-links from UI.

## Constraints honored throughout
No AI attribution in any commit. OpenRouter for all LLM calls (model strings carry a verify-current comment). LICENSE + CONTRIBUTING by Sprint 2. Maintainability over aesthetics; reusable components; mobile-aware; subtle/performant motion.
