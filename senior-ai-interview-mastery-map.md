# Senior AI Engineer -- Interview Mastery Map

Built for the 2026 loop. The pattern across current interview data: LLM/transformer fundamentals own the screens, RAG + evals + fine-tuning trade-offs own the mid rounds, and agents + production architecture + cost/latency own the senior rounds. Evaluation methodology has effectively become the new system design round. But the companies you're targeting (DeepMind, Anthropic, Sarvam) still probe fundamentals hard -- so this map covers both the "2023 fundamentals" everyone else is skipping AND the 2026 production layer.

## How to use this map

Three passes per topic:
1. **Mechanism pass** -- can you explain what happens and WHY it exists (what constraint created it)?
2. **Math pass** -- can you sketch the derivation or the governing equation on a whiteboard?
3. **90-second pass** -- can you deliver it compressed, mechanism-first, one level deeper than asked, then stop?

Markers used throughout:
- **Trap:** a question designed to catch shallow knowledge.
- **The line:** a compressed framing that signals depth.
- **You:** where one of your own projects is the answer.

---

# Part 1 -- The Math Spine

Everything downstream is applications of four bodies of math. Interviewers at research-adjacent places (DeepMind especially) go here when they want to separate senior from mid.

## 1.1 Linear algebra

- **Matmul as composition of linear maps.** A neural net is alternating linear maps and pointwise nonlinearities. Without the nonlinearity, any depth collapses to a single matrix. That's the one-line answer to "why activations?"
- **Rank.** The entire premise of LoRA: gradient updates during fine-tuning have low intrinsic rank, so you can factor ΔW = BA with rank r << d. Know what rank means (dimension of the image), and why a rank-r update touches only an r-dimensional subspace of behavior.
- **Eigenvalues / eigenvectors / SVD.** PCA is eigendecomposition of the covariance matrix. Repeated multiplication by a matrix is dominated by its largest singular value -- that's the exact mechanism of exploding/vanishing gradients through depth (products of Jacobians). Spectral norm constraints and why orthogonal init helps.
- **Norms and similarity.** Dot product vs cosine vs Euclidean. For unit-normalized vectors, all three give the same *ranking* -- know why (expand ||a-b||² = 2 - 2a·b). Matters for embedding search choices.
- **Jacobian.** The full derivative of vector→vector maps. Backprop is repeated Jacobian-vector products, never materializing full Jacobians -- that's why reverse-mode autodiff is feasible.

## 1.2 Calculus and optimization

