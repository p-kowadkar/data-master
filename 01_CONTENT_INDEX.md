# AI Atlas -- The Complete Content Index

> **What this file is:** the exhaustive topic checklist for the entire project -- every concept that needs a written node, from the ground up through the frontier. Intentionally over-complete: the map should have no blind spots, even if not every node is built on day one.
>
> **How to use it:**
> - `[ ]` = stub (not yet written)
> - `[~]` = in progress
> - `[x]` = complete (written to the five-depth-level standard in `00_MASTER_PLAN.md`)
> - Every node becomes its own article/page in the final site. Sub-bullets are the required sub-topics within that article.
> - When claiming a node, open a PR and change `[ ]` to `[~]`. When published, `[x]`.
>
> **Flags:**
> - ⏳ = fast-moving; verify sources live when writing, do not rely on cached knowledge
> - 🔗 = links heavily into another node; make sure edges exist in both directions
> - [CANON] = stable, write deep once, barely ages
> - [SURFACE] = fast-moving, track and link out rather than writing deep static text
> - [OWNED] = application layer most experienced practitioners already work in; kept so the map is complete

---

## Part 0 -- Prerequisites & Tooling [OWNED]

*The environment and tooling layer. Most experienced readers already have this; it's here so the map is complete and beginners have a starting point.*

- [x] **0.1 Python for ML** *(complete -- Part0_Prerequisites_Tooling.md)* -- NumPy, vectorization, broadcasting, memory layout
- [x] **0.2 PyTorch fundamentals** *(complete -- Part0_Prerequisites_Tooling.md)* -- tensors, autograd, `nn.Module`, optimizers, datasets / dataloaders, device & GPU, mixed precision
- [x] **0.3 Tensor manipulation** *(complete -- Part0_Prerequisites_Tooling.md)* -- einops, reshaping, broadcasting patterns, advanced indexing
- [x] **0.4 The research ecosystem** *(complete -- Part0_Prerequisites_Tooling.md)* -- how to read a paper; arXiv, Papers with Code, Hugging Face, Semantic Scholar; key venues (NeurIPS / ICML / ICLR / ACL / EMNLP)
- [x] **0.5 Experiment tooling** *(complete -- Part0_Prerequisites_Tooling.md)* -- Weights & Biases, TensorBoard, notebooks vs scripts, seeds & reproducibility
- [x] **0.6 Environment & hardware** *(complete -- Part0_Prerequisites_Tooling.md)* -- conda / uv / venv, CUDA / cuDNN, GPU memory basics, what a GPU actually does vs a CPU

---

## Part 1 -- Mathematical Foundations [CANON]

*The substrate. Learn once and it compounds forever. Everything in later parts traces back here.*

- [x] **1.1 Linear algebra** *(complete -- Part1_Mathematical_Foundations.md)*
  - scalars, vectors, matrices, tensors -- what they are and how they compose
  - vector spaces, basis, span, linear independence, rank
  - matrix multiplication, transpose, inverse, identity
  - dot product, outer product; norms (L1, L2, Lp, Frobenius)
  - linear transformations & projections
  - eigenvalues / eigenvectors / eigendecomposition
  - SVD and low-rank approximation 🔗 LoRA (8.2)
  - orthogonality & rotation matrices 🔗 RoPE (4.3)
  - matrix calculus / vectorized derivatives

- [x] **1.2 Calculus** *(complete -- Part1_Mathematical_Foundations.md)*
  - limits, derivatives, partial derivatives
  - gradients, Jacobians, Hessians
  - the chain rule 🔗 backpropagation (3.3)
  - Taylor expansion, directional derivatives

- [x] **1.3 Probability & statistics** *(complete -- Part1_Mathematical_Foundations.md)*
  - axioms, conditional probability, Bayes' theorem
  - random variables; distributions (Bernoulli, categorical, Gaussian, Laplace, etc.)
  - expectation, variance, covariance, correlation
  - joint / marginal / conditional distributions
  - maximum likelihood estimation (MLE), maximum a posteriori (MAP)
  - sampling & Monte Carlo methods
  - estimation, bias-variance decomposition

- [x] **1.4 Information theory** *(complete -- Part1_Mathematical_Foundations.md)*
  - entropy (Shannon)
  - cross-entropy 🔗 training loss (5.1)
  - KL divergence 🔗 RLHF KL penalty (6.6), DPO (6.8)
  - mutual information
  - perplexity and its exact relationship to cross-entropy 🔗 (5.8)

- [x] **1.5 Optimization** *(complete -- Part1_Mathematical_Foundations.md)*
  - convex vs non-convex functions; loss landscapes, saddle points, local minima
  - gradient descent, SGD, mini-batch SGD
  - momentum, Nesterov accelerated gradient
  - adaptive methods: AdaGrad, RMSProp, Adam, AdamW
  - learning rate schedules: warmup, cosine decay, linear decay
  - second-order methods (Newton, L-BFGS) -- awareness only

- [x] **1.6 Numerics & floating point** *(complete -- Part1_Mathematical_Foundations.md)*
  - IEEE 754 float representation: fp64, fp32, fp16, bf16, fp8
  - precision vs dynamic range tradeoffs -- why bf16 beats fp16 for training
  - numerical stability: log-sum-exp trick, the softmax stability trick
  - 🔗 quantization (8.1)

---

## Part 2 -- Machine Learning Foundations [CANON]

