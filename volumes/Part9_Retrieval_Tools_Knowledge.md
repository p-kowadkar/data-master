# Part 9 -- Retrieval, Tools & Knowledge

## 9.1 Embeddings for Retrieval

### L1 -- 5-Minute Intuition
Text can be mapped to a point in high-dimensional space so that semantically similar sentences land near each other. That's an embedding. Search becomes "find the nearest points to my query embedding" -- which works across paraphrase, synonyms, and even languages. Dense embeddings (a single vector per text) capture meaning; sparse embeddings (mostly zero, nonzero only on matching words) capture exact term overlap. Modern retrieval uses both.

### L2 -- Engineer's Model
**Dense embeddings**: a small bi-encoder (e.g., BERT-derived) maps a query and each document independently to vectors. Similarity is a dot product or cosine similarity. Fast at query time (precompute all doc embeddings; lookup is one matrix multiply). Training objective: contrastive loss pulling positive pairs together and pushing negatives apart.

**Sparse embeddings**: BM25 is the classic algorithm -- term frequency weighted by inverse document frequency (IDF), normalized for document length. Fast via inverted index. Fails on paraphrase (exact term mismatch). SPLADE (2021) generates learned sparse vectors: a BERT model outputs a weight for each vocab token, zeroing most out.

**Choosing similarity metric**: cosine for unit-normalized embeddings (direction only); dot product for embeddings where magnitude encodes relevance; L2 for non-normalized image embeddings. Most text embedding APIs normalize to unit sphere, so cosine and dot product are equivalent.

**Embedding model families**: E5 and BGE are the dominant open-weight families; they train with hard negative mining on MS-MARCO and similar datasets. Longer embeddings (3584d for GTE-Qwen2) encode more information but cost more storage and search latency.

### L3 -- Full Math
Contrastive learning objective (NT-Xent / InfoNCE):

```
L = -log exp(sim(q, d+)/tau) / sum_{d' in batch} exp(sim(q, d')/tau)
```

where tau is temperature, d+ is the positive (relevant) document, and the denominator sums over all documents in the batch (most are negatives). Minimizing it maximizes a lower bound on the mutual information between query and document representations: I(q; d) >= log(B) - L, with B candidates in the batch.

BM25 score for query Q and document D:

```
BM25(Q, D) = sum_{t in Q} IDF(t) * (tf(t,D) * (k1+1)) / (tf(t,D) + k1*(1-b+b*|D|/avgdl))
```

IDF(t) = log((N - df(t) + 0.5)/(df(t) + 0.5) + 1)

Typical values: k1 in [1.2, 2.0], b=0.75.

### L4 -- Research & History
- **BM25 (Robertson et al., 1994)**: still the dominant sparse baseline; MSMARCO leaderboard: BM25 outperforms many dense models without fine-tuning.
- **DPR (Karpukhin et al., 2020)**: dense passage retrieval with BERT bi-encoder; showed dense retrieval can beat BM25 on open-domain QA.
- **SPLADE (Formal et al., 2021)**: learned sparse representations via regularized BERT; combines dense semantic coverage with sparse efficiency.
- **E5 (Wang et al., 2022)**: weakly-supervised contrastive learning at scale; consistently strong on MTEB.
- **BGE-M3 (Chen et al., 2024)**: multi-lingual, multi-granularity, multi-function -- supports dense, sparse, and colbert-style late interaction simultaneously.

**Common misconception**: "Dense retrieval always beats BM25." On domain-specific corpora with specialized terminology, BM25 often wins because the bi-encoder hasn't seen those exact terms during training. Hybrid retrieval is the safe default.

### L5 -- Runnable Python

```python
import numpy as np
import math

rng = np.random.default_rng(42)

def cosine_sim(a, b):
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9))

# Simulated embedding corpus (in production: call E5/BGE API)
d = 768
corpus = [
    "The transformer architecture uses self-attention mechanisms",
    "LoRA adds low-rank adapter matrices for parameter-efficient fine-tuning",
    "Quantization reduces model size by using lower numerical precision",
    "Vector databases store embeddings for fast approximate nearest neighbor search",
    "BM25 is a sparse retrieval algorithm based on term frequency weighting",
    "Knowledge distillation trains a small student to mimic a large teacher model",
]
n_docs = len(corpus)

doc_embeddings = rng.normal(0, 1, (n_docs, d)).astype(np.float32)
doc_embeddings /= np.linalg.norm(doc_embeddings, axis=1, keepdims=True)

# Query: similar to doc[3] (vector databases + retrieval)
query_emb = 0.85 * doc_embeddings[3] + 0.15 * rng.normal(0, 1, d).astype(np.float32)
query_emb /= np.linalg.norm(query_emb)

sims = [(i, cosine_sim(query_emb, doc_embeddings[i])) for i in range(n_docs)]
sims.sort(key=lambda x: -x[1])

print("Dense retrieval results (cosine similarity):")
for rank, (idx, sim) in enumerate(sims):
    print("  Rank {:d}: [{:.4f}] {}".format(rank + 1, sim, corpus[idx][:55]))

# BM25 sparse retrieval
def tokenize(text):
    return text.lower().replace(",", "").split()

def compute_idf(corpus_tokens, n_docs):
    df = {}
    for toks in corpus_tokens:
        for t in set(toks):
            df[t] = df.get(t, 0) + 1
    return {t: math.log((n_docs - f + 0.5) / (f + 0.5) + 1) for t, f in df.items()}

def bm25(q_tokens, d_tokens, idf, avgdl, k1=1.5, b=0.75):
    dl = len(d_tokens)
    tf = {}
    for t in d_tokens:
        tf[t] = tf.get(t, 0) + 1
    score = 0.0
    for t in q_tokens:
        if t not in idf:
            continue
        f = tf.get(t, 0)
        score += idf[t] * (f * (k1 + 1)) / (f + k1 * (1 - b + b * dl / avgdl))
    return score

corpus_tokens = [tokenize(doc) for doc in corpus]
query_tokens = tokenize("vector database approximate nearest neighbor search")
avgdl = sum(len(t) for t in corpus_tokens) / n_docs
idf = compute_idf(corpus_tokens, n_docs)

bm25_scores = [(i, bm25(query_tokens, corpus_tokens[i], idf, avgdl)) for i in range(n_docs)]
bm25_scores.sort(key=lambda x: -x[1])

print("\nBM25 sparse retrieval results:")
for rank, (idx, score) in enumerate(bm25_scores):
    print("  Rank {:d}: [{:.4f}] {}".format(rank + 1, score, corpus[idx][:55]))

# Embedding model families
print("\nEmbedding model families (representative -- verify at MTEB leaderboard):")
print("{:<22s} {:>5s} {:>18s}  {:s}".format("Model", "Dim", "Source", "Notes"))
for row in [
    ("E5-large-v2",    "1024", "Microsoft",   "Strong MTEB baseline"),
    ("BGE-M3",         "1024", "BAAI",         "Multilingual + sparse"),
    ("GTE-Qwen2-7B",   "3584", "Alibaba",      "Long-context capable"),
    ("text-emb-3-sm",  "1536", "OpenAI",       "API-only, fast"),
]:
    print("  {:<22s} {:>5s} {:>18s}  {:s}".format(*row))

# Memory footprint
print("\nStorage cost at 1M documents (fp32):")
for dim in [768, 1024, 1536, 3584]:
    gb = 1_000_000 * dim * 4 / 1e9
    print("  d={:5d}: {:.2f} GB".format(dim, gb))
```

