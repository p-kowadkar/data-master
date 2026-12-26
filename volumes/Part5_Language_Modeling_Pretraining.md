# Part 5 -- Language Modeling & Pretraining

> Where the transformer meets data at scale. These eight nodes cover the pretraining objective that drives everything, how training corpora are built and filtered, what scaling laws actually say, what "emergence" is and isn't, how to distribute training across hundreds of GPUs, and how to evaluate a base model before fine-tuning begins.
>
> Companion to `Part3_Deep_Learning_Foundations.md` (the DL mechanics behind training), `Part4_Transformer_Architecture.md` (what is being trained), and `Part6_Post_Training.md` (what happens after pretraining). Nodes: 5.1 The Pretraining Objective - 5.2 Pretraining Data - 5.3 Data Mixtures & Curriculum - 5.4 Scaling Laws - 5.5 Emergent Abilities - 5.6 Distributed Training - 5.7 Training Stability - 5.8 Base-Model Evaluation.

---

## 5.1 The Pretraining Objective

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[4.9 Autoregressive Generation]], [[1.4 Information Theory]], [[3.3 Backpropagation]]
**Builds toward:** [[5.4 Scaling Laws]], [[5.8 Base-Model Evaluation]], [[6.1 The Base-to-Assistant Gap]]

---

### L1

Training a language model requires a task. That task is predicting the next token.

Given the sequence "The cat sat on", predict what comes next. The model produces a probability distribution over its entire vocabulary -- every token gets a score. The training signal is: how much probability did you assign to the word that actually came next ("the", in this case)? If you assigned it high probability, the loss is low. If you assigned it low probability, the loss is high, and the model's parameters get nudged to assign it higher probability next time.

This is called **causal language modeling** (CLM) or the **next-token prediction** objective, and it's remarkable for several reasons. First, it requires no labels -- the next token is always right there in the text, so you get an automatic supervision signal for every token in the corpus. Second, to predict the next token well, a model must learn an enormous amount: grammar, facts, reasoning patterns, world models, programming, mathematics. All of this gets crammed into the parameters as a side effect of getting better at the task.

BERT introduced an alternative: **masked language modeling** (MLM), where you randomly hide 15% of tokens and predict the hidden ones. This allows bidirectional context -- the model sees both left and right context -- but can't be used for generation. BERT-style models dominated NLP from 2019-2021; decoder-only causal LM models (GPT family) have since become the dominant paradigm because they generalize naturally to generation tasks.

---

### L2

**Causal language modeling (CLM).** Given a token sequence x₁, x₂, ..., xT, the model is trained to maximize:

    log P(x₁, x₂, ..., xT) = Σ_{t=1}^{T} log P(x_t | x_1, ..., x_{t-1})

Equivalently, minimize the cross-entropy loss:

    L_CLM = -(1/T) Σ_{t=1}^{T} log P(x_t | x_1, ..., x_{t-1})

The model produces logits z_t ∈ ℝᵛ at each position t, then softmax converts these to probabilities. The causal mask ensures position t only sees positions 1, ..., t-1.

In practice: pack many short documents into long sequences, concatenate them, and train on the entire packed sequence. Short documents are separated by a special end-of-sequence token `<|endoftext|>`.

**Masked language modeling (MLM).** Randomly replace 15% of tokens with [MASK], keep 10% as wrong tokens, keep 75% as original (this 80/10/10 split is the BERT recipe). The model predicts the original token at masked positions only. Loss is computed only on masked positions.

**Next-sentence prediction (NSP).** BERT also trained on a binary task: predict whether sentence B follows sentence A. Later work (RoBERTa, 2019) showed NSP was harmful and removed it.

**The MTP variant.** Modern models (Deepseek v3, etc.) predict multiple tokens simultaneously: the model predicts t+1 and t+2 in parallel, using an extra head. This improves data efficiency.

---

### L3

**Why CLM is self-supervised.** The target (next token) is always present in the training data -- no human annotation needed. This is the key insight that enables training on internet-scale corpora: scrape text, tokenize, and the supervision signal is implicit. The objective is called "self-supervised" (not unsupervised) because it creates pseudo-labels from the structure of the data itself.

**The chain rule decomposition.** Any joint probability over a sequence factors exactly as:

    P(x₁,...,xT) = P(x₁) · P(x₂|x₁) · P(x₃|x₁,x₂) · ... · P(xT|x₁,...,xT₋₁)

The CLM objective trains each conditional P(x_t | x₁,...,x_{t-1}) independently (via different positions in the attention matrix). There is no approximation: the chain rule factorization is exact.

