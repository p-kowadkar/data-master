# Part 7 -- Inference, Decoding & Serving

*How a trained model actually generates text: the algorithms for turning logits into tokens, the systems that make it fast, and the engineering tradeoffs between latency and throughput.*

---

## 7.1 Decoding Strategies

### L1 -- Five-minute intuition

After a forward pass, the model outputs a probability distribution over its vocabulary -- one number per token. Decoding is the algorithm that turns that distribution into an actual token choice. Greedy always picks the highest-probability token; sampling introduces controlled randomness. The temperature, top-k, top-p, and min-p parameters are all just different ways to reshape that distribution before picking from it.

### L2 -- Engineer's mental model

**Greedy decoding:** argmax over logits at every step. Deterministic, fast, tends toward repetitive and bland text because it never explores lower-probability continuations.

**Temperature T:** divide logits by T before softmax. T < 1 sharpens the distribution (more greedy); T > 1 flattens it (more random). T → 0 recovers greedy; T → ∞ is uniform. T shifts entropy proportionally.

**Top-k sampling:** zero out all but the top-k probability tokens, renormalize, sample. k = 1 is greedy; k = V is pure temperature sampling. Problem: k is a fixed count regardless of distribution shape -- k=50 is too broad when one token has 95% probability, too narrow when the distribution is flat.

**Top-p (nucleus) sampling:** instead of a fixed count, keep the smallest set of tokens whose cumulative probability >= p. Adapts to distribution shape -- narrow nucleus on peaked distributions, wider on flat ones. Typical values: p = 0.9--0.95.

**Min-p sampling:** keep all tokens whose probability >= min_p * p_max. Also adaptive; drops tokens only below a fraction of the top token's probability. Particularly effective for creative tasks at high temperature.

**Repetition / frequency / presence penalties:** applied directly to logits before softmax. Repetition: divide logit by penalty if token appeared in context. Frequency: subtract count-proportional penalty. Presence: binary subtract if token appeared at all. All discourage verbatim loops.

**Beam search:** maintain B "beams" (partial sequences), each scored by cumulative log-probability. At each step, expand each beam and keep the top B sequences overall. Produces more globally coherent output but is deterministic and often bland; rarely used for general chat, still common in translation and summarization.

**Contrastive decoding (Su et al., 2022):** sample from (logits_large - logits_small), amplifying what the large model knows that the small model doesn't. Reduces hallucination on factual tasks.

### L3 -- The math

Softmax with temperature:

```
p_i = exp(z_i / T) / sum_j exp(z_j / T)
```

Shannon entropy of the resulting distribution:

```
H = -sum_i p_i * log p_i
```

Scaling all logits by 1/T multiplies log-probabilities by 1/T, so entropy scales monotonically with T. Effective vocabulary size ~ exp(H).

Nucleus (top-p): find smallest set S such that sum_{i in S} p_i >= p, then renormalize.

Beam search score for sequence (t1, ..., tk):

```
score = sum_{i=1}^k log P(t_i | t_1, ..., t_{i-1}, prompt)
```

Optional length normalization: divide by k^alpha to prevent preference for short sequences.

### L4 -- Research context & history

Early seq2seq models (2014--2017) used beam search almost exclusively. The discovery that language models could produce high-quality diverse text via sampling (Fan et al., 2018; Holtzman et al., 2019 nucleus paper) shifted practice toward stochastic decoding.

Nucleus sampling (Holtzman et al., 2019 "The Curious Case of Neural Text Degeneration") is the landmark paper -- it showed that greedy and beam search both fall into repetitive loops, while nucleus sampling avoids the "probability mass on garbage" problem of top-k.

Min-p sampling (Nguyen, 2023) emerged as a community improvement that adapts even better than top-p at high temperatures. Mistral and others adopted it.

Contrastive decoding (Su et al., 2022; Li et al., 2022) formalized the idea that the gap between large and small model distributions identifies high-quality generations.

Typical sampling (Meister et al., 2022) samples from tokens closest to the expected information content, motivated by information-theoretic principles.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(7)
vocab = ["the", "a", "cat", "sat", "on", "mat", "dog", "ran", "fast", "slow",
         "big", "small", "red", "blue", "ate", "fish", "saw", "tree", "sun", "moon"]
V = len(vocab)
raw_logits = np.array([2.1, 1.8, 3.5, 2.0, 1.5, 2.8, 1.2, 1.9, 0.8, 0.5,
                        1.1, 0.9, 1.4, 0.7, 1.6, 2.3, 1.0, 0.6, 0.4, 0.3])

def softmax(x):
    x = x - x.max()
    e = np.exp(x)
    return e / e.sum()

def greedy_decode(logits):
    return int(np.argmax(logits))

def temperature_sample(logits, T, rng):
    return int(rng.choice(V, p=softmax(logits / T)))

def top_k_sample(logits, k, T, rng):
    probs = softmax(logits / T)
    top_idx = np.argsort(probs)[-k:]
    filtered = np.zeros(V); filtered[top_idx] = probs[top_idx]
    filtered /= filtered.sum()
    return int(rng.choice(V, p=filtered))

def top_p_sample(logits, p, T, rng):
    probs = softmax(logits / T)
    sorted_idx = np.argsort(probs)[::-1]
    cumsum = np.cumsum(probs[sorted_idx])
    cutoff = int(np.searchsorted(cumsum, p)) + 1
    nucleus = sorted_idx[:cutoff]
    filtered = np.zeros(V); filtered[nucleus] = probs[nucleus]
    filtered /= filtered.sum()
    return int(rng.choice(V, p=filtered))

def min_p_sample(logits, min_p, T, rng):
    probs = softmax(logits / T)
    threshold = float(probs.max()) * min_p
    filtered = probs * (probs >= threshold)
    filtered /= filtered.sum()
    return int(rng.choice(V, p=filtered))

def apply_repetition_penalty(logits, seen_ids, penalty=1.3):
    lg = logits.copy().astype(float)
    for tid in set(seen_ids):
        lg[tid] = lg[tid] / penalty if lg[tid] > 0 else lg[tid] * penalty
    return lg

print("=== Decoding strategy comparison ===")
print()
probs = softmax(raw_logits)
print("Top 5 tokens by probability:")
for idx in np.argsort(probs)[-5:][::-1]:
    bar = "#" * int(float(probs[idx]) * 40)
    print("  %-8s p=%.3f  %s" % (vocab[idx], float(probs[idx]), bar))
print()
print("%-14s  %-44s  unique" % ("Strategy", "10 sampled tokens"))
print("-" * 65)
def run(name, fn, n=10):
    toks = [vocab[fn()] for _ in range(n)]
    print("%-14s  %-44s  %d" % (name, " ".join(toks), len(set(toks))))
run("greedy",      lambda: greedy_decode(raw_logits))
run("T=1.0",       lambda: temperature_sample(raw_logits, 1.0, rng))
run("T=0.5",       lambda: temperature_sample(raw_logits, 0.5, rng))
run("T=2.0",       lambda: temperature_sample(raw_logits, 2.0, rng))
run("top-k=5",     lambda: top_k_sample(raw_logits, 5, 1.0, rng))
run("top-p=0.90",  lambda: top_p_sample(raw_logits, 0.90, 1.0, rng))
run("min-p=0.10",  lambda: min_p_sample(raw_logits, 0.10, 1.0, rng))
print()
print("Entropy vs temperature (lower = more focused):")
print("%-6s  %-8s  %-16s" % ("T", "H(nats)", "Eff. vocab size"))
print("-" * 34)
for T in [0.1, 0.3, 0.5, 1.0, 1.5, 2.0]:
    p = softmax(raw_logits / T)
    H = float(-np.sum(p * np.log(p + 1e-12)))
    print("%-6.1f  %-8.3f  %-16.1f" % (T, H, float(np.exp(H))))
print()
print("=== Repetition penalty ===")
seen = [vocab.index("cat"), vocab.index("sat")]
penalized = apply_repetition_penalty(raw_logits, seen, penalty=1.3)
p_orig = softmax(raw_logits); p_pen = softmax(penalized)
print("%-8s  %-10s  %-10s  %-8s" % ("Token", "p(orig)", "p(penalty)", "delta"))
print("-" * 40)
for i in [vocab.index("cat"), vocab.index("sat"), vocab.index("mat"), vocab.index("dog")]:
    d = float(p_pen[i] - p_orig[i])
    print("%-8s  %-10.4f  %-10.4f  %+.4f" % (vocab[i], float(p_orig[i]), float(p_pen[i]), d))
print()
print("=== Beam search: 2 steps, beam width=3 ===")
p1 = softmax(raw_logits)
top3 = np.argsort(p1)[-3:][::-1]
beams = []
for rank, tok1 in enumerate(top3):
    log1 = float(np.log(p1[tok1]))
    shift = [0.4, -0.2, 0.1][rank]
    p2 = softmax(raw_logits + shift)
    tok2 = int(np.argmax(p2))
    beams.append((log1 + float(np.log(p2[tok2])), vocab[tok1], vocab[tok2]))
beams.sort(reverse=True)
print("%-7s  %s" % ("Score", "Sequence"))
print("-" * 28)
for score, t1, t2 in beams:
    print("%-7.3f  %s %s" % (score, t1, t2))