- [x] **2.1 The learning problem** *(complete -- Part2_Machine_Learning_Foundations.md)* -- hypothesis class, loss, empirical vs expected risk, generalization
- [x] **2.2 Learning paradigms** *(complete -- Part2_Machine_Learning_Foundations.md)* -- supervised, unsupervised, self-supervised, reinforcement
- [x] **2.3 Bias-variance tradeoff** *(complete -- Part2_Machine_Learning_Foundations.md)* -- underfitting, overfitting, the decomposition
- [x] **2.4 Regularization** *(complete -- Part2_Machine_Learning_Foundations.md)* -- L1 / L2, early stopping, data augmentation, the underlying Bayesian view
- [x] **2.5 Data splits & validation** *(complete -- Part2_Machine_Learning_Foundations.md)* -- train / val / test, k-fold cross-validation, data leakage
- [x] **2.6 Evaluation metrics** *(complete -- Part2_Machine_Learning_Foundations.md)* -- accuracy, precision / recall / F1, ROC / AUC, calibration, confusion matrices
- [x] **2.7 Classical models (for grounding)** *(complete -- Part2_Machine_Learning_Foundations.md)* -- linear & logistic regression, SVMs, decision trees, k-NN; kept brief -- the point is grounding, not depth
- [x] **2.8 Representations & embeddings** *(complete -- Part2_Machine_Learning_Foundations.md)* -- the general concept of learned feature representations

---

## Part 3 -- Deep Learning Foundations [CANON]

- [x] **3.1 The neuron & the MLP** *(complete -- Part3_Deep_Learning_Foundations.md)* -- the perceptron, feedforward networks, the universal approximation intuition
- [x] **3.2 Activation functions** *(complete -- Part3_Deep_Learning_Foundations.md)* -- sigmoid, tanh, ReLU, Leaky ReLU, ELU, GELU, SiLU / Swish, SwiGLU 🔗 FFN (4.6)
- [x] **3.3 Backpropagation** *(complete -- Part3_Deep_Learning_Foundations.md)* -- computational graphs, automatic differentiation (forward & reverse mode), the chain rule in code
- [x] **3.4 Weight initialization** *(complete -- Part3_Deep_Learning_Foundations.md)* -- Xavier / Glorot, Kaiming / He, why it matters for gradient flow
- [x] **3.5 Normalization** *(complete -- Part3_Deep_Learning_Foundations.md)* -- BatchNorm, LayerNorm, RMSNorm, GroupNorm; what each normalizes and why 🔗 (4.7)
- [x] **3.6 Regularization in DL** *(complete -- Part3_Deep_Learning_Foundations.md)* -- dropout, weight decay (AdamW vs L2), label smoothing
- [x] **3.7 Training mechanics** *(complete -- Part3_Deep_Learning_Foundations.md)* -- batches / epochs, gradient clipping, gradient accumulation, effective batch size
- [x] **3.8 Gradient pathologies** *(complete -- Part3_Deep_Learning_Foundations.md)* -- vanishing & exploding gradients, residual / skip connections as the fix 🔗 (4.7)
- [x] **3.9 CNNs (stepping stone)** *(complete -- Part3_Deep_Learning_Foundations.md)* -- convolution, pooling, receptive field, key architectures; brief -- needed to understand ViT (10.2)
- [x] **3.10 Sequence models -- the pre-transformer era** *(complete -- Part3_Deep_Learning_Foundations.md)*
  - RNNs, LSTMs, GRUs -- how they work and where they fail
  - sequence-to-sequence / encoder-decoder with fixed context
  - Bahdanau & Luong attention -- the precursor to self-attention
  - the fixed-context bottleneck that directly motivated the transformer
- [x] **3.11 Word embeddings** *(complete -- Part3_Deep_Learning_Foundations.md)* -- word2vec (CBOW, skip-gram), GloVe, fastText; contextual vs static; why we moved on

---

## Part 4 -- The Transformer Architecture [CANON] *(deepest treatment -- the heart)*

- [x] **4.1 Tokenization** *(complete -- Volume 8, Chapter 1)*
  - character / word / subword tradeoffs and why subword won
  - BPE (byte-pair encoding) -- algorithm, merge rules
  - WordPiece, Unigram / SentencePiece
  - byte-level BPE (GPT-2 and descendants)
  - vocabulary size choices; special tokens; chat-template tokens
  - tokenization failure modes: letter-counting, arithmetic, multilingual, whitespace sensitivity

- [x] **4.2 Input representation** *(complete -- Volume 8, Chapter 2)*
  - the embedding matrix and what it actually stores
  - input / output embedding weight tying -- why and when

- [x] **4.3 Positional encoding** *(complete -- Volume 8, Chapter 3)*
  - sinusoidal encoding (original Vaswani et al.) -- the formula and its properties
  - learned absolute positions
  - relative position representations (Shaw et al.)
  - **RoPE (rotary position embedding)** -- the rotation mechanism, why it generalizes ⏳ 🔗 long-context (7.8)
  - ALiBi (attention with linear biases)
  - NoPE -- no position encoding and when it works

- [x] **4.4 Self-attention** *(complete -- Volume 8, Chapter 4)*
  - queries, keys, values -- the differentiable dictionary intuition
  - scaled dot-product attention -- the full derivation
  - *why* √d_k: variance control, not vague "stability"
  - the softmax over attention scores
  - causal masking -- mechanism and necessity
  - attention complexity: O(n²) and why it matters for everything downstream

