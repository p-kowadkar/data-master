# AI Atlas

**An open-source AI learning adventure.** Explore a map of AI concepts, investigate how the machines work and repair them with code.

## Play the current route

The browser prototype connects **Linear Algebra → Embeddings → Attention → The Transformer Block → Transformers**. Open Attention and choose **Investigate the Silent Lighthouse**. Predict how the tower signals will change, compare the readings, and test a Python repair on five input shapes. A working repair brings the boat ashore and saves your road unlock in this browser. Attention also offers five depths from intuition through implementation.

Use Node.js with npm and Python with `jsonschema` installed. From the repository root, run

```bash
cd web
npm install
npm run validate
npm run dev
```

Open the local URL printed by Vite. The first trial downloads Pyodide and NumPy. The app runs without an account, API key or backend. For the production build, run `npm run build` in `web/`. See [the web guide](web/README.md) for technical details.

## Where the game is headed

The campaign begins with a broken lighthouse and ends with building a personal Sage. Players can explore, build, investigate, research, collect, tackle bosses, compete or collaborate. The companion, Workshop, evolving world events, reviewed Sage updates and community features are in the design stage.

| Start here | What it covers |
| --- | --- |
| [Master plan](plan/MASTER_PLAN.md) | Campaign, learning goals, playstyles, companion and capstone |
| [Build plan](plan/BUILD_PLAN.md) | Current implementation, next playtest and acceptance checks |
| [Living World and Sage](plan/LIVING_WORLD_AND_SAGE.md) | Missions, a playable ferry puzzle, challenge variation and the editorial process |
| [Content index](plan/CONTENT_INDEX.md) | Curriculum coverage across 115 full lessons, one nested topic and 34 glossary entries |
| [Working handoff](plan/KICKOFF_PROMPT.md) | How to begin a new Claude or Codex session |

## Curriculum and contributions

The [volumes](volumes/) contain five depths per standalone lesson. L1 introduces the idea, L2 explains the mechanism, L3 develops the math, L4 explores research and L5 supplies runnable Python. Individual examples can require their own dependencies. Only Attention currently exposes all five depths in the browser.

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