**Information-theoretic interpretation.** The CLM loss is the cross-entropy H(P_data, P_model), which decomposes as H(P_data) + D_KL(P_data ‖ P_model). The data entropy H(P_data) is a constant (it's the irreducible randomness in the training data). Minimizing the CLM loss is equivalent to minimizing the KL divergence from P_model to P_data -- the model learns to match the true token distribution.

**What the model must learn.** To minimize next-token prediction loss on diverse internet text, the model must implicitly model: syntactic structure (correct grammar lowers perplexity), factual knowledge (named entities, dates, relationships), long-range coherence (consistent story/argument structure), code semantics (correct syntax and type structure lower perplexity), mathematical reasoning (the next step in a derivation is predictable if you understand the math). None of this is explicitly trained; all of it emerges as instrumental to better next-token prediction.

---

### L4

**The Shannon n-gram era.** Before neural LMs, language modeling used n-gram models: estimate P(w_t | w_{t-1}, ..., w_{t-n+1}) from corpus counts. These work well up to n≈5 but suffer from data sparsity and can't generalize beyond seen n-grams. Shannon (1948, 1951) introduced perplexity as a measure of model quality.

**Neural language models (Bengio et al., 2003).** The first feedforward neural LM: embed words, concatenate n embeddings, pass through MLP, predict next word. Generalized far better than n-grams but was too slow for internet-scale training.

**LSTM language models (Sundermeyer et al., 2012; Melis et al., 2018).** LSTMs replaced MLP windows and could capture longer dependencies. Dominated NLP from ~2015-2018.

**BERT and the MLM era (2019).** Devlin et al.'s BERT used bidirectional transformers with MLM. BERT achieved state-of-the-art on virtually every NLP benchmark and launched a wave of encoder-only models (RoBERTa, ALBERT, ELECTRA). The encoder-only design is best for classification, NER, and tasks where you have the full sequence at inference.

**GPT-2/3 and the CLM revival (2019-2020).** OpenAI showed that causal LMs could do few-shot learning across diverse tasks with no fine-tuning at all -- just by conditioning on a few examples in the prompt. GPT-3 (175B parameters) made few-shot prompting a standard paradigm. Since then, all frontier models (GPT-4, Claude, LLaMA, Gemini) use decoder-only CLM.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

# Causal language model loss from scratch.
# Demonstrates: the CLM objective, causal masking in the loss,
# and the relationship to perplexity.

# Tiny vocabulary: a-z + space + period + BOS
VOCAB = list("abcdefghijklmnopqrstuvwxyz .")
V = len(VOCAB)
tok2i = {c: i for i, c in enumerate(VOCAB)}
i2tok = {i: c for c, i in tok2i.items()}

def tokenize(text):
    return [tok2i.get(c, 0) for c in text.lower() if c in tok2i]

def softmax(logits):
    logits = logits - logits.max(axis=-1, keepdims=True)
    e = np.exp(logits)
    return e / e.sum(axis=-1, keepdims=True)

def clm_loss(logits, targets, ignore_idx=-1):
    """
    logits:  (T, V) -- one logit vector per input position
    targets: (T,)   -- next-token id for each position (shift of inputs by 1)
    ignore_idx: positions with this target are excluded from the loss (e.g. padding)
    Returns: scalar cross-entropy loss
    """
    T = logits.shape[0]
    probs = softmax(logits)                        # (T, V)
    mask = (targets != ignore_idx)                 # (T,) bool
    log_probs = np.log(probs[np.arange(T), targets.clip(0)] + 1e-9)  # (T,)
    return -log_probs[mask].mean()

def perplexity(loss):
    return np.exp(loss)

# ----- Demonstrate CLM loss with simulated logits -----

text_in  = "the cat sat on the mat"
text_tgt = "he cat sat on the mat."   # shifted by 1

x = np.array(tokenize(text_in))
y = np.array(tokenize(text_tgt))

T_min = min(len(x), len(y))
x, y = x[:T_min], y[:T_min]

print("Input sequence:  '%s'" % text_in[:T_min])
print("Target sequence: '%s'" % text_tgt[:T_min])
print("Sequence length: %d tokens\n" % T_min)

# Random logits (untrained model)
logits_random = rng.normal(0, 1, (T_min, V))
loss_random = clm_loss(logits_random, y)
ppl_random = perplexity(loss_random)

# "Perfect" logits: put all probability on the correct token
logits_perfect = np.full((T_min, V), -100.0)
logits_perfect[np.arange(T_min), y] = 100.0
loss_perfect = clm_loss(logits_perfect, y)
ppl_perfect = perplexity(loss_perfect)

# Uniform logits (language prior -- assigns 1/V to each token)
logits_uniform = np.zeros((T_min, V))
loss_uniform = clm_loss(logits_uniform, y)
ppl_uniform = perplexity(loss_uniform)

print("Loss and perplexity at different quality levels:")
print("  %-20s loss=%.4f  ppl=%.1f" % ("Random model:", loss_random, ppl_random))
print("  %-20s loss=%.4f  ppl=%.1f" % ("Uniform prior:", loss_uniform, ppl_uniform))
print("  %-20s loss=%.4f  ppl=%.1f" % ("Perfect model:", loss_perfect, ppl_perfect))
print()
print("Uniform prior ppl = vocab size = %d (confirms: ppl is 'effective vocab size')." % V)
print("A real LLM on English text achieves ppl ~10-30 on clean web text.")
print("A state-of-the-art LLM (Llama 3, GPT-4 class) achieves ppl < 8 on benchmarks.\n")

# ----- MLM vs CLM: loss computation comparison -----
print("=== MLM vs CLM loss comparison ===\n")

T = 12
logits_all = rng.normal(0, 1, (T, V))
targets_all = rng.integers(0, V, T)

# CLM: all positions contribute to loss (after shift)
loss_clm = clm_loss(logits_all, targets_all)

# MLM: only 15% of positions masked (= contribute to loss)
mask_rate = 0.15
n_masked = max(1, int(T * mask_rate))
masked_positions = rng.choice(T, n_masked, replace=False)
targets_mlm = np.full(T, -1)    # -1 = ignore
targets_mlm[masked_positions] = targets_all[masked_positions]

loss_mlm = clm_loss(logits_all, targets_mlm, ignore_idx=-1)

print("Sequence length: %d  |  Masked positions in MLM: %d (%.0f%%)" % (
    T, n_masked, 100 * n_masked / T))
print("CLM loss (all %d positions): %.4f" % (T, loss_clm))
print("MLM loss (%d positions only): %.4f" % (n_masked, loss_mlm))
print()
print("MLM uses ~15% of tokens for loss; CLM uses 100%.")
print("CLM is ~6.7x more data-efficient per sequence at equal loss scale.")
print("This is one reason CLM pretraining at scale outperformed MLM.")
```

---

### Common misconceptions

**"Next-token prediction is a narrow task -- real intelligence requires more."** The opposite is true at scale. Predicting the next token in diverse text requires modeling grammar, facts, long-range coherence, code semantics, and mathematical structure. Every capability an LLM has -- reasoning, instruction following, tool use -- was ultimately learned as instrumental to better next-token prediction on some distribution.

**"Masked LM is more powerful than causal LM because it sees full context."** MLM sees both left and right context during training, but only at ~15% of positions. Causal LM sees the full prefix at every position. At scale, CLM's efficient use of every token dominates MLM's richer but sparse signal. Also, CLM models can be used for generation directly; MLM models cannot.

**"The model is trained to predict one token at a time, so it can only think one step ahead."** The model's internal representations during a forward pass process the full prefix in parallel (all attention heads look at all prior tokens simultaneously). The "one token at a time" is only about the output -- each forward pass produces one token of supervision signal. The computation is fully parallel across all positions.

**"Cross-entropy loss for LMs is in bits, not nats."** Depends on the implementation. Using natural logarithm (log base e) gives loss in nats. Using log base 2 gives bits. Most frameworks use natural log. Perplexity = exp(loss in nats) = 2^(loss in bits) -- same value either way.

**"The CLM objective rewards memorization."** On single training examples, yes. But the training signal averaged across trillions of tokens from diverse sources drives generalization. Any specific sequence is seen at most once or twice; the optimizer must find parameters that predict the distribution, not specific tokens.

---

### Papers

- Shannon, C.E. -- Prediction and Entropy of Printed English. *Bell System Technical Journal*, 30(1):50-64, 1951. Information-theoretic framework for language modeling; perplexity as a measure of model quality. Pre-arXiv.
- Bengio, Y., Ducharme, R., Vincent, P. & Jauvin, C. -- A Neural Probabilistic Language Model. *JMLR*, 3:1137-1155, 2003. First neural LM; the distributed word embedding as a side effect. Pre-arXiv.
- Devlin, J., Chang, M., Lee, K. & Toutanova, K. -- BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding. *NAACL 2019*. arXiv:1810.04805. Introduced MLM and NSP; launched the pretrain-finetune NLP era.
- Brown, T., et al. -- Language Models are Few-Shot Learners. *NeurIPS 2020*. arXiv:2005.14165. GPT-3; showed that CLM at scale enables in-context learning without fine-tuning.
- Liu, Y., et al. -- RoBERTa: A Robustly Optimized BERT Pretraining Approach. arXiv:1907.11692, 2019. Showed NSP hurt BERT and MLM-only with more data/longer training was better.

---

### Study materials

- **Video:** Andrej Karpathy "Let's build GPT from scratch" (YouTube, 2023) -- implements CLM, the attention mechanism, and training loop from scratch. The definitive walkthrough.
- **Book:** Goodfellow et al., *Deep Learning* Ch. 10.2 -- language modeling, n-gram context, recurrent LMs.
- **Blog:** Sebastian Ruder, "NLP's ImageNet Moment Has Arrived" (ruder.io, 2018) -- the context for why pretrain-finetune became the dominant paradigm.

---

### Read next

- [[5.4 Scaling Laws]] -- how the CLM loss scales with model size, data, and compute.
- [[5.8 Base-Model Evaluation]] -- perplexity as the primary metric for CLM quality; what it measures and what it misses.
- [[6.1 The Base-to-Assistant Gap]] -- why a pretrained CLM model doesn't follow instructions, and what post-training does about it.

---

## 5.2 Pretraining Data

**Tags:** `[CANON]` `[SURFACE]`
**Prerequisites:** [[5.1 The Pretraining Objective]]
**Builds toward:** [[5.3 Data Mixtures & Curriculum]], [[5.4 Scaling Laws]]

---

### L1

Language model quality is bottlenecked by data as much as by model size. Doubling the model while keeping data constant gives diminishing returns; doubling the data on the same model often gives a bigger improvement. The question of what data to train on -- and how to clean it -- is as important as the architecture.

Most LLM pretraining starts with **web crawls**: automated downloads of billions of web pages. Common Crawl maintains a public archive of petabytes of raw web content, updated monthly. From there, building a training corpus requires three things:

**Deduplication** -- the web is full of copies. The same Wikipedia article, blog post, or news story appears hundreds of times across mirror sites, aggregators, and scrapers. Training on duplicated data wastes capacity (the model memorizes specific text rather than learning general patterns) and skews the learned distribution toward popular content. You need to remove both exact duplicates (same bytes) and near-duplicates (same content, slightly edited).

**Quality filtering** -- web content ranges from carefully written encyclopedias to spam, SEO-bait, boilerplate, and gibberish. Keeping all of it produces a model that generates those styles. You need heuristics (minimum word count, minimum punctuation fraction, language identification) and sometimes classifiers (predict whether a page resembles high-quality text) to filter out low-quality content.

**Toxic content filtering** -- some web content is harmful: hate speech, violence, illegal content. Filtering isn't perfect, but most frontier model developers apply at least keyword blocklists and classifier-based filtering.

---

### L2

**Web crawl sources.**
- **Common Crawl (CC)** -- a public nonprofit archive of ~3 billion pages per monthly crawl. The starting point for most open training sets.
- **C4 (Colossal Clean Crawled Corpus)** -- a filtered version of CC used for T5 (Raffel et al., 2020). Applied basic heuristics: remove pages with bad words, keep only pages with 5 sentences, remove pages with lorem ipsum, etc.
- **The Pile** (EleutherAI, 2020) -- 825 GB of diverse text: CommonCrawl, Wikipedia, GitHub, ArXiv, PubMed, HackerNews, etc. Introduced domain mixing as a deliberate design choice.
- **RefinedWeb** (Falcon, 2023) -- demonstrated that aggressively deduplicated CC alone was sufficient for competitive model quality, without curated corpora mixing.
- **FineWeb** (Hugging Face, 2024) -- 15 trillion token high-quality web crawl with extensive deduplication and filtering. State-of-the-art open dataset.
- **DCLM** (Apple, 2024) -- used a fastText classifier trained on high-quality text to filter CC. Showed classifier-based filtering significantly outperformed heuristic filtering.

**Deduplication methods.**
- *Exact deduplication*: hash each document (or each 13-gram / paragraph), remove duplicates. Scales well; catches verbatim copies.
- *Fuzzy deduplication*: MinHash + LSH (locality-sensitive hashing). Compute a MinHash signature for each document (hash k random subsets of n-grams, take the min); documents with high Jaccard similarity have colliding LSH bands. Scales to billions of documents.

**Quality filtering heuristics (examples):**
- Remove documents shorter than 200 words
- Remove documents with average word length > 10 (usually machine-generated spam)
- Remove documents where more than 90% of lines start with a bullet (template content)
- Keep only documents classified as English (fastText langid)
- Remove documents with perplexity > threshold under a small trigram model (catches garbled text)

---

### L3

**MinHash and the Jaccard similarity.** The Jaccard similarity of two sets A and B is J(A,B) = |A ∩ B| / |A ∪ B|. For documents represented as sets of n-grams, J(A,B) is the fraction of shared n-grams.

The MinHash estimator: apply k independent hash functions h₁,...,hₖ to every n-gram, take the minimum value of each hash function across all n-grams of the document. This gives a k-dimensional signature. The probability that signature[i] matches between two documents equals J(A,B):

    P[min(hᵢ(A)) = min(hᵢ(B))] = J(A,B)

So the fraction of matching signature values is an unbiased estimate of J(A,B). Using k=128-256 hash functions gives a low-variance estimate.

**LSH for efficient near-duplicate detection.** Comparing all O(n²) pairs of n documents is infeasible for n=10^9. LSH partitions the k hash values into b bands of r rows each (k = b×r). Two documents collide in at least one band with probability:

    P[collision] = 1 - (1 - J^r)^b

For J=0.8, r=5, b=20 (k=100): P[collision] ≈ 0.97 (most pairs found).
For J=0.5, same params: P[collision] ≈ 0.47 (far fewer false positives).

Documents that collide in any band are candidate pairs for full comparison. This reduces the comparison work from O(n²) to O(n × average_bucket_size).

**Quality classification.** DCLM and FineWeb-Edu use a small fastText classifier trained on high-quality text (Wikipedia, curated books) vs. random web text. The classifier score is a proxy for whether a document resembles "educational" text. Filtering by classifier score consistently outperforms heuristic filtering on downstream benchmarks, suggesting that model-quality signal transfers from the classifier's training distribution.

---

### L4

**The GPT-3 data (2020).** OpenAI trained GPT-3 on 499B tokens: ~60% filtered Common Crawl, ~22% WebText2 (Reddit-linked text), ~8% Wikipedia, ~8% books corpora. This established the template of mixing web + curated high-quality sources.

**The Pile (2021) and the diversity hypothesis.** EleutherAI's dataset explicitly mixed 22 diverse text sources, hypothesizing that diversity would improve generalization. The Pile trained GPT-Neo and GPT-J; these models generalized well to diverse tasks.

**RefinedWeb and the deduplication priority (2023).** Falcon's team showed that aggressively deduplicating Common Crawl (removing all near-duplicates with J > 0.85) produced a better dataset than mixing unfiltered CC with curated sources. This established deduplication as a critical step -- more important than many thought.

**FineWeb (2024) and the classifier approach.** Hugging Face's dataset showed that a learned quality classifier (trained on curated educational text) could identify high-quality documents from CC far better than any heuristic. FineWeb-Edu (using a classifier for educational content) showed substantial benchmark gains over FineWeb-base.

---

### L5

```python
import numpy as np
import hashlib
from collections import defaultdict

rng = np.random.default_rng(42)

# MinHash near-duplicate detection from scratch.
# Demonstrates why the internet has a deduplication problem
# and how MinHash identifies near-duplicate documents efficiently.

def get_ngrams(text, n=5):
    """Extract character n-grams from text."""
    text = text.lower()
    return set(text[i:i+n] for i in range(len(text) - n + 1))

_P = (1 << 31) - 1   # Mersenne prime -- fixed for all documents
_mh_a = np.random.default_rng(0).integers(1, _P, size=128)  # fixed seed: same hash fns per doc
_mh_b = np.random.default_rng(1).integers(0, _P, size=128)

def minhash_signature(ngrams, num_hashes=64):
    """
    Compute MinHash signature using random hash functions.
    h_i(x) = (a_i * x + b_i) mod p  (universal hash family)
    CRITICAL: a and b must be the SAME across all documents being compared.
    """
    a, b = _mh_a[:num_hashes], _mh_b[:num_hashes]
    sig = np.full(num_hashes, _P)
    for gram in ngrams:
        # Convert n-gram to integer via MD5
        h = int(hashlib.md5(gram.encode()).hexdigest(), 16) % _P
        for i in range(num_hashes):
            sig[i] = min(sig[i], (a[i] * h + b[i]) % _P)
    return sig

def jaccard_from_sig(s1, s2):
    """Estimate Jaccard similarity from two MinHash signatures."""
    return float((s1 == s2).mean())

def jaccard_exact(ng1, ng2):
    """Exact Jaccard similarity from n-gram sets."""
    if not ng1 or not ng2:
        return 0.0
    return len(ng1 & ng2) / len(ng1 | ng2)

# --- Simulate a web corpus with duplicates ---
docs = [
    "The quick brown fox jumps over the lazy dog near the river bank.",
    "The quick brown fox jumps over the lazy dog near the river bank.",   # exact dup
    "The quick brown fox leaps over the lazy dog near the river bank.",   # near dup
    "Machine learning is a subset of artificial intelligence that enables systems to learn.",
    "Machine learning is a subset of artificial intelligence that helps systems learn.",   # near dup
    "Deep learning uses neural networks with many layers to learn representations.",
    "Python is a high-level programming language known for its simplicity.",
    "Climate change is a global challenge requiring immediate international action.",
]

print("Corpus: %d documents\n" % len(docs))
print("Computing MinHash signatures...")

num_hashes = 128
ngrams_list = [get_ngrams(d) for d in docs]
sigs = [minhash_signature(ng, num_hashes) for ng in ngrams_list]

print("Pairwise similarity matrix (MinHash estimate | exact Jaccard):\n")
print("     " + "".join("  doc%-2d" % i for i in range(len(docs))))
for i in range(len(docs)):
    row = "doc%d " % i
    for j in range(len(docs)):
        mh_sim = jaccard_from_sig(sigs[i], sigs[j])
        exact_sim = jaccard_exact(ngrams_list[i], ngrams_list[j])
        if i == j:
            row += "  ----"
        else:
            row += "  %.2f" % mh_sim
    print(row)

print()
print("Pairs with estimated Jaccard > 0.5 (near-duplicates to remove):")
threshold = 0.5
found_any = False
for i in range(len(docs)):
    for j in range(i + 1, len(docs)):
        mh_sim = jaccard_from_sig(sigs[i], sigs[j])
        exact = jaccard_exact(ngrams_list[i], ngrams_list[j])
        if mh_sim > threshold:
            found_any = True
            print("  doc%d -- doc%d: MinHash=%.3f  Exact=%.3f" % (i, j, mh_sim, exact))
            print("    '%s'" % docs[i][:60] + "...")
            print("    '%s'" % docs[j][:60] + "...")

if not found_any:
    print("  None found at threshold %.2f" % threshold)

print()
print("Quality filtering demo: heuristic signals per document")
print("%-55s | words | avg_word_len | punct_frac" % "Document (truncated)")
print("-" * 90)
for doc in docs:
    words = doc.split()
    n_words = len(words)
    avg_wlen = np.mean([len(w.strip(".,!?")) for w in words]) if words else 0
    punct = sum(1 for c in doc if c in ".,!?;:") / max(len(doc), 1)
    flag = ""
    if n_words < 5: flag = " <-- too short"
    if avg_wlen > 10: flag = " <-- spam (long avg word)"
    print("%-55s | %5d | %12.2f | %10.4f%s" % (
        doc[:55], n_words, avg_wlen, punct, flag))
```

---

### Common misconceptions

**"More data is always better."** Quality matters enormously. Duplicated or low-quality data actively hurts model performance. The Phi series of models (Microsoft) showed that a carefully curated 1B token dataset of "textbook-quality" synthetic text could produce models competitive with those trained on 10-100× more raw web text.

**"Deduplication is just removing exact copies."** Exact deduplication handles verbatim copies but misses paraphrases, scraped reformulations, and mirror sites. Fuzzy deduplication (MinHash/LSH) at Jaccard threshold ~0.8 can remove 10-50% of a raw web crawl even after exact dedup. Both are needed.

**"All filtering is censorship."** Quality filtering and toxicity filtering have different goals. Quality filtering improves model performance on all tasks (cleaner training signal). Toxicity filtering reduces generation of harmful content. Both have costs: quality filtering may remove non-mainstream writing styles; toxicity filtering may disproportionately affect content from marginalized groups (a well-documented failure mode of keyword-based filters).

**"Wikipedia is the most valuable pretraining data source."** Wikipedia is high-quality but small (~20B tokens in English). Web crawl text, deduplicated and filtered, provides orders of magnitude more tokens and more diverse styles. The Pile and similar datasets upweight Wikipedia heavily relative to its share of the internet, but web text still dominates by volume.

**"The data distribution doesn't matter if you have enough of it."** The learned distribution closely tracks the training distribution. A model trained mostly on English generalizes poorly to other languages even if it has seen some tokens in those languages. A model trained on web text may perform poorly on narrow technical tasks unless those tasks are well-represented. Data mixture (node 5.3) is a critical design choice.

---

### Papers

- Gao, L., et al. -- The Pile: An 800GB Dataset of Diverse Text for Language Modeling. arXiv:2101.00027, 2021. Introduced domain mixing as a deliberate design; trained GPT-Neo series.
- Raffel, C., et al. -- Exploring the Limits of Transfer Learning with a Unified Text-to-Text Transformer. *JMLR*, 21(140):1-67, 2020. arXiv:1910.10683. Introduced C4; established text-to-text framing for NLP.
- Penedo, G., et al. -- The RefinedWeb Dataset for Falcon LLM: Outperforming Curated Corpora with Web Data, and Web Data Only. arXiv:2306.01116, 2023. Showed aggressive deduplication of CC beats curated mixing.
- Broder, A.Z. -- On the resemblance and containment of documents. *Compression and Complexity of Sequences*, 21-29, 1997. Original MinHash paper. Pre-arXiv.
- Soldaini, L., et al. -- Dolma: An Open Corpus of Three Trillion Tokens for Language Model Pretraining Research. arXiv:2402.00159, 2024. Open large-scale corpus with full data pipeline documentation.

---

### Study materials

- **Blog:** "What's in My Big Data?" (commoncrawl.org blog) -- explains what Common Crawl is and how it's structured.
- **Paper:** Allamanis, M. (2019) "The Adverse Effects of Code Duplication in Machine Learning Models of Code" -- early analysis of why deduplication matters; more clearly studied in code than in text.
- **Dataset card:** huggingface.co/datasets/HuggingFaceFW/fineweb -- FineWeb's model card with full pipeline documentation, ablation results, and filtering decisions explained.

---

### Read next

- [[5.3 Data Mixtures & Curriculum]] -- what proportions of different data types to use.
- [[5.4 Scaling Laws]] -- how dataset size interacts with model size and compute budget in the scaling law framework.

---

## 5.3 Data Mixtures & Curriculum

**Tags:** `[CANON]` `[SURFACE]`
**Prerequisites:** [[5.2 Pretraining Data]], [[5.4 Scaling Laws]]
**Builds toward:** [[5.6 Distributed Training]], [[6.2 Supervised Fine-Tuning]]

---

### L1

Even after filtering and deduplication, you have to decide what proportion of your training tokens comes from which sources. Should 80% of tokens come from the web? Or should you upweight GitHub code and Wikipedia? If you're training a coding assistant, should you see mostly code? If you're training a general assistant, what ratio of math to news to fiction is right?

This is the **data mixture** problem. It turns out the answer matters enormously -- more than many architectural choices. A model trained on the wrong mix will consistently underperform a comparable model trained with the right mix, even at the same parameter count and total tokens.

The natural follow-up question is: does the **order** of training data matter? Should you show easy examples first, then hard ones? Or randomly mix everything? This is the **curriculum** question. Current evidence suggests order matters less than mixture proportions for LLMs, but cooldown (switching to high-quality data at the end of training) can give measurable gains.

---

### L2

**Common mixture components:**
- Web text (filtered CC / FineWeb): 60-80% of tokens for general models
- Code (GitHub, Stack Overflow, code-heavy web): 5-30% (boosts all structured reasoning)
- Books (Project Gutenberg, Books3, Smashwords): 5-10% (long-range coherence)
- Academic papers (ArXiv, PubMed, SemanticScholar): 2-10% (scientific knowledge)
- Wikipedia, encyclopedias: 1-5% (factual accuracy, encyclopedic coverage)
- Math (Khan Academy, ProofWiki, math textbooks): 1-5% (boosts math reasoning)

**The code effect.** Training on code improves non-code tasks: math, logical reasoning, structured output. The hypothesis: code provides dense examples of explicit logical structure, which transfers to reasoning in natural language. This is one of the strongest empirically supported data mixture findings.

**High-quality data upweighting.** Most datasets upweight high-quality sources far beyond their natural share of the internet. Wikipedia is <0.1% of the web but may receive 5-10% of training tokens. Books similarly. The effective "weight" of a source is: (tokens from source) / (total tokens).

**Cooldown / final training phase.** Some training runs end with a "cooldown" phase: switch the data mixture to only high-quality curated text (Wikipedia, textbooks, code) for the last few billion tokens. LLaMA 3 explicitly uses a high-quality tail phase. The hypothesis: the model locks in high-quality representations at the end of training.

---

### L3

**Data mixing as a distribution shift problem.** Formally, the training data distribution P_data = Σ_s w_s P_s where P_s is the distribution of source s and w_s are the mixture weights. The model learns to minimize expected loss under P_data. If downstream evaluation is under a distribution P_eval ≠ P_data, there will be a distribution shift gap proportional to D_KL(P_eval ‖ P_data).

**DoReMi (Xie et al., 2023).** Learned data mixing via distributionally robust optimization: train a small proxy model on a default mixture, use the proxy's excess loss per domain (how much better the model is on some domains vs others) to reweight the mixture. The reweighted mixture is then used to train the full model. DoReMi consistently improved over hand-tuned mixtures on diverse downstream benchmarks.

**DSIR (Data Selection via Importance Resampling, Xie et al., 2023).** Select training data such that the mixture distribution matches a target distribution (e.g., downstream task distribution). Use importance weights P_target(x) / P_data(x) to resample. This can dramatically improve performance on specific downstream tasks while maintaining general quality.

**Curriculum learning in LLMs.** The classic curriculum hypothesis (Bengio et al., 2009): training on easy examples first, then hard ones, improves optimization and generalization. For LLMs, sorting by difficulty is hard (what's "easy" for a model with 70B parameters?). Evidence for curriculum benefits in LLMs is mixed; the main place ordering is clearly useful is the cooldown phase.

---

### L4

**The Pile's explicit mixing (2021).** EleutherAI made data mixture decisions explicit for the first time in an open paper: each of 22 sources got a specific weight, justified by the hypothesized value of that source. This transparency sparked research into whether those weights were optimal.

**LLaMA's code emphasis (2023).** Meta's LLaMA models upweighted code relative to natural language. This was later shown to be a key contributor to LLaMA's strong performance on reasoning tasks compared to models trained on less code.

**Phi-1 and the "textbook quality" hypothesis (2023).** Microsoft trained a small 1.3B parameter model on ~1B tokens of GPT-4-generated "textbook quality" synthetic data and achieved competitive performance with models trained on 100× more real data. This launched a wave of synthetic data mixing research.

**Zyda-2 (Nvidia, 2024).** Combined multiple filtered datasets (DCLM, FineWeb, DoReMi-weighted CC) into a single large corpus. Demonstrated that carefully curated mixtures of already-curated datasets outperforms any single dataset at equivalent token count.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

# Simulate the effect of data mixture on downstream task performance.
# We model training as: model learns from a mixture, then is evaluated on tasks.
# Each task has an "information density" in each data source.

# Tasks and their affinity with different data sources (0-1 scale)
tasks = ["general_text", "math_reasoning", "code_generation", "scientific_QA", "creative_writing"]
sources = ["web", "code", "math", "books", "academic"]

# How much each source contributes to each task (task_affinity[source][task])
# Higher = this source is more valuable for this task
affinity = np.array([
    # web   code  math  books academic
    [0.90, 0.20, 0.15, 0.60, 0.30],  # general_text
    [0.10, 0.40, 0.95, 0.15, 0.40],  # math_reasoning
    [0.15, 0.95, 0.30, 0.10, 0.20],  # code_generation
    [0.25, 0.20, 0.35, 0.30, 0.95],  # scientific_QA
    [0.50, 0.05, 0.05, 0.90, 0.15],  # creative_writing
])  # shape: (n_tasks, n_sources)

def simulate_score(mixture_weights, affinity, noise=0.03):
    """Score = weighted average of source affinities per task."""
    w = np.array(mixture_weights)
    w = w / w.sum()
    scores = affinity @ w   # (n_tasks,) -- dot product with mixture weights
    scores += rng.normal(0, noise, len(scores))
    return np.clip(scores, 0, 1)

def avg_score(mixture_weights, affinity, n_trials=20):
    scores = np.array([simulate_score(mixture_weights, affinity) for _ in range(n_trials)])
    return scores.mean(axis=0)

# Compare different mixture strategies
mixtures = {
    "Web-heavy (80/5/2/8/5)":     [0.80, 0.05, 0.02, 0.08, 0.05],
    "Code-heavy (40/35/5/10/10)":  [0.40, 0.35, 0.05, 0.10, 0.10],
    "Math-heavy (30/20/30/10/10)": [0.30, 0.20, 0.30, 0.10, 0.10],
    "Balanced (30/20/15/20/15)":   [0.30, 0.20, 0.15, 0.20, 0.15],
    "LLaMA-style (60/25/5/5/5)":   [0.60, 0.25, 0.05, 0.05, 0.05],
}

print("Simulated task scores by data mixture (0-1 scale, higher is better):\n")
header = "%-30s | " % "Mixture" + " | ".join("%-12s" % t[:12] for t in tasks) + " | AVG"
print(header)
print("-" * len(header))

for name, weights in mixtures.items():
    scores = avg_score(weights, affinity)
    avg = scores.mean()
    row = "%-30s | " % name
    row += " | ".join("%-12.3f" % s for s in scores)
    row += " | %.3f" % avg
    print(row)

print()
print("Observations:")
print("  - No single mixture dominates all tasks.")
print("  - Code-heavy mixtures boost math reasoning (code transfers to logical structure).")
print("  - Web-heavy mixtures win on general text but lag on specialized tasks.")
print("  - Balanced mixtures often achieve highest average across tasks.")
print()

# Cooldown effect: what if the last 5% of training uses high-quality only?
print("=== Cooldown phase effect ===\n")
base_mix = [0.60, 0.20, 0.05, 0.10, 0.05]    # typical pretraining mix
hq_mix   = [0.20, 0.20, 0.20, 0.20, 0.20]    # high-quality cooldown

# Simulate: 95% base + 5% cooldown (weighted average of what was learned)
# Cooldown has outsized effect because it's the most recent gradient signal
effective = [0.95 * b + 0.05 * h for b, h in zip(base_mix, hq_mix)]

scores_base     = avg_score(base_mix, affinity)
scores_cooldown = avg_score(effective, affinity)

print("%-20s | " % "Config" + " | ".join("%-12s" % t[:12] for t in tasks) + " | AVG")
print("-" * 110)
for label, sc in [("Base only", scores_base), ("With cooldown", scores_cooldown)]:
    print("%-20s | " % label + " | ".join("%-12.3f" % s for s in sc) + " | %.3f" % sc.mean())
print()
print("Cooldown upweights math/books/academic, nudging the final model toward")
print("high-quality distributions on all tasks.")
```

---

### Common misconceptions

**"The best mixture is the most diverse one."** Diversity is good but not sufficient -- you also need the right proportions. A model trained 50% on code will be excellent at coding and subpar at creative writing, regardless of how diverse the remaining 50% is.

**"Synthetic data degrades model quality."** Phi-1, Phi-2, and subsequent work showed carefully generated synthetic data (using a strong teacher model to write "textbook quality" explanations) can dramatically improve data efficiency. The key constraint is quality: synthetic data generated by a weak model or with low quality will hurt. Diverse, high-quality synthetic data can help.

**"Training on more data from a source always helps that source's tasks."** There are diminishing returns and even negative returns at very high proportions. A model trained 90% on code may start to degrade on natural language tasks as the code "overcrowds" other representations.

**"Curriculum learning is the key to better LLMs."** For language models specifically, curriculum effects have been hard to reproduce reliably. The clearest win is cooldown (high-quality tail). Sorting by document length, topic, or difficulty hasn't shown consistent improvements in the LLM literature, unlike in image classification where curriculum helps more clearly.

---

### Papers

- Xie, S.M., et al. -- DoReMi: Optimizing Data Mixtures Speeds Up Language Model Pretraining. arXiv:2305.10429, 2023. Learned mixture weights via DRO with a proxy model.
- Gunasekar, S., et al. -- Textbooks Are All You Need. arXiv:2306.11644, 2023. Phi-1: synthetic textbook-quality data for code. 1B params, competitive with 10× larger models.
- Xie, S.M., Santurkar, S., Ma, T. & Liang, P. -- Data Selection for Language Models via Importance Resampling. arXiv:2302.03169, 2023. DSIR: match training distribution to target distribution.
- Dubey, A., et al. -- The Llama 3 Herd of Models. arXiv:2407.21783, 2024. Documents LLaMA 3 mixture decisions including code upweighting and cooldown phase.

---

### Study materials

- **Blog:** Hugging Face, "FineWeb: Decanting the Web for the Finest Text Data at Scale" (huggingface.co/blog) -- detailed documentation of data filtering pipeline design decisions.
- **Blog:** Tim Dettmers, "Which Data Sources Matter?" -- analysis of mixture ablations across several open training runs.

---

### Read next

- [[5.4 Scaling Laws]] -- how data quantity interacts with model size; the Chinchilla result tells you how many tokens to train on for a given model.
- [[5.6 Distributed Training]] -- how to actually process and stream petabytes of training data across hundreds of GPUs.

---

## 5.4 Scaling Laws

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[5.1 The Pretraining Objective]], [[1.5 Optimization]]
**Builds toward:** [[5.5 Emergent Abilities]], [[5.7 Training Stability]], [[4.10 Parameters & Memory Accounting]]

