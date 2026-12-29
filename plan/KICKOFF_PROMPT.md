# AI Atlas | Claude and Codex handoff

**Updated 29 December 2026.** Open this file first in a fresh session. The project is in `D:\My-Projects\DataMaster`. Pranav is building an open-source AI learning RPG. Sage teaches a beginner to cast a Python spell against a lesser demon. The long-term goal is to build a personal version of Sage.

## Read the right plan

For 3D work start with [The Awakening](awakening/README.md), [the first playable](awakening/EMBERFALL.md) and [the native backlog](awakening/PRODUCTION.md). This is a plan for Unreal Engine 5, C++ and Blueprints. Keep the existing browser game independently playable. [Game design](GAME_DESIGN.md) preserves the earlier browser experiment and teaching notes.

1. [Master plan](MASTER_PLAN.md) defines the product, campaign, eight playstyles, companion, bosses and capstone.
2. [Campaign](CAMPAIGN.md) maps 115 lessons to 61 story quests and 54 optional quests across four acts. [Bellwood Road](BELLWOOD_ROAD.md) records the first chapter after Emberfall. The [build plan](BUILD_PLAN.md) records release order, evidence and acceptance tests.
3. [Living World and Sage](LIVING_WORLD_AND_SAGE.md) contains the first session, two playable ferry puzzles, variation experiment, editorial workflow, community designs and [mission brief](LIVING_WORLD_AND_SAGE.md#working-with-claude-on-the-volumes).
4. [Content index](CONTENT_INDEX.md) tracks written coverage. Use the current Markdown in `volumes/Part*.md` and `volumes/AppendixA_*.md` for the actual lessons.

The [design studies](archive/DESIGN_NOTES.md), [mechanics research](archive/GAME_MECHANICS_RESEARCH.md) and [previous kickoff](archive/KICKOFF_PROMPT.md) preserve earlier decisions and evidence. Follow the current build plan if their recommendations differ. The earlier Astro, Starlight, d3-zoom, force-layout and graph export work is parked.

## What exists

- **Curriculum.** 115 parsed concepts with L1 to L5 across Parts 0 to 12 and Appendix A. The 150 checked index entries also include 34 glossary terms and 4.5, a nested multi-head attention topic in 4.4 L4. Use stable source IDs. Older `Volume_*.md` and PDFs are earlier editions.
- **Web app.** [Vite, React and TypeScript](../web/README.md). It runs Python in the browser and saves on the device. It has no accounts and no backend.
- **Source check.** [parse_nodes.py](../pipeline/parse_nodes.py) reads the lessons for [validate_campaign.py](../web/tools/validate_campaign.py), which checks the quest plan against them. The game itself loads `volumes/Part*.md` and `volumes/AppendixA_*.md` directly.
- **New material.** [A.4 to A.6](../volumes/AppendixA_Agent_Layer.md#a4-multi-agent-orchestration) include the NYC talk's twelve patterns, dispatch and review exercises, framework mappings and interoperability notes. Their exercises run offline in Python. The sequel with the two warnings is a design experiment.
- **Default adventure.** [Emberfall](../web/src/rpg/Adventure.tsx) has four Python quests, a trainable neural ward, General Traptrix as the boss, a secret wisp and an authored Sage. Each quest is a walk with Sage, a try by hand, a skirmish and a fight. The other regions still go straight to the fight.
- **Campaign.** All 115 lessons are [broken spells to repair](../web/src/campaign/quests/), with a replay of the player's own function, a two-phase boss in every region, spaced patrols and a multi-phase finale.
- **Removed.** The first prototype, the Attention Route map with its lighthouse trial, went on 28 December 2026. The git tag `before-cleanup` keeps it.
- **Still planned.** First-time player and delayed-transfer studies, a reusable mission engine, map expansion, live Sage service, multiplayer, offline web packs and capstone.

## The next working session

**Native track.** Planning is complete for the first build. No Unreal project has been created yet. When starting implementation, take A01–A06 in [production](awakening/PRODUCTION.md) and record the host, build and movement evidence. The first review is a two-route traversal with one bell and a persistent ladder. Use the [engineering plan](awakening/ENGINEERING.md) for the packaged Python experiment. Cloud provisioning, external publishing and account changes are outside this first build.

**Browser track.** The following notes apply to the existing application.

Follow Pranav's current request. Keep the character dialogue, editable Python, visible spell effects and small optional hints. The [campaign](CAMPAIGN.md) runs from Bellwood Road through 115 curriculum encounters and the finale. The Library holds the full source and all five depths for each lesson.

All eighteen sprints in the [sprint table](BUILD_PLAN.md#every-quest-a-broken-spell) are done. Real players have to say whether the clues are fair and whether the skills last. Sound, a real phone and a screen reader need a check by hand. A public release, a live Sage and multiplayer each need Pranav’s go-ahead. See [the native campaign](awakening/WORLD.md) for Sage's six proposed trials.

Where a campaign row or a Workshop exercise teaches something other than its lesson in `volumes/`, the lesson wins and the row or exercise changes.

1. In `web/`, install dependencies if needed. Run `npm test`, `npm run validate` and `npm run build`. The campaign check compares design rows to source lessons. The [repair tests](../web/tools/test_repairs.py) require a playable repair for every one of them.
2. Preserve the six current Emberfall quest IDs, previous saves, wisp and sound. Try a new profile and an old completion. Keep graph navigation, service integration and multiplayer separate from the next chapter.
3. Observe actual players separately from automated checks. Test delayed transfer with a changed rule on the road and with patrols, as the [open playtest](BUILD_PLAN.md#the-playtest-that-is-still-open) describes. Record the sample size and assistance observed before drawing conclusions.

For curriculum or PDF work, follow the mission brief. Trace changes to reviewed source revisions. Check the math, run the affected trusted examples and record dependency limits. Keep AI proposals separate from approved content. No crawling, external publication, scheduled jobs or paid services are required to author a local mission.

## Working agreement

- Discuss the approach and tradeoffs in plain language before major code changes. Get a green light on large implementation steps and hard-to-reverse choices such as the map contract or a new service.
- Work in small, playable increments. Verify rendered changes and interactions in the browser as well as running the validation commands. Keep the feature status and evidence in sync.
- Keep prose direct and use double hyphens when a dash is needed. No AI attribution in commits. Preserve unrelated work in the shared workspace.