```

### Common Misconceptions

**"Lower temperature always gives better output."** Lower T gives more deterministic output, not necessarily better. For factual Q&A that helps; for creative writing it produces flat, repetitive text. "Better" is task-dependent.

**"Top-p = 0.9 means the model only considers 90% of tokens."** Top-p keeps the *smallest set* summing to 90% of probability mass. That might be 3 tokens when the distribution is peaked, or 100 tokens when it's flat. The count varies dynamically.

**"Beam search finds the most likely sequence."** Beam search finds the approximate most likely sequence (it's a greedy approximation, not an exact search). And the exact most-likely sequence is often not what you want anyway -- it tends to be generic and repetitive.

### Papers

- Holtzman et al. (2019) -- "The Curious Case of Neural Text Degeneration." Introduced top-p/nucleus sampling; showed greedy/beam produce degenerate text via analysis of sequence probability.
- Fan et al. (2018) -- "Hierarchical Neural Story Generation." First systematic study of top-k sampling for open-ended generation.
- Su et al. (2022) -- "Contrastive Search Is What You Need." Contrastive decoding; showed it outperforms nucleus sampling on coherence metrics.
- Meister et al. (2022) -- "Typical Decoding for Natural Language Generation." Typicality-based sampling from an information-theoretic view.

### Study materials

- Andrej Karpathy's minGPT sampling code -- cleanest possible implementation of each strategy
- HuggingFace `GenerationConfig` docs -- maps each parameter to the underlying algorithm
- "Controllable Neural Text Generation" blog post by Lilian Weng -- its "Decoding Strategies" section covers greedy, beam search, top-k and nucleus sampling

### Read-next

- 4.9 Autoregressive generation -- the LM head and sampling loop that decoding sits on top of
- 7.3 The KV cache -- what actually makes the decode loop fast
- 7.6 Speculative decoding -- a way to get multiple tokens per forward pass
- 7.9 Latency vs throughput -- how decoding parameters affect serving economics

---

## 7.2 Constrained & Structured Decoding

### L1 -- Five-minute intuition

When you ask a model for JSON output, you don't want it to accidentally write `{name: Alice}` instead of `{"name": "Alice"}`. Constrained decoding solves this by maintaining a finite-state machine (FSM) over valid output structure and masking out any tokens that would produce invalid syntax before the softmax, making it *impossible* for the model to output malformed output -- not just unlikely.

### L2 -- Engineer's mental model

**The problem:** LLMs are trained on all text; they will sometimes produce invalid JSON, XML, or code even when prompted carefully. This is unacceptable for applications that need to parse the output programmatically.

**Token masking:** at each decode step, compute a mask over the vocabulary -- True for tokens that are valid given current generation state, False otherwise. Set invalid token logits to -inf before softmax. The model still picks the highest-probability valid token; it just can't pick invalid ones.

**FSM construction:** build a state machine from your schema (e.g., JSON schema). Each state represents a position in the output grammar (expecting key name, colon, value, etc.). Valid tokens at each state are those whose strings are valid prefixes of something the grammar accepts.

**Grammar-constrained decoding:** generalize FSMs to full context-free grammars. Libraries like Outlines (Willard & Louf, 2023) and LM-Format-Enforcer precompile a grammar + tokenizer into an efficient per-state token mask. The compilation step is expensive but done once per schema.

**JSON mode:** most major APIs expose `response_format={"type":"json_object"}`. Under the hood this applies a JSON grammar to constrain decoding. OpenAI's structured outputs go further -- they accept a JSON schema and constrain to that exact structure.

**Tradeoffs:** masking reduces effective distribution entropy. For creative content that's undesirable, but for structured extraction the model's residual distribution over valid tokens is usually sensible. Slightly slower per token (mask lookup overhead) but eliminates all post-processing errors.

### L3 -- The math

At state s in the FSM, let V_s be the set of valid token IDs. Constrained logit mask:

```
z_i' = z_i     if i in V_s
z_i' = -inf    otherwise
```

Softmax is then:

```
p_i = exp(z_i') / sum_j exp(z_j')
     = exp(z_i) / sum_{j in V_s} exp(z_j)   for i in V_s
     = 0                                       for i not in V_s
```

The model's distribution is projected onto the feasible set defined by the grammar. This is equivalent to rejection sampling but without the retry loop -- it directly renormalizes over valid tokens.

**Intertoken validity:** some valid strings span multiple tokens. A token mask must account for tokens that are valid *prefixes* -- i.e., accepting them doesn't commit to invalidity, even if the string so far isn't a complete valid entity. This is why FSM compilation over the full tokenizer vocabulary is needed, not just character-level checks.

### L4 -- Research context & history

Grammar-constrained decoding dates to LALR/LL parsing work from the 1970s, but applying it to neural LMs required reconciling character-level grammars with subword tokenizers.

Shin et al. (2021) showed constrained decoding improves semantic parsing. Scholak et al. (2021, PICARD) applied grammar constraints to SQL generation and significantly improved accuracy.

Willard & Louf (2023, Outlines) formalized the tokenizer-FSM alignment problem and provided an efficient Python library. They showed the compilation is one-time and the runtime overhead per token is negligible.

LM-Format-Enforcer (Lacker, 2023) provides a similar approach with Pydantic model integration. Llama.cpp has built-in GBNF grammar support. Most production serving frameworks now support this natively.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

# Toy token vocabulary for JSON-mode FSM illustration
vocab = ["{", "}", ":", ",",
         '"name"', '"age"', '"city"',
         '"Alice"', '"Bob"', '"NYC"',
         "30", "25", "true", "false", "null"]
V = len(vocab)
tok2id = {t: i for i, t in enumerate(vocab)}

# FSM states and allowed tokens per state
ALLOWED = {
    "START":        ["{"],
    "EXPECT_KEY":   ['"name"', '"age"', '"city"', "}"],
    "AFTER_KEY":    [":"],
    "EXPECT_VALUE": ['"Alice"', '"Bob"', '"NYC"', "30", "25", "true", "false", "null"],
    "AFTER_VALUE":  [",", "}"],
    "EXPECT_KEY2":  ['"name"', '"age"', '"city"'],
}

def get_mask(state):
    mask = np.zeros(V, dtype=bool)
    for tok in ALLOWED.get(state, []):
        if tok in tok2id:
            mask[tok2id[tok]] = True
    return mask

def softmax(x):
    x = x - x.max(); e = np.exp(x); return e / e.sum()

def apply_mask(logits, mask):
    lg = logits.copy().astype(float)
    lg[~mask] = -1e9
    return lg

print("=== JSON constrained decoding: FSM token masking ===")
print()
print("Schema: {name: string, age: int, city: string}")
print()

# Simulate: we have unconstrained model logits; show mask effect at each step
raw_logits = rng.normal(0, 1.0, V)
state_seq  = ["START", "EXPECT_KEY", "AFTER_KEY", "EXPECT_VALUE",
              "AFTER_VALUE", "EXPECT_KEY2", "AFTER_KEY", "EXPECT_VALUE",
              "AFTER_VALUE", "EXPECT_KEY2", "AFTER_KEY", "EXPECT_VALUE", "AFTER_VALUE"]
chosen     = ["{", '"name"', ":", '"Alice"', ",", '"age"', ":", "30",
              ",", '"city"', ":", '"NYC"', "}"]

print("%-4s  %-14s  %-12s  %-8s  %-10s  %-12s" % (
    "Step", "FSM state", "Token", "p(free)", "p(masked)", "Allowed/V"))
print("-" * 68)
for step, (state, tok) in enumerate(zip(state_seq, chosen)):
    if step >= len(chosen): break
    mask = get_mask(state)
    n_ok = int(mask.sum())
    p_free   = softmax(raw_logits)
    p_masked = softmax(apply_mask(raw_logits, mask))
    tid = tok2id[tok]
    print("%-4d  %-14s  %-12s  %-8.4f  %-10.4f  %d/%d" % (
        step+1, state, tok,
        float(p_free[tid]), float(p_masked[tid]), n_ok, V))

print()
print("Reconstructed output: {\"name\": \"Alice\", \"age\": 30, \"city\": \"NYC\"}")
print()
print("=== Effect of masking on probability mass ===")
print()
print("%-14s  %-12s  %-18s" % ("FSM state", "Tokens OK", "Prob mass on valid toks"))
print("-" * 48)
for state in ["START", "EXPECT_KEY", "EXPECT_VALUE", "AFTER_VALUE"]:
    mask = get_mask(state)
    p_free = softmax(raw_logits)
    mass_on_valid = float(p_free[mask].sum())
    n_ok = int(mask.sum())
    print("%-14s  %-12d  %-18.3f" % (state, n_ok, mass_on_valid))

print()
print("Key insight: token masking does NOT change what the model 'wants' --")
print("it just projects the probability distribution onto the feasible set.")
print("The model's preferences among valid tokens are preserved exactly.")
print()
print("Grammar compilation (Outlines): precompute token mask per FSM state")
print("Runtime overhead: O(1) mask lookup per decode step -- negligible.")
```

### Common Misconceptions

**"Constrained decoding makes the model worse at structured tasks."** The opposite -- it guarantees valid output without prompt engineering. The model's conditional distribution over valid tokens is unchanged; you're just zeroing out the impossible ones.

**"JSON mode = the model learned to output JSON."** JSON mode is a decoding-time constraint, not a capability. The model still needs to understand JSON *semantically* (which keys to use, what values make sense) -- the constraint just handles syntax.

**"You can just regex the output and retry on failure."** You can, but constrained decoding is strictly better: it's one-pass, has no retry latency, never exceeds output token budget on failed attempts, and doesn't need the model to "try again differently."

### Papers

- Willard & Louf (2023) -- "Efficient Guided Generation for Large Language Models." The Outlines paper; formalizes tokenizer-FSM alignment for arbitrary grammars.
- Scholak et al. (2021) -- "PICARD: Parsing Incrementally for Constrained Auto-Regressive Decoding." Grammar-constrained SQL generation; showed major accuracy gains.
- Geng et al. (2023) -- "Grammar-Constrained Decoding for Structured NLP Tasks Without Finetuning."

### Study materials

- Outlines library documentation and examples (`github.com/outlines-dev/outlines`)
- LM-Format-Enforcer README -- shows Pydantic integration pattern
- llama.cpp GBNF grammar guide -- shows FSM grammar syntax used in practice

### Read-next

- 7.1 Decoding strategies -- the logit masking integrates directly with temperature/top-p
- 9.5 Structured output -- the application-layer view of the same problem
- 9.4 Tool use & function calling -- JSON schemas in the tool-calling context
- 4.1 Tokenization -- why tokenizer-FSM alignment is non-trivial (multi-token strings)

---

## 7.3 The KV Cache

### L1 -- Five-minute intuition

In autoregressive generation, the model recomputes attention over every previous token at every step. The KV cache avoids this: it stores the Key and Value tensors for every past token in memory so they only need to be computed once. Without the cache, generating 1000 tokens requires 1000 forward passes of increasing cost; with it, each decode step costs a constant amount regardless of how long the context is (up to memory limits).

### L2 -- Engineer's mental model

**What's stored:** for each layer, K and V projections of every past token. Shape per layer: two tensors of `(n_kv_heads, seq_len, d_head)` -- one for K, one for V. Queries are never cached because they change at every step (each new token has a new Q).

**Memory math:** `cache_bytes = 2 * n_layers * n_kv_heads * d_head * seq_len * bytes_per_element`. For a 7B model with GQA (8 KV heads, 128 d_head, 32 layers, bf16): each new token adds 2 * 32 * 8 * 128 * 2 = 131,072 bytes = 128 KB. At 32k context: ~4 GB total.

**Why GQA matters for cache:** Multi-head attention (MHA) has n_kv_heads = n_heads. Grouped-query attention (GQA) reduces n_kv_heads by grouping multiple query heads to share one KV head -- directly reduces cache size proportionally. Llama 3 70B uses 8 KV heads instead of 64, an 8x cache reduction.

**Prefix caching:** if multiple requests share a common prefix (system prompt, few-shot examples), the KV cache for those tokens can be computed once and reused across all requests. vLLM's automatic prefix caching, SGLang's RadixAttention, and OpenAI's prompt caching implement this. Cache hit rate directly determines effective throughput on repeated prefixes.

**Why it constrains context length:** the KV cache grows with sequence length and doesn't compress. Longer context = more VRAM for cache = smaller possible batch size. The practical context limit is often set by how much VRAM can be allocated to cache after model weights.

**PagedAttention (vLLM):** cache blocks are allocated in fixed-size pages (like OS virtual memory) rather than contiguous chunks. Eliminates KV cache fragmentation; allows multiple requests to share pages (prefix caching) and enables efficient dynamic allocation. Covered in depth in 7.5.

### L3 -- The math

Cache size for one request:

```
bytes = 2 * L * H_kv * d_h * T * b
where:
  L    = number of layers
  H_kv = KV heads (= H for MHA, < H for GQA/MQA)
  d_h  = head dimension (= d_model / H)
  T    = current sequence length (grows with each generated token)
  b    = bytes per element (2 for bf16/fp16)
```