---

### L1

In most engineering domains, you don't know in advance whether building a bigger system will pay off. Neural networks turned out to be different: their performance follows reliable mathematical laws as you scale up model size, dataset size, and compute. These laws -- called **scaling laws** -- let you predict how much a model will improve before you spend months and millions training it.

The key finding: language model loss decreases smoothly and predictably as a power law of model size (N), dataset size (D), or compute (C = N × D × 6, roughly). Double the model size and loss drops by a predictable fraction. Keep doubling and it keeps dropping, with no sign of hitting a ceiling.

The original scaling laws paper (Kaplan et al., 2020) said: for a fixed compute budget, make the model as big as possible (even if it means training on fewer tokens). The Chinchilla paper (Hoffmann et al., 2022) corrected this: it found Kaplan had underfit the model sizes and overfit the token counts. The correct result: for compute-optimal training, model parameters and training tokens should scale roughly equally. Specifically, you should train on roughly 20 tokens per parameter.

This "Chinchilla optimal" finding reshaped how all frontier labs design their training runs.

---

### L2

**The power law.** Loss (measured in nats per token) scales as:

    L(N) ≈ A / N^α + L∞        (as model size N scales)
    L(D) ≈ B / D^β + L∞        (as data size D scales)
    L(C) ≈ C_min / C^γ          (as compute C scales)

