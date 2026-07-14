# AI Atlas — `web/` (Attention vertical slice)

The first playable layer of AI Atlas: a procedural-cartography map of the
Attention Route, rendered from `public/concepts.json`. Built Vite + React +
TypeScript, SVG cartography, no backend.

**This is the current, working frontend.** The Astro + Starlight + d3-zoom
plan described in `../plan/BUILD_PLAN.md` and `../plan/DESIGN_NOTES.md` was
paused mid-build (see `../plan/KICKOFF_PROMPT.md` for the full history) and
is not what's running here. Don't take stack direction from those files.

## Run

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
  decision to keep MHA a nested L4 chamber until expansion #1.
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
- `../pipeline/parse_nodes.py` (from the earlier Astro-era plan) already
  tackles L1-L5-out-of-markdown parsing — format variants, metadata blocks,
  trailing-section drift. Worth reading before writing a new parser for the
  depth renderer, even though the rest of that pipeline isn't in use here.

## Out of scope here (next up)

L1-L5 depth renderer, Pyodide, the Attention gate, Oracle, accounts/backend,
the full 115-node parser. See `../plan/KICKOFF_PROMPT.md` for the current
build plan.
