# AI Atlas — Design Notes

> **📌 SUPERSEDED — 2026-07-02.** These specs assume the Astro + d3-zoom + networkx/shapely pipeline, which is parked. The current, working frontend is Vite + React + TS at `web/`. Read `plan/KICKOFF_PROMPT.md` for the current state. Kept here because some of this design thinking (e.g. concave-hull territories) may be worth revisiting if this ever scales past the 5-node vertical slice.

> Reference output from the parallel design pass (June 2026) that shaped the world-map redesign.
> Four specs: World Map + Territories, Destination Page, Journeys + Search + State, Design System.
> The build plan distills these; this file preserves the full algorithms and rationale.

---

## 1. World Map + Territories (web-grounded)
All versions confirmed. I have everything I need. Here's the design spec.

---

# DESIGN SPEC — World Map + Territory Surface (procedural, data-driven)

## 0. TL;DR recommendation (the opinionated core)

Build the layout **at build-time in the Python pipeline**, not in the browser. Run a **two-level force layout** (territory centroids first, then cities-within-territory) and write final `x/y` into `atlas.json`. The browser does **zero layout work** — it just renders precomputed coordinates into **SVG with a single CSS/`d3-zoom` transform**, draws territory landmasses as **smoothed concave hulls (`concaveman` + Catmull-Rom)**, and swaps detail by zoom level (semantic LOD). This is the single most important architectural call: **layout is data, not runtime behavior.** It makes the map deterministic, diff-able, instant to load, SSR-friendly, and trivially scalable to 500 nodes because the expensive part never ships to the client.

Reject the in-browser-fcose path as the primary. Keep Cytoscape **only** as an optional build-time layout engine if you want compound-node grouping for free, but do not ship it to render the world map.

---

## 1. LAYOUT — positioning 115 → 500 nodes into coherent territories

### Recommendation: two-pass, build-time, deterministic force layout (Python pipeline)

Don't run one giant force sim over all nodes and hope clusters emerge — that's the hairball failure mode. Force it structurally with two passes:

**Pass A — Territory macro-layout (14 super-nodes).** Collapse each Part into one super-node. Edge weight between Part *i* and Part *j* = count of cross-Part edges in `graph.json` (prerequisite/builds_toward/read_next). Run a force layout on just these 14 nodes (`d3-force` `forceManyBody` + `forceLink` + `forceCollide` sized by `sqrt(node_count)`). Output: a stable centroid per territory. 14 nodes settles in milliseconds and gives you a continent arrangement where related Parts (e.g. Math Plains ↔ DeepStat) sit adjacent because they actually share prerequisite edges. This is what makes it look *intentional* rather than random.

**Pass B — City micro-layout (within each territory, independently).** For each Part, take only its intra-Part subgraph, run a small force sim seeded at that Part's centroid from Pass A, with:
- `forceLink` on intra-Part edges (prerequisites pull dependent cities outward radially),
- `forceManyBody` (mild repulsion),
- `forceCollide` with radius = city glyph radius + label padding (this is your **no-overlap guarantee**),
- `forceRadial` weak pull toward the centroid to keep the cluster compact and roughly circular (→ clean hull later).