Kaplan et al. found α ≈ 0.076, β ≈ 0.095. These exponents mean loss drops slowly but reliably with scale.

**Compute budget.** Training compute in FLOPs ≈ 6ND (6 × model parameters × training tokens). A model with 7B parameters trained on 1T tokens requires ≈ 6 × 7×10^9 × 10^12 = 4.2 × 10^22 FLOPs.

**Kaplan et al. (2020) scaling laws.** For a fixed compute budget C, the loss is minimized by:

    N* ∝ C^0.73,    D* ∝ C^0.27

This says: scale model size faster than data. Result: small dataset, big model.

**Chinchilla (Hoffmann et al., 2022).** Ran more careful experiments with model sizes from 70M to 16B. Found:

    N* ∝ C^0.5,    D* ∝ C^0.5

Scale model and data equally. Specifically: D* ≈ 20 × N*. For a 70B model, optimal training is ~1.4T tokens. For a 7B model, ~140B tokens.

**The inference-optimal correction.** Chinchilla is compute-optimal for training cost. For inference, you want the smallest model that meets quality requirements -- smaller models run faster and cheaper at inference. LLaMA (Touvron et al., 2023) trained a 7B model on 1T tokens (far above Chinchilla optimal) and a 65B model on 1.4T tokens. The 7B model is better than a larger model trained on less data, and far cheaper to serve. "Inference-optimal" training means accepting more training FLOPs to get a smaller deployed model.

---

### L3

**Deriving compute-optimal scaling.** Assume L(N, D) = A/N^α + B/D^β + E (the Chinchilla parameterization). Fix compute budget C = 6ND (FLOPs). Substitute D = C/(6N) and minimize:

    L(N) = A/N^α + B·(6N/C)^β + E

Setting dL/dN = 0:

    -αA/N^{α+1} + β·B·(6/C)^β · N^{β-1} = 0

Solving: N* ∝ C^{β/(α+β)}.

With Hoffmann et al.'s fitted values α = 0.34, β = 0.28: N* ∝ C^{0.28/(0.34+0.28)} = C^{0.45} ≈ C^{0.5}.

The equal scaling result N* ∝ D* ∝ C^{0.5} follows from this optimization.

**Beyond Chinchilla: the 2024 landscape.** Chinchilla was derived for the 70M-16B model range. Larger models (LLaMA 3 70B, 405B; Mistral, Gemma) show that training well past Chinchilla-optimal still improves performance -- the power-law descent continues. There's no cliff. "Chinchilla optimal" is the compute-efficient frontier; you can trade training compute for better inference-time models indefinitely (with diminishing returns).

---

### L4

**Kaplan et al. (2020).** OpenAI's scaling laws paper established that neural language model loss follows reliable power laws. The paper was transformative: it gave labs confidence that scaling up would reliably improve capabilities, and it shaped investment decisions across the industry.

**The Chinchilla correction (Hoffmann et al., 2022).** DeepMind's paper trained over 400 models from 70M to 16B parameters on 5B to 500B tokens. The cleaner experimental design revealed that Kaplan's compute-optimal recipe undervalued data. Chinchilla (70B parameters, 1.4T tokens) significantly outperformed Gopher (280B parameters, 300B tokens) at equal compute. The "20 tokens per parameter" rule became the new default.

**The downstream rift.** After Chinchilla, labs split: OpenAI followed Chinchilla-optimal for GPT-4's training; Meta's LLaMA aggressively overtrained smaller models for inference efficiency. Both approaches are rational for their deployment contexts. The rift exposed a genuine tension between training efficiency and deployment efficiency.

---

### L5

```python
import numpy as np

# Scaling law simulation: Chinchilla-optimal compute allocation.
# Demonstrates the Kaplan vs Chinchilla split and inference-optimal training.

# Simplified Chinchilla loss model:
# L(N, D) = A/N^alpha + B/D^beta + E
A = 406.4   # Hoffmann et al. Table A1 (simplified)
B = 410.7
alpha = 0.34
beta = 0.28
E = 1.69    # irreducible entropy of English (approximate)

def loss(N, D):
    return A / N**alpha + B / D**beta + E

def compute_flops(N, D):
    return 6 * N * D   # standard approximation: 6ND FLOPs

def perplexity(l):
    return np.exp(l)

# --- Compute-optimal frontier: fixed budget, vary N and D ---
print("=== Compute-optimal allocation (Chinchilla) ===\n")
print("For each compute budget, what (N, D) minimizes loss?\n")

budgets = [1e20, 1e21, 1e22, 1e23, 1e24]  # FLOPs

print("%-12s | %-12s | %-12s | %-10s | %-10s | %-8s" % (
    "Budget (FLOPs)", "Opt N (params)", "Opt D (tokens)", "Kaplan N",
    "Chin. N", "Min Loss"))
print("-" * 80)

for C in budgets:
    # Grid search over N, D with constraint 6ND = C
    Ns = np.logspace(6, 12, 500)
    Ds = C / (6 * Ns)
    losses = loss(Ns, Ds)
    best_idx = np.argmin(losses)
    N_opt = Ns[best_idx]
    D_opt = Ds[best_idx]
    L_opt = losses[best_idx]

    # Kaplan prediction: N ∝ C^0.73 (normalized to match Chinchilla scale roughly)
    N_kaplan = 4e-4 * C**0.73 / 1e6  # rough scaling, in millions
    N_chinch = N_opt / 1e6

    print("%-14.2e | %-14.2e | %-14.2e | %-10.2e | %-10.2e | %-8.3f" % (
        C, N_opt, D_opt, N_kaplan * 1e6, N_opt, L_opt))

print()
print("Chinchilla-optimal: N and D grow at roughly equal rates (both ~ C^0.5).")
print("Kaplan: N grows faster (C^0.73) -- big models, small data. Often suboptimal.\n")

# --- Inference-optimal: fix N small, train on many more tokens than Chinchilla ---
print("=== Inference-optimal: overtrain a small model ===\n")
print("Train 7B parameters on varying token counts. Model quality vs deployment cost.\n")

N = 7e9   # 7B parameters
Chinchilla_D = 20 * N   # Chinchilla rule: 20 tokens per parameter

token_counts = [
    0.5 * Chinchilla_D,   # undertrained
    1.0 * Chinchilla_D,   # Chinchilla-optimal
    2.0 * Chinchilla_D,   # 2x overtrained
    5.0 * Chinchilla_D,   # 5x overtrained (LLaMA 1 ~= 1T on 7B)
    14.3 * Chinchilla_D,  # 14x overtrained (LLaMA 3 ~= 2T on 7B)
]

print("%-30s | %-12s | %-10s | %-10s | %s" % (
    "Training regime", "Tokens", "Loss", "PPL", "FLOPs ratio (vs Chinchilla)"))
print("-" * 85)

C_chinch = compute_flops(N, Chinchilla_D)
for D in token_counts:
    L = loss(N, D)
    ratio = D / Chinchilla_D
    flops_ratio = (N * D) / (N * Chinchilla_D)
    label = "%.1fx Chinchilla tokens" % ratio
    print("%-30s | %-12.2e | %-10.4f | %-10.2f | %.1fx" % (
        label, D, L, perplexity(L), flops_ratio))

print()
print("Loss keeps improving with more tokens, even well past Chinchilla-optimal.")
print("The 7B model trained on 14x Chinchilla tokens is cheaper to serve than a")
print("70B model trained at Chinchilla-optimal, while achieving similar quality.")
print("This is the LLaMA insight: train small, deploy cheap.")
```

---

### Common misconceptions

**"Scaling laws predict exactly what a model can do."** Scaling laws predict perplexity (next-token prediction loss), which correlates with many but not all capabilities. Some capabilities (especially complex reasoning) show non-smooth behavior -- they appear to emerge discontinuously. Scaling laws don't predict which capabilities will emerge or when.

**"Chinchilla says never overtrain."** Chinchilla says: for a fixed training compute budget, train Chinchilla-optimal. If deployment cost matters (it does, at scale), training a smaller model on more tokens (overtraining) is often better. The LLaMA models were deliberately overtrained relative to Chinchilla and outperform larger Chinchilla-trained models at the same inference cost.

**"The scaling law exponents are universal constants."** Kaplan and Hoffmann measured different exponents with different experimental setups, and the exponents vary across architectures, tokenizers, and data mixtures. The qualitative finding (power-law scaling) is robust; the specific numbers are not universal.

**"Bigger models are smarter by default."** A bigger model trained on less data may be dumber than a smaller model trained on more data. GPT-3 (175B, 300B tokens) was outperformed on many benchmarks by LLaMA-13B (13B, 1T tokens). Scale in parameters alone doesn't guarantee capability.

---

### Papers