Roofline analysis: each decode step loads the entire weight matrix W (for all layers) plus the growing KV cache. Memory-bandwidth-bound until batch size is large enough to saturate compute. This is why KV cache size directly limits batch size and therefore throughput.

Attention for new token q with cache [K_1..K_t, V_1..V_t]:

```
attn(q, K_{1:t}, V_{1:t}) = softmax(q K_{1:t}^T / sqrt(d_h)) V_{1:t}
```

q is (1, d_h); K and V are retrieved from cache without recomputation.

### L4 -- Research context & history

KV caching is an obvious optimization once you understand autoregressive generation; it was present in early transformer inference implementations. The interesting recent work has been around *management* of the cache:

FlashAttention (Dao et al., 2022) doesn't change what's cached but changes how it's computed on the GPU -- SRAM-tiled computation that avoids HBM roundtrips for the full attention matrix.

PagedAttention (Kwon et al., 2023, vLLM paper) applied OS virtual memory ideas to KV cache management. The key insight: traditional implementations pre-allocate worst-case contiguous memory per request, leading to 60--80% fragmentation waste. Paging reduces waste to <4%.

Prefix caching / prompt caching became a major efficiency win as system prompts grew long. OpenAI introduced it as a billing feature (50% discount on cached tokens). Anthropic's prompt caching offers similar economics.

More recent work: KV cache quantization (int8 or int4 KV), KV cache compression (SnapKV, StreamingLLM eviction), and speculative KV cache.

### L5 -- Runnable Python

```python
import numpy as np

def kv_cache_bytes(n_layers, n_kv_heads, d_head, seq_len, bytes_per_elem=2):
    return 2 * n_layers * n_kv_heads * d_head * seq_len * bytes_per_elem

def to_gb(b): return b / (1024**3)
def to_mb(b): return b / (1024**2)

# Representative configs: (name, n_layers, n_kv_heads, d_head)
configs = [
    ("7B-GQA-8",  32, 8,  128),
    ("13B-MHA",   40, 40, 128),
    ("70B-GQA-8", 80, 8,  128),
]
seq_lengths = [1024, 4096, 16384, 32768, 65536, 131072]

print("KV cache size (GB) at different context lengths -- bf16/fp16")
print()
print("%-14s" % "Model", end="")
for sl in seq_lengths:
    print("  %6dk" % (sl // 1024), end="")
print()
print("-" * (14 + 9 * len(seq_lengths)))
for name, nl, nkv, dh in configs:
    print("%-14s" % name, end="")
    for sl in seq_lengths:
        gb = to_gb(kv_cache_bytes(nl, nkv, dh, sl))
        print("  %7.2f" % gb, end="")
    print()

print()
print("=== Cache growth: bytes added per new token ===")
print()
print("%-14s  %-20s  %-16s" % ("Model", "Bytes/token", "Tokens until 1 GB"))
print("-" * 54)
for name, nl, nkv, dh in configs:
    per_tok = kv_cache_bytes(nl, nkv, dh, 1)
    until_1gb = int(1024**3 / per_tok)
    print("%-14s  %-20d  %-16d" % (name, per_tok, until_1gb))

print()
print("=== Batch size vs VRAM budget (70B model, 32k context) ===")
print()
nl, nkv, dh = 80, 8, 128
sl = 32768
weight_gb = 70 * 2 / 1.0  # 70B params * 2 bytes (rough, bf16)
total_vram = 8 * 80  # 8x A100 80GB
vram_for_cache = total_vram - weight_gb
kv_per_req_gb = to_gb(kv_cache_bytes(nl, nkv, dh, sl))
print("Model weights:  ~%.0f GB (bf16)" % weight_gb)
print("8x A100 VRAM:    %.0f GB" % total_vram)
print("Available for cache: %.0f GB" % vram_for_cache)
print("KV per request at 32k: %.2f GB" % kv_per_req_gb)
print("Max concurrent requests: ~%d" % int(vram_for_cache / kv_per_req_gb))

print()
print("=== Prefix caching: shared system prompt ===")
print()
sp_len    = 1024
query_len = 128
total_len = sp_len + query_len
nl, nkv, dh = 32, 8, 128  # 7B

kv_full   = to_mb(kv_cache_bytes(nl, nkv, dh, total_len))
kv_prefix = to_mb(kv_cache_bytes(nl, nkv, dh, sp_len))
kv_query  = to_mb(kv_cache_bytes(nl, nkv, dh, query_len))

batch = 64
print("Setup: 7B model, %d requests sharing %d-token system prompt" % (batch, sp_len))
print()
print("No prefix cache:")
print("  Each request: %.1f MB KV computed from scratch" % kv_full)
print("  Total compute: %d tokens x %d = %d tokens" % (
    total_len, batch, total_len * batch))
print()
print("With prefix cache:")
print("  Prefix (shared): %.1f MB, computed once" % kv_prefix)
print("  Per request: %.1f MB new KV only (%d tokens)" % (kv_query, query_len))
print("  Compute savings: %d tokens (%.0f%%)" % (
    (batch - 1) * sp_len,
    100.0 * (batch - 1) * sp_len / (total_len * batch)))
```

### Common Misconceptions

**"The KV cache makes inference memory-bound."** It does, but this is actually the *desired* regime for high-throughput serving -- being memory-bandwidth-bound means you can increase batch size to trade memory bandwidth for compute, improving throughput. The problem is when you *run out* of cache memory.

**"KV cache = the attention weights cached."** The attention weights (the `softmax(QK^T)` matrix) are NOT cached -- they change at every step as new tokens arrive. Only K and V projections of past tokens are cached. Q is always freshly computed for the current token.

**"Smaller context window = faster generation."** Shorter context reduces TTFT (less to prefill) but doesn't change per-step decode speed much once the KV cache is warm. The bottleneck at decode time is loading model weights, not the cache reads.

### Papers

- Kwon et al. (2023) -- "Efficient Memory Management for Large Language Model Serving with PagedAttention." The vLLM paper; introduces OS-paging analogy for KV cache management.
- Sheng et al. (2023) -- "FlexGen: High-Throughput Generative Inference." Offloading KV cache to CPU/disk for long-context single-GPU inference.
- Zhang et al. (2023) -- "H2O: Heavy-Hitter Oracle for Efficient Generative Inference." KV cache eviction based on attention score history.

### Study materials

- vLLM blog post on PagedAttention -- clear diagram of memory fragmentation problem and solution
- `kv_cache_calculator` tool in various LLM inference repos -- plug in model config, get cache size
- "LLM inference arithmetic" by Finbarr Timbers -- detailed memory bandwidth math

### Read-next

- 7.4 Attention kernels -- FlashAttention changes how K/V are accessed during prefill
- 7.5 Serving systems -- vLLM PagedAttention manages the KV cache at the system level
- 7.8 Long-context inference -- long context is ultimately a KV cache problem
- 4.5 Multi-head attention -- GQA vs MHA: how head count affects cache size

---

## 7.4 Attention Kernels

### L1 -- Five-minute intuition

Naive attention computes the full N x N attention score matrix and writes it to GPU memory (HBM). For long sequences, this is huge -- 32k tokens at fp16 is 2 GB just for that one matrix. FlashAttention avoids materializing this matrix by computing attention in tiles that fit in the GPU's fast on-chip memory (SRAM), making exactly the same mathematical computation but with far fewer slow HBM reads and writes.

### L2 -- Engineer's mental model

**The bottleneck:** modern GPUs have enormous compute (hundreds of TFLOPS) but relatively slow memory bandwidth (1--4 TB/s for HBM). Attention at long sequences is not compute-bound -- it's memory-bandwidth-bound. You spend more time moving data than computing.

**Naive attention memory accesses:** (1) read Q, K, V from HBM; (2) write S = QK^T to HBM; (3) read S, compute softmax(S) = P, write P to HBM; (4) read P and V, compute PV = O, write O to HBM. Total HBM reads/writes: O(N^2 * d) -- the S and P matrices dominate.

**FlashAttention key idea (Dao et al., 2022):** tile the N x N attention matrix into blocks small enough to fit in SRAM. Compute the softmax tile-by-tile using a running max and sum trick (online softmax). Never write the full S or P matrix to HBM. Total HBM accesses: O(N * d) -- just Q, K, V, and O.

**Online softmax trick:** to tile softmax without materializing the full row, maintain running statistics `(m_i, l_i)` for each query position -- current max and normalizer. Update them as new K/V blocks arrive. Same result as global softmax in one pass.

**FlashAttention 2 (Dao, 2023):** better parallelization across attention heads and sequence blocks; 2--4x faster than FA1. Reduces non-matmul FLOPs (masking, rescaling) by reordering operations.

**FlashAttention 3 (Shah et al., 2024):** targets Hopper (H100) architecture. Uses async memory operations and wgmma instructions to overlap compute and memory loads; reaches 75% of H100 theoretical FLOPS for attention.

**Memory-efficient attention (Rabe & Staats, 2021):** an independent line of work achieving the same O(N) memory bound via gradient checkpointing during backpropagation. FA is generally faster in practice.

### L3 -- The math

Standard softmax attention:

```
S = Q K^T / sqrt(d_h)     # (N, N)
P = softmax(S)             # (N, N) -- row-wise
O = P V                    # (N, d_h)
```

Online softmax for a row: process K/V in blocks of size B_c. For each block j:

```
S_ij = Q_i * K_j^T / sqrt(d_h)      # (B_r, B_c) tile
m_i^new = max(m_i, rowmax(S_ij))
l_i^new = exp(m_i - m_i^new) * l_i + sum(exp(S_ij - m_i^new))
O_i^new = diag(exp(m_i - m_i^new)) * O_i + exp(S_ij - m_i^new) * V_j
```

After all blocks, rescale: `O_i /= l_i^new`. This is mathematically identical to global softmax but never materializes the N x N matrix.

**Complexity comparison:**
- Naive: HBM reads O(N * d + N^2), HBM writes O(N^2 + N * d)
- Flash: HBM reads O(N * d) -- reads each Q/K/V block (T_r/T_c) times; HBM writes O(N * d)

For N = 32768, d = 128 (head dim), dtype = bf16: naive needs ~4 GB HBM for S+P; Flash needs 0 (all SRAM).

### L4 -- Research context & history

Before FlashAttention (mid-2022), long-context transformers were practically limited to 4k tokens because the N^2 attention memory scaled prohibitively. The paper reframed the problem as an IO-complexity problem, not a FLOPs problem.

The online softmax algorithm originates from Milakov & Gimelshein (2018) "Online normalizer calculation for softmax" -- FlashAttention's contribution was recognizing this enables full SRAM-resident attention computation.

Tri Dao's FA1 (NeurIPS 2022) showed 2--4x speedup over PyTorch's naive attention and 10--20x memory reduction. FA2 (ICLR 2024) brought workload distribution and doubled throughput. FA3 (2024) targets next-gen hardware.

A parallel development: xFormers library (Facebook) provides memory-efficient attention and various sparse attention patterns. Most production frameworks now have FA2 or FA3 as the default attention kernel.

### L5 -- Runnable Python

