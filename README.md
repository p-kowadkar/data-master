# AI Atlas

**A browser RPG where your Python spells change the world.** Sage meets you in Emberfall just as a lesser demon attacks. Edit a single line and cast it. The first hint is a working example. The feedback depends on what your spell actually said.

## Play Emberfall

Follow a changing curse, fight a swarm with a loop, and escape a burning stair. In the vault, train a tiny neural network to see through General Traptrix’s illusion. Try flipping the gems inside your trained ward, then use it to cross the bridge. The spellbook keeps the skills you learned and lets you replay cleared quests. There’s also a secret in the night sky.

## Play Bellwood Road

Return to the inn after Traptrix to meet Nia and follow a missing caravan. Use lists, dictionaries, loops, functions and sets to find the road and rescue the wagons. Try the hidden wagon and visit the baker for a changed version of the toll problem.

## Explore the coast

Open **Spellbook → Explore the Attention Route** to play the five coastal missions. Aim the beacon, retrieve the closest echoes, repair the lighthouse, wire the relay, and send a transmission to the capital. The expedition saves completed missions separately. Use **Field guide** for the underlying concepts, five Attention depths and the optional lighthouse return mission.

The mission controls double as experiments. Compare retrieval scores under different metrics, try a fixed divisor on the lighthouse dial, cut the relay’s updates, or change a future signal and see which decoder outputs move. Optional field notes explain the results as you play. You can assemble the lighthouse expression from controls or type the Python yourself.

Use Node.js with npm and Python with `jsonschema` installed. From the repository root, run

```bash
cd web
npm install
npm test
npm run validate
npm run dev
```

Open the local URL printed by Vite. Emberfall uses locally served Python assets and authored Sage dialogue. The optional lighthouse downloads Pyodide and NumPy from a CDN. Play solo without an account, API key or backend. For the production build, run `npm run build` in `web/`. See [the web guide](web/README.md) for technical details.

## Play The Second Bell

Follow Nia from the Launchpad through four acts and fourteen regions. The campaign includes 61 story encounters, 54 optional encounters, hidden relics, the ferry return, and the Become the Sage finale. Every encounter is a broken Python spell: fix it, cast it, and watch what your own function does to the world. Each region ends with a two-phase boss, and cleared spells come back later to be written again from a blank scroll. The journal tracks progress across sessions. Open **Spellbook → Open the Library** anytime to search all 115 lessons and read their five depths, original code examples, glossary, and source volumes.

The spells are small local experiments. The Library holds the fuller implementations, which can require packages or hardware listed in the lesson. The solo campaign runs with authored Sage dialogue and local saves.

## Write spells and build an apprentice

Open **Spellbook → Visit the Workshop** to practice any of the 115 lessons in Python. Try the visible example, then run the full checker on additional cases. Where a story quest asks for the same spell, your verified code travels into it, ready to cast. It also travels with you in an exported portfolio. The Workshop has one return patrol per region with a changed rule.

**Build your apprentice** combines seven verified spells into one local rescue rehearsal. Test the apprentice against stale evidence, a timed-out dispatch, a deletion request, a restricted action, an unsure one, a late scout, and a regression that the overall score hides. A passing run can export a standalone Python file that reproduces all seven checks.

## Explore the Expedition Atlas

Open **Open the Expedition Atlas** from the spellbook or the story. Every region has a replayable expedition. Pick the ridge or the hollow, spend supplies on casts and optional Sage clues, and bring a seal back after beating both guardian phases. Restore all fourteen districts to open a final expedition that mixes skills from five subjects.

The daily expedition has a shared seed and standard equipment. The crew board gives the navigator and lookout different information for the same ferry dispatch. Exchange a private briefing link and report code, or inspect both roles yourself. The journal can reopen a run and show what a missed spell did to the party.

| Start here | What it covers |
| --- | --- |
| [Master plan](plan/MASTER_PLAN.md) | Game design, learning goals, playstyles, companion and capstone |
| [The Second Bell](plan/CAMPAIGN.md) | Story, regional bosses, player actions and win checks for each lesson |
| [Bellwood Road](plan/BELLWOOD_ROAD.md) | Chapter design, dialogue, spell examples and fixtures |
| [Build plan](plan/BUILD_PLAN.md) | Current implementation, next playtest and acceptance checks |
| [Living World and Sage](plan/LIVING_WORLD_AND_SAGE.md) | Missions, a playable ferry puzzle, challenge variation and the editorial process |
| [Content index](plan/CONTENT_INDEX.md) | Curriculum coverage across 115 full lessons, one nested topic and 34 glossary entries |
| [Working handoff](plan/KICKOFF_PROMPT.md) | How to begin a new Claude or Codex session |

## Curriculum and contributions

The [volumes](volumes/) contain five depths per standalone lesson. L1 introduces the idea, L2 explains the mechanism, L3 develops the math, L4 explores research and L5 supplies Python. Individual examples can require their own dependencies. The Library exposes all five depths for every full lesson.

Use `volumes/Part*.md` and `volumes/AppendixA_*.md` for current work. Preserve stable IDs, primary sources, common misconceptions and links to related topics. For a new playable activity, pair the lesson with a [mission brief](plan/LIVING_WORLD_AND_SAGE.md#working-with-claude-on-the-volumes).

Review the code before running it. For example, the following command runs the Python blocks in the agent appendix from the repository root. Inspect the final failure count and the expected behavior of exercises that deliberately start with a broken rule.

```bash
python _verify_code.py volumes/AppendixA_Agent_Layer.md
```

## Earlier experiments

[Archived plans](plan/archive/) preserve earlier product directions. The static `atlas_preview.html` experiment and the FAISS retrieval prototype are separate from the game. The [source parser](pipeline/parse_nodes.py) is shared with the current web tools.

<details>
<summary>Legacy preview and retrieval commands</summary>

From the repository root, the old preview can be regenerated with

```bash
python pipeline/parse_nodes.py
python pipeline/build_preview.py
```

The separate retrieval prototype reads `OPENAI_API_KEY` and uses a locally generated FAISS index. Its ingestion script collects Markdown files across editions. Running these commands rebuilds the local index.

```bash
pip install -r requirements.txt
python 1_ingest.py
python 2_embed.py
python app.py
```

</details>

## License

MIT