- [x] **4.5 Multi-head attention** *(complete -- Volume 8, Chapter 4, L4)*
  - the case for multiple heads -- one notion of relevance is not enough
  - head dimension, splitting & concatenating, the W_O projection
  - what different heads actually learn (specialization)
  - MHA vs MQA (multi-query) vs GQA (grouped-query) -- tradeoffs
  - sliding-window / sparse / local-global attention -- breaking O(n²)

- [x] **4.6 The feedforward (FFN / MLP) block** *(complete -- Volume 8, Chapter 6)*
  - the two-layer structure and the intermediate expansion dimension
  - gated variants: GLU, SwiGLU -- why modern models use them
  - *this is where most parameters live* -- and why MoE targets it 🔗 (8.5)

- [x] **4.7 Residuals & normalization placement** *(complete -- Volume 8, Chapter 7)*
  - why residual connections stabilize deep network training
  - pre-norm vs post-norm -- what changed and what it fixes
  - the full transformer block: attention + FFN + residuals + norm

- [x] **4.8 Architecture families** *(complete -- Volume 8, Chapter 8)*
  - encoder-only (BERT) -- masked LM, bidirectional context, when to use
  - decoder-only (GPT family) -- causal LM, autoregressive, the modern default
  - encoder-decoder (T5, BART) -- seq2seq, when it still wins

- [x] **4.9 Autoregressive generation** *(complete -- Volume 8, Chapter 9)*
  - the LM head -- from hidden states to logits to probabilities
  - the sampling loop -- one token at a time, KV cache growing
  - 🔗 decoding strategies (7.1)

- [x] **4.10 Parameters & memory accounting** *(complete -- Volume 8, Chapter 10)*
  - counting parameters in each component
  - weights vs activations -- what actually occupies VRAM and when
  - the memory math for training vs inference

- [x] **4.11 Context window** *(complete -- Volume 8, Chapter 11)*
  - how sequence length enters the math
  - what bounds it (memory, compute, positional generalization)
  - 🔗 long-context inference (7.8)

---

## Part 5 -- Language Modeling & Pretraining [CANON / SURFACE]

- [x] **5.1 The pretraining objective** *(complete -- Part5_Language_Modeling_Pretraining.md)*
  - causal (next-token) language modeling -- the loss derivation
  - masked language modeling (BERT-style)
  - why next-token prediction produces capable representations

- [x] **5.2 Pretraining data** *(complete -- Part5_Language_Modeling_Pretraining.md)*
  - web crawl pipelines (Common Crawl, C4, etc.)
  - deduplication -- exact and fuzzy
  - quality filtering -- heuristics, classifier-based
  - toxicity filtering and its tradeoffs
  - data mixture decisions

- [x] **5.3 Data mixtures & curriculum** *(complete -- Part5_Language_Modeling_Pretraining.md)*
  - domain weighting, up/down-sampling
  - curriculum effects -- does order matter?

- [x] **5.4 Scaling laws** 🔗 *(complete -- Part5_Language_Modeling_Pretraining.md)*
  - Kaplan et al. 2020 -- the original power-law findings
  - Hoffmann et al. 2022 (Chinchilla) -- the data-vs-parameters correction
  - what compute-optimal training actually implies for practice

- [x] **5.5 Emergent abilities** *(complete -- Part5_Language_Modeling_Pretraining.md)*
  - the original claims and the BIG-bench evidence
  - the counter-argument: emergent in metrics, not in model
  - what the debate actually tells us about evaluation

- [x] **5.6 Distributed training** *(complete -- Part5_Language_Modeling_Pretraining.md)*
  - data parallelism -- replicate model, shard data
  - tensor parallelism -- shard the model across devices
  - pipeline parallelism -- layer stages across devices
  - ZeRO (stages 1 / 2 / 3) and FSDP -- sharding optimizer states, gradients, parameters
  - gradient checkpointing / activation recomputation -- trade compute for memory

- [x] **5.7 Training stability** *(complete -- Part5_Language_Modeling_Pretraining.md)*
  - loss spikes and recovery
  - LR / batch-size interaction
  - mixed-precision training -- what bf16 does during forward vs optimizer step
  - loss scaling for fp16

- [x] **5.8 Base-model evaluation** *(complete -- Part5_Language_Modeling_Pretraining.md)*
  - perplexity on held-out data
  - zero-shot and few-shot downstream benchmarks
  - what perplexity does and doesn't tell you

---

## Part 6 -- Post-Training: Alignment & Instruction [CANON / SURFACE]

- [x] **6.1 The base → assistant gap** *(complete -- Part6_Post_Training.md)* -- why a pretrained model doesn't follow instructions
- [x] **6.2 Supervised fine-tuning (SFT) / instruction tuning** *(complete -- Part6_Post_Training.md)*
  - chat templates and why they matter (token-level correctness)
  - data formats: ShareGPT, ChatML, and custom schemas
  - data quality vs quantity -- why 1k clean examples beats 1M noisy ones

- [x] **6.3 Minimum RL background** *(complete -- Part6_Post_Training.md)*
  - Markov decision processes, policy, reward, value function
  - policy gradient (REINFORCE)
  - PPO (proximal policy optimization) -- the clipped objective, why clipping
  - actor-critic architecture

- [x] **6.4 Preference data** *(complete -- Part6_Post_Training.md)*
  - how human preference pairs are collected
  - annotation guidelines, inter-annotator agreement
  - quality issues and their downstream effects