### Papers
- Karpukhin et al., "Dense Passage Retrieval for Open-Domain Question Answering" (DPR, 2020)
- Formal et al., "SPLADE: Sparse Lexical and Expansion Model for First Stage Ranking" (2021)
- Wang et al., "Text Embeddings by Weakly-Supervised Contrastive Pre-training" (E5, 2022)
- Chen et al., "BGE M3-Embedding: Multi-Lingual, Multi-Functionality, Multi-Granularity" (2024)

### Study Materials
- MTEB leaderboard (Massive Text Embedding Benchmark)
- Hugging Face Sentence Transformers documentation
- Pinecone "What is a Vector Embedding?" guide

### Common Misconceptions
- "Bigger embedding dimension always means better quality" -- past a point, dimension adds storage and latency cost without proportional quality gain. BGE-base at 768d often matches much larger models.
- "Cosine and dot product are always interchangeable" -- only when vectors are unit-normalized. Raw (non-normalized) embeddings need L2 or raw dot product.

### Read Next
- 9.2 Vector Search (how you find the nearest embeddings at scale)
- 9.3 RAG (embeddings are the foundation of retrieval-augmented generation)
- 4.2 Tokenization & Embeddings (input embeddings vs. sentence embeddings)

---

## 9.2 Vector Search

### L1 -- 5-Minute Intuition
With 1 million documents and 1024-dimensional embeddings, brute-force search (compute cosine to all 1M vectors) takes ~1 second per query. Approximate nearest neighbor (ANN) algorithms trade a small amount of recall for 10-100x speedups by searching smarter, not harder. HNSW builds a multi-layer proximity graph; IVF clusters the corpus and only searches relevant cells; PQ compresses vectors to bytes to make the distance computation faster and smaller.

### L2 -- Engineer's Model
**HNSW (Hierarchical Navigable Small World)**: builds a hierarchy of proximity graphs. Top layers have few nodes and long-range edges (fast traversal). Bottom layers are dense with short-range edges (precise). Search starts at the top, greedily walks toward the query, then descends. Build is O(N log N). Query is approximately O(log N). Controlled by M (max connections per node) and ef (search width at query time).

**IVF (Inverted File Index)**: clusters the corpus into cells with k-means (Voronoi partitions). At query time, find the n_probe nearest cluster centroids, then exhaustively search only those cells. Parameter: n_probe controls recall vs. speed tradeoff. Often combined with PQ for the within-cell search.

**PQ (Product Quantization)**: splits each d-dimensional vector into M subvectors of d/M dims each. Each subspace is independently clustered into k* centroids. A vector is encoded as M code words (one per subspace). Storage: M bytes per vector instead of d*4 bytes. At query time: precompute distances from query to all centroids per subspace (M * k* distance computations), then reconstruct any full distance as a sum of lookups.

**HNSW vs IVF**: HNSW has better recall at same speed; IVF is better for very large datasets where adding HNSW's graph becomes expensive. Both support PQ compression on top.

### L3 -- Full Math
IVF recall estimate: with K cells of about N/K vectors each, probing n_p cells scans approximately n_p * N / K candidates. A neighbor is found when its cell is among those probed. Picking cells at random would give recall n_p / K; picking the nearest centroids does much better, though farther neighbors are typically missed more often. There is no simple closed form, so measure recall against brute force.

PQ reconstruction error: each of the M subvectors (d/M dims) is quantized on its own, so total MSE is the sum of the M per-subspace errors. It falls with more centroids k*, and at fixed k* with more subspaces M, because each vector then gets more bits (M * log2(k*)).

Asymmetric Distance Computation (ADC): query is kept as float, database vectors are PQ-compressed. Distance between query q and database vector x_pq: estimated_dist = sum_m dist_table[m][code_m[x]], where dist_table[m][c] = ||q_m - centroid_{m,c}||^2. Precompute time: M * k* inner products. Per-comparison time: M additions (lookups only).

### L4 -- Research & History
- **NSW/HNSW (Malkov & Yashunin, 2016/2018)**: greedy graph traversal; became the de facto standard for high-recall ANN.
- **PQ (Jégou et al., 2011)**: billion-scale search on a single server; introduced the distance table lookup trick.
- **FAISS (Johnson et al., 2017)**: Facebook AI's library; GPU-accelerated HNSW, IVF, and PQ; widely used in production.
- **ScaNN (Guo et al., 2020)**: Google's anisotropic quantization optimizes for inner product specifically.
- **DiskANN (Subramanya et al., 2019)**: HNSW-like graph that fits on SSD; billion-scale search with low RAM.

**Common misconception**: "ANN algorithms always return approximate results." HNSW with high ef and M returns exact nearest neighbors in practice (recall@10 > 99.9%), though it's technically approximate. At typical production settings (recall@10 ~ 95%), there is real approximation.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def brute_force_knn(query, corpus, k=5):
    sims = corpus @ query  # dot product (assuming normalized)
    top_k = np.argsort(sims)[-k:][::-1]
    return [(int(i), float(sims[i])) for i in top_k]

# IVF: coarse quantization + exhaustive cell search
def ivf_build(corpus, n_cells=16, n_iter=20):
    n, d = corpus.shape
    center_ids = rng.choice(n, n_cells, replace=False)
    centroids = corpus[center_ids].copy()
    for _ in range(n_iter):
        dists = np.sum((corpus[:, None, :] - centroids[None, :, :]) ** 2, axis=-1)
        assignments = np.argmin(dists, axis=1)
        for c in range(n_cells):
            members = corpus[assignments == c]
            if len(members) > 0:
                centroids[c] = members.mean(axis=0)
    dists = np.sum((corpus[:, None, :] - centroids[None, :, :]) ** 2, axis=-1)
    assignments = np.argmin(dists, axis=1)
    cells = {c: np.where(assignments == c)[0].tolist() for c in range(n_cells)}
    return centroids, cells

def ivf_search(query, corpus, centroids, cells, n_probe=4, k=5):
    cell_dists = np.sum((centroids - query) ** 2, axis=1)
    probe_cells = np.argsort(cell_dists)[:n_probe]
    candidates = []
    for c in probe_cells:
        candidates.extend(cells[int(c)])
    if not candidates:
        return []
    cand_arr = corpus[candidates]
    sims = cand_arr @ query
    top_k = np.argsort(sims)[-k:][::-1]
    return [(candidates[i], float(sims[i])) for i in top_k]