```python
import numpy as np

def naive_attention_hbm_bytes(N, d, dtype_b=2):
    """HBM reads + writes for standard attention (in bytes)."""
    read_qkv = 3 * N * d * dtype_b         # load Q, K, V
    write_S  = N * N * dtype_b             # write score matrix
    read_S   = N * N * dtype_b             # read for softmax
    write_P  = N * N * dtype_b             # write softmax output
    read_P   = N * N * dtype_b             # read P for PV
    read_V2  = N * d * dtype_b             # read V again
    write_O  = N * d * dtype_b             # write output
    return read_qkv + write_S + read_S + write_P + read_P + read_V2 + write_O

def flash_attention_hbm_bytes(N, d, SRAM_MB=20.0, dtype_b=2):
    """FlashAttention HBM bytes: SRAM-determined tile size."""
    # SRAM fits 4 tiles of (B_r x d) simultaneously: Q, K, V, O blocks
    sram_elems = int(SRAM_MB * 1024 * 1024) // dtype_b
    B_r = min(N, max(1, sram_elems // (4 * d)))
    T_r = (N + B_r - 1) // B_r  # outer loop iterations (usually 1-2 for typical N)
    read_Q  = N * d * dtype_b          # Q read once per row = N*d total
    read_K  = T_r * N * d * dtype_b   # K re-read once per outer iteration
    read_V  = T_r * N * d * dtype_b
    write_O = N * d * dtype_b
    return read_Q + read_K + read_V + write_O

d_model = 4096
n_heads = 32
d_head  = d_model // n_heads  # 128
dtype_b = 2

print("=== FlashAttention vs naive: HBM memory traffic ===")
print()
print("Model: d_model=%d, n_heads=%d, d_head=%d, dtype=bf16" % (d_model, n_heads, d_head))
print()
print("%-10s  %-14s  %-14s  %-10s" % (
    "Seq len", "Naive (GB)", "Flash (GB)", "Ratio"))
print("-" * 52)
for N in [512, 1024, 2048, 4096, 8192, 16384, 32768]:
    naive = naive_attention_hbm_bytes(N, d_head, dtype_b)
    flash = flash_attention_hbm_bytes(N, d_head, dtype_b=dtype_b)
    ratio = naive / flash
    print("%-10d  %-14.3f  %-14.3f  %-10.1fx" % (
        N, naive/(1024**3), flash/(1024**3), ratio))

print()
print("=== S and P matrix footprint (the eliminated term) ===")
print()
print("%-10s  %-18s  %-18s" % ("Seq len", "S matrix (MB)", "S+P matrices (MB)"))
print("-" * 50)
for N in [1024, 4096, 8192, 16384, 32768]:
    S_mb  = N * N * dtype_b / (1024**2)
    SP_mb = 2 * S_mb
    print("%-10d  %-18.1f  %-18.1f" % (N, S_mb, SP_mb))

print()
print("FlashAttention keeps entire tile computation in SRAM (on-chip).")
print("SRAM on A100: ~20 MB -- enough for tiles even at 32k context.")
print()
print("=== Online softmax tile update (one-block demo) ===")
print()
N_demo = 8
d_demo = 4
np.random.seed(42)
Q_demo = np.random.randn(N_demo, d_demo)
K_demo = np.random.randn(N_demo, d_demo)
V_demo = np.random.randn(N_demo, d_demo)
scale  = d_demo ** -0.5

# Ground truth via standard attention
S_full = (Q_demo @ K_demo.T) * scale
P_full = np.exp(S_full - S_full.max(axis=1, keepdims=True))
P_full /= P_full.sum(axis=1, keepdims=True)
O_true = P_full @ V_demo

# Online (tiled) computation with B_c = 4
B_c = 4
n_blocks = N_demo // B_c
O_tiled = np.zeros((N_demo, d_demo))
l = np.zeros(N_demo)
m = np.full(N_demo, -np.inf)

for j in range(n_blocks):
    K_j = K_demo[j*B_c:(j+1)*B_c]
    V_j = V_demo[j*B_c:(j+1)*B_c]
    S_j = (Q_demo @ K_j.T) * scale          # (N, B_c)
    m_j = S_j.max(axis=1)                    # (N,)
    m_new = np.maximum(m, m_j)
    exp_S = np.exp(S_j - m_new[:, None])    # (N, B_c)
    l_new = np.exp(m - m_new) * l + exp_S.sum(axis=1)
    O_tiled = np.exp(m - m_new)[:, None] * O_tiled + exp_S @ V_j
    m, l = m_new, l_new

O_tiled /= l[:, None]

max_diff = float(np.abs(O_true - O_tiled).max())
print("Tiled online softmax vs standard attention:")
print("  Max absolute difference: %.2e (should be ~machine epsilon)" % max_diff)
print("  Result matches: %s" % ("YES" if max_diff < 1e-12 else "NO"))
```

### Common Misconceptions

**"FlashAttention uses less compute than standard attention."** Same FLOPs, different memory access pattern. The speedup is entirely from reduced HBM traffic, not fewer operations.

**"FlashAttention requires special hardware."** It runs on any GPU with sufficient SRAM. It's not H100-specific; FA2 targets A100 and H100, FA3 targets H100 specifically, but FA1 works on older GPUs. PyTorch's `F.scaled_dot_product_attention` calls FA automatically when available.

**"The N^2 complexity of attention is eliminated."** FlashAttention still performs O(N^2) FLOPs -- it just avoids the O(N^2) *memory* overhead. Real O(N^2) compute elimination requires approximate attention methods (Linformer, Longformer, etc.).

### Papers

- Dao et al. (2022) -- "FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness." The original paper; introduced the HBM-minimization framing.
- Dao (2023) -- "FlashAttention-2: Faster Attention with Better Parallelism and Work Partitioning."
- Shah et al. (2024) -- "FlashAttention-3: Fast and Accurate Attention for Hopper GPUs."
- Rabe & Staats (2021) -- "Self-attention Does Not Need O(n^2) Memory." Independent work on memory-efficient attention via gradient checkpointing.

### Study materials

- FA2 paper's Section 3 -- clearest explanation of the tiling math
- Tri Dao's blog post "Making FlashAttention Fast" -- intuitive walkthrough
- GPU mode reading group notes on FA3

### Read-next

- 7.3 The KV cache -- FlashAttention accelerates prefill; PagedAttention manages the cache
- 7.5 Serving systems -- vLLM, SGLang, and TGI all use FA2/FA3 as the attention kernel
- 4.4 Self-attention -- the mathematical operation FA implements
- 5.6 Distributed training -- FA is also used during training, where memory savings matter equally

---

## 7.5 Serving Systems

### L1 -- Five-minute intuition

An LLM serving system is the infrastructure layer between your model weights and your users' API calls. The key problem: GPU utilization collapses to near zero when the GPU is waiting for requests to arrive or when it has to pad short requests to match long ones in a static batch. Systems like vLLM solve this with continuous batching (fill GPU slots the instant they're free) and PagedAttention (no KV cache waste from fragmentation), achieving 10--24x throughput improvement over naive serving.

### L2 -- Engineer's mental model

**Static batching (naive):** collect B requests, run them together until all finish, collect next batch. Problem: one very long response holds up the whole batch. GPU is idle waiting for the slowest sequence to finish. KV cache allocated at worst-case length per request upfront.

**Continuous batching (Orca, 2022):** treat each sequence's decode steps as individual scheduling units. When one sequence finishes (outputs EOS), immediately fill that GPU slot with the next waiting request -- no waiting for the full batch to finish. GPU utilization rises dramatically.

**PagedAttention (vLLM):** OS-style paging for KV cache. Instead of pre-allocating contiguous memory per request (which wastes 60--80% due to fragmentation), allocate fixed-size pages on demand. Pages from different requests can be adjacent in physical memory. Also enables copy-on-write for shared prefixes (beam search, prefix caching).

**TGI (Text Generation Inference by HuggingFace):** open-source serving with continuous batching, Flash Attention, quantization support (GPTQ, AWQ), and Rust kernel for low overhead. No longer a default for new deployments: Hugging Face put it in maintenance mode, archived the repository in March 2026, and recommends engines such as vLLM or SGLang going forward.

**TensorRT-LLM (NVIDIA):** NVIDIA's optimized inference engine. Fuses operations at compile time; provides C++ API and Python wrapper. Best raw throughput on NVIDIA hardware but less flexible than vLLM for dynamic workloads.

**SGLang:** focuses on structured generation and complex multi-call workflows. Introduces RadixAttention for efficient KV cache reuse across calls in a structured program. Good for agent workflows with shared context.

**Key metrics:** TTFT (time-to-first-token, latency for prefill), ITL/TPOT (inter-token latency, decode speed), throughput (requests/s or tokens/s at batch), and P99 latency.

### L3 -- The math

**Roofline model for decode:** each decode step loads all model weights once from HBM plus the KV cache for all sequences in the batch.

```
time_per_step = max(compute_bound, memory_bound)
memory_bound  = (W * 2 + KV_cache_total) / HBM_bandwidth
compute_bound = 2 * W * batch_size / peak_TFLOPS
```

Decode is almost always memory-bandwidth-bound at small batch sizes. The KV cache contribution to memory pressure:

```
KV_cache_total = batch_size * 2 * L * H_kv * d_h * T * 2_bytes
```

Maximum batch size given a VRAM budget V_available:

```
batch_max = V_available / (2 * L * H_kv * d_h * T_max * 2)
```

**Continuous batching throughput:** if N requests arrive at rate lambda (Poisson), mean output length mu, and we serve them continuously at rate R tokens/s:

```
utilization = lambda * mu / R (when < 1, else queuing)
```

Static batching adds ~B * mean_output padding per cycle on average; continuous batching approaches zero padding waste.

### L4 -- Research context & history

The inflection point was Orca (Yu et al., 2022) -- "Orca: A Distributed Serving System for Transformer-Based Generative Models." It introduced continuous batching (called "iteration-level scheduling") and showed 23--36x throughput improvement over static batching. This was prior to vLLM.

vLLM (Kwon et al., 2023) followed with PagedAttention and became the dominant open-source serving framework. Its Python-first API and broad model support drove rapid adoption.

SGLang (Zheng et al., 2023) addressed the multi-call case -- when a single user interaction involves many chained LLM calls (agent workflows, structured generation programs). RadixAttention shares KV cache across a request tree rather than per-request.

TGI (since archived), TensorRT-LLM, and llama.cpp target different tradeoff points (flexibility vs performance, hardware specificity, local vs cloud). The serving landscape is consolidating toward a few dominant choices per use case.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(0)

# Simulate static vs continuous batching latency
# Requests: arrival time, output length (variable)
N_REQS    = 16
BATCH_SZ  = 4
TOKENS_PER_SEC = 1000  # tokens/s decode rate for the batch

arrivals    = np.sort(rng.uniform(0, 4.0, N_REQS))
out_lengths = rng.integers(50, 500, N_REQS)  # variable output length

