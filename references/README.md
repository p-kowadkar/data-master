# Reference Images — Design Direction

These are the artistic references that drove the **world-map redesign** of AI Atlas. They are **design direction, NOT pixel-perfect mockups** — extract the interaction patterns and visual identity, do not recreate them literally.

> ⚠️ **The image files themselves are not in git yet.** They were pasted into a Claude Code chat and could not be extracted to disk programmatically. **Drop the actual `.png`/`.jpg` files into this folder** using the slot names below (the descriptions tell you which image is which). Missing/extra files are fine — the descriptions carry the intent.

## The two sets

**Set A — "ChatGPT style" (dark, cinematic).** Near-black background, dramatic gold, heavy atmosphere. Right *atmosphere/palette*, but the richness comes from AI-generated background art we will NOT reproduce as raster.

**Set B — "Gemini style" (parchment, warmer).** Clean panel hierarchy, parchment cards, the Paper Trail at the bottom, journey roads. Right *structure/layout*, runs warmer/sepia.

**Decision taken (SUPERSEDED twice — final state 2026-07-14):** ~~Gemini structure + ChatGPT palette, all-procedural, no raster art~~ → ~~art-first illustrative pivot~~ → **resolved back to fully procedural, no raster art**, per `plan/KICKOFF_PROMPT.md` (the authoritative doc — read that first). A working vertical slice exists at `web/`: hand-authored SVG cartography, a capped kit of reusable landmark glyphs, no per-node art. These reference images are now purely historical inspiration for *palette and interaction patterns* (dark, brass/gold, journey roads, paper trail, depth switcher) — not a target look to build toward. See `plan/GAME_MECHANICS_RESEARCH.md` for the full record of why illustrated art was explored and rejected for v1.

## Image slots

| Slot filename | Set | Screen | Key patterns it demonstrates |
|---|---|---|---|
| `01-chatgpt-world-map.png` | A | Landing / world map | Map IS the concept graph as geography. Parts = territories (Mathematics Plains, Foundation Model Empire, Agent Frontier…). Left "Welcome, Traveler" scroll + Surprise Me. Right "Explorer Journal" (Popular / Continue / Recently Discovered / Curiosities). Bottom affordance bar (drag/scroll/click/search). |
| `02-chatgpt-territory-foundation-empire.png` | A | Territory drill-down | Clicking a territory zooms into concept-cities (Attention, Embeddings, Inference, Evaluation…). Left "Territory Overview" (major destinations count, capital, key landmark). Right "Journeys" list. |
| `03-chatgpt-destination-transformers.png` | A | Destination (city) page | A concept as a city with districts (Attention Observatory, Lexicon District, Memory Plaza). "Roads Leaving Transformers" = journeys as dotted roads. Importance stars, "Discovered: 2017", "Known For". "Key Discoveries Hidden Within". |
| `04-chatgpt-search-results.png` | A | Search experience | Categorized results: Concepts / Destinations / Journeys tabs with counts. Per-result **L1–L5 depth badges**. "results found in N territories". Mini-map highlight of where a result lives. "Did you mean". |
| `05-chatgpt-node-attention.png` | A | Node page (full) | Evocative depth switcher (L1 Intuition / L2 Mechanics / L3 Math / L4 Implementation / L5 Code). Left Explorer Journal (journey progress, est. time, next destination, reward). Right "Where This Path Leads" (journey previews, % continue). "Unlocked by understanding Attention". |
| `06-gemini-world-map.png` | B | Landing / world map | Same world-map metaphor, parchment palette, hand-drawn coastlines, labelled regions, Suggested Journeys scroll. |
| `07-gemini-territory-book-spread.png` | B | Territory (book spread) | Territory rendered as an open-book map. Territory Overview scroll left, Suggested Journeys right, **paper cards along the bottom** (Attention Is All You Need / BERT / GPT-3 / InstructGPT with year + one-line significance). |
| `08-gemini-destination-transformers.png` | B | Destination view | "Destination Overview" (Discovered, Importance stars, Known For, Part of). City districts (Encoder Gate, RoPE Spire, Decoder Citadel, KV Cache Market). "Roads Leaving Transformers" scroll. Paper books along bottom. |
| `09-gemini-territory-foundation-empire.png` | B | Territory + nav bar | Cleanest, most buildable layout: top nav bar (search, settings), Territory Overview scroll, Suggested Journeys with little road thumbnails, Paper trail bottom. **Closest to the real target layout.** |
| `10-gemini-node-attention-flowchart.png` | B | Node page — the key insight | **Depth levels are different FORMATS.** L2 Mechanics shown as an actual flowchart (Input Tokens → Queries/Keys → Attention Scores → Weighted Focus → Output) drawn as roads between observatory buildings. "Beautiful Depth Switcher". Explorer Journal left, "Where This Path Leads" (journey roads) right, **Paper Trail** bottom. |

## The design brief (verbatim, load-bearing)

Goals the images illustrate:
- AI Atlas should feel like **exploring a fantasy world**, not reading documentation.
- Every major AI topic is a **destination on a world map**; concepts become cities, districts, observatories, libraries, academies, ports.
- Navigation feels like **traveling between places**, not clicking doc pages.
- Visual language: dark, cinematic, brass/gold, parchment, subtle fantasy — **without sacrificing usability**.
- High information density, but hierarchy stays clear. Everything is **real software, not an illustration**.

Interaction patterns to extract (not the art): explorable world-map landing · territory pages · destination pages · powerful categorized search · knowledge-graph exploration · guided learning journeys · progressive depth (L1–L5) · context-aware navigation · breadcrumbs + journey history · recommended next destinations · paper trail / historical context · unlocking related concepts after completing nodes.

Hard constraints:
- Idiomatic **Astro + Starlight**. Reusable components over one-off layouts. Mobile-aware (desktop primary). Subtle, performant animations.
- The mockups exaggerate visual richness. Build with **HTML/CSS/SVG + React islands + lightweight animation**, NOT enormous background images.
- When aesthetics vs maintainability conflict → **choose maintainability while preserving the feeling**.
- **Do NOT hardcode layouts around example concepts.** Everything generates from `atlas.json` + `graph.json`. The UI must scale from 115 nodes to 500+ with zero manual layout changes. Data-driven wherever possible.
