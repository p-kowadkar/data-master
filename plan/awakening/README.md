# AI Atlas | The Awakening

**Native game plan • 29 December 2026 • Proposed, pre-production**

[Route planner](routes.html) · [First playable](EMBERFALL.md) · [Campaign](WORLD.md) · [Engineering](ENGINEERING.md) · [Production and tests](PRODUCTION.md) · [Six visual studies](../visual-references/ai-atlas/index.html)

![Emberfall. From the market the player can see the bell tower, riverside and stair to the upper town.](../visual-references/ai-atlas/01-emberfall.png)

**A bell rings. An entire town forgets a boy. Your spellbook still has his name.** Go looking for Arin across the roofs of Emberfall, through a castle that rearranges itself, and into a civilisation that gradually learns to think. The things you teach your wand become the tools you carry into the next district.

This is the proposed direction for the 3D game. The [browser adventure](../../web/README.md) remains playable and provides the curriculum, tested puzzles and story. All pictures here are concept art. No native build, performance result or cloud dependency is implied.

## What we are making

| Decision | Direction |
| --- | --- |
| Player | Solo, offline adventure first. A newcomer gets a working wand and can play immediately. An experienced programmer can try the hard route immediately. |
| Camera | Switch freely between first person for precise casts and third person for movement. Both use the same body, timing, targets and collision. |
| World | Explore freely. Rooftops, water, interiors, shortcuts and faction choices matter. Return to the same streets as people, services and technology change. |
| Combat | Aim, reposition, dodge and combine abilities. A demanding default with a major challenge about every ten levels or at a pivotal concept. |
| Learning | Sage demonstrates an effect in the world. A player can inspect it, experiment, write Python, keep the result and apply it elsewhere. The encounter chooses the order. |
| Archive | Linked physical rooms reflect related ideas. The player chooses paths. A failed knowledge trial relocates the player to the relevant workshop. Ordinary combat defeat uses a checkpoint. |
| Companions | A secret wisp in the prologue. A trainable dragon when machine learning begins. The final apprentice learns to support another player. |
| Destination | A branching adventure with a local ending and six real engineering trials for players pursuing the portfolio ending. |
| Platform | Windows PC first. Use the existing Mac and Windows laptop from the first build. Unreal Engine 5, C++ and Blueprints. Aim for zero incremental infrastructure spend on the first playable. |

The working title, numbers, names of new factions, ending structure and proposed experiments below are design choices to test. The engine direction supersedes the older browser 3D proposal. Keep the web game and its saves intact.

## The first ten minutes we want

The camera starts behind the student in a noisy festival. Arin runs up a stair and dares his sister to catch him. The player already has control. Sage lights a street lamp with a word. Try his word on a firework cart and the vendor ducks before the fuse catches.

The bell sounds when the player crosses the well or finds the back entrance. Every street musician misses the same beat. Arin vanishes. Nia is holding one muddy boot. Sage asks who the second cup of tea was for. Look in the wet cobbles and two sets of footprints are still walking.

Follow the prints through the drain, chase a sound across the roofs or investigate the well. Each route shows a different clue and gives a different way past the imp. All meet at the Turning Archive. The player can take either practice room, try the central challenge or turn around and go back to the market.

A gate has three chimes. Ring them individually. A second gate unfolds with more bells. Sage eyes the stairs. *“I have bad knees. Any chance you could make it do that by itself?”* The player adapts a working spell, hears the sequence and keeps a repeat ability. Later, a different number of targets appears in a flooded aqueduct. How they use the ability is up to them.

**First design test** — when the exit is already open, does anyone stay to try another spell?

## What to build and when

| Playable result | Required | Can wait |
| --- | --- | --- |
| First development build | One small blockout of the well and two paths back to it. Run, jump, climb one ledge, dodge, swap camera and aim a spark. | Finished art, cloud, large landscape, curriculum import |
| First complete adventure | A 20–30 minute route through a market block, the Archive, aqueduct and vault. One secret, one consequence, a programmable spell, two forms of failure, a hard boss and a saved homecoming. | Full town, all forms of traversal, every shop, full day simulation |
| First regional release | Bellwood Road and the Launchpad. Show that a skill survives a new context and that a second designer can author a room. | Full continent, every biome, new online services |
| Campaign | Four acts, 14 regions, evolving city, companions, factions, multiple endings and a sequence of six portfolio trials. | Online co-op, generated dialogue, player-hosted content, cloud streaming. These are separate product decisions. |

## Three tests before expanding

1. **Movement.** A player with no quest marker can spot and reach somewhere interesting in two different ways. Both cameras support the same solution.
2. **Ownership.** A spell the player edited survives a reload and solves a new problem. A changed input exposes a memorised answer.
3. **Consequence.** When a player returns to the well they can point to something that changed because of an earlier decision.

If any fails, spend the next iteration on that experience. Build another district once the existing one earns a return visit.

## Reading order

- [Emberfall](EMBERFALL.md) describes controls, routes, feedback, the exact failure rules, Traptrix and the homecoming. [Explore the route decisions](routes.html) in a local browser.
- [The world](WORLD.md) connects the story, factions, 14 regions, difficulty, companions and Sage's six projects.
- [Engineering](ENGINEERING.md) defines what can move from the web game, the Python boundary, saves, art pipeline, toolchains and performance tests.
- [Production](PRODUCTION.md) puts the work in dependency order, with a first sprint, evidence to collect, estimates, budget and cuts.
- [Campaign catalogue](../CAMPAIGN.md) and [source lessons](../CONTENT_INDEX.md) supply the exact curriculum. Keep a new encounter linked to its source even when the player solves it quite differently.