- [x] **6.5 Reward modeling** *(complete -- Part6_Post_Training.md)*
  - training a reward model from preference pairs
  - reward hacking and reward overoptimization
  - the Bradley-Terry model underlying pairwise ranking

- [x] **6.6 RLHF** *(complete -- Part6_Post_Training.md)*
  - the three-stage pipeline: SFT → reward model → PPO
  - the KL penalty and why it exists
  - instability in PPO-based RLHF -- why it's hard to tune

- [x] **6.7 RLAIF & Constitutional AI** *(complete -- Part6_Post_Training.md)*
  - replacing human labelers with AI feedback
  - Constitutional AI (CAI) -- principles, critique-revision loop
  - scalable oversight -- the longer-term vision

- [x] **6.8 Direct preference methods** *(complete -- Part6_Post_Training.md)*
  - DPO (Direct Preference Optimization) -- the derivation, why it skips the reward model
  - IPO, KTO, ORPO, SimPO -- the family and what each changes
  - what DPO trades away vs PPO-RLHF

- [x] **6.9 Sampling-based methods** *(complete -- Part6_Post_Training.md)* -- rejection sampling fine-tuning, best-of-n, RAFT

- [x] **6.10 Reasoning & RLVR** *(complete -- Part6_Post_Training.md)* ⏳
  - chain-of-thought prompting -- few-shot and zero-shot CoT
  - process reward models (PRM) vs outcome reward models (ORM)
  - verifiable rewards -- why math and code unlocked RL at scale
  - the o-series and DeepSeek-R1 as the landmark open paper
  - test-time compute scaling -- spend more inference, get better answers
  - self-consistency decoding

- [x] **6.11 LLM-as-a-Judge** *(complete -- Part6_Post_Training.md)*
  - using models to evaluate models -- when it works
  - biases: length, position, self-preference
  - G-Eval and structured rubrics

- [x] **6.12 Alignment concepts** *(complete -- Part6_Post_Training.md)*
  - helpful / harmless / honest (HHH) -- the original Anthropic framing
  - sycophancy and its causes
  - jailbreaks, prompt injection, and refusal behavior
  - specification gaming

---

## Part 7 -- Inference, Decoding & Serving [CANON / SURFACE]

- [x] **7.1 Decoding strategies** *(complete -- Part7_Inference_Decoding_Serving.md)*
  - greedy decoding
  - beam search
  - temperature scaling -- the probability-sharpening / flattening effect
  - top-k sampling
  - top-p (nucleus) sampling
  - min-p sampling
  - typical sampling
  - repetition, frequency, and presence penalties
  - contrastive decoding

- [x] **7.2 Constrained & structured decoding** *(complete -- Part7_Inference_Decoding_Serving.md)*
  - JSON mode and grammar-constrained generation
  - guided generation libraries (Outlines, LM-Format-Enforcer)

- [x] **7.3 The KV cache** *(complete -- Part7_Inference_Decoding_Serving.md)*
  - what the cache stores and why (avoid recomputing past K, V)
  - the memory math: why long context is expensive
  - prefix caching / prompt caching
  - PagedAttention (7.5), FlashAttention (7.4)

- [x] **7.4 Attention kernels** *(complete -- Part7_Inference_Decoding_Serving.md)*
  - FlashAttention 1 / 2 / 3 -- IO-aware tiling, no O(n^2) materialization
  - memory-efficient attention
  - why exact same math can be much faster with better memory access patterns

- [x] **7.5 Serving systems** *(complete -- Part7_Inference_Decoding_Serving.md)* ⏳
  - vLLM / PagedAttention -- OS-style paged virtual memory for KV cache
  - TGI (Hugging Face Text Generation Inference)
  - TensorRT-LLM
  - SGLang
  - continuous batching -- why static batching is wasteful

- [x] **7.6 Speculative decoding** *(complete -- Part7_Inference_Decoding_Serving.md)*
  - draft-then-verify with a small model
  - Medusa -- multiple draft heads on the same model
  - lookahead decoding

- [x] **7.7 Inference parameters** *(complete -- Part7_Inference_Decoding_Serving.md)*
  - `max_tokens` vs `max_completion_tokens` -- why the split exists (reasoning models)
  - stop sequences, seeds, logprobs, echo

- [x] **7.8 Long-context inference** *(complete -- Part7_Inference_Decoding_Serving.md)* ⏳
  - RoPE extrapolation -- why it fails naively
  - RoPE scaling: NTK-aware, YaRN
  - ring attention -- sequence parallelism across devices

- [x] **7.9 Latency vs throughput** *(complete -- Part7_Inference_Decoding_Serving.md)*
  - the fundamental tradeoff: batch for throughput, stream for latency
  - quantized inference and its effect on both
  - time-to-first-token (TTFT) vs tokens-per-second (TPS)

---

## Part 8 -- Efficiency, Compression & Adaptation [CANON / SURFACE]

- [x] **8.1 Quantization** -- complete -- Part8_Efficiency_Compression.md
  - precision tiers and what each costs: fp16, bf16, fp8, int8, int4
  - post-training quantization (PTQ) vs quantization-aware training (QAT)
  - GPTQ -- weight-only, one-shot, second-order calibration
  - AWQ -- activation-aware weight quantization
  - SmoothQuant -- migrating quantization difficulty from activations to weights
  - bitsandbytes: LLM.int8(), NF4 (the QLoRA format)
  - GGUF and llama.cpp quantization families (Q4_K_M, Q5_K_M, etc.)
  - HQQ -- half-quadratic quantization

