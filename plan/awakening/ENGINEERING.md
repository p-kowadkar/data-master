# Engineering | From the browser to Unreal

[Overview](README.md) · [First playable](EMBERFALL.md) · [Delivery and test plan](PRODUCTION.md)

**Status** — architecture proposal. The existing executable project lives in [web](../../web/). Verify the riskiest choices in a packaged build before producing a library of assets.

## Build on both real machines

| Computer | Primary use | First measurement |
| --- | --- | --- |
| M5 Pro MacBook Pro, 24 GB unified memory, 1 TB SSD | Daily authoring and native Apple Silicon test build | Editor memory pressure, swap, shader build time, packaged frame times and input at 1080p |
| i7-9750H, 32 GB RAM, RTX 2060 6 GB laptop | Windows packaging, DirectX compatibility and first PC performance target | Verify discrete GPU, VRAM use, compilation, shader stutter and sustained frame times |

**Toolchain proposal.** Test one released UE 5.8 patch common to both machines, using the Launcher build and the C++ third-person template. Record the exact patch, SDKs, renderer, plugins and build commands in the first successful build log. Keep both machines on that patch. Avoid previews. Package the same small map on each host before adding plugins. Preserve an upgrade branch and the last working build.

- Per [Epic's macOS matrix](https://dev.epicgames.com/documentation/en-us/unreal-engine/macos-development-requirements-for-unreal-engine), 24 GB falls between the 16 GB minimum and 32 GB recommendation. For 5.8 check the installed macOS against the Xcode matrix. Epic recommends Xcode 26.1.1 and flags 26.4 as incompatible. Verify that a supported combination actually installs on this Mac before pinning it.
- Follow [Epic's Visual Studio matrix](https://dev.epicgames.com/documentation/en-us/unreal-engine/setting-up-visual-studio-development-environment-for-cplusplus-projects-in-unreal-engine) for the selected patch. Start by checking VS 2022 17.14 or a compatible VS 2026 installation, C++ game development tools and Windows SDK. Build the native Win64 package on Windows.
- At planning time Git LFS 3.4.0 was visible on Windows and D had about 256 GB free. No tracked Unreal project, engine installation in the standard locations or compiler matching the local Visual Studio probe was confirmed. The Mac toolchain remains unverified. Measure free space on both hosts before allocating editors, binaries and caches.
- Set medium quality as the shared baseline. Prefer baked or mixed lighting, ordinary shadow maps, scalable particles and mesh LODs. Test optional Nanite, Virtual Shadow Maps and higher-end lighting separately. Epic lists several Mac rendering features as beta or experimental. Critical gameplay cues must survive the lowest preset.

## Repository and migration

Create the following layout when implementation starts. Leave the course, web app and historical data where they are.

```text
native/AIAtlas/                   C++ project, Config, Source and Content
native/AIAtlas/Content/Atlas/    Characters, Maps, Interactables, UI, FX, Audio
native/Tools/                    content export, asset audit and build checks
shared/fixtures/                 reviewed cases and expected trace data
shared/contracts/                versioned interchange examples and schema
plan/awakening/                  decisions, scope and playtest evidence
```

Track source, configuration, project descriptors and approved source assets. Scope Git LFS to native binaries such as `.uasset` and `.umap` before the first large commit. Deliberately choose source art formats and size limits. Exclude Intermediate, Binaries, Saved, DerivedDataCache, IDE metadata, build packages, local secrets and model caches. Check that a clean clone retrieves LFS objects on both hosts. Assign one editor per shared binary level or split sublevels. Keep ownership and redistribution terms with every acquired asset. Keep engine binaries and restricted third-party source out of the open repository.

| Reuse | Adapt | Write in Unreal |
| --- | --- | --- |
| Volume IDs, source explanations, example inputs, expected results, story facts, regional sequence and approved tests | Spell checks, ward maths, quest descriptions, encounters, patrol logic, dialogue timing and controls | Movement, AI, camera, 3D traversal, interaction, UI, lighting, cinematics, combat, streaming and native saves |
| [Browser fixtures](../../web/src/rpg/spells.py), [campaign scrolls](../../web/src/campaign/quests/), [workshop](../../web/src/workshop/) | Extract deterministic data. Version the generator, input revision and expected output. Keep previous test cases reproducible. | Import content into data assets with references resolved by stable IDs. Reject duplicate or dangling IDs during validation. |

Preserve the browser application as a playable reference and a separate way to study. The [catalogue](../CAMPAIGN.md) is the narrative reference. The volumes win on technical facts. The 115 lessons, 146 repair entries and six prologue IDs represent different units. Keep separate fields for region, lesson, encounter, phase and fixture version. No automatic cross-save promise. If import is later wanted, preview a copy, map only validated milestones and leave original files intact.

## Runtime responsibilities

Start with one C++ game module and a few components. Separate modules when a concrete build or ownership problem warrants them. Expose editable, typed parameters and events to Blueprints.

| Responsibility | Authoritative state and rules | Designer-facing controls |
| --- | --- | --- |
| Character and camera | A single pawn, Enhanced Input contexts, movement mode, collision, focus target and camera transition | Spring arm, mantle height, timing curves and controller profile |
| Combat | Attribute costs, cooldown, hit resolution, enemy intent and interrupts. Start with Spark. Test [Gameplay Ability System](https://dev.epicgames.com/documentation/en-us/unreal-engine/understanding-the-unreal-engine-gameplay-ability-system) when two abilities share effects. | Niagara, audio, montages, telegraphs, attack windows and enemy behaviour |
| Interaction | Trace from view, validate from hand. Use the same interaction interface for bells, NPCs, levers and benches. | Prompts, responses, highlight and accessible descriptions |
| Archive and progression | Store stable room IDs, mastery evidence, quest flags and versioned directed links. Compute open routes and failed-skill returns. | Room kits, transition animation, art, hints and bridges |
| Spells | Snapshot inputs, request bounded execution, validate actions and replay them. Keep decision logic independent of frame rate. | Slate editor, manual controls, step-through, book, equipment and VFX |
| World | Authoritative event flags change schedules, faction reactions, routes and homecoming. | Level variants, short Sequencer beats, conversation and ambience |
| Player data | One save owner outside the loaded map. Separate user settings, profile progression, current attempt and fixtures. | Slot picker, recoverable save feedback, journal and rematches |

**Map strategy.** The slice uses a compact street and authored interior maps linked by the well lift. Preload the adjoining room before the floor rotates. Use a fixed set of known landings and stable local gravity. Move a bridge only when traversal is clear. If a streamed room fails, restore the last stable landing and a working exit. Evaluate World Partition for the continuous outdoor world when profiling shows a need. Keep the Archive graph independent of streaming.

## The Python decision

[Unreal's built-in Python environment](https://dev.epicgames.com/documentation/en-us/unreal-engine/scripting-the-unreal-editor-using-python) is for editor tooling. The current [Pyodide worker](../../web/src/rpg/spell.worker.ts) and [timeout handling](../../web/src/rpg/magic.ts) live in a browser. Copying the worker into an Unreal content folder cannot make it run in a standalone package.

**Prove a small path early.** Prototype a local, separately sandboxed runner using the shipped Pyodide assets in an isolated web runtime, connected to the native slate by a small message interface. Check native packaging and resource limits on both platforms. Keep world simulation and player input responsive when the runner is cancelled or absent. Measure cold start, repeat execution, peak memory and package size. Only choose this approach if it works without an external browser, internet connection or service account in a packaged build.

**Fallback for the prologue.** Implement a bounded evaluator for the explicitly documented starter subset with typed or assembled Python expressions. Cross-check its behaviour against trusted Python cases. Label its limits and keep the browser Workshop available for full exercises. Expanding to the real campaign requires a separately verified Python path. A replay of canned events is appropriate for testing movement and does not count as a working player spell.

### Contract to test first

1. Pause time for editing. Record an immutable problem snapshot and a request ID. The runner receives only the approved function set, strings and primitive values. Do not expose native objects, world references, secrets or account access.
2. Accept a small grammar of names, strings, bounded integers, comparisons, conditions, `range`, a single bounded loop, `print` and a game-provided `cast`. In the web prologue `print` produces text. `cast` is new in the native proposal and requests an action. No direct changes to existing web semantics.
3. Execute away from the game thread under enforced time, step, input, output and memory limits. Remove ambient filesystem, network, process, browser bridge and host privileges. Do not rely on syntax checks as isolation. If these guarantees cannot be demonstrated, restrict the playable build to the bounded evaluator. Never run player source through a system shell or unrestricted native interpreter.
4. Validate every returned event against the request, types, action allowlist, count, mana and ability ownership. Reject stale replies and the entire invalid sequence before spending resources. Store the player's source and preset revision. Re-evaluate for a changed input. For combat, prepare the finite input variants when equipping, then replay verified actions under native timing.
5. Compare traces with the learning rubric separately from physical outcomes. An interpreter failure, bad aim, load error or zero mana cannot change mastery. Keep help, local practice and safe exit available.

Example request and successful response for the first workshop, shown as two JSON messages. The native game supplies timing, resource costs and the true target count.

```json
{"v":1,"request":"r17","skill":"swarm","fixture":"bells-v1","inputs":{"count":3},"source":"for i in range(count):\n    cast(\"chime\")"}
```

```json
{"v":1,"request":"r17","status":"ok","events":[{"cast":"chime"},{"cast":"chime"},{"cast":"chime"}]}
```

Initial test limits are 300 source characters, 12 loop trips, 160 text characters and a five-second external watchdog after warm-up. Echo has its own six-pulse combat limit. Calibrate runner memory and work budgets in the spike. Validate with a cold start, repeated requests, cancellation, unsupported input, over-budget output, stale responses and a forced runner shutdown. A failure keeps the draft and costs nothing.

### Six continuity tests

| Existing ID | Preserve as evidence | New use |
| --- | --- | --- |
| `demon` | Exact words including spaces and case | Festival lantern, demon response and optional word secrets |
| `echo` | Changing variable across frost, ember and mist | Well entrance and decoy behaviour |
| `swarm` | Counts 3, 2, 4. Reject fixed length when count changes. | Loop bench and programmable Echo. The ability name and old encounter ID are distinct. |
| `floor` | Equal to five means jump. Also test below and above. | Heat strip and prism |
| `ward` | Both matching states safe. Exactly one lit is a trap. Keep noisy trials and the fixed training seed. | Retrain a tiny ward. Inspect score, expected trap and action separately. |
| `duel` | Use count and limit. Include a short sequence with limit beyond the final index. | Amber ring demonstration before the physical boss encounter |

Export the original value and output pairs from trusted sources for regression. Keep the new action traces alongside them. Honour the old expected values even when the new scene, order and rewards differ.

## Saves and world transitions

Use a versioned SaveGame snapshot, a backup and a recoverable write. Store stable IDs, content revision, seed, current safe landing, prior checkpoint, active trial and reason, affected skill, draft, spell presets, mastered cases, delivered rewards, wisp, decisions, companion and accessibility preferences. Preserve the last valid save across unknown versions. Never rely on a pointer to an actor in an unloaded map.

For relocation, persist the failed skill and return target before travel, wait for a safe floor, restore control, then clear the pending move. On restart finish a pending move once. If the destination is missing, use the Archive landing with the remediation record intact. Test saving at both ends of every bridge, reloading after victory and losing an autosave write. The player must always have a route back to the market.

## Art, sound and readability

Use [the six studies](../visual-references/ai-atlas/index.html) for visual direction only. Build the hero, architecture and props as original or appropriately licensed modular 3D assets. Start with a simple mannequin and one finished market corner. Confirm scale, collision, camera clearance and silhouette before detailing.

- **Hero.** Chestnut hair, short split teal cloak, broken gold circle, four-point star, bronze bracer and cyan rod. Match the bracers between cameras. Cloth must clear the reticle. Give each enemy an identifiable stance at gameplay distance.
- **Kit.** One arch, stair, timber bay, bell axle, rail, lamp and roof edge first. Reuse proportions and attachment points across eras. A future overlay can turn the bell axle into a transit joint. Review placement under both cameras.
- **Colour script.** Market in sunlit coral and teal, Archive in sapphire and brass, aqueduct in wet green and electric blue, vault in deep amethyst with controlled orange hazards. Keep effects away from the approach path. Test greyscale, reduced particles and small HUD scale.
- **Sound.** One distinctive bell sound with spatial variations. Use silence at the disappearance, a ratchet before a sweep and a separate cue for each workshop. Restore a street musician on return. Keep dialogue, effects and music independently adjustable and add visual cues for every timing-critical sound.
- **Presentation.** Brief walk-and-talks. Optional details, math and source code stay in the book. Show reticle, health, abilities and current interaction only when needed. No mandatory lecture carousel. Caption every cutscene and allow skipping into an equivalent playable state.