# Product Quantization
def pq_build(corpus, n_sub=4, n_clusters=8, n_iter=10):
    n, d = corpus.shape
    sub_d = d // n_sub
    codebooks = []
    codes = np.zeros((n, n_sub), dtype=np.uint8)
    for m in range(n_sub):
        sub = corpus[:, m * sub_d:(m + 1) * sub_d]
        centroids = sub[rng.choice(n, n_clusters, replace=False)].copy()
        for _ in range(n_iter):
            dists = np.sum((sub[:, None, :] - centroids[None, :, :]) ** 2, axis=-1)
            assgn = np.argmin(dists, axis=1)
            for c in range(n_clusters):
                mask = assgn == c
                if mask.sum() > 0:
                    centroids[c] = sub[mask].mean(axis=0)
        dists = np.sum((sub[:, None, :] - centroids[None, :, :]) ** 2, axis=-1)
        codes[:, m] = np.argmin(dists, axis=1).astype(np.uint8)
        codebooks.append(centroids)
    return codes, codebooks

def pq_adc(query, codes, codebooks):
    n_sub = len(codebooks)
    sub_d = codebooks[0].shape[1]
    dist_tables = []
    for m, cb in enumerate(codebooks):
        q_sub = query[m * sub_d:(m + 1) * sub_d]
        dists = np.sum((cb - q_sub) ** 2, axis=1)
        dist_tables.append(dists)
    total_dists = np.zeros(len(codes), dtype=np.float32)
    for m in range(n_sub):
        total_dists += dist_tables[m][codes[:, m]]
    return -total_dists  # negate: higher = more similar

# Demo
n_corpus, d = 2000, 64
corpus = rng.normal(0, 1, (n_corpus, d)).astype(np.float32)
corpus /= np.linalg.norm(corpus, axis=1, keepdims=True)
query = rng.normal(0, 1, d).astype(np.float32)
query /= np.linalg.norm(query)

# Brute force
bf = brute_force_knn(query, corpus, k=5)
bf_ids = set(i for i, _ in bf)

# IVF
centroids, cells = ivf_build(corpus, n_cells=20, n_iter=15)
for n_probe in [1, 4, 10, 20]:
    ivf_res = ivf_search(query, corpus, centroids, cells, n_probe=n_probe, k=5)
    ivf_ids = set(i for i, _ in ivf_res)
    n_scanned = sum(len(cells[int(c)]) for c in np.argsort(
        np.sum((centroids - query) ** 2, axis=1))[:n_probe])
    recall = len(bf_ids & ivf_ids) / len(bf_ids)
    print("IVF n_probe={:2d}: recall@5={:.2f}  scanned={:4d}/{:d}".format(
        n_probe, recall, n_scanned, n_corpus))

# PQ
print()
codes, codebooks = pq_build(corpus, n_sub=4, n_clusters=16, n_iter=15)
pq_sims = pq_adc(query, codes, codebooks)
pq_top5 = set(int(i) for i in np.argsort(pq_sims)[-5:])
recall_pq = len(bf_ids & pq_top5) / len(bf_ids)
print("PQ (4 subspaces, 16 clusters): recall@5={:.2f}".format(recall_pq))

# Storage comparison
print("\nStorage per 1M vectors (d=1024):")
fp32_gb  = 1_000_000 * 1024 * 4 / 1e9
int8_gb  = 1_000_000 * 1024 * 1 / 1e9
pq4_gb   = 1_000_000 * 4   * 1 / 1e9  # 4 bytes (one code per subspace)
print("  float32:  {:.2f} GB".format(fp32_gb))
print("  int8:     {:.2f} GB".format(int8_gb))
print("  PQ (M=4): {:.4f} GB  ({:.0f}x smaller than fp32)".format(pq4_gb, fp32_gb / pq4_gb))
```

### Papers
- Malkov & Yashunin, "Efficient and Robust Approximate Nearest Neighbor Search Using HNSW" (2018)
- Jégou et al., "Product Quantization for Nearest Neighbor Search" (2011)
- Johnson et al., "Billion-scale similarity search with GPUs" (FAISS, 2017)
- Guo et al., "Accelerating Large-Scale Inference with Anisotropic Vector Quantization" (ScaNN, 2020)

### Study Materials
- FAISS documentation and wiki
- ANN benchmarks at ann-benchmarks.com
- Pinecone "What is HNSW?" technical walkthrough

### Common Misconceptions
- "HNSW always beats IVF" -- IVF+PQ scales to billions of vectors on a single GPU with FAISS; HNSW graph construction becomes expensive above ~100M vectors.
- "More clusters in IVF is always better" -- with too many clusters, cells become tiny and n_probe must increase proportionally to maintain recall, negating the speed gain.

### Read Next
- 9.1 Embeddings for Retrieval (what goes into the vector database)
- 9.3 RAG (vector search is the retrieval step in RAG)
- 7.3 KV Cache (separate use of memory; compare the memory models)

---

## 9.3 RAG (Retrieval-Augmented Generation)

### L1 -- 5-Minute Intuition
A language model's knowledge is frozen at training cutoff. RAG gives it a library card: at inference time, retrieve relevant documents, inject them into the context window, and generate an answer grounded in fresh evidence. The core pipeline is: chunk your corpus into passages, embed them, store them in a vector DB, embed the query, retrieve top-k passages, and prepend them to the prompt. Even a vanilla RAG setup dramatically reduces hallucinations on knowledge-intensive tasks.

### L2 -- Engineer's Model
**Chunking**: documents are split into overlapping passages (typical: 256-512 tokens, 32-64 token overlap). Chunk too small: individual chunks lose context. Chunk too large: retrieval is less precise and fills the context window faster. Semantic chunking splits at topic boundaries detected by embedding similarity drops.

**Retrieval modes**:
- Dense: embed query, top-k cosine search in vector DB
- Sparse: BM25 term-frequency matching (inverted index)
- Hybrid: run both, fuse scores with Reciprocal Rank Fusion (RRF)

**Reranking**: after retrieval, a cross-encoder (BERT reading query + document together) rescores top-N candidates. Much more accurate than bi-encoder retrieval but too slow to run over the full corpus.

**Advanced RAG patterns**:
- HyDE: generate a hypothetical document that would answer the query, embed that instead of the raw query (bridges vocabulary gap)
- Self-RAG: model decides whether to retrieve, evaluates retrieved docs, and iterates
- CRAG (Corrective RAG): grade the retrieval as correct/incorrect/ambiguous; if incorrect, drop the docs and search the web; if ambiguous, use both the docs and web results
- Graph-RAG: build a knowledge graph from documents; retrieve subgraphs instead of passages (better for multi-hop reasoning)

### L3 -- Full Math
RRF score for document d across ranked lists R_1, ..., R_n:

```
RRF(d) = sum_{i=1}^{n} 1 / (k + rank_i(d))
```

k=60 is the standard constant (damping factor; reduces the impact of top-1 vs top-2 differences).

Reranker cross-entropy: cross-encoder outputs score s(q, d) = sigmoid(BERT([CLS] q [SEP] d)[CLS]). Training pairs: (q, d+, d-) with binary cross-entropy loss.

Retrieval quality metrics:
- Recall@K: fraction of relevant docs appearing in top-K results
- MRR (Mean Reciprocal Rank): 1/rank of the first relevant doc, averaged over queries
- NDCG@K: normalized discounted cumulative gain, accounts for relevance grades

### L4 -- Research & History
- **RAG (Lewis et al., 2020)**: original paper; BERT-based retriever + BART generator; showed retrieval improves open-domain QA over closed-book LLMs.
- **Atlas (Izacard et al., 2022)**: simultaneously trained retriever and generator at 11B scale.
- **Self-RAG (Asai et al., 2023)**: model generates special tokens to decide when to retrieve and how to use retrieved passages.
- **CRAG (Yan et al., 2024)**: corrective retrieval; web search fallback when retrieved docs are unreliable.
- **Graph-RAG (Edge et al., 2024, Microsoft)**: entity+relationship graph from corpus; global summarization for corpus-wide questions.
- **HyDE (Gao et al., 2022)**: hypothetical document embeddings; generate then embed rather than embed raw query.

**Common misconception**: "RAG eliminates hallucination." RAG reduces factual errors on knowledge in the retrieved documents, but the model can still hallucinate by misreading the documents, ignoring them, or combining them incorrectly.

### L5 -- Runnable Python

```python
import numpy as np
import math