def static_batching(arrivals, out_lengths, bs, tps):
    """Wait for bs requests; run all together until max(output_len) done."""
    results = []
    i = 0
    t = 0.0
    while i < len(arrivals):
        batch = slice(i, min(i + bs, len(arrivals)))
        arr_b = arrivals[batch]
        out_b = out_lengths[batch]
        # Wait for last in batch to arrive
        t = max(t, float(arr_b.max()))
        # ALL requests in batch run until the LONGEST finishes (static padding)
        run_time = float(out_b.max()) / (tps / min(bs, len(arrivals) - i))
        t_done = t + run_time
        for j in range(i, min(i + bs, len(arrivals))):
            wait    = max(0.0, t - float(arrivals[j]))
            latency = t_done - float(arrivals[j])
            padding = int(out_b.max()) - int(out_lengths[j])
            results.append({"req": j, "latency": latency,
                            "wait": wait, "padding": padding})
        t = t_done
        i += bs
    return results

def continuous_batching(arrivals, out_lengths, bs, tps):
    """Assign next request to any free slot as soon as it opens."""
    results = [None] * len(arrivals)
    slot_free = [0.0] * bs
    per_tok_per_slot = tps / bs  # tokens/s per active slot

    for req_id in range(len(arrivals)):
        arr = float(arrivals[req_id])
        # Find slot that's free earliest (can't start before request arrives)
        earliest_slot = int(np.argmin(slot_free))
        t_start = max(slot_free[earliest_slot], arr)
        t_done  = t_start + int(out_lengths[req_id]) / per_tok_per_slot
        slot_free[earliest_slot] = t_done
        results[req_id] = {
            "req": req_id,
            "latency": t_done - arr,
            "wait": t_start - arr,
            "padding": 0  # no padding in continuous batching
        }
    return results

static_r = static_batching(arrivals, out_lengths, BATCH_SZ, TOKENS_PER_SEC)
cont_r   = continuous_batching(arrivals, out_lengths, BATCH_SZ, TOKENS_PER_SEC)

print("=== Static vs continuous batching ===")
print()
print("Config: %d requests | batch=%d | %d tok/s | output_len ~[50, 500]" % (
    N_REQS, BATCH_SZ, TOKENS_PER_SEC))
print()
print("%-5s  %-8s  %-10s  %-12s  %-12s  %-10s" % (
    "Req", "Out_len", "Arrival", "Static lat.", "Cont. lat.", "Padding"))
print("-" * 62)
for i in range(N_REQS):
    print("%-5d  %-8d  %-10.2f  %-12.2f  %-12.2f  %-10d" % (
        i, int(out_lengths[i]), float(arrivals[i]),
        static_r[i]["latency"], cont_r[i]["latency"],
        static_r[i]["padding"]))

s_lats = [r["latency"] for r in static_r]
c_lats = [r["latency"] for r in cont_r]
s_pad  = sum(r["padding"] for r in static_r)

print()
print("%-26s  %-12s  %-12s" % ("Metric", "Static", "Continuous"))
print("-" * 54)
print("%-26s  %-12.2f  %-12.2f" % ("Avg latency (s)", sum(s_lats)/len(s_lats), sum(c_lats)/len(c_lats)))
print("%-26s  %-12.2f  %-12.2f" % ("P95 latency (s)",
    float(np.percentile(s_lats, 95)), float(np.percentile(c_lats, 95))))
print("%-26s  %-12d  %-12d" % ("Total wasted tokens (padding)", s_pad, 0))
print()
print("Continuous batching: shorter sequences free their slots immediately.")
print("Long-tail requests no longer penalize the entire batch.")
```

### Common Misconceptions

**"vLLM is just PyTorch with FlashAttention."** vLLM's core contributions are PagedAttention (KV cache management) and continuous batching with preemption. It does use FA as the attention kernel, but that's one of many components.

**"Larger batch size is always better for throughput."** Up to the point where the GPU is compute-saturated, yes. Beyond that, you're just adding latency without throughput gains, and you risk OOM from KV cache growth. There's an optimal batch size for each model-hardware combination.

**"TGI and vLLM have similar performance."** They have similar *features* (continuous batching, FA, quantization) but different architectures. TGI has a Rust-based server with lower overhead for small models; vLLM's PagedAttention gives better KV cache utilization at large scale. Benchmarks vary; always test on your workload. TGI is now archived, so this matters mainly for deployments that already run it.

### Papers

- Yu et al. (2022) -- "Orca: A Distributed Serving System for Transformer-Based Generative Models." Continuous batching / iteration-level scheduling.
- Kwon et al. (2023) -- "Efficient Memory Management for Large Language Model Serving with PagedAttention." The vLLM paper.
- Zheng et al. (2023) -- "Efficiently Programming Large Language Models using SGLang."

### Study materials

- vLLM documentation on PagedAttention -- animated diagrams of page table management
- "How continuous batching enables 23x throughput" -- Anyscale blog post
- SGLang paper Section 3 -- RadixAttention explanation is unusually clear

### Read-next

- 7.3 The KV cache -- what PagedAttention manages
- 7.4 Attention kernels -- the attention kernel these systems use
- 7.6 Speculative decoding -- an orthogonal throughput optimization
- 7.9 Latency vs throughput -- the system-level tradeoff these tools manage

---

## 7.6 Speculative Decoding

### L1 -- Five-minute intuition

At decode time, the large model runs one expensive forward pass to produce one token. Speculative decoding exploits a key observation: a much smaller model can draft K tokens cheaply, then the large model verifies all K in a *single* forward pass (because verification is parallelizable). If the large model agrees with most drafts, you get K+ tokens for the cost of roughly one large model call -- a 2--4x speedup without changing output quality.

### L2 -- Engineer's mental model

**The draft-then-verify loop:**
1. Small "draft model" generates K tokens autoregressively (fast, cheap).
2. Large "target model" runs one forward pass over the K draft tokens in parallel, producing probabilities for each position.
3. Accept or reject each draft token: accept token i with probability min(1, p_target[i] / p_draft[i]).
4. At the first rejection (or after K accepts), the target model samples a "correction" token. That's your next real token.
5. Expected tokens per target forward pass: > 1 (as long as draft quality > 0).

**Why it preserves distribution:** the acceptance criterion is derived from rejection sampling. The combined process produces samples from exactly the target model's distribution -- no approximation.

**Expected speedup:** if each draft token is accepted with probability alpha:

```
E[tokens per target call] = (1 - alpha^(K+1)) / (1 - alpha)
```

At alpha=0.8 and K=4: E = (1 - 0.8^5) / (1 - 0.8) = (1 - 0.328) / 0.2 = 3.36 tokens per call.

**Requirements:** draft and target models must share the same tokenizer. Draft model should be ~3--10x smaller than target.

**Medusa (Cai et al., 2024):** instead of a separate draft model, attach K "draft heads" to the target model itself. Each head predicts one future token. Verification is exactly one target forward pass (since you're already using the target). No separate model needed -- draft heads are small MLPs fine-tuned jointly.

**Lookahead decoding (Fu et al., 2024):** parallel branch expansion using n-gram cache from prior decodes, no draft model required.

**Self-speculative decoding:** use early layers of the target model as the draft, then verify with full model. Requires careful layer-skipping implementation.

### L3 -- The math

Acceptance probability for token i:

```
P(accept_i) = min(1, q_i / p_i)

where q_i = target model P(token_i | context, tokens_{1..i-1})
      p_i = draft model P(token_i | context, tokens_{1..i-1})
```

When the target accepts all K drafts: E[output] = K + 1 (K from drafts + 1 bonus target sample).

The correction token when draft i is rejected: sample from max(0, q - p) / Z where Z is the normalization. This ensures the combined output is identically distributed to the target.

Overall speedup ratio vs naive decode:

```
speedup = E[tokens per target call]
        = sum_{k=1}^{K+1} k * alpha^{k-1} * (1 - alpha) + (K+1) * alpha^K
        = (1 - alpha^{K+1}) / (1 - alpha)    (geometric series)
```

In practice: alpha is context-dependent and unknown; estimate empirically. For coding tasks with a strong draft model, alpha > 0.85 is achievable.

### L4 -- Research context & history

Speculative decoding was simultaneously proposed by Chen et al. (2023, Google DeepMind) and Leviathan et al. (2023, Google Brain) in the same week. Both independently derived the same rejection-sampling formulation.

The theoretical result that speculative sampling produces the *exact* target distribution (not an approximation) was key to adoption -- it allows dropping in speculative decoding as a transparent speedup.

Medusa (Cai et al., 2024) eliminated the separate draft model requirement, making speculative decoding practical for single-GPU deployments. vLLM, SGLang, and TGI all support speculative decoding natively.

Production numbers: Google reports 2x speedup on long-form generation with a 7B draft + 70B target. Anthropic has reported using speculative decoding in Claude API serving.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def speculative_step(draft_probs, target_probs, rng):
    """
    Standard speculative decoding acceptance pass.
    Returns: number of accepted tokens (including the correction token).
    """
    K = len(draft_probs)
    accepted = 0
    for i in range(K):
        q = float(target_probs[i])
        p = float(draft_probs[i])
        acc_prob = min(1.0, q / (p + 1e-9))
        if float(rng.uniform()) < acc_prob:
            accepted += 1
        else:
            break
    return accepted + 1  # +1 for correction/bonus token

N_STEPS = 500
K_DRAFT = 4

print("=== Speculative decoding: acceptance rate and speedup ===")
print()
print("K (draft tokens) = %d" % K_DRAFT)
print("Steps simulated  = %d" % N_STEPS)
print()
print("%-20s  %-12s  %-14s  %-12s" % (
    "Scenario", "Accept rate", "Tokens/target", "Speedup"))
print("-" * 62)

scenarios = [
    ("High agreement",   0.92),
    ("Good draft",       0.80),
    ("Moderate draft",   0.65),
    ("Weak draft",       0.50),
    ("Poor draft",       0.30),
]

for name, alpha in scenarios:
    total = 0
    for _ in range(N_STEPS):
        # Simulate per-token acceptance probabilities from beta distribution
        acc = rng.beta(alpha * 10, (1 - alpha) * 10, K_DRAFT)
        # draft prob fixed; target prob determined by acceptance ratio
        p_draft  = np.full(K_DRAFT, 0.3)
        p_target = np.clip(p_draft * acc, 0, 1.0)
        n = speculative_step(p_draft, p_target, rng)
        total += n
    avg = total / N_STEPS
    print("%-20s  %-12.2f  %-14.2f  %-12.2fx" % (name, alpha, avg, avg))

print()
print("=== Theoretical E[tokens/call] = (1 - alpha^(K+1)) / (1 - alpha) ===")
print()
print("%-8s" % "alpha", end="")
for K in [1, 2, 4, 8]:
    print("  K=%-5d" % K, end="")
print()
print("-" * 44)
for alpha in [0.30, 0.50, 0.65, 0.80, 0.90, 0.95]:
    print("%-8.2f" % alpha, end="")
    for K in [1, 2, 4, 8]:
        if alpha < 1.0:
            ev = (1 - alpha**(K+1)) / (1 - alpha)
        else:
            ev = K + 1
        print("  %-7.2f" % ev, end="")
    print()

print()
print("=== Medusa vs separate draft model ===")
print()
medusa_rows = [
    ("Small 7B draft + 70B target", 3, 0.85, "K=4, alpha~0.85"),
    ("Medusa heads (3 heads)",       3, 0.75, "heads on 70B, no separate model"),
    ("Lookahead (n-gram cache)",     4, 0.60, "no draft model, n-gram lookup"),
    ("Naive decode (baseline)",      1, 1.00, "1 token per target call"),
]
print("%-32s  %-6s  %-6s  %-12s  %-8s" % (
    "Method", "K", "alpha", "Tokens/call", "Notes"))
print("-" * 72)
for method, K, alpha, notes in medusa_rows:
    if alpha < 1.0:
        ev = (1 - alpha**(K+1)) / (1 - alpha)
    else:
        ev = 1.0
    print("%-32s  %-6d  %-6.2f  %-12.2f  %s" % (method, K, alpha, ev, notes))
```