- [x] **8.2 Parameter-efficient fine-tuning (PEFT)** -- complete -- Part8_Efficiency_Compression.md
  - LoRA -- the low-rank decomposition, rank, alpha, target modules
  - QLoRA -- LoRA on a 4-bit frozen base (NF4 + double quantization)
  - DoRA -- weight decomposition into magnitude + direction
  - Adapters (Houlsby-style)
  - Prefix tuning, prompt tuning
  - IA³ (inhibit and amplify inner activations)

- [x] **8.3 Knowledge distillation** -- complete -- Part8_Efficiency_Compression.md
  - teacher-student setup; soft targets and why they carry more information than hard labels
  - response distillation, feature distillation, relation distillation
  - on-policy distillation -- student generates, teacher scores

- [x] **8.4 Pruning & sparsity** -- complete -- Part8_Efficiency_Compression.md
  - structured vs unstructured pruning
  - magnitude pruning, movement pruning
  - lottery-ticket hypothesis
  - hardware-friendly structured sparsity

- [x] **8.5 Mixture of Experts (MoE)** 🔗 FFN (4.6) -- complete -- Part8_Efficiency_Compression.md
  - the core idea: many FFN experts, a router picks k per token
  - routing algorithms: top-k gating, softmax routing
  - load balancing and the auxiliary loss
  - expert parallelism across devices
  - sparse upcycling -- converting a dense model to MoE
  - why MoE gives many parameters at low active compute cost

- [x] **8.6 Model merging** -- complete -- Part8_Efficiency_Compression.md
  - weight averaging (model soup)
  - task arithmetic -- adding and subtracting task vectors
  - SLERP (spherical linear interpolation)
  - TIES merging -- resolve sign conflicts
  - DARE -- prune delta weights before merging

- [x] **8.7 Efficient & alternative architectures** ⏳ -- complete -- Part8_Efficiency_Compression.md
  - state-space models: S4, Mamba -- the selective state space mechanism
  - linear attention approximations
  - RWKV -- RNN with transformer-level performance
  - hybrid architectures: Jamba (Mamba + attention)

---

## Part 9 -- Retrieval, Tools & Knowledge [OWNED]

*Borders the application layer. Kept for completeness and for readers approaching from the engineering side.*

- [x] **9.1 Embeddings for retrieval** -- complete -- Part9_Retrieval_Tools_Knowledge.md
- [x] **9.2 Vector search** -- complete -- Part9_Retrieval_Tools_Knowledge.md ⏳
- [x] **9.3 RAG (retrieval-augmented generation)** -- complete -- Part9_Retrieval_Tools_Knowledge.md
  - naive RAG -- chunk, embed, retrieve, generate
  - chunking strategies -- size, overlap, semantic
  - retrieval: dense, sparse, hybrid
  - reranking (cross-encoders, Cohere Rerank, etc.)
  - fusion and contextual compression
  - RAG variants: self-RAG, CRAG, Graph-RAG ⏳
- [x] **9.4 Tool use & function calling** -- complete -- Part9_Retrieval_Tools_Knowledge.md
- [x] **9.5 Structured output** -- complete -- Part9_Retrieval_Tools_Knowledge.md 🔗 (7.2)
- [x] **9.6 Memory systems** -- complete -- Part9_Retrieval_Tools_Knowledge.md

---

## Part 10 -- Multimodal & Representation Learning [CANON / SURFACE]

- [x] **10.1 Self-supervised learning** -- complete -- Part10_Multimodal.md
- [x] **10.2 Vision Transformers (ViT)** -- complete -- Part10_Multimodal.md
- [x] **10.3 CLIP & contrastive image-text learning** -- complete -- Part10_Multimodal.md
- [x] **10.4 Vision-language models (VLMs)** -- complete -- Part10_Multimodal.md
  - vision encoder + projector + LLM (LLaVA-style)
  - cross-attention fusion (Flamingo-style)
  - early vs late fusion; native multimodal tokenization
- [x] **10.5 Generative vision (adjacent)** ⏳ -- complete -- Part10_Multimodal.md
- [x] **10.6 Audio & speech** -- complete -- Part10_Multimodal.md
- [x] **10.7 Video understanding** ⏳ -- complete -- Part10_Multimodal.md
- [x] **10.8 Any-to-any / unified multimodal** ⏳ -- complete -- Part10_Multimodal.md
- [x] **10.9 JEPA & world models** ⏳ -- complete -- Part10_Multimodal.md
  - LeCun's thesis: predict in representation space, not pixel/token space
  - I-JEPA, V-JEPA, V-JEPA 2
  - the argument against next-token prediction as a path to understanding

---

## Part 11 -- Evaluation, Interpretability & Safety [CANON / SURFACE]

- [x] **11.1 Evaluation** *(complete -- Part11_Eval_Safety.md)*
  - benchmark landscape: MMLU, GSM8K, HumanEval, GPQA, HELM, BIG-bench
  - contamination -- when benchmarks leak into pretraining data
  - eval design -- what makes a benchmark meaningful
  - human evaluation; arena / Elo-based ranking (e.g. LMSYS Chatbot Arena)
  - the gap between benchmark performance and real usefulness