rng = np.random.default_rng(42)

def tokenize(text):
    return text.lower().replace(",", "").replace(".", "").split()

def compute_idf(corpus_tokens, n_docs):
    df = {}
    for toks in corpus_tokens:
        for t in set(toks):
            df[t] = df.get(t, 0) + 1
    return {t: math.log((n_docs - f + 0.5) / (f + 0.5) + 1) for t, f in df.items()}

def bm25_score(q_toks, d_toks, idf, avgdl, k1=1.5, b=0.75):
    dl = len(d_toks)
    tf = {}
    for t in d_toks:
        tf[t] = tf.get(t, 0) + 1
    score = 0.0
    for t in q_toks:
        if t not in idf:
            continue
        f = tf.get(t, 0)
        score += idf[t] * (f * (k1 + 1)) / (f + k1 * (1 - b + b * dl / avgdl))
    return score

def reciprocal_rank_fusion(ranked_lists, k=60):
    scores = {}
    for ranked in ranked_lists:
        for rank, doc_id in enumerate(ranked):
            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (k + rank + 1)
    return sorted(scores.items(), key=lambda x: -x[1])

# Corpus
corpus = [
    "Transformers use self-attention to process sequences in parallel",
    "BERT is a bidirectional transformer pretrained on masked language modeling",
    "GPT uses causal attention and autoregressive decoding for text generation",
    "RAG combines retrieval with generation to ground answers in external documents",
    "LoRA adds trainable low-rank matrices to frozen pretrained model weights",
    "Quantization reduces model precision to int8 or int4 for faster inference",
    "Vector databases store dense embeddings for approximate nearest neighbor search",
    "BM25 is a sparse retrieval algorithm using term frequency and document length",
    "RLHF aligns language models with human preferences using reward modeling",
    "Knowledge distillation trains a compact student to mimic a larger teacher model",
]
n_docs = len(corpus)
corpus_tokens = [tokenize(doc) for doc in corpus]
avgdl = sum(len(t) for t in corpus_tokens) / n_docs
idf = compute_idf(corpus_tokens, n_docs)

query = "how does retrieval augmented generation work with documents"
q_toks = tokenize(query)

# BM25 sparse retrieval
bm25_scores = [(i, bm25_score(q_toks, corpus_tokens[i], idf, avgdl)) for i in range(n_docs)]
bm25_ranked = [i for i, _ in sorted(bm25_scores, key=lambda x: -x[1])]

# Dense retrieval (simulated)
d_emb = 64
doc_embs = rng.normal(0, 1, (n_docs, d_emb)).astype(np.float32)
doc_embs /= np.linalg.norm(doc_embs, axis=1, keepdims=True)
# Make doc[3] (RAG doc) and doc[6] (vector DB) similar to query
query_emb = 0.7 * doc_embs[3] + 0.3 * doc_embs[6]
query_emb += 0.1 * rng.normal(0, 1, d_emb).astype(np.float32)
query_emb /= np.linalg.norm(query_emb)
dense_sims = [(i, float(doc_embs[i] @ query_emb)) for i in range(n_docs)]
dense_ranked = [i for i, _ in sorted(dense_sims, key=lambda x: -x[1])]

# Hybrid: RRF
rrf_results = reciprocal_rank_fusion([bm25_ranked, dense_ranked])

print("BM25 top-3:")
for rank in range(3):
    idx = bm25_ranked[rank]
    print("  {:d}: [bm25={:.3f}] {}".format(rank+1, dict(bm25_scores)[idx], corpus[idx][:58]))

print("\nDense top-3:")
for rank in range(3):
    idx = dense_ranked[rank]
    sim = dict(dense_sims)[idx]
    print("  {:d}: [cos={:.3f}] {}".format(rank+1, sim, corpus[idx][:58]))

print("\nHybrid RRF top-3:")
for rank, (idx, score) in enumerate(rrf_results[:3]):
    print("  {:d}: [rrf={:.4f}] {}".format(rank+1, score, corpus[idx][:58]))

# Chunking strategies
print("\nChunking strategies:")
strategies = [
    ("Fixed-size (512t, 64 overlap)", "Simple, fast",           "Splits mid-sentence"),
    ("Sentence splitter",             "Clean boundaries",        "Variable length"),
    ("Semantic chunking",             "Topic-coherent",          "Slow, needs embeddings"),
    ("Recursive character",           "Respects doc structure",  "Config-heavy"),
]
print("{:<33s} {:<25s} {:<25s}".format("Strategy", "Pro", "Con"))
for s, p, c in strategies:
    print("  {:<33s} {:<25s} {:<25s}".format(s, p, c))

# RAG pipeline steps with latency estimates
print("\nRAG pipeline step costs (approximate, 1M doc corpus):")
steps = [
    ("Query embedding",         "~5ms",    "One encoder forward pass"),
    ("ANN retrieval (HNSW)",    "~10ms",   "Top-100 candidates"),
    ("Reranking (cross-enc)",   "~50ms",   "Top-100 -> Top-5 rescoring"),
    ("Context assembly",        "<1ms",    "Concatenate passages"),
    ("LLM generation",          "~500ms",  "Depends on model + length"),
]
for step, latency, note in steps:
    print("  {:27s} {:8s} -- {}".format(step, latency, note))
