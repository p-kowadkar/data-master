# AI Atlas | Claude and Codex handoff

**Updated 21 December 2026.** Open this file first in a fresh session. The project is in `D:\My-Projects\DataMaster`. Pranav is building an open-source, game-first AI learning world. A player starts by repairing a lighthouse and eventually builds a personal version of the Sage that guided them.

## Read the right plan

1. [Master plan](MASTER_PLAN.md) defines the product, campaign, eight playstyles, companion, bosses and capstone.
2. [Build plan](BUILD_PLAN.md) records the working baseline, delivery order and acceptance tests. **D is playable and ready for a first-time player session.**
3. [Living World and Sage](LIVING_WORLD_AND_SAGE.md) contains the first session, two playable ferry puzzles, variation experiment, editorial workflow, community designs and [mission brief](LIVING_WORLD_AND_SAGE.md#working-with-claude-on-the-volumes).
4. [Content index](CONTENT_INDEX.md) tracks written coverage. Use the current Markdown in `volumes/Part*.md` and `volumes/AppendixA_*.md` for the actual lessons.

The [design studies](DESIGN_NOTES.md), [mechanics research](GAME_MECHANICS_RESEARCH.md) and [previous kickoff](archive/KICKOFF_PROMPT.md) preserve earlier decisions and evidence. Follow the current build plan if their recommendations differ. The earlier Astro, Starlight, d3-zoom, force-layout and graph export work is parked.

## What exists

- **Curriculum.** 115 parsed concepts with L1 to L5 across Parts 0 to 12 and Appendix A. The 150 checked index entries also include 34 glossary terms and 4.5, a nested multi-head attention topic in 4.4 L4. Use stable source IDs. Older `Volume_*.md` and PDFs are earlier editions.
- **Playable slice.** [Vite, React, TypeScript and procedural SVG](../web/README.md). The [five stops](../web/public/concepts.json) are Linear Algebra, Embeddings, Attention, The Transformer Block and Transformers. Attention exposes five depths and the Silent Lighthouse. Players predict how the strongest weight changes, then repair the receiver. A Pyodide worker verifies five shapes. Passing opens the road and persists locally.
- **Source pipeline.** [parse_nodes.py](../pipeline/parse_nodes.py) feeds [extract_depths.py](../web/tools/extract_depths.py). [validate_concepts.py](../web/tools/validate_concepts.py) checks the route against its schema and source anchors. [validate_depths.py](../web/tools/validate_depths.py) checks extracted content against the original Markdown. Preserve this provenance.
- **New material.** [A.4 to A.6](../volumes/AppendixA_Agent_Layer.md#a4-multi-agent-orchestration) include the NYC talk's twelve patterns, dispatch and review exercises, framework mappings and interoperability notes. Their exercises run offline in Python. The sequel with the two warnings is a design experiment.
- **Still planned.** First-time player and delayed-transfer studies, a reusable mission engine, map expansion, companion, Sage, live service integrations, community, offline web packs and capstone.

## The next working session

Follow Pranav's current request. For game work, start with [stage D](BUILD_PLAN.md#d--the-silent-lighthouse). Keep the current five stops and the five-glyph cartography kit. Do not promote 4.5 or expand the route by default. The baseline runs without a backend, accounts or a live tutor.

1. In `web/`, install dependencies if needed. Run `npm run build` and `npm run validate`. Use a fresh browser profile for the lighthouse and its unlock.
2. Observe what a first-time player tries, which help they open and whether they can explain their repair. [Progress tracking](../web/src/atlas/progress.ts) records observable events, including a deliberately revealed solution, and preserves older unlocks.
3. Use the findings to tune the encounter and prepare stage E's unfamiliar return case. Keep the numerical checks and distinguish browser verification from evidence of retention. Revisit the map contract when a second route is justified.

For curriculum or PDF work, follow the mission brief. Trace changes to reviewed source revisions. Check the math, run the affected trusted examples, record dependency limits and regenerate affected depth exports. Keep AI proposals separate from approved content. No crawling, external publication, scheduled jobs or paid services are required to author a local mission.

## Working agreement

- Discuss the approach and tradeoffs in plain language before major code changes. Get a green light on large implementation steps and hard-to-reverse choices such as the map contract or a new service.
- Work in small, playable increments. Verify rendered changes and interactions in the browser as well as running the validation commands. Keep the feature status and evidence in sync.
- Keep prose direct and use double hyphens when a dash is needed. No AI attribution in commits. Preserve unrelated work in the shared workspace.
