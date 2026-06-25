# AI Atlas

**An open-source, explorable world map of AI knowledge.**

AI Atlas turns the modern AI stack — math foundations through transformers, post-training, retrieval, multimodal, agents — into a fantasy world you *explore* rather than documentation you scroll. Every Part is a **territory**, every concept a **city**, and every concept is explained at **five depth levels** on the same page: a one-paragraph intuition and a from-scratch Python implementation coexist, so a curious beginner and a senior researcher can both get what they need without leaving.

> **Status (June 2026):** 115 content nodes are **complete and verified** (Parts 0-12 + Appendix A, every node L1-L5 with runnable, tested L5 code). The product has been redesigned from a docs site into the world-map experience described below. The build is planned in [`plan/BUILD_PLAN.md`](plan/BUILD_PLAN.md); Sprint 1 (the content pipeline) has started. A throwaway visual preview exists — see [Quick look](#quick-look).

---

## The depth system

Every node has five layers, and each is a **different kind of content** — not just denser text:

| Level | "Place" | What you get |
|-------|---------|--------------|
| **L1** | The Overlook | One-paragraph intuition. No jargon, no math. |
| **L2** | The Workings | The mechanism, shown **visually** (a flowchart/diagram of how it works). |
| **L3** | The Foundations | Full mathematics — derivations, proofs, tensor shapes (KaTeX). |
| **L4** | The Archives | Research context — key papers, variants, design decisions and why. |
| **L5** | The Forge | Verified, runnable Python — from-scratch NumPy, real output. |

Every L5 block is executed and checked before it ships. No dead code.

---

## The experience (what's being built)

- **World map** — the landing page is the concept graph as geography. Territories are procedurally laid out from the graph (no hand-drawn art); pan/zoom/drill World → Territory → Destination.
- **Destination pages** — a node page per concept with the L1-L5 depth switcher, paper trail, neighbor graph, recommended next destinations, breadcrumbs.
- **Guided journeys** — auto-generated learning paths from the prerequisite graph ("The Road to Self-Attention").
- **Explorer Journal** — client-side progress: visited / completed / unlocked, journey history (localStorage, no account).
- **Search** — categorized (Concepts / Destinations / Journeys) with depth badges and map highlight.
- **Grounded chat** — a RAG tutor answering at the depth your question implies, citing the exact node + level.

Everything is **data-driven from `atlas.json` + `graph.json` + `journeys.json`** and scales 115 → 500+ nodes with zero manual layout. See [`plan/DESIGN_NOTES.md`](plan/DESIGN_NOTES.md) for the full design rationale and [`references/`](references/) for the visual direction.

---

## Repo layout

```
volumes/            115 content nodes (source of truth, one .md per Part + AppendixA)
plan/               planning + documentation
  BUILD_PLAN.md       the sprint-by-sprint build plan (start here)
  DESIGN_NOTES.md     full design specs: map, destination page, journeys, design system
  MASTER_PLAN.md      original project vision + content standard
  CONTENT_INDEX.md    canonical 150-node index (= 115 nodes + 34 glossary terms)
  KICKOFF_PROMPT.md   primer to paste into a fresh session
references/         design-direction images + written manifest (README.md)
pipeline/           Sprint 1 content pipeline (Python)
  parse_nodes.py      volumes/*.md -> out/atlas.json (115 nodes)
  build_preview.py    out/atlas.json -> atlas_preview.html (throwaway)
app.py, 1_ingest.py, 2_embed.py   existing FAISS RAG backend (to be rewritten for OpenRouter)
atlas_preview.html  self-contained, double-click visual preview (throwaway)
web/                Astro 6 + Starlight site (not built yet — Sprints 2+)
```

---

## Quick look

A throwaway preview built from the real 115 nodes (territory → city → destination browsing with the depth switcher):

```bash
python pipeline/parse_nodes.py      # volumes/ -> pipeline/out/atlas.json (115 nodes)
python pipeline/build_preview.py    # -> atlas_preview.html
# then double-click atlas_preview.html, or:  start atlas_preview.html
```

This is **disposable** — it validates the look/feel before the real Astro build. No journeys, no map geometry, no Pyodide yet.

## Running the RAG API (existing backend)

```bash
pip install -r requirements.txt
python 1_ingest.py && python 2_embed.py   # build the FAISS index
python app.py                              # FastAPI on localhost
```

Set `OPENROUTER_API_KEY` in your environment. (The current `app.py` still calls OpenAI directly — the planned rewrite switches it to OpenRouter, adds streaming and node+level citations.)

---

## Contributing

Content lives in `volumes/`, one Markdown file per Part. Node format and the verify-before-PR rule are documented in [`plan/MASTER_PLAN.md`](plan/MASTER_PLAN.md). Verify L5 code before submitting:

```bash
python _verify_code.py volumes/PartX_YourPart.md   # all L5 blocks must pass
```

## License

MIT