```

### Papers
- Lewis et al., "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks" (2020)
- Asai et al., "Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection" (2023)
- Gao et al., "Precise Zero-Shot Dense Retrieval without Relevance Labels" (HyDE, 2022)
- Edge et al., "From Local to Global: A Graph RAG Approach to Query-Focused Summarization" (2024)

### Study Materials
- LangChain RAG tutorial (docs.langchain.com)
- LlamaIndex documentation on RAG pipelines
- Pinecone "RAG in Production" guide

### Common Misconceptions
- "Larger chunks = better context for the LLM" -- larger chunks dilute retrieval precision; retrieve smaller chunks, then expand context with a surrounding window at generation time.
- "RRF always outperforms pure dense retrieval" -- on narrow-domain corpora with consistent vocabulary, BM25 already finds the right documents and dense adds noise. Evaluate both before defaulting to hybrid.
- "Reranking is always worth the latency" -- only when top-k retrieval recall is the bottleneck. If BM25+dense already retrieves the right passages in top-3, a reranker adds ~50ms for minimal gain.

### Read Next
- 9.1 Embeddings for Retrieval (the bi-encoder powering dense retrieval)
- 9.2 Vector Search (the ANN index under the hood)
- 9.4 Tool Use & Function Calling (RAG is one tool among many)

---

## 9.4 Tool Use & Function Calling

### L1 -- 5-Minute Intuition
A raw LLM can only produce text. Tool use lets it reach out and actually do things: call an API, query a database, run a calculation, send a message. The model emits a structured "tool call" (function name + arguments), your code runs the function and sends back the result, and the model incorporates that result into its next response. The loop repeats until the model has enough information to answer.

### L2 -- Engineer's Model
**Schema**: you describe available tools to the model as a JSON schema listing function name, description, and parameter types. The model is trained to emit a specially-formatted token sequence when it decides to call a tool. The API either surfaces this as a structured field (OpenAI `tool_calls`) or as formatted text that your code parses.

**The tool-call loop**:
1. Send user message + tool schemas to the model
2. Model returns either a tool call or a final answer
3. If tool call: your code dispatches the function, gets result, appends both to the conversation history -- in OpenAI-style APIs, the call as an `assistant` message and the result as a `role: tool` message
4. Send updated conversation back to model
5. Repeat until final answer

**Parallel tool calls**: modern APIs (GPT-4, Claude) can emit multiple tool calls in one turn, which your code dispatches concurrently. This matters for multi-step research tasks.

**Checking a call before you run it**: what the model sends is a request, and your code decides whether to carry it out. Refuse a tool you never offered. Refuse a target that tool may not act on, too: a schema checks the shape of the arguments, but which account, file, or railway signal this call may touch is for your code to check. Send the refusal back as the tool result so the model can correct itself.

**Retries and lost replies**: a call can do its work and then lose its reply on the way back. Your retry code, or the model itself, asks again, and a second run books a second seat. The fix is an **idempotency key**: give each request an id when it is first made, keep that id on every retry, and log the ids already carried out.
- If an id is in the log, don't run it again. Return the saved result.
- A new request gets a new id, even when its arguments are identical.
- A call your own code refused never ran, so in your log its corrected version can keep the same id. Outside services can be stricter: Stripe [rejects a saved key](https://docs.stripe.com/api/idempotent_requests) that comes back with different arguments, and [asks for a new key](https://docs.stripe.com/error-low-level) once you change them.
- The call id that comes with an API's tool call is not enough on its own, because the model gets a fresh one each time it asks. Build the key from the task and the action, such as `order-812-charge`.

A.7 builds a tool registry that refuses unknown tools and badly formed arguments. The target check and the id log are yours to add.

**ReAct pattern (Reasoning + Acting)**: interleave thought steps with tool calls. The model explicitly reasons about what to call and why before each action. Improves reliability on multi-hop tasks because the model commits its reasoning to context.

### L3 -- Full Math
Tool use is a special case of constrained decoding. Given a tool schema S, the model is trained with an objective that maximizes P(tool_call | context, S) when tool use is appropriate, and P(final_answer | context, tool_results) when enough information is gathered.

In practice, tool calls are demarcated by special tokens (e.g., `<tool_call>...</tool_call>`) that the model learns to generate during fine-tuning on tool-use demonstration data. The sampling process for tool-call tokens uses the same logit computation as regular tokens but the downstream parsing differs.

Multi-tool selection: for a set of K tools, the model's probability over the possible "next action" space is:

```
P(action | context) where action in {call(tool_1, args_1), ..., call(tool_K, args_K), answer}
```

The model is not explicitly computing this probability over all possible actions -- it's autoregressively generating tokens, and the tool-call format emerges from fine-tuning.

### L4 -- Research & History
- **Toolformer (Schick et al., 2023)**: self-supervised tool-use training; model learns when and how to call tools by filtering generated API calls on whether they reduce perplexity.
- **ReAct (Yao et al., 2022)**: Reasoning + Acting; prompting pattern that interleaves thought chains with action calls.
- **OpenAI function calling (2023)**: API-level standardization of tool schemas as JSON; became the de facto industry interface.
- **Claude tool use (Anthropic, 2024)**: parallel tool calls, tool_choice forcing.
- **Berkeley Function Calling Leaderboard (BFCL)**: standard benchmark for evaluating tool-calling accuracy across models.

**Common misconception**: "The model 'knows' what a tool does just from its name." The description field in the schema is load-bearing -- vague descriptions like `"do stuff"` produce unreliable tool selection. Well-written descriptions and parameter documentation are as important as the model's size.

### L5 -- Runnable Python

```python
import json
import re

# Tool registry
TOOLS = {
    "search_docs": {
        "description": "Search the document corpus for relevant passages",
        "parameters": {"query": "string", "top_k": "integer"},
        "fn": lambda args: [
            {"id": 0, "text": "RAG combines retrieval with generation", "score": 0.92},
            {"id": 3, "text": "Vector databases store dense embeddings", "score": 0.74},
        ],
    },
    "get_weather": {
        "description": "Get the current weather for a given city",
        "parameters": {"city": "string"},
        "fn": lambda args: {"city": args.get("city", "?"), "temp_c": 22, "condition": "sunny"},
    },
    "calculate": {
        "description": "Evaluate a safe arithmetic expression",
        "parameters": {"expression": "string"},
        "fn": lambda args: {"result": 1024, "expression": args.get("expression", "")},
    },
}

def tool_schema(name, tool):
    return {
        "name": name,
        "description": tool["description"],
        "parameters": {
            "type": "object",
            "properties": {k: {"type": v} for k, v in tool["parameters"].items()},
        },
    }

def parse_tool_call(text):
    m = re.search(r'TOOL_CALL:\s*(\w+)\((.+?)\)', text, re.DOTALL)
    if not m:
        return None, None
    name = m.group(1)
    try:
        args = json.loads("{" + m.group(2) + "}")
    except Exception:
        args = {}
    return name, args

def dispatch(name, args):
    if name not in TOOLS:
        return {"error": "Unknown tool: {}".format(name)}
    return TOOLS[name]["fn"](args)

# Simulate a multi-turn tool-calling loop
simulated_model_turns = [
    'I need to search for this topic first. TOOL_CALL: search_docs("query": "RAG retrieval augmented generation", "top_k": 2)',
    'Based on the retrieved passages, RAG combines a retrieval step with text generation: documents are fetched from a corpus and injected into the context before the model answers.',
]

print("Tool-calling loop simulation:")
print("User: 'How does RAG work?'\n")
history = [{"role": "user", "content": "How does RAG work?"}]

for turn_idx, model_output in enumerate(simulated_model_turns):
    tool_name, tool_args = parse_tool_call(model_output)
    if tool_name:
        result = dispatch(tool_name, tool_args)
        print("Turn {:d} -- TOOL CALL: {}({})".format(turn_idx + 1, tool_name, json.dumps(tool_args)))
        print("         Result: {}".format(json.dumps(result)[:90]))
        history.append({"role": "assistant", "content": model_output})
        history.append({"role": "tool", "tool_name": tool_name, "content": json.dumps(result)})
    else:
        print("Turn {:d} -- FINAL ANSWER: {}".format(turn_idx + 1, model_output[:80]))
        history.append({"role": "assistant", "content": model_output})