### Common Misconceptions

**"Speculative decoding changes what the model outputs."** Mathematically proven not to -- the rejection-sampling scheme produces an *exact* sample from the target distribution. Quality is identical to running the target model alone.

**"You need a purpose-built small model."** Medusa uses draft heads on the same model. Some setups use earlier layers of the same model (self-speculative decoding). A separate draft model is one option, not a requirement.

**"Speculative decoding always speeds things up."** If the draft model is poor (alpha < ~0.3) or the overhead of running draft + target exceeds savings, it can be slower. The break-even depends on the size ratio and acceptance rate.

### Papers

- Leviathan et al. (2023) -- "Fast Inference from Transformers via Speculative Decoding." Google Brain; one of two simultaneous papers.
- Chen et al. (2023) -- "Accelerating Large Language Model Decoding with Speculative Sampling." Google DeepMind; the companion paper.
- Cai et al. (2024) -- "Medusa: Simple LLM Inference Acceleration Framework with Multiple Decoding Heads."
- Fu et al. (2024) -- "Break the Sequential Dependency of LLM Inference Using Lookahead Decoding."

### Study materials

- Leviathan et al. Appendix A -- proof that speculative sampling = exact target distribution
- vLLM speculative decoding guide -- how to configure it in production
- Medusa GitHub repo -- includes fine-tuning scripts for adding draft heads

### Read-next

- 7.5 Serving systems -- vLLM and SGLang support speculative decoding natively
- 7.9 Latency vs throughput -- speculative decoding trades target model calls for draft model calls
- 4.9 Autoregressive generation -- the decode loop speculative decoding sits inside

---

## 7.7 Inference Parameters

### L1 -- Five-minute intuition

When you call an LLM API, the parameters that control generation are largely not about the model itself -- they're about how the decoding loop runs. `max_tokens` caps the output length. Stop sequences terminate generation early. `temperature`, `top_p`, `top_k` reshape the probability distribution. Logprobs let you see the raw token probabilities. Understanding these parameters is the difference between reliable structured output and frustrating unpredictability.

### L2 -- Engineer's mental model

**`max_tokens` vs `max_completion_tokens`:** both cap how many tokens the model generates. The split came with reasoning models: OpenAI deprecated `max_tokens` in favor of `max_completion_tokens`, which counts reasoning tokens as well as the visible response, and its o-series models reject `max_tokens`. Other APIs kept the `max_tokens` name, and what it covers depends on the provider: thinking included on DeepSeek and Anthropic, but only the answer for many thinking models on Alibaba's DashScope, so check the docs. Where thinking counts against the cap, a limit that is too low on a reasoning model gets spent on thinking and leaves a cut-off -- or completely empty -- response.

**Stop sequences:** a list of strings; the model stops when it outputs any of them (the matched stop string is not included in the output). Used to: terminate at `"\n"` for single-line completions, terminate at `"<|end|>"` for structured templates, or signal turn-end in multi-turn simulations.

**Seed:** for reproducible outputs. With the same seed, temperature, and parameters, the model should produce identical output. In practice: not guaranteed if using quantized models or running on different hardware due to floating-point nondeterminism.

**Logprobs:** the API returns `log P(token | context)` for each generated token, and optionally for the top-k alternatives. Use cases: computing sequence probability, detecting hallucination (low-confidence tokens), calibration measurement, training classifiers on model uncertainty.

**Echo (legacy OpenAI param):** returns logprobs for prompt tokens too, not just completion tokens. Useful for computing prompt perplexity.