- [x] **11.2 Interpretability** *(complete -- Part11_Eval_Safety.md)*
  - probing -- do representations encode specific features?
  - attention analysis -- limitations and what it actually reveals
  - mechanistic interpretability -- circuits, induction heads, superposition
  - sparse autoencoders (SAEs) -- disentangling superposition
  - activation steering -- editing model behavior via residual stream

- [x] **11.3 Safety & alignment research** *(complete -- Part11_Eval_Safety.md)*
  - scalable oversight -- debate, iterated amplification
  - red-teaming -- manual and automated
  - adversarial robustness -- prompt injection, adversarial suffixes
  - deception and goal misgeneralization
  - dangerous-capability evaluations

- [x] **11.4 Reliability** *(complete -- Part11_Eval_Safety.md)*
  - hallucination -- causes, types, mitigation
  - bias and fairness -- measurement and the limits of debiasing
  - calibration -- does the model know what it doesn't know?

- [x] **11.5 Provenance** *(complete -- Part11_Eval_Safety.md)* -- LLM watermarking schemes, AI-text detection and its limits

---

## Part 12 -- Frontier & Open Problems [SURFACE] ⏳

*Track, do not memorize. Pull live sources when writing. This section rots fastest -- every node must cite a date and link to current sources rather than asserting facts from memory.*

- [x] **12.1 Reasoning-RL frontier** *(complete -- Part12_Frontier_Open_Problems.md)* -- successors to R1 / o-series; process reward model research; verifiable rewards beyond math and code ⏳
- [x] **12.2 Agentic RL** *(complete -- Part12_Frontier_Open_Problems.md)* -- training agents end-to-end vs orchestrating frozen models; how RL changes the agent layer ⏳ 🔗 (A.3, A.4)
- [x] **12.3 Brain-topology / neuro-inspired models** *(complete -- Part12_Frontier_Open_Problems.md)* -- cortical-organization-inspired architectures (e.g. Meta TRIBE and successors) ⏳
- [x] **12.4 Neuromorphic hardware** *(complete -- Part12_Frontier_Open_Problems.md)* -- IBM NorthPole / TrueNorth lineage, Intel Loihi; spike-based computation ⏳
- [x] **12.5 Post-transformer architectures** *(complete -- Part12_Frontier_Open_Problems.md)* ⏳ -- the structural bets being made beyond the standard transformer
- [x] **12.6 Continual / lifelong learning & memory** *(complete -- Part12_Frontier_Open_Problems.md)* -- catastrophic forgetting, replay, parameter isolation ⏳
- [x] **12.7 Multi-agent systems & emergence** *(complete -- Part12_Frontier_Open_Problems.md)* 🔗 -- the roof of the whole stack; how the deep foundations enable the orchestration patterns in Appendix A
- [x] **12.8 The meta-skill** *(complete -- Part12_Frontier_Open_Problems.md)* -- how to track a field that ships more in a month than any human can absorb; high-signal sources, paper-reading habits, separating signal from hype

---

## Appendix A -- The Application & Agent Layer [OWNED / SURFACE]

*The layer on top of everything above -- prompts, agents, frameworks, protocols. Kept so the map is complete. Churns quarterly; every sub-topic must link to live, dated sources rather than being written as static reference.*

- [x] **A.1 Prompting techniques** *(complete -- AppendixA_Agent_Layer.md)* -- zero-shot, few-shot, chain-of-thought, ReAct, reflection, self-consistency, decomposition, meta-prompting
- [x] **A.2 Context engineering** *(complete -- AppendixA_Agent_Layer.md)* ⏳ -- context as the model's operating system (Karpathy framing); write / select / compress / isolate (LangChain framework); the "lost in the middle" problem; context budget management; difference from prompt engineering
- [x] **A.3 Agent design** *(complete -- AppendixA_Agent_Layer.md)* -- the perceive → reason → act → observe loop; planning (ReAct, ToT, LATS); tool use; memory (short / long-term); reflection and self-correction; error recovery
- [x] **A.4 Multi-agent orchestration** *(complete -- AppendixA_Agent_Layer.md)* ⏳ -- the 12 patterns (sequential, hierarchical, collaborative, competitive, event-driven, fan-out/fan-in, hybrid routing, RLVR-feedback, adversarial debate, actor-critic, blackboard, swarm); decision matrix for choosing patterns; anti-patterns
- [x] **A.5 Agent frameworks** *(complete -- AppendixA_Agent_Layer.md)* ⏳ -- LangChain / LangGraph, LlamaIndex, CrewAI, AutoGen, OpenAI Agents SDK, DSPy, Pydantic AI, smolagents; comparison and when to use each
- [x] **A.6 Interoperability protocols** *(complete -- AppendixA_Agent_Layer.md)* ⏳ -- **MCP (Model Context Protocol)** -- architecture, transport, tool/resource/prompt primitives; **A2A (Agent2Agent)** -- the Google / Linux Foundation open standard, agent cards, task lifecycle; emerging successors and the standards race
- [x] **A.7 Tool & function-calling standards** *(complete -- AppendixA_Agent_Layer.md)* -- OpenAI tool-call schema; structured tool I/O; tool registries; parallel tool calls
- [x] **A.8 Agent ops & observability** *(complete -- AppendixA_Agent_Layer.md)* ⏳ -- tracing (LangSmith, Langfuse, Arize), evaluation frameworks (RAGAS, DeepEval), failure-mode taxonomy, cost / latency monitoring, guardrails
- [x] **A.9 Agent evaluation** *(complete -- AppendixA_Agent_Layer.md)* ⏳ -- task-completion benchmarks (AgentBench, GAIA, SWE-bench); the reliability-gap problem; human-in-the-loop evaluation; LLM-as-judge for agents
- [x] **A.10 Harness engineering** *(complete -- AppendixA_Agent_Layer.md)* ⏳ -- runtime scaffolding around LLM calls; system-prompt architecture; FSM / confidence-threshold control planes; bounded registries (LLMs select, cannot invent behavior); per-role model routing; graceful degradation; the deterministic-control-plane-wrapping-LLM-agents design pattern. *Note: least standardized of the three engineering layers (prompt / context / harness); flag as crystallizing in the article.*