Because each Part is laid out in isolation around its own centroid, territories **cannot interleave** — Math cities never drift into Agent-Frontier space. That's the property fcose-with-compound-nodes struggles to maintain at scale (confirmed: fcose's compound grouping degrades "when there are a certain amount of edges/nodes" — [fcose issue #48](https://github.com/iVis-at-Bilkent/cytoscape.js-fcose/issues/48)).

**Determinism (mandatory).** Seed the RNG. d3-force is deterministic given identical input order + fixed initial positions + fixed `randomSource`. In Python, the cleanest path is to **run d3-force via Node in a build step**, OR port the handful of forces (they're ~150 lines) — but simpler: do Pass A/B with **`networkx` spring_layout (Fruchterman-Reingold) with a fixed `seed=`**, then a Python `forceCollide` post-pass (iterative overlap resolution, ~20 iterations) to kill remaining overlaps. networkx is already Python-native, keeps the whole pipeline in one language, and `seed=42` gives byte-identical output across runs → clean git diffs. Use d3-force-in-Node only if you find networkx's aesthetics lacking.

**Why build-time wins here specifically:**
- 500-node force sim that takes ~2s in-browser (jank, layout shift) takes the same 2s once, in CI, and ships as static JSON.
- Positions are reviewable in PRs — you can *see* when adding nodes moved a territory.
- SSR renders the real map (SEO, no flash-of-empty-map), React only hydrates interaction.

**Stable-add property (the 500-node scaling worry):** when nodes get added later, re-running shuffles everything → jarring. Mitigate cheaply: **persist each node's position as the seed for the next run** (warm-start). Store `x/y` from the last build, feed them back as initial positions, run only a few relaxation iterations. New nodes slot in near their prerequisites without relandscaping the whole world. This is the single most valuable robustness trick for the 115→500 journey — bake it into the pipeline now.

| Option | Verdict |
|---|---|
| Single global d3-force | Reject — hairball, territories bleed |
| d3-force-cluster / forceCluster | Usable for Pass B's radial pull, but two-pass is cleaner and more controllable |
| Cytoscape **fcose** with compound parent-per-Part | Reject as runtime; OK as *optional* build-time engine. Compound grouping unreliable at scale; pulls a heavy dep into the browser for no payoff |
| **Two-pass build-time (networkx/d3-force) + collide post-pass + warm-start** | **Recommended** |

---

## 2. TERRITORY SHAPES — organic landmass outlines, procedurally

### Recommendation: `concaveman` hull → outward offset → Catmull-Rom smoothing. Voronoi as the *backfill*, not the border.

`hull.js` is **deprecated** (npm explicitly flags it — [AndriiHeonia/hull](https://github.com/AndriiHeonia/hull)). Use **`concaveman` (v2.0.0, Mapbox, battle-tested in mapping)** as the hull engine.

Pipeline per territory (all build-time, emitted as an SVG path string in territory metadata):
1. Collect the Part's city `(x,y)` points.
2. `concaveman(points, concavity)` — `concavity ≈ 2` gives believable bays/inlets without spikes; `Infinity` = convex (boring). Tune one global value.
3. **Offset the hull outward** by ~1.5× city radius so coastlines don't clip the outermost cities.
4. **Smooth** the offset polygon with a **closed Catmull-Rom → cubic Bézier** conversion (this is the rounded-coastline trick; the convex-hull-smoothing gist demonstrates exactly this with `d3.polygonHull` + closed curve interpolation). Output one `<path d="...">`.
5. Edge case: a territory with 1–2 cities has no hull. **Fallback:** draw a procedural blob (circle + a couple of `feTurbulence`-displaced control points) around the centroid. Detect `pointCount < 3` and branch.

**Voronoi's actual role:** don't use Voronoi cells *as* the territory borders (they tile the whole plane with hard straight edges — looks like a political map, not a fantasy coastline). Instead use **`d3-delaunay` Voronoi (v6.0.4)** to assign the *empty background sea* — clip each territory's "sphere of influence" so two adjacent landmasses don't overlap, and to place ambient label/road anchors. Hull = the visible coastline; Voronoi = invisible territorial bounds that keep hulls from colliding.

**Readability at 500 nodes:** the hull is computed on *city centroids*, so its complexity scales with cities-per-territory (~8–35), not total nodes. A 500-node atlas still has ~14–20 territories, so you draw ~20 smooth landmass paths regardless. The *coastline* stays simple even as cities densify — that's the key scaling property. Add an alpha so overlapping influence zones blend rather than fight.

Metaball/blob-only (no hull) is tempting for organic feel but loses the "this region contains exactly these cities" legibility. Hull-of-real-points keeps the shape *meaningful*.

---

## 3. RENDER + PAN/ZOOM + SEMANTIC LOD

### Recommendation: **SVG + `d3-zoom` (v3) single-transform**, semantic LOD by zoom threshold. This carries you well past 500 nodes. Hold WebGL in reserve.

**Why SVG, not Canvas/WebGL, at this scale:** the real DOM-node count isn't 500 — it's ~20 territory paths + ~500 city glyphs + labels + roads ≈ 1,500–3,000 SVG elements. SVG handles that comfortably (the pain threshold is ~5–10k animated elements). SVG buys you: free hit-testing (city click → route, no spatial hash), CSS theming/hover, crisp text labels, trivial SSR, accessibility. Canvas/WebGL throw all of that away. Confirmed industry rule of thumb: reach for Canvas/WebGL only when element count or per-frame animation demands it — not the case here ([D3 SVG perf](https://blog.scottlogic.com/2014/09/19/d3-svg-chart-performance.html)).

**Pan/zoom mechanism:** one `<g transform>` driven by **`d3-zoom`** (geometric zoom — single matrix on the group, GPU-composited, 60fps trivially). Do **not** use `react-svg-pan-zoom` (heavier, opinionated UI chrome you don't want). d3-zoom is the standard, pairs with React via a `useEffect` ref attach, and lets you read `transform.k` to drive LOD.

**Semantic zoom (the World → Territory → Destination drill):** three LOD bands keyed off `transform.k`:
- **k < 0.6 (World):** territories only — landmass + name cartouche + city count. Cities hidden or rendered as faint dots. Roads = thick inter-territory trade routes.
- **0.6 ≤ k < 1.8 (Territory):** cities appear (fade-in via CSS opacity transition on a `data-lod` attr), city labels for high-importance nodes only, intra-territory roads visible.
- **k ≥ 1.8 (Destination approach):** all city labels, depth badges (L1–L5), hover previews. Click → navigate to the destination page.

Implement LOD as a **CSS class on the SVG root** (`.lod-world / .lod-territory / .lod-detail`) toggled by the zoom handler, with CSS rules controlling `display`/`opacity` per element class. This keeps React out of the per-frame loop entirely — zoom updates a transform string + one className, nothing re-renders. Critical for smoothness.

**Label collision at high zoom:** don't ship a collision lib. Gate labels by `node.importance` (precomputed centrality, §6) per LOD band — only top-N labels show until you're zoomed in enough that there's room. Cheap, deterministic, no runtime solver.

**The WebGL threshold (when to switch):** if the atlas grows past **~2,000 cities** *and* you want all glyphs visible simultaneously while panning, SVG hit-testing + reflow starts to strain. At that point swap the *glyph layer* (not the territory layer) to **Sigma.js v3 (WebGL, graphology-backed)** or a Canvas overlay, keeping territories as SVG underneath. Confirmed: Sigma is the practical pick above ~5k nodes ([PkgPulse 2026](https://www.pkgpulse.com/blog/cytoscape-vs-vis-network-vs-sigma-graph-visualization-javascript-2026)). Design the city-layer component behind an interface now so this is a swap, not a rewrite. You will not need it at 500.

---

## 4. PARCHMENT / FANTASY FEEL — no big images

All procedural, all themeable via CSS variables (matches the "ChatGPT palette" tokens):

- **Parchment fill / sea texture:** one `<filter>` with `feTurbulence` (`type="fractalNoise"`, `baseFrequency≈0.012`, `numOctaves="3"` — keep ≤3–4; gains vanish and cost climbs above that, [MDN feTurbulence](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/feTurbulence)) → `feColorMatrix`/`feComponentTransfer` to brass-tint → `feComposite` over the base near-black. **Render once into a single big `<rect>` behind everything**, NOT per-territory (per-element filters murder perf). One filtered rect = negligible cost.
- **Coastline ink edge:** territory `<path>` gets a double stroke — a soft brass outer glow + a thin dark "ink" inner stroke. Add `feDisplacementMap` driven by the same turbulence for a subtly rough, hand-drawn border ([rough borders technique](https://bengammon.co.uk/rough-css-borders/)). Apply the displacement to the *path*, gated off below a zoom level so it's cheap when zoomed out.
- **Grain overlay:** a single full-canvas `feTurbulence` rect at low opacity, `mix-blend-mode: overlay`, fixed in screen space (outside the zoom `<g>`) — cohesive film grain that doesn't scale with zoom.
- **Roads (journeys):** dotted/dashed brass `<path>` with `stroke-dasharray`; "stop count" rendered as small parchment cartouches at midpoint. Inter-territory roads thicker, intra-territory thinner. No texture needed — dash pattern reads as a trade route.
- **Label framing:** parchment "scroll" cartouche = a rounded `<rect>` with the turbulence fill + brass border behind each territory name. Reusable component.
- **Performance guardrail:** **exactly one** `feTurbulence` source, referenced by `filter:` where needed; never instantiate turbulence per node. Pre-flatten to a data-URI background if profiling shows filter cost on low-end mobile.

---

## 5. MOBILE FALLBACK

Below ~600px the procedural map is unreadable (territories collapse, labels overlap, pan/zoom fights native scroll). **Don't shrink the map — replace it with a structured list that reuses the identical data.**

**Mobile = "Territory Index" accordion.** Render `atlas.json` grouped by `node.territory`:
- One collapsible card per territory, sorted by Pass-A centroid angle (so the list order roughly traces the map clockwise — preserves spatial intuition).
- Each card header: territory name in a parchment cartouche + city count + a tiny inline SVG thumbnail of just that one hull (cheap, single path).
- Expanded: cities as rows, each with L1–L5 depth badge + importance indicator, tap → destination page.
- Top-level: the same categorized search (Concepts/Destinations/Journeys).

This is a separate React island (`<TerritoryIndex>`) selected by a CSS/JS breakpoint or `astro:media`. Zero new data — it's a different *view* of the same `atlas.json` + `graph.json`. Maintainability win: when the schema changes, both views update from one source.

---

## 6. COMPONENT ARCHITECTURE + DATA CONTRACT

### React islands (keep them few and fat-data, thin-logic)

```
WorldMap.astro            ← Astro page, SSR-renders the SVG skeleton from JSON
 ├─ <MapCanvas>           React island, client:visible — d3-zoom + LOD orchestration
 │    ├─ TerritoryLayer   SVG <path> per territory (hull) + cartouche   [pure, from props]
 │    ├─ RoadLayer        journey/edge <path>s                          [pure, from props]
 │    ├─ CityLayer        city glyphs + labels (LOD-gated)              [pure, from props]
 │    └─ (interface seam for future Sigma/Canvas swap of CityLayer)
 ├─ <SearchPanel>         React island — Pagefind-backed categorized search + map highlight
 └─ <TerritoryIndex>      React island — mobile fallback view
```

- **Hydration:** `MapCanvas` as `client:visible` (don't block first paint; SSR already drew the static map so there's no empty flash). `SearchPanel` `client:idle`. `TerritoryIndex` `client:media="(max-width:600px)"` so it doesn't ship JS on desktop.
- **State sharing:** a tiny **nanostores** atom for `selectedTerritory` / `hoveredCity` / `zoomLevel`, shared between `MapCanvas`, `SearchPanel`, and `TerritoryIndex` (search result → highlight on map). Nanostores is the Astro-blessed cross-island store; don't reach for Redux/Context across islands.
- **Routing on city click:** every city glyph is an `<a href={node.url}>` wrapping the SVG `<g>` (native navigation, works without JS, SSR-correct, accessible). The click handler only does pan-to-zoom *preview*; the anchor handles the real route to the destination page. No JS router needed — Astro static routes per node.

### Build-time vs runtime split

| Build-time (Python pipeline → JSON) | Runtime (browser) |
|---|---|
| Two-pass force layout → `x/y` per node | Apply `d3-zoom` transform |
| Collide resolution, warm-start from prior build | Toggle LOD classes |
| `concaveman` hull → offset → smoothed SVG path per territory | Render precomputed paths/glyphs |
| Centrality/importance scores | Fade labels by importance |
| Territory centroids, bounds, color token assignment | Hover/select highlight |
| Auto-generated journeys (topological walks of prerequisite graph) | Animate road draw on hover |

Do the hull math in Python too (there's a `concaveman` algorithm port, or use `shapely`'s `concave_hull` which ships in Shapely 2.0+ — already Python-native) so **the entire map geometry is one artifact** emitted by the pipeline. The browser never computes geometry. This is the maintainability keystone.

### REQUIRED NEW FIELDS — feedback into the Sprint 1 schema

**`atlas.json` (per node):**
| field | type | how derived |
|---|---|---|
| `territory` | string (Part id, e.g. `"math_plains"`) | from Part the chapter belongs to |
| `x`, `y` | float | Pass-B build-time layout (warm-started) |
| `importance` | float 0–1 | normalized centrality (degree or betweenness) on `graph.json`; drives glyph size + label LOD |
| `glyph` | enum (`city`/`observatory`/`library`/`port`) | rule from importance + edge mix (e.g. high out-degree prerequisite → "library"; leaf read_next → "port") |
| `url` | string | destination page route, e.g. `/atlas/{territory}/{slug}` |
| `depths` | `{L1:bool,...L5:bool}` | which depth formats exist (for badges) |

**`graph.json` — add a `territories` metadata block (NEW top-level key):**
| field | type | how derived |
|---|---|---|
| `id` | string | Part id |
| `name` | string | display name (e.g. "Mathematics Plains") |
| `centroid` | `{x,y}` | Pass-A layout |
| `bounds` | `{minX,minY,maxX,maxY}` | from member cities, for zoom-to-fit |
| `hullPath` | string (SVG `d`) | smoothed concave hull, build-time |
| `colorToken` | string | CSS var name from palette, assigned by stable index |
| `cityCount` | int | members |
| `centroidAngle` | float | for mobile list ordering |

Edges already carry `type` (prerequisite/builds_toward/read_next) — keep that; the RoadLayer styles dash/weight/color by `type`. The existing **dangling list** → render as faint "uncharted islands" off the main landmasses (nice touch, free from data you already have).

---

## 7. LIBRARY VERSIONS (verified on npm registry, June 2026) + deprecations

| Library | Version | Use | Note |
|---|---|---|---|
| **concaveman** | **2.0.0** | territory hulls (or `shapely.concave_hull` in Python) | maintained, Mapbox |
| **d3-delaunay** | **6.0.4** | Voronoi influence bounds, ambient anchors | |
| **d3-zoom** | **3.0.0** | pan/zoom single transform | the standard |
| **d3-force** | **3.0.0** | layout (if not networkx) | build-time only |
| **d3-polygon** | **3.0.1** | convex hull fallback, centroid math | |
| **graphology** | **0.26.0** | graph model if you adopt Sigma later | |
| **graphology-layout-forceatlas2** | **0.10.1** | alt build-time layout | optional |
| **sigma** | **3.0.3** | WebGL city layer — *reserve, >2k nodes only* | not needed at 500 |
| **cytoscape** / **cytoscape-fcose** | 3.34.0 / 2.2.0 | optional build-time compound layout only | do NOT ship to browser |
| `astro` | 6.x (`client:media` available) | islands + SSR | |
| nanostores | latest | cross-island state | Astro-recommended |

**Deprecated / avoid:**
- `hull.js` — **deprecated**, npm flags it. Use `concaveman`.
- `react-svg-pan-zoom` — not deprecated but wrong fit (heavy, UI chrome). Use raw `d3-zoom`.
- Shipping Cytoscape/fcose to the browser for the world map — over-weight, and fcose compound grouping is unreliable at scale.

---

## 8. RISKS + CHEAP FALLBACKS

1. **Layout determinism across Python/Node.** *Risk:* networkx and d3-force produce different aesthetics; non-determinism breaks git diffs. *Fallback:* fix `seed=`, sort node input order, snapshot positions; if networkx looks weak, run d3-force in a one-shot Node build script — still build-time, still deterministic.
2. **Warm-start drift.** *Risk:* over many additions, positions ossify into a bad arrangement. *Fallback:* a `--relayout` pipeline flag to do a cold full relayout intentionally (a "continental drift" event), reviewed in a PR.
3. **Hull ugliness on sparse/elongated territories.** *Risk:* concavity spikes or thin slivers. *Fallback:* clamp concavity, enforce min-area by inflating the offset; `<3` cities → procedural blob branch (already specced).
4. **feTurbulence cost on low-end mobile.** *Risk:* filter jank. *Fallback:* single shared turbulence rect only; pre-bake to a static data-URI background if profiling demands — but mobile uses `TerritoryIndex` anyway, sidestepping most of this.
5. **SVG strain if "show all labels" is demanded at 500+.** *Risk:* label reflow. *Fallback:* importance-gated LOD already caps visible labels; the CityLayer interface seam lets you swap to Sigma without touching territories.
6. **SSR/hydration mismatch on the zoom `<g>`.** *Risk:* server renders identity transform, client jumps. *Fallback:* SSR at a fixed default transform; apply real transform inside `useEffect` after mount (one-frame settle, acceptable).

**Single biggest call to lock first:** layout is a build-time artifact in `atlas.json`, with warm-start. Everything else (hulls, LOD, texture, mobile) is downstream of that and individually swappable. Get the pipeline emitting `x/y` + `hullPath` + `importance` and the rendering surface becomes almost mechanical.

Sources: [concaveman](https://github.com/mapbox/concaveman), [hull.js deprecated](https://github.com/AndriiHeonia/hull), [fcose compound limits](https://github.com/iVis-at-Bilkent/cytoscape.js-fcose/issues/48), [d3-force-cluster](https://github.com/vasturiano/d3-force-clustering), [d3-delaunay](https://github.com/d3/d3-delaunay), [Sigma/Cytoscape 2026 comparison](https://www.pkgpulse.com/blog/cytoscape-vs-vis-network-vs-sigma-graph-visualization-javascript-2026), [feTurbulence MDN](https://developer.mozilla.org/en-US/docs/Web/SVG/Reference/Element/feTurbulence), [rough SVG borders](https://bengammon.co.uk/rough-css-borders/), [Astro islands](https://docs.astro.build/en/concepts/islands/), [smooth hull gist](https://gist.github.com/IPWright83/2622890cc87b8b7cca41e0d06f2b9df4).

Note: `atlas.json`/`graph.json` do not exist yet in the repo (Sprint 1 pipeline in progress) — node data currently lives in `D:\My-Projects\DataMaster\volumes\Volume_*.md` as chapter prose. The §6 field tables are the explicit schema additions you asked me to surface.

---

## 2. Destination (Node) Page
Mermaid diagrams exist but are sparse (5 across the whole corpus, mostly in the deepest Part 4 chapters). That confirms: there is NO reliable per-node L2 diagram in the source today, so the L2-as-visual default cannot depend on authored diagrams. That's the key constraint driving my L2 policy below.

I have everything I need. Writing the design spec.

---

# DESTINATION PAGE — Design Spec (AI Atlas)

Scope: the single-concept node page (`/atlas/<territory>/<node-id>`), rendered entirely from one `atlas.json` record + that node's `graph.json` edges. This is the highest-traffic page; it must look complete for all ~115 nodes today with zero per-node authoring, and scale to 500+ with no manual layout.

Grounding note: I read the real content (`Part4_Transformer_Architecture.md`, the `00_MASTER_PLAN.md` template, `01_CONTENT_INDEX.md`). Findings that shape this spec:
- Source sections are fixed and parseable: `### L1` … `### L5`, `### Common misconceptions`, `### Papers`, `### Study materials`, `### Read next (graph edges)`.
- **Papers in source are free-text prose lines** (`Author -- *Title* (year), arXiv:ID -- significance.`), not structured. The parser must split them.
- **`Read next` is free-text prose**, not typed edges. Edge typing (prerequisite / builds_toward / read_next) is NOT in the markdown yet — the parser must derive it. This is the single biggest Sprint-1 gap (see §4).
- **Mermaid diagrams exist in only 5 places across the entire corpus.** L2-as-visual therefore CANNOT depend on authored diagrams. The default must be generated. This drives the whole §1 L2 policy.

---

## 1. DEPTH-AS-FORMAT SWITCHER

### 1.1 The switcher control (`DepthSwitcher`)
A horizontal 5-stop "elevation dial" — read it as descending into the concept. Each stop is a labeled waypoint with an icon, evocative name, and the plain tier:

| Tier | Evocative label | Sub-label | Content TYPE |
|---|---|---|---|
| L1 | The Overlook | Intuition | prose |
| L2 | The Workings | Mechanics | **visual** (diagram) |
| L3 | The Foundations | Math | KaTeX prose |
| L4 | The Archives | Research & History | prose + variant cards |
| L5 | The Forge | Code | runnable Pyodide |

Behavior:
- **URL-addressable**: `?depth=l2` (deep-linkable, shareable, SSR-friendly). Default `l1`.
- **Keyboard**: `1`–`5` jump; `[` / `]` step. Arrow-key support for accessibility.
- **Persistence**: last-used depth stored in `localStorage` as a *preference hint* (a returning power user who lives at L3 lands at L3), but an explicit `?depth=` in the URL always wins.
- **Presence-aware**: tiers missing for this node render disabled/dimmed with a tooltip ("This destination has no Forge yet"). Never a dead click. Driven by `levels_present` flags (§4).
- **Progress dots**: a tier the user has viewed gets a small filled brass dot — feeds the "explored depth" sense and the Journal.

This is an **island** (`DepthSwitcher.tsx`) because it's the page's primary interaction, but the content panels it toggles are **pre-rendered at all 5 levels in the SSR HTML** and shown/hidden via CSS/`hidden` attribute. Rationale: KaTeX (L3) and prose (L1/L4) cost nothing to ship eagerly, SEO indexes all depths, and there's no content flash on switch. Only L5's Pyodide runtime is lazy (on tier-enter, not on page load).

### 1.2 Per-level rendering

**L1 — prose.** Render the parsed L1 markdown to HTML at build time (remark/rehype). Static. Drop-cap on the first paragraph for the "you've arrived" feel. Zero interactivity.

**L2 — the mechanism as a VISUAL.** This is the hard one. Tiered policy, and the page is complete with tier (a) alone:

- **(a) DEFAULT — auto-generated, zero per-node authoring, two complementary auto-visuals stacked:**
  1. **Authored Mermaid passthrough (free win where it exists).** The parser already finds fenced ` ```mermaid ` blocks inside L2 (5 nodes today). When present, render them as the primary L2 visual via Mermaid → static inline SVG **at build time** (not client runtime — keeps the island light and avoids a 200kb+ client dep). This means the best L2 nodes already have a real hand-drawn mechanism diagram for free, and authors get richer L2 simply by adding a mermaid block in the markdown — the lowest-friction authoring path possible.
  2. **`NeighborGraph` — the always-on default.** For the ~110 nodes with no mermaid, the default L2 visual is an **auto-generated local mechanism map**: a small force/radial graph of THIS node at center, ringed by its direct graph.json neighbors, edges colored by type (prerequisite = inbound brass, builds_toward = outbound amber, read_next = dotted). This is genuinely a "how this fits / what it's made of" diagram, derives 100% from `graph.json`, needs no authoring, and scales to 500+ nodes untouched. It doubles as navigation (click a neighbor = travel there).
  - Under both, render the L2 prose (the engineer's mental model text) as a collapsible "Read the mechanic's notes" so L2 is never *only* a picture for a node whose mechanism is inherently verbal.

- **(b) OPTIONAL — hand-authored mechanism component, added incrementally for hub nodes.** A small set of high-traffic hubs (Attention, Backprop, RoPE, MoE, RLHF…) can later get a bespoke MDX/React mechanism diagram (e.g. an animated QK·V flow). Resolution order at render: **authored React component → authored mermaid → NeighborGraph fallback.** Keyed by an optional `mechanism_component` field (§4). The page never waits on this; it's pure enhancement.

Why not auto-generate a "generic mechanism template" (input→box→output) per node? Rejected — it would be the same meaningless three-box diagram on 110 pages and actively cheapen the product. The neighborhood graph is the honest default: it's real, node-specific information, and it reinforces the world-map metaphor.

**L3 — KaTeX.** The markdown already contains `$…$` / `$$…$$`. Render with **remark-math + rehype-katex at build time** (static HTML + KaTeX CSS, no client JS, no layout shift). Long derivations get a sticky mini-TOC of equation anchors (parsed from the `**(a)**`…`**(g)**` sub-headers that already structure L3). Pure static.

**L4 — research prose + variant cards.** Render the L4 prose. Where the source uses the bulleted "variant list" pattern (PI / NTK / YaRN / LongRoPE, each `**Name** -- Author, year (arXiv) -- description`), the parser can optionally lift those into small **VariantCard** chips (name, year, one-line). If parsing is unreliable for a given node, fall back to plain prose — never block on it. Static.

**L5 — runnable code + static fallback.** `CodeRunner` island:
- Renders the parsed L5 fenced `python` block with syntax highlighting **immediately** (static, SSR).
- Below it, a **pre-rendered captured stdout** block (the pipeline runs the verified code once and stores `l5_stdout` — §4) shown by default, labeled "Expected output." This means the "result" is visible with zero JS and zero wait.
- A **Run** button lazy-loads Pyodide *on click only* (not on tier-enter — Pyodide is ~6MB; gate it behind explicit intent). On run, replace the static stdout with live stdout; on Pyodide failure or offline, keep the static fallback and show a quiet "showing captured output" notice.
- Torch caveat: much L5 code imports `torch`, which **does not run in Pyodide**. So the captured-stdout fallback is not a nicety, it's the primary path for torch-heavy nodes. Policy: pipeline tags each L5 block `pyodide_runnable: true|false` (heuristic: no `import torch`/heavy deps). If false, hide the Run button entirely and present the static output as the canonical result with a "PyTorch — run locally" copy-to-clipboard affordance + a `pip`/Colab link. This avoids shipping a Run button that's guaranteed to fail on ~half the nodes. (Flagged as a real risk — see §6.)

### 1.3 Missing-level handling (general)
Every level guarded by a presence flag. A missing level: dial stop dimmed + tooltip, and if the user deep-links `?depth=l5` to an absent level, fall back to the nearest present level below it (l5→l4→…→l1) and show a one-line "The Forge for this destination isn't built yet — showing the Archives." Never a blank panel. A node with only L1 present still renders as a coherent (if shallow) destination.

---

## 2. SURROUNDING PANELS (all data-driven)

Three-column desktop layout: left rail (Journal), center (hero + DepthSwitcher + depth content), right rail (Where This Path Leads). Paper Trail spans full width at the bottom. Breadcrumbs + hero on top.

**Breadcrumbs (`Breadcrumbs`, Astro/static).** `World ▸ <Territory> ▸ <Destination>`. Territory from `part`/`territory` field; node title from `title`. Each segment links up a level.

**Hero block (static).** Title, `tagline` (one-liner), territory pill, `importance` as a 1–5 "significance" indicator (brass pips), `canon`/`surface` flag as a small banner ("Stable canon — written deep, ages slowly" vs "Moving surface — verified <date>, links out"), and the depth chips showing which of L1–L5 exist.

**Left — Explorer Journal (`JournalPanel`, React island).** Driven by **client journey state** (localStorage), not atlas.json:
- Current auto-journey name + which stop this node is (e.g. "Transformer Internals — stop 4 of 9").
- Progress checklist of the journey's stops (done / current / upcoming), each linkable.
- "Upcoming stops" preview (next 2–3).
- "Unlock reward" — a cosmetic completion badge for finishing the journey (e.g. a territory seal). Pure client gamification; no backend.
- If no journey is active, it shows "Start a journey from here" CTA that seeds a journey from this node's prerequisite chain (see §journeys). Journeys are **auto-generated from the prerequisite graph**, never hand-curated.

**Right — Where This Path Leads (`JourneyRoad`, mostly static + light island).** Recommended next destinations as **dotted roads**:
- 2–4 suggested onward journeys/destinations derived from this node's `builds_toward` + `read_next` edges, each rendered as a dotted road with **stop count** ("→ 5 stops to Long-Context Inference") and a **difficulty** read from the destinations' `importance`/depth (Gentle / Steady / Steep).
- Each road is an SVG dotted polyline (procedural, no hand layout) with the destination as a city marker.
- Stop counts come from BFS over the prerequisite graph at build time, baked into a `journeys.json` (or computed in the island from `graph.json`). No manual authoring.

**Bottom — Paper Trail (`PaperTrail`, Astro/static).** The node's `papers[]` as horizontally-scrollable **historical cards**, sorted by year, on a timeline rail:
- Each card: year (large), title, authors, arXiv link, and a **one-line significance** (the `-- significance` clause the parser already splits off each paper line).
- Visual: a horizontal "paper trail" road with year ticks — reinforces "trace the lineage."
- ⏳ papers get a "moving surface" marker.

**"Unlocked by understanding X" (`RelatedUnlocks`, static).** A row of related-concept chips derived from inbound `prerequisite` edges ("To stand here you first understood: Linear Algebra · Embeddings"). Reinforces the unlock/progression metaphor and gives upward navigation. Distinct from the right-rail (which points *forward*).

---

## 3. COMPONENT INVENTORY

| Component | Type | Why | Data source |
|---|---|---|---|
| `Breadcrumbs` | Astro (static) | No interaction | `territory`, `title` |
| `Hero` | Astro (static) | Display only | atlas record header fields |
| `DepthSwitcher` | **React island** | Primary interaction, URL/keyboard/localStorage | `levels_present` |
| `DepthPanel` ×5 | Astro (static, SSR all 5) | Eager-rendered, CSS toggled | parsed L1–L5 HTML |
| `NeighborGraph` | **React island** | Force/radial graph, click-to-travel | `graph.json` neighborhood |
| `MechanismDiagram` | Astro (static SVG) + optional MDX | build-time mermaid→SVG, or authored component | L2 mermaid / `mechanism_component` |
| `CodeRunner` | **React island** | Lazy Pyodide on click | `l5_code`, `l5_stdout`, `pyodide_runnable` |
| `JournalPanel` | **React island** | Client journey state | localStorage + `journeys.json` |
| `JourneyRoad` | Astro static shell + tiny island for hover | Dotted-road SVG, stop counts | `graph.json` BFS / `journeys.json` |
| `PaperTrail` | Astro (static) | Display only | `papers[]` |
| `RelatedUnlocks` | Astro (static) | Display only, links | inbound `prerequisite` edges |

Island count is deliberately small (4 real islands: DepthSwitcher, NeighborGraph, CodeRunner, JournalPanel). Everything else is static Astro — keeps the most-visited page fast and cheap, honoring "maintainability beats aesthetics."

---

## 4. EXACT atlas.json FIELDS THIS PAGE NEEDS

Per-node record. **Bold = NOT in the implied Sprint-1 schema yet → explicit feedback for the pipeline.**

```jsonc
{
  "id": "4.3",                         // node id from CONTENT_INDEX numbering
  "slug": "positional-encoding",       // URL slug — DERIVED (kebab of title)
  "title": "Positional Encoding",
  "territory": "Transformer Architecture",   // DERIVED from Part → territory map
  "territory_id": "part4",
  "tagline": "How a set-processing machine is taught to care about order.",  // **NEW** — one-liner; derive from L1 last sentence or the chapter blockquote
  "importance": 5,                     // **NEW** 1–5; derive from flags (CANON heart=5) or hand-seed for hubs
  "canon_surface": "CANON",            // from [CANON]/[SURFACE] flag — present in index, ensure carried through
  "discovered_year": 2017,             // **NEW** — min(papers.year) is a fine default
  "status": "complete",                // [ ]/[~]/[x] from index

  "levels_present": { "l1": true, "l2": true, "l3": true, "l4": true, "l5": true },  // **NEW** — per-level presence flags
  "levels": {
    "l1": { "html": "<...>" },
    "l2": {
      "html": "<...>",
      "mermaid": "flowchart TD ...",   // **NEW** — extracted fenced mermaid if any (null otherwise)
      "mechanism_component": null      // **NEW (optional)** — name of authored MDX comp for hub nodes; null default
    },
    "l3": { "html": "<...with katex...>" },
    "l4": {
      "html": "<...>",
      "variants": [ {"name":"YaRN","year":2023,"arxiv":"2309.00071","note":"NTK-by-parts..."} ]  // **NEW (optional, best-effort)**
    },
    "l5": {
      "code": "import torch\n...",
      "stdout": "torch.Size([1, 2, 8, 16])\n0.0 0.0\n...",  // **NEW** — captured by pipeline running the code once
      "pyodide_runnable": false        // **NEW** — false if imports torch/etc.
    }
  },

  "misconceptions": [ {"claim":"RoPE is a learned embedding.","correction":"It has zero learned parameters..."} ],  // **NEW** — parse the bullet list

  "papers": [                          // **NEW as STRUCTURED** (source is free-text prose lines — parser must split)
    {"title":"Attention Is All You Need","authors":"Vaswani et al.","year":2017,"arxiv":"1706.03762","significance":"sinusoidal encoding (Section 3.5)","surface":false}
  ],

  "study_materials": {                 // **NEW as STRUCTURED** — parse the Book/Video/Blog/Visual bullets
    "book": {...}, "video": {...}, "blog": {...}, "visual": {...}
  }
}
```

`graph.json` needs (feedback to Sprint 1):
```jsonc
{
  "nodes": [ {"id":"4.3","slug":"...","title":"...","territory_id":"part4","importance":5} ],
  "edges": [
    {"source":"4.3","target":"4.4","type":"builds_toward"},   // **TYPE is NEW**
    {"source":"1.1","target":"4.3","type":"prerequisite"},
    {"source":"4.3","target":"7.8","type":"read_next"}
  ],
  "dangling": ["..."]                  // edges whose target node doesn't exist yet
}
```

### Biggest schema gaps to flag to Sprint 1 (priority order)
1. **Edge typing.** The markdown `Read next` section is undifferentiated prose; the page's entire right-rail/journal/unlocks split depends on `prerequisite` vs `builds_toward` vs `read_next`. The parser must derive type. Cheap heuristic: an edge to a **lower-numbered node / earlier Part = prerequisite**; to a **higher-numbered node = builds_toward**; explicit "see also"/cross-Part lateral links = read_next. Plus honor the `🔗 (x.y)` inline references in the index as prerequisite edges. This needs an explicit decision — flag it now.
2. **Captured `l5_stdout` + `pyodide_runnable`.** Requires the pipeline to actually execute each verified L5 block once and capture stdout, and to detect torch/heavy imports. Without this, L5 is broken for ~half the nodes.
3. **`tagline`, `importance`, `discovered_year`** — small derivations but needed for the hero; decide the derivation rule now so it's consistent across 115 nodes.
4. **Structured `papers[]` and `study_materials`** — parser must split the free-text lines. The format is regular (`Author -- *Title* (year), arXiv:ID -- significance`) so this is tractable, but it's real parser work, not a passthrough.

Everything else (journeys, stop counts, difficulty, dotted roads) is **computed from `graph.json` at build time** — no new atlas fields, no authoring.

---

## 5. MOBILE LAYOUT

Three columns collapse to a single scroll with the depth content as the spine:

- **DepthSwitcher** becomes a sticky top tab-bar (icons + short labels, horizontally scrollable if cramped); stays URL-addressable. Progressive depth still works — tapping a tab swaps content type exactly as on desktop.
- **Left/right rails collapse to accordions** below the depth content, in priority order: "Where this leads" → "Your journey" → "Unlocked by" → "Paper trail." Collapsed by default except the active journey's *next stop*, which shows as a single sticky **bottom bar** ("Next: Multi-Head Attention →") — that's the one piece of journey state worth keeping always-visible on mobile.
- **Context-aware nav on small screens**: the bottom bar is the persistent affordance (mirrors the desktop bottom affordance bar from the landing). It always offers "next stop" (from journey state) + a search/jump button. `NeighborGraph` at L2 switches to a **tap-to-expand** mode (renders a compact radial; tapping center expands to fullscreen sheet) since a dense force graph is unusable at 380px — this is the one component that needs a distinct mobile render path.
- `PaperTrail` horizontal scroll already works on mobile (it's a horizontal rail by design).
- `CodeRunner`: on mobile, default hard to the **captured stdout** and make Run an explicit "Run in browser (loads ~6MB)" button with a data-cost warning — don't auto-pull Pyodide on a phone.

---

## 6. RISKS & CHEAP FALLBACKS

- **Pyodide + torch incompatibility (highest risk).** ~half of L5 blocks import torch and will never run client-side. Fallback already specced: `pyodide_runnable: false` → hide Run, captured stdout is canonical, offer copy + Colab. Do NOT promise "run any code" in the UI copy. Cheaper still if Sprint-1 capture slips: ship L5 as static highlighted code + captured stdout only, add the Run button later — the page is complete without live execution.
- **Edge typing wrong.** If the prerequisite/builds_toward heuristic misfires, the journal/roads point oddly but never break. Fallback: treat all untyped edges as `read_next` (undirected "related"), collapse right-rail + unlocks into one "Connected destinations" panel until typing lands. The page still works.
- **NeighborGraph on huge hubs.** A node with 30+ edges (Attention) makes a hairball. Cap rendered neighbors at ~8 by edge weight/importance with a "+12 more" expander. Force layout is procedural so no manual fix needed at 500 nodes.
- **L2 emptiness for verbal-mechanism nodes.** Some concepts have no natural diagram. NeighborGraph + collapsible prose guarantees L2 is never blank, but flag that NeighborGraph is "context" not "mechanism" for those — acceptable, and the optional authored component is the upgrade path.
- **Sparse papers/study materials on stub nodes.** 148 of 150 nodes are stubs; most fields will be empty initially. Every panel must render gracefully empty (Paper Trail hidden if `papers` empty, etc.). The page must look intentional, not broken, for a 1-paragraph stub. Build empty-states first, not last.

Net: the page is fully functional and on-brand using ONLY auto-generated visuals (NeighborGraph), build-time-rendered prose/KaTeX, captured stdout, and graph-derived journeys — zero per-node authoring required. Authored mermaid blocks and hub mechanism components are strictly additive enhancements layered in over time.

Relevant files I read: `D:\My-Projects\DataMaster\00_MASTER_PLAN.md` (§3 content template = the depth contract), `D:\My-Projects\DataMaster\01_CONTENT_INDEX.md` (node ids, flags, `🔗` cross-links), `D:\My-Projects\DataMaster\volumes\Part4_Transformer_Architecture.md` (the only fully-complete chapters — Ch.3/Ch.4 — which define the exact parseable section structure, the free-text Papers/Read-next formats, embedded mermaid, and torch-heavy L5 that drive the schema feedback above).

---

## 3. Journeys + Search + Client State
I now have everything I need. The read-next edges exist in prose as node-ID references (`7.3`, `4.9`, `node 1.1`) and `🔗` cross-links in the index, with explicit "prerequisite" language scattered in the read-next sections. This is exactly the raw material the Sprint 1 parser will turn into typed edges. My spec can now be concrete about edge derivation, since the prereq signal is partly explicit ("prerequisite to...") and partly directional (lower Part numbers feed higher ones).

I have enough grounding. Writing the design spec now.

---

# AI Atlas — Design Spec: Journeys, Search & Client State

Scope: (A) auto-generated journeys from the prerequisite graph, (B) the search experience, (C) the client-side Explorer Journal state model. Grounded in the real content: 150 nodes today (14 Parts + glossary), hierarchical IDs (`Part.Node`, e.g. `4.4`), 5 depth levels (L1 prose → L5 code), `🔗` cross-links, "prerequisite to…" prose, and `[CANON]/[SURFACE]/[OWNED]` + ⏳ flags. Everything below assumes `atlas.json` + `graph.json` are the only runtime inputs and the site is static (Astro 6 + Starlight, Pagefind, localStorage). No backend.

---

## 0. The one load-bearing decision up front

**Precompute `journeys.json` at build time in the Python pipeline. Do not generate journeys in the browser.** Reasons:

- Journey generation is graph-global (centrality, topo-sort, cycle breaking). Running it client-side means shipping the whole graph + a graph lib + the algorithm to every visitor and recomputing on every load. At 500 nodes that's wasteful and flickery.
- Journeys are a pure function of `graph.json` + `atlas.json`. They only change when content changes, i.e. at build. That is the textbook definition of "precompute."
- The browser's job is only to *select* a journey, track progress against it, and render it. That's cheap and stateful — exactly what localStorage + a tiny store is for.

So: Sprint 1 pipeline emits a third artifact, `journeys.json`. The React islands read all three static JSONs. This is the simplest thing that preserves the feeling and scales to 500.

---

## A. JOURNEY GENERATION ALGORITHM (the core deliverable)

### A.1 Inputs and the graph we actually build on

From `graph.json` we use three typed edge sets. Critically, **journeys are ordered by the `prerequisite` edges only** — `builds_toward` and `read_next` are *not* ordering constraints (they're lateral/forward suggestions and will contain cycles by design). Mixing them into the ordering is the #1 way to get nonsensical journeys.

Define the **prerequisite DAG** `P`: nodes = all concept nodes; directed edge `u → v` means "u is a prerequisite of v" (you must understand `u` before `v`). Derivation of `P` from content (Sprint-1 parser, see §E):
- Explicit "prerequisite to / is prerequisite" prose in Read-next sections → strong prereq edge.
- `🔗` cross-links + `node X.Y` references that point *backward* (lower Part/section number, or explicitly foundational) → prereq edge.
- Forward references (to a higher-numbered node) → `builds_toward`, never prerequisite.
- Same-Part sequential order (`5.1 → 5.2 → …`) → weak prereq edge (tunable weight; see A.6).

`P` **will have cycles** (e.g. RoPE 4.3 ↔ attention 4.4 reference each other as prereqs in prose). Handle them explicitly in A.3.

### A.2 Step 1 — Identify hubs (journey destinations)

A journey ends at a *hub*: a concept many paths converge on and that readers actually want to reach (Transformers, RLHF, RAG, MoE…). Score every node and take the top set.

```
importance(n) =
      w_in   * indeg_prereq(n)            # how many things require n
    + w_pr   * pagerank(n, P_reversed)    # global centrality on reversed prereq graph
    + w_link * (indeg_buildstoward(n) + indeg_readnext(n))   # lateral pull
    + w_flag * canon_bonus(n)             # [CANON] hubs are evergreen destinations
    - w_depth* is_leaf_penalty(n)         # pure leaves (glossary terms) rarely make good destinations
```

- `pagerank` on the **reversed** prerequisite graph: a node is important if many important nodes depend on it transitively. This is the right centrality — plain degree over-rewards Part-1 math (everything depends on linear algebra) and under-rewards mid-stack payoff concepts. PageRank on reversed `P` balances "foundational" against "convergence point." Use a damping of 0.85; networkx `pagerank` is fine at 500 nodes.
- Default weights to start: `w_in=1.0, w_pr=3.0, w_link=0.5, w_flag=0.5, w_depth=1.0`. These are pipeline constants — tune by eyeballing the hub list, don't overthink.

**Hub selection:** take nodes whose `importance` is in the top quantile (start with top ~15–20% → ~25 hubs at 150 nodes, ~80 at 500). Then **dedup hubs by Part-cluster** (A.5) so you don't emit "Journey to MHA," "Journey to MQA," and "Journey to GQA" as three near-identical journeys — collapse to the strongest hub in each tight cluster. Manually pin a small allow/deny list in the pipeline config if a marquee concept (Transformers, RAG, RLHF) doesn't naturally surface — that's config, not hand-curation of the *paths*.

### A.3 Step 2 — Break cycles into a DAG (condensation)

Before any topological ordering:

1. Compute **strongly connected components (SCCs)** of `P` (Tarjan; networkx `strongly_connected_components`).
2. **Condense** each SCC to a single super-node → the condensation is a guaranteed DAG. Edge weights within an SCC are dropped; we'll re-expand inside.
3. Within an SCC, impose a deterministic local order by **(Part number, section number)** ascending — i.e. `4.3` before `4.4`. This is the cheap, correct tiebreak: the content index *is* already a sane pedagogical order within a Part, so lean on it. (This is also the fallback if cycle-breaking ever goes wrong — Part.section order is never *wrong*, just sometimes suboptimal.)

This gives a DAG over super-nodes plus a stable expansion order inside each, so the final path is always a concrete, prereq-respecting node sequence.

### A.4 Step 3 — Build the ordered path to each hub

For a hub `h`:

1. **Ancestor set:** collect all prerequisites of `h` (transitive predecessors in `P`, via reverse BFS/DFS over the condensation). This is the *complete* set of things you need before `h`.
2. **Topological order** the ancestor set ∪ `{h}` using the condensation's DAG order, expanding SCCs by the Part.section tiebreak from A.3. Result: a fully ordered, prereq-respecting sequence ending at `h`.
3. **This raw path is usually too long (30+ stops).** A full topo path to "Transformers" drags the reader through all of Part 1 math. That's the "30-stop slog." Fix it with path *pruning* (A.5) — the single most important quality lever.

### A.5 Step 4 — Pruning: what makes a good 5–12 stop journey

A good journey is the **critical spine**, not the transitive closure. Prune the ancestor topo-path down to the stops that matter:

- **Weighted longest-path / critical-path extraction.** Instead of "all ancestors," extract the *main trunk*: the highest-weight prerequisite chain from a foundational root to `h`. Concretely, run a longest-weighted-path DP over the DAG ending at `h`, where edge weight = prereq strength (explicit-prereq > cross-link > sequential). The trunk is the backbone; everything else is optional. This naturally yields ~6–12 stops because it follows *one* dependency lineage, not the union of all of them.
- **Collapse within-Part runs.** If the trunk passes through `1.1 → 1.2 → 1.3`, represent foundational stretches as a single "Mathematics Plains (3 stops)" segment in the UI rather than three separate stops — visually it's one leg of the road. (Keep them as individual nodes in the data; collapse only in rendering.)
- **Cap hard at `MAX_STOPS = 12`.** If the trunk still exceeds 12, keep the hub, its 1–2 immediate prereqs, and then *bridge* by skipping to the highest-importance ancestors per Part (one representative per Part on the trunk). Mark skipped foundational segments as an optional "shortcut available" so a beginner can expand them. A journey over ~12 stops reads as a curriculum, not a trip.
- **Floor at `MIN_STOPS = 4`.** Anything shorter isn't a journey, it's a link — fold it into the destination page's "related concepts" instead of emitting a journey record.

**Naming (zero hand-curation):** `"Journey to " + hub.short_title`. The hub title is already a clean noun phrase in the index ("Self-attention", "RLHF", "Mixture of Experts"). Optionally flavor by destination territory for variety: `"The Road to {hub}"`, `"Ascent to {hub}"` — pick deterministically by `hash(hub.id) % len(templates)` so naming is stable across builds. Keep one canonical `title` field plus the literal `"Journey to X"` as a stable `slug`.

**Difficulty (derived, not authored):**
```
difficulty = clamp(
    0.5 * max_depth_reached          # does it reach L5 code? (per-node max depth)
  + 0.3 * part_spread / 14           # how many Parts it crosses
  + 0.2 * (len(stops) / MAX_STOPS),
  → bucket into {Gentle, Moderate, Steep, Expert})
```
`part_spread` = (max Part index − min Part index) on the path. A journey that starts in Part 1 math and ends in Part 8 MoE is objectively harder than one wholly inside Part 7. Bucketing to 4 named tiers keeps it legible (and fits the fantasy framing — a "Gentle" trail vs an "Expert" ascent).

### A.6 Dedup / overlap between journeys

Journeys *will* share foundational prefixes (everything routes through some Part-1/Part-3 nodes). That's fine and even good (shared roads on the map). Control it with:

- **Hub-cluster dedup** (A.2): one journey per concept cluster, so you get ~15–25 journeys at 150 nodes, not 150.
- **Jaccard overlap filter:** after generating candidate journeys, if two journeys have `|stops_A ∩ stops_B| / |stops_A ∪ stops_B| > 0.8`, keep the one with the higher-importance hub and drop the other. Catches the "MHA vs MQA" near-duplicates that survived clustering.
- **Don't dedup shared *prefixes*** — overlapping early legs are a feature (the map shows convergent roads). Only dedup whole journeys.

### A.7 Complexity / scale check

All of this is build-time. SCC + condensation `O(V+E)`, PageRank `O(iters·E)`, per-hub reverse-BFS + longest-path DP `O(V+E)` × `#hubs`. At 500 nodes with ~80 hubs this is sub-second in networkx. Zero runtime cost. No hand-placed anything.

### A.8 Journey record shape (`journeys.json`)

```jsonc
{
  "journeys": [
    {
      "id": "journey-to-self-attention",
      "title": "The Road to Self-Attention",
      "slug": "journey-to-self-attention",
      "destinationId": "4.4",
      "destinationTerritory": "transformer-architecture",
      "difficulty": "Steep",            // Gentle | Moderate | Steep | Expert
      "difficultyScore": 0.71,           // raw, for sorting/debug
      "stopCount": 8,
      "partSpread": [1, 4],              // min/max Part index crossed
      "stops": [                          // ordered, prereq-respecting
        { "nodeId": "1.1", "segment": "Mathematics Plains", "optional": false },
        { "nodeId": "3.2", "segment": "Deep Learning Foundations", "optional": false },
        { "nodeId": "3.10", "segment": "Deep Learning Foundations", "optional": true },
        { "nodeId": "4.2", "segment": "Transformer Architecture", "optional": false },
        { "nodeId": "4.3", "segment": "Transformer Architecture", "optional": false },
        { "nodeId": "4.4", "segment": "Transformer Architecture", "optional": false }
      ],
      "segments": [                       // collapsed within-Part runs, for the dotted-road UI
        { "label": "Mathematics Plains", "territory": "math", "stopCount": 1 },
        { "label": "Deep Learning Foundations", "territory": "deep-learning", "stopCount": 2 },
        { "label": "Transformer Architecture", "territory": "transformer-architecture", "stopCount": 3 }
      ],
      "unlockReward": { "nodeId": "4.5", "label": "Multi-Head Attention" }  // next hub this journey opens
    }
  ],
  "generatedAt": "2026-06-24",
  "nodeCount": 150,
  "version": 1
}
```

`unlockReward` is the destination's strongest `builds_toward` successor — "finish this journey, the next territory opens." It's what the Explorer Journal dangles as the carrot. Derived, not authored.

---

## B. "Continue your journey" / progress

### B.1 How a node page knows the current journey + next stop

The node page is static and journey-agnostic. At hydration, a React island reads `currentJourneyId` from the store (§D), looks up that journey in `journeys.json`, finds the current node's index in `stops`, and renders:

- **Next stop** = `stops[i+1]` (skipping `optional:true` stops unless the user opted into the full path).
- **Progress** = `completedStopsInJourney / stopCount` → the Explorer Journal progress bar.
- **"Where this path leads"** = the journey's remaining `segments` rendered as the dotted-road affordance with stop counts.

If the user is on a node that *isn't* in their current journey, show "this isn't on your current road — start a Journey to {nearest hub downstream of this node}?" computed by: nearest hub reachable from this node via `builds_toward`, looked up in `journeys.json`. Cheap, no graph traversal at runtime (precompute a `node → suggestedJourneyIds[]` map in `journeys.json`).

### B.2 Completion unlocks "related concepts"

Define a node as **completed** when the user has viewed it at depth ≥ a threshold (recommendation: reached **L3**, since L1/L2 alone is skimming — tunable; see §D state). On completion:

1. Mark `completed[nodeId] = true`.
2. **Unlock** = mark all `read_next` + `builds_toward` neighbors of that node as `unlocked` (they were previously `locked`/dimmed on the map). Unlocking is purely a UI reveal — the data was always there; we gate it for the sense of progression.
3. If the completed node is a journey's `destinationId`, mark the journey complete and reveal its `unlockReward` hub on the landing page ("New territory unlocked").

Add a precomputed `unlocks: [nodeId,…]` array per node in `atlas.json` (= union of its `read_next` + `builds_toward` targets) so the client never traverses `graph.json` to compute unlocks. See §E.

---

## C. SEARCH

### C.1 Recommendation: Pagefind for full-text, a tiny side index for structure

Use **Pagefind (via Starlight) as the base full-text index** — it's build-time, no API key, handles fuzzy/typo and ranking well, and indexes the actual prose so deep L3/L4 content is searchable. But **Pagefind alone cannot cleanly express the categorized/faceted UX** (Concepts vs Destinations vs Journeys tabs, L1–L5 depth badges, "found in N territories", map highlight). Two viable ways to get structure:

- **Pagefind filters + metadata** (`data-pagefind-filter`, `data-pagefind-meta`): Pagefind supports faceted filtering and custom metadata returned with results. This covers category, territory, and depth badges *if* we emit the right attributes at build time. This is the preferred path — one index, no duplication.
- **Fallback / supplement: a tiny prebuilt `search.json`** (derived from `atlas.json` + `journeys.json`) + **Fuse.js** in the browser for the *structured* entities (the ~150 concepts + ~25 journeys + territories — small, bounded, won't grow unmanageably even at 500+25). Fuse gives full control over categories, weighting (title > summary > body), and "did you mean."

**My call:** ship **both, layered.** Pagefind powers deep full-text "search inside the content" (matches in L3 derivations, paper titles, etc.). A `search.json` + Fuse island powers the **fast, categorized, structured** search-as-you-type over concepts/destinations/journeys with badges and map highlight. They serve different intents and the structured index is tiny. If you must pick one for Sprint-1 MVP, ship **Fuse + `search.json`** first (full control over the exact categorized UX the product spec demands) and layer Pagefind in for deep full-text afterward. Pagefind's faceting is real but fighting its metadata model to get pixel-exact category tabs is more friction than a 200KB JSON + Fuse.

### C.2 Categorized results UX

Three tabs/facets, each backed by a category tag in the index:

- **Concepts** — the 150 nodes. Each result: title, one-line summary, **L1–L5 depth badges** (which depths exist / which the user has reached), home **territory** chip, and a "best entry depth" hint.
- **Destinations** — the subset of nodes that are hubs (cities/observatories). Same as concepts but filtered to `isHub:true`; these are the "places" of the map metaphor.
- **Journeys** — the ~25 journey records. Result: journey title, difficulty tier, stop count, destination territory.

Cross-cutting affordances:
- **"Results found in N territories"** — group concept results by `territory`, show the count, and let the user collapse by territory.
- **Depth badges per result** — five pips (L1–L5); filled = depth exists for that node (all do, but future-proofs partial nodes), highlighted = user has reached it (read from state). Lets a returning user jump straight to "the L5 code I half-read."
- **"Did you mean…"** — Fuse's score threshold drives a suggestion when top result score is weak; for the Pagefind layer, use its built-in. Seed a small synonym map in `search.json` (`"attention"→4.4`, `"rope"→4.3`, `"rag"→9.3`, glossary aliases) so acronyms resolve.
- **Map highlight** — every result carries `territory` + `nodeId`; clicking/hovering a result emits an event the world-map island listens for, pulsing that city/territory. This is why `territory` must be in *both* indexes.

### C.3 Metadata the index must carry (per result)

```jsonc
{
  "id": "4.4",
  "type": "concept",            // concept | destination | journey
  "title": "Self-Attention",
  "summary": "…one-liner…",
  "territory": "transformer-architecture",
  "territoryLabel": "Transformer Architecture",
  "isHub": true,
  "depths": ["L1","L2","L3","L4","L5"],   // which depths exist
  "flags": ["CANON"],            // CANON | SURFACE | OWNED | fast-moving(⏳)
  "aliases": ["MHA","scaled dot-product attention"],  // for acronym/synonym matching
  "url": "/atlas/transformer-architecture/self-attention/"
}
```
For Pagefind, the same fields go in as `data-pagefind-meta` / `data-pagefind-filter` on the page. For the side index, this *is* `search.json` (one entry per node + per journey). User-specific depth-reached state is **not** in the index — it's merged in at render time from the store (§D).

---

## D. STATE MODEL (Explorer Journal)

### D.1 localStorage schema

Single namespaced key, single JSON blob, versioned for forward-migration:

```jsonc
// localStorage key: "aiatlas:journal:v1"
{
  "version": 1,
  "visited":   { "4.4": { "maxDepth": 3, "lastSeen": 1719230000, "count": 2 } },
  "completed": { "4.4": true },                 // reached completion threshold (depth>=L3)
  "unlocked":  { "4.5": true, "7.3": true },    // revealed neighbors
  "currentJourneyId": "journey-to-self-attention",
  "journeyProgress": {
    "journey-to-self-attention": { "completedStops": ["1.1","3.2"], "startedAt": 1719200000 }
  },
  "history": [                                   // capped ring buffer, most-recent-first
    { "nodeId": "4.4", "depth": 3, "ts": 1719230000 }
  ],
  "prefs": { "completionDepth": 3, "showOptionalStops": false }
}
```

- `visited` keyed by nodeId with `maxDepth` (the deepest L-level reached) — this drives the depth-badge highlight in search and the "resume at L{n}" on node pages.
- `completed` is derived-on-write: when `visited[id].maxDepth >= prefs.completionDepth`, set `completed[id]=true` and run the unlock + journey-progress side effects.
- `unlocked` is a flat set; the map reads it to decide lit vs dimmed cities.
- `history` capped at ~50 entries (ring buffer) — backs "Recently Discovered."
- `journeyProgress` per journey so switching journeys doesn't lose progress.

### D.2 The helper API (one tiny store, shared across islands)

A single vanilla store (a ~100-line module, framework-agnostic) wrapped by a thin React context/hook for the islands. Don't reach for Redux/Zustand — a nanostore-style atom or a hand-rolled pub/sub is enough and ships less JS. Recommend **nanostores** (`@nanostores/persistent` does the localStorage sync for free, has `@nanostores/react` bindings, ~1KB). It's the simplest thing that works across multiple independent Astro islands sharing one source of truth.

API surface:
```ts
journal.recordVisit(nodeId, depth)      // updates visited/maxDepth, history; cascades completion+unlock
journal.isCompleted(nodeId): boolean
journal.isUnlocked(nodeId): boolean
journal.depthReached(nodeId): 0..5
journal.startJourney(journeyId)         // sets currentJourneyId, inits progress
journal.advanceJourney(journeyId, nodeId)
journal.currentJourney(): JourneyState | null
journal.recent(n): VisitedEntry[]       // for "Recently Discovered"
journal.subscribe(fn)                   // islands re-render on change
journal.reset()                          // privacy: clear all
```

The unlock/completion *rules* (which neighbors unlock, what counts as complete) live in the store and read from `atlas.json`'s precomputed `unlocks` array — so the store stays pure-data and never traverses the graph.

### D.3 Landing + node page reads

- **"Recently Discovered"** (landing right scroll / Explorer Journal): `journal.recent(8)` → resolve nodeIds against `atlas.json` for titles/territories.
- **"Continue Your Journey"**: `journal.currentJourney()` → journey record → next incomplete stop. If none active, fall back to "Suggested Journeys" = top-difficulty-appropriate journeys (start with `Gentle`/`Moderate` for a cold user with empty state).
- **Unlock state on the map**: each city reads `journal.isUnlocked(nodeId)`; default-locked except Part-0/Part-1 roots and any node the user has reached. (Decide: do you want a "show everything" toggle for non-gamified users? Recommend yes — gating is delightful for some, annoying for others; make it a `prefs` flag.)

### D.4 SSR / hydration without flicker

This is the real trap with Astro + localStorage. The page is statically rendered with **no** user state; reading localStorage only happens client-side after hydration, so a naive implementation flashes "locked/0% progress" then pops to the real state.

Mitigations (use all three):
- **Render the neutral/empty state in static HTML** (everything unlocked-but-undimmed, no progress bars) and *enhance* on hydration — never render a "wrong" state, render a state-agnostic one. The journal panels are `client:only="react"` islands so they don't SSR a misleading value at all; they render a skeleton until the store hydrates (one frame).
- **Inline a tiny blocking script in `<head>`** that reads `localStorage` and sets a `data-journal-ready` + a few `data-unlocked` class hooks on `<html>` *before first paint*, so CSS can show the correct lit/dimmed map immediately without waiting for React. This is the standard "no-flash dark-mode" trick applied to unlock state.
- **Persist-and-read via nanostores `persistent`** which reads synchronously on init, minimizing the gap.

### D.5 Privacy

All state is localStorage, per-device, no network, no auth, no fingerprint. Add a visible "Reset Explorer Journal" (`journal.reset()`) and a one-liner in the footer ("Your progress is stored only in this browser"). No cookies. This is consistent with the open-source, no-backend posture — call it out as a feature.

---

## E. EXACT PIPELINE FEEDBACK (Sprint-1 schema additions)

These are the fields surfaces A–D need. Listed as `name : type — how derived`.

### E.1 `atlas.json` (per node) — additions
- `territory : string` — slug of the Part rendered as a territory (e.g. `transformer-architecture`). Derived from Part membership via a fixed Part→territory map in pipeline config. **Required by:** map, search, journeys.
- `territoryLabel : string` — human label ("Transformer Architecture"). From the same map.
- `partIndex : int`, `sectionIndex : int` — parsed from the `Part.Node` id (`4.4` → 4, 4). **Required for** topo tiebreak (A.3), `partSpread`, difficulty.
- `summary : string` — one-line node summary (the `> blockquote` under each node heading already exists — parse it). **Required by:** search results, journey stop cards.
- `depths : string[]` — which of `["L1".."L5"]` exist for this node (all five today; future-proofs partial nodes). Parsed from the L-headings present.
- `maxDepthLevel : int` (1–5) — deepest depth present; convenience for difficulty calc.
- `flags : string[]` — `CANON | SURFACE | OWNED` + `fastMoving:bool` from ⏳. Parsed from index annotations. **Required by:** journey hub scoring (CANON bonus), search filtering, "re-verify" badges on SURFACE nodes.
- `isHub : boolean` — set by the journey generator (A.2), written back into `atlas.json` (or kept only in `journeys.json` — your call, but the map wants it on the node).
- `aliases : string[]` — acronyms/synonyms (from the glossary entries + ⏳ inline acronyms: "MHA", "RoPE", "RAG"). Glossary (Appendix B) already maps term→node — mine it. **Required by:** search acronym resolution.
- `unlocks : string[]` — precomputed union of this node's `read_next` + `builds_toward` target ids. **Required by:** client unlock cascade without runtime graph traversal.
- `suggestedJourneyIds : string[]` — journeys whose path passes through or is reachable-downstream of this node. Written by the journey generator. **Required by:** "this isn't on your road, start Journey to X" (§B.1).

### E.2 `graph.json` — confirmations/additions
- Edges must be **typed and directional** with the three types already specified: `prerequisite`, `builds_toward`, `read_next`. Confirm `prerequisite` is emitted as a *separate* set, not folded into `read_next`. The journey algorithm lives or dies on a clean `prerequisite` edge set.
- `prerequisite` edges should carry a `weight ∈ {strong, link, sequential}` (or numeric) per A.1, so the longest-path pruning (A.5) can prefer explicit prereqs over mere sequence. — Derived: explicit "prerequisite to" prose = strong; `🔗`/back-reference = link; same-Part adjacency = sequential.
- Keep the existing **dangling list** (referenced-but-unwritten node ids) — search should show these as "planned" results (greyed, no depth badges) so the map has no silent dead ends, and journeys must **skip** dangling ids when building paths.
- Add an edge-level `directionResolved : bool` or log of any reference whose direction (prereq vs builds_toward) was ambiguous, so content authors can fix backward `🔗`s rather than the parser guessing. Cheap quality signal.

### E.3 New artifact — `journeys.json`
- Emit it from the pipeline per the shape in **A.8**. It's a pure function of `atlas.json` + `graph.json`; regenerate every build. Version it.

---

## F. Risks & cheap fallbacks

- **Risk: prereq edges are too sparse or too noisy from prose parsing** → journeys are wrong. *Fallback:* if `prerequisite` density is low, the **Part.section order is a always-correct backbone** — generate journeys purely from "ancestor Parts in order" until edge quality improves. Ship that on day 1, upgrade to graph-driven later. Same data shape, so no UI rework.
- **Risk: cycle-breaking produces a weird order inside an SCC** → the Part.section tiebreak (A.3) bounds the blast radius; worst case a journey orders two tightly-coupled nodes "wrong," which is cosmetic, not broken.
- **Risk: too many near-duplicate journeys** → hub-cluster dedup + Jaccard filter (A.6); if still noisy, raise the hub quantile threshold (fewer, stronger destinations). One config knob.
- **Risk: Pagefind faceting fights the categorized UX** → the Fuse + `search.json` layer is the escape hatch and is tiny; lead with it.
- **Risk: hydration flicker on unlock/progress** → the inline `<head>` state script + `client:only` skeletons (D.4). Standard, solved.
- **Risk: 500-node scale** → everything heavy is build-time; runtime only ever loads `journeys.json` (~25–80 records) + a ~200–500KB `search.json`. Lazy-load the full `graph.json` only on the graph-viz view, not the landing.

## G. Open decisions for the lead (flagging, not assuming)

1. **Completion depth threshold** — I recommend "reached L3" = completed. Could be "viewed at all" (more generous, more dopamine) or "reached L5" (stricter). One `prefs` value; pick the default.
2. **Default-locked vs default-unlocked map** — gamified gating is on-brand but can annoy power users. I recommend default-locked with a global "reveal all" toggle. Confirm.
3. **Hub count / journey count target** — I scoped ~15–25 journeys at 150 nodes. If you want a tighter "featured journeys" set (say 8–10 marquee roads) plus the long tail generated on demand, that's a quantile + a UI grouping, not an algorithm change.

Relevant files I grounded this in: `D:\My-Projects\DataMaster\01_CONTENT_INDEX.md` (node IDs, flags, `🔗`, prereq prose, hub candidates), `D:\My-Projects\DataMaster\volumes\Part4_Transformer_Architecture.md` (read-next edge format, bidirectional-edge convention), `D:\My-Projects\DataMaster\volumes\Part7_Inference_Decoding_Serving.md` (`### Read-next` node-id list format), `D:\My-Projects\DataMaster\volumes\Part1_Mathematical_Foundations.md` (per-node L1–L5 + summary blockquote structure, foundational-root nodes).

---

## 4. Design System + Starlight Integration
I have the full picture. Now I'll write the design spec. This is the deliverable — a structured markdown design spec for the design system layer.

---

# AI Atlas — Design System Spec (the connective tissue)

**Scope:** the tokens, primitive component kit, type, motion, and Starlight integration that make the landing / territory / destination surfaces coherent, themeable, mobile-aware, and reusable. Dark-only. Everything procedural — zero raster art, zero hand-placed coordinates.

**Grounding facts I verified in the repo (so the spec matches reality):**
- 14 territories = Parts 0–12 (13) + Appendix A (Agent Layer). Appendix B is a glossary, **not** a territory — render it as a search/index utility, not a map region.
- 150 nodes, single markdown file per Part, real `### L1…L5` + `### Common misconceptions / Papers / Study materials / Read next (graph edges)` blocks. Edges are prose-with-arrows today (`**Embeddings** -> node 4.2 (...)`); the README also documents a cleaner `**Prerequisites:** [[X.Y]]` / `**Builds toward:** [[X.Y]]` frontmatter shape. **Both exist** — flag for Sprint 1 below.
- No Astro app exists yet. This is greenfield on the web side, so the token + Starlight-override plan is unconstrained by legacy CSS.

---

## 0. The one decision that drives everything: dark-only, token-first

Commit to **dark-only**. The product identity ("near-black background, brass on parchment, cinematic") is intrinsically dark; a light mode would require a second parchment palette, a second brass ramp, and re-tuning every `feTurbulence`/gradient — maintenance cost with no product payoff. Starlight ships light+dark; we **disable the theme toggle** and force dark (one line in config + `:root[data-theme]` lock). Keep the *tokens* structured so a light mode is *possible* later (semantic names, not raw values, in components) but do not build or test it now. This is the "maintainability beats aesthetics" rule applied at the root.

---

## 1. Design Tokens

All tokens are CSS custom properties on `:root`, defined in **one** file `src/styles/atlas-tokens.css`, imported before Starlight's CSS so we override cleanly (see §5). Three layers: **primitive** (raw values, never used directly by components), **semantic** (what components reference), **territory** (generated, see below).

### 1a. Primitive palette — "ChatGPT palette" reading: warm-neutral ink on near-black, brass accent

```css
:root {
  /* --- Base / near-black field (the map void) --- */
  --c-void-900: #0d0f14;   /* page background (locked spec value) */
  --c-void-850: #11141b;   /* territory panels, recessed wells */
  --c-void-800: #161a22;   /* card base, raised surfaces in dark zones */
  --c-void-700: #1f2530;   /* hover/active fill, hairline-lit edges */
  --c-void-600: #2b323f;   /* borders on dark, dividers */

  /* --- Parchment ramp (scrolls, cards, journal — the "lit" surfaces) --- */
  --c-parch-100: #f4 ead2; /* brightest parchment (active scroll) */
  --c-parch-200: #e9ddbf;   /* default parchment card */
  --c-parch-300: #d8c8a0;   /* parchment edge / aged border */
  --c-parch-400: #b9a47c;   /* parchment-on-dark muted (secondary text on dark) */

  /* --- Brass / gold accent ramp (the single accent; used for emphasis, roads, sigils) --- */
  --c-brass-100: #ffe9b0;   /* brass highlight / focus glint */
  --c-brass-300: #e8c267;   /* primary brass (titles, active depth pill) */
  --c-brass-500: #c79a3e;   /* brass mid (borders, road lines) */
  --c-brass-700: #8a6a26;   /* brass shadow / engraved */

  /* --- Ink (text on parchment) --- */
  --c-ink-900: #241d12;     /* primary body text on parchment */
  --c-ink-700: #4a3f2c;     /* secondary text on parchment */
  --c-ink-500: #6f6149;     /* captions / metadata on parchment */

  /* --- Text on dark --- */
  --c-onbg-100: #ece6d6;    /* primary text on void */
  --c-onbg-300: #b7b0a0;    /* secondary on void */
  --c-onbg-500: #7d7768;    /* muted on void */

  /* --- Status / depth semantics (small accent set, NOT per-territory) --- */
  --c-success: #7fae6b;     /* "verified L5 code" tick */
  --c-warn:    #d6913f;     /* ⏳ SURFACE / stale-prone node */
  --c-info:    #6f9bd1;
}
```
*(Note: `#f4 ead2` above is illustrative — engineer should set `#f4ead2`. Flagging so it isn't copy-pasted with the space.)*

### 1b. Semantic tokens — what components actually reference

```css
:root {
  --bg-page: var(--c-void-900);
  --bg-panel: var(--c-void-850);
  --surface-scroll: var(--c-parch-200);   /* ScrollPanel fill */
  --surface-scroll-active: var(--c-parch-100);
  --surface-card-dark: var(--c-void-800);
  --border-hair: var(--c-void-600);
  --border-brass: var(--c-brass-500);
  --text-on-scroll: var(--c-ink-900);
  --text-on-scroll-dim: var(--c-ink-700);
  --text-on-page: var(--c-onbg-100);
  --text-on-page-dim: var(--c-onbg-300);
  --accent: var(--c-brass-300);
  --accent-strong: var(--c-brass-100);
  --focus-ring: var(--c-brass-100);

  /* spacing / radius / elevation — one scale, used everywhere */
  --space-1: 4px; --space-2: 8px; --space-3: 12px; --space-4: 16px;
  --space-6: 24px; --space-8: 32px; --space-12: 48px; --space-16: 64px;
  --radius-sm: 4px; --radius-md: 8px; --radius-lg: 14px;  /* parchment cards: soft, not sharp */
  --shadow-scroll: 0 8px 28px -8px rgba(0,0,0,.6), 0 2px 6px rgba(0,0,0,.4);
  --shadow-lift: 0 12px 40px -10px rgba(0,0,0,.7);

  /* depth-level accent (L1..L5) — a fixed 5-stop ramp, brass->cooler as you go deeper */
  --depth-1: #d8b25a;  /* prose / intuition (warmest brass) */
  --depth-2: #b8a85e;  /* mechanism / diagram */
  --depth-3: #8fa36a;  /* math */
  --depth-4: #6f9bd1;  /* research */
  --depth-5: #9c7bd1;  /* code (coolest — "deepest") */
}
```

### 1c. Territory colors — GENERATED, not hardcoded per Part

The locked spec demands a categorical ramp that scales 14 → N with zero hand-tuning. Do **not** write 14 `--territory-4: #xxx` lines. Instead:

- **Algorithm:** each territory's hue from its index via the **golden-angle** rule: `hue = (territoryIndex * 137.508) mod 360`. This maximally spaces hues for any N — 14 today, 500 tomorrow, no collisions, no manual placement. Lock S and L into the brass/parchment world so every territory still reads "AI Atlas," not a rainbow: `hsl(hue, 32%, 58%)` for the accent, `hsl(hue, 22%, 24%)` for the territory's dark panel tint. Constrain S low (28–36%) so colors stay muted/aged, never neon.
- **Where it lives:** computed **at build time** in the data pipeline (or an Astro util) and emitted two ways:
  1. a per-territory inline CSS var on the territory's root element: `style="--territory-accent: hsl(...); --territory-tint: hsl(...)"`,
  2. baked into the node/territory record so SVG sigils and graph node colors use the identical value.
- **Determinism:** seed = the territory's *stable id* (e.g. `"part-4"`), not its array position, so reordering Parts never reshuffles every color. Hash the id → index → golden-angle. This is the single most important scaling property in the whole token system.

> **Sprint 1 schema feedback (territory color):** add to each territory record — `territory_id` (string, stable slug), `territory_index` (int, derived from a hash of `territory_id` for golden-angle), `accent_hsl` (string, derived), `tint_hsl` (string, derived). Components must read these, never recompute, so map / graph / sigil / badge all agree.

---

## 2. Core Reusable Component Kit

Design principle for the whole kit: **build the "parchment/brass feeling" from CSS + inline SVG filters, not images.** A single shared `<ParchmentTexture/>` SVG `<defs>` (one `feTurbulence` + `feColorMatrix` → a tileable noise) is referenced by `url(#parchment)` everywhere; corner ornaments are a 1 reusable SVG path scaled into 4 corners; brass edges are gradients + `box-shadow`, not bevel images. This keeps the entire visual language at a few KB and themeable by tokens.

Astro-static vs React-island rule of thumb: **static if it only renders props; island only if it owns state or listens to events.** Most of the kit is static.

| Component | Purpose | Static / Island | Key props | Data-driven via |
|---|---|---|---|---|
| **ScrollPanel** | The framed parchment side panel (landing left/right scrolls, journal). | Static (slot-based) | `tone="parchment\|dark"`, `edge="curl\|frame"`, `size` | children/slots only; pure presentational |
| **BrassFrame / Cartouche** | Ornate label/title frame around a heading or crest. | Static | `as` (h1/h2), `ornament="full\|corners\|none"`, `accent?` | accent defaults to `--territory-accent` from context |
| **AffordanceBar** | Bottom hint bar (drag / scroll / click / search). | Island (light — keyboard + search trigger) | `hints[]`, `onSearch` | `hints[]` array of `{icon, label, key}` |
| **DepthBadge** | L1–L5 pill, also the depth switcher segment. | Static pill; switcher is Island | `level (1-5)`, `active`, `interactive` | reads `--depth-{n}`; label map from one constant |
| **DepthSwitcher** | The evocative L1→L5 selector that swaps content TYPE. | Island | `levels[]` (which exist for this node), `current`, `onChange` | `levels[]` derived from which `### L{n}` blocks the node has |
| **RoadLine** | Dotted journey road (SVG path, draws on). | Static SVG (animation = CSS) | `from`, `to`, `stops`, `variant="prereq\|builds\|read_next"`, `curve` | endpoints are layout-provided coords or a normalized 0–1 param; dasharray encodes variant |
| **TerritoryCrest / Sigil** | Procedural per-territory emblem from a seed. | Static SVG | `seed (territory_id)`, `size` | deterministic SVG from seed — see below |
| **Compass** | Orientation / "you are here" + map reset. | Island | `heading`, `onRecenter` | bound to map viewport state |
| **NodeCard** | Destination preview card (search results, "where this leads" stops, territory grid). | Static | `node`, `variant="grid\|stop\|searchhit"`, `showDepths` | one `node` record; renders title, territory tint stripe, DepthBadge row, tags |
| **JournalEntry** | Explorer Journal row (progress, upcoming stop, unlock reward). | Static | `kind="progress\|next\|reward"`, `data` | reads journey-progress object (client state on destination/landing) |
| **PaperTrailItem** | A historical paper row at node bottom. | Static | `paper` ({title, authors, year, arxiv, surface?}) | from node's `papers[]` |
| **SearchScroll** | Categorized search overlay (Concepts / Destinations / Journeys) w/ depth badges + map highlight. | Island (wraps Pagefind) | `categories`, `onHighlight` | Pagefind results + node/journey index |
| **MapCanvas** | The explorable world / territory layout host. | Island | `territories\|nodes`, `edges`, `mode="world\|territory"` | force/packing layout from graph.json (no hand coords) |

**Component notes that matter:**

- **TerritoryCrest/Sigil (the "no-art" emblem):** generate a small heraldic mark deterministically from `territory_id`. Concretely: hash the id → a few integers → drive (a) number of points on a rotational-symmetry polygon (3–8), (b) inner/outer radius ratio, (c) a 2–3 ring motif (dot ring / chevrons / bars), (d) stroke vs fill, all stroked in `--territory-accent` on a parchment or void disc. Pure `<path>`/`<circle>` math, ~40 lines, renders identically client and server, scales to any N territories. This is the single procedural-art workhorse and replaces every per-Part illustration. Keep one `sigil(seed)` function; never special-case a territory.

- **RoadLine variants encode edge type** (the locked "dotted roads with stop counts" + the graph's typed edges): `prerequisite` = solid-ish dense dash in brass-700 (the road you must have already walked), `builds_toward` = medium dash in territory-accent, `read_next` = sparse dot in onbg-300. One component, three dasharray/opacity presets keyed off `variant`. Stop count renders as small brass nodes spaced along the path via `getPointAtLength` — but to stay layout-free, accept normalized control points and let CSS/SVG handle the curve; never store pixel coordinates.

- **DepthSwitcher is the heart of "depth-as-format."** Its `levels[]` is *not* always `[1,2,3,4,5]` — it's only the depth blocks the node actually has (stub nodes may have L1–L3). Derive it in Sprint 1 (`available_depths: int[]`). On change it crossfades content and swaps the *renderer*: L1/L4 → prose, L2 → diagram slot, L3 → KaTeX, L5 → Pyodide island. The switcher itself is dumb; the parent picks the renderer by level.

---

## 3. Typography

Two faces, both **self-hosted** (no Google Fonts request — performance + offline + open-source clean), subset to Latin + math glyphs.

- **Display / "cartographer" face (titles, cartouches, territory names):** **Cinzel** (SIL OFL) — engraved-Roman, reads as old-map/heraldic without going full blackletter (which would wreck legibility). Use *only* for h1/h2, territory crests, the wordmark. Alternative if Cinzel feels too "wedding invitation": **IM Fell English** (OFL) for a more antique press feel, but it's noisier — prefer Cinzel for usability. **Never** use the display face below ~20px or for body.
- **Body / UI face:** **Inter** or system stack (`-apple-system, Segoe UI, …`) for everything readable — L1–L4 prose, UI chrome, journal. The fantasy lives in the *frame*, not the paragraph. This protects readability and is the maintainable default.
- **Mono (L5 code, tensor shapes, KaTeX fallback):** **JetBrains Mono** or system mono.

**Scale (modular, 1.2 on body, larger jumps on display):**
```css
--font-display: "Cinzel", Georgia, serif;
--font-body: "Inter", -apple-system, "Segoe UI", system-ui, sans-serif;
--font-mono: "JetBrains Mono", ui-monospace, monospace;
--fs-700: 2.5rem;  /* territory title */
--fs-600: 1.9rem;  /* node title */
--fs-500: 1.4rem;  /* section / cartouche */
--fs-400: 1.0rem;  /* body */
--fs-300: .875rem; /* metadata, badges */
--fs-200: .75rem;  /* captions, stop counts */
--lh-body: 1.65; --lh-tight: 1.2;
```
Keep display headings to `letter-spacing: .04em` and `--c-brass-300` fill for the engraved look; body stays `--text-on-scroll` on parchment / `--text-on-page` on void. **Load display face `font-display: swap` and preload only the body face** — display is above-the-fold but small in volume; body is the perf-critical one.

---

## 4. Motion

Subtle, GPU-friendly, all on `transform`/`opacity`/`stroke-dashoffset` (no width/height/top/left animation → no layout thrash). One shared easing + duration token set so every surface feels like one product.

```css
--ease-map: cubic-bezier(.22,.61,.36,1);   /* pan/zoom, panel slide — decel */
--ease-soft: cubic-bezier(.4,0,.2,1);
--dur-fast: 140ms; --dur-base: 240ms; --dur-slow: 420ms; --dur-draw: 800ms;
```

- **Map pan/zoom:** transform-only on the MapCanvas group, `--ease-map`. Inertia optional and cheap; cap zoom levels (world → territory → destination = the two-level drill, not infinite).
- **Panel slide-ins (scrolls/journal):** `transform: translateX` + opacity, `--dur-base --ease-map`. Slide from the edge they're docked to.
- **Depth-switch crossfade:** old content `opacity→0` (120ms) → swap renderer → new `opacity 0→1` + 4px `translateY` settle (`--dur-base`). Never animate height; reserve space or let it reflow once after fade-in.
- **Journey-road draw-on:** animate `stroke-dashoffset` from path length → 0 (`--dur-draw --ease-soft`), staggered per road. This is the signature flourish; keep it to first reveal + on-hover, not looping.
- **Sigil/crest:** at most a slow `opacity`/`rotate` glint on hover. No idle animation (battery + distraction).

**`prefers-reduced-motion`:** a single global block sets all `--dur-*` near-0 and replaces draw-on/crossfade with instant state; map zoom snaps instead of glides. Wire it once at the token layer, not per component.

**Avoid:** parallax raster layers, `box-shadow` transitions (repaint-heavy — fake with a pre-rendered overlay opacity), animating SVG `feTurbulence` (expensive), any `will-change` left on permanently, JS-driven `requestAnimationFrame` for things CSS can do.

---

## 5. Starlight Integration Strategy

The locked decision keeps Starlight **for Pagefind + dark tokens**, but the landing/territory/destination experiences are custom full-bleed layouts. Concrete coexistence plan:

1. **Two layout families in one Astro site.**
   - **Custom surfaces** (`/`, `/territory/[id]`, `/destination/[node]`): plain **Astro pages with our own full-bleed layouts**, *not* Starlight pages. They import `atlas-tokens.css` and the component kit. They do **not** use Starlight's `<StarlightPage>`/docs chrome (sidebar/TOC/header) — that chrome is the thing we're replacing.
   - **Content/utility surfaces** that benefit from docs ergonomics (the glossary = Appendix B, contributor docs, maybe a raw "reader mode" of a node): keep as **Starlight content collection** pages so they get Pagefind indexing and prose styling for free.
2. **Keep Pagefind working for the custom surfaces too.** Pagefind indexes the built HTML, so as long as destination pages render their node text into the static HTML (they will — L1–L4 are server-rendered; only L5/Pyodide is lazy), Pagefind picks them up. Add `data-pagefind-body` to the node article and `data-pagefind-meta` for `territory`, `depths`, `node_id` so the **categorized search** (Concepts/Destinations/Journeys with depth badges) is driven by Pagefind metadata rather than a second search index. **This is the cheap path** — Pagefind already does build-time, no-API search; our SearchScroll is a themed wrapper over `pagefind.search()`.
3. **Override Starlight tokens cleanly — don't fight the cascade.** Starlight exposes its theme via CSS custom props (`--sl-color-*`, `--sl-font`, etc.). In `astro.config` set `customCss: ['./src/styles/atlas-tokens.css', './src/styles/starlight-overrides.css']`. In `starlight-overrides.css`, remap Starlight's props to ours (`--sl-color-bg: var(--bg-page); --sl-color-accent: var(--accent); --sl-font: var(--font-body)`) so the few Starlight-rendered pages (glossary, docs) inherit the Atlas look without us restyling Starlight internals. Lock theme: `config: { themes: false }`-style — disable the toggle, force `data-theme="dark"`.
4. **When to drop Starlight chrome entirely:** the three hero surfaces drop ALL Starlight chrome (custom layouts). Only the glossary + contributor/reference pages keep Starlight's layout. If maintaining the token-remap bridge ever costs more than it saves, the fallback is to drop Starlight as a layout entirely and keep **Pagefind as a standalone dependency** (it's installable without Starlight) — that's the clean escape hatch, so we're never locked in.

**Friction flags + resolutions:**
- *Friction:* Starlight wants to own routing/layout; our hero pages don't. *Resolution:* they're just Astro pages alongside Starlight's route group — Astro allows both. Low risk.
- *Friction:* Starlight's prose CSS could leak into custom surfaces. *Resolution:* scope Starlight's content styles to its layout wrapper; custom surfaces never render inside `.sl-markdown-content`.
- *Friction:* Pagefind only indexes pages in the build output with body markers. *Resolution:* ensure SSR of node text (done by design — L1–L4 are static), add the `data-pagefind-*` attributes in the destination layout. If a node is mostly L5 code, also emit its L1 into a `data-pagefind-meta` summary so it's findable.

---

## 6. Component-by-Surface Matrix + mobile notes

Proves reuse: every surface is assembled from the same primitives.

| Component | World Landing | Territory | Destination (node) | Search overlay |
|---|:--:|:--:|:--:|:--:|
| ScrollPanel | ● (L welcome + R journal) | ● (overview) | ● (journal + paper trail) | ● (results scroll) |
| BrassFrame/Cartouche | ● (wordmark) | ● (territory title) | ● (node title) | ● (category heads) |
| AffordanceBar | ● | ● | ○ (contextual) | – |
| DepthBadge | ○ (legend) | ● (per node) | ● (switcher) | ● (per hit) |
| DepthSwitcher | – | – | ● | – |
| RoadLine | ● (suggested journeys) | ● (intra-territory) | ● ("where this leads") | ● (journey hits) |
| TerritoryCrest/Sigil | ● (each region) | ● (hero) | ○ (breadcrumb) | ○ (territory hits) |
| Compass | ● | ● | – | – |
| NodeCard | ● (region preview) | ● (grid) | ● (stops) | ● (hits) |
| JournalEntry | ● | ○ | ● | – |
| PaperTrailItem | – | – | ● | ○ |
| MapCanvas | ● (world) | ● (territory) | – | ○ (highlight target) |

(● primary use · ○ secondary/optional · – not used)

**Mobile-aware notes per primitive (desktop primary, but no surface breaks on narrow):**
- **ScrollPanel:** desktop = docked side scroll; mobile = becomes a bottom sheet / stacked full-width card. Same component, container-query breakpoint, no second component.
- **MapCanvas:** desktop = pan/zoom canvas; mobile = the *same* force/packing layout but pre-fit to viewport with pinch-zoom; if perf suffers on low-end, fall back to a **list-of-territories** view from the identical data (cheap fallback, no new data).
- **AffordanceBar:** desktop shows keyboard hints (drag/scroll/click/search); mobile drops keyboard glyphs, keeps the search affordance as a sticky button.
- **DepthSwitcher:** desktop = horizontal L1–L5 segmented; mobile = same segmented control, horizontally scrollable, or a compact dropdown under ~360px.
- **RoadLine:** SVG scales freely; on mobile reduce stop-dot count / hide stop-count labels under a width threshold via CSS, don't recompute.
- **Sigil:** pure SVG, resolution-independent — free on mobile.
- **Compass:** hide on mobile (gesture nav replaces it); not load-bearing.
- **NodeCard:** grid → single column; the territory tint stripe + DepthBadge row stay.

---

## 7. Sprint 1 schema feedback (explicit fields this surface needs in atlas.json / graph.json)

The design system can't stay data-driven without these. Name · type · how derived:

**Per node (atlas.json):**
- `node_id` · string · stable slug, e.g. `"4.1"` / `"tokenization"`. Used as key, anchor, Pagefind meta, graph node id.
- `territory_id` · string · the Part slug (`"part-4"`). Drives territory color + crest + breadcrumb.
- `title` · string · node heading.
- `available_depths` · int[] · which `### L{n}` blocks exist (parser scans headings). **Drives DepthSwitcher — non-negotiable.**
- `summary_l1` · string · first paragraph of L1, plain text. For NodeCard hover, search meta, sigil-less previews.
- `tags` · string[] · from the `[CANON]/[SURFACE]/[OWNED]` + `⏳` flags. Drives the warn-colored "stale-prone" marker.
- `is_surface` · bool · derived from `[SURFACE]`/`⏳`. Drives `--c-warn` treatment + "track, link out" UI note.
- `papers` · array of `{title, authors, year, arxiv?, surface?}` · parsed from `### Papers`. Drives PaperTrailItem.
- `study_materials` · `{book?, video?, blog?, visual?}` · parsed from `### Study materials`.

**Per edge (graph.json):**
- `source`, `target` · node_id.
- `type` · enum `prerequisite | builds_toward | read_next` · **drives RoadLine variant.** ⚠️ **The content currently encodes edges two inconsistent ways** — prose arrows inside `### Read next (graph edges)` (`**X** -> node 4.2 (...)`) *and* the README's `**Prerequisites:** [[X.Y]]` / `**Builds toward:** [[X.Y]]` frontmatter. Pick ONE canonical form in Sprint 1 (recommend the `[[wikilink]]` frontmatter — trivially parseable, typed, bidirectional-checkable) and treat the prose arrows as display-only. Without this, edge typing (and therefore road styling) is guesswork.
- `dangling` · list · edges pointing at unwritten/stub nodes (148 stubs exist) · so RoadLine can render a "road into the fog" state rather than 404 — needed because most nodes are stubs today.

**Per territory (graph.json or derived):**
- `territory_id`, `territory_index` (hash-derived for golden-angle), `accent_hsl`, `tint_hsl`, `name`, `node_count`, `completed_count` · drive map regions, crest seed, journal progress.

---

## 8. Risks + cheap fallbacks

- **Risk: golden-angle hues drift toward muddy/clashing at high N with low S.** *Fallback:* if two adjacent territories read too close, allow a tiny L jitter from the same seed hash — still deterministic, still zero manual work.
- **Risk: 148/150 nodes are stubs — the map looks empty/broken.** *Fallback:* the `dangling` + `available_depths` fields let us render stub destinations as "uncharted" (fogged crest, road-into-fog) instead of dead links. The design *embraces* incompleteness as "frontier to explore" rather than hiding it.
- **Risk: MapCanvas force layout jitters / is slow at 500+ nodes.** *Fallback:* the two-level drill means we never render 500 nodes at once — world shows 14 territories, territory shows ~10–15 nodes. Force layout per-territory is trivially small; the world map can be a fixed packing (circle-pack of territories) with no simulation at all. Prefer circle-pack at world level, force only inside a territory.
- **Risk: Pagefind doesn't index Pyodide-lazy L5.** *Accepted* — L5 is code, not search target; L1–L4 SSR covers findability. No action needed beyond the `data-pagefind-meta` summary.
- **Risk: parchment `feTurbulence` repaints on zoom.** *Fallback:* render the texture once to a static layer behind the map, not per-card; cards use a flat parchment fill + a single shared noise overlay at low opacity.
- **Risk: Cinzel feels "fantasy wedding" not "AI cartography."** *Cheap test:* it's one token swap (`--font-display`) — prototype landing with Cinzel vs IM Fell vs a condensed grotesque-caps and pick; nothing else changes.

---

**Relevant files (all absolute):**
- `D:\My-Projects\DataMaster\00_MASTER_PLAN.md` — vision, content standard (§3), build order.
- `D:\My-Projects\DataMaster\01_CONTENT_INDEX.md` — 14 territories (Parts 0–12 + Appendix A; Appendix B = glossary, not a territory), 150 node ids.
- `D:\My-Projects\DataMaster\volumes\Part4_Transformer_Architecture.md` — reference node format: `### L1…L5`, `### Common misconceptions / Papers / Study materials / Read next (graph edges)` (see lines 149–179 for the metadata-block shape the parser must read).
- `D:\My-Projects\DataMaster\README.md` — documents the alternate `**Prerequisites:** [[X.Y]]` / `**Builds toward:** [[X.Y]]` edge frontmatter (lines 96–130) that conflicts with the prose-arrow edges — the Sprint 1 edge-format decision.
- No `package.json` / `astro.config.*` exists yet — web side is greenfield; token + Starlight-override plan has no legacy CSS to fight.

**Single biggest call in this spec:** territory colors must be **generated from a hashed stable id via golden-angle in build-time data**, surfaced as `accent_hsl`/`tint_hsl` fields, and read identically by map regions, graph nodes, crests, and badges. That one decision is what lets the whole visual system scale 14 → 500 with zero per-Part work — everything else (sigils, road variants, depth ramp) is downstream of getting that token generation right.