- Kaplan, J., et al. -- Scaling Laws for Neural Language Models. arXiv:2001.08361, 2020. The original scaling laws; power-law exponents for loss vs N, D, C.
- Hoffmann, J., et al. -- Training Compute-Optimal Large Language Models. arXiv:2203.15556, 2022. "Chinchilla paper"; showed equal scaling of N and D is compute-optimal.
- Touvron, H., et al. -- LLaMA: Open and Efficient Foundation Language Models. arXiv:2302.13971, 2023. Introduced inference-optimal overtraining; 7B on 1T tokens.
- Muennighoff, N., et al. -- Scaling Data-Constrained Language Models. arXiv:2305.16264, 2023. Studies scaling laws when data is limited; multiple epochs, data repetition.
- Clark, A., et al. -- Unified Scaling Laws for Routed Language Models. arXiv:2202.01169, 2022. Scaling laws for mixture-of-experts models.

---

### Study materials

- **Blog:** Lilian Weng, "Scaling Laws, Carefully" (lilianweng.github.io, June 2026) -- how the Kaplan and Chinchilla fits differ, why, and what changes when data runs short.
- **Blog:** nostalgebraist, "Chinchilla's Wild Implications" (2022) -- the clearest walkthrough of the Chinchilla calculation and its consequences.
- **Interactive:** The Scaling Laws Calculator (various, on GitHub) -- plug in a compute budget, get Chinchilla-optimal N and D.

---

### Read next

- [[5.5 Emergent Abilities]] -- what scaling law predictions miss: capabilities that appear to emerge non-smoothly with scale.
- [[4.10 Parameters & Memory Accounting]] -- counting parameters precisely, which determines the N in the scaling law formula.

---

## 5.5 Emergent Abilities

**Tags:** `[CANON]` `[SURFACE]`
**Prerequisites:** [[5.4 Scaling Laws]]
**Builds toward:** [[6.1 The Base-to-Assistant Gap]], [[11.1 Evaluation]]

---

### L1

Scaling laws predict smooth, gradual improvements in next-token prediction loss. But something strange happens when you look at specific tasks: a model at 10B parameters may score near random (0% on a multiple-choice task), and a model at 100B parameters may suddenly score near-perfect. The improvement isn't gradual -- it looks like the ability "emerged" suddenly at some scale threshold.

This was called **emergent abilities** by Wei et al. (2022), who documented dozens of tasks where small models fail completely and large models succeed. The phenomenon was striking enough to suggest that scale might produce qualitative phase transitions -- new capabilities appearing discontinuously.

But a 2023 paper by Schaeffer et al. challenged this framing: **the emergence is in the metric, not the model**. When you measure performance with a non-linear metric (like accuracy, which jumps from 0 to 1 per question), even smooth improvement in the underlying probability can look like a sudden jump. Switch to a linear metric (like the log-probability assigned to the correct answer) and the apparent emergence disappears -- you see smooth improvement all the way up.

The debate matters because it affects how we think about AI risk and capability prediction. If capabilities emerge discontinuously, they're hard to predict and could arrive suddenly. If emergence is a measurement artifact, capabilities are smooth and scaling law predictions hold.

---

### L2

**Original emergence claims (Wei et al., 2022).** Examined ~200 tasks from BIG-bench. For roughly 1/3 of tasks, small models performed near-random and models above some scale threshold performed substantially above random. The threshold varied by task but was typically in the 10-100B parameter range.

Examples of claimed emergent tasks:
- Arithmetic (multi-digit addition, multiplication)
- Reading comprehension requiring reasoning steps
- Chain-of-thought reasoning (requires specific prompting format)
- Translation between low-resource language pairs

**The measurement critique (Schaeffer et al., 2023).** Key insight: discrete metrics (accuracy) applied to continuous probability distributions create apparent phase transitions. A model assigns probability P to the correct answer. As P crosses key thresholds (e.g., P > 0.5 for majority-vote accuracy), accuracy jumps discontinuously even though P itself improved smoothly.

Demonstration: if a model assigns probability P(correct) = c · N^0.4 to the correct answer (smooth power law), then:
- Accuracy metric: jumps near 0 until P > 0.5, then jumps to ~1
- Log-probability metric: smooth power law throughout
- Same model, same capability, different apparent behavior.

**What's real.** Some emergent-looking abilities are genuine phase transitions in model behavior (e.g., in-context learning as a capability, which requires sufficient context window + enough parameters to implement a learning algorithm). Others are metric artifacts. Distinguishing them requires continuous metrics and careful evaluation design.

---

### L3

**The formal claim.** Schaeffer et al. define an ability as "emergent" if it is absent in small models and present in large models and cannot be predicted from performance at smaller scale. They argue:

1. For tasks with a continuous metric (e.g., token-level accuracy, average log-probability), small-to-large model performance is smooth and well-fit by power laws.
2. For tasks with a nonlinear metric (accuracy with a threshold, pass@k with a hard cutoff), apparent phase transitions appear -- but are explained by the metric, not the model.

**The phase transition reading.** Some researchers argue that emergence in metrics is itself meaningful: the task is actually useful only above a certain accuracy threshold (a code snippet is either correct or incorrect). Smooth probability improvement below the threshold is irrelevant in practice. On this view, emergent abilities are real in the sense that matters for users, even if the underlying probability improves smoothly.

**Intrinsic vs extrinsic emergence.** A distinction sometimes made: "intrinsic" emergence is a change in the model's computational capabilities (it can now implement a new algorithm). "Extrinsic" emergence is a change in measured performance due to metric choice. The mechanistic interpretability community studies whether internal circuits change discontinuously with scale -- the answer is unclear.

---

### L4

**The original emergence paper (Wei et al., 2022).** Introduced the terminology and documented examples. The paper was widely cited and influenced discussions about AI risk and unpredictability of AI capabilities.

**Grokking (Power et al., 2022).** Related phenomenon: a model first memorizes training data (train accuracy → 1, test accuracy near random), then "groks" -- test accuracy suddenly jumps after many more steps. This appears to be a genuine phase transition in the learned solution (from memorization to generalization), related to weight decay and the implicit regularization of long training.

**Scaling laws for memorization vs generalization.** Some capabilities (factual recall) scale smoothly with data. Others (complex reasoning) may require a minimum model size to be "representable" in the weights. The capacity threshold is a real phenomenon, though it's hard to separate from metric effects.

---

### L5

```python
import numpy as np
import math

rng = np.random.default_rng(42)

# Demonstrate the metric-artifact explanation of apparent emergence.
# A model's probability of getting a question right improves smoothly with scale.
# Accuracy (threshold metric) looks emergent; log-probability looks smooth.

def model_prob_correct(N, task_difficulty=0.3, noise=0.05):
    """
    Simulate model probability of getting one question right.
    P(correct | N) grows as a power law: c * N^exponent + noise.
    """
    base_prob = min(0.99, task_difficulty * (N / 1e8) ** 0.4)
    base_prob += rng.normal(0, noise)
    return float(np.clip(base_prob, 0.01, 0.99))

# Simulate n_questions questions across model sizes
model_sizes = np.logspace(8, 12, 30)   # 100M to 1T parameters
n_questions = 50

# Accuracy metric: fraction of questions where P(correct) > 0.5
# Log-probability metric: average log P(correct)

accs, log_probs = [], []
for N in model_sizes:
    probs = np.array([model_prob_correct(N, task_difficulty=0.4) for _ in range(n_questions)])
    acc = (probs > 0.5).mean()
    log_p = np.log(probs + 1e-9).mean()
    accs.append(acc)
    log_probs.append(log_p)

print("Apparent emergence: same model, different metrics\n")
print("Model size  | Accuracy (threshold metric) | Avg log P(correct)")
print("-" * 65)
selected_idxs = [0, 5, 10, 15, 18, 20, 22, 25, 29]
for idx in selected_idxs:
    N = model_sizes[idx]
    acc = accs[idx]
    lp = log_probs[idx]
    # flag emergence if accuracy jumps
    emerged = " <-- EMERGENCE!" if 0.05 < acc < 0.95 else ""
    print("  %8.2e  | %27.3f | %17.4f%s" % (N, acc, lp, emerged))

print()
print("The accuracy metric shows a sharp jump (apparent emergence).")
print("Log-probability shows smooth power-law improvement throughout.")
print("Same model, same capabilities -- different apparent behavior.\n")

# Multi-question majority voting: makes emergence even sharper
print("=== Majority vote amplifies the effect ===\n")
print("With majority vote over 10 independent questions, accuracy thresholding is sharper.")
print()
print("Model size  | Accuracy (1 question) | Accuracy (maj@10) | Log P (smooth)")
print("-" * 75)
for idx in selected_idxs:
    N = model_sizes[idx]
    probs = np.array([model_prob_correct(N, task_difficulty=0.4) for _ in range(100)])
    acc_1 = (probs > 0.5).mean()
    # Majority vote @ 10: get q correct if more than 5 of 10 trials succeed
    # P(maj@10 correct) = P(Binomial(10, p) > 5)
    maj10 = np.array([
        float(sum(rng.random(10) < model_prob_correct(N, task_difficulty=0.4)) > 5)
        for _ in range(100)
    ]).mean()
    lp = np.log(probs + 1e-9).mean()
    print("  %8.2e  | %21.3f | %17.3f | %14.4f" % (N, acc_1, maj10, lp))

print()
print("Majority vote makes accuracy even more threshold-like --")
print("the 'emergence' looks sharper even though log P improves smoothly.")
print()
print("Key takeaway: evaluate with continuous metrics (log-prob, calibration)")
print("to separate genuine capability improvement from measurement artifacts.")
```

---

### Common misconceptions

**"Emergent abilities prove AI is unpredictable."** The Schaeffer et al. analysis shows many apparent emergent abilities are metric artifacts. If you use continuous metrics, performance is smooth and predictable from scaling laws. Genuine unpredictability is harder to establish than the original emergence paper suggested.

**"If emergence is a metric artifact, it doesn't matter."** For end users, threshold metrics often do matter -- a code completion is either syntactically correct or not; a math answer is either right or wrong. The fact that log-probability improves smoothly doesn't help a user whose model gets the answer wrong. Emergent abilities in the metric sense are real in their practical consequences.

**"Grokking is the same phenomenon as emergence."** Grokking is a training dynamics phenomenon: the model initially memorizes, then generalizes after extended training with weight decay. Emergence is a scale phenomenon: performance on a task appears across a scale threshold. They have superficial similarity (sudden jumps) but different causes.

**"Chain-of-thought is an emergent ability."** Chain-of-thought is emergent as a prompting technique -- small models don't benefit from chain-of-thought prompting in the same way large models do. But the underlying reasoning capability that CoT unlocks may exist in various forms at smaller scale; CoT is one way to access it. The boundary is fuzzy.

---

### Papers

- Wei, J., et al. -- Emergent Abilities of Large Language Models. *TMLR 2022*. arXiv:2206.07682. The original emergence paper; documented apparent emergence across BIG-bench tasks.
- Schaeffer, R., Miranda, B. & Koyejo, S. -- Are Emergent Abilities of Large Language Models a Mirage? *NeurIPS 2023*. arXiv:2304.15004. The metric-artifact explanation; smooth improvement when using continuous metrics.
- Power, A., et al. -- Grokking: Generalization Beyond Overfitting on Small Algorithmic Datasets. arXiv:2201.02177, 2022. Genuine phase transition from memorization to generalization.
- Ganguli, D., et al. -- Predictability and Surprise in Large Generative Models. *FAccT 2022*. arXiv:2202.07785. Discussion of what is and isn't predictable from scaling.

---

### Study materials

- **Blog:** Gwern.net, "The Scaling Hypothesis" -- one of the most thorough pre-2022 discussions of what scaling implies; now partly outdated but historically important.
- **Video:** Yannic Kilcher's video on the Emergence paper (YouTube) -- explains the original claims with concrete examples.
- **Paper:** "Beyond the Imitation Game" (BIG-bench collaboration, 2022) -- the benchmark used in the emergence paper; the full dataset is on GitHub.

---

### Read next

- [[11.1 Evaluation]] -- how to design evaluations that distinguish genuine capability improvement from metric artifacts.
- [[6.10 Reasoning & RLVR]] -- the "reasoning" capabilities that prompted the most concern about emergence; o-series models and DeepSeek-R1.

---

## 5.6 Distributed Training

**Tags:** `[CANON]` `[SURFACE]`
**Prerequisites:** [[3.7 Training Mechanics]], [[3.3 Backpropagation]], [[4.10 Parameters & Memory Accounting]]
**Builds toward:** [[5.7 Training Stability]]

---

### L1

A single GPU has limited memory -- typically 40-80GB on an H100. A 7B parameter model in float32 uses 28GB just for weights, before activations or optimizer states. A 70B model doesn't fit on a single GPU. And the compute needed to train a frontier model (10^23-10^25 FLOPs) would take decades on one GPU.

