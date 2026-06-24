# AI Atlas

**An open-source deep encyclopedia for AI, ML, LLMs, and everything in between.**

AI Atlas is what happens when you take a topic as fast-moving and technically demanding as modern AI and refuse to make a shallow version of it. Every concept lives at five depth levels on the same page -- a one-paragraph intuition and a from-scratch Python implementation coexist, so a first-year student and a senior researcher can both get what they need without leaving.

The content covers 150 nodes across the full AI stack: mathematical foundations, classical ML, deep learning, transformers, pretraining, post-training (RLHF, DPO, RLAIF, RLVR), inference and serving, efficiency and compression, retrieval-augmented generation, multimodal systems, evaluation, safety, and the open problems at the frontier.

---

## The Depth System

Every node has five layers. You pick where to stop.

| Level | What you get | Typical length |
|-------|-------------|----------------|
| **L1** | One-paragraph intuition. No jargon, no math. | 150 words |
| **L2** | Engineer's model. The actual mechanics, the key quantities, the things that matter in practice. | 400 words |
| **L3** | Full mathematical treatment. Derivations, proofs, formal definitions. | 600 words |
| **L4** | Research context. Key papers, open questions, design decisions and why they were made. | 400 words |
| **L5** | Verified, runnable Python. From-scratch NumPy implementation with real output. | 50-150 lines |

Every L5 block is verified -- extracted and executed by a code checker before the node ships. No dead code, no pseudocode dressed up as real code.

---

## Content Coverage

```
Part 0   -- Prerequisites & Tooling
Part 1   -- Mathematical Foundations       (linear algebra, calculus, probability, information theory)
Part 2   -- Machine Learning Foundations   (optimization, bias-variance, classical models)
Part 3   -- Deep Learning Foundations      (backprop, CNNs, normalization, regularization)
Part 4   -- Transformers & LLM Internals   (attention, positional encoding, the full architecture)
Part 5   -- Language Modeling & Pretraining
Part 6   -- Post-Training                  (SFT, RLHF, DPO, RLAIF, RLVR, alignment)
Part 7   -- Inference, Decoding & Serving
Part 8   -- Efficiency & Compression       (quantization, distillation, pruning, PEFT)
Part 9   -- Retrieval, Tools & Knowledge
Part 10  -- Multimodal Systems
Part 11  -- Evaluation & Safety
Part 12  -- Frontier & Open Problems
Appendix -- Agent Layer                    (orchestration, tool use, memory, multi-agent patterns)
```

150 nodes total. Each node includes: L1-L5 content, common misconceptions, landmark papers, and bidirectional cross-references (prerequisites + what it unlocks).

---

## What's Being Built

The content is the foundation. The product is an interactive site on top of it.

**Encyclopedia mode** -- a node page per concept, with a depth switcher. Default is L1. Click deeper. L5 code runs in the browser via Pyodide -- no Colab, no login. Math renders with KaTeX.

**Graph mode** -- all 150 nodes as a force-directed concept graph. Edges are the prerequisite/builds-toward relationships encoded in the content. Hover for the L1 blurb. Use it to answer "what do I need to understand to get from linear algebra to RLHF?"

**Chat mode** -- a RAG-powered assistant grounded strictly in Atlas content. Ask a question, get an answer at the depth your question implies, with a link to the specific node and level it came from. The API layer for this already exists in the repo.

---

## Repo Structure

```
volumes/                  -- the 150-node content (Markdown, one file per Part)
00_MASTER_PLAN.md         -- full project specification
01_CONTENT_INDEX.md       -- canonical index of all 150 nodes
app.py                    -- FastAPI RAG API (chat backend)
1_ingest.py               -- document ingestion pipeline
2_embed.py                -- embedding + indexing
requirements.txt          -- Python dependencies
_verify_code.py           -- L5 code block verification tool
```

---

## Running the RAG API

```bash
pip install -r requirements.txt

# Ingest and embed the content
python 1_ingest.py
python 2_embed.py

# Start the API
python app.py
```

The API uses a FAISS index for retrieval and OpenRouter for LLM calls. Set `OPENROUTER_API_KEY` in your environment before starting.

---

## Contributing

The content lives in `volumes/`. Each Part is a single Markdown file. Node format:

```markdown
## X.Y Node Title

**Tags:** ...
**Prerequisites:** [[X.Y Node Name]]
**Builds toward:** [[X.Y Node Name]]

### L1
...

### L2
...

### L3
...

### L4
...

### L5
```python
# verified, runnable code
```

### Common misconceptions
...

### Papers
...

### Read next
...
```

To verify your L5 code blocks before submitting:

```bash
python _verify_code.py volumes/PartX_YourPart.md
```

All L5 blocks must pass before a PR is merged.

---

## License

MIT