# Tool schema format (OpenAI-style)
print("\nTool schema (OpenAI function calling format):")
schema = tool_schema("search_docs", TOOLS["search_docs"])
print(json.dumps(schema, indent=2))

# Parallel tool dispatch
print("\nParallel tool dispatch (multiple calls in one turn):")
parallel_calls = [
    ("get_weather", {"city": "New York"}),
    ("calculate", {"expression": "2 ** 10"}),
    ("search_docs", {"query": "quantization", "top_k": 1}),
]
for name, args in parallel_calls:
    result = dispatch(name, args)
    print("  {} -> {}".format(name, json.dumps(result)[:70]))

# ReAct pattern demo
print("\nReAct pattern (Reason + Act):")
react_trace = [
    ("Thought", "I need to find information about RAG to answer this question."),
    ("Action",  "TOOL_CALL: search_docs(\"query\": \"RAG\", \"top_k\": 2)"),
    ("Obs",     "Found: 'RAG combines retrieval with generation'"),
    ("Thought", "I now have enough context to answer."),
    ("Answer",  "RAG stands for Retrieval-Augmented Generation..."),
]
for step, content in react_trace:
    print("  [{:7s}] {}".format(step, content[:70]))
```

### Papers
- Schick et al., "Toolformer: Language Models Can Teach Themselves to Use Tools" (2023)
- Yao et al., "ReAct: Synergizing Reasoning and Acting in Language Models" (2022)
- Patil et al., "Gorilla: Large Language Model Connected with Massive APIs" (2023)

### Study Materials
- OpenAI function calling documentation
- Anthropic tool use cookbook
- Berkeley Function Calling Leaderboard (BFCL) -- tracks model accuracy on tool calling

### Common Misconceptions
- "Tool descriptions don't matter much -- the model understands from the name" -- descriptions are load-bearing. A well-described tool is far more likely to be called correctly; a vague one fails unpredictably.
- "Parallel tool calls are always faster" -- only if the tools are truly independent. If tool B's arguments depend on tool A's output, they must be sequential.
- "The model 'executes' the function" -- the model only emits text that looks like a function call. Your code executes it and returns the result.

### Read Next
- 9.3 RAG (retrieval as a special case of tool use)
- 9.5 Structured Output (tool calls require the model to emit valid JSON)
- 7.2 Constrained Decoding (what enforces JSON schema validity at inference)

---

## 9.5 Structured Output

### L1 -- 5-Minute Intuition
By default, LLMs produce freeform text that your code then tries to parse with regex -- fragile and error-prone. Structured output modes force the model to emit valid JSON (or any grammar) directly. The mechanism ranges from prompt engineering ("respond only in JSON") through constrained decoding (masking invalid tokens at every step) to fine-tuning (training the model on JSON-only data). Constrained decoding is the most reliable: it never picks a token that breaks the grammar, so the JSON can only come out invalid if generation is cut off before it finishes (say, at the max token limit).

### L2 -- Engineer's Model
**JSON mode**: the API guarantees parseable JSON when generation runs to completion (but not schema adherence). The model's token sampling is constrained by a JSON grammar FSM so curly braces always match, strings are properly escaped, etc.

**Schema-constrained generation**: goes further -- the output is constrained to match a specific JSON schema (required fields, types, enum values). Libraries like Outlines enforce this by:
1. Build a finite-state machine (FSM) from the JSON schema
2. At each token sampling step, mask tokens that would violate the FSM state
3. Sample only from valid tokens
4. Transition the FSM state after each token

**Output repair**: simpler alternative -- let the model generate freely, then fix common errors (trailing commas, unquoted keys) with regex, then re-parse. Works most of the time but not guaranteed.

**Instructor / Pydantic integration**: Pydantic models define the schema as Python types. The library serializes the schema to JSON schema, injects it into the prompt, parses the response, and retries on validation failure (up to N times).

### L3 -- Full Math
A JSON schema S defines a set of valid strings L(S). Constrained decoding computes at each step t:

```
P_constrained(tok | context) = P_model(tok | context) * 1[tok is valid given FSM state]
                                / Z  (renormalization constant)
```

where FSM state tracks the current parse position in the schema. For a k-state FSM, the transition function T: (state, token) -> state or REJECT determines which tokens are valid.

For regular grammars (simple patterns), the FSM is deterministic. For context-free grammars (nested JSON), an Earley or chart parser tracks possible parse states simultaneously -- but in practice, JSON is almost regular for LLM outputs, and a simple stack-based FSM handles the nesting.

### L4 -- Research & History
- **Outlines (Willard & Louf, 2023)**: efficient regex/JSON constrained generation via precomputed FSM + token-level vocabulary masking; ~0% overhead after index build.
- **LMQL (Beurer-Kellner et al., 2023)**: query language for LLMs; allows SQL-like constraints on output structure.
- **Guidance (Microsoft, 2023)**: interleaved generation and constraint specification; supports if/else control flow in the generation.
- **instructor (jxnl, 2023)**: Pydantic-based retry wrapper; pragmatic approach widely adopted in production.
- **KGML / GBNF (llama.cpp)**: grammar-based constrained decoding using extended BNF notation.

**Common misconception**: "JSON mode and schema-constrained generation are the same." JSON mode guarantees parseable JSON (if not cut off) but not schema adherence. Schema-constrained generation additionally enforces required fields, types, and enum values -- at the cost of slightly more complex inference infrastructure.

### L5 -- Runnable Python

```python
import json
import re

def validate_schema(obj, schema):
    """Minimal JSON schema validator (type/required/properties/enum)."""
    errors = []
    t = schema.get("type")
    if t == "object":
        if not isinstance(obj, dict):
            return ["Expected object, got {}".format(type(obj).__name__)]
        for req in schema.get("required", []):
            if req not in obj:
                errors.append("Missing required field: '{}'".format(req))
        for key, sub in schema.get("properties", {}).items():
            if key in obj:
                sub_errs = validate_schema(obj[key], sub)
                errors.extend("  {}.{}".format(key, e) for e in sub_errs)
    elif t == "array":
        if not isinstance(obj, list):
            return ["Expected array, got {}".format(type(obj).__name__)]
        for i, item in enumerate(obj):
            sub_errs = validate_schema(item, schema.get("items", {}))
            errors.extend("  [{}]{}".format(i, e) for e in sub_errs)
    elif t == "string":
        if not isinstance(obj, str):
            errors.append("Expected string")
        elif "enum" in schema and obj not in schema["enum"]:
            errors.append("'{}' not in enum {}".format(obj, schema["enum"]))
    elif t == "integer":
        if not isinstance(obj, int) or isinstance(obj, bool):
            errors.append("Expected integer")
    elif t == "number":
        if not isinstance(obj, (int, float)) or isinstance(obj, bool):
            errors.append("Expected number")
    return errors

def repair_json(raw):
    """Fix common LLM JSON mistakes: trailing commas, code fences."""
    text = raw.strip()
    FENCE = chr(96) * 3  # triple backtick -- written this way to avoid markdown collision
    if text.startswith(FENCE):
        text = re.sub(r"^" + FENCE + r"(?:json)?\n?", "", text)
        text = re.sub(r"\n?" + FENCE + r"$", "", text)
    # Remove trailing commas before ] or }
    text = re.sub(r",\s*([\}\]])", r"\1", text)
    try:
        return json.loads(text), None
    except json.JSONDecodeError as e:
        return None, str(e)