**n and best_of:** generate `n` independent completions per call. With `best_of > n` (OpenAI's legacy Completions endpoint), the server generates `best_of` candidates and returns the `n` with the highest log-probability per token. Effectively best-of-n sampling at the API level (see 6.9).

**Logit bias:** directly adjust logits for specific token IDs before sampling. Used to: prevent the model from generating specific tokens (`-100` bias = prohibit), increase the probability of specific tokens, steer generation toward or away from a vocabulary subset.

### L3 -- The math

Logprob for a sequence (x_1, ..., x_T) given a prompt p:

```
log P(x_1, ..., x_T | p) = sum_{t=1}^T log P(x_t | p, x_1, ..., x_{t-1})
```

Each term is the logprob returned by the API for that token. Summing them gives the sequence log-probability.

Perplexity of a sequence under the model:

```
PPL = exp(-1/T * sum_{t=1}^T log P(x_t | context))
```

Logit bias modifies logits before softmax:

```
z_i' = z_i + bias_i
```

Setting bias_i = -inf (or -100 in practice) effectively masks token i.

**Temperature rescaling of logprobs:** if the model uses temperature T in sampling, the logprobs returned by the API are typically the raw (unscaled) log-probabilities, not the temperature-scaled ones. This is an important detail: the returned logprob is `log P(x_i)` from the softmax over unscaled logits, even though sampling used scaled logits.

### L4 -- Research context & history

These parameters have been stable since the GPT-3 API (2020). The main addition over time has been logprobs (always available), logit_bias (GPT-3), and the splitting of `max_tokens`/`max_completion_tokens` for reasoning models (o1, late 2024).

The `n` and `best_of` parameters connect to beam search and best-of-n reranking research -- picking the best of many sampled completions with a trained verifier was shown to improve quality at the cost of compute (Cobbe et al., 2021 on GSM8K).

Seed reproducibility remains a known limitation of GPU-based inference: different hardware, batch configurations, and quantization levels can produce different outputs even with the same seed.

### L5 -- Runnable Python

```python
import numpy as np
import math

def softmax(x):
    x = np.array(x, dtype=float); x -= x.max()
    e = np.exp(x); return e / e.sum()

vocab    = ["The", "A", "cat", "sat", "on", "mat", "END", "dog", "ran",
            "away", "slowly", "quickly", ".", ",", "!", "big", "small", "red"]
logits_0 = [0.5, 0.3, 2.8, 1.9, 1.4, 2.2, -1.0, 1.1, 0.8, 0.4,
             0.6, 0.9, 1.5, 0.2, 0.1, 0.7, 0.3, 0.4]

print("=== Logprobs ===")
print()
probs   = softmax(logits_0)
logprobs = np.log(probs + 1e-12)

top5 = np.argsort(probs)[-5:][::-1]
print("Top-5 tokens at current position:")
print("%-10s  %-8s  %-10s  %-10s" % ("Token", "Logit", "Prob", "Logprob"))
print("-" * 42)
for i in top5:
    print("%-10s  %-8.3f  %-10.4f  %-10.4f" % (
        vocab[i], float(logits_0[i]), float(probs[i]), float(logprobs[i])))

print()
print("=== Sequence log-probability ===")
print()
# Simulate a 5-token sequence
seq = ["The", "cat", "sat", "on", "mat"]
seq_logprob = sum(float(logprobs[vocab.index(t)]) for t in seq)
seq_ppl = math.exp(-seq_logprob / len(seq))
print("Sequence: '%s'" % " ".join(seq))
print("Sum logprob: %.4f" % seq_logprob)
print("Sequence ppl: %.2f  (exp(-logprob/T))" % seq_ppl)
print("(Lower ppl = model assigns higher probability to this sequence)")

print()
print("=== Logit bias: token suppression and promotion ===")
print()
logit_bias = {vocab.index("cat"): -100.0, vocab.index("END"): -100.0,
              vocab.index("mat"): 3.0}
biased_logits = np.array(logits_0, dtype=float)
for tok_id, bias in logit_bias.items():
    biased_logits[tok_id] += bias

p_orig   = softmax(logits_0)
p_biased = softmax(biased_logits)

print("Logit bias: cat=-100 (suppress), END=-100 (suppress), mat=+3 (promote)")
print()
print("%-10s  %-10s  %-10s" % ("Token", "p(orig)", "p(biased)"))
print("-" * 32)
for i in np.argsort(p_orig)[-6:][::-1]:
    print("%-10s  %-10.4f  %-10.4f" % (vocab[i], float(p_orig[i]), float(p_biased[i])))

print()
print("=== Stop sequences ===")
print()
rng = np.random.default_rng(30)
stop_tokens = {"END", "."}
stop_ids = {vocab.index(s) for s in stop_tokens if s in vocab}

def sample(logits, T=0.9, rng=rng):
    p = softmax(np.array(logits)/T)
    return int(rng.choice(len(vocab), p=p))

print("Generating (max_tokens=12, stop=['END', '.']):")
generated = []
for step in range(12):
    tok_id = sample(logits_0)
    tok = vocab[tok_id]
    if tok_id in stop_ids:   # enough here: each stop string is exactly one toy token
        print("  step %2d: '%s'  <- stop sequence (left out of the output)" % (step+1, tok))
        break
    generated.append(tok)
    print("  step %2d: '%s'" % (step+1, tok))
print()
print("Output: '%s'" % " ".join(generated))

print()
print("=== max_tokens vs max_completion_tokens (reasoning models) ===")
print()
rows = [
    ("Standard LLM",        "max_tokens=500",             500,  0,    500),
    ("Reasoning (starved)", "max_completion_tokens=500",  500,  500,  0),
    ("Reasoning (cut off)", "max_completion_tokens=1700", 1700, 1500, 200),
    ("Reasoning (roomy)",   "max_completion_tokens=2500", 2500, 1500, 500),
]
print("%-22s  %-28s  %-6s  %-10s  %-12s" % (
    "Setup", "Param", "Cap", "Thinking", "Visible out"))
print("-" * 86)
for name, param, cap, think, vis in rows:
    print("%-22s  %-28s  %-6d  %-10d  %-12d" % (name, param, cap, think, vis))
print()
print("Key: thinking and visible tokens share one cap (thinking + visible <= cap).")
print("max_completion_tokens is not a visible-only limit, so leave room for both.")
```

### Common Misconceptions

**"Temperature 0 = deterministic output."** Nearly, but not exactly -- floating-point argmax can be nondeterministic across hardware runs. Use `seed` alongside T=0 for reproducibility.

**"Logprobs are the actual sampling probabilities."** They're usually computed on unscaled logits, not the temperature-scaled ones used for sampling. The returned logprob tells you `log P(token)` from the base distribution, not from the modified sampling distribution.

**"stop sequences stop at the end of a full word."** No -- a stop string is a substring match on the generated text, so `"END"` also fires inside `"APPEND"`. Engines such as vLLM check the accumulated decoded text, so a stop string split across two tokens still triggers; only a matcher that compares one token at a time misses it. Test stop sequences with your actual serving stack.

### Papers

- Brown et al. (2020) -- "Language Models are Few-Shot Learners." GPT-3 paper; the first model served through OpenAI's API, where parameters like these became familiar.
- Cobbe et al. (2021) -- "Training Verifiers to Solve Math Word Problems." Best-of-n sampling with a verifier; showed `n` parameter usage for quality improvement.

### Study materials

- OpenAI API reference -- canonical parameter documentation
- Anthropic API reference -- comparison of `max_tokens` behavior for extended thinking
- tiktoken docs -- understanding tokenizer behavior for stop sequence matching

### Read-next

- 7.1 Decoding strategies -- temperature, top-k, top-p covered in detail there
- 7.2 Constrained decoding -- logit bias is a simple version of full token masking
- 5.1 Pretraining objective -- logprobs connect to cross-entropy loss (same quantity)
- 6.10 Reasoning & RLVR -- why `max_completion_tokens` vs `max_tokens` split was needed

---

## 7.8 Long-Context Inference

### L1 -- Five-minute intuition

RoPE (rotary position encoding) works by rotating query and key vectors by an angle proportional to position. When you train on sequences up to 4096 tokens, the model learns what rotations mean. Ask it to handle position 50000 -- a rotation angle it never saw during training -- and attention scores become garbage. The solutions (NTK-aware scaling, YaRN) fix this by changing the rotation frequencies so that the trained model's learned angles still map to meaningful positions even at longer sequences.

### L2 -- Engineer's mental model

**Why RoPE extrapolates poorly:** RoPE uses frequencies theta_d = base^(-2d/D). High-frequency dimensions (small d) wrap around many times within the training length. At position N_train + 1, high-frequency angles are completely out of distribution. Low-frequency dimensions (large d) barely rotate within training length; they extrapolate better but carry little positional information.

**Linear position interpolation (PI):** rescale all positions by T_train / T_extend. Position 32000 in an 8x extended model becomes 32000 * (4096/32768) = 4096 in the original scale. Problem: compresses high-frequency dimensions, losing resolution. Requires fine-tuning (usually 1000 steps) to recover.

**NTK-aware scaling (Bloc97, 2023):** increase the base of RoPE exponentially: `base_new = base * scale^(D/(D-2))`. This shifts all frequencies together -- high-frequency dims slow down (can now handle longer distances), low-frequency dims also slow but are barely affected. The key: it works *without* fine-tuning, unlike linear PI.

**YaRN (Peng et al., 2023):** combines NTK base scaling with a ramp function that applies interpolation only to the frequency bands that need it (not the ones that already extrapolate well) and an attention temperature correction (1/sqrt(scale)) to prevent attention entropy collapse at long distances. Best inference-time quality without fine-tuning; with fine-tuning, state-of-the-art.

**Ring attention (Liu et al., 2023):** for contexts longer than any single GPU can hold. Sequence is split across GPUs; each GPU processes its share of query positions but rotates K/V from all other GPUs through a ring communication pattern. Enables million-token contexts with linear GPU scaling.

**"Lost in the middle" (Liu et al., 2023):** even with positionally extended models, retrieval accuracy is U-shaped -- highest at the beginning and end of context, worst in the middle. Comes from the model's prior on position: training documents tend to have key facts at start/end.

### L3 -- The math

RoPE rotation for position p, dimension d:

```
R(p, d) = [[cos(p * theta_d), -sin(p * theta_d)],
            [sin(p * theta_d),  cos(p * theta_d)]]

theta_d = base^(-2d/D)
```

NTK-aware base: to make all dimensions stay within the trained regime at scale S:

```
base_new = base * S^(D/(D-2))
```

YaRN attention scale: prevent entropy collapse when RoPE angles are extended:

```
attention_logits /= sqrt(scale)
```

where `scale = T_extend / T_train`.

Position interpolation: position p maps to `p * (T_train / T_extend)` before applying RoPE.

Effective frequency for dimension d under NTK scaling:

```
theta_d_new = base_new^(-2d/D) = base^(-2d/D) * S^(-2d/(D-2)) * (some correction)
```

The key property: theta_d_new ensures that within T_extend tokens, no dimension exceeds its trained angular range.

### L4 -- Research context & history

RoPE extrapolation failure was a major limitation until mid-2023. Models with 4096 training length performed catastrophically beyond that.

The ALiBi position bias (Press et al., 2022) explicitly designed for length generalization, but RoPE models dominated in quality.

NTK-aware interpolation emerged from a Reddit post by user "bloc97" in June 2023 -- remarkably, a community discovery before academic publication, later formalized and cited widely.

YaRN (Peng et al., 2023) provided the most rigorous analysis, introducing the ramp function for per-dimension interpolation and the attention temperature correction. It became the reference method.

LongRoPE (Ding et al., 2024) applied evolutionary search to find optimal per-dimension scaling factors, further improving long-context quality.

Llama 3.1 (Meta, 2024) uses a variant of YaRN to extend 8K base to 128K context.

Ring attention (Liu et al., 2023) addressed the memory bottleneck for truly extreme contexts. Gemini 1.5 (Google, 2024) demonstrated 1M token context using these techniques.

### L5 -- Runnable Python

```python
import numpy as np
import math

def rope_similarity(pos1, pos2, n_dims=64, base=10000.0):
    """RoPE cosine similarity between two positions."""
    total = 0.0
    for d in range(0, n_dims, 2):
        theta = base ** (-float(d) / n_dims)
        total += math.cos((pos1 - pos2) * theta)
    return total / (n_dims // 2)

def ntk_base(base=10000.0, scale=8.0, n_dims=64):
    """NTK-aware base scaling: base_new = base * scale^(D/(D-2))."""
    return base * (scale ** (n_dims / (n_dims - 2.0)))

def yarn_attn_scale(scale_factor):
    """YaRN attention logit temperature correction."""
    return 1.0 / math.sqrt(scale_factor)

N_DIMS     = 64
T_TRAIN    = 4096
SCALE      = 8      # 8x extension: T_extend = 32768
T_EXTEND   = T_TRAIN * SCALE
BASE_STD   = 10_000.0
BASE_ROPE8 = 500_000.0  # larger base (rope_theta=500k, used in e.g. Llama 3)
BASE_NTK   = ntk_aware = ntk_base(BASE_STD, SCALE, N_DIMS)

print("=== RoPE position similarity at different bases ===")
print()
print("Training length: %d  |  Extended length: %d  |  Scale: %dx" % (
    T_TRAIN, T_EXTEND, SCALE))
print()

distances = [0, 1, 50, 200, 500, 1000, 2000, 4096, 8192, 16384, 32768]
configs = [
    ("std (base=10k)", BASE_STD),
    ("rope_theta=500k", BASE_ROPE8),
    ("NTK 8x",          BASE_NTK),
]

header = "%-14s" % "Distance"
for name, _ in configs:
    header += "  %-18s" % name
print(header)
print("-" * (14 + 20 * len(configs)))

for dist in distances:
    row = "%-14d" % dist
    for name, base in configs:
        sim = rope_similarity(0, dist, N_DIMS, base)
        row += "  %-18.4f" % sim
    print(row)

print()
print("Training cutoff: sim drops sharply past pos ~%d for std base" % T_TRAIN)
print("NTK base %.0f: maintains meaningful similarity past %d" % (BASE_NTK, T_EXTEND))

print()
print("=== Linear position interpolation vs NTK ===")
print()
print("%-16s  %-14s  %-14s  %-10s" % (
    "Raw position", "PI position", "In train range?", "Sim (NTK)"))
print("-" * 58)
for raw in [0, 1000, 4096, 8192, 16384, 32768]:
    pi_pos  = raw / SCALE        # linear PI
    in_range = pi_pos <= T_TRAIN
    sim_ntk = rope_similarity(0, raw, N_DIMS, BASE_NTK)
    in_str = "YES" if in_range else "NO"
    print("%-16d  %-14.1f  %-14s  %-10.4f" % (raw, pi_pos, in_str, sim_ntk))

print()
print("=== YaRN attention scaling ===")
print()
print("YaRN: NTK base + attention temperature 1/sqrt(scale_factor)")
print()
print("%-12s  %-18s  %-16s  %-14s" % (
    "Scale (S)", "NTK base", "Attn scale", "Description"))
print("-" * 64)
for S in [1, 2, 4, 8, 16, 32]:
    ntk_b  = ntk_base(BASE_STD, float(S), N_DIMS)
    a_scale = yarn_attn_scale(float(S))
    desc = {1: "no extension", 2: "2x (8k)", 4: "4x (16k)",
            8: "8x (32k)", 16: "16x (64k)", 32: "32x (128k)"}.get(S, "")
    print("%-12dx  %-18.0f  %-16.4f  %s" % (S, ntk_b, a_scale, desc))

print()
print("=== Lost in the middle: position-based retrieval accuracy ===")
print()
np.random.seed(42)
ctx_len = 20  # 20 documents in context
# U-shaped accuracy: high at edges, low in middle
positions = np.arange(ctx_len)
# U-shape: high at 0 and ctx_len-1, low around ctx_len//2
u_shape = 0.95 - 0.40 * np.sin(np.pi * positions / (ctx_len - 1))
# Add noise
acc = u_shape + np.random.normal(0, 0.03, ctx_len)
acc = np.clip(acc, 0.4, 1.0)

print("Simulated retrieval accuracy by document position (20-doc context):")
print("(Real pattern: Liu et al. 2023, 'Lost in the Middle')")
print()
print("%-10s  %-10s  %s" % ("Position", "Accuracy", "Bar"))
print("-" * 50)
for i, a in enumerate(acc):
    bar = "#" * int(a * 30)
    edge = " <- start" if i == 0 else (" <- end" if i == ctx_len-1 else "")
    print("%-10d  %-10.3f  %s%s" % (i, a, bar, edge))
print()
start_end_avg = (float(acc[0]) + float(acc[-1])) / 2
middle_avg = float(acc[ctx_len//4 : 3*ctx_len//4].mean())
print("Avg accuracy (start+end): %.3f" % start_end_avg)
print("Avg accuracy (middle):    %.3f" % middle_avg)
print("Middle penalty: %.1f%%" % (100 * (start_end_avg - middle_avg)))
```

### Common Misconceptions

**"A model with 128k context window uses all 128k equally."** No. The lost-in-the-middle phenomenon means retrieval accuracy drops sharply for content in the middle of context. Long context != uniform attention to long context.

**"NTK-aware scaling requires fine-tuning."** That's linear PI. NTK scaling works inference-time without any fine-tuning, though additional fine-tuning (a few hundred steps) improves it further.

**"Larger base = better long-context."** Only up to a point. Setting base=1e9 for 4k context training makes the model ignore nearby positions (all angles are tiny). Base must be matched to the target context length.

### Papers

- Su et al. (2021) -- "RoFormer: Enhanced Transformer with Rotary Position Embedding." The original RoPE paper.
- Press et al. (2022) -- "Train Short, Test Long: ALiBi." Alternative to RoPE designed for length generalization.
- Chen et al. (2023) -- "Extending Context Window of Large Language Models via Positional Interpolation." Linear PI; the first systematic study.
- Peng et al. (2023) -- "YaRN: Efficient Context Window Extension of Large Language Models."
- Liu et al. (2023) -- "Lost in the Middle: How Language Models Use Long Contexts."

### Study materials

- Bloc97's Reddit post "NTK-Aware Scaled RoPE" -- the original community discovery
- YaRN paper Appendix -- per-dimension ramp function derivation
- LlamaIndex long-context retrieval benchmarks -- real lost-in-middle numbers

### Read-next

- 4.3 Positional encoding -- RoPE's rotation mechanism explained
- 7.3 The KV cache -- longer context = proportionally larger cache
- 7.4 Attention kernels -- FlashAttention is required for long-context inference
- 6.12 Long-context alignment -- training-side complements to inference-side scaling

---

## 7.9 Latency vs Throughput

### L1 -- Five-minute intuition

LLM serving has two orthogonal goals: respond quickly to each user (low latency) and serve as many users as possible (high throughput). They directly conflict. Batching requests together maximizes throughput because model weights get loaded once and amortized across many sequences -- but batching delays the start of processing, increasing latency. Every serving decision is a point on the Pareto frontier between these two objectives.

### L2 -- Engineer's mental model

**Two phases, two bottlenecks:**
- *Prefill* (prompt processing): compute-bound. Run entire prompt in parallel. Faster with more compute, bigger batches. Time scales with prompt length.
- *Decode* (token generation): memory-bandwidth-bound. Each step loads all model weights + KV cache from HBM. GPU waits on memory, not computation.

**TTFT (time-to-first-token):** latency until the first output token arrives. Driven by prefill compute. Increases with prompt length and batch size (more total tokens in flight). Users perceive TTFT as "the model started responding."

**TPS / ITL (tokens per second / inter-token latency):** decode speed. Each step loads weights from HBM. With batch size B: `TPS = B / (weights_bytes / HBM_bandwidth)`. TPS scales linearly with batch size -- bigger batches amortize the weight load. ITL (per-user) stays roughly constant up to the batch-size where GPU becomes compute-saturated.

**The key tradeoff:** increasing batch size
- Increases TPS (good for throughput)
- Increases TTFT (bad for latency -- requests queue waiting for batch to fill)
- Increases total VRAM for KV cache (limits maximum batch size)

**Quantization effects:** int4 weights are 4x smaller than fp16. 4x less HBM bandwidth for weight loads → 4x faster decode → 4x higher max batch size at same latency. TTFT improves less (prefill is compute-bound, not BW-bound at large N).

**SLO-based serving:** production systems target SLOs (service-level objectives) like TTFT < 500ms, ITL < 50ms. The optimizer maximizes batch size subject to these constraints.

### L3 -- The math

Decode step time (memory-bandwidth-bound model):

```
t_step = (W * b_w + KV * b_kv) / BW_hbm
where:
  W    = model weight bytes
  b_w  = bytes per weight element (1 for int8, 0.5 for int4)
  KV   = KV cache bytes for current batch
  b_kv = bytes per KV element
  BW_hbm = HBM bandwidth
```

Tokens per second for batch size B:

```
TPS = B / t_step   (B tokens generated per step)
```

Roofline: compute-bound when:

```
B * 2 * N_params > N_params * b_w * (BW_hbm / peak_flops)
=> B > b_w * BW_hbm / (2 * peak_flops)
```

For A100: BW=2000 GB/s, peak=312 TFLOPS, bf16 (b_w=2):
`B > 2 * 2000e9 / (2 * 312e12) = 0.0064` -- nearly always memory-bound at any batch size.

**Bandwidth utilization (MFU for decode):**

```
MFU_decode = TPS * 2 * N_params / peak_flops
```

Typically 10--30% for decode (vs 40--60% for training), primarily because decode is inherently memory-bound.

### L4 -- Research context & history

The latency-throughput tradeoff in LLM serving was first rigorously analyzed by the Orca paper (2022) and deepened by vLLM (2023). Production frameworks now expose explicit knobs for this tradeoff.

FlashAttention-3 and quantized attention (FP8 KV cache) have pushed the frontier -- H100 systems can now serve 70B models at 3000+ TPS at batch 128 while maintaining <200ms TTFT for 512-token prompts.

The emergence of reasoning models (o1, R1) changed the latency landscape: very long thinking chains (1000--10000 tokens of internal reasoning) push TTFT to 10s+ seconds. This has driven separate optimization tracks for "fast" vs "deep" queries.

Disaggregated prefill-decode serving (TritonInfer, Mooncake) separates prefill and decode onto different GPU pools, allowing each to be optimized independently. A dedicated prefill GPU handles long prompts; dedicated decode GPUs handle token generation.

### L5 -- Runnable Python

```python
import numpy as np

# Hardware: A100 80GB
PEAK_FLOPS_BF16 = 312e12   # FLOPS for bf16 matmul
HBM_BW          = 2000e9   # bytes/s HBM bandwidth

# Model params
N_PARAMS   = 7e9
N_LAYERS   = 32
N_KV_HEADS = 8
D_HEAD     = 128

# Dtype scenarios
DTYPES = {
    "bf16 (2B)":  2,
    "int8 (1B)":  1,
    "int4 (0.5B)": 0.5,
}

def weight_bytes(n_params, bytes_per_param):
    return n_params * bytes_per_param

def kv_bytes_per_token(n_layers, n_kv_heads, d_head, bytes_per_elem=2):
    return 2 * n_layers * n_kv_heads * d_head * bytes_per_elem

def decode_step_time(batch_size, prompt_len, n_params, n_layers, n_kv_heads, d_head,
                     w_bytes, kv_bytes_elem=2):
    w  = weight_bytes(n_params, w_bytes)
    kv = kv_bytes_per_token(n_layers, n_kv_heads, d_head, kv_bytes_elem)
    kv_total = kv * prompt_len * batch_size
    return (w + kv_total) / HBM_BW  # seconds

def prefill_time(prompt_len, batch_size, n_params):
    flops = 2 * prompt_len * batch_size * n_params
    return flops / PEAK_FLOPS_BF16

print("=== 7B model (A100 80GB): latency vs throughput ===")
print()
print("Prompt: 512 tokens | Output: 256 tokens")
print()
PROMPT_LEN = 512
OUT_LEN    = 256

print("%-12s  %-12s  %-12s  %-12s  %-14s" % (
    "Batch", "TTFT (ms)", "Decode TPS", "Total (s)", "Req/s"))
print("-" * 66)
for bs in [1, 2, 4, 8, 16, 32, 64]:
    ttft   = prefill_time(PROMPT_LEN, bs, N_PARAMS) * 1000
    t_step = decode_step_time(bs, PROMPT_LEN, N_PARAMS, N_LAYERS,
                               N_KV_HEADS, D_HEAD, w_bytes=2)
    tps    = bs / t_step
    total  = prefill_time(PROMPT_LEN, bs, N_PARAMS) + OUT_LEN * t_step
    req_s  = bs / total
    print("%-12d  %-12.1f  %-12.0f  %-12.3f  %-14.2f" % (
        bs, ttft, tps, total, req_s))

print()
print("=== Quantization effect on decode ===")
print()
print("Batch=16, prompt=512, output=256 tokens")
print()
print("%-16s  %-12s  %-12s  %-12s  %-12s" % (
    "Dtype", "Weight GB", "Decode TPS", "TTFT (ms)", "Total (s)"))
print("-" * 68)
bs = 16
for name, bpp in DTYPES.items():
    w_gb   = N_PARAMS * bpp / (1024**3)
    t_step = decode_step_time(bs, PROMPT_LEN, N_PARAMS, N_LAYERS,
                               N_KV_HEADS, D_HEAD, w_bytes=bpp)
    tps    = bs / t_step
    ttft   = prefill_time(PROMPT_LEN, bs, N_PARAMS) * 1000
    total  = prefill_time(PROMPT_LEN, bs, N_PARAMS) + OUT_LEN * t_step
    print("%-16s  %-12.1f  %-12.0f  %-12.1f  %-12.3f" % (
        name, w_gb, tps, ttft, total))

print()
print("Decode TPS scales linearly with quantization (4x weight compression = 4x TPS).")
print("TTFT is compute-bound (prefill), so quantization helps TTFT less.")

print()
print("=== Reasoning model impact: long thinking chains ===")
print()
print("Model: 70B (TPS ~80 at bs=8, bf16)")
TPS_70B = 80  # illustrative
reasoning_lens = [0, 500, 1000, 2000, 5000, 10000]
print("%-14s  %-14s  %-14s" % ("Thinking toks", "Total wait (s)", "Vs no thinking"))
print("-" * 46)
base_wait = 256 / TPS_70B
for think_len in reasoning_lens:
    total_out  = think_len + 256  # thinking + visible output
    total_wait = total_out / TPS_70B
    ratio = total_wait / base_wait
    print("%-14d  %-14.1f  %-14.1fx" % (think_len, total_wait, ratio))

print()
print("Long reasoning chains multiply effective latency by 10-50x.")
print("Disaggregated prefill-decode separates fast queries from deep reasoners.")
```

### Common Misconceptions

**"Throughput and latency can both be optimized simultaneously."** They can't at a fixed hardware budget. Better hardware shifts the Pareto frontier but doesn't eliminate the tradeoff. Every increase in batch size for throughput comes at a latency cost.

**"TPS is the right metric for user experience."** TTFT and ITL (inter-token latency) are what users experience, not aggregate TPS. A system with high batch-level TPS but long queuing time has terrible perceived latency.

**"Quantization always makes inference faster."** Quantization reduces weight sizes, speeding up memory-bandwidth-bound decode. But for short prompts with small batches, if prefill is the bottleneck (compute-bound), quantization helps less. And int4 quantization adds dequantization overhead that can bottleneck compute.

### Papers

- Yu et al. (2022) -- "Orca: A Distributed Serving System for Transformer-Based Generative Models." Latency-throughput analysis of LLM serving; introduced continuous batching.
- Kwon et al. (2023) -- "Efficient Memory Management for Large Language Model Serving with PagedAttention." KV cache management to increase max batch size.
- Patel et al. (2023) -- "Splitwise: Efficient Generative LLM Inference Using Phase Splitting." Disaggregated prefill/decode.

### Study materials

- "LLM inference speed of thought" by Finbarr Timbers -- roofline model for LLM decode
- Anthropic "Claude API latency" docs -- real TTFT and ITL numbers for production
- Anyscale LLM benchmarks -- measured latency-throughput curves for popular models

### Read-next

- 7.3 The KV cache -- the main resource constraint on batch size
- 7.5 Serving systems -- systems built to optimize this tradeoff
- 8.1 Quantization -- the single biggest lever for improving decode throughput
- 7.6 Speculative decoding -- an orthogonal win on the latency axis

---

*Part 7 complete. 9 nodes (7.1-7.9) covering decoding strategies, constrained generation, the KV cache, FlashAttention kernels, serving systems, speculative decoding, inference parameters, long-context extension, and the latency-throughput tradeoff. -- AI Atlas*

