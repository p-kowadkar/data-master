> **Historical snapshot.** Kept for prior decisions and implementation notes. Follow the [current master plan](../MASTER_PLAN.md) and [current handoff](../KICKOFF_PROMPT.md) for new work.

# AI Atlas -- Master Plan & Vision
*(working title -- see Section 11, Naming)*

> **📌 SUPERSEDED — 2026-07-02.** This is the origin story (docs-first "GfG for AI"), kept for context. The product pivoted to a game-first explorable world map; a working vertical slice exists at `web/`. Read `plan/KICKOFF_PROMPT.md` for the current state and build plan.

> **What this document is:** a complete capture of everything worked out across a long planning conversation -- the vision, the governing principles, the product architecture, the content system, the resources, the tech stack, the prior art, and the build order. It is written to be opened in Claude Code as the project's context / handoff doc, so work continues from here without re-deriving anything.
>
> **One-line version:** an open-source, interactive, deep, and *current* encyclopedia for AI / LLMs -- a "Google Maps of AI knowledge" -- built content-first on top of the existing **DataMaster** volumes, where every concept is explained at five depth levels with papers, study materials, runnable code, and links to related concepts.
>
> **Constraints (non-negotiable):** open-source from day one; built on the side while learning, with others able to contribute; complexity is *not* a limiting factor; **completeness and currency matter most**; depth must be real (researcher-level), not surface.

---

## 1. How we got here

It started as "let's fine-tune an LLM," which turned out to be a pretext for the real goal: understand the entire field properly, from the core math up, at a researcher's depth. That became a personal roadmap, then an exhaustive topic index, then the realization that the index shouldn't be personal -- it should be a public teaching resource ("a GeeksforGeeks for AI"). That grew into something bigger than a static site: an interactive learning environment. Rather than start from zero, the project anchors on **DataMaster**, an 8-volume curriculum that already exists on disk.

---

## 2. Core principles (these govern every decision)

1. **Content is the moat -- not the AI, not the graph, not the simulators.** The fancy layers are commodity wrappers; deep, correct, current explanations are the value. Proof: DataMaster already has broad content *and* a working RAG/chatbot layer, and it still feels incomplete -- because the bottleneck was never volume or features, it is depth and freshness.

2. **Depth over breadth, one chapter at a time.** Do not ship shallow stubs across forty topics -- that is the trap, and it is the flaw in the current DataMaster. Real depth is one concept done completely, then the next.

3. **Stable canon vs. moving surface** -- the maintainability split, and the single most important design decision:
   - *Stable canon* (math, the transformer, training, alignment fundamentals): write deep, once. It barely ages.
   - *Moving surface* (specific models, tooling, protocols like MCP / A2A, the frontier): track and link out. Accept that it lags; do not write deep static articles you will constantly rewrite.
   - This is what makes the project survivable. mlabonne's course -- the closest comparable -- is one person drowning in exactly this maintenance.

4. **The map is done; the value is in building.** There is already an exhaustive index and a clear vision. The risk now is planning becoming the project. Ship valuable slices and grow -- GeeksforGeeks and Wikipedia never launched "complete."

5. **The interactive graph UI is right for this domain -- but it is the delivery vehicle, not the substance.** A transformer literally is a graph of interacting components; linear pages force the reader's brain to become Chrome (open tab, read, come back). A canvas with zoom and expand/collapse fits the material -- but it must wrap content that exists.

6. **Open-source and contributable from day one.** GfG and Wikipedia stay current because crowds contribute; solo is exactly what is straining mlabonne. Build so others can add and update nodes against a clear template.

---

## 3. The content standard (the per-concept template)

Every concept node is written to this template. **This is the bar.** Volume 8, Chapter 4 (Attention) is the reference implementation -- match it.

- **L1 -- Intuition:** plain-language what & why (5 minutes).
- **L2 -- Engineer's model:** the working mental model, light math.
- **L3 -- The mathematics:** full derivation, tensor shapes, justifications (e.g. *why* the sqrt(d_k) scaling exists, not just "it stabilizes training").
- **L4 -- Research view:** variants, tradeoffs, where the field actually went.
- **L5 -- Implementation:** clean, from-scratch, runnable code -- no black-box library calls; the point is to see every tensor.
- **Common misconceptions:** correct the errors most intros leave in.
- **Papers:** primary sources (title, author, year; arXiv ID where known).
- **Study materials:** the best book chapter, video, blog post, and visual explainer for this node.
- **Read-next graph:** explicit edges to related concepts -- these become the UI's graph connections.

> **Papers + study materials are first-class, not an afterthought.** Every node carries its own. The depth levels and the read-next edges are structured to map directly onto the future UI's zoom levels and graph -- the markdown is the single source of truth underneath the canvas.