# Schema definition
SCHEMA = {
    "type": "object",
    "required": ["name", "age", "skills"],
    "properties": {
        "name":   {"type": "string"},
        "age":    {"type": "integer"},
        "role":   {"type": "string", "enum": ["engineer", "researcher", "manager"]},
        "skills": {"type": "array", "items": {"type": "string"}},
    },
}

# Validate correct vs incorrect outputs
valid_obj   = {"name": "Pranav", "age": 30, "role": "engineer", "skills": ["Python", "ML"]}
invalid_obj = {"name": "Pranav", "role": "wizard", "skills": ["Python"]}  # missing age, bad enum

print("Schema validation:")
for label, obj in [("Valid", valid_obj), ("Invalid", invalid_obj)]:
    errs = validate_schema(obj, SCHEMA)
    print("  {:8s}: {} error(s)".format(label, len(errs)))
    for e in errs:
        print("           - {}".format(e))

# JSON repair
print("\nJSON repair (common LLM output errors):")
FENCE = chr(96) * 3
bad_outputs = [
    FENCE + 'json\n{"name": "Alice", "age": 30, "skills": ["Python",]}\n' + FENCE,
    '{"name": "Bob", "age": 25, "role": "engineer",}',
]
for raw in bad_outputs:
    obj, err = repair_json(raw)
    if obj is not None:
        errs = validate_schema(obj, SCHEMA)
        print("  Repaired: {}  schema_errors={}".format(json.dumps(obj)[:60], len(errs)))
    else:
        print("  Failed to repair: {}".format(err))

# FSM-based constrained decoding simulation
print("\nFSM token masking (JSON object grammar):")
FSM = {
    "START":        (["{"],               "EXPECT_KEY"),
    "EXPECT_KEY":   (['"name"', '"age"', '"role"', "}"], "AFTER_KEY"),
    "AFTER_KEY":    ([":"],               "EXPECT_VAL"),
    "EXPECT_VAL":   (['"string"', "123", '"engineer"', '["a"]'], "AFTER_VAL"),
    "AFTER_VAL":    ([",", "}"],          "EXPECT_KEY"),
}
VOCAB_SIZE = 50000
for state, (allowed, next_state) in FSM.items():
    masked = VOCAB_SIZE - len(allowed)
    print("  {:15s} -> allowed: {:4d} tokens  masked: {:5d} ({:.1f}% blocked)".format(
        state, len(allowed), masked, 100.0 * masked / VOCAB_SIZE))

# Retry pattern (instructor-style)
print("\nRetry-on-validation-failure pattern:")
attempts = [
    ('{"name": "Carol", "role": "engineer"}',          "missing age, skills"),
    ('{"name": "Carol", "age": 28}',                   "missing skills"),
    ('{"name": "Carol", "age": 28, "skills": ["Go"]}', "valid"),
]
for attempt_num, (raw, issue) in enumerate(attempts):
    try:
        obj = json.loads(raw)
        errs = validate_schema(obj, SCHEMA)
        if errs:
            print("  Attempt {:d}: INVALID ({}) -- retry".format(attempt_num + 1, issue))
        else:
            print("  Attempt {:d}: VALID -- accepted".format(attempt_num + 1))
    except Exception:
        print("  Attempt {:d}: PARSE ERROR -- retry".format(attempt_num + 1))
```

### Papers
- Willard & Louf, "Efficient Guided Generation for Large Language Models" (Outlines, 2023)
- Beurer-Kellner et al., "Prompting Is Programming: A Query Language for Large Language Models" (LMQL, 2022)

### Study Materials
- Guidance library (github.com/guidance-ai/guidance) -- the code and docs are the primary reference
- Outlines library documentation (outlines-dev.github.io)
- instructor Python library (python.useinstructor.com)
- OpenAI structured outputs documentation

### Common Misconceptions
- "Constrained decoding hurts quality because it blocks valid tokens" -- the valid token set is determined by the schema, not arbitrary heuristics. The model is free to generate any valid JSON that matches the schema.
- "JSON mode is enough for production" -- JSON mode only guarantees parseable JSON (and not even that for cut-off output), not schema conformance. A missing required field will parse fine but fail downstream.
- "Retrying on validation failure is wasteful" -- you only pay for a retry when validation fails, so measure that rate on your own schema and model. For high-throughput applications, constrained decoding removes syntax and schema retries (a cut-off response still needs one).

### Read Next
- 9.4 Tool Use & Function Calling (tool calls are a specific structured output format)
- 7.2 Constrained & Structured Decoding (the inference-level mechanism)
- 9.3 RAG (retrievers return structured results that downstream code consumes)

---

## 9.6 Memory Systems

### L1 -- 5-Minute Intuition
A conversation has a context window -- maybe 128k tokens. That's short-term memory: everything the model can "see" right now. But what about what the user said three days ago? Or their preferences across 50 sessions? You need external storage. Memory systems give AI assistants persistence: episodic memory (specific past events), semantic memory (general facts about the user), and working memory (a compressed summary of the current task). The right architecture combines all three.

### L2 -- Engineer's Model
**Short-term / in-context memory**: the raw conversation history, system prompt, and retrieved context, all within the active context window. Eviction strategy when context overflows: sliding window (drop oldest), summarization (compress older turns), or importance-weighted retention.

**Episodic memory (long-term)**: vector database of past conversation snippets, indexed by embedding. Retrieve with cosine search when they seem relevant. "User mentioned their database is PostgreSQL in session #12" becomes a retrievable memory.

**Semantic memory (knowledge base)**: structured facts about the user or domain -- preferences, profile, constraints. Stored as key-value pairs (Redis, DynamoDB) or in a vector DB with structured metadata for hybrid search.

**Cache / prefix memory**: for repeated system prompts or long reference documents, KV cache prefix caching avoids recomputing the prefill. Anthropic and OpenAI both support this transparently. Effectively free short-term memory for repeated context.

**Memory write triggers**: on session end (summarize + store key facts), on explicit mentions ("remember that..."), or continuously with relevance filtering (only store turns with novelty score above threshold).

### L3 -- Full Math
Memory retrieval is standard ANN search (see 9.1/9.2), but with decay and recency weighting. Inspired by cognitive science (ACT-R memory theory):

```
Activation(m, t) = log(sum_{t_i < t} (t - t_i)^{-d}) + noise
```

where t_i is each past access time and d is the decay exponent (~0.5). Memories are retrieved by combining embedding similarity with activation:

```
score(m, q, t) = sim(emb(m), emb(q)) + beta * Activation(m, t)
```

This naturally keeps recently-accessed and often-retrieved memories salient.

Sliding window eviction budget: given context limit C and turn sizes {l_1, ..., l_T}, keep the longest suffix of turns whose total length <= C - budget_for_new_turn - system_prompt_len.

Summarization compression ratio: raw history tokens / summary tokens, e.g. 10-20 turns squeezed into 1-2 paragraphs. It is lossy: the harder you compress, the more detail goes, so check that the facts you care about survived.

### L4 -- Research & History
- **MemGPT (Packer et al., 2023)**: OS-inspired memory hierarchy for LLMs; main context = RAM, external storage = disk; explicit page-in/page-out of memory blocks.
- **Generative Agents (Park et al., 2023)**: simulated social agents with memory streams; retrieval, reflection, and planning over episodic memories.
- **A-MEM (Xu et al., 2025)**: agentic memory as a network of linked notes (Zettelkasten-style); each new memory gets keywords, tags and a context description, is linked to related notes, and can trigger updates to older ones.
- **ChatGPT Memory (2024)**: OpenAI's production memory feature; model writes explicit memory items, users can inspect and delete them.
- **Mem0 (2024)**: open-source memory layer for AI agents; extracts entities and relationships into a graph + vector hybrid store.

**Common misconception**: "Just use a longer context window instead of external memory." Context window length costs O(N^2) in attention compute (or O(N) with linear attention); external memory scales to billions of entries. The right architecture uses both: context window for immediate reasoning, external storage for long-term retention.

### L5 -- Runnable Python

```python
import numpy as np
from collections import deque

