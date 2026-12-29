# AI Atlas web app

Vite, React and TypeScript run a single-player RPG. Start in Emberfall with
Sage. After Traptrix, the inn leads to Bellwood Road, and the launch house
there opens The Second Bell. The spellbook opens the Library, the Workshop and
the Expedition Atlas. Players with a completed Emberfall save arrive at the inn automatically.

See the [master plan](../plan/MASTER_PLAN.md) for the campaign, the
[build plan](../plan/BUILD_PLAN.md) for checkpoints, and the
[handoff](../plan/KICKOFF_PROMPT.md) for the next session.

## Run

From `web/`, use Node.js with npm. The tests also need Python, with no extra
packages. The game ships its own Python runtime and loads nothing from other sites.

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle -> dist/
npm test           # TypeScript, Python spell and neural network tests
npm run validate   # quest plan against the lessons in ../volumes
```

The [campaign check](tools/validate_campaign.py) compares [quest designs](../plan/CAMPAIGN.md) with the IDs, titles and source files from the volume parser. It checks story paths, rejects missing or duplicate lessons, and makes sure every lesson has all five depths. A passing design check does not imply that those encounters are playable.

On this machine, the working Python binary is `python`, not `python3` —
`python3` resolves to the Microsoft Store alias stub and fails silently with
an install prompt. The scripts in `package.json` already account
for this; worth knowing if you add other Python tooling here.

## How Emberfall works

- [Adventure](src/rpg/Adventure.tsx) runs five quests and a boss. Each quest has four parts: a [walk with Sage](src/rpg/Walk.tsx), a [try by hand](src/rpg/HandsOn.tsx), a [skirmish](src/rpg/Skirmish.tsx) and a fight. The [quest scripts](src/rpg/quests.ts) provide hints and feedback for the fight. "Skip to the fight" is there for players who already know the idea.
- The [talks](src/rpg/lectures.json) are short lines from Sage, each with a slate that shows the code, the values in the boxes and what the wand says at that moment.
- The [strikes](src/rpg/strikes.json) are the skirmish questions: predict what a spell says, spot the broken line, or fill a gap. The first option listed is the right one, and the game shuffles them. A miss costs one of three hearts, explains why, and brings a different question. In a quest, running out of hearts gives a reminder and all three back.
- The boss, General Traptrix, asks one question from each lesson and gives no hints. Running out of hearts starts the questions again in a new order. Then the hero fixes one last spell that needs all four ideas.
- Progress is saved under `aiatlas:journey:v2`, including the part of the quest the player had reached. Edits, hearts and unfinished bridge crossings are temporary.
- [Spells](src/rpg/spells.py) run in a [Pyodide worker](src/rpg/spell.worker.ts). The starter language permits print, simple names, comparisons, conditions and bounded loops. The game checks output against multiple inputs where applicable. Vite serves the installed Pyodide files under `python/`, including the standard library as `stdlib.data`. This worker is for local play. Keep it separate from services, credentials and server-side execution.
- [Traptrix](src/rpg/Ward.tsx) uses a small Python classifier with zero to four hidden neurons, tanh hidden activations and a sigmoid output. The player picks the width. The game runs 500 full-batch gradient steps with a fixed initialization seed. The four XOR examples teach the model. Four different brightness pairs check it. The optional probe displays the learned responses on the original examples, lighting a neuron when its activation exceeds zero. The bridge shuffles each row and checks steps against the actual gem rule. These few examples illustrate a pattern and give no general accuracy guarantee.
- [Artwork and prompts](src/art/README.md) cover both chapters. Sounds use Web Audio. The game respects reduced motion and provides a mute toggle.

## How Bellwood Road works

- [Bellwood Road](src/rpg/BellwoodRoad.tsx) reuses the character dialogue and spell editor. The sign opens the camp. From camp the player can practice or face the toll keeper directly. A successful toll opens the launch house and the bakery return. The hidden wagon is optional.
- [The road verifier](src/rpg/road.py) checks speech and return values separately against several fixtures. The editor can step through cases and rewind a traced total. Drafts survive scene changes within the browser session.
- [The journey save](src/rpg/journey.ts) imports the original Emberfall clear count into stable quest IDs the first time the game opens. It stores the current road scene, cleared quests, clues, sound and wisp under `aiatlas:journey:v2`. A save from before the boss existed, with all five quests cleared, counts as finished and keeps its road.

## The Second Bell and Library

- The launch house opens the [campaign](src/campaign/Campaign.tsx). Its 61 story quests open regions in order. The 54 side quests and the ferry return are available in the expedition journal. The Library also allows direct practice by topic before story unlocks.
- The [content loader](src/campaign/content.ts) links stable lesson IDs from the campaign plan to the matching Markdown volume. The plan also supplies the regions, story paths and region endings.
- Every encounter is a [repair](src/campaign/Repair.tsx): a broken Python spell and a replay drawn from what the player's own function returned. Repairs live in folders under [quests](src/campaign/quests/), one folder per batch of lessons, and are [found automatically](src/campaign/repairs.ts). `scrolls.json` holds each prompt, starter, hints, answer and extra cases, and reuses the Workshop signature and cases for its lesson unless the scroll brings its own. `replays.tsx` draws the consequences with the [shared replay kit](src/campaign/kit/index.tsx). `checks.json` lists shortcuts that must fail and other correct answers that must pass. A scroll may name a backdrop (`scene`), a boss (`foe`) and an earlier phase (`first`). Winning a phase is saved. A verified Workshop spell loads into the editor when the two share a signature, and still has to be cast. Winning a region's last story encounter also tells how the region ends.
- A cleared repair returns as a [patrol](src/campaign/patrol.ts): a day later the journal offers it as a blank scroll. Each unaided pass pushes the next one further out, to 3, 7, 14 and then 30 days. A pass with a hint comes back the next day. [Spacing checks](tools/test_patrol.mjs) cover the schedule.
- The [Library](src/campaign/Library.tsx) searches lesson names, IDs, encounter names and actions. It can open any of the 575 depths, whole volumes and the glossary. Source packs load by volume. Open the current topic from an encounter or use **Spellbook → Open the Library** from the prologue.
- The campaign stores progress, current quest, relics and unfinished repair spells under `aiatlas:campaign:v1`. The finale tests three apprentice decisions and can export the resulting report as JSON. The saved report describes a local fixture run.

## Workshop and apprentice

- [Python challenges](src/workshop/exercises.txt) map to all 115 lesson IDs. [Return patrols](src/workshop/returns.txt) change a rule in each region. Exercises provide a named signature, contract, example and at least two additional fixtures. Numeric checks use tolerance and require distinct Boolean results where the contract asks for them.
- [The Workshop](src/workshop/Workshop.tsx) runs the learner’s function in the local Pyodide worker. It supports standard control flow and a reviewed set of helpers. When [the checker](src/workshop/evaluate.py) refuses something, its message names the line and the word and says what to write instead. Try one example first or test the full contract. Each fixture receives fresh arguments, and the evaluator bounds computation. Full framework examples live in the Library.
- `aiatlas:workshop:v1` stores drafts and the last verified spell for each exercise. Opening the worked example is recorded with the evidence. The patrol board distinguishes early practice from a pass after at least two days, when the return solution was kept hidden. Challenge links share a scroll ID. A deliberate portfolio export includes the player's code and local verification details.
- [The apprentice project](src/workshop/Apprentice.tsx) takes seven independently verified spells and composes them in a [rescue harness](src/workshop/project.py). Its export is a standalone Python program using only the standard library. Run it with Python 3.11 or newer. The exported program prints the seven checks and exits with status 1 if one fails.
- `npm test` runs the [strike tests](tools/test_strikes.py) first. They run every skirmish question in Python: each prediction has to match, only one option may fill a gap, and only one line may be broken. They also check that every slate shows a real moment of its spell.
- It then checks all 115 original scrolls, all 14 return patrols, all 427 expected results and the integrated apprentice. It also checks that the original solution alone cannot pass each changed patrol. [Repair tests](tools/test_repairs.py) require each broken starter to run and fail, each answer to pass, and known shortcuts to fail. [Example tests](tools/test_examples.py) run the worked example in every quest through the real answer, and refuse sentences over 20 words. [Replay tests](tools/test_replays.mjs) draw every replay with working, broken and nonsense spells. With the dev server running, `python -B tools/play_repairs.py <folder for screenshots>` plays each repair in a real browser at phone and desktop widths. It needs Playwright and Microsoft Edge. Name quest folders after it to check only those. `python -B tools/play_story.py <folder for screenshots>` plays a new save through every story encounter and the finale at both widths. `python -B tools/play_emberfall.py <folder for screenshots>` plays Emberfall from the first walk to the inn, with wrong answers and reloads, and reports words that are cut off, broken in two or covered. `python -B tools/test_saves.py` seeds old, damaged, blocked and full browser storage and checks that no screen crashes or loses the visit's progress.

## Expedition Atlas

- [The map and dungeon view](src/expedition/Expeditions.tsx) provide a replayable expedition for each of the fourteen curriculum regions. Each expedition has a choice of routes, resource costs, an optional cache, and two guardian phases. After collecting the fourteen district seals, the final expedition applies five different subjects in one run.
- [Trial families](src/expedition/trials.ts) generate the visible evidence and check the player's actions from a seed. Some rooms change the rule in their second phase. The attention and retrieval bosses do this explicitly. The same route, seed, equipment and choices reproduce the same result.
- [The expedition engine](src/expedition/engine.ts) stores versioned commands. Replay import validates the command log, reconstructs the outcomes and opens the result in the Journal. It does not grant progress for imported wins. Share links pass the scenario and equipment without the commands or private notes. Equipment unlocks come from local wins and discoveries.
- [The crew dispatch](src/expedition/Crew.tsx) provides two different briefings for the same ferry. A player can exchange a partner link and code or inspect both roles solo. The board runs locally. It checks both possible stale reports against the deadline.
- The daily board selects a repeatable region and seed by UTC date. Progress, equipment, the active run and up to 30 replays use `aiatlas:expeditions:v1`. The map uses the existing curriculum and preserves the separate solo story and Workshop saves.