---

## 4. The product (layered architecture)

Each layer ranked by value-per-unit-of-build-cost, so the order is unambiguous.

**Build now (high leverage, achievable, and doubles as the author's own study):**
- **Layer 1 -- Encyclopedia.** The canonical content, to the template above. The moat. Everything else is enhancement.
- **Navigation -- zoomable mindmap + depth levels.** Expand/collapse concept trees; each node opens its five depth levels. Achievable with markdown + links; no graph database required yet.

**Earn later (seductive but high-cost or low-differentiation):**
- **Layer 2 -- AI Tutor (graph-aware, personalized).** *Already half-built* -- DataMaster has a RAG pipeline (ingest / embed / FAISS / app.py). It is the most "done" and least differentiating layer; a generic chatbot already answers "explain MoE like a backend engineer" well. Differentiation is grounding it in the graph + canonical content -- valuable only once that content exists.
- **Layer 3 -- Knowledge graph.** Concept nodes/edges. Neo4j is *not* needed to start -- links in markdown frontmatter get ~90% of the value. Graduate to a graph DB only when the graph itself is the product.
- **Layer 4 -- Personalized learning paths.** Curated routes through the graph (Data Scientist / Researcher / AI Engineer) -- different orderings of the same nodes.
- **Layer 5 -- Living research layer.** A weekly multi-agent sweep: arXiv / ACL / EMNLP / ICLR / ICML / NeurIPS -> research agent -> summarizer -> verifier -> draft update -> human review -> publish. On-brand with the LLM Day multi-agent talk, genuinely useful, and a whole project of its own -- only makes sense *after* there is content to keep fresh.
- **Layer 6 -- Interactive playground (simulators).** Live attention / tokenization / quantization demos. Highest cost per unit -- Distill.pub spent expert-months per article, and most concepts have no clean interactive form. The crown jewels, earned last.

---

## 5. The content system: DataMaster

`D:\My-Projects\DataMaster` is the content layer -- the markdown-in-git source of truth.

**What exists:**
- 8 volumes (0-7): CLI/Git -> databases -> stats -> deep learning -> RL -> data engineering -> the LLM era. Consistent per-concept structure (why / concept / math / real-world / code), but *broad-not-deep*, *stale* (written mid-2025), and *static linear markdown*.
- A RAG pipeline over the volumes (`1_ingest.py`, `2_embed.py`, FAISS index, `app.py`) -- the AI-tutor layer, already prototyped.

**What's new:**
- **Volume 8 -- Transformers & LLM Internals (Deep Dive)** (`volumes/Volume_8_Transformers_DeepDive.md`): supersedes Volume 7's survey, in the new five-depth-level format. **Chapter 4 (Attention) is complete** and is the depth standard. A full 15-chapter map sits inside it (architecture -> training/alignment -> inference/efficiency).

**Plan for DataMaster:** deepen and modernize, chapter by chapter, to the new standard -- starting with Volume 8's transformer internals -- and treat the markdown as the backend the interactive UI eventually renders.

---

## 6. The full topic taxonomy (the content checklist)

The territory to cover, basics -> frontier. Intentionally over-complete. Tags: [CANON] = stable, write deep once · [SURFACE] = fast-moving, track and link · [OWNED] = application layer the author already works in, kept for completeness.

**Part 0 -- Prerequisites & Tooling** [OWNED] -- Python/NumPy, PyTorch, einops, the research ecosystem (arXiv, Papers with Code, HF), experiment tooling (W&B), environment & GPU basics.

**Part 1 -- Mathematical Foundations** [CANON] -- linear algebra (vectors/matrices, eigen, SVD, orthogonality/rotations -> RoPE); calculus (gradients, Jacobians, chain rule); probability & statistics (distributions, MLE, sampling); information theory (entropy, cross-entropy, KL, perplexity); optimization (SGD, Adam/AdamW, schedules, warmup); numerics & floating point (fp32/fp16/bf16/fp8, stability).

**Part 2 -- Machine Learning Foundations** [CANON] -- the learning problem; supervised/unsupervised/self-supervised/RL; bias-variance; regularization; validation; metrics; classical models for grounding; embeddings.

**Part 3 -- Deep Learning Foundations** [CANON] -- the neuron & MLP; activations (ReLU, GELU, SwiGLU); backprop & autodiff; initialization; normalization (Batch/Layer/RMS); dropout/weight decay; training mechanics (batching, grad clipping, grad accumulation); vanishing/exploding gradients & residuals; CNNs (stepping stone); RNNs/LSTMs & the pre-transformer attention precursor; word embeddings (word2vec, GloVe).

**Part 4 -- The Transformer Architecture** [CANON] *(the heart -- deepest treatment)* -- tokenization (BPE/WordPiece/Unigram, byte-level, pitfalls); embeddings & tying; positional encoding (sinusoidal, learned, relative, RoPE, ALiBi); self-attention (QKV, scaled dot-product, masking); multi-head attention (MHA/MQA/GQA, sparse/sliding-window); the FFN block (SwiGLU); residuals & norm placement (pre vs post); architecture families (encoder/decoder/enc-dec); autoregressive generation & the LM head; parameter/memory accounting; context window.

**Part 5 -- Language Modeling & Pretraining** [CANON/SURFACE] -- the objective (causal vs masked LM); pretraining data (crawl, dedup, filtering); data mixtures; scaling laws (Kaplan, Chinchilla); emergent abilities & the debate; distributed training (data/tensor/pipeline parallelism, ZeRO/FSDP, gradient checkpointing); training stability; base-model evaluation.

**Part 6 -- Post-Training: Alignment & Instruction** [CANON/SURFACE] -- the base->assistant gap; SFT / instruction tuning (chat templates, ShareGPT/ChatML); minimum RL background (policy gradients, PPO, value functions); preference data; reward modeling; RLHF & the KL penalty; RLAIF & Constitutional AI; direct methods (DPO, IPO, KTO, ORPO, SimPO); rejection sampling / best-of-n; reasoning & RLVR (chain-of-thought, process vs outcome rewards, o-series/R1 [SURFACE], test-time compute); LLM-as-a-judge; alignment concepts (HHH, sycophancy, jailbreaks, refusal).

**Part 7 -- Inference, Decoding & Serving** [CANON/SURFACE] -- decoding (greedy, beam, temperature, top-k, top-p, min-p, penalties, contrastive); constrained/structured decoding; the KV cache; FlashAttention (1/2/3); serving systems (vLLM/PagedAttention, TGI, TensorRT-LLM, SGLang; continuous batching) [SURFACE]; speculative decoding/Medusa; inference params (max_tokens vs max_completion_tokens, stop, seeds, logprobs); long-context (RoPE scaling -- NTK, YaRN; ring attention); latency vs throughput.

**Part 8 -- Efficiency, Compression & Adaptation** [CANON/SURFACE] -- quantization (fp/int tiers; PTQ vs QAT; GPTQ, AWQ, SmoothQuant, bitsandbytes/NF4, GGUF, HQQ); PEFT (LoRA, QLoRA, DoRA, adapters, prefix/prompt tuning); distillation; pruning & sparsity; Mixture of Experts (routing, top-k gating, load balancing, expert parallelism); model merging (task arithmetic, SLERP, TIES, DARE); efficient/alternative architectures (state-space models / Mamba, linear attention, RWKV, hybrids).

**Part 9 -- Retrieval, Tools & Knowledge** [OWNED] -- embeddings for retrieval; vector search (ANN, HNSW, IVF); RAG (chunking, retrieval, reranking, fusion); tool/function calling; structured output; memory systems.

**Part 10 -- Multimodal & Representation Learning** [CANON/SURFACE] -- self-supervised learning (contrastive, masked, predictive); Vision Transformers; CLIP; VLM architecture (encoder + projector + LLM, LLaVA-style); generative vision (VAEs, diffusion, latent diffusion) [SURFACE]; audio/speech (Whisper, TTS); video; any-to-any; JEPA & world models (I-JEPA, V-JEPA) [SURFACE].

**Part 11 -- Evaluation, Interpretability & Safety** [CANON/SURFACE] -- evaluation (MMLU, GSM8K, HumanEval, GPQA, HELM; contamination; arena/Elo); interpretability (probing, mechanistic interpretability, sparse autoencoders, circuits, steering); safety research (scalable oversight, red-teaming, prompt injection, dangerous-capability evals); reliability (hallucination, bias, calibration); provenance (watermarking).

**Part 12 -- Frontier & Open Problems** [SURFACE] *(track, do not memorize -- pull live sources)* -- reasoning-RL frontier; agentic RL; brain-topology / neuro-inspired models (e.g. Meta TRIBE); neuromorphic hardware (IBM, Intel Loihi); post-transformer architectures; continual/lifelong learning; multi-agent systems & emergence; the meta-skill of keeping up.

**Appendix A -- The Application & Agent Layer** [OWNED/SURFACE] -- prompting (few-shot, CoT, ReAct, reflection); context engineering (a newly-named real discipline -- write/select/compress/isolate; "LLM as CPU, context as RAM"); agent design (perceive->reason->act->observe, planning, memory, reflection); multi-agent orchestration (the 12 patterns from the LLM Day talk); agent frameworks (LangChain/LangGraph, LlamaIndex, CrewAI, AutoGen, OpenAI Agents SDK, DSPy, Pydantic AI); **interoperability protocols (MCP, A2A)** and emerging standards; tool/function-calling standards; agent ops & observability; agent evaluation. (Term "harness engineering" lives here -- least standardized of the three; flag as crystallizing.)

**Appendix B -- Glossary** -- every term to nail cold: bf16/fp32/int4, tokens, KV cache, RoPE, MoE, MQA/GQA, NF4, GPTQ/AWQ, RLHF/RLAIF/RLVR, DPO, distillation, quantization, abliteration, perplexity, logits, attention, FFN, embeddings. (Filled as nodes are written.)

---

## 7. Canonical study materials (the shelf)

The 80/20 anchors. Every node *also* carries its own papers/videos/reading per the template.

- **Andrej Karpathy -- *Neural Networks: Zero to Hero*** (YouTube: micrograd, makemore, build-GPT, the tokenizer, reproduce GPT-2).
- **Simon J.D. Prince -- *Understanding Deep Learning*** (free -- udlbook.github.io/udlbook).
- **Vaswani et al. -- *Attention Is All You Need*** (2017) + **Jay Alammar -- *The Illustrated Transformer***.
- **Sebastian Raschka -- *Build a Large Language Model (From Scratch)*** (book + repo).
- **Nathan Lambert -- *RLHF Book*** (free -- rlhfbook.com).
- **Chip Huyen -- *AI Engineering*** (the evals/production layer).
- Supporting: *Dive into Deep Learning* (d2l.ai), *Mathematics for Machine Learning* (mml-book.github.io), Stanford CS336 (Language Modeling from Scratch) & CS224N, Hugging Face courses, blogs (Lil'Log, Karpathy, Raschka's *Ahead of AI*).

---

## 8. Prior art / the gap we fill

The landscape is fractured by format. Closest comparable: **mlabonne/llm-course** -- free, open-source, three tracks (Fundamentals / Scientist / Engineer), ~45k stars -- but it is a roadmap of curated links + Colab notebooks, not a deep encyclopedia, and it is effectively a one-person project now straining under maintenance. Everything else: deep books (Raschka, Hands-On LLMs, Chip Huyen) that are linear and frozen; structured courses (Stanford CS336, DeepLearning.AI, HF) that are sequential; awesome-lists that are link dumps; deep-but-scattered blogs. **Nobody owns the quadrant: article-per-concept + genuine depth + basic->advanced in one navigable place + kept current.** That gap is the opening. (Prompt engineering is mature; context engineering is a newly-named real discipline; "harness engineering" is the least-settled term.)

---

## 9. Tech stack (proposed)

- **Frontend:** Next.js, React Flow (graph/canvas), D3, Framer Motion, Three.js (sparingly).
- **Backend:** FastAPI, PostgreSQL, Neo4j (later, only when the graph is the product).
- **AI layer:** MCP-compatible agents -- tutor, research-update, diagram-generation.
- **Knowledge layer:** markdown, version-controlled, GitHub-backed -- which is what DataMaster already is, so the content layer is future-proof and portable to whatever frontend wins.

---

## 10. Roadmap (build order)

- **Phase 1 -- Content depth.** Write Volume 8 (transformer internals) to the template. Ch.4 (Attention) done; backfill Ch.1-3, continue Ch.5-15. This phase *is* the author's mastery path.
- **Phase 2 -- Simplest possible site** over the markdown, rendering the depth levels. No graph DB, no simulators.
- **Phase 3 -- Zoomable mindmap navigation** + the read-next graph from the markdown edges.
- **Phase 4+ -- Earn the later layers:** simulators, graph DB, graph-aware personalized tutor, the weekly research pipeline.
- Open-source throughout; contributable; currency + completeness over speed.

---

## 11. Naming (undecided)

AI Atlas · The AI Knowledge Graph · OpenAIpedia · LLM Atlas · The AI Engineer's Atlas · Neural Nexus · Foundation Models Atlas.

---

## 12. Status & immediate next actions

**Done:** this master plan; Volume 8 Chapter 4 (Attention) written to the depth standard.

**Next:** choose the next chapter and write it to the template --
- Ch.3 (positional encoding / RoPE) -- strongest follow, since Attention depends on it and references it.
- Ch.1 (tokenization) -- for true ground-up order.
- Ch.6 (the FFN block) -- the other half of a transformer block.

Then: pick a name, and stand up the simplest possible site over the markdown.

---

*Single source of truth for the project. Update as decisions are made. -- compiled from the planning conversation.*