rng = np.random.default_rng(42)

# Short-term: sliding window context management
def sliding_window(conversation, token_counts, max_tokens):
    """Keep the most recent messages that fit within budget."""
    window = deque()
    total = 0
    for msg, ntok in zip(reversed(conversation), reversed(token_counts)):
        if total + ntok <= max_tokens:
            window.appendleft((msg, ntok))
            total += ntok
        else:
            break
    return list(window), total

# Long-term: episodic vector memory
class EpisodicMemory:
    def __init__(self, d_emb):
        self.d = d_emb
        self.store = []

    def add(self, text, embedding, memory_type="episodic"):
        emb = embedding / (np.linalg.norm(embedding) + 1e-9)
        self.store.append({"text": text, "emb": emb, "type": memory_type, "access_count": 0})

    def retrieve(self, query_emb, top_k=3):
        if not self.store:
            return []
        q = query_emb / (np.linalg.norm(query_emb) + 1e-9)
        mems = np.array([m["emb"] for m in self.store], dtype=np.float32)
        sims = mems @ q
        top_idx = np.argsort(sims)[-top_k:][::-1]
        results = []
        for i in top_idx:
            self.store[i]["access_count"] += 1
            results.append((self.store[i], float(sims[i])))
        return results

    def size(self):
        return len(self.store)

# Demo
conversation = [
    "User: Hi, my name is Pranav and I am an AI engineer",
    "AI: Hi Pranav! Nice to meet you.",
    "User: I am building an AI encyclopedia called AI Atlas",
    "AI: That sounds like a great project! What topics are you covering?",
    "User: Starting with transformers, then LoRA and quantization",
    "AI: Excellent choices. Transformers are foundational.",
    "User: What is my name?",
]
token_counts = [14, 8, 16, 13, 14, 10, 7]
max_ctx = 55

window, used = sliding_window(conversation, token_counts, max_ctx)
print("Short-term sliding window (max={} tokens):".format(max_ctx))
print("  Kept {} of {} turns  ({} tokens used)".format(len(window), len(conversation), used))
dropped = len(conversation) - len(window)
print("  Dropped {} oldest turns (budget exceeded)".format(dropped))
for msg, ntok in window:
    print("    [{:2d}t] {}".format(ntok, msg[:55]))

# Episodic memory
d_emb = 32
mem = EpisodicMemory(d_emb)
facts = [
    ("User's name is Pranav, he is an AI engineer",        "semantic"),
    ("User is building AI Atlas, an AI encyclopedia",       "episodic"),
    ("User prefers Python and uses OpenRouter for LLM APIs","semantic"),
    ("Previous session: covered Part 7 on inference",       "episodic"),
    ("User's background: Dassault Systemes R&D in C++",    "semantic"),
]
for text, mtype in facts:
    emb = rng.normal(0, 1, d_emb).astype(np.float32)
    mem.add(text, emb, mtype)

# Make first memory similar to name query
name_emb = 0.9 * mem.store[0]["emb"] + 0.1 * rng.normal(0, 1, d_emb).astype(np.float32)
results = mem.retrieve(name_emb, top_k=3)

print("\nEpisodic memory retrieval (query: 'what is the user name'):")
for m, sim in results:
    print("  [{:.3f}] ({:9s}) {}".format(sim, m["type"], m["text"][:55]))

# Memory taxonomy
print("\nMemory system taxonomy:")
print("{:<25s} {:>12s} {:>14s}  {:s}".format("Type", "Capacity", "Persistence", "Best for"))
for row in [
    ("In-context (window)",    "~128k tok",   "Session only",  "Immediate reasoning"),
    ("Prefix cache",           "Model limit",  "Session only",  "Repeated system prompts"),
    ("Episodic (vector DB)",   "Unlimited",    "Cross-session", "Past events + facts"),
    ("Semantic (KV store)",    "Unlimited",    "Cross-session", "User profile + prefs"),
    ("Summarization buffer",   "~2k tok",      "Session only",  "Compressed history"),
]:
    print("  {:<25s} {:>12s} {:>14s}  {:s}".format(*row))

# Summarization compression estimate
print("\nSummarization compression (5-turn history -> summary):")
turns_example = [
    "User: My database is PostgreSQL 15",
    "AI: Got it, PostgreSQL 15.",
    "User: I need to optimize a slow query joining 3 tables",
    "AI: Can you share the query and EXPLAIN output?",
    "User: Here is the query... [short SQL query]",
]
raw_tokens = sum([8, 6, 14, 10, 40])
summary_tokens = 18  # "User has PostgreSQL 15, working on optimizing a slow 3-table join."
print("  Raw history: ~{} tokens".format(raw_tokens))
print("  Summary:     ~{} tokens".format(summary_tokens))
print("  Compression: {:.1f}x".format(raw_tokens / summary_tokens))
```

### Papers
- Packer et al., "MemGPT: Towards LLMs as Operating Systems" (2023)
- Park et al., "Generative Agents: Interactive Simulacra of Human Behavior" (2023)
- Zhong et al., "MemoryBank: Enhancing Large Language Models with Long-Term Memory" (2023)

### Study Materials
- Mem0 open-source library documentation
- LangChain memory modules documentation
- Lilian Weng's "LLM Powered Autonomous Agents" blog post (memory section)

### Common Misconceptions
- "A 1M-token context window eliminates the need for memory systems" -- compute cost at 1M tokens is enormous; an external memory system with top-5 retrieval is orders of magnitude cheaper for most use cases.
- "Summarization always loses important information" -- carefully prompted summarization can keep the facts you ask for, but it is still lossy, and it can also hallucinate. Check the summary.
- "Episodic and semantic memory need separate stores" -- they can coexist in one vector DB with a `type` metadata field for hybrid filtering.

### Read Next
- 9.3 RAG (retrieval-augmented generation is a form of external memory)
- 9.1 Embeddings for Retrieval (the embedding model powering memory retrieval)
- 7.3 KV Cache (the model's built-in short-term memory at the attention level)
