# AI Atlas — `web/` (Attention vertical slice)

The first playable layer of AI Atlas: a procedural-cartography map of the
Attention Route, rendered from `public/concepts.json`. Built Vite + React +
TypeScript, SVG cartography, no backend.

See the [master plan](../plan/MASTER_PLAN.md) for the campaign, the
[build plan](../plan/BUILD_PLAN.md) for checkpoints, and the
[handoff](../plan/KICKOFF_PROMPT.md) for the next session.

## Run

From `web/`, use Node.js with npm, plus Python with `jsonschema` installed
for validation. The first trial loads Pyodide and NumPy from a CDN.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle -> dist/
npm run validate   # JSON Schema + provenance check against ../volumes
```

`npm run validate` checks `public/concepts.json` against
`public/concepts.schema.json`, plus semantic checks the schema can't express
(unique ids, in-slice roads resolve, edge reciprocity, landmark-matches-type,
gated-nodes-run-on-pyodide) and — the one that matters most — **content
provenance**: it opens the real `../volumes/Part*.md` file for each node and
confirms a heading matching `source.anchor` actually exists. A node can't
point at content that isn't there without failing the build.

On this machine, the working Python binary is `python`, not `python3` —
`python3` resolves to the Microsoft Store alias stub and fails silently with
an install prompt. The `validate` script in `package.json` already accounts
for this; worth knowing if you add other Python tooling here.

## What renders from data

- `routeOrder()` in `src/atlas/layout.ts` derives the node chain from
  `concepts.json` — start at the node with no in-slice prerequisite, walk
  in-slice `unlock` edges. Order is not hardcoded.
- `buildRegions()` grows each territory's coastline as a padded support hull
  around the nodes that belong to it (`concept.territory`) plus seeded noise.
  Region *shape* is data-driven; the underlying journey spline (`layout.ts`,
  `ROUTE_WAYPOINTS`) is still authored kit tuned for 5 nodes.
- In-slice `unlock` roads become curved trail; `inSlice:false` roads become
  fog roads dissolving off the slice. `multi-head-attention` renders as a
  fogged district off Attention, not a selectable node — per the locked
  decision to keep multi-head attention inside 4.4 L4 for this slice.
- `node.type` maps to one of five reusable landmark glyphs
  (`src/atlas/glyphs.tsx`). No per-node art.

## Capped kit

Two territories, one coastline generator, one journey spline, one
road-curve function, five landmark glyphs, one fog treatment, two role
treatments (current-destination / capital) applied by flag. No sixth glyph,
no force-directed layout, no node-edge blob.

## Honest boundaries — don't let these get papered over

- The journey-spline waypoints (`ROUTE_WAYPOINTS` in `layout.ts`) are
  authored, not generated. Node *placement along* the spline is derived from
  route order; the spline's *shape* is hand-tuned for this 5-node slice. If
  this ever scales toward the full 115-node content set, that waypoint set
  needs to become generated per journey — the placement function stays as-is,
  the waypoints don't.
- Zoom (`App.tsx`, `VIEWS`) is an instant viewBox reframe, not an animated
  tween.
- Fog-road angles (`FOG_DIR` in `layout.ts`) are authored per known target
  with a hashed fallback for anything not in that table.
- [The parser](../pipeline/parse_nodes.py) feeds `tools/extract_depths.py`.
  Run `python tools/extract_depths.py attention` from this directory after
  changing the Attention lesson, then `npm run validate`. The second validation
  checks the extracted depths against the source.

## Playable today

Attention opens five depths, including the original Python source.
**Investigate the Silent Lighthouse** opens a harbor with changing signal
weights, a prediction exercise and optional clues. Pyodide checks the
repair on five shapes in a worker. A correct repair brings in the boat,
shows the repaired weights and opens the road to The Transformer Block.
Progress and observed assistance are stored in the browser. Legacy passes
still unlock the road.

The [next checkpoint](../plan/BUILD_PLAN.md#d--the-silent-lighthouse) is
a first-time player session followed by a delayed return case.