---

## Appendix B -- Glossary

*Running list -- every term a reader might hit cold and need defined immediately. Filled as nodes are written; each entry cross-links to its full node.*

- [x] `abliteration` -- a near-training-free technique that strips a model's refusal behavior by isolating the "refusal direction" in the residual stream and projecting activations off it; mechanically the inverse of safety alignment. See activation steering (11.2).
- [x] `activation` -- the value a neuron or layer outputs for a given input -- the transient signal recomputed on every forward pass, as opposed to the fixed `weight`. See (3.1).
- [x] `ALiBi` -- Attention with Linear Biases; encodes position by subtracting a distance-proportional penalty from attention scores instead of adding position embeddings, which helps extrapolation to longer sequences than seen in training. See positional encoding (4.3).
- [x] `attention` -- the operation that lets every token score and pull information from every other token via query-key-value dot products; the defining mechanism of the transformer. See (4.4).
- [x] `AWQ` -- Activation-aware Weight Quantization; identifies the small fraction of salient weight channels (those multiplied by large activations) and protects them via per-channel scaling before quantizing all weights uniformly to low bit-width, avoiding the hardware-inefficient mixed-precision approach. See quantization (8.1).
- [x] `bf16` -- bfloat16, a 16-bit float that keeps fp32's full 8-bit exponent (wide dynamic range) but truncates the mantissa; the default format for mixed-precision training. See floating point (1.6).
- [x] `BPE` -- Byte-Pair Encoding; learns a subword vocabulary by repeatedly merging the most frequent adjacent token pair, trading vocabulary size against sequence length. See tokenization (4.1).
- [x] `DPO` -- Direct Preference Optimization; aligns a model straight from preference pairs with a single classification-style loss, dropping the separate reward model and RL loop of RLHF. See alignment (6.8).
- [x] `distillation` -- training a small "student" model to reproduce a larger "teacher" (usually its soft output distribution) to pack comparable capability into far fewer parameters. See (8.3).
- [x] `embeddings` -- dense vectors representing tokens, sentences, or documents such that geometric proximity encodes semantic similarity. See token embeddings (4.2) and retrieval (9.1).
- [x] `FFN / feed-forward network` -- the position-wise MLP sublayer inside every transformer block (two linear projections around a nonlinearity); it holds most of a model's parameters. See (4.6).
- [x] `fp32 / fp16 / bf16 / int8 / int4` -- the numeric formats that trade precision for memory and speed: 32- and 16-bit floats for training, 8- and 4-bit integers for quantized inference. See floating point (1.6) and quantization (8.1).
- [x] `GQA` -- Grouped-Query Attention; several query heads share a smaller set of key/value heads, shrinking the KV cache with little quality loss -- the practical middle ground between full multi-head and multi-query attention. See (4.5).
- [x] `GPTQ` -- a one-shot post-training quantization method that uses second-order (Hessian) error information to push weights to 3-4 bits with minimal accuracy loss. See quantization (8.1).
- [x] `GGUF` -- the on-disk model format used by llama.cpp, bundling quantized weights and metadata for efficient CPU and edge inference. See quantization (8.1).
- [x] `HQQ` -- Half-Quadratic Quantization; a fast, calibration-data-free weight quantizer that solves a robust per-group optimization to handle outliers. See quantization (8.1).
- [x] `int4 / int8` -- 4-bit and 8-bit integer formats for quantized weights (and sometimes activations); the workhorse precisions of low-memory inference. See quantization (8.1).
- [x] `KV cache` -- the cached key and value tensors of all previous tokens, reused so each new token attends without recomputing the sequence; the dominant memory cost of autoregressive decoding. See (7.3).
- [x] `logits` -- the raw, unnormalized per-vocabulary scores the LM head emits before softmax converts them into a probability distribution. See (4.9).
- [x] `LoRA` -- Low-Rank Adaptation; freezes the base weights and trains small low-rank update matrices, cutting fine-tuning memory and storage by orders of magnitude. See PEFT (8.2).
- [x] `MoE / Mixture of Experts` -- a layer of many expert FFNs where a router activates only a few per token, growing total parameters without growing per-token compute. See (8.5).
- [x] `MQA` -- Multi-Query Attention; all query heads share a single key/value head, minimizing KV-cache size at some cost to quality. See (4.5).
- [x] `NF4` -- Normal Float 4-bit; a 4-bit datatype whose levels are information-theoretically matched to a normal distribution, introduced with QLoRA for quantizing weights. See quantization (8.1) and PEFT (8.2).
- [x] `perplexity` -- the exponential of the average per-token cross-entropy; the standard intrinsic score for how well a language model predicts held-out text (lower is better). See (1.4) and (5.8).
- [x] `QLoRA` -- LoRA fine-tuning performed on top of a 4-bit (NF4) quantized base model, making it possible to fine-tune very large models on a single GPU. See PEFT (8.2).
- [x] `RAG` -- Retrieval-Augmented Generation; retrieves relevant documents at query time and feeds them into the context so the model grounds its answer in external, up-to-date knowledge rather than parametric memory alone. See (9.3).
- [x] `RLAIF` -- Reinforcement Learning from AI Feedback; substitutes an AI judge (often guided by a written constitution) for human preference labels, making alignment cheaper to scale. See alignment (6.7).
- [x] `RLHF` -- Reinforcement Learning from Human Feedback; trains a reward model on human preference comparisons, then optimizes the policy against it (classically with PPO). See alignment (6.6).
- [x] `RLVR` -- Reinforcement Learning from Verifiable Rewards; optimizes against automatically checkable signals (math answers, passing tests, formal proofs) and underpins modern reasoning models. See alignment (6.10) and the reasoning frontier (12.1).
- [x] `RoPE` -- Rotary Position Embedding; injects position by rotating query and key vectors by an angle proportional to their position, giving relative-position awareness and clean length extrapolation. See (4.3).
- [x] `temperature` -- the decoding knob that scales logits before softmax: below 1 sharpens the distribution (more deterministic), above 1 flattens it (more random). See decoding (7.1).
- [x] `token` -- the atomic unit an LLM reads and emits, typically a subword fragment rather than a whole word; text is split into tokens before anything else happens. See tokenization (4.1).
- [x] `top-p / nucleus sampling` -- sample the next token only from the smallest set whose cumulative probability exceeds p, dynamically truncating the low-probability tail. See decoding (7.1).
- [x] `weight` -- a learnable parameter, fixed once training ends; collectively the weights are the model's stored knowledge, in contrast to the transient `activation`. See (3.1).

