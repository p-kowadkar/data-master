# AI Atlas — Emberfall and the Attention Route

Vite, React and TypeScript run a single-player RPG. Start in Emberfall with
Sage. Select **Spellbook → Explore the Attention Route** to visit the earlier
coast campaign and its SVG field guide. Select **Emberfall** to return.

See the [master plan](../plan/MASTER_PLAN.md) for the campaign, the
[build plan](../plan/BUILD_PLAN.md) for checkpoints, and the
[handoff](../plan/KICKOFF_PROMPT.md) for the next session.

## Run

From `web/`, use Node.js with npm, plus Python with `jsonschema` installed
for validation. Emberfall ships its own Python runtime. Only the lighthouse
trial needs a CDN for Pyodide and NumPy.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle -> dist/
npm test           # TypeScript, Python spell and neural network tests
npm run validate   # JSON Schema + provenance check against ../volumes
```

The [campaign check](tools/validate_campaign.py) compares [quest designs](../plan/CAMPAIGN.md) with the IDs, titles and source files from the volume parser. It checks story paths and rejects missing or duplicate lessons. A passing design check does not imply that those encounters are playable.

`npm run validate` also checks `public/concepts.json` against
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

## How Emberfall works

- [Adventure](src/rpg/Adventure.tsx) keeps one battle on screen. The [quest scripts](src/rpg/quests.ts) provide hints and feedback. Local storage key `aiatlas:emberfall:v1` keeps completed quests, sound preference and the secret companion. Reloading starts the next uncleared quest. Edits and unfinished bridge crossings are temporary.
- [Spells](src/rpg/spells.py) run in a [Pyodide worker](src/rpg/spell.worker.ts). The starter language permits print, simple names, comparisons, conditions and bounded loops. The game checks output against multiple inputs where applicable. Vite serves the installed Pyodide files under `python/`, including the standard library as `stdlib.data`. This worker is for local play. Keep it separate from services, credentials and server-side execution.
- [Traptrix](src/rpg/Ward.tsx) uses a small Python classifier with zero to four hidden neurons, tanh hidden activations and a sigmoid output. The player picks the width. The game runs 500 full-batch gradient steps with a fixed initialization seed. The four XOR examples teach the model. Four different brightness pairs check it. The optional probe displays the learned responses on the original examples, lighting a neuron when its activation exceeds zero. The bridge shuffles each row and checks steps against the actual gem rule. These few examples illustrate a pattern and give no general accuracy guarantee.
- [Artwork and prompts](src/art/README.md) cover both chapters. Sounds use Web Audio. The game respects reduced motion and provides a mute toggle.

## What renders from Attention Route data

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
- Zoom (`Coast.tsx`, `VIEWS`) is an instant viewBox reframe, not an animated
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

**Try the return mission** becomes available after the first pass.
Predict whether a copied repair survives two input changes, diagnose
the fault, and check your own repair on five new shapes. The activity
records help used and elapsed time since the original pass. The
[playtest plan](../plan/BUILD_PLAN.md#e--a-return-trip-that-tests-understanding)
covers a first-time player session and a delayed visit.