Distributed training solves this by spreading work across hundreds or thousands of GPUs. There are three main approaches:

**Data parallelism:** every GPU has the full model, but each sees different training examples. Gradients are averaged across GPUs (all-reduce) and all GPUs take the same weight update. This scales training throughput linearly with GPU count but doesn't help if the model doesn't fit on one GPU.

**Tensor parallelism:** split individual large matrices across GPUs. For a layer with a 4096×4096 weight matrix, GPU 0 holds the left half, GPU 1 holds the right half. Each GPU computes part of the matrix multiplication, and results are summed (all-reduce). This reduces per-GPU memory for parameters but requires frequent communication.

**Pipeline parallelism:** different GPUs hold different layers. GPU 0 runs layers 1-10, GPU 1 runs layers 11-20, etc. Mini-batches are split into micro-batches and pipelined through the stages. Reduces communication but introduces pipeline bubbles (idle time waiting for the previous stage).

Real training runs use all three simultaneously (3D parallelism) -- and on top of this, ZeRO (Zero Redundancy Optimizer) shards optimizer states, gradients, or parameters across data-parallel replicas.

---

### L2

**Data parallelism.** N GPUs, each with the full model. For a mini-batch of size B, each GPU processes B/N examples. After the backward pass, all GPUs exchange their gradients via all-reduce (sum/average across all GPUs), then each GPU updates its copy of the weights identically. Effective batch size = N × (B/N) = B as if training on one GPU.

**All-reduce.** The communication primitive that sums a tensor across all GPUs and returns the result to every GPU. Modern implementations (NCCL, ring-allreduce) run at near-peak network bandwidth.

**ZeRO (Zero Redundancy Optimizer).** Instead of every GPU holding a full copy of model, optimizer states, and gradients:
- **ZeRO Stage 1**: shard optimizer states only. Each GPU holds 1/N of the optimizer states.
- **ZeRO Stage 2**: shard optimizer states + gradients.
- **ZeRO Stage 3**: shard optimizer states + gradients + parameters. 3× reduction in per-GPU memory vs baseline.

ZeRO-3 / FSDP (Fully Sharded Data Parallel): parameters are sharded across GPUs and gathered on-demand for computation, then freed. Memory per GPU drops by 1/N for a complete model that couldn't otherwise fit.

**Tensor parallelism.** In the attention layer, the Q/K/V projections can be split across GPUs by head (each GPU handles some attention heads). The FFN can be split: W₁ is split column-wise, W₂ row-wise, avoiding an all-reduce between the two layers (one all-reduce per FFN instead of two).

**Pipeline parallelism.** Split the L layers into P stages, one per GPU (or GPU group). Use micro-batching: split each mini-batch into M micro-batches, process them as a pipeline. The pipeline efficiency (fraction of time GPUs are busy) is 1 - 1/M. With M=8 micro-batches, efficiency is 87.5%.

---

### L3

**Communication volume.** For data parallelism with N GPUs and model size Φ parameters (fp16):
- Gradient all-reduce: in a ring, each GPU sends 2 × (N-1)/N × Φ numbers, once around to sum and once to share the result. At 2 bytes each in fp16 that is ≈ 4Φ bytes, ~28GB per step for a 7B model.
- Ring-allreduce runs at O(Φ) communication per step regardless of N.

For tensor parallelism with t-way split: one all-reduce of hidden-dimension size per attention and FFN block, total ~2 × hidden_dim × sequence_length per layer per step.

**The 3D parallelism arithmetic.** For a model trained with d=data parallel degree, t=tensor parallel degree, p=pipeline parallel degree:
- Total GPUs = d × t × p
- Per-GPU memory for parameters: Φ / (t × p) [with ZeRO-1/2: also divide by d for optimizer states]
- Communication: all-reduce within tensor-parallel group (fast, t nodes), pipeline bubbles, all-reduce for data parallelism (slower, d nodes, but done infrequently)

Megatron-LM paper (Narayanan et al., 2021) showed that for LLM scale, t=8 tensor parallelism within a node (fast NVLink), p=4-8 pipeline parallelism across nodes (slower InfiniBand), and d=large data parallelism gives the best efficiency.

**Gradient checkpointing.** Store only a subset of forward activations; recompute the rest during the backward pass. Memory cost: O(√L × batch × seq × hidden) instead of O(L × batch × seq × hidden). Compute cost: ~1.33× a single forward pass. Standard for large models.

---

### L4

**The early era (2016-2019).** Data parallelism was the primary technique. Synchronous data parallel training (Goyal et al., "Accurate, Large Minibatch SGD", 2017) showed that linear learning rate scaling with batch size worked well for CNNs, enabling 256-GPU training.

**Megatron-LM (NVIDIA, 2019-2021).** Introduced 2D parallelism (data + tensor/model) for transformers at GPT-scale. The Megatron-LM framework is still used by most frontier training runs.

**ZeRO (Rajbhandari et al., 2020).** ZeRO-1, 2, 3 from DeepSpeed enabled training 100B+ parameter models by eliminating redundant memory storage. Combined with Megatron, this enabled the scale of GPT-3.

**Fully Sharded Data Parallel (FSDP, Meta, 2021).** PyTorch-native implementation of ZeRO-3. Made large model training accessible outside NVIDIA's Megatron ecosystem.

**FlashAttention (Dao et al., 2022-2024).** Not a parallelism technique but critical for distributed training: IO-aware attention kernel that reduces memory footprint and computes ~3× faster, directly reducing per-step time and enabling longer sequences within the same memory budget.

---

### L5

```python
import numpy as np

# Simulate data parallelism and the all-reduce communication pattern.
# Demonstrate: gradient averaging across simulated "workers" is equivalent
# to computing the gradient on the full batch.

rng = np.random.default_rng(42)

def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))

def compute_grad(X, y, w):
    """Logistic regression gradient: ∂L/∂w = X' (sigmoid(Xw) - y) / n"""
    pred = sigmoid(X @ w)
    return X.T @ (pred - y) / len(y)

# Dataset: binary classification, 1000 examples, 10 features
n_total = 1000
d = 10
X = rng.normal(0, 1, (n_total, d))
w_true = rng.normal(0, 1, d)
y = (X @ w_true > 0).astype(float)

w = rng.normal(0, 0.1, d)   # starting point

# --- Single GPU: full batch gradient ---
g_full = compute_grad(X, y, w)

# --- Data parallel: N workers, each sees 1/N of the data ---
print("=== Data parallelism: gradient all-reduce ===\n")

for n_gpus in [1, 2, 4, 8, 16]:
    shard = n_total // n_gpus
    local_grads = [compute_grad(X[i*shard:(i+1)*shard], y[i*shard:(i+1)*shard], w)
                   for i in range(n_gpus)]

    # All-reduce: average across all workers
    grad_allreduce = np.mean(local_grads, axis=0)

    # Verify: all-reduce gradient == full-batch gradient
    max_diff = np.max(np.abs(grad_allreduce - g_full))
    print("  %2d GPU(s): max diff from full-batch gradient = %.2e %s" % (
        n_gpus, max_diff, "(exact match)" if max_diff < 1e-10 else ""))

print()
print("All-reduce exactly recovers the full-batch gradient regardless of GPU count.")
print("This is why data parallelism with synchronous all-reduce scales efficiently.\n")

# --- ZeRO memory savings simulation ---
print("=== ZeRO memory savings ===\n")
print("Model: 7B parameters, fp16 weights (2 bytes/param)")
print("Adam optimizer: fp32 weights + fp32 momentum + fp32 variance = 12 bytes/param\n")

N_params = 7e9
n_workers_list = [1, 8, 64, 512]

bytes_per_param_weight = 2          # fp16
bytes_per_param_optim  = 12         # fp32 weights + 2 Adam moments (12 bytes total)
bytes_per_param_grad   = 2          # fp16 gradients
total_per_param = bytes_per_param_weight + bytes_per_param_optim + bytes_per_param_grad

print("%-12s | %-15s | %-15s | %-15s | Total/GPU" % (
    "N GPUs", "Weights (GB)", "Optim states", "Gradients"))
print("-" * 75)

for n_w in n_workers_list:
    # ZeRO Stage 3: shard everything
    gb_weights = N_params * bytes_per_param_weight / n_w / 1e9
    gb_optim   = N_params * bytes_per_param_optim  / n_w / 1e9
    gb_grad    = N_params * bytes_per_param_grad   / n_w / 1e9
    gb_total   = gb_weights + gb_optim + gb_grad
    print("  %6d    | %13.1f | %12.1f | %12.1f | %.1f GB" % (
        n_w, gb_weights, gb_optim, gb_grad, gb_total))

print()
print("ZeRO Stage 3 (shard all): 1 GPU needs %.0f GB just for params+optim." % (
    N_params * total_per_param / 1e9))
print("With 512 GPUs: %.1f GB per GPU -- fits on a single H100 (80GB) with room for activations." % (
    N_params * total_per_param / 512 / 1e9))
```

---

### Common misconceptions

**"More GPUs always means faster training."** Communication overhead grows with the number of GPUs. Beyond a certain scale, adding more GPUs gives diminishing returns because all-reduce communication dominates compute time. The optimal parallelism strategy depends on GPU count, network bandwidth, and model architecture.

**"ZeRO Stage 3 is always best."** ZeRO-3 minimizes memory but maximizes communication (parameters must be gathered before each use). For models that fit on a single GPU, ZeRO-1 or no sharding is faster. Use ZeRO-3 only when necessary.

**"Gradient checkpointing means recomputing everything twice."** Gradient checkpointing recomputes some activations during the backward pass, not all activations. Optimal checkpointing stores every √L-th activation and recomputes at most one sub-segment at a time. The total extra compute is at most one additional forward pass (~1.33× total FLOPs).

**"Data parallelism is the only type that scales."** For models up to ~1B parameters, data parallelism alone works. For larger models, tensor and pipeline parallelism are necessary. Frontier models (GPT-4, LLaMA 3 70B+) use all three simultaneously.

---

### Papers

- Shoeybi, M., Patwary, M., Puri, R., LeGresley, P., Casper, J. & Catanzaro, B. -- Megatron-LM: Training Multi-Billion Parameter Language Models Using Model Parallelism. arXiv:1909.08053, 2019. Tensor + pipeline parallelism for GPT-scale models.
- Rajbhandari, S., Rasley, J., Ruwase, O. & He, Y. -- ZeRO: Memory Optimizations Toward Training Trillion Parameter Models. *SC20*. arXiv:1910.02054, 2020. ZeRO-1/2/3 optimizer state sharding.
- Narayanan, D., et al. -- Efficient Large-Scale Language Model Training on GPU Clusters Using Megatron-LM. *SC21*. arXiv:2104.04473, 2021. 3D parallelism (data + tensor + pipeline); trained GPT-3 scale models.
- Dao, T., Fu, D.Y., Ermon, S., Rudra, A. & Re, C. -- FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness. *NeurIPS 2022*. arXiv:2205.14135. IO-aware attention kernel critical for large-scale training.
- Zhao, Y., et al. -- PyTorch FSDP: Experiences on Scaling Fully Sharded Data Parallel. arXiv:2304.11277, 2023. PyTorch-native ZeRO-3 implementation.

---

### Study materials

- **Blog:** Lilian Weng, "Techniques for Training Large Neural Networks" (lilianweng.github.io, 2021) -- comprehensive overview of data/tensor/pipeline parallelism and ZeRO.
- **Documentation:** DeepSpeed documentation (deepspeed.ai) -- ZeRO stages with worked examples and memory calculations.
- **Documentation:** PyTorch FSDP tutorial -- shows how to enable ZeRO-3 style sharding in native PyTorch.

---

### Read next

- [[5.7 Training Stability]] -- distributed training introduces new failure modes: gradient spikes propagate across all replicas, and communication bugs can produce silent numerical errors.
- [[7.4 Attention Kernels]] -- FlashAttention is the most impactful single optimization for both training and inference throughput.

---

## 5.7 Training Stability

**Tags:** `[CANON]` `[SURFACE]`
**Prerequisites:** [[3.7 Training Mechanics]], [[3.8 Gradient Pathologies]], [[5.6 Distributed Training]]
**Builds toward:** [[5.8 Base-Model Evaluation]]

---

### L1

Training a large language model takes weeks to months and costs millions of dollars. A loss spike midway through training -- where the loss suddenly jumps up instead of decreasing -- can waste days of compute and, if severe, require restarting from an earlier checkpoint. Understanding and preventing training instability is critical engineering.