---

## Node completion tracker

| Part | Total nodes | Complete | In progress | Remaining |
|------|------------|----------|-------------|-----------|
| 0 -- Prerequisites | 6 | 6 | 0 | 0 |
| 1 -- Math | 6 | 6 | 0 | 0 |
| 2 -- ML Foundations | 8 | 8 | 0 | 0 |
| 3 -- DL Foundations | 11 | 11 | 0 | 0 |
| 4 -- Transformer | 11 | 11 | 0 | 0 |
| 5 -- Pretraining | 8 | 8 | 0 | 0 |
| 6 -- Post-training | 12 | 12 | 0 | 0 |
| 7 -- Inference | 9 | 9 | 0 | 0 |
| 8 -- Efficiency | 7 | 7 | 0 | 0 |
| 9 -- Retrieval | 6 | 6 | 0 | 0 |
| 10 -- Multimodal | 9 | 9 | 0 | 0 |
| 11 -- Eval / Safety | 5 | 5 | 0 | 0 |
| 12 -- Frontier | 8 | 8 | 0 | 0 |
| A -- Agent Layer | 10 | 10 | 0 | 0 |
| B -- Glossary | 34 | 34 | 0 | 0 |
| **Total** | **150** | **150** | **0** | **0** |

*Update this table as nodes are completed. Complete so far: **Part 4 -- the transformer architecture (11 nodes 4.1-4.11)** in `volumes/Volume_8_Transformers_DeepDive.md` (the v0.1 milestone), **Part 1 -- mathematical foundations (6 nodes 1.1-1.6)** in `volumes/Part1_Mathematical_Foundations.md`, **Part 2 -- ML foundations (8 nodes 2.1-2.8)** in `volumes/Part2_Machine_Learning_Foundations.md`, **Part 3 -- deep learning foundations (11 nodes 3.1-3.11)** in `volumes/Part3_Deep_Learning_Foundations.md`, **Part 5 -- language modeling & pretraining (8 nodes 5.1-5.8)** in `volumes/Part5_Language_Modeling_Pretraining.md`, **Part 6 -- post-training: alignment & instruction (12 nodes 6.1-6.12)** in `volumes/Part6_Post_Training.md`, **Part 7 -- inference, decoding & serving (9 nodes 7.1-7.9)** in `volumes/Part7_Inference_Decoding_Serving.md`, **Part 8 -- efficiency, compression & adaptation (7 nodes 8.1-8.7)** in `volumes/Part8_Efficiency_Compression.md`, **Part 9 -- retrieval, tools & knowledge (6 nodes 9.1-9.6)** in `volumes/Part9_Retrieval_Tools_Knowledge.md`, **Part 10 -- multimodal & representation learning (9 nodes 10.1-10.9)** in `volumes/Part10_Multimodal.md`, **Part 11 -- evaluation, interpretability & safety (5 nodes 11.1-11.5)** in `volumes/Part11_Eval_Safety.md`, and **Part 12 -- frontier & open problems (8 nodes 12.1-12.8)** in `volumes/Part12_Frontier_Open_Problems.md` (SURFACE -- facts verified June 2026, re-verify against linked sources), and **Appendix A -- the application & agent layer (10 nodes A.1-A.10)** in `volumes/AppendixA_Agent_Layer.md` (OWNED / SURFACE -- facts verified June 2026). **Appendix B -- the glossary (34 terms)** is filled inline above. **Part 0 -- prerequisites & tooling (6 nodes 0.1-0.6)** in `volumes/Part0_Prerequisites_Tooling.md`. All 150 nodes complete.*

---

*Single source of truth for content scope. Companion to `00_MASTER_PLAN.md`. -- AI Atlas*