- **Chain rule IS backprop.** Backprop = chain rule + memoization (dynamic programming on the computational graph). Reverse mode because we have millions of inputs (parameters) and one output (loss); forward mode would cost one pass per parameter.
- **Taylor expansion view of GD.** Gradient descent minimizes the local first-order approximation with a quadratic trust penalty. Newton's method uses second order -- and is impossible at LLM scale because the Hessian is n×n with n in the billions. That's why everything is first-order plus cheap curvature approximations (Adam's second moment, Shampoo/Muon style preconditioning).
- **High-dimensional loss landscapes.** In high dimensions, saddle points vastly outnumber local minima (a critical point needs ALL eigenvalue signs to agree to be a minimum -- probabilistically rare). SGD noise helps escape saddles. **Trap:** "isn't SGD getting stuck in local minima?" -- the modern answer is that bad local minima are mostly not the problem; saddles and flat regions are, and overparameterization makes many good minima.
- **Convexity.** Know why logistic regression with cross-entropy is convex but with MSE is not -- one of the cleanest "why this loss" traps.

## 1.3 Probability, statistics, information theory

- **MLE ↔ loss functions.** MSE is the MLE under Gaussian noise. Cross-entropy is the MLE under a categorical distribution. This is why those losses exist -- they're not arbitrary.
- **MAP ↔ regularization.** L2 regularization = Gaussian prior on weights; L1 = Laplace prior. Beautiful, compact, and interviewers love it.
- **Bias-variance decomposition.** Expected error = bias² + variance + irreducible noise. Be able to derive it (add and subtract E[f̂], expand the square). It's the organizing principle of classical ML AND it reappears in RL (MC vs TD) and in ensembling.
- **Entropy, cross-entropy, KL.** H(p,q) = H(p) + KL(p||q). Minimizing cross-entropy against data = minimizing KL from the model to the data distribution. Perplexity = exp(cross-entropy) = effective branching factor -- "the model is as confused as if choosing uniformly among PPL options."
- **KL direction matters.** Forward KL(p||q) is mean-seeking / mode-covering (used in distillation); reverse KL(q||p) is mode-seeking (this is the KL penalty in RLHF -- policy vs reference). Very few candidates can explain the asymmetry; it's a differentiator.
- **Bradley-Terry model.** P(i beats j) = σ(r_i - r_j). This single equation underlies reward models, DPO's loss, and Chatbot Arena Elo. Learn it once, use it three times.
- **Concentration / curse of dimensionality.** In high dimensions, pairwise distances concentrate -- nearest and farthest neighbors become relatively similar. This is both why kNN degrades AND the honest caveat on high-dimensional embedding search.

## 1.4 The compression thread (ties everything together)

- Cross-entropy loss = average code length. Training an LLM = learning to compress the corpus. Better compression = better prediction = "intelligence" under the Hutter framing. BPE tokenization is literally a 1994 compression algorithm. **The line:** "language modeling is lossless compression with a learned code; everything else is engineering around that."

---

# Part 2 -- Classical ML (the screening layer)

Fast-moving AI companies claim they skip this; DeepMind, Google, and most Indian enterprise loops do not. And it's where careless candidates die in 10 minutes.

## 2.1 Linear models done properly

- Linear regression: normal equation (X^T X)^-1 X^T y vs gradient descent -- when each (closed form is O(d³), fails with multicollinearity; GD scales).
- Logistic regression: sigmoid comes from modeling log-odds as linear. No closed-form solution -- know why (transcendental equations from the likelihood).
- **Trap:** "why not MSE for classification?" Non-convex with sigmoid, AND gradients vanish when confidently wrong. Cross-entropy's gradient is (p - y)·x -- error-proportional, no saturation.
- Multicollinearity, feature scaling (why GD cares but trees don't).

## 2.2 Regularization geometry

- L1 ball is a diamond -- corners on the axes -- so the constrained optimum lands on axes → sparsity → feature selection. L2 ball is a sphere → shrinkage, no zeros. Draw this; it wins interviews.
- Elastic net; ridge for correlated features (splits weight), lasso picks one arbitrarily.
- **Trap:** weight decay ≠ L2 regularization under Adam. Adaptive scaling breaks the equivalence; AdamW decouples decay from the gradient. This is a genuinely senior-level catch.

## 2.3 Trees and ensembles

- Bagging reduces **variance** (parallel, independent, averaging); boosting reduces **bias** (sequential, each learner fits residuals/gradients). Random forest = bagging + feature subsampling to decorrelate trees.
- XGBoost: gradient boosting with second-order Taylor expansion of the loss + explicit regularization on tree complexity + clever split-finding. 
- **Why do trees still beat deep learning on tabular data?** No smoothness prior over raw features, native handling of irrelevant features, axis-aligned splits match how tabular semantics work, robust to feature scale. Honest, current answer -- gradient boosting remains the default for tabular.

## 2.4 The rest of the toolbox, compressed

- SVM: maximize margin; the kernel trick computes inner products in a high-dimensional feature space without ever constructing it -- k(x,y) = <φ(x), φ(y)>.
- k-means = EM with hard assignments and spherical-cluster assumptions; GMM relaxes both. Know k-means++ init and why.
- PCA: maximizing projected variance ⇔ top eigenvectors of the covariance matrix (be able to set up the Lagrangian). t-SNE/UMAP: visualization only -- distances between clusters are not meaningful. **Trap:** "your t-SNE shows two groups far apart, what does that mean?" Answer: not much, quantitatively.
- kNN and distance concentration (see 1.3).

## 2.5 Evaluation and the sins of practice

- Precision/recall/F1; why accuracy lies under class imbalance. ROC-AUC vs PR-AUC -- **PR-AUC for heavy imbalance** because ROC's false-positive rate is diluted by huge negatives. Fβ when recall and precision aren't equally important.
- Calibration: modern NNs are overconfident; temperature scaling, Platt, isotonic. "The model says 0.9 -- is it right 90% of the time?"
- Cross-validation: k-fold, stratified, **grouped** (all rows from one user in one fold), **temporal** (never shuffle time series).
- **Data leakage taxonomy** -- the #1 real-world sin: target leakage (feature contains outcome), preprocessing leakage (fitting the scaler/imputer on the full dataset before splitting), temporal leakage, group leakage. Have one concrete story.
- Class imbalance: class weights, focal loss (down-weights easy examples: -(1-p)^γ log p), resampling, threshold tuning. SMOTE -- know it, and know its problems (synthetic points in nonsense regions, leakage if applied before splitting).

---

# Part 3 -- Deep Learning Core

## 3.1 The gradient story (the single most-tested DL thread)

Tell it as one narrative -- each fix exists because of the previous failure:

1. **Vanishing/exploding gradients:** backprop multiplies Jacobians across layers; products of numbers < 1 vanish, > 1 explode. Sigmoid's max derivative is 0.25 → deep sigmoid nets can't train.
2. **ReLU** fixes vanishing (derivative exactly 1 for positives) → but introduces **dead ReLUs** (neuron pushed permanently negative gets zero gradient forever) → Leaky ReLU, then **GELU/SiLU** (smooth, non-monotonic near zero) as the modern default; **SwiGLU** in LLM FFNs (gating gives multiplicative interactions).
3. **Initialization:** zeros fail from symmetry (all neurons compute identical gradients). Xavier preserves activation variance for tanh (Var = 2/(fan_in + fan_out)); **He init** doubles it (2/fan_in) because ReLU zeroes half the distribution. The whole game is keeping signal variance ~constant through depth.
4. **Normalization:** BatchNorm -- the original "internal covariate shift" story is disputed; the better-supported answer is that it **smooths the loss landscape** (larger usable learning rates). Its sins: batch-size dependence, train/test discrepancy (running stats), breaks with small batches and variable sequence lengths → **LayerNorm** (per-token, batch-independent) for transformers → **RMSNorm** (drops mean-centering, cheaper, works as well) in modern LLMs. Pre-norm vs post-norm: pre-norm gives cleaner gradient flow at depth and reduces warmup sensitivity; post-norm can reach slightly better final quality but trains touchier.
5. **Residual connections:** y = x + F(x) means the gradient always has an identity path -- a superhighway through depth. Also reframes each block as learning a *refinement* rather than a full mapping. This is what made 100+ layers possible.
6. **Gradient clipping** (global norm, typically 1.0) as the blunt instrument against explosions and loss spikes.

## 3.2 Optimizers -- the full lineage with mechanisms

- **SGD → Momentum:** EMA of gradients. Physics: a heavy ball rolling downhill -- dampens oscillation across the ravine, accelerates along it. Nesterov looks ahead before correcting.
- **Adagrad:** per-parameter learning rates from accumulated squared gradients -- but the accumulator only grows, so the LR dies. **RMSProp:** fix with an EMA.
- **Adam:** first moment (momentum) + second moment (RMSProp) + **bias correction** -- know why: the EMAs initialize at zero and are biased toward zero early, so divide by (1 - β^t).
- **AdamW:** decoupled weight decay (see Part 2 trap). The default for transformers.
- **LLM-specific settings** that signal you've actually trained things: β2 = 0.95 (not the 0.999 default -- large-batch LLM training wants faster adaptation to gradient-scale shifts and fewer spike blowups), grad clip 1.0, weight decay ~0.1.
- **2025-26 currency:** second-order-flavored optimizers went production -- Shampoo lineage, and **Muon** (momentum + Newton-Schulz orthogonalization of the update matrix) used in real frontier-scale pretraining runs. One sentence on these signals you're current.
- **LR schedules:** warmup (Adam's second-moment estimates are garbage for the first steps; big early updates on a random net destroy it), cosine decay, and **WSD (warmup-stable-decay)** for continual/resumable pretraining.
- **Batch size:** larger batches = less gradient noise = you can raise LR (linear scaling heuristic), but diminishing returns past the critical batch size / gradient noise scale.

## 3.3 Regularization in DL

- Dropout: trains an implicit ensemble of subnetworks; inverted dropout scales at train time so inference is untouched. **Trap:** modern LLM *pretraining* mostly doesn't use dropout -- single-epoch training on massive data means the regularizer is the data itself. Saying this shows you know practice, not just textbooks.
- Label smoothing: soft targets prevent logit explosion, improve calibration.
- Early stopping, data augmentation, weight decay.
- **Double descent and grokking:** test error can fall, rise at the interpolation threshold, then fall AGAIN as overparameterization grows; grokking = generalization long after memorization. These break the naive bias-variance picture and interviewers use them to test whether your mental model is current.

## 3.4 Architectures before transformers (still asked)

- **CNNs:** convolution = weight sharing + translation equivariance; receptive field arithmetic; pooling trades resolution for invariance; depthwise-separable convs and the FLOPs math (MobileNet). 1x1 convs as channel mixers.
- **RNN/LSTM:** BPTT and its truncation; gates as learned forgetting (sigmoid gates ~ soft switches); why they lost -- O(seq) sequential steps kill training parallelism, and long-range credit assignment through many multiplications is exactly the vanishing-gradient problem again. Transformers give O(1) path length between any two tokens and full parallelism over the sequence at train time. That's the real answer to "why did transformers win."

---

# Part 4 -- Transformers and LLM Internals

## 4.1 Attention from first principles

- Attention = differentiable soft dictionary lookup: softmax(QK^T / √d_k) V. Queries ask, keys index, values answer.
- **Why √d_k:** for unit-variance components, Var(q·k) = d_k. Large-variance logits push softmax into saturation → near-one-hot output → gradients ~0. The scale keeps logit variance ~1. Be able to derive this in three lines; it's the single most common "go deeper" follow-up.
- Multi-head = h parallel low-dimensional subspace views (d_head = d_model / h), concatenated and mixed. Heads specialize -- and **induction heads** (match previous-token patterns and copy what came next) are the best-understood mechanism behind in-context learning. Mentioning induction heads = interpretability literacy, valuable at Anthropic.
- Causal masking for decoders; cross-attention for encoder-decoder.

## 4.2 Position: the arc to RoPE

- Attention is permutation-equivariant -- without positional info, a sentence is a bag of words. 
- Sinusoidal (relative shifts expressible as linear transforms) → learned absolute → **RoPE:** rotate each (q, k) pair of dimensions by an angle proportional to position; inner products then depend only on *relative* position. It's literally rotation in 2D planes -- complex-number multiplication.
- Long-context extension = messing with RoPE frequencies: position interpolation, NTK-aware scaling, YaRN. **ALiBi:** skip embeddings entirely, add a linear distance penalty to attention scores -- extrapolates well.
- **Context rot:** effective quality degrades over long contexts even when the window "supports" it -- retrieval placement matters (start/end beat middle). Cite this when discussing "just stuff everything in context."

## 4.3 The block and the body

- **FFN/MLP:** ~2/3 of parameters; best current mental model is key-value memories -- keys detect patterns, values write facts/features into the residual stream. "Where does knowledge live?" → mostly here.
- **Residual stream** as the shared communication bus that attention and MLP blocks read from and write to -- this framing (from interpretability work) makes many architecture questions easier to answer.
- **MoE:** replace one FFN with E experts + a router taking top-k. Params scale without proportional FLOPs -- better loss per training FLOP. Costs: load-balancing auxiliary losses, all-to-all communication, memory to hold all experts, serving complexity. Modern flavor: fine-grained experts + shared always-on experts (DeepSeek style). **Trap:** "a 700B MoE with 40B active -- what do you provision for?" Memory for ALL params, compute for active ones.
- **KV cache math (memorize the formula):** bytes = 2 (K and V) × n_layers × n_kv_heads × d_head × seq_len × bytes_per_param × batch. Worked example: 70B-class model, 80 layers, GQA with 8 KV heads, d_head 128, FP16 → ~0.31 MB per token → ~2.6 GB per 8K-context sequence. THIS is why batch size is memory-limited, and why:
  - **MQA/GQA:** shrink n_kv_heads (quality-memory trade),
  - **MLA:** compress KV into a learned latent (DeepSeek),
  - **KV cache quantization** (FP8, and 2026-era work pushing toward ~3-bit) is now a standard serving lever.
- **FlashAttention:** attention is memory-bandwidth-bound, not FLOPs-bound. Tile Q/K/V into SRAM, compute with an online (streaming) softmax, never materialize the n×n matrix in HBM, recompute in backward. The physics: an A100 has ~20 MB of SRAM at ~19 TB/s vs 40-80 GB HBM at ~2 TB/s -- the algorithm is shaped by the memory hierarchy, not the math. FA-2/FA-3 are kernel-level refinements of the same idea.

## 4.4 Training story and scaling laws

- Pretraining = next-token prediction = compression (Part 1.4). Data mixture and dedup matter more than most candidates think.
- **Scaling laws:** loss follows power laws in N (params), D (data), C (compute). Chinchilla's compute-optimal ratio ≈ 20 tokens per parameter -- BUT modern practice deliberately **overtrains** far past it (small model + huge data) because inference cost dominates the product economics. "Chinchilla-optimal is training-optimal, not deployment-optimal" is the senior answer.
- Emergent abilities: know the debate -- some "emergence" is an artifact of discontinuous metrics rather than discontinuous capability.
- Training stability deep cuts: loss spikes, z-loss, QK-norm, BF16 vs FP16 (next part).

## 4.5 Decoding and sampling (inference-side hyperparameters)

- Temperature: divides logits before softmax -- literally the Boltzmann temperature. T→0 greedy, T→∞ uniform.
- Top-k, top-p (nucleus), min-p (probability floor relative to the max -- adapts to confidence). Repetition/frequency/presence penalties. Stop sequences, max tokens (cost control).
- Beam search: near-useless for open-ended chat (bland, repetitive), still fine for constrained tasks like translation.
- **Speculative decoding:** small draft model proposes k tokens; target model verifies all k in ONE forward pass; accept/reject via a rejection-sampling criterion (accept with prob min(1, p_target/p_draft), resample from the adjusted residual on reject). **The punchline: output distribution is EXACTLY the target model's -- it's lossless.** Most people think it's an approximation; knowing it isn't is a differentiator. 2026 practice note: draft-model *latency* predicts end-to-end speedup better than draft accuracy does. Medusa/EAGLE = self-drafting variants.
- **Structured output:** grammar-constrained decoding masks invalid tokens at every step -- guaranteed-valid JSON is a decoding-time construct, not polite prompting.

## 4.6 Hyperparameters -- one consolidated table in your head

- **Training:** learning rate (THE one; too high = divergence/spikes, too low = wasted compute), warmup steps, schedule, batch size + grad accumulation, weight decay, β1/β2, grad clip, epochs (SFT: 1-3, watch for memorization), sequence length/packing, dropout (mostly SFT-era), seed sensitivity.
- **LoRA-specific:** rank r (8-64 typical), α (effective scale α/r -- common heuristic α = 2r), target modules (attention only vs attention+MLP -- the latter usually wins), LR ~10x higher than full fine-tuning.
- **Inference:** temperature, top-p/k/min-p, penalties, max_tokens, context budget.
- **Retrieval-side (also hyperparameters!):** chunk size/overlap, k, reranker cutoff, hybrid fusion weights, similarity threshold.
- For each: know the failure symptom when it's wrong. That's what "senior" means here -- you debug by symptom, not by grid search.

---

# Part 5 -- Post-Training and Alignment

## 5.1 The pipeline

- **SFT:** instruction pairs, chat templates, sequence packing. **Trap:** loss is masked on prompt/user tokens -- you compute loss only on assistant tokens. Small detail, big signal.
- **RLHF classic:** preference pairs → reward model (Bradley-Terry: train σ(r_chosen - r_rejected)) → PPO against the RM with a **per-token KL penalty to the reference policy**. Why the KL: without it the policy reward-hacks -- collapses diversity, exploits RM blind spots, drifts off-distribution where the RM is meaningless. The KL is a trust region.
- **DPO -- know the derivation sketch, it's a favorite:** the KL-constrained reward maximization has a closed-form optimum π* ∝ π_ref · exp(r/β). Invert: r = β log(π/π_ref) + const. Substitute into Bradley-Terry → a simple classification loss directly on the policy. No reward model, no RL loop. The "implicit reward" is β log(π/π_ref). Honest cons: offline (no exploration), can over-optimize, chosen-response likelihood can *decrease* while the margin grows.
- Variants in one line each: IPO (bounds the objective against overfitting), KTO (needs only good/bad labels, not pairs -- prospect-theory-shaped), ORPO (folds preference into SFT, no reference model).
- **GRPO -- the 2025-26 headline:** sample a group of G completions per prompt; advantage = (reward - group mean)/group std; no value network at all. Powered DeepSeek-R1-style reasoning training. Pairs with **RLVR** -- verifiable rewards (unit tests, math checkers) instead of learned RMs, which kills a whole class of reward hacking.
- **Reasoning models:** long chain-of-thought as learned behavior, test-time compute scaling (more thinking tokens = better answers, with diminishing returns), distilling reasoning traces into small models. Production wrinkle: reasoning tokens can consume orders of magnitude more compute than visible output -- the 2026 cost paradox where per-token prices fall but bills rise.
- Constitutional AI / RLAIF: AI feedback graded against explicit principles -- worth knowing well for Anthropic specifically.

## 5.2 Abliteration and the linear representation lens

- The interpretability finding underneath: many behaviors are encoded as *directions* in the residual stream (linear representation hypothesis). Refusal, in particular, was shown to be substantially mediated by a single direction -- computed as a difference-in-means between activations on harmful vs harmless prompts.
- "Abliteration" = ablating that direction (projecting it out of the relevant weight matrices), which suppresses refusal while leaving most capabilities intact. The mirror image is **activation steering** -- adding a direction to induce a behavior.
- Why it matters in an interview: (1) it's evidence that high-level behaviors have surprisingly low-dimensional structure, (2) it demonstrates why open-weight safety training is brittle -- weight access defeats behavioral guardrails, so real safety for deployed systems has to live in layered defenses outside the weights too, (3) it connects to the broader rep-engineering toolkit (probes, steering vectors, SAE features). Frame it as interpretability + security literacy, not as a modding trick.

## 5.3 Evaluation (the new system design)

- Benchmarks and their decay: MMLU → MMLU-Pro, GPQA, SWE-bench, τ-bench for agents; contamination as the constant suspicion.
- **LLM-as-judge biases you can name:** position bias (swap-order test), verbosity bias, self-preference, sycophancy toward the stated answer. Mitigations: pairwise with order swap, rubrics, multiple judges, spot-check against humans.
- The production eval stack: golden set → automated graders (exact/programmatic where possible, judge where not) → regression gate in CI → online A/B + feedback loops. "A prompt edit is a deploy" -- it goes through the same gate.
- Goodhart's law as the umbrella: any proxy metric optimized hard enough stops measuring what you meant. Connects RM hacking, benchmark chasing, and your eval design in one principle.

---

# Part 6 -- Efficiency: Quantization, PEFT, Inference Systems

## 6.1 Number formats (the physics of bits)

- FP32 (1-8-23 sign-exponent-mantissa), FP16 (1-5-10), **BF16 (1-8-7): same exponent range as FP32, less precision.** Why BF16 won for training: gradient magnitudes span huge ranges; FP16's narrow exponent overflows/underflows → needs loss scaling; BF16 doesn't. 
- FP8: E4M3 (more precision -- forward pass) vs E5M2 (more range -- gradients); native on Hopper-class GPUs, now a stable serving default with real measured gains (~30% throughput class improvements over FP16 in typical stacks). INT8/INT4 for weights; the Blackwell era pushes FP4/MX formats.
- **The line:** "precision is a resource allocation problem between range and resolution -- training needs range, inference needs resolution where the outliers are."

## 6.2 Quantization theory

- Affine quantization: q = round(x/s) + z (scale s, zero-point z); symmetric vs asymmetric; granularity per-tensor → per-channel → per-group (group size 128 is the LLM sweet spot).
- **The outlier problem:** past ~6-7B params, a few activation channels carry systematically huge magnitudes; naive INT8 activation quantization destroys them. LLM.int8() handles outlier columns in FP16 (mixed decomposition); **SmoothQuant** migrates difficulty from activations to weights via per-channel rescaling (mathematically output-preserving).
- **W4A16 vs W8A8:** decode is memory-bandwidth-bound, so weight-only 4-bit gives most of the speedup by shrinking bytes moved; activation quantization matters when you want INT8/FP8 tensor-core throughput at high batch. Choose by regime.
- PTQ vs QAT: post-training (cheap, calibration data only) vs quantization-aware training (expensive, best quality; straight-through estimator for the non-differentiable round).

## 6.3 GPTQ vs AWQ vs the GGUF world (know the mechanisms, not just names)

- **GPTQ:** descendant of Optimal Brain Surgeon. Layer-by-layer reconstruction: quantize weights column-by-column, and after each, update the *remaining* unquantized weights to compensate, using (approximate) second-order information from the input covariance (the Hessian proxy is X X^T). Minimizes layer output error, not weight error -- that's the insight.
- **AWQ:** no gradients, no reconstruction solve. Observation: ~0.1-1% of weight channels are disproportionately important, identified by **activation** magnitudes (not weight magnitudes -- that's the trap and the paper's point). Protect them by scaling: W·s with X/s preserves the product but shifts quantization difficulty away from salient channels. Hardware-friendly, generalizes well off-calibration-set.
- Kernel reality check: the same GPTQ weights run ~2.5x faster with better kernels (Marlin) -- "kernels matter more than algorithms" is a very 2026 thing to say and it's true.
- **GGUF/llama.cpp k-quants:** block-wise quantization with per-block scales at mixed precisions (Q4_K_M etc.), built for CPU/Metal -- the local-inference ecosystem (your M5 Mac runs this world).
- **QLoRA's three tricks:** NF4 (quantile-based 4-bit levels -- information-theoretically matched to normally-distributed weights, beats uniform INT4), double quantization (quantize the block scales themselves), paged optimizer states. Base model frozen in 4-bit, LoRA adapters train in BF16 -- fine-tune a 70B on one 48GB card.

## 6.4 LoRA and the PEFT decision tree

- ΔW = (α/r) · B A, with A ~ Gaussian init and **B = 0** -- so training starts exactly at the base model (know why that matters: no initial behavior jump).
- Rank intuition: fine-tuning updates have low intrinsic rank, so r of 8-64 captures most of it. Apply to attention AND MLP for best results. Merge BA into W at deploy time → **zero added inference latency**. Multi-tenant serving of many adapters over one base (S-LoRA pattern) is a great systems answer.
- DoRA (decompose magnitude vs direction), rsLoRA/LoRA+ (better scaling/LRs) -- one line each.
- **The decision tree interviewers actually want:** prompting → few-shot → RAG (knowledge injection, freshness, citations) → LoRA/PEFT (style, format, domain behavior) → full fine-tune (deep capability shifts, you own distillation/data) → pretrain (you are a lab). Know what each CAN'T fix: fine-tuning is bad at adding fresh facts; RAG is bad at changing style/behavior.
- Distillation: soft targets with temperature (KL to teacher); for LLMs mostly **sequence-level** -- train the student on teacher-generated traces (exactly how R1-distill models were made).

## 6.5 Serving systems (where 2026 interviews live)

- **The regime split:** prefill is compute-bound (big parallel matmuls), decode is memory-bandwidth-bound (arithmetic intensity ~1-2 FLOPs/byte -- you re-read all weights per token). Almost every serving technique is an answer to this asymmetry:
  - **Continuous batching:** admit/evict sequences at token granularity to keep the GPU full despite ragged lengths.
  - **PagedAttention (vLLM):** KV cache in fixed-size blocks with an indirection table -- virtual memory for KV; kills fragmentation, enables sharing.
  - **Prefix/prompt caching, RadixAttention (SGLang):** reuse shared-prefix KV across requests -- why static system prompts go FIRST (caching is prefix-based; one changed byte invalidates downstream).
  - **Chunked prefill:** interleave prefill pieces with decode steps so long prompts don't stall everyone's TTFT.
  - **Prefill/decode disaggregation:** separate GPU pools for the two regimes -- the 2025-26 production pattern (DistServe/Mooncake lineage), now mainstream.
  - **KV cache quantization** to FP8/lower: directly multiplies feasible batch and context.
- Engines: vLLM, SGLang, TensorRT-LLM, llama.cpp -- know each one's superpower rather than a ranking.
- **Metrics:** TTFT (user-perceived responsiveness -- stream everything), TPOT/ITL, throughput vs latency as the fundamental trade (batching raises both throughput AND per-token latency), goodput (throughput meeting SLO).
- **Memory arithmetic you should do live:** inference ≈ params × bytes + KV cache + activations; training ≈ ~16-20 bytes/param with Adam mixed precision (FP32 master + moments) before activations -- hence ZeRO/FSDP. Gradient checkpointing trades ~30% compute for activation memory.
- Roofline model: performance = min(peak FLOPs, bandwidth × arithmetic intensity). Decode sits far left on the roofline -- bandwidth is the wall. This one chart explains half of inference engineering.

---

# Part 7 -- Reinforcement Learning

DeepMind will go deep here; everyone else wants the RLHF/GRPO slice plus sound fundamentals.

## 7.1 The formalism

- MDP (S, A, P, R, γ); why γ < 1: convergence of the infinite sum AND a model of preference for sooner reward. Return, value V(s), action-value Q(s,a).
- **Bellman equations** -- the recursive heart: V(s) = E[r + γV(s')]. Optimality version has the max. Everything in RL is a way of solving Bellman equations under different information constraints.
- Dynamic programming (policy iteration, value iteration) when the model is known -- rarely is.

## 7.2 Model-free estimation: bias-variance, again

- Monte Carlo: full-return targets -- unbiased, high variance, episodic only. TD(0): bootstrap from V(s') -- biased, low variance, online. TD(λ)/n-step interpolates. Literally the same trade you learned in Part 1 -- say so.
- SARSA (on-policy) vs Q-learning (off-policy: max over next actions). Q-learning's max causes **overestimation bias** → Double DQN (decouple selection from evaluation).
- **DQN's two stabilizers and why:** replay buffer (breaks sample correlation -- SGD assumes i.i.d.) and target network (the bootstrap target otherwise moves with every update -- chasing your own tail). The **deadly triad:** function approximation + bootstrapping + off-policy can diverge; know the phrase.

## 7.3 Policy gradients up to PPO

- **REINFORCE via the log-derivative trick:** ∇E[R] = E[R · ∇log π(a|s)] -- be able to derive it (differentiate the expectation, multiply-divide by π). Increase log-prob of actions in proportion to return.
- High variance → subtract a **baseline** (doesn't bias: E[b·∇log π] = 0 -- know this one-line proof) → advantage A = Q - V → actor-critic → **GAE(λ)** as the bias-variance dial on advantage estimation.
- TRPO: constrain the KL step size (trust region) -- principled, expensive. **PPO:** clip the probability ratio into [1-ε, 1+ε] -- a cheap surrogate for the trust region. This is the honest answer to "why clipping?"
- Exploration: ε-greedy, entropy bonus; bandits (UCB's optimism bound, Thompson sampling) -- bandits are a perennial screen question and also the math behind A/B-style routing decisions.

## 7.4 RL × LLMs (the bridge round)

- RLHF/PPO details from Part 5; the KL penalty as a trust region to the reference model -- same instinct as TRPO.
- GRPO as "actor-critic minus the critic": group-relative advantages replace the value network. Why that's attractive at LLM scale: the critic was another full-size model to train and serve.
- **Reward hacking / Goodhart with concrete examples** (RM exploitation, length gaming, sycophancy). RLVR as the structural fix where rewards can be verified.
- When RL at all: non-differentiable objectives, sequential credit assignment, exploration needed. When NOT: if supervised data expresses the target, use it -- RL is the expensive last resort, not the cool first one.

---

# Part 8 -- RAG and Retrieval (advanced layer)

We covered the foundations in depth already (chunking, hybrid search, bi- vs cross-encoders, ANN/HNSW, eval separation). The advanced list on top:

- **Late interaction (ColBERT):** per-token embeddings + MaxSim -- between bi- and cross-encoder on the cost/quality curve; know where it fits.
- **HyDE** (embed a hypothetical answer, search with that), **query decomposition/multi-hop**, **RAPTOR** (hierarchical summarization tree), **GraphRAG** (entity/community summaries for corpus-global questions -- "what are the main themes" queries that vanilla RAG structurally cannot answer).
- **Contextual retrieval:** prepend chunk-situating context (generated once at index time) before embedding -- cheap, large gains, pairs with prompt caching.
- **Agentic RAG:** retrieval as a tool in a loop -- reformulate, retrieve, assess sufficiency, repeat. The eval becomes trajectory-level.
- **Freshness and time:** bi-temporal modeling (valid_from / valid_until / superseded_by), source-of-truth hierarchies, re-index triggers. **You:** the CareerForge status-drift bug and its fix IS this topic -- lead with it.
- **Embedding ops:** fine-tuning embedders on domain pairs, Matryoshka embeddings (truncatable dims), storage math: 100M docs × 768 dims × 4 bytes ≈ 300 GB raw → PQ/scalar compression, or int8 embeddings.
- Eval: RAGAS-style faithfulness/answer-relevance/context-precision + retrieval recall@k as separable dials.

---

# Part 9 -- Agents and Multi-Agent Systems

## 9.1 The core loop, stripped of framework marketing

- Agent = model + tools + loop + state. ReAct (interleaved reasoning and acting) is the primitive; everything else is management around it.
- Tool design is API design: tight schemas, idempotency where possible, small result payloads (context is a budget), errors returned as information the model can act on.
- Memory taxonomy: working (context window), episodic (past interactions), semantic (facts/preferences), procedural (learned workflows/skills). Vector-store "memory" pitfalls: retrieval ≠ relevance, stale facts, contradiction handling.
- **Context engineering** (the 2025-26 term of art): compaction/summarization of history, just-in-time retrieval over preloading, sub-agent isolation so a research task's 100K tokens of noise never pollutes the main thread. "The context window is a cache you actively manage, not a bucket you fill."

## 9.2 Multi-agent -- when, which shape, and the reliability math

- Topologies: single agent with tools → pipeline (sequential) → supervisor/orchestrator → hierarchical teams → peer network. Complexity should be *earned*: each hop adds latency, cost, and a failure surface.
- **The compounding-error argument (your home turf):** a 5-step chain at 95% per-step reliability is 0.95^5 ≈ 77% end-to-end. Topology choices -- checkpoints, verification gates, deterministic rails between stochastic nodes -- are what buy the reliability back. "The topology IS the reliability" -- state it, then show the arithmetic.
- Know the 2025-26 industry debate: the "don't build multi-agents" position (shared-context single agents avoid coordination failure) vs the multi-agent research-system position (parallel subagents win on breadth tasks). The senior answer: read-heavy/parallelizable → multi-agent shines; write-heavy/tightly-coupled state → single agent with good context engineering. **You:** your deterministic-first split (~82/10/8) is exactly this philosophy -- most steps shouldn't be an LLM at all.
- Protocols: MCP (model↔tools/context: M×N integrations become M+N), A2A (agent↔agent discovery and task exchange). One-line each, plus "MCP servers are a supply-chain/security surface" for bonus points.

## 9.3 Agent safety and evaluation

- **The lethal trifecta:** private data access + exposure to untrusted content + an exfiltration channel = game over by prompt injection. Design so no single agent holds all three; retrieved/browsed content is untrusted INPUT, never instructions.
- Least-privilege credentials per tool, sandboxed execution, human-in-the-loop gates on irreversible actions (send, pay, delete), budget caps (tokens, steps, wall-clock).
- Evaluation: task success rate over trajectories (τ-bench style), step-level correctness, cost-per-successful-task as the real production metric, and regression suites of recorded trajectories.

---

# Part 10 -- Cloud (AWS / Azure / GCP) and MLOps

## 10.1 The Rosetta table (memorize as one grid)

| Capability | AWS | Azure | GCP |
|---|---|---|---|
| Managed LLM APIs | Bedrock | Azure OpenAI / AI Foundry | Vertex AI |
| ML platform (train/tune/deploy) | SageMaker | Azure ML | Vertex AI |
| Serverless functions | Lambda | Functions | Cloud Run functions |
| Serverless containers | Fargate / App Runner | Container Apps | Cloud Run |
| Kubernetes | EKS | AKS | GKE |
| Object storage | S3 | Blob Storage | GCS |
| Queues / events | SQS / EventBridge | Service Bus / Event Grid | Pub/Sub |
| Workflow orchestration | Step Functions | Durable Functions / Logic Apps | Workflows |
| Secrets | Secrets Manager / SSM | Key Vault | Secret Manager |
| Keyless identity | IAM roles (STS) | Managed Identities (Entra) | Service accounts + Workload Identity |
| Vector search | OpenSearch / pgvector on RDS | AI Search | Vertex Vector Search / AlloyDB |
| Monitoring | CloudWatch + X-Ray | Monitor + App Insights | Cloud Monitoring + Trace |
| GPUs / accelerators | P5/P4 (H100/A100), Trainium/Inferentia | NC/ND series | A3 (H100) + TPUs |

The senior framing: "different names, same primitives -- I think in primitives (compute, identity, queue, secret, vector index) and map to whatever the account has."

## 10.2 Distributed training (asked even for inference-heavy roles)

- **Data parallel (DDP):** replicate model, shard data, ring all-reduce gradients (bandwidth cost ~2(n-1)/n of gradient size per GPU -- know the shape of that math).
- **ZeRO / FSDP stages:** shard (1) optimizer states, (2) + gradients, (3) + parameters. Stage 3 gathers params just-in-time per layer -- memory scales down ~linearly with GPU count at a communication cost.
- **Tensor parallel:** split individual matmuls (Megatron column+row pattern) -- needs NVLink-class bandwidth, so keep it *within* a node. **Pipeline parallel:** split layers across nodes; micro-batches + 1F1B scheduling to shrink the bubble. **Expert parallel** for MoE. Real systems compose all of them (3D/4D parallelism) -- know which axis goes where and why (bandwidth hierarchy).
- Mixed precision mechanics: BF16 compute + FP32 master weights; FP16 needs dynamic loss scaling (and why BF16 doesn't). Gradient accumulation to fake big batches.
- Fault tolerance: checkpoint cadence, elastic/spot training, deterministic resume.

## 10.3 Serving and LLMOps in production

- Autoscaling GPUs: scale on queue depth / concurrency / KV-cache utilization -- NOT CPU. Scale-down stabilization windows to prevent thrash. Cold model loads (tens of GB of weights) make scale-up slow → warm pools, model streaming.
- Rollouts: registry → canary → shadow traffic → A/B with online metrics; prompt versions ride the same pipeline as code.
- Observability: end-to-end traces (OTel GenAI conventions / Langfuse-class tools), token + cost per request as first-class metrics, drift monitors on inputs and on eval scores.
- Cost levers stacked: model routing/cascading (small model or classifier handles the easy majority), prompt + prefix caching, semantic caching, batch APIs for offline work (~50% discounts), quantized self-hosting past the utilization crossover, spot for stateless workers, per-tenant token budgets.
- Security/network: private connectivity (PrivateLink / Private Endpoints / Private Service Connect) so model+secret traffic never touches the public internet; KMS envelope encryption; audit trails. India specifics worth volunteering: DPDP Act obligations, data-residency posture, and which models/regions are actually served from ap-south -- Sarvam-relevant and most candidates can't speak to it.

---

# Part 11 -- System Design Rounds and Estimation Math

## 11.1 The 8-step frame (use it out loud)

Requirements → scale + SLO numbers → data model → ingestion/index pipeline → serving path (with the latency budget itemized) → evaluation plan → failure modes + degraded modes → cost model. Interviewers grade the *frame* as much as the answer.

## 11.2 Prompts to have pre-thought

- Design ChatGPT-for-X (multi-tenant chat with RAG) -- the default question.
- Design semantic search over 100M documents (the storage/ANN/rerank math above).
- Design a GPU batching/serving system under a latency SLO (asked in nearly identical wording at multiple frontier labs -- Part 6.5 IS the answer).
- Design an agent platform with tool use and human approval gates.
- Investigate and mitigate confident-but-wrong answers in a high-stakes domain (an EVAL question wearing a design costume: measurement, retrieval grounding, calibration/abstention, escalation paths).
- Classic ML design still appears: recommender (two-tower retrieval + ranker), fraud (imbalance + latency + feedback loops), search ranking.

## 11.3 Numbers to compute live, without flinching

- GPU memory: params × bytes + KV (use the Part 4.3 formula) + activations.
- Throughput sanity: bandwidth-bound decode ≈ memory bandwidth / bytes-moved-per-token -- shows why batch=1 wastes a GPU.
- Embedding storage (Part 8), QPS → GPU count → monthly cost, cost per conversation (input tokens dominate with history growth -- windowing/summarization is a cost feature, not a memory feature).
- Latency budget itemization: auth/routing + retrieval + rerank + TTFT + generation; know what's parallelizable.

---

# Part 12 -- The Physics Lens

Your differentiator. Use one of these when an interviewer asks "why does that work" -- it signals a mental model, not memorization.

- **Softmax IS the Boltzmann distribution;** temperature is literally temperature. Energy-based view: logits = negative energies; sampling = thermal equilibrium.
- **Diffusion models = nonequilibrium thermodynamics:** forward noising is a diffusion SDE toward equilibrium; generation runs the reverse-time SDE, guided by the score ∇log p(x); denoising objective = score matching. The whole field descends from a thermodynamics-inspired paper.
- **Momentum = a heavy ball:** discretized second-order ODE; gradient flow is the continuous limit of GD. Damping, oscillation in ravines -- classical mechanics intuitions transfer directly.
- **ResNet = Euler integration:** y_{t+1} = y_t + f(y_t) is an Euler step; depth is time; Neural ODEs take the continuous limit. Explains why residual nets behave like iterative refinement.
- **Attention ↔ modern Hopfield networks:** the attention update is one step of energy descent in an associative memory with exponential capacity -- retrieval as relaxation.
- **Backprop ↔ the adjoint method:** the same trick as Lagrangian/adjoint sensitivity analysis in physics and optimal control -- propagate sensitivities backward through constraints.
- **The roofline is the speed of light:** compute is bounded by min(FLOPs, bandwidth × intensity); decode lives against the bandwidth wall -- FlashAttention, quantization, and batching are all ways of respecting the memory hierarchy. TPUs answer with systolic arrays: data pulses through a grid of MACs so operands are reused in-fabric instead of refetched -- architecture shaped by data movement cost, since moving a byte costs far more energy than multiplying it.
- **Entropy everywhere:** cross-entropy = code length (compression = prediction = intelligence framing); entropy bonus in RL = exploration as temperature; information bottleneck as a lens on representation learning.

---

# Part 13 -- Story Bank (map projects → question archetypes)

- "Hardest production bug" → CareerForge status-drift (stale truth in a gated pipeline; bi-temporal fix). Mechanism-rich, memorable.
- "Design choice you'd defend" → Twin vs Pai: full-context injection vs RAG, with the token math that justified NOT building retrieval.
- "Measure quality" → the 93.3% router: define action accuracy, build the labeled set, per-intent error analysis.
- "Cost/latency win" → RegRadar BYOK + model choice; or routing cheap-vs-expensive models.
- "Cross-functional / ambiguity" → Satvic Movement scoping (APPROACH.md before code), RiseUp spec evaluation.
- "Failure/learning" → pick a technical one you own end-to-end (a hackathon dead-end works); keep circumstance stories (background-check saga) OUT of technical loops.
- "Deep fundamentals cred" → fMRI classification at 94% under Dr. Biswal: class imbalance, leakage discipline (subject-level splits!), small-data regularization -- it's a classical-ML story that shows Part 2 mastery. (fMRI, not EEG.)
- Delivery rule: mechanism-first, one level deeper than asked, then stop. "I'd verify the exact number, but the mechanism is X" beats hedging AND beats bluffing.

---

# Part 14 -- Priorities and Drilling Order

**Tier 1 -- must be bulletproof (every loop):** Part 4 (attention math, KV cache, decoding), Part 6.5 (serving), Part 5.3 (evals), Part 8-9 (RAG + agents), Part 11 (design frame + estimation), tokenization/embeddings.

**Tier 2 -- separates senior from mid:** Part 3 (the gradient story + optimizers), Part 6.1-6.4 (quantization mechanisms, LoRA math), Part 5.1 (DPO derivation, GRPO), Part 10 (cloud Rosetta + distributed training), Part 2.5 (leakage, metrics).

**Tier 3 -- target-specific depth:**
- DeepMind India: Parts 1, 7 (full RL), 3 -- expect derivations.
- Anthropic Bengaluru: 5.2-5.3, 9.3, Constitutional AI/RLAIF, injection defense, eval design.
- Sarvam: Indic tokenization economics, 6.x efficiency, on-prem/DPDP posture, voice pipeline latency.
- FDE roles anywhere: 10-11 dominance, pragmatism over purity, customer-shaped trade-offs.

**Suggested weekly cadence:** one Tier-1 part deep-drilled with mock follow-ups + one Tier-2 part read-and-derived + one system-design rep out loud, cycling. Derivations on paper, not in your head -- whiteboard muscle is physical.