The main causes of instability are: **gradient spikes** (sudden large gradients from a pathological batch), **learning rate issues** (too high → divergence, too low → no progress), **numerical overflow or underflow** (especially with fp16 training), and **optimizer state corruption** (Adam's second moment estimates can become poorly calibrated after a distribution shift).

The main tools are: **gradient clipping** (rescale gradients if norm exceeds a threshold), **mixed-precision training** (bf16 for most operations, fp32 for optimizer state), **learning rate warmup** (ramp up slowly at the start), and **checkpoint management** (save frequently and roll back if a spike isn't recovering).

---

### L2

**Loss spikes.** Sudden increases in training loss that can be 2-10× above the previous value. Some spikes recover (the optimizer finds its way back) and some don't (training diverges or settles at a worse loss). Common causes: a batch with extreme outlier examples, learning rate that's too high for the current point in loss landscape, or catastrophic forgetting during a distribution shift in the data pipeline.

**Mixed-precision training.**
- fp32 (32-bit float): standard precision; holds the full range, no overflow risk.
- fp16 (16-bit float): range up to ~65,504. Gradients in fp16 can underflow to 0 (values < 6×10^{-8}). Loss scaling required: multiply loss by scale factor S before backward, divide gradients by S before optimizer step.
- bf16 (bfloat16): same exponent range as fp32 but fewer mantissa bits. No underflow problem. Became the standard for LLM training after 2021.

**Loss scaling for fp16.** If using fp16 activations and gradients: multiply the scalar loss by S (commonly S=2^15 or adaptive), compute the backward pass in fp16, check if any gradients are inf/nan (if so, skip the step and reduce S), divide by S before optimizer step.

**Learning rate warmup.** Standard: linearly increase LR from 0 to LR_max over N_warmup steps (typically 1000-4000), then cosine decay to LR_min ≈ 0.1 × LR_max. Large initial steps with Adam's miscalibrated moment estimates cause divergence; warmup prevents this.

**Gradient clipping.** Clip to global norm ≤ 1.0. If ‖g‖₂ > 1.0, rescale: g ← g × 1.0 / ‖g‖₂. Prevents catastrophic updates from occasional gradient spikes.

---

### L3

**Why bf16 solved the fp16 instability.** fp16 has 5 exponent bits (range 2^{-14} to 2^{15} = 65504) and 10 mantissa bits. Small gradients can underflow to exactly 0 in fp16. bf16 has 8 exponent bits (same range as fp32: 2^{-126} to 2^{127}) and 7 mantissa bits. The same small gradient that underflows in fp16 is representable in bf16. This is why bf16 training doesn't require loss scaling.

**The optimizer state precision issue.** Even in bf16 training, optimizer states (fp32 copy of weights, Adam's m and v) are kept in fp32. The weight update is computed in fp32 and then cast to bf16 for storage. This prevents catastrophic precision loss in the optimizer.

**Loss spike detection and recovery.** Standard practice: save checkpoints every 500-1000 steps. If a loss spike doesn't recover within 100 steps, roll back to the last good checkpoint. Some papers (Gopher, LLaMA 3) describe implementing automated spike detection and rollback. The decision threshold is typically: if loss > (best_loss × 1.5) for more than K steps, roll back.

**The Llama 3 anomalous loss spike.** Meta's LLaMA 3 paper describes handling more than 50 loss spikes during training. They found that most spikes were caused by batches with highly duplicated or low-perplexity documents in the data pipeline and implemented filtering to remove such batches. This is a good example of how training stability requires both engineering (gradient clipping, bf16) and data engineering (finding batches that cause spikes).

---

### L4

**The fp16 instability era (2019-2021).** Training in fp16 was the standard for efficiency but was fragile: loss scaling, overflow checking, and frequent NaN recovery were all necessary. Many training runs required manual intervention.

**bf16 changes everything (2022+).** Google's TPUs had supported bf16 since early on. When NVIDIA A100s added bf16 support (2020) and the community widely adopted it by 2022, training stability improved dramatically. Most frontier LLM training now uses bf16 for activations and gradients.

**FlashAttention's stability benefit.** The original FlashAttention paper noted that the tiled attention computation, being exactly equivalent to standard attention, produces no numerical errors. Earlier approximate attention implementations could introduce numerical instabilities.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

# Demonstrate training stability concepts:
# 1. fp16 underflow problem vs bf16 solution
# 2. Loss scaling for fp16
# 3. Gradient norm monitoring during a simulated training run

# --- fp16 vs bf16 dynamic range ---
print("=== fp16 vs bf16 precision comparison ===\n")

# fp16: max = 65504, min normal = 6.1e-5, min subnormal = 6e-8
# bf16: max = 3.4e38, min normal = 1.2e-38 (same as fp32)

test_values = [1e-7, 1e-6, 1e-5, 1e-4, 1e-3, 0.1, 1.0, 100.0, 65000.0, 70000.0]

print("Value       | fp16 representation | bf16 approx (8-bit exp) | Underflows?")
print("-" * 80)
for v in test_values:
    # fp16: cast to float16
    fp16_val = float(np.float16(v))
    fp16_underflow = (fp16_val == 0) and (v != 0)
    fp16_overflow  = (fp16_val == np.inf)

    # bf16 approximation: same range as fp32 (no underflow for normal values)
    bf16_underflow = abs(v) < 1.2e-38  # effectively never for gradients
    bf16_note = "OK (bf16 range = fp32 range)"

    status = "UNDERFLOW (0)" if fp16_underflow else ("OVERFLOW (inf)" if fp16_overflow else "OK")
    print("  %9.2e | fp16: %-15s | %-23s | %s" % (
        v, "%.6g" % fp16_val if not fp16_overflow else "inf", bf16_note,
        "YES -- fp16 loses signal" if fp16_underflow else ""))

print()
print("Typical LLM gradients are 1e-4 to 1e-6.")
print("In fp16, values below 6e-5 can underflow to 0 -- gradients are lost.")
print("bf16 has fp32 exponent range: no underflow for any gradient in practice.\n")

# --- Loss scaling for fp16 ---
print("=== Loss scaling: how fp16 training avoids underflow ===\n")

scale_factor = 2.0 ** 15   # = 32768, a typical loss scale

# Simulate small gradient that would underflow in fp16
true_grad = np.array([1e-6, 5e-7, 3e-6, 1.2e-5])

# Without loss scaling: gradient underflows
grad_fp16_unscaled = np.float16(true_grad)
print("True gradient:         %s" % ["%.2e" % v for v in true_grad])
print("fp16 (no scaling):     %s  <-- underflows!" % ["%.2e" % float(v) for v in grad_fp16_unscaled])

# With loss scaling: multiply loss by S before backward, divide gradient by S after
grad_scaled   = true_grad * scale_factor
grad_fp16_sc  = np.float16(grad_scaled)
grad_recovered = np.array([float(v) for v in grad_fp16_sc]) / scale_factor
print("fp16 (loss scale=%g): %s  <-- signal preserved" % (
    scale_factor, ["%.2e" % v for v in grad_recovered]))
print()

# --- Gradient norm monitoring: simulate 200 steps of training ---
print("=== Simulated training: gradient norm over steps ===\n")

# Simulate a 10-param model training with occasional gradient spikes
n_steps = 200
n_params = 10
w = rng.normal(0, 1, n_params)

grad_norms = []
losses = []
clip_threshold = 1.0
n_clips = 0

for step in range(n_steps):
    # Simulate gradient (normally distributed, with occasional spike)
    if step in [40, 85, 150]:    # simulate 3 gradient spikes
        g = rng.normal(0, 20, n_params)     # 20x normal magnitude
    else:
        g = rng.normal(0, 0.5, n_params)

    gnorm = np.linalg.norm(g)
    grad_norms.append(gnorm)

    # Gradient clipping
    if gnorm > clip_threshold:
        g = g * clip_threshold / gnorm
        n_clips += 1

    # Simulate loss (decreasing trend + noise + spikes)
    base_loss = 2.0 * np.exp(-step * 0.015) + 0.5
    loss = base_loss + 0.05 * rng.normal()
    if step in [40, 85, 150]:
        loss += 0.5  # loss spike at same steps as gradient spike
    losses.append(loss)

    w -= 0.01 * g   # SGD update

print("Step | Loss   | Grad norm | Clipped?")
print("-" * 45)
selected = [0, 20, 40, 41, 50, 80, 85, 86, 100, 150, 151, 199]
for s in selected:
    is_clipped = grad_norms[s] > clip_threshold
    print("  %3d | %.4f | %9.4f | %s" % (
        s, losses[s], grad_norms[s],
        "YES -- clipped to 1.0" if is_clipped else "no"))

print()
print("Steps with gradient spikes (40, 85, 150): grad norm >> 1.0, loss spikes.")
print("Gradient clipping limits the update magnitude, allowing recovery.")
print("Total steps with clipping: %d / %d (%.1f%%)" % (
    n_clips, n_steps, 100 * n_clips / n_steps))
print()
print("Monitoring gradient norm is the primary signal for training health.")
print("If clipping rate > 10%%, learning rate or architecture may need adjustment.")
```

---

### Common misconceptions

**"Loss spikes always indicate a bug."** Loss spikes are common in large-scale training and usually self-recover. Meta reported > 50 spikes during LLaMA 3 training. The question is whether the spike recovers (loss returns to trend within a few hundred steps) or diverges. Persistent divergence may indicate a bug; a transient spike does not.

**"Gradient clipping prevents all instability."** Clipping prevents large parameter updates but doesn't address the root cause of gradient spikes. If spikes are frequent, the learning rate may be too high, a data issue may exist, or the architecture may have instabilities (e.g., no warm-up, poorly initialized weights). Clipping is a safety net, not a fix.

**"Mixed precision always uses fp16."** In 2024, bf16 is the dominant choice for most LLM training on NVIDIA GPUs (A100/H100), AMD, and Google TPUs. fp16 is still used for some inference quantization schemes, but bf16 has replaced fp16 for training because it eliminates the loss scaling overhead and produces more stable training.

**"Training instability only happens with large models."** Instability can happen at any scale. Small models with high learning rates, poor initialization, or pathological data batches can also diverge. Stability practices (warmup, clipping, bf16) are useful even for small-scale training.

---

### Papers

- Ott, M., et al. -- Scaling Neural Machine Translation. *ACL WMT 2018*. arXiv:1806.00187. Early work on fp16 training stability; introduced loss scaling.
- Micikevicius, P., et al. -- Mixed Precision Training. *ICLR 2018*. arXiv:1710.03740. Systematic treatment of fp16 mixed precision; loss scaling algorithm.
- Dubey, A., et al. -- The Llama 3 Herd of Models. arXiv:2407.21783, 2024. Documents >50 gradient spikes and the spike detection/recovery procedures used in production training.
- Wortsman, M., et al. -- Small-scale proxies for large-scale Transformer training instabilities. arXiv:2309.14322, 2023. Studies training instability in a controllable small-scale setting.

---

### Study materials

- **Documentation:** NVIDIA Mixed Precision Training guide -- explains loss scaling, when to use fp16 vs bf16, and common failure modes.
- **Blog:** EleutherAI, "How to Train Really Large Models on Many GPUs" -- practical guide from the group that trained GPT-Neo and GPT-J; covers stability, monitoring, and recovery.

---

### Read next

- [[5.8 Base-Model Evaluation]] -- after a stable training run, evaluating the resulting model to check if it's actually improving as expected.
- [[3.7 Training Mechanics]] -- the optimizer-level training mechanics that interact with stability: gradient clipping, weight decay, learning rate schedule.

---

## 5.8 Base-Model Evaluation

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[5.1 The Pretraining Objective]], [[2.6 Evaluation Metrics]], [[1.4 Information Theory]]
**Builds toward:** [[6.1 The Base-to-Assistant Gap]], [[11.1 Evaluation]]

---

### L1

After pretraining, you have a base model -- a transformer that has learned to predict the next token across a huge corpus. Before spending weeks on fine-tuning and RLHF, you need to know: is this model actually good? Is it better than the previous checkpoint? Better than competing models?

The primary metric is **perplexity**: how surprised is the model by the test data? Formally, perplexity is the exponent of the cross-entropy loss -- a model that assigns average probability P to each token has perplexity 1/P. Lower perplexity = model is less surprised = model has learned the language better. A language model that assigns uniform probability over a 50,000-word vocabulary would have perplexity 50,000. A good LLM on English text achieves perplexity 5-15.

But perplexity on a held-out slice of the training distribution tells you only so much. A model can have excellent perplexity on web text while still failing at arithmetic, factual recall, or reasoning. So the second layer of evaluation is **zero-shot and few-shot benchmarks**: present the model with a task description and test examples, and measure performance without any fine-tuning.

The key insight: these two evaluation layers measure different things. Perplexity measures how well the model has learned the distribution of the training data. Downstream benchmarks measure how well the model has acquired capabilities as a side effect. Both matter, and they don't always agree.

---

### L2

**Perplexity.** For a test corpus of T tokens x₁,...,xT:

    PPL = exp(-(1/T) Σ_{t=1}^T log P(x_t | x_{<t}))

PPL is the geometric mean inverse probability assigned to each token. Equivalently:

    PPL = exp(L_CLM)

where L_CLM is the average cross-entropy loss per token.

PPL is typically computed on:
- A held-out slice of the training distribution (e.g., 5% of web text, not seen during training)
- A fixed evaluation corpus (Penn Treebank, WikiText-103, etc.)
- Domain-specific corpora (Pile test split, by domain)

**Zero-shot evaluation.** Present the model with a task description and a test example, no training examples. The model must rely entirely on its pretrained knowledge. Example:
```
Q: What is the capital of France?
A:
```

**Few-shot evaluation.** Provide k examples (demonstrations) in the context before the test example. The model uses in-context learning to adapt to the task format. Example with k=2:
```
Q: Capital of Germany? A: Berlin
Q: Capital of Japan? A: Tokyo
Q: Capital of France? A:
```

**Standard benchmarks for base models:**
- **MMLU** (Massive Multitask Language Understanding): 57 subjects, 4-way multiple choice
- **HellaSwag**: commonsense NLI completion (is this sentence plausible?)
- **WinoGrande**: Winograd schemas for commonsense reasoning
- **ARC (Easy/Challenge)**: grade-school science questions
- **BoolQ**: yes/no questions
- **TruthfulQA**: questions where a poorly calibrated model gives false answers

---

### L3

**The PPL and benchmark disconnect.** A model with better perplexity on web text may not have better few-shot benchmark accuracy, and vice versa. The disconnect arises because:
1. Benchmark tasks have a specific format (multiple-choice, cloze, etc.) that may not be common in pretraining data.
2. Perplexity weights all tokens equally; benchmarks weight the answer tokens only.
3. A model may learn language well but not learn specific factual content.

**Calibration of a base model.** A base model's output probabilities may not be well-calibrated -- a model that assigns P=0.7 to an answer may be wrong 50% of the time. Calibration matters: a badly calibrated model may choose wrong answers even if it assigns higher probability to them than to competing options. Calibration is measured by Expected Calibration Error (ECE).

**Token probability vs choice probability.** For multiple-choice questions, there are two evaluation modes:
1. **Completion scoring**: compute P(answer_text | question_prefix) for each option, pick the highest.
2. **Generation**: have the model generate freely and check if it generates the correct answer.

Completion scoring (used in most base model evals) is more reliable because it doesn't require the model to follow instructions (which a base model may not do well). This is a critical implementation detail.

**Per-domain perplexity.** Because the training mixture includes diverse domains, per-domain PPL can reveal weaknesses. A model might have excellent overall PPL but high PPL on code or math -- indicating the mixture underrepresented those domains.

---

### L4

**The perplexity-as-proxy era.** Until ~2020, perplexity on Penn Treebank or WikiText was the standard language model metric. The field was unified around a single number. Different models could be directly compared.

**The few-shot era (GPT-3, 2020).** GPT-3's few-shot learning demonstrated that base models could be evaluated on a wide variety of tasks without fine-tuning. This launched the current regime of evaluating base models on dozens of benchmarks simultaneously. The challenge: no single benchmark is definitive.

**MMLU and the knowledge benchmark standard.** Hendrycks et al.'s MMLU (2021) became a de facto standard for measuring "knowledge" -- covering 57 academic subjects from elementary to professional. Every major model release reports MMLU scores. The limitation: MMLU may partially measure reasoning format familiarity, not just knowledge.

**Benchmark saturation and contamination.** By 2024, GPT-4 class models are near-saturated on many benchmarks (MMLU > 85%, HellaSwag > 90%). This creates pressure to develop harder benchmarks (GPQA -- graduate-level questions; FrontierMath -- research math; ARC-AGI for abstract reasoning). Simultaneously, contamination -- test examples appearing in pretraining data -- inflates benchmark scores and creates confusion about true capability.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

def softmax(logits):
    logits = logits - logits.max()
    e = np.exp(logits)
    return e / e.sum()

def perplexity_from_log_probs(log_probs):
    """PPL = exp(-mean(log_probs))"""
    return float(np.exp(-np.mean(log_probs)))

# Vocabulary and simple LM setup
V = 100    # small vocabulary for demonstration

# --- Perplexity on different quality models ---
print("=== Perplexity: what the numbers mean ===\n")

# Simulate 1000-token test sequences and different model quality levels
n_tokens = 1000
true_targets = rng.integers(0, V, n_tokens)

def simulate_log_probs(targets, quality="random"):
    """
    Simulate log P(target | context) for different model quality levels.
    quality: 'random', 'uniform', 'good', 'excellent'
    """
    log_probs = []
    for target in targets:
        if quality == "random":
            # Random logits: assigns ~1/V to each token
            logits = rng.normal(0, 1, V)
        elif quality == "uniform":
            # Exactly uniform: P(each token) = 1/V
            logits = np.zeros(V)
        elif quality == "good":
            # 50% probability on correct token, 50% spread across rest
            logits = rng.normal(0, 0.5, V)
            logits[target] += 2.0
        elif quality == "excellent":
            # 90% probability on correct token
            logits = rng.normal(0, 0.3, V)
            logits[target] += 5.0

        probs = softmax(logits)
        log_probs.append(float(np.log(probs[target] + 1e-9)))
    return np.array(log_probs)

print("Model quality  | Avg P(correct) | PPL     | Interpretation")
print("-" * 75)
for quality, desc in [
    ("random",    "Random model (1/V chance)"),
    ("uniform",   "Uniform prior (exactly 1/V)"),
    ("good",      "Good model (~50% correct)"),
    ("excellent", "Excellent model (~90% correct)"),
]:
    lp = simulate_log_probs(true_targets, quality)
    ppl = perplexity_from_log_probs(lp)
    avg_p = float(np.exp(lp).mean())
    print("  %-14s | %14.4f | %7.2f | %s" % (quality, avg_p, ppl, desc))

print()
print("Uniform prior PPL = V = %d (confirms PPL = effective vocab size)." % V)
print("Excellent model PPL ~1/0.9 ~1.1 (nearly certain about next token).\n")

# --- Few-shot completion scoring for multiple choice ---
print("=== Few-shot completion scoring ===\n")
print("Score each multiple-choice option by P(option | question).")
print("Choose the option with highest score.\n")

# Simulate a 4-way multiple choice question
# (A real model would produce logits over the vocabulary; we simulate that)
def score_option(option_text, context, model_quality):
    """Returns log P(option_text | context) -- sum of token log-probs."""
    n_tokens_opt = max(1, len(option_text.split()))
    total_log_p = 0.0
    for _ in range(n_tokens_opt):
        logits = rng.normal(0, 1, V)
        if model_quality == "good":
            # "good" model gives slightly higher prob to a plausible answer
            logits[0] += 1.5   # assume correct answer uses token 0
        probs = softmax(logits)
        total_log_p += float(np.log(probs[0] + 1e-9))
    return total_log_p / n_tokens_opt   # average log-prob per token (length-normalize)

questions = [
    {
        "question": "What is 2 + 2?",
        "options": ["3", "4", "5", "6"],
        "correct": 1,   # index of correct answer ("4")
    },
    {
        "question": "The capital of France is:",
        "options": ["London", "Berlin", "Paris", "Madrid"],
        "correct": 2,
    },
]

for model_q in ["random", "good"]:
    correct = 0
    print("Model quality: '%s'" % model_q)
    for q_dict in questions:
        scores = [
            score_option(opt, q_dict["question"], model_q)
            for opt in q_dict["options"]
        ]
        pred = int(np.argmax(scores))
        is_correct = (pred == q_dict["correct"])
        correct += int(is_correct)
        print("  Q: %s" % q_dict["question"])
        print("    Scores: " + "  ".join(
            "(%s: %.3f%s)" % (q_dict["options"][i], scores[i],
                              " <--" if i == q_dict["correct"] else "")
            for i in range(len(scores))))
        print("    Predicted: '%s'  Correct: '%s'  %s" % (
            q_dict["options"][pred], q_dict["options"][q_dict["correct"]],
            "CORRECT" if is_correct else "WRONG"))
    print("  Accuracy: %d/%d = %.0f%%\n" % (correct, len(questions), 100 * correct / len(questions)))

# --- Per-domain perplexity ---
print("=== Per-domain perplexity: finding mixture weaknesses ===\n")

domains = ["web_text", "code", "math", "books", "academic"]
# Simulate different model quality per domain (based on mixture proportions)
domain_quality = {
    "web_text": "excellent",   # well-represented
    "code":     "good",        # moderately represented
    "math":     "random",      # underrepresented -- high PPL
    "books":    "good",
    "academic": "random",      # underrepresented -- high PPL
}

print("%-15s | PPL     | Issue?" % "Domain")
print("-" * 40)
for domain in domains:
    lp = simulate_log_probs(rng.integers(0, V, 500), domain_quality[domain])
    ppl = perplexity_from_log_probs(lp)
    flag = " <-- high PPL -- underrepresented?" if ppl > 50 else ""
    print("  %-13s | %7.2f |%s" % (domain, ppl, flag))

print()
print("High per-domain PPL reveals which domains were underrepresented in training.")
print("Use this to adjust the data mixture for the next training run.")
```

---

### Common misconceptions

**"Lower perplexity always means a better model."** Better perplexity on the same distribution = better language model for that distribution. But the distribution matters: a model fine-tuned on legal documents has low PPL on legal text but may have higher PPL on general web text. "Better" depends on what distribution you care about.

**"MMLU score is the definitive intelligence measure."** MMLU measures knowledge across 57 academic subjects in multiple-choice format. It correlates with many capabilities but misses others: creative reasoning, open-ended generation quality, instruction following, mathematical proof, code execution. No single benchmark captures the full picture.

**"A base model can be evaluated the same way as an instruction-tuned model."** Base models should be evaluated primarily with completion scoring (for multiple choice) and perplexity. Instruction-following benchmarks (MMLU with chat format, MT-Bench) are unreliable for base models because base models don't follow instructions -- they continue text. Always use the appropriate evaluation mode for the model type.

**"Zero-shot performance tells you the model's true capability."** Few-shot performance is often substantially higher than zero-shot for base models. The model can use the examples to infer the task format. "Zero-shot" performance depends heavily on the prompt format -- small changes to the question phrasing can drastically change results on a base model.

---

### Papers

- Hendrycks, D., et al. -- Measuring Massive Multitask Language Understanding. *ICLR 2021*. arXiv:2009.03300. MMLU benchmark; de facto standard for base model knowledge evaluation.
- Zellers, R., et al. -- HellaSwag: Can a Machine Really Finish Your Sentence? *ACL 2019*. arXiv:1905.07830. Commonsense NLI benchmark that fooled BERT.
- Brown, T., et al. -- Language Models are Few-Shot Learners. *NeurIPS 2020*. arXiv:2005.14165. GPT-3; established few-shot prompting as a base model evaluation paradigm.
- Liang, P., et al. -- Holistic Evaluation of Language Models. arXiv:2211.09110, 2022. HELM; proposed standardized, multi-metric evaluation with contamination tracking.
- Gao, L., et al. -- A Framework for Few-Shot Language Model Evaluation. *Zenodo*, 2021. The lm-evaluation-harness; standard open-source tool for base model evaluation.

---

### Study materials

- **Tool:** EleutherAI's lm-evaluation-harness (GitHub: EleutherAI/lm-evaluation-harness) -- the most widely used open-source evaluation framework; supports 200+ tasks.
- **Leaderboard:** Open LLM Leaderboard (huggingface.co/spaces/HuggingFaceH4/open_llm_leaderboard) -- standardized benchmarks for open-source models using the evaluation harness.
- **Blog:** "Don't Trust the LLM Benchmarks" (various, 2023-2024) -- skeptical analysis of benchmark contamination and saturation; important for understanding the limitations of current evaluations.

---

### Read next

- [[6.1 The Base-to-Assistant Gap]] -- why a well-evaluated base model still doesn't follow instructions, and what post-training does.
- [[11.1 Evaluation]] -- the full evaluation landscape including instruction-tuned model evaluations, human preference studies, and arena-based ranking.
