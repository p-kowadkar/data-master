# VOLUME 8: Transformers & LLM Internals -- The Deep Dive

> This volume supersedes the survey-level treatment in Volume 7. Where Volume 7 answered *"what is an LLM,"* Volume 8 answers *"how does every part actually work, and why is it built that way."* Researcher-level, ground-up, no steps skipped.
>
> **New format -- five depth levels per concept**, so a 5-minute reader and a researcher can share one page:
>
> - **L1 -- Intuition:** plain-language what & why (5 minutes)
> - **L2 -- Engineer's model:** the working mental model, light math
> - **L3 -- The mathematics:** full derivation, shapes, justifications
> - **L4 -- Research view:** variants, tradeoffs, where the field actually went
> - **L5 -- Implementation:** clean, from-scratch, runnable code
>
> Plus, per concept: **common misconceptions**, **papers**, and a **read-next graph** linking related nodes. (The depth levels and the read-next graph are what the eventual interactive UI renders as zoom levels and edges -- this markdown is the source of truth underneath it.)

---

## Table of Contents (build order)

**Part A -- The Architecture: the transformer, ground up (this volume = index Part 4)**

1. Tokenization -- turning text into integers *(complete)*
2. Embeddings -- integers into vectors *(complete)*
3. Positional encoding -- injecting order: sinusoidal -> RoPE *(complete)*
4. Attention -- the core mechanism (the flagship / depth bar) *(complete)*
5. Multi-head attention *(written inside Ch. 4)*
6. The feed-forward block -- FFN / SwiGLU *(complete)*
7. Residuals & normalization -- LayerNorm -> RMSNorm, pre vs post *(complete)*
8. Architecture families -- encoder-only / decoder-only / encoder-decoder *(complete)*
9. Autoregressive generation & the LM head *(complete)*
10. Parameters & memory accounting *(complete)*
11. Context window *(complete)*

> **Volume 8 covers the transformer architecture end to end -- index Part 4, complete at v0.1 (11/11 nodes).** Training & alignment, inference & serving, and efficiency (index Parts 5-8) graduate to their own volumes -- Volume 9 (pretraining & alignment), Volume 10 (inference & serving), Volume 11 (efficiency & compression) -- each written at node granularity per `01_CONTENT_INDEX.md` rather than bundled as shallow chapters here.

> **Why Chapter 4 first.** Attention is the keystone every other chapter links back to, and it's the hardest thing to explain well -- so it's the right place to set the depth bar. The earlier mechanical chapters (tokenization, embeddings, positional encoding) are quick to backfill *against* this standard once the standard exists.

---

## Chapter 1: Tokenization -- Turning Text into Integers

> A neural network sees numbers, not text. Tokenization is the seam between the two: it chops a string into tokens and maps each to an integer ID. Those tokens are the atoms the model reads, predicts, and is billed by -- and the source of a whole class of failures.

### L1 -- Intuition (the 5-minute version)

A language model never sees your text. It sees integers -- indices into a fixed vocabulary, which it turns into vectors (Chapter 2). So step zero for any LLM is converting a string into a sequence of integers. That step is **tokenization**, and its output units -- **tokens** -- are the atoms the model actually operates on.

The obvious scheme, one token per word, breaks: the vocabulary explodes (every word, typo, and language), and a word the model never saw -- a new product name, a rare compound -- has no token at all. The opposite, one token per character, never hits an unknown but makes sequences punishingly long and forces the model to relearn spelling everywhere. The winning compromise is **subword** tokenization: keep frequent words whole ("the", " ing"), split rare ones into reusable pieces ("token" + "ization"). Common text stays cheap, and nothing is unrepresentable.

Why care beyond trivia: tokens are the unit of the context window, the unit of API pricing, and the root of failures people misread as reasoning bugs. "How many r's in strawberry?" is hard partly because the model never sees the letters -- it sees two or three tokens. Tokenization is where human text meets model math, and a surprising amount leaks through the seam.

### L2 -- The engineer's mental model

Tokenization is two phases: **train a tokenizer once**, then **use it forever**.

- **Training (once, on a big corpus):** decide the vocabulary -- the fixed set of, say, 128,000 tokens and their integer IDs. Subword algorithms *learn* this set from data: start from characters (or raw bytes) and greedily merge frequent adjacent pairs into new tokens until you reach the target vocab size.
- **Encoding (every forward pass):** apply the learned vocabulary, by the tokenizer's own rules, to chop a string into known tokens (not necessarily the fewest possible), then emit their integer IDs. Decoding reverses the map.

Three families differ only in *what to merge*:
- **BPE** -- merge the most *frequent* adjacent pair, repeatedly (GPT family, Llama).
- **WordPiece** -- merge the pair that most increases corpus *likelihood*, not raw frequency (BERT).
- **Unigram** -- start with a big candidate set and *prune* to the subwords that best explain the corpus under a probabilistic model (T5, usually via SentencePiece).

And one base-unit choice cuts across all three: start from Unicode characters, or from raw **bytes**? Byte-level BPE (GPT-2 onward) starts from the 256 possible byte values, so any input -- any language, emoji, code, even binary -- is representable with **zero unknown tokens**, because everything is bytes underneath.

### L3 -- The mechanics (algorithm, not equation)

The thing to actually understand is the **BPE training loop**. Given a corpus and target vocab size $V$:

1. Initialize the vocabulary as the base symbols (characters, or the 256 bytes).
2. Represent the corpus as sequences of those symbols.
3. Count all adjacent symbol pairs; find the most frequent pair $(a, b)$.
4. **Merge** it: add a new symbol "$ab$" to the vocabulary, replace every adjacent $(a,b)$ in the corpus, and record the merge rule.
5. Repeat 3-4 until $|\text{vocab}| = V$.

The output is the vocabulary **plus an ordered list of merge rules**. Encoding new text means replaying those merges in the order they were learned -- which is why the order matters and why the merge list *is* the tokenizer. (L5 runs this live on the classic `low / lower / newest / widest` corpus and watches "est" emerge as a reusable suffix.)

**WordPiece** changes only the selection in step 3: instead of the most frequent pair, pick the one that most increases the training-corpus likelihood under a unigram model -- roughly, maximize $\frac{\text{count}(ab)}{\text{count}(a)\,\text{count}(b)}$ rather than $\text{count}(ab)$. It prefers *informative* merges over merely common ones.

**Unigram (Kudo)** goes the other direction: start from a large superset of candidate subwords, model the probability of a segmentation as the product of its token probabilities, and iteratively prune the tokens whose removal least hurts corpus likelihood (an EM procedure) down to size $V$. Encoding picks the maximum-likelihood segmentation (Viterbi). A bonus falls out: a *distribution* over segmentations, which enables **subword regularization** -- sampling alternative segmentations as data augmentation.

**Byte-level** runs BPE over the UTF-8 byte stream. Two consequences: zero out-of-vocabulary, ever; and a 256-symbol base that covers every script. The cost is fairness -- scripts where one character is 2-4 UTF-8 bytes tokenize into more tokens per character, so non-Latin text costs more tokens (and dollars) per sentence.

**Vocabulary size is a tradeoff.** Larger $V$ means fewer tokens per text -- shorter sequences, cheaper attention, more content per context window -- but a bigger embedding matrix and output softmax ($V \cdot d_{model}$ parameters at each end) and rarer tokens that get less training signal. The trend has run upward as multilingual and code coverage matter more: GPT-2/3 $\approx$ 50k -> GPT-4 (cl100k) $\approx$ 100k -> GPT-4o (o200k) $\approx$ 200k; Llama 2 = 32k (SentencePiece) -> Llama 3 = 128k (tiktoken byte-level BPE).

**Special tokens & chat templates.** The vocabulary also reserves control tokens the merge loop never produces: end-of-text, padding, and -- for instruct models -- chat-structure tokens (`<|im_start|>`, `<|im_end|>`, role markers). A **chat template** is the fixed format that renders a conversation into exactly these tokens so the model knows where each turn begins and ends. Getting it token-exact matters: a wrong or misplaced special token visibly degrades an instruct model (node 6.2).

### L4 -- The research view

- **The arc:** word-level -> character-level -> subword. BPE (Sennrich 2016, brought from compression into NMT) won because it solved out-of-vocabulary without blowing up sequence length. Byte-level BPE (GPT-2, 2019) then removed OOV entirely by dropping to bytes.
- **Which is used where:** BPE dominates decoder LLMs (GPT, Llama, Mistral, Qwen); WordPiece is the BERT lineage; Unigram (via SentencePiece) is common for multilingual and T5. Note the frequent confusion: **SentencePiece is a library**, not a fourth algorithm -- it runs BPE or Unigram and treats raw text including whitespace (marked `▁`) as the input stream.
- **The ⏳ frontier -- tokenizer-free models.** Tokenization is increasingly seen as the last hand-engineered, non-learned stage of the pipeline and a real source of bugs (digit grouping, whitespace sensitivity, multilingual inequity, the strawberry problem). Byte/character models attack this: ByT5 (byte-level, slower), MEGABYTE (patching), and most prominently Meta's **Byte Latent Transformer (BLT, Dec 2024, arXiv:2412.09871)**, which groups bytes into *dynamic patches* by next-byte entropy -- spending more compute where text is less predictable -- and FLOP-controlled-scales to 8B params / 4T bytes, matching token-based models while improving on long-tail and character-level tasks. On the subword side, work like SuperBPE pushes vocab efficiency further. State of play mid-2026: subword BPE is still the production default; tokenizer-free is the most credible challenger but not yet standard.
- **Why it ripples downstream:** the token count *is* the sequence length $n$ -- so tokenization sets attention's $O(n^2)$ cost (node 4.4), the context-window accounting (4.11), and the arithmetic/letter-counting failure modes that look like reasoning gaps but start here.

### L5 -- Implementation (from scratch, no black boxes)

A minimal but real BPE trainer -- the merge loop from L3, every step visible.

```python
import re
from collections import Counter


def get_pairs(seqs):
    """Count adjacent symbol pairs across all sequences, weighted by word frequency."""
    pairs = Counter()
    for seq, freq in seqs.items():
        symbols = seq.split()
        for a, b in zip(symbols, symbols[1:]):
            pairs[(a, b)] += freq
    return pairs


def merge_pair(seqs, pair):
    """Replace every adjacent occurrence of `pair` with the merged symbol."""
    bigram = re.escape(f"{pair[0]} {pair[1]}")
    pattern = re.compile(rf"(?<!\S){bigram}(?!\S)")   # whole symbols only: (e, s) must not hit "xe s"
    joined = f"{pair[0]}{pair[1]}"
    return {pattern.sub(lambda _: joined, seq): freq for seq, freq in seqs.items()}


def train_bpe(corpus, num_merges):
    # each word -> space-separated characters + an end-of-word marker
    seqs = Counter()
    for word, freq in corpus.items():
        seqs[" ".join(word) + " </w>"] = freq

    merges = []
    for _ in range(num_merges):
        pairs = get_pairs(seqs)
        if not pairs:
            break
        best = pairs.most_common(1)[0][0]      # the most frequent adjacent pair
        seqs = merge_pair(seqs, best)
        merges.append(best)                    # record the rule, in learned order
    return merges, seqs


if __name__ == "__main__":
    corpus = {"low": 5, "lower": 2, "newest": 6, "widest": 3}
    merges, final = train_bpe(corpus, num_merges=10)
    for i, m in enumerate(merges, 1):
        print(i, m)
    print(dict(final))
    # watch it merge frequent adjacent pairs into reusable subwords -- 'es', 'est',
    # 'low' -- from raw counts alone. That ordered merge list IS the tokenizer:
    # encoding new text just replays these rules in order.
```

The merges come out in frequency order and assemble exactly the subwords a human would pick out (`est` as a suffix, `low` as a stem) -- learned purely from counts, no linguistics. Production tokenizers (tiktoken, SentencePiece, the HF `tokenizers` library) add a byte-level base alphabet, regex pre-splitting, and fast Rust cores, but this loop is the heart of all of them.

### Common misconceptions

- **"A token is a word."** Often it's a word-*piece*, and it usually carries leading whitespace -- `" the"` is one token, distinct from `"the"`. Spaces attach to the following token.
- **"The tokenizer is part of the network / is learned by the model."** No -- it is trained separately, *before* and independently of the model, by a counting/merging procedure, then frozen. Gradient descent never touches it.
- **"SentencePiece is a tokenization algorithm."** It's a library that runs BPE or Unigram on raw text (whitespace included, shown as `▁`); not a distinct algorithm alongside BPE/WordPiece.
- **"More vocabulary is strictly better."** A bigger vocab shortens sequences but inflates the embedding and softmax matrices and starves rare tokens of training signal -- a tradeoff with a sweet spot, not a free win.
- **"Strawberry / arithmetic mistakes are reasoning failures."** Frequently they're tokenization artifacts: the model sees `straw`+`berry`, not letters, and numbers split inconsistently, so character- and digit-level tasks are handicapped before any reasoning happens.

### Papers

- Sennrich, Haddow, Birch -- *Neural Machine Translation of Rare Words with Subword Units* (2016), arXiv:1508.07909 -- BPE for NLP.
- Kudo -- *Subword Regularization: Improving NMT Models with Multiple Subword Candidates* (2018), arXiv:1804.10959 -- the Unigram LM tokenizer.
- Kudo & Richardson -- *SentencePiece: A Simple and Language-Independent Subword Tokenizer* (2018), arXiv:1808.06226.
- Wang et al. -- *Neural Machine Translation with Byte-Level Subwords* (2019), arXiv:1909.03341 -- byte-level BPE.
- Devlin et al. -- *BERT* (2018), arXiv:1810.04805 -- WordPiece in practice.
- Pagnoni et al. -- *Byte Latent Transformer: Patches Scale Better Than Tokens* (2024), arXiv:2412.09871 -- tokenizer-free, entropy patching. ⏳

### Study materials

- **Book chapter** -- Sebastian Raschka, *Build a Large Language Model (From Scratch)*, the data/tokenization chapter (BPE in code); Jurafsky & Martin, *SLP3* Ch. 2 for the linguistic grounding.
- **Video** -- Andrej Karpathy, *Let's build the GPT Tokenizer* -- the definitive ~2-hour from-scratch build of BPE / tiktoken, including the failure modes.
- **Blog** -- the Hugging Face *NLP Course* tokenization chapter -- BPE, WordPiece, and Unigram compared side by side with runnable code.
- **Visual / interactive** -- the OpenAI Tokenizer (platform.openai.com/tokenizer) and Tiktokenizer (tiktokenizer.vercel.app) -- paste text and watch the tokens (and the failure modes) light up.

### Read next (graph edges)

- **Embeddings** -> Chapter 2 / node 4.2 (the integer IDs become vectors -- the immediate next step; links back here).
- **Context window** -> node 4.11 (the window is measured in tokens; tokenizer efficiency sets effective context).
- **SFT / chat templates** -> node 6.2 (special and chat tokens, and why token-exact formatting matters).
- **Efficient & alternative architectures** -> node 8.7 / frontier (tokenizer-free models -- ByT5, MEGABYTE, BLT).

---

*Chapter 1 status: complete -- written to the Volume 8 depth standard. -- DataMaster*

---

## Chapter 2: Embeddings -- Integers into Vectors

> Tokenization handed us integers. But an ID is a meaningless label -- token 5012 isn't "more" than token 41. The embedding layer replaces each ID with a learned vector the network can actually compute on. It's where discrete symbols become continuous geometry.

### L1 -- Intuition (the 5-minute version)

Chapter 1 turned text into integer IDs. But an integer ID is just a label -- token 5012 is not greater than or related to token 41 in any way the model can use arithmetically. So the first thing inside the model is the **embedding layer**: it swaps each token ID for a learned vector -- a list of $d_{model}$ floats -- that everything downstream actually operates on.

Picture the model's dictionary: every token in the vocabulary owns one row of numbers. Those numbers are *learned* during training, and they arrange themselves so that related tokens land near each other and useful structure shows up as geometry -- the classic result that "king" $-$ "man" $+$ "woman" lands near "queen" is a property of this space. The embedding is the bridge from discrete symbols to the continuous vector space the transformer lives in.

### L2 -- The engineer's mental model

The embedding layer is a **lookup table**: a matrix $E$ of shape $(V, d_{model})$ -- one row per vocabulary token. Embedding token ID $i$ is literally selecting row $i$, i.e. $E[i]$. No matrix multiply is needed at lookup time (though it's mathematically equivalent to multiplying a one-hot vector by $E$). The table is just parameters: its $V \cdot d_{model}$ entries start random and are trained by backprop like any other weights.

For a sequence of $n$ IDs you get an $(n, d_{model})$ matrix -- $n$ vectors -- which is exactly what positional encoding (Chapter 3) and attention (Chapter 4) expect. The full input pipeline: `text -> [tokenizer] -> IDs (n,) -> [embedding lookup] -> (n, d_model) -> [+ positional] -> blocks`.

There are two embeddings, conceptually: the **input embedding** (IDs $\to$ vectors, at the bottom) and the **output embedding / unembedding** (final hidden vectors $\to$ vocabulary logits, at the top -- the LM head, Chapter 9). A common trick **ties** them: use one matrix for both.

### L3 -- The mathematics

**Input embedding.** With token $i$ as a one-hot row $e_i \in \mathbb{R}^V$:

$$\text{emb}(i) = e_i^\top E = E[i], \qquad E \in \mathbb{R}^{V \times d_{model}}.$$

The "lookup" is a one-hot matrix product, implemented as plain row indexing for speed. For a sequence of IDs $X \in \{0,\dots,V-1\}^n$, the embedded input is $E[X] \in \mathbb{R}^{n \times d_{model}}$.

**Output projection (LM head).** At the top, each position's final hidden state $h \in \mathbb{R}^{d_{model}}$ becomes vocabulary logits via an output matrix $U \in \mathbb{R}^{d_{model} \times V}$:

$$\text{logits} = h\,U \in \mathbb{R}^{V}, \qquad \text{then softmax} \to \text{next-token distribution (Chapter 9)}.$$

**Weight tying.** $E$ $(V \times d_{model})$ and $U$ $(d_{model} \times V)$ are transposes in shape, so set $U = E^\top$ -- one shared matrix for reading tokens in and predicting them out. Three reasons: (1) it saves $V \cdot d_{model}$ parameters -- for $V = 128\text{k}$, $d_{model} = 4096$ that's $\approx 524$M, a large fraction of a small model; (2) it's principled -- the same token-vector correspondence should govern input and output; (3) it empirically lowers perplexity for many models (Press & Wolf, 2017). It's *not* universal: very large models, where the embedding is a small share of parameters, sometimes untie the two for flexibility or training stability. Tying is a strong default, especially for smaller models -- not a law.

**A scaling detail (precise, not hand-wavy).** The original Transformer multiplies embeddings by $\sqrt{d_{model}}$ before adding positional encodings. The reason is scale-matching: it brings the embedding magnitudes onto a comparable footing with the positional signal (and, under tying, balances the shared matrix's two roles). It's a normalization convenience, not deep theory.

### L4 -- The research view

- **Static $\to$ contextual.** word2vec and GloVe (node 3.11) were the precursors: one fixed vector per word. Transformer token embeddings start the same way -- one vector per token, context-free -- but become *contextual* as they pass up through attention. The embedding is only the layer-0 input; "king" leaves it identical in every sentence, then attention contextualizes it. So the `king - man + woman ≈ queen` geometry lives in the *static* embedding; meaning-in-context is built on top.
- **Weight tying** (Press & Wolf 2017; Inan et al. 2017, developed in parallel) became standard for small and mid-size models. Frontier practice is mixed -- some large models untie input/output embeddings when the vocab is huge and parameters are plentiful.
- **The two "ends" of the model.** The embedding and the output softmax are the $V \cdot d_{model}$ ends, and a major share of parameters for small models or large vocabularies -- which is the other side of the vocab-size tradeoff from Chapter 1 (bigger $V$ $\to$ bigger embedding and softmax).
- **Different from retrieval embeddings.** The token embedding here is a per-token, layer-0 lookup. The sentence/document embeddings used for search (node 9.1) are a different object -- a whole sequence pooled into one vector -- despite sharing the name.

### L5 -- Implementation (from scratch, no black boxes)

```python
import torch
import torch.nn as nn


class TokenEmbedding(nn.Module):
    """Lookup table: token ID -> learned vector. One matrix, optionally tied to the head."""
    def __init__(self, vocab_size, d_model):
        super().__init__()
        self.d_model = d_model
        self.E = nn.Parameter(torch.randn(vocab_size, d_model) * 0.02)   # (V, d_model)

    def embed(self, ids):                       # ids: (batch, seq) integer token IDs
        return self.E[ids] * (self.d_model ** 0.5)    # (batch, seq, d_model), scaled

    def project(self, h):                       # h: (batch, seq, d_model) final hidden states
        return h @ self.E.T                     # (batch, seq, vocab) logits -- TIED weights


if __name__ == "__main__":
    V, d = 1000, 64
    emb = TokenEmbedding(V, d)

    ids = torch.randint(0, V, (2, 5))           # batch=2, seq=5
    x = emb.embed(ids)
    print(x.shape)                              # torch.Size([2, 5, 64]) -- ready for positional + blocks

    logits = emb.project(torch.randn(2, 5, d))
    print(logits.shape)                         # torch.Size([2, 5, 1000]) -- same matrix, transposed
    print(emb.E.numel(), "params  (= V*d, the model's two 'ends' fused into one when tied)")
```

One matrix `E` does double duty: `embed` (scaled row-select) on the way in, `project` (multiply by $E^\top$) on the way out -- that's weight tying in three lines. Untie by giving `project` its own matrix. Note the embedding produces the same `(batch, seq, d_model)` shape every later chapter consumes.

### Common misconceptions

- **"Embedding is a matrix multiply."** It's *equivalent* to one-hot $\times\,E$, but implemented as row indexing -- no multiply at lookup. That's why it's cheap, and it's the right mental model.
- **"Token embeddings are contextual."** The embedding is context-free (layer 0): the same token gets the same vector in every sentence. Context is added by attention in the layers above. The `king - man + woman` geometry is a property of the static space.
- **"The embedding learns meaning like word2vec."** It's trained end to end for next-token prediction, not on a separate word2vec objective; the geometry emerges as a byproduct of the LM loss.
- **"Input and output embeddings must be tied (or must be separate)."** Neither -- tying is a strong default (saves parameters, often improves perplexity), but large models sometimes untie. It's a design choice.
- **"$d_{model}$ is just the embedding size."** It's the residual-stream width *everywhere* -- attention, FFN, norm all run at $d_{model}$. The embedding is simply the first place it appears.

### Papers

- Mikolov et al. -- *Efficient Estimation of Word Representations in Vector Space (word2vec)* (2013), arXiv:1301.3781 -- the static-embedding precursor (node 3.11).
- Press & Wolf -- *Using the Output Embedding to Improve Language Models* (2017), arXiv:1608.05859 -- weight tying.
- Inan et al. -- *Tying Word Vectors and Word Classifiers: A Loss Framework for Language Modeling* (2017), arXiv:1611.01462 -- the theoretical case for tying.
- Vaswani et al. -- *Attention Is All You Need* (2017), arXiv:1706.03762 -- the $\sqrt{d_{model}}$ embedding scaling and tied embeddings in the original transformer.

### Study materials

- **Book chapter** -- Sebastian Raschka, *Build a Large Language Model (From Scratch)* -- the section building the token-embedding layer and wiring it to the output head.
- **Video** -- Andrej Karpathy, *Let's build GPT from scratch* -- creates the `nn.Embedding` table and the tied LM head on screen, with the shapes spelled out.
- **Blog** -- Jay Alammar, *The Illustrated Word2vec* (jalammar.github.io) -- the clearest build of embedding-space geometry, the precursor to token embeddings.
- **Visual / interactive** -- the TensorFlow *Embedding Projector* (projector.tensorflow.org) -- rotate a real embedding space in 3D and watch related tokens cluster.

### Read next (graph edges)

- **Tokenization** -> Chapter 1 / node 4.1 (produces the IDs this layer looks up -- links back here).
- **Positional encoding** -> Chapter 3 / node 4.3 (added to these embeddings before the blocks -- links back here).
- **Autoregressive generation & the LM head** -> node 4.9 (the tied output side: hidden states back to vocabulary logits).
- **Word embeddings** -> node 3.11 (word2vec / GloVe -- the static-embedding ancestor).

---

*Chapter 2 status: complete -- written to the Volume 8 depth standard. Edges into Chapters 1 and 3 are bidirectional. -- DataMaster*

---

## Chapter 3: Positional Encoding -- Injecting Order

> Attention (Chapter 4) is permutation-equivariant: on its own it sees a *set* of tokens, not a *sequence*. Positional encoding is the machinery that hands word order back to it. This chapter walks the full lineage -- sinusoidal -> learned -> relative -> RoPE -> ALiBi -> NoPE -- and derives *why* the field converged on rotating queries and keys.

### L1 -- Intuition (the 5-minute version)

Here's the fact that surprises everyone the first time they meet it: the attention mechanism in Chapter 4 has no idea what order the words are in. Feed it *"the cat sat"* or *"sat the cat"* and, on its own, it produces the same representations -- just shuffled into the matching positions. It processes a *bag* of tokens, not a line of them. (That's the last misconception in Chapter 4, stated as a fact here.) But order *is* meaning: *"dog bites man"* and *"man bites dog"* are different events built from identical words. Something has to tell the model where each token sits.

That something is **positional encoding**: a signal, attached to each token, that says *where* it is. The model reads the word and its position together, and can finally tell "first" from "fifth," "before" from "after."

There are two ways to say "where." You can give each token an **absolute** seat number -- token 0, token 1, token 2 -- which is the original 2017 approach. Or you can skip seat numbers and instead tell the model, for any two tokens, **how far apart** they are -- which turns out to be what attention actually wants to know ("the thing I'm looking for is three words back"). The whole history of positional encoding is the field slowly realizing that *relative* distance is the thing that matters, and finding ever-cleaner ways to bake it in.

The modern answer, **RoPE**, is the elegant punchline. Instead of *adding* a position signal, it **rotates** each token's query and key vector by an angle proportional to its position. When two tokens later interact through a dot product, their absolute angles cancel and only the *difference* -- the relative distance -- survives. Position goes in as an absolute operation and comes out as a relative relationship, for free. If you keep one sentence: **positional encoding is how a set-processing machine is taught to care about order, and the winning trick is to rotate rather than to add.**

### L2 -- The engineer's mental model

Three mental models, in the order the field discovered them.

**1. Stamp the seat number onto the word (absolute, additive).** Build a vector $p_k$ for each position $k$ and *add* it to that token's embedding before the first layer: $x_k \leftarrow x_k + p_k$. Now the same word at two different positions enters the stack as two different vectors, and the network can read position off the sum. Sinusoidal encoding makes $p_k$ a fixed pattern of sines and cosines; learned encoding makes $p_k$ a trainable row in a lookup table. Both share one awkwardness: position and meaning are crammed into the *same* dimensions and have to coexist, and that position signal has to survive every layer on its own.

**2. Tell each pair how far apart they are (relative).** Stop tagging absolute seats. Instead, reach into the attention score itself: when token $i$ attends to token $j$, make their score depend on the offset $i - j$. This fits what attention is *for* -- "who's relevant, and how far back are they?" -- and the same "three apart" relationship is reused at every position, so it generalizes naturally to lengths you didn't train on. ALiBi does it with a fixed distance penalty; Shaw-style and T5 do it with a learned per-offset term.

**3. Rotate instead of add (RoPE -- the synthesis).** Encode absolute position by *rotating* each token's query and key by an angle proportional to position. Because the dot product of two rotated vectors depends only on the angle *between* them, the absolute positions cancel in the attention score and you're left with a function of $i - j$. You inject absolute information, but the math hands you relative behavior -- with no separate additive table and no learned offset embeddings, and it stretches to unseen sequence lengths far more gracefully. This is why essentially every major open LLM since 2023 (Llama, Mistral, Qwen, and the rest) uses RoPE.

The right picture for RoPE is a **clock**. Each token's vector is a set of clock hands; moving one position forward advances every hand by a fixed angle. When you compare two tokens, what matters is the *relative* angle between their hands -- and that depends only on how many positions apart they are, not on the absolute time either one shows.

```mermaid
flowchart TD
    PE["How to inject position"] --> ABS["Absolute<br/>(added at the input)"]
    PE --> REL["Relative<br/>(inside the attention score)"]
    PE --> NONE["None / NoPE<br/>(causal mask leaks position)"]
    ABS --> SIN["Sinusoidal<br/>fixed sines/cosines"]
    ABS --> LRN["Learned<br/>trainable table"]
    REL --> SHAW["Shaw / T5<br/>learned per-offset bias"]
    REL --> ALIBI["ALiBi<br/>fixed distance penalty"]
    REL --> ROPE["RoPE<br/>rotate Q,K -> relative dot product"]
```

> RoPE sits under "relative" by its *effect*, but note the trick: its *mechanism* is an absolute rotation. That tension is the whole point, and L3 makes it exact.

### L3 -- The mathematics

**(a) Why we need this at all, precisely.** Let $X \in \mathbb{R}^{n \times d}$ and let $P$ be any $n \times n$ permutation matrix (it reorders the tokens). Self-attention with no positional information is *permutation-equivariant*:

$$\text{Attention}(PX) = P\,\text{Attention}(X).$$

The projections send $Q, K, V \to PQ, PK, PV$; the scores become $PQK^\top P^\top$; row-wise softmax commutes with the shared permutation, so $\text{softmax}(PQK^\top P^\top) = P\,\text{softmax}(QK^\top)\,P^\top$; multiplying by $PV$ and using $P^\top P = I$ leaves $P\,(\text{softmax}(QK^\top)V)$. Shuffle the inputs and you get the identically shuffled outputs -- the layer has no intrinsic sense of order. Positional encoding exists to break this symmetry on purpose.

**(b) Sinusoidal (Vaswani et al., 2017).** Define a fixed position vector whose even/odd entries are paired sines and cosines:

$$PE_{(pos,\,2i)} = \sin\!\left(\frac{pos}{10000^{2i/d}}\right), \qquad PE_{(pos,\,2i+1)} = \cos\!\left(\frac{pos}{10000^{2i/d}}\right)$$

for $i = 0, \dots, d/2 - 1$, then add it to the token embedding. Read it as $d/2$ independent 2-D oscillators: pair $i$ spins at angular frequency $\omega_i = 10000^{-2i/d}$, so wavelengths form a geometric ladder from $2\pi$ (i=0, fast, fine local position) up to $2\pi \cdot 10000$ (slowest, coarse global position). It's a continuous, Fourier-style encoding of an integer position.

*Why sinusoids specifically?* Not "because they're smooth" -- because of one exact property. Define the rotation matrix $R(\phi) = \begin{bmatrix}\cos\phi & -\sin\phi\\ \sin\phi & \cos\phi\end{bmatrix}$, and for a single frequency $\omega$ take the pair $u(pos) = [\cos\omega pos,\ \sin\omega pos]^\top$ (the (cos, sin) ordering is cosmetic). A shift by $k$ is a **position-independent rotation**:

$$u(pos + k) = R(\omega k)\,u(pos).$$

Shifting position by $k$ is *exactly* a rotation by $\omega k$, the same map at every absolute position. So a downstream linear projection can recover "the token $k$ positions away" with one fixed weight matrix. That is how an *absolute* encoding smuggles in *relative* information -- and it is the seed of the idea RoPE later makes exact. The constant $10000$ only sets the longest wavelength; it's a heuristic chosen so even the slowest dimension doesn't wrap around within practical sequence lengths.

**(c) Learned absolute (GPT-2, BERT, ViT).** Drop the closed form and learn the table: $P \in \mathbb{R}^{L_{max} \times d}$, one trainable row per position, added like the sinusoid. It fits whatever positional regularities the data actually has, and in-distribution it matches or beats sinusoidal. Three costs: (1) a hard ceiling at $L_{max}$ -- position $L_{max}+1$ has *no* vector, so the model cannot run on sequences longer than it trained on (zero extrapolation); (2) it spends parameters; (3) the highest positions are visited rarely in training and stay under-fit. Simple and effective; it just doesn't stretch.

**(d) Relative position (Shaw et al., 2018; T5, 2020).** Move position out of the input and into the score. Shaw adds a learned vector $a_{i-j}$ (indexed by the clipped relative offset) to the key when scoring a pair:

$$e_{ij} = \frac{q_i^\top (k_j + a_{i-j})}{\sqrt{d_k}} = \frac{q_i^\top k_j + q_i^\top a_{i-j}}{\sqrt{d_k}}.$$

The extra term depends only on the offset, and the same $a_\Delta$ is shared everywhere that offset occurs, so "5 tokens back" means one consistent thing across the whole sequence and across lengths. T5 strips it further to a single learned **scalar** bias $b_{i-j}$ (bucketed by distance) added straight to the logit -- cheap, and surprisingly strong. The price versus absolute encodings: you now carry an $O(n^2)$ table of relative terms instead of an $O(n)$ one, and it touches every attention layer.

**(e) RoPE -- rotary position embedding (Su et al., 2021).** Ask for exactly the property we want and solve for it. We want a map $f(x, pos)$ to apply to queries and keys so that the attention inner product depends on position *only through the relative offset*:

$$\langle f(q, m),\ f(k, n) \rangle = g(q, k,\ m - n) \quad \text{for some } g.$$

In 2-D the solution is rotation. Let $f(x, pos) = R(pos\,\theta)\,x$ with $R$ as defined above. Rotations are orthogonal, so $R(\alpha)^\top R(\beta) = R(\beta - \alpha)$, and

$$\langle R(m\theta)q,\ R(n\theta)k \rangle = q^\top R(m\theta)^\top R(n\theta)\,k = q^\top R\big((n - m)\theta\big)\,k.$$

The absolute angles $m\theta$ and $n\theta$ have collapsed into a single dependence on $(n - m)$. We injected absolute position -- each token rotated by its own $pos \cdot \theta$ -- and the dot product handed back a pure function of relative distance. No additive position vector, no learned offset table, just a rotation.

Scale to $d$ dimensions the way sinusoidal did: split the vector into $d/2$ pairs and give pair $i$ its own frequency $\theta_i = 10000^{-2i/d}$. RoPE is then a block-diagonal matrix of $d/2$ planar rotations -- high-frequency pairs spinning fast (fine position), low-frequency pairs slow (coarse position), the Fourier ladder again, but now applied *multiplicatively to $Q$ and $K$ inside attention* rather than *added to the input*. That placement is why Chapter 4 says RoPE "acts inside attention": it rotates queries and keys at every layer, right before the scores, and never touches the values.

Two consequences worth stating precisely. First, RoPE has a built-in **distance decay**: as $|m - n|$ grows the paired rotations drift out of phase and their expected contribution to the score shrinks -- a sensible "closer tokens matter more" prior, without anyone hard-coding it. Second, naive RoPE *still* breaks past its training length: the lowest-frequency pairs rotate into absolute angles they never saw in training, and attention degrades. Fixing that -- rescaling the frequencies (Position Interpolation), warping them per band (NTK-aware, YaRN), or searching them (LongRoPE) -- is the entire long-context-extension literature, picked up in L4 and in node 7.8.

**(f) ALiBi -- attention with linear biases (Press et al., 2021).** Drop position vectors entirely and bias the score by raw distance:

$$\text{score}_{ij} = q_i^\top k_j - m\,(i - j), \qquad j \le i,$$

where $m$ is a fixed, non-learned slope assigned per head (a geometric sequence of slopes across the heads). Tokens farther back get a larger subtraction -- a built-in recency bias. Zero added parameters, and because the bias is just a function of distance it keeps working at lengths well beyond training: ALiBi was *the* strong length-extrapolation result before RoPE-scaling matured. The tradeoff is that a monotone recency penalty is a blunt prior -- it hurts tasks that must reach far back (long-range retrieval), where RoPE's phase structure is more expressive.

**(g) NoPE -- no positional encoding (Kazemnejad et al., 2023).** The surprise: a *decoder-only* transformer with no positional encoding at all can still learn order, and on several algorithmic / length-generalization tasks it beats every explicit scheme. The reason is the **causal mask**. Token $i$ attends to $\{0, \dots, i\}$ but not the future, so the *count* of visible tokens already encodes absolute position -- the symmetry that part (a) proved for unmasked attention is broken by the mask itself, before any encoding is added. Kazemnejad et al. show NoPE can in principle represent both absolute and relative encodings, and in practice it behaves like a T5-style relative scheme. The sharp caveat: this rests entirely on causal masking. A bidirectional encoder with no positional encoding stays permutation-equivariant and genuinely cannot tell order. And "wins on length-generalization probes" is not "replaces RoPE in production" -- frontier long-context LLMs still ship RoPE. NoPE is the result proving position can come from the *structure* of attention, not only from an added signal.

### L4 -- The research view

**The throughline.** Read the six schemes in order and one arc dominates: the field kept moving *away* from "add an absolute position to the input" and *toward* "express relative distance inside attention." Sinusoidal (2017) and learned-absolute were both absolute and additive. Shaw (2018) and T5 (2020) moved position into the score as an explicit relative term. RoPE (2021) made the relative behavior fall out of an absolute rotation -- keeping the simplicity of "apply something per position" while getting the generalization of "depends only on distance." ALiBi (2021) went barer still: no vectors, just a distance penalty. NoPE (2023) showed that in a causal model you can sometimes inject nothing and let the mask carry position. Two forces drove the arc: attention fundamentally cares about *relationships* between tokens (distances), not coordinates; and an absolute signal added at the input has to survive unaided through every layer, whereas a signal re-applied inside each attention layer (RoPE, ALiBi) never decays with depth.

**Where it actually landed (as of mid-2026).** RoPE is the default in essentially every open decoder LLM -- Llama 1/2/3, Mistral, Qwen, Gemma, DeepSeek, Phi. ALiBi had a real run (BLOOM, MPT, early long-context models) and survives where cheap extrapolation matters more than long-range precision. Learned-absolute persists in vision transformers and some encoders. T5-style relative bias lives on in the T5 lineage. NoPE remains mostly a research result and a hybrid building block, not a production replacement for RoPE.

**The long-context subplot (the ⏳ part -- verify live).** The action has moved from "how to encode position" (largely settled on RoPE) to "how to stretch a RoPE model past its training length." The core failure: a model trained to length $L$ degrades sharply past $L$ because RoPE's low-frequency pairs rotate into absolute angles never seen in training -- and as Position Interpolation's authors showed, naive extrapolation can produce catastrophically large attention scores. The fixes, in order of appearance:

- **Position Interpolation (PI)** -- Chen et al., 2023 (arXiv:2306.15595). Linearly *downscale* position indices ($m \to m \cdot L/L'$) so a longer sequence folds back into the trained angle range. Extends LLaMA to 32k with under 1000 fine-tuning steps. Simple and effective; it costs some short-context resolution because every frequency is squeezed equally.
- **NTK-aware scaling** -- community-originated (bloc97), 2023. Instead of squeezing all frequencies equally, change the RoPE base $\theta$ so high (local) frequencies are barely touched and low (global) frequencies are interpolated more. Often works with little or no fine-tuning for modest extensions; "Dynamic NTK" grows the scale with the current sequence length at inference.
- **YaRN** -- Peng et al., 2023 (arXiv:2309.00071). The refined version: **NTK-by-parts** splits dimensions into bands (leave high-frequency local dims alone, interpolate low-frequency global dims, blend the middle) and adds an attention-softmax temperature correction. ~10x less data and ~2.5x fewer steps than PI for the same extension; widely used (Qwen, DeepSeek, Nous).
- **LongRoPE** -- Ding et al., 2024 (arXiv:2402.13753). Treats the per-dimension rescale factors as a search problem (evolutionary search over RoPE's non-uniformities) plus a progressive 256k -> 2M extension. Pushes context past 2 million tokens; shipped in Phi-3.
- **Just raise the base** -- the pragmatic production move: increase `rope_theta` and continue-pretrain. Yi-34B went 10k -> 5M for 200k context; CodeLlama raised the base to 1e6; the Llama 3 family ships a large base and the community pushes it further for 64k+ recall.

The pattern: RoPE won on elegance, then the entire frontier of "200k / 1M / 2M context" became a story about *interpolating its frequencies*, not replacing it. Direct setup for node 7.8 (long-context inference).

**Tradeoffs, compressed.** RoPE -- expressive, relative, the default, but needs interpolation tricks past training length. ALiBi -- free extrapolation and zero parameters, but a blunt recency bias that weakens long-range retrieval. Learned-absolute -- maximally flexible in-distribution, zero extrapolation. Sinusoidal -- parameter-free and unbounded in principle, but empirically weaker than RoPE and largely retired in current LLMs. NoPE -- elegant and competitive on length generalization for causal models, but leans entirely on the mask and isn't a production default.

### L5 -- Implementation (from scratch, no black boxes)

Two encoders, both runnable. The point is to *see* that sinusoidal is a table you add once at the input, and RoPE is a rotation you apply to Q and K inside every attention layer.

```python
import torch

# --- 1. Sinusoidal: a fixed (seq_len, d_model) table you ADD to the embeddings once ---

def sinusoidal_encoding(seq_len, d_model, base=10000.0):
    pos = torch.arange(seq_len).unsqueeze(1)             # (seq_len, 1)
    idx = torch.arange(0, d_model, 2)                    # (d_model/2,)  -> 0, 2, 4, ...
    inv_freq = base ** (-(idx / d_model))                # (d_model/2,)  theta_i = 10000^{-2i/d}
    angles = pos * inv_freq                              # (seq_len, d_model/2)
    pe = torch.zeros(seq_len, d_model)
    pe[:, 0::2] = torch.sin(angles)                      # even dims: sin
    pe[:, 1::2] = torch.cos(angles)                      # odd dims:  cos
    return pe                                            # (seq_len, d_model)

# usage:  x = token_embeddings + sinusoidal_encoding(seq_len, d_model)   # added ONCE, at the input


# --- 2. RoPE: rotate Q and K by an angle proportional to position, INSIDE attention ---

def rope_tables(seq_len, d_head, base=10000.0):
    """cos/sin of shape (seq_len, d_head). Pair i rotates at theta_i = base^{-2i/d}."""
    assert d_head % 2 == 0
    idx = torch.arange(0, d_head, 2)                     # (d_head/2,)
    inv_freq = base ** (-(idx / d_head))                 # (d_head/2,)
    pos = torch.arange(seq_len).unsqueeze(1)             # (seq_len, 1)
    angles = pos * inv_freq                              # (seq_len, d_head/2)
    angles = torch.cat([angles, angles], dim=-1)        # (seq_len, d_head)  -- duplicate across halves
    return angles.cos(), angles.sin()                   # each (seq_len, d_head)

def rotate_half(x):
    x1, x2 = x.chunk(2, dim=-1)                          # each (..., d_head/2)
    return torch.cat([-x2, x1], dim=-1)                 # (..., d_head)

def apply_rope(x, cos, sin):
    """x: (batch, heads, seq, d_head); cos/sin: (seq, d_head). Returns x's shape."""
    return x * cos + rotate_half(x) * sin

# half-split note: this pairs dim i with dim i+d/2 (not 2i with 2i+1). For pair (i, i+d/2):
#     out_i        = x_i * cos - x_{i+d/2} * sin
#     out_{i+d/2}  = x_{i+d/2} * cos + x_i * sin
# which is exactly a 2-D rotation of that pair by pos*theta_i -- the block-diagonal rotation
# from L3(e), with an equivalent choice of which dims form each pair.


if __name__ == "__main__":
    torch.manual_seed(0)
    b, h, seq, d = 1, 2, 8, 16
    q = torch.randn(b, h, seq, d)
    k = torch.randn(b, h, seq, d)

    cos, sin = rope_tables(seq, d)
    q_rot = apply_rope(q, cos, sin)
    k_rot = apply_rope(k, cos, sin)
    print(q_rot.shape)                                  # torch.Size([1, 2, 8, 16]) -- shape preserved

    # The relative property, shown cleanly: take ONE q and ONE k vector, place them at
    # different absolute positions but the SAME offset -> identical attention score.
    q0, k0 = torch.randn(d), torch.randn(d)

    def score(m, n):
        qm = apply_rope(q0.view(1, 1, 1, d), cos[m:m + 1], sin[m:m + 1])
        kn = apply_rope(k0.view(1, 1, 1, d), cos[n:n + 1], sin[n:n + 1])
        return (qm.flatten() @ kn.flatten()).item()

    print(round(score(5, 2), 5), round(score(6, 3), 5))  # offset 3 both -> equal
    print(round(score(7, 2), 5))                         # offset 5 -> different
```

Run it and the property from L3(e) becomes concrete: `score(5,2)` and `score(6,3)` match to numerical precision because the offset is identical, while `score(7,2)` differs -- RoPE made the dot product a function of relative distance, exactly as the derivation promised. Sinusoidal goes in once at the input; RoPE rides along inside attention on every layer. Neither has a single learnable parameter.

### Common misconceptions

- **"Positional encodings are added to Q, K, and V."** Depends which kind, and the difference matters. The *additive* encodings (sinusoidal, learned) are added once to the input embedding, before any projection, so they reach Q, K, and V indirectly. **RoPE** is different: it rotates **only Q and K**, right before the scores, and never touches V. Conflating the two produces wrong implementations.
- **"RoPE is a learned embedding."** It has **zero** learned parameters. Like sinusoidal, it's a fixed function of position; the model learns to *use* the rotation, it does not learn the rotation.
- **"Sinusoidal encodes absolute position, so it can't do relative."** It stores absolute position, but the shift-is-rotation property (L3b) means a linear layer can recover relative offsets from it. Relative behavior is *reachable*; RoPE just makes it automatic and exact instead of something the model has to learn to extract.
- **"To get longer context, raise `max_position_embeddings` / use a bigger position table."** For learned-absolute there is literally no row for the new positions. For RoPE, naively running past the training length degrades badly -- you need PI / NTK / YaRN / LongRoPE. Context length is a positional-*generalization* problem, not a slider (see nodes 4.11, 7.8).
- **"RoPE changes attention's cost / makes it cheaper."** No. RoPE is an elementwise rotation on Q and K; the attention itself is still $O(n^2)$. RoPE changes what the scores *mean*, not what they cost. (RoFormer's linear-attention experiments are a separate idea from RoPE-the-encoding.)

### Papers

- Vaswani et al. -- *Attention Is All You Need* (2017), arXiv:1706.03762 -- sinusoidal encoding (Section 3.5).
- Shaw, Uszkoreit, Vaswani -- *Self-Attention with Relative Position Representations* (2018), arXiv:1803.02155 -- the first relative scheme.
- Dai et al. -- *Transformer-XL* (2019), arXiv:1901.02860 -- relative encoding + segment recurrence.
- Raffel et al. -- *Exploring the Limits of Transfer Learning (T5)* (2020), arXiv:1910.10683 -- the learned scalar relative bias.
- Su et al. -- *RoFormer: Enhanced Transformer with Rotary Position Embedding* (2021), arXiv:2104.09864 -- RoPE.
- Press, Smith, Lewis -- *Train Short, Test Long: Attention with Linear Biases (ALiBi)* (2021), arXiv:2108.12409.
- Chen et al. -- *Extending Context Window of LLMs via Position Interpolation* (2023), arXiv:2306.15595 -- PI.
- Peng et al. -- *YaRN: Efficient Context Window Extension of LLMs* (2023), arXiv:2309.00071 -- NTK-by-parts + Dynamic NTK.
- Kazemnejad et al. -- *The Impact of Positional Encoding on Length Generalization in Transformers* (2023), arXiv:2305.19466 -- NoPE.
- Ding et al. -- *LongRoPE: Extending LLM Context Window Beyond 2 Million Tokens* (2024), arXiv:2402.13753.

### Study materials

- **Book chapter** -- Sebastian Raschka, *Build a Large Language Model (From Scratch)* -- the positional-embedding section of the attention chapter (clean, code-first treatment of absolute embeddings; RoPE in the companion repo).
- **Video** -- Umar Jamil, *LLaMA explained* (YouTube) -- derives RoPE with the rotation math and walks the `rotate_half` implementation against the formulas.
- **Blog** -- EleutherAI, *Rotary Embeddings: A Relative Revolution* (blog.eleuther.ai/rotary-embeddings) for RoPE itself, and *Extending the RoPE* (blog.eleuther.ai/yarn) for the PI -> NTK -> YaRN scaling story. Dated and primary-source-adjacent.
- **Visual / intuitive explainer** -- Amirhossein Kazemnejad, *Transformer Architecture: The Positional Encoding* (kazemnejad.com) -- the classic intuition-building walk through sinusoidal encodings, by the same author who later wrote the NoPE paper.

### Read next (graph edges)

- **Attention** -> Chapter 4 (the layer this one supplies order to; RoPE acts *inside* it -- and Chapter 4 links back here).
- **Embeddings** -> Chapter 2 (additive encodings are summed with the token embeddings; the shared input representation).
- **Linear algebra: orthogonality & rotation matrices** -> node 1.1 (RoPE *is* an orthogonal rotation -- the math foundation).
- **Long-context inference** -> node 7.8 (PI / NTK / YaRN / LongRoPE -- extending RoPE past its training length).
- **Context window** -> node 4.11 (positional generalization is one of the things that bound usable context).
- **The full decoder block** -> Chapter 8 (where positional encoding sits in the end-to-end forward pass).

---

*Chapter 3 status: complete -- written to the Volume 8 depth standard (L1-L5 + misconceptions, papers, study materials, read-next). Edges into Chapter 4 are bidirectional. -- DataMaster*

---

## Chapter 4: Attention -- The Core Mechanism

### L1 -- Intuition (the 5-minute version)

The meaning of a word depends on the other words around it. In *"The animal didn't cross the street because it was too tired,"* what does **it** refer to? You resolved that instantly -- *it* points back to *animal*, not *street*. Attention is the mechanism that lets a model do the same thing: at every position, look at every other position and pull in the ones that matter, weighted by how relevant they are.

That last part is the whole idea. An older RNN read left-to-right, squeezing everything it had seen into one fixed-size memory vector -- a bottleneck that blurred long-range connections. Attention throws the bottleneck out. **Every token sees every other token directly, in parallel, and learns its own answer to "who should I be looking at?"** No fixed memory, no forced ordering of computation, no long-range information loss. Just a learned, content-based lookup happening at every position at once.

If you remember one sentence: *attention is a learned, soft "look-up the relevant tokens and blend them in" operation, applied independently at every position.*

### L2 -- The engineer's mental model (a differentiable dictionary)

Think of a Python dict. `scores[key]` does a *hard* match: the key is either there or it isn't. Attention is the **soft, differentiable** version of that lookup.

Every token produces three vectors:

- **Query (Q)** -- "what am I looking for?"
- **Key (K)** -- "what do I offer?"
- **Value (V)** -- "what will I hand over if you match me?"

The mechanism:

1. Take a token's **Query** and compare it against **every** token's **Key** (dot product = similarity).
2. Turn those similarities into weights with a softmax (they sum to 1).
3. Output = the weighted sum of everyone's **Values**.

So instead of retrieving one entry by exact key, you retrieve a *weighted blend* of all entries, where the weights come from how well each Key matches your Query. Because every step is differentiable, the projections that produce Q, K, and V are *learned* -- the model figures out what "relevant" means for the task. That's the entire trick: **content-addressable memory, made smooth enough to train with gradient descent.**

### L3 -- The mathematics

Let the input be a sequence of $n$ tokens, each already embedded into a vector of dimension $d_{model}$:

$$X \in \mathbb{R}^{n \times d_{model}}$$

We project $X$ into queries, keys, and values with three learned weight matrices:

$$Q = XW_Q, \quad K = XW_K, \quad V = XW_V$$

where $W_Q, W_K \in \mathbb{R}^{d_{model} \times d_k}$ and $W_V \in \mathbb{R}^{d_{model} \times d_v}$, giving $Q, K \in \mathbb{R}^{n \times d_k}$ and $V \in \mathbb{R}^{n \times d_v}$.

**Scores.** Every query dotted with every key:

$$S = QK^\top \in \mathbb{R}^{n \times n}, \qquad S_{ij} = q_i \cdot k_j$$

$S_{ij}$ is "how much token $i$ should attend to token $j$." This $n \times n$ matrix is the heart of everything -- and the source of attention's cost.

**The scale factor (and the real reason for it).** We don't use $S$ directly; we divide by $\sqrt{d_k}$:

$$\text{Attention}(Q,K,V) = \text{softmax}\!\left(\frac{QK^\top}{\sqrt{d_k}}\right)V$$

Most intros say this "stabilizes training" and move on. The precise reason: if the components of $q_i$ and $k_j$ are roughly independent with mean 0 and variance 1, then their dot product $q_i \cdot k_j$ has mean 0 and **variance $d_k$**. For a large $d_k$ (say 64 or 128), the raw scores swing to large magnitudes. Feed large-magnitude logits into a softmax and it saturates -- almost all the weight collapses onto a single token, and the softmax's gradient in that regime is nearly zero, so learning stalls. Dividing by $\sqrt{d_k}$ rescales the variance back to $\approx 1$, keeping the softmax in a responsive, trainable range. It's a variance-control argument, not a vague hand-wave.

**Softmax.** Applied row-wise, so each token's attention weights form a probability distribution:

$$A = \text{softmax}(S/\sqrt{d_k}) \in \mathbb{R}^{n \times n}, \qquad \sum_j A_{ij} = 1$$

**Output.** Each token's new representation is the weighted sum of all Values:

$$\text{Output} = A V \in \mathbb{R}^{n \times d_v}$$

**Causal masking.** In an autoregressive (decoder) model, token $i$ must not peek at future tokens $j > i$ -- otherwise it cheats during training by seeing the answer. We enforce this *before* the softmax by setting those scores to $-\infty$:

$$S_{ij} = -\infty \quad \text{for } j > i \;\;\Rightarrow\;\; A_{ij} = 0 \text{ after softmax}$$

$e^{-\infty} = 0$, so masked positions get exactly zero weight.

**Complexity (why this matters later).** $S$ is $n \times n$, so attention costs $O(n^2 \cdot d_k)$ compute and $O(n^2)$ memory. Double the context length, quadruple the cost. This single fact is *why* the KV cache, FlashAttention, and sparse-attention variants exist -- all covered in later chapters. Keep it in mind; it's the gravity that bends the rest of the field.

```mermaid
flowchart LR
    X["Input X<br/>(n x d_model)"] --> Q["Q = X.W_Q"]
    X --> K["K = X.W_K"]
    X --> V["V = X.W_V"]
    Q --> S["Scores = Q.K^T<br/>(n x n)"]
    K --> S
    S --> SC["Scale: / sqrt(d_k)"]
    SC --> M["Causal mask<br/>(optional)"]
    M --> A["Softmax -> weights A<br/>(n x n)"]
    A --> O["Output = A.V<br/>(n x d_v)"]
    V --> O
```

### L4 -- Multi-head attention & the research view

**Why one head isn't enough.** A single attention operation produces *one* softmax-weighted average per position -- it can only express one notion of "relevance" at a time. But language has many simultaneous relationships: syntactic agreement, coreference ("it" -> "animal"), positional proximity, semantic role. One head has to pick one. The fix is to run several attention operations in parallel -- **heads** -- each with its own $W_Q, W_K, W_V$, so each can specialize.

**Mechanism.** Split the model dimension into $h$ heads, each of size $d_k = d_{model}/h$. Run attention independently per head, concatenate the outputs, and mix them with a final projection $W_O$:

$$\text{MHA}(X) = \text{Concat}(\text{head}_1, \dots, \text{head}_h)\,W_O$$

Note the consequence: heads **split** $d_{model}$, they don't add to it. More heads means *smaller* per-head dimension. This is a tradeoff, not free capacity (see misconceptions).

**Where the field went (and why).** The vanilla design above is "multi-head attention" (MHA). Inference cost -- specifically the memory of caching K and V for every head at every position -- pushed two important variants:

- **MQA (Multi-Query Attention)** -- *Shazeer, 2019.* All heads share a **single** K and V projection; only the Query stays per-head. This shrinks the KV cache by a factor of $h$, making generation dramatically faster and lighter, at a small quality cost.
- **GQA (Grouped-Query Attention)** -- *Ainslie et al., 2023.* The middle ground: heads are split into a few groups, and each group shares one K/V. It recovers most of MHA's quality with most of MQA's speed, and it's the modern default (Llama 2 70B and the Llama 3 family use it).
- **RoPE (Rotary Position Embedding)** -- *Su et al., 2021.* Injects position by *rotating* Q and K rather than adding a position vector; generalizes to longer sequences better. Lives in the positional-encoding chapter, but it acts *inside* attention.
- **FlashAttention** -- *Dao et al., 2022.* Identical math, but an IO-aware GPU kernel that never writes the full $n \times n$ matrix to slow HBM memory. **Exact, not approximate** -- just faster and far lighter on memory. Covered in the inference chapter.
- **Sparse / sliding-window attention** -- restrict which tokens each token may see, trading some global reach to break the $O(n^2)$ wall.

The throughline: the math in L3 is fixed and elegant; almost all "attention research" since is about paying its quadratic bill more cheaply.

### L5 -- Implementation (from scratch, no black boxes)

We deliberately avoid `torch.nn.MultiheadAttention` -- the entire point is to see every tensor and shape.

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


def scaled_dot_product_attention(Q, K, V, causal=False):
    """Q, K, V: (batch, heads, seq, d_k). Returns (output, attn_weights)."""
    d_k = Q.size(-1)
    scores = (Q @ K.transpose(-2, -1)) / (d_k ** 0.5)      # (b, h, seq, seq)

    if causal:
        seq = scores.size(-1)
        mask = torch.tril(torch.ones(seq, seq, device=Q.device)).bool()
        scores = scores.masked_fill(~mask, float('-inf'))   # block the future

    attn = scores.softmax(dim=-1)                           # rows sum to 1
    return attn @ V, attn                                   # (b, h, seq, d_k)


class MultiHeadSelfAttention(nn.Module):
    def __init__(self, d_model, n_heads):
        super().__init__()
        assert d_model % n_heads == 0, "d_model must be divisible by n_heads"
        self.d_model, self.n_heads = d_model, n_heads
        self.d_k = d_model // n_heads
        # one big projection per role, sliced into heads below
        self.W_q = nn.Linear(d_model, d_model, bias=False)
        self.W_k = nn.Linear(d_model, d_model, bias=False)
        self.W_v = nn.Linear(d_model, d_model, bias=False)
        self.W_o = nn.Linear(d_model, d_model, bias=False)

    def forward(self, x, causal=False):
        b, n, _ = x.shape
        # project, then reshape to (b, heads, seq, d_k)
        q = self.W_q(x).view(b, n, self.n_heads, self.d_k).transpose(1, 2)
        k = self.W_k(x).view(b, n, self.n_heads, self.d_k).transpose(1, 2)
        v = self.W_v(x).view(b, n, self.n_heads, self.d_k).transpose(1, 2)

        out, _ = scaled_dot_product_attention(q, k, v, causal=causal)

        # concat heads back together and mix
        out = out.transpose(1, 2).contiguous().view(b, n, self.d_model)
        return self.W_o(out)


# sanity check
if __name__ == "__main__":
    x = torch.randn(2, 5, 64)          # batch=2, seq=5, d_model=64
    mha = MultiHeadSelfAttention(d_model=64, n_heads=8)
    y = mha(x, causal=True)
    print(y.shape)                     # torch.Size([2, 5, 64])  -- shape preserved
```

Run it and watch the shapes: input `(2, 5, 64)` goes in, the same `(2, 5, 64)` comes out -- attention *transforms* representations, it doesn't change their size. That shape-preservation is exactly why you can stack these blocks dozens of times.

### Common misconceptions

- **"Attention weights are explanations."** Tempting, but not reliable. High attention weight does not equal causal importance -- there's a well-known line of work showing attention maps can be altered without changing the model's output. Treat them as *one* diagnostic signal, never as ground-truth reasoning.
- **"The $\sqrt{d_k}$ is just for numerical stability."** It's specifically variance control: it keeps the softmax's input variance near 1 so it doesn't saturate and kill gradients. A precise statement beats a vague one.
- **"More heads means more capacity."** Heads *split* a fixed $d_{model}$ -- more heads means a smaller per-head dimension. Slice too thin and each head is starved. It's a tradeoff with a sweet spot, not a free win.
- **"Attention is the whole transformer."** No. Attention *mixes information across tokens*; the feed-forward block (next chapter) does most of the per-token computation and holds the majority of the parameters. A transformer is attention **plus** FFN **plus** residuals **plus** normalization, repeated.
- **"Self-attention understands word order."** It does not, on its own -- it is permutation-equivariant. Shuffle the tokens and the attention layer produces the correspondingly shuffled output; "dog bites man" and "man bites dog" are identical to it. *All* order information comes from positional encoding (Chapter 3). Remove that and word order vanishes.

### Papers

- Vaswani et al. -- *Attention Is All You Need* (2017), arXiv:1706.03762 -- the original transformer.
- Shazeer -- *Fast Transformer Decoding: One Write-Head is All You Need* (2019), arXiv:1911.02150 -- MQA.
- Ainslie et al. -- *GQA: Training Generalized Multi-Query Transformer Models from Multi-Head Checkpoints* (2023), arXiv:2305.13245 -- grouped-query attention.
- Su et al. -- *RoFormer: Enhanced Transformer with Rotary Position Embedding* (2021), arXiv:2104.09864 -- RoPE.
- Dao et al. -- *FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness* (2022), arXiv:2205.14135.

### Study materials

- **Book chapter** -- Sebastian Raschka, *Build a Large Language Model (From Scratch)*, Ch. 3 "Coding Attention Mechanisms" -- self-attention, causal masking, and multi-head, built from scratch in code.
- **Video** -- 3Blue1Brown, *Attention in transformers, visually explained* (the visual gold standard for $QK^\top$ and the softmax), paired with Andrej Karpathy, *Let's build GPT from scratch* (builds causal self-attention in code, every line).
- **Blog** -- Jay Alammar, *The Illustrated Transformer* (jalammar.github.io) -- the canonical visual walkthrough of attention and multi-head attention.
- **Visual / interactive** -- *Transformer Explainer* (poloclub.github.io/transformer-explainer) and Brendan Bycroft's *LLM Visualization* (bbycroft.net/llm) -- watch attention scores and the full forward pass animate on a real GPT.

### Read next (graph edges)

- **QKV projections** -- the three matrices that feed this chapter (deepened inline in L3).
- **Positional encoding / RoPE** -> Chapter 3 (supplies the order this layer lacks).
- **Multi-head attention** -> promoted to its own chapter next pass.
- **The FFN block** -> Chapter 6 (the *other* half of a transformer block).
- **Residuals & normalization** -> Chapter 7 (how this attention sublayer is wrapped into a full block).
- **The KV cache** -> node 7.3 (caches the K, V computed here to make generation cheap).
- **Attention kernels** -> node 7.4 (FlashAttention -- the IO-aware way to compute this exact operation).
- **Mixture of Experts** -> node 8.5 (where the FFN that follows attention gets swapped for routed experts).

---

*Chapter 4 status: complete -- this is the depth standard for Volume 8. -- DataMaster*

---

## Chapter 6: The Feed-Forward Network (FFN) Block

> Attention mixes information *between* tokens. The FFN does the computation *at* each token. A transformer block is exactly these two, alternating -- and the FFN, the boring half nobody talks about, holds roughly two-thirds of the model's parameters.

### L1 -- Intuition (the 5-minute version)

Attention (Chapter 4) gathers: every token pulls in whatever is relevant from the rest of the sequence. But gathering isn't thinking. Once a token has its context in hand, something has to actually *process* it -- transform it, decide what it means, recall learned facts. That's the **feed-forward network**, and it runs on each token on its own, right after attention, in every block.

Hold onto this split: **attention moves information across positions; the FFN computes at each position.** Attention is the only place tokens talk to each other. The FFN never looks sideways -- it takes one token's vector and runs it through the same small two-layer network every other token goes through. Stack the blocks and you get an alternation: gather context (attention), think about it (FFN), gather again, think again.

Two facts that surprise people. First, the FFN is where **most of the parameters live** -- about two-thirds of each block. The glamorous part (attention) is the minority of the weights; the plain MLP is the bulk. Second, that's *why* Mixture-of-Experts (node 8.5) targets the FFN: if that's where the parameters and the compute sit, that's what you make sparse.

### L2 -- The engineer's mental model

The FFN is the simplest module in the transformer: a two-layer MLP applied to each token vector independently.

- Take the token's vector (dimension $d_{model}$).
- **Expand** it to a much wider hidden dimension $d_{ff}$ (classically $4 \times d_{model}$) with a linear layer.
- Apply a nonlinearity (ReLU originally, GELU in the GPT era, SwiGLU in modern LLMs).
- **Contract** back to $d_{model}$ with a second linear layer.

Expand -> nonlinearity -> contract. The wide middle is where the capacity lives: it gives the network room to compute many nonlinear features of the token, then squeeze the useful ones back into the residual stream. A useful reading: the first layer's rows act as **keys** that detect patterns in the token, and the second layer's columns are **values** written back when those patterns fire -- the FFN as an associative memory (Geva et al. made this precise). It's where a lot of the model's factual and lexical knowledge ends up stored.

"Position-wise" is the load-bearing phrase: the *same* FFN weights hit every position separately, with zero token-to-token interaction -- that already happened in attention. An FFN over a sequence is just one MLP run in parallel over $n$ independent vectors.

### L3 -- The mathematics

**Standard FFN (Vaswani et al., 2017).** For a single token vector $x \in \mathbb{R}^{d_{model}}$:

$$\text{FFN}(x) = W_2\,\phi(W_1 x + b_1) + b_2$$

with $W_1 \in \mathbb{R}^{d_{ff} \times d_{model}}$, $W_2 \in \mathbb{R}^{d_{model} \times d_{ff}}$, and $\phi$ a nonlinearity. Over the whole sequence $X \in \mathbb{R}^{n \times d_{model}}$ it is the same map broadcast across the $n$ rows -- no mixing between rows. Classically $d_{ff} = 4\,d_{model}$.

Why expand then contract? The hidden layer is where nonlinear features are computed; wider hidden = more features, so the expansion ratio is the capacity-vs-compute lever. And the nonlinearity is essential: without $\phi$, the two matrices collapse into a single linear map $W_2 W_1$ and the FFN adds nothing beyond one projection.

**Activations.** $\text{ReLU}(x) = \max(0, x)$ (original); $\text{GELU}(x) = x\,\Phi(x)$ with $\Phi$ the standard-normal CDF (a smooth ReLU, used in BERT/GPT). Both are pointwise.

**Gated variants (the GLU family).** A GLU splits the expansion into two projections and uses one to *gate* the other elementwise:

$$\text{GLU}(x) = (W_1 x) \odot \sigma(W_3 x)$$

**SwiGLU** swaps the sigmoid gate for Swish/SiLU ($\text{Swish}(z) = z\,\sigma(z)$):

$$\text{SwiGLU-FFN}(x) = W_2\big(\text{Swish}(W_1 x) \odot (W_3 x)\big)$$

Now there are **three** weight matrices ($W_1, W_3: d_{model}\to d_{ff}$; $W_2: d_{ff}\to d_{model}$). To hold the parameter count equal to a standard FFN, $d_{ff}$ is shrunk to about $\tfrac{2}{3}\cdot 4\,d_{model}$ -- e.g. Llama uses $d_{ff}\approx \tfrac{8}{3}d_{model}$ rounded to a hardware-friendly multiple. The gate lets the network learn, per hidden unit, how much signal to pass -- a data-dependent multiplicative interaction a pointwise activation cannot express. Shazeer's own verdict on *why* it helps: "We offer no explanation as to why these architectures seem to work; we attribute their success, as all else, to divine benevolence." It is an empirical win, and it is now the default (Llama, Mistral, Qwen, PaLM, Gemma).

**Parameter accounting (the headline).** A standard FFN has $2\,d_{model}\,d_{ff} = 8\,d_{model}^2$ parameters per layer. One attention block ($W_Q, W_K, W_V, W_O$) has $4\,d_{model}^2$. So FFN : attention $\approx 8 : 4 = \mathbf{2 : 1}$ -- the FFN is about two-thirds of each block's parameters (SwiGLU's three matrices at the reduced $d_{ff}$ land in the same place). That ratio is the entire reason MoE replaces the FFN with routed experts (node 8.5): it is where the weights and the FLOPs concentrate.

```mermaid
flowchart LR
    X["token x<br/>(d_model)"] --> W1["W1: expand<br/>to d_ff"]
    W1 --> ACT["Swish / GELU"]
    ACT --> MUL(["&#8857;"])
    X --> W3["W3: gate<br/>to d_ff"]
    W3 --> MUL
    MUL --> W2["W2: contract<br/>to d_model"]
    W2 --> OUT["out<br/>(d_model)"]
```

> SwiGLU is drawn above; the classic FFN is just the top path -- `W1 -> activation -> W2`, with no gate branch.

### L4 -- Research view

- **The 4x ratio** is a convention from the original transformer, not a law; some models tune it. What is stable is "wide hidden, then back down."
- **Activation arc:** ReLU (2017) -> GELU (BERT, GPT-2/3) -> SwiGLU (Shazeer 2020, now the open-LLM default), with GeGLU (GELU-gated) the other common gated form. Gating costs a third matrix and consistently improves perplexity at fixed parameters/compute.
- **FFN as memory:** Geva et al. (2021) showed the FFN behaves like key-value memory -- first-layer neurons are pattern detectors (keys) over the residual stream, second-layer columns are the values written back. This reframes the FFN from "generic MLP" to "where learned associations live," and it is the substrate a lot of interpretability work (and SAEs, node 11.2) builds on.
- **Why MoE targets it:** since the FFN is ~2/3 of parameters and fires on every token, replacing the single FFN with $N$ experts plus a top-$k$ router buys an enormous parameter count at roughly constant *active* compute. Node 8.5.
- **Placement:** the FFN sublayer is wrapped in a residual + normalization exactly like the attention sublayer -- that wrapping (pre-norm vs post-norm) and the full assembled block are node 4.7, next.

### L5 -- Implementation (from scratch, no black boxes)

```python
import torch
import torch.nn as nn
import torch.nn.functional as F


class FFN(nn.Module):
    """Classic transformer FFN: expand -> nonlinearity -> contract."""
    def __init__(self, d_model, d_ff=None, activation=F.gelu):
        super().__init__()
        d_ff = d_ff or 4 * d_model                  # classic 4x expansion
        self.W1 = nn.Linear(d_model, d_ff)          # expand:   d_model -> d_ff
        self.W2 = nn.Linear(d_ff, d_model)          # contract: d_ff -> d_model
        self.act = activation

    def forward(self, x):                           # x: (batch, seq, d_model)
        return self.W2(self.act(self.W1(x)))        # same shape back


class SwiGLU_FFN(nn.Module):
    """Gated FFN (Llama-style). Three matrices; d_ff shrunk to keep params ~equal."""
    def __init__(self, d_model, d_ff=None):
        super().__init__()
        d_ff = d_ff or int(2 / 3 * 4 * d_model)     # 4x, then *2/3 for the extra gate matrix
        self.W1 = nn.Linear(d_model, d_ff, bias=False)   # gate branch -> Swish
        self.W3 = nn.Linear(d_model, d_ff, bias=False)   # value branch
        self.W2 = nn.Linear(d_ff, d_model, bias=False)   # contract

    def forward(self, x):                           # x: (batch, seq, d_model)
        return self.W2(F.silu(self.W1(x)) * self.W3(x))  # Swish(W1 x) ⊙ (W3 x)


if __name__ == "__main__":
    x = torch.randn(2, 5, 64)                       # batch=2, seq=5, d_model=64
    print(FFN(64)(x).shape)                         # torch.Size([2, 5, 64])
    print(SwiGLU_FFN(64)(x).shape)                  # torch.Size([2, 5, 64])

    # the headline ratio: FFN params vs one attention block (W_Q,W_K,W_V,W_O)
    d = 512
    ffn_params = sum(p.numel() for p in FFN(d).parameters())
    attn_params = 4 * d * d
    print(ffn_params, attn_params, round(ffn_params / attn_params, 2))   # ~2.0x
```

Shape is unchanged -- `(2, 5, 64)` in, `(2, 5, 64)` out -- so, like attention, the FFN preserves the residual-stream width and blocks stack. The param check prints roughly `2.0`: the "boring" FFN outweighs all of attention's projections combined.

### Common misconceptions

- **"Attention is where the parameters / computation are."** The reverse: the FFN holds ~2/3 of each block's parameters and most of the per-token FLOPs. Attention is the minority of the weights -- it is just the part that moves information *between* tokens.
- **"The FFN mixes information across tokens."** No -- it is strictly position-wise; the same MLP runs on each token independently. All cross-token mixing is attention's job. (Keep only FFNs, drop attention, and you no longer have a sequence model.)
- **"SwiGLU is a new activation function."** It is a gated *layer* -- two projections, one gating the other through Swish -- not a pointwise activation like ReLU/GELU. That is why it needs a third matrix.
- **"Bigger $d_{ff}$ is always better."** It trades capacity for compute and memory; past a point the parameters are better spent on depth or experts. The $4\times$ (or $\sim 2.67\times$ for SwiGLU) ratio is a sweet spot, not a ceiling.
- **"The FFN is just plumbing."** It stores a large share of the model's factual/associative knowledge (Geva et al.); model-editing and interpretability work often targets FFN weights, not attention.

### Papers

- Vaswani et al. -- *Attention Is All You Need* (2017), arXiv:1706.03762 -- the original position-wise FFN (Section 3.3).
- Shazeer -- *GLU Variants Improve Transformer* (2020), arXiv:2002.05202 -- GEGLU / SwiGLU, the gated FFN modern LLMs use.
- Geva et al. -- *Transformer Feed-Forward Layers Are Key-Value Memories* (2021), arXiv:2012.14913 -- the FFN-as-associative-memory view.
- Hendrycks & Gimpel -- *Gaussian Error Linear Units (GELUs)* (2016), arXiv:1606.08415 -- the activation used across the GPT/BERT-era FFNs.

### Study materials

- **Book chapter** -- Sebastian Raschka, *Build a Large Language Model (From Scratch)* -- the transformer-block chapter that implements the FFN (with GELU) in code.
- **Video** -- Andrej Karpathy, *Let's build GPT from scratch* -- builds the FFN as the per-token "computation" after the "communication" of attention, and states that split explicitly.
- **Blog / paper** -- Shazeer's *GLU Variants Improve Transformer* is four pages and reads like a blog post; pair it with Raschka's *Ahead of AI* posts on modern LLM architecture components.
- **Visual / interactive** -- *Transformer Explainer* (poloclub.github.io/transformer-explainer) and *LLM Visualization* (bbycroft.net/llm) -- both animate the MLP block inside the forward pass.

### Read next (graph edges)

- **Self-attention** -> Chapter 4 / node 4.4 (the other half of the block; attention mixes across tokens, the FFN computes per token -- Chapter 4 links here).
- **Activation functions** -> node 3.2 (ReLU / GELU / SwiGLU -- the nonlinearity inside the FFN; this cashes the 3.2 <-> 4.6 edge).
- **Residuals & normalization** -> node 4.7 / Chapter 7 (how the FFN sublayer is wrapped; the full assembled block -- next).
- **Mixture of Experts** -> node 8.5 (the FFN replaced by routed experts; the 4.6 <-> 8.5 edge).
- **Parameters & memory accounting** -> node 4.10 (the FFN's two-thirds share, quantified end to end).

---

*Chapter 6 status: complete -- written to the Volume 8 depth standard (L1-L5 + misconceptions, papers, study materials, read-next). Edges into Chapters 3-4 are bidirectional. -- DataMaster*

---

## Chapter 7: Residuals, Normalization & the Full Block

> You have the two sublayers -- attention (Ch. 4) and the FFN (Ch. 6). This chapter is the wrapper that makes stacking them *work*: residual connections and normalization, the two ideas that let transformers be deep. Assemble them and you have the block a model actually repeats.

### L1 -- Intuition (the 5-minute version)

You now have the two sublayers of a transformer: attention (Chapter 4) and the FFN (Chapter 6). Stack a handful and it works. Stack thirty-two, done naively, and it won't train at all -- the gradients either vanish to nothing or blow up on the way back through that many layers. Two ideas fix this, and together they're what actually lets transformers be *deep*: **residual connections** and **normalization**.

A residual connection is almost embarrassingly simple: instead of replacing a token's vector with a sublayer's output, you *add* it -- `output = x + sublayer(x)`. That little `x +` leaves a clean path for the signal (and the gradient) to skip straight past the sublayer, so deep stacks stop strangling their own gradients. Normalization is the other half: after vectors have been added and re-added dozens of times, their scale drifts; a normalization layer rescales each token's vector back to a sane range so the next sublayer gets well-behaved inputs.

Wrap each sublayer in those two -- normalize, run the sublayer, add the result back -- and you have a **transformer block**. A model is just this block repeated: attention sublayer, FFN sublayer, $L$ times, the same shape flowing through the whole stack. Chapters 3, 4, and 6 built the pieces; this is where they snap together into the layer you stack.

### L2 -- The engineer's mental model

**Residual = a gradient highway.** Write a sublayer as $y = x + F(x)$. On the backward pass, the gradient reaching $x$ always contains a clean copy of the gradient at $y$ (because of the $+x$), no matter how small $F$'s own gradient is. So the signal can never be fully choked off, however deep the stack. Residuals came from ResNet in vision (2015) and transformers adopted them wholesale.

**Normalization = keep each token's vector well-scaled.** Two variants matter:
- **LayerNorm** -- for each token, subtract the mean and divide by the std *across its feature dimension*, then apply a learnable scale and shift. Crucially this is per-token and batch-independent -- unlike BatchNorm, which normalizes across the batch and breaks for variable-length sequences and autoregressive decoding.
- **RMSNorm** -- LayerNorm with the mean-centering and the bias removed: just divide by the root-mean-square. Cheaper, and empirically just as good -- which says the *re-scaling*, not the *re-centering*, was the part that mattered. It's the modern default (Llama, Mistral, Qwen, Gemma).

**Placement = pre-norm vs post-norm**, the one design choice that decides whether deep training is easy or painful. It's just *where the norm sits relative to the residual add*: normalize the sublayer's input (pre-norm) or normalize the sum afterward (post-norm). Pre-norm won. L3 says exactly why.

### L3 -- The mathematics

**Residual connections and gradient flow.** A sublayer with a residual is $y = x + F(x)$. Differentiate:

$$\frac{\partial y}{\partial x} = I + \frac{\partial F(x)}{\partial x}.$$

So for a loss $L$, the gradient pushed back to the input is

$$\frac{\partial L}{\partial x} = \frac{\partial L}{\partial y}\Big(I + \frac{\partial F}{\partial x}\Big) = \underbrace{\frac{\partial L}{\partial y}}_{\text{clean copy}} + \frac{\partial L}{\partial y}\frac{\partial F}{\partial x}.$$

The first term passes the gradient through *unattenuated*. Even if $\partial F/\partial x$ is tiny (the vanishing-gradient regime), the input still receives at least $\partial L/\partial y$ -- the identity path is a highway gradients always have access to. Chain $L$ of these and the gradient to layer 0 is a sum that includes the undamped top-layer gradient, instead of a product of $L$ small Jacobians that decays geometrically. This is the precise reason residuals unlock depth (node 3.8).

**LayerNorm.** For a token vector $x \in \mathbb{R}^d$:

$$\mu = \frac{1}{d}\sum_{i} x_i, \quad \sigma^2 = \frac{1}{d}\sum_i (x_i - \mu)^2, \quad \text{LN}(x) = \gamma \odot \frac{x - \mu}{\sqrt{\sigma^2 + \epsilon}} + \beta,$$

with learnable $\gamma, \beta \in \mathbb{R}^d$. The statistics are computed over the feature axis, per token -- so the result does not depend on the batch or on other positions.

**RMSNorm.** Drop the mean-centering and the bias:

$$\text{RMS}(x) = \sqrt{\frac{1}{d}\sum_i x_i^2 + \epsilon}, \qquad \text{RMSNorm}(x) = \gamma \odot \frac{x}{\text{RMS}(x)}.$$

Fewer operations (no mean, no subtraction, no $\beta$), and it matches LayerNorm's quality -- evidence that constraining the *magnitude* of the vector is what stabilizes training, not forcing zero mean.

**Pre-norm vs post-norm.** Let $\text{Sublayer}$ be attention or FFN:

$$\text{Post-norm (original, 2017):} \quad x_{l+1} = \text{Norm}\big(x_l + \text{Sublayer}(x_l)\big)$$
$$\text{Pre-norm (GPT-2 onward):} \quad x_{l+1} = x_l + \text{Sublayer}\big(\text{Norm}(x_l)\big)$$

The difference is decisive. In **pre-norm**, the residual add is *outside* the norm, so there is an unnormalized identity path running from the embeddings all the way to the output -- the **residual stream** -- that every layer reads (a normalized view) and writes to (by addition). Xiong et al. (2020) proved the gradients of a pre-norm transformer are well-behaved at initialization, so it trains stably *without* learning-rate warmup. In **post-norm**, the norm sits on top of the residual sum, so the clean identity path is broken and gradients near the output grow with depth at init -- which is why the original transformer needed careful warmup and was hard to push deep. Post-norm can reach marginally better final quality when it does train (the repeated normalization regularizes), but pre-norm's stability won the field. DeepNorm (2022) is a post-norm variant with a tuned residual scaling and initialization that pushes trainable depth to 1000 layers.

**The full block (modern pre-norm decoder).** Putting Chapters 4, 6, and this one together, one layer is:

$$h = x + \text{Attention}(\text{RMSNorm}(x)), \qquad y = h + \text{FFN}(\text{RMSNorm}(h)).$$

A model stacks this $L$ times, then applies one final norm before the LM head (node 4.9). That's the entire structural recipe -- everything else is width, depth, and the choices made in Chapters 3-6.

```mermaid
flowchart TD
    X["x (residual stream)"] --> N1["RMSNorm"]
    N1 --> ATT["Multi-Head Attention"]
    X --> A1(["+"])
    ATT --> A1
    A1 --> N2["RMSNorm"]
    N2 --> FFN["FFN / SwiGLU"]
    A1 --> A2(["+"])
    FFN --> A2
    A2 --> Y["x' (to next block)"]
```

> Pre-norm: each sublayer reads a *normalized* copy of the stream (`N1`, `N2`) but writes back by adding to the *un-normalized* stream (`+`). That clean additive path down the left is the residual stream.

### L4 -- The research view

- **Post-norm -> pre-norm** was the quiet shift that made large-scale training routine. The 2017 transformer was post-norm and needed warmup; GPT-2 moved the norm inside the residual block, and nearly every decoder LLM since is pre-norm.
- **LayerNorm -> RMSNorm**: RMSNorm dropped half of LayerNorm's operation for the same quality and is now standard. The lesson -- re-centering was carrying little weight -- also informed later minimalist designs.
- **The residual stream** is the central object of mechanistic interpretability (node 11.2): a pre-norm model is best read as a shared communication bus that each attention and FFN sublayer reads from and writes to additively, with norms as read-time rescalings. Anthropic's "Mathematical Framework for Transformer Circuits" is built on exactly this view.
- **Scaling depth**: DeepNorm and related schemes (sandwich norm, NormFormer, QK-norm) target the residual/normalization machinery specifically -- it is the lever that controls trainability as models get deeper, more than attention or the FFN do.
- **Where it landed**: pre-norm + RMSNorm + residual-per-sublayer is the de facto standard block. The interesting open work is at the extremes (very deep, or very large-batch) where the pre-norm identity path can let later layers contribute too little.

### L5 -- Implementation (from scratch, no black boxes)

`LayerNorm` and `RMSNorm` built from the formulas, then the full block wiring in the attention from Chapter 4 and the FFN from Chapter 6 -- the assembly is the payoff.

```python
import torch
import torch.nn as nn

# MultiHeadSelfAttention (Chapter 4) and SwiGLU_FFN (Chapter 6) are the from-scratch
# classes built earlier; the block below is just how they're wrapped.


class LayerNorm(nn.Module):
    """Normalize across the feature dim, per token. Batch- and sequence-independent."""
    def __init__(self, d, eps=1e-5):
        super().__init__()
        self.gamma = nn.Parameter(torch.ones(d))
        self.beta = nn.Parameter(torch.zeros(d))
        self.eps = eps

    def forward(self, x):                              # x: (..., d)
        mu = x.mean(-1, keepdim=True)
        var = x.var(-1, keepdim=True, unbiased=False)
        return self.gamma * (x - mu) / torch.sqrt(var + self.eps) + self.beta


class RMSNorm(nn.Module):
    """LayerNorm minus the mean-centering and the bias. Cheaper; the Llama-era default."""
    def __init__(self, d, eps=1e-6):
        super().__init__()
        self.gamma = nn.Parameter(torch.ones(d))
        self.eps = eps

    def forward(self, x):                              # x: (..., d)
        rms = torch.sqrt(x.pow(2).mean(-1, keepdim=True) + self.eps)
        return self.gamma * x / rms


class TransformerBlock(nn.Module):
    """Pre-norm decoder block: the two sublayers, each wrapped in norm -> sublayer -> add."""
    def __init__(self, d_model, n_heads):
        super().__init__()
        self.norm1 = RMSNorm(d_model)
        self.attn = MultiHeadSelfAttention(d_model, n_heads)   # Chapter 4
        self.norm2 = RMSNorm(d_model)
        self.ffn = SwiGLU_FFN(d_model)                         # Chapter 6

    def forward(self, x, causal=True):                 # x: (batch, seq, d_model)
        x = x + self.attn(self.norm1(x), causal=causal)   # attention sublayer + residual
        x = x + self.ffn(self.norm2(x))                   # FFN sublayer + residual
        return x                                          # same shape -- blocks stack
        # post-norm would instead be:  x = norm(x + sublayer(x))  -- add INSIDE the norm


if __name__ == "__main__":
    x = torch.randn(2, 5, 64)                          # batch=2, seq=5, d_model=64
    block = TransformerBlock(d_model=64, n_heads=8)
    print(block(x).shape)                              # torch.Size([2, 5, 64]) -- one full layer
```

Same shape in, same shape out -- which is the whole reason you can stack $L$ of these and just keep going. With Chapters 3, 4, and 6, `TransformerBlock` is the entire structural heart of an LLM; what remains is how text gets in (Chapters 1-2) and how predictions come out (Chapter 9).

### Common misconceptions

- **"LayerNorm normalizes across the batch."** No -- that's BatchNorm. LayerNorm normalizes across the *feature* dimension of each token, independent of the batch and of other positions, which is exactly why it suits variable-length and autoregressive sequences where BatchNorm fails.
- **"Normalization is just for numerical stability."** It also conditions the optimization landscape, and its *placement* (pre vs post) changes whether deep training even converges without warmup. Calling it "stability" undersells it.
- **"Pre-norm vs post-norm is a cosmetic detail."** It changes the gradient behavior at initialization and decides whether you need warmup. It's one of the highest-leverage one-line choices in the architecture.
- **"Residual connections just add the input back for convenience."** The point is the $I$ in $\partial y/\partial x = I + \partial F/\partial x$: an identity path the gradient can always travel, which is what defeats vanishing gradients in deep stacks.
- **"RMSNorm is a lossy approximation of LayerNorm."** It's cheaper *and* matches quality -- evidence the mean-centering LayerNorm does was largely unnecessary, not a corner being cut.

### Papers

- He et al. -- *Deep Residual Learning for Image Recognition* (2015), arXiv:1512.03385 -- residual connections (from vision, adopted wholesale by transformers).
- Ba, Kiros, Hinton -- *Layer Normalization* (2016), arXiv:1607.06450.
- Zhang & Sennrich -- *Root Mean Square Layer Normalization* (2019), arXiv:1910.07467 -- RMSNorm.
- Xiong et al. -- *On Layer Normalization in the Transformer Architecture* (2020), arXiv:2002.04745 -- the pre- vs post-norm gradient analysis.
- Wang et al. -- *DeepNet: Scaling Transformers to 1000 Layers* (2022), arXiv:2203.00555 -- DeepNorm.

### Study materials

- **Book chapter** -- Sebastian Raschka, *Build a Large Language Model (From Scratch)* -- the chapter that adds shortcut connections and LayerNorm and assembles the block class in code.
- **Video** -- Andrej Karpathy, *Let's build GPT from scratch* -- adds residuals and LayerNorm on screen and explains why training breaks without them and why the norm placement matters.
- **Blog** -- Sebastian Raschka, *Why the original transformer figure is wrong, and the Pre-LN/Post-LN story* (magazine.sebastianraschka.com) -- the clearest short history of norm placement.
- **Visual / advanced** -- *LLM Visualization* (bbycroft.net/llm) for the norm-and-add steps in the forward pass; Anthropic's *A Mathematical Framework for Transformer Circuits* (transformer-circuits.pub) for the residual-stream view.

### Read next (graph edges)

- **Normalization** -> node 3.5 (BatchNorm / LayerNorm / RMSNorm in general; this cashes the 3.5 <-> 4.7 edge).
- **Gradient pathologies & residuals** -> node 3.8 (vanishing / exploding gradients and skip connections as the fix; the 3.8 <-> 4.7 edge).
- **Self-attention** -> Chapter 4 / node 4.4 (one of the two wrapped sublayers).
- **The FFN block** -> Chapter 6 / node 4.6 (the other wrapped sublayer -- links back here).
- **Architecture families** -> node 4.8 (how these blocks stack into encoder / decoder / encoder-decoder -- next).
- **Interpretability** -> node 11.2 (the residual stream as the model's communication bus).

---

*Chapter 7 status: complete -- written to the Volume 8 depth standard. With Chapters 3, 4, 6, and 7, one full transformer block is now derived end to end -- the Wave 1 milestone. -- DataMaster*

---

## Chapter 8: Architecture Families

> Same block, three wirings. What a token is *allowed to attend to* -- the whole sequence, or only the past -- splits the entire field into encoder-only, decoder-only, and encoder-decoder. The mask is the family.

### L1 -- Intuition (the 5-minute version)

You have one transformer block (Chapters 3-7). How you stack it, and above all *what each token may look at*, defines three families that carved up the field:

- **Encoder-only (BERT)** -- every token sees every other token, both directions. Built for *understanding*: classification, extraction, embeddings. It can't write text left to right.
- **Decoder-only (GPT, Llama, ...)** -- every token sees only itself and the past (the causal mask from Chapter 4). Built for *generation*, one token at a time. The modern default for LLMs.
- **Encoder-decoder (the original Transformer, T5, BART)** -- an encoder reads the whole input bidirectionally, and a decoder generates the output while *attending back* to that encoded input. Built for *transformation*: translation, summarization -- where input and output are distinct sequences.

The whole distinction comes down to one knob: the attention mask. Bidirectional or causal. That single choice decides what the model can do.

### L2 -- The engineer's mental model

The three families are the *same* block, differing in masking, wiring, and training objective:

- **Encoder-only** -- bidirectional self-attention (no causal mask), trained with **masked language modeling** (hide ~15% of tokens, predict them from both sides). Output is contextual representations, not a generation loop. Lives on in embeddings / retrieval encoders (E5, BGE) and classification. (BERT, RoBERTa.)
- **Decoder-only** -- causal self-attention, trained with **next-token prediction**, generates autoregressively. One stack does both "understanding" and "generation." (GPT, Llama, Mistral, Qwen.)
- **Encoder-decoder** -- a bidirectional encoder stack plus a causal decoder stack, where each decoder layer adds a **cross-attention** sublayer: its queries come from the decoder, its keys/values from the encoder's output. Trained with seq2seq objectives (T5 span corruption, BART denoising). (Original Transformer, T5, BART.)

The one new mechanism is **cross-attention**, and it's not new math -- it's the Chapter 4 dot-product attention with $Q$ from one sequence (the decoder) and $K, V$ from another (the encoder output). That's how the decoder "reads" the source.

### L3 -- The mathematics (the mask is the family, plus cross-attention)

**The mask defines the family.** Self-attention computes $S = QK^\top/\sqrt{d_k}$, then adds a mask $M$ before the softmax:

$$\text{Bidirectional (encoder):}\quad M_{ij} = 0 \;\;\forall i,j \qquad\qquad \text{Causal (decoder):}\quad M_{ij} = \begin{cases} 0 & j \le i \\ -\infty & j > i \end{cases}$$

Same weights, same operation; the mask alone decides whether a position may see the future. That is the entire architectural fork.

**Cross-attention** (the extra decoder sublayer in encoder-decoders). Queries come from the decoder's current states $D \in \mathbb{R}^{n \times d}$, keys and values from the encoder output $E \in \mathbb{R}^{m \times d}$:

$$Q = DW_Q,\quad K = EW_K,\quad V = EW_V,\qquad \text{CrossAttn} = \text{softmax}\!\Big(\frac{QK^\top}{\sqrt{d_k}}\Big)V \in \mathbb{R}^{n \times d}.$$

The score matrix is $n \times m$ -- decoder positions against encoder positions -- and carries no causal mask, since the decoder may read the entire source. So a decoder block in an encoder-decoder has **three** sublayers (each wrapped in norm + residual, Chapter 7): causal self-attention, cross-attention, then FFN.

**The objectives differ in signal density**, which matters:
- Encoder MLM: loss on ~15% masked positions only.
- Decoder CLM: a prediction at *every* position -- $n$ training signals per sequence.
- Encoder-decoder: corrupt the input, reconstruct it through the decoder.

**Why decoder-only won (the precise version).** Next-token prediction gives a dense signal (every position is a label, versus ~15% for MLM); a single stack unifies understanding and generation, so no parameters are "spent" on a separate encoder; it scales cleanly; and in-context learning emerged from it at scale. This is an evidence-backed claim, not a theorem -- at fixed compute on pure seq2seq tasks, encoder-decoders can still win. Decoder-only won the *general-LLM* race, not every race.

### L4 -- The research view

- **The arc.** The original Transformer (2017) was encoder-decoder, built for translation. BERT (2018) kept just the encoder for understanding; GPT (2018) kept just the decoder for generation. 2019-2020 was a genuine three-way field (BERT for NLU, T5/BART for seq2seq, GPT for generation). After GPT-3 (2020) and especially after ChatGPT, decoder-only became dominant, because instruction-following, in-context learning, and scaling all favored it.
- **Where each survives (mid-2026).** Decoder-only owns generative LLMs. Encoder-only persists for embeddings/retrieval (node 9.1) and cheap bidirectional classification. Encoder-decoder persists in translation, some summarization, and multimodal -- a distinct encoder for a distinct input modality is natural (VLMs, node 10.4, are spiritually encoder-decoder).
- **Hybrids.** Prefix-LM and UL2 blur the line -- bidirectional attention over the prompt, causal over the completion. BART explicitly framed itself as *generalizing* BERT (its encoder) and GPT (its decoder) in one model.
- **Tie-back.** The masking-is-everything point connects to NoPE (Chapter 3): the causal mask is load-bearing twice over -- it breaks permutation symmetry *and* it defines the decoder family.

### L5 -- Implementation (from scratch, no black boxes)

The family is the mask; cross-attention is Chapter 4's attention with $Q$ and $K,V$ from different sequences.

```python
import torch
import torch.nn as nn


def attention_mask(family, n, m=None):
    """Additive mask (0 / -inf) applied to scores before softmax."""
    if family == "encoder":                                  # bidirectional: see everything
        return torch.zeros(n, n)
    if family == "decoder":                                  # causal: self + past only
        return torch.triu(torch.full((n, n), float("-inf")), diagonal=1)
    if family == "cross":                                    # n decoder queries, m encoder keys
        return torch.zeros(n, m)                             # no causal constraint on the source
    raise ValueError(family)


class CrossAttention(nn.Module):
    """Decoder reads the encoder: Q from the decoder, K and V from the encoder output."""
    def __init__(self, d_model):
        super().__init__()
        self.W_q = nn.Linear(d_model, d_model, bias=False)
        self.W_k = nn.Linear(d_model, d_model, bias=False)
        self.W_v = nn.Linear(d_model, d_model, bias=False)

    def forward(self, dec, enc):                             # dec: (b, n, d)   enc: (b, m, d)
        q, k, v = self.W_q(dec), self.W_k(enc), self.W_v(enc)
        scores = q @ k.transpose(-2, -1) / (q.size(-1) ** 0.5)   # (b, n, m)
        return scores.softmax(-1) @ v                            # (b, n, d)


if __name__ == "__main__":
    print(attention_mask("decoder", 4))                      # upper triangle = -inf
    dec, enc = torch.randn(1, 4, 32), torch.randn(1, 6, 32)
    print(CrossAttention(32)(dec, enc).shape)                # torch.Size([1, 4, 32])
    # 4 decoder positions each read a weighted blend of the 6 encoder positions.
```

Encoder vs decoder is a one-line change to the mask. Cross-attention is the same softmax-of-$QK^\top$ from Chapter 4, with $Q$ and $K,V$ drawn from different sequences -- the $n \times m$ score matrix is the decoder reading the source.

### Common misconceptions

- **"Encoder-only models can generate text."** Not autoregressively -- BERT fills masked blanks using both sides; it has no left-to-right loop. You can't prompt it to write a paragraph.
- **"Decoder-only models can't do embeddings/understanding."** They can (pool the hidden states), but bidirectional encoders are often better per parameter, because they see both sides of each token.
- **"Encoder-decoder is obsolete."** Not for translation/seq2seq or multimodal, where a distinct encoder for a distinct input is natural. It lost the general-LLM race, not every race.
- **"Decoder-only won because the architecture is superior."** It won mostly because next-token pretraining is dense, scales, and unifies tasks -- plus in-context learning emerged. The block itself isn't "better."
- **"Cross-attention is a different mechanism."** Identical scaled-dot-product attention; only the *source* of $Q$ versus $K,V$ differs (decoder state vs encoder output).

### Papers

- Vaswani et al. -- *Attention Is All You Need* (2017), arXiv:1706.03762 -- the original encoder-decoder.
- Devlin et al. -- *BERT: Pre-training of Deep Bidirectional Transformers* (2018), arXiv:1810.04805 -- encoder-only, MLM.
- Radford et al. -- *Improving Language Understanding by Generative Pre-Training* (GPT, 2018) -- decoder-only (OpenAI technical report; no arXiv).
- Brown et al. -- *Language Models are Few-Shot Learners* (GPT-3, 2020), arXiv:2005.14165 -- the scaling that made decoder-only dominant.
- Raffel et al. -- *Exploring the Limits of Transfer Learning (T5)* (2020), arXiv:1910.10683 -- encoder-decoder, span corruption.
- Lewis et al. -- *BART: Denoising Sequence-to-Sequence Pre-training* (2019), arXiv:1910.13461 -- encoder-decoder that generalizes BERT + GPT.

### Study materials

- **Book chapter** -- Jurafsky & Martin, *SLP3*, the chapters on transformer LMs and masked language models -- the clearest side-by-side of the objectives.
- **Video** -- the Hugging Face *LLM Course*, "Transformer models" intro -- walks the encoder / decoder / encoder-decoder taxonomy with concrete model examples.
- **Blog** -- Jay Alammar's *Illustrated BERT* and *Illustrated GPT-2* (jalammar.github.io) -- the visual contrast of bidirectional vs causal; Lilian Weng's transformer-family overview.
- **Visual / interactive** -- the Hugging Face course diagrams of the three families, paired with the BERT vs GPT attention-pattern visualizations.

### Read next (graph edges)

- **Self-attention** -> Chapter 4 / node 4.4 (the causal mask that defines the decoder family).
- **Autoregressive generation & the LM head** -> node 4.9 (how the decoder family actually produces tokens -- next).
- **Positional encoding / NoPE** -> Chapter 3 / node 4.3 (the causal mask's other job: breaking permutation symmetry).
- **Embeddings for retrieval** -> node 9.1 (where encoder-only models live today).
- **Vision-language models** -> node 10.4 (encoder-decoder thinking in the multimodal stack).

---

*Chapter 8 status: complete -- written to the Volume 8 depth standard. -- DataMaster*

---

## Chapter 9: Autoregressive Generation & the LM Head

> Every piece is built. This is where they run: the full forward pass turns a sequence into next-token probabilities, and a loop -- predict, append, repeat -- turns that into text. One token at a time is the entire engine behind every chatbot.

### L1 -- Intuition (the 5-minute version)

You've built every component (Chapters 1-8). What actually comes out? A transformer block emits a vector per position -- the same shape it took in. To turn that into a *prediction*, the final vector at each position passes through the **LM head**: a projection to vocabulary-size scores (logits), then a softmax into a probability distribution over "what token comes next."

Generation is then almost embarrassingly simple: take the distribution at the last position, pick a token, append it, feed the longer sequence back in, and repeat. That loop -- **predict, append, repeat** -- is **autoregressive generation**, and it is literally how ChatGPT writes: one token at a time, each conditioned on everything before it. The model is just a next-token-probability function, run in a loop. Everything else (how you pick from the distribution, how you make the loop fast) is detail on top of this.

### L2 -- The engineer's mental model

Two parts: the **forward pass** (produces next-token probabilities) and the **loop** (turns those into text).

The full forward pass, end to end -- every chapter in order:

1. token IDs -> embedding lookup (Ch. 2) -> $(n, d)$
2. add positional information (Ch. 3)
3. through $L$ transformer blocks (Ch. 7), each = attention (Ch. 4) + FFN (Ch. 6) + residual/norm
4. a final normalization
5. **LM head**: $(n, d) \to (n, V)$ logits, then softmax $\to (n, V)$ probabilities

At every position $i$, the output row is the model's distribution over the token that follows position $i$. During **training**, all $n$ predictions are scored at once (teacher forcing -- the dense signal behind the decoder objective). During **generation**, only the *last* position's distribution matters each step.

The loop (greedy, the simplest version):

- run the forward pass, take the last position's logits
- pick a token -- argmax (greedy) or sample (that's *decoding*, node 7.1)
- append it to the sequence, repeat until an end-of-text token or a length cap

The catch: done naively, step $t$ reprocesses the whole length-$t$ sequence, so generating $n$ tokens is $O(n^2)$ work or worse. But almost all of it is recomputation -- the keys and values of past tokens never change. Cache them (the **KV cache**, node 7.3) and each step only computes the new token. That optimization is born right here, in this loop.

### L3 -- The mathematics

**The LM head.** Per position, the final hidden state $h_i \in \mathbb{R}^d$ (after the final norm) becomes logits via the output matrix $U \in \mathbb{R}^{d \times V}$ (often tied to the embedding, Ch. 2):

$$\text{logits}_i = h_i U \in \mathbb{R}^V, \qquad p_i = \text{softmax}(\text{logits}_i),$$

where $p_i$ is the distribution over the token following position $i$.

**The autoregressive factorization.** A language model defines a probability over an entire sequence by the chain rule:

$$P(x_1, \dots, x_n) = \prod_{t=1}^{n} P(x_t \mid x_{<t}),$$

and each factor $P(x_t \mid x_{<t})$ is exactly $p_{t-1}$ from the forward pass. The causal mask (Ch. 4, Ch. 8) is what guarantees position $t$'s prediction depends only on $x_{<t}$ -- which is why all $n$ factors compute in **one parallel forward pass** during training, but must be **unrolled sequentially** at inference (each generated token feeds the next).

**The training loss** is the negative log-likelihood of that factorization -- cross-entropy on the next token:

$$\mathcal{L} = -\frac{1}{n}\sum_{t=1}^{n} \log P(x_t \mid x_{<t}) = -\frac{1}{n}\sum_{t=1}^{n} \log p_{t-1}[x_t],$$

the next-token-prediction objective (developed in node 5.1), and $\exp(\mathcal{L})$ is perplexity (nodes 1.4, 5.8).

**Why the KV cache works (precisely).** At step $t$, the new token's attention needs its query $q_t$ against all past keys $K_{1:t}$ and values $V_{1:t}$. The keys/values for positions $1..t-1$ were computed at earlier steps and -- being causal -- never change. So store them per layer and append only $k_t, v_t$ each step. Per-step attention drops from recomputing $t$ key/value vectors to computing one. The price is memory: the cache grows to roughly $2 \cdot n_{\text{layers}} \cdot n \cdot d_{model}$ floats, which is *why long context is expensive* -- it's the cache, not the weights (node 7.3).

**The whole pipeline in shapes:**

$$\text{ids } (b,n) \to \text{embed } (b,n,d) \to +\text{pos} \to \underbrace{\times L \text{ blocks}}_{(b,n,d)} \to \text{norm} \to \text{head } (b,n,V) \xrightarrow{\text{generate}} [:,-1,:]\ (b,V).$$

### L4 -- The research view

- **Teacher forcing vs free running.** Training feeds the ground-truth prefix (all positions in parallel); inference feeds the model its *own* outputs. That train/inference mismatch ("exposure bias") worried the field (scheduled sampling, etc.); at scale, next-token pretraining turns out robust to it, and it's largely a non-issue for modern LLMs.
- **Prefill vs decode.** Inference splits into *prefill* (process the whole prompt in one parallel pass, fill the cache) and *decode* (generate one token at a time off the growing cache). They have opposite compute profiles -- prefill is compute-bound and parallel, decode is memory-bandwidth-bound and sequential -- which is why time-to-first-token and tokens-per-second are separate metrics (node 7.9) and why serving stacks (7.5) optimize them separately.
- **Generation is where inference cost lives.** Speculative decoding (7.6), continuous batching (7.5), PagedAttention and the KV cache (7.3) all optimize *this loop*. The forward pass is shared with training; the loop is unique to inference and is where the engineering goes.
- **Greedy is not optimal, and pure sampling degenerates.** Holtzman et al. (2019) showed maximum-likelihood decoding produces bland, repetitive text while naive sampling produces incoherent text -- motivating the decoding strategies (temperature, top-p) that are their own node (7.1). Generation here is the *loop*; decoding is *how you pick* from each distribution.

### L5 -- Implementation (from scratch, no black boxes)

A complete minimal GPT: the full forward pass wiring in every prior chapter, plus the greedy generation loop.

```python
import torch
import torch.nn as nn

# TokenEmbedding (Ch. 2), TransformerBlock + RMSNorm (Ch. 7) are the from-scratch
# classes built earlier. A minimal GPT just stacks them and adds a generate loop.


class MiniGPT(nn.Module):
    def __init__(self, vocab_size, d_model, n_heads, n_layers, max_len=512):
        super().__init__()
        self.tok = TokenEmbedding(vocab_size, d_model)              # Ch. 2 (tied LM head)
        self.pos = nn.Parameter(torch.zeros(max_len, d_model))      # learned positions (Ch. 3)
        self.blocks = nn.ModuleList(
            TransformerBlock(d_model, n_heads) for _ in range(n_layers)   # Ch. 7
        )
        self.norm_f = RMSNorm(d_model)                             # final norm (Ch. 7)

    def forward(self, ids):                          # ids: (b, n)
        n = ids.size(1)
        x = self.tok.embed(ids) + self.pos[:n]       # (b, n, d): embeddings + position
        for block in self.blocks:
            x = block(x, causal=True)                # (b, n, d): causal decoder blocks
        x = self.norm_f(x)
        return self.tok.project(x)                   # (b, n, vocab): logits at every position

    @torch.no_grad()
    def generate(self, ids, max_new_tokens):
        for _ in range(max_new_tokens):
            logits = self(ids)[:, -1, :]             # (b, vocab): only the LAST position matters
            next_id = logits.argmax(-1, keepdim=True)    # greedy; sampling is node 7.1
            ids = torch.cat([ids, next_id], dim=1)       # append, then feed back in
        return ids


if __name__ == "__main__":
    model = MiniGPT(vocab_size=1000, d_model=64, n_heads=8, n_layers=4)
    prompt = torch.randint(0, 1000, (1, 5))          # a 5-token prompt
    out = model.generate(prompt, max_new_tokens=10)
    print(tuple(prompt.shape), "->", tuple(out.shape))   # (1, 5) -> (1, 15)
```

That `generate` loop -- forward, take the last logits, pick, append, repeat -- is the entire engine behind every chatbot. It recomputes the whole sequence each step (no cache, for clarity); the KV cache (node 7.3) is exactly the optimization that stores past keys/values instead of recomputing them. Swap `argmax` for sampling and you have node 7.1.

### Common misconceptions

- **"The model generates a sentence."** It generates *one token* -- a distribution over the vocabulary -- and the loop feeds it back. All long-form output is the same single-token step repeated.
- **"All positions' outputs are used at inference."** Only during training (every position is a label, in parallel). During generation, each step uses only the last position's distribution.
- **"The KV cache changes the output."** No -- it's a pure speedup (like FlashAttention): identical tokens, just no recomputation of unchanged past keys/values.
- **"Greedy decoding gives the most likely sequence."** No -- greedy picks the most likely *token at each step*, which is not the most likely *sequence* (that needs search, e.g. beam). Locally greedy $\ne$ globally optimal (node 7.1).
- **"Generation is as cheap as one forward pass."** Each step *is* a forward pass; generating $n$ tokens is $O(n^2)$ work naively. The cache lowers per-step compute but its memory grows with length -- long outputs and long context are expensive because of the cache.

### Papers

- Bengio et al. -- *A Neural Probabilistic Language Model* (2003), JMLR -- the original neural autoregressive LM (no arXiv).
- Vaswani et al. -- *Attention Is All You Need* (2017), arXiv:1706.03762 -- the decoder, LM head, and autoregressive setup.
- Radford et al. -- *Language Models are Unsupervised Multitask Learners* (GPT-2, 2019) -- autoregressive LM at scale (OpenAI report; no arXiv).
- Holtzman et al. -- *The Curious Case of Neural Text Degeneration* (2019), arXiv:1904.09751 -- why greedy/pure sampling fail; bridges to decoding (node 7.1).

### Study materials

- **Book chapter** -- Sebastian Raschka, *Build a Large Language Model (From Scratch)* -- the chapter that writes the generation loop and adds the KV cache.
- **Video** -- Andrej Karpathy, *Let's build GPT from scratch* (the `generate` loop) and *Let's reproduce GPT-2* (the full pipeline end to end).
- **Blog** -- Hugging Face, *How to generate text* (the `generate()` and decoding walkthrough) -- the canonical tour of the loop and the strategies layered on it.
- **Visual / interactive** -- *LLM Visualization* (bbycroft.net/llm) and *Transformer Explainer* (poloclub.github.io/transformer-explainer) -- watch the forward pass produce next-token probabilities live.

### Read next (graph edges)

- **Architecture families** -> Chapter 8 / node 4.8 (the decoder family this loop runs on -- links back here).
- **Embeddings** -> Chapter 2 / node 4.2 (the tied LM head is the embedding matrix, transposed).
- **Decoding & sampling** -> node 7.1 (*how* to pick the next token from the distribution: greedy, temperature, top-p).
- **The KV cache** -> node 7.3 (the optimization that makes this loop cheap).
- **The pretraining objective** -> node 5.1 (the next-token loss this forward pass is trained on).
- **Context window** -> node 4.11 (how long the loop and its cache can run).

---

*Chapter 9 status: complete -- written to the Volume 8 depth standard. -- DataMaster*

---

## Chapter 10: Parameters & Memory Accounting

> "7B parameters" -- but where do those live, and why does a 7B model need ~14 GB to run and ~10x that to train? This chapter is the accounting: counting parameters by component, and the weights-vs-activations math that decides whether a model fits on your GPU.

### L1 -- Intuition (the 5-minute version)

A model's size ("7B", "175B") is a parameter count -- but two very different things occupy your GPU, and confusing them is why people are surprised by out-of-memory errors. **Weights** are the parameters: fixed, and the same whether you run one token or a million. **Activations** are the intermediate tensors a forward (and backward) pass produces: they scale with batch size and sequence length, and during training they can dwarf the weights.

The headline asymmetry: **inference** needs roughly weights + a KV cache (modest). **Training** needs weights + gradients + optimizer state + activations -- often ~10x the weights alone. That gap is the entire reason full fine-tuning is hard and LoRA/QLoRA (node 8.2), quantization (8.1), and sharding (5.6) exist. Knowing this accounting lets you answer "will this fit?" before you hit the error.

### L2 -- The engineer's mental model

**Where the parameters are.** Per transformer layer: attention is ~$4d^2$ (the four projections), the FFN is ~$8d^2$ (node 4.6's 2:1 fact), so a layer is ~$12d^2$. Times $L$ layers, plus the embedding ($V \cdot d$, shared with the tied head). For deep models the $12d^2L$ term dominates; for small models with a big vocab, the embedding does.

**Inference memory** = weights ($P \times$ bytes/param) + KV cache ($\propto$ layers $\times$ context $\times d$, node 4.9) + small activations. The cache is the part that grows with context.

**Training memory** = weights + gradients (same size as weights) + optimizer state (Adam keeps two moments) + activations (large). A useful rule: mixed-precision Adam costs ~**16 bytes per parameter** of state, so a 7B model is ~112 GB *before* activations -- which is why it won't full-fine-tune on one card.

### L3 -- The mathematics

**Parameter count.** With hidden size $d$, $L$ layers, vocab $V$ (tied head):

$$P \approx \underbrace{12\,L\,d^2}_{\text{blocks}} + \underbrace{V d}_{\text{embedding}}, \qquad \text{(per layer: } 4d^2 \text{ attention} + 8d^2 \text{ FFN)}.$$

Sanity check on GPT-3 ($L=96$, $d=12288$): $12 \cdot 96 \cdot 12288^2 \approx 1.74\times10^{11}$, i.e. ~174B, plus ~0.6B embedding -- the formula reproduces "175B."

**Bytes per parameter by precision** (node 1.6): fp32 = 4, fp16/bf16 = 2, int8 = 1, int4 = 0.5.

**Inference memory.** $\text{weights} = P \cdot \text{bytes}$, plus the KV cache $= 2 \cdot L \cdot n \cdot d_{kv} \cdot \text{bytes} \cdot \text{batch}$ (the factor 2 is K and V; $d_{kv} = d$ for MHA, smaller for GQA/MQA). For a 7B model in fp16: ~14 GB weights; the cache is ~2 GB at $n=4\text{k}$ but ~67 GB at $n=128\text{k}$ -- long context is a *memory* problem (nodes 4.11, 7.3).

**Training memory.** Per parameter, mixed-precision Adam holds roughly: fp16 weight (2) + fp16 grad (2) + fp32 master weight (4) + Adam $m$ (4) + Adam $v$ (4) $\approx$ **16 bytes** -- about $8\times$ the inference weight cost -- *plus* activations ($\propto \text{batch} \cdot n \cdot d \cdot L$), which can exceed the weights and are what gradient checkpointing (5.6) and FlashAttention (7.4) shrink.

**Params vs FLOPs** (the bridge to scaling, 5.4): a forward pass costs ~$2P$ FLOPs/token, training ~$6P$ (forward + backward). Parameters are *storage*; FLOPs are *compute* -- related but not the same.

### L4 -- The research view

- Every term of this accounting spawned a subfield. **Optimizer/gradient state** $\to$ ZeRO and FSDP sharding (5.6), 8-bit Adam, and LoRA/QLoRA (8.2, train a tiny adapter over a frozen base). **Activation memory** $\to$ gradient checkpointing and FlashAttention (7.4, never materialize the $n\times n$). **Weight memory** $\to$ quantization (8.1, fewer bytes/param). **KV-cache memory** $\to$ GQA/MQA (4.5), PagedAttention / vLLM (7.5).
- The "$\approx 6N$ FLOPs/token" accounting is the backbone of scaling-law math (Kaplan, Chinchilla -- node 5.4): it converts a parameter and token budget into a compute budget.
- The recurring lesson: the binding constraint differs by phase. Training is bound by optimizer state + activations; inference by weights + KV cache. Optimize the term that actually binds.

### L5 -- Implementation (from scratch, no black boxes)

```python
def transformer_params(vocab, d_model, n_layers, d_ff=None, tied=True):
    d_ff = d_ff or 4 * d_model
    attn = 4 * d_model ** 2                       # W_Q, W_K, W_V, W_O
    ffn = 2 * d_model * d_ff                      # up + down projections
    per_layer = attn + ffn + 2 * (2 * d_model)    # + two norms (gamma, beta)
    blocks = n_layers * per_layer
    embed = vocab * d_model                       # input embedding
    head = 0 if tied else vocab * d_model         # tied -> reuse the embedding
    return blocks + embed + head


def inference_memory_gb(params, n_layers, d_model, seq, batch=1, bytes_per_param=2):
    weights = params * bytes_per_param
    kv_cache = 2 * n_layers * seq * d_model * batch * bytes_per_param   # K and V, every layer
    return {"weights_GB": round(weights / 1e9, 1),
            "kv_cache_GB": round(kv_cache / 1e9, 1),
            "total_GB": round((weights + kv_cache) / 1e9, 1)}


if __name__ == "__main__":
    print(round(transformer_params(50257, 12288, 96) / 1e9, 1), "B params  (GPT-3 ~175)")
    p7 = transformer_params(32000, 4096, 32)
    print(round(p7 / 1e9, 1), "B params  (~7B-class)")
    print(inference_memory_gb(p7, 32, 4096, seq=4096))     # ~14 GB weights + ~2 GB cache
    print(inference_memory_gb(p7, 32, 4096, seq=131072))   # cache balloons past the weights
```

The parameter formula reproduces GPT-3's 175B from three numbers, and the memory function shows the KV cache overtaking the weights as context grows -- the concrete reason long context, not model size, is often what blows up your VRAM.

### Common misconceptions

- **"A 7B model needs 7 GB."** In fp16 the *weights* are ~14 GB; *training* needs ~10x that (gradients + optimizer + activations). Precision and phase both matter.
- **"Parameters and FLOPs are the same."** Parameters are storage; FLOPs are compute (~$2P$/token forward, ~$6P$ training). Different budgets.
- **"Activations are negligible."** In training they can exceed the weights -- they're why gradient checkpointing and FlashAttention exist.
- **"The KV cache is part of the model."** It's a per-request inference buffer that grows with context, separate from weights -- and often the dominant memory at long context.
- **"Most parameters are in attention."** No (node 4.6) -- ~2/3 are in the FFN; attention is ~1/3.

### Papers

- Kaplan et al. -- *Scaling Laws for Neural Language Models* (2020), arXiv:2001.08361 -- the parameter/compute/FLOP accounting.
- Hoffmann et al. -- *Training Compute-Optimal Large Language Models* (Chinchilla, 2022), arXiv:2203.15556 -- compute-optimal parameters vs data.
- Rajbhandari et al. -- *ZeRO: Memory Optimizations Toward Training Trillion Parameter Models* (2019), arXiv:1910.02054 -- the training-memory breakdown and how to shard it.

### Study materials

- **Book chapter** -- Sebastian Raschka, *Build a Large Language Model (From Scratch)* -- the sections that count parameters and reason about memory.
- **Video** -- Andrej Karpathy, *Let's reproduce GPT-2* -- params, FLOPs, and memory made concrete while training a real model.
- **Blog** -- EleutherAI, *Transformer Math 101* (blog.eleuther.ai/transformer-math) -- the canonical parameter/memory/FLOP cheat sheet.
- **Visual / interactive** -- the Hugging Face *Model Memory Calculator* and *LLM Visualization* (bbycroft.net/llm) -- estimate and see where the bytes go.

### Read next (graph edges)

- **The FFN block** -> node 4.6 (where two-thirds of the parameters live).
- **Multi-head attention** -> node 4.5 (GQA/MQA shrink the KV cache term).
- **Context window** -> Chapter 11 / node 4.11 (the cache term as context grows -- links back here).
- **Scaling laws** -> node 5.4 (turning the parameter/FLOP accounting into compute-optimal training).
- **Distributed training** -> node 5.6 (ZeRO/FSDP -- sharding the training-memory terms).
- **PEFT (LoRA/QLoRA)** -> node 8.2 (the answer to training-memory cost).

---

*Chapter 10 status: complete -- written to the Volume 8 depth standard. -- DataMaster*

---

## Chapter 11: Context Window

> The context window is the model's working memory -- how many tokens it can consider at once. It isn't infinite because three walls hold it back: compute, memory, and positional generalization. And a long window is not the same as a *usable* one.

### L1 -- Intuition (the 5-minute version)

The **context window** is how many tokens the model can attend to at once -- its working memory. Everything inside is "seen"; everything outside is gone unless you retrieve it back in (RAG, node 9.3). Why not make it infinite? Three walls. **Compute**: attention is $O(n^2)$, so doubling the window quadruples the attention cost. **Memory**: the KV cache grows linearly with the window (Chapter 10), and at long context it can dwarf the weights. **Generalization**: positions beyond the training length break unless the encoding is rescaled (Chapter 3).

Windows grew from 512 (BERT) to 2k (GPT-3) to 128k-1M+ (2024-26) by attacking all three walls at once. But a crucial caveat: a long window is not a *used* window. Models reliably retrieve information at the start and end of a long context and miss things buried in the middle -- the "lost in the middle" effect. Nominal context is a capacity, not a guarantee.

### L2 -- The engineer's mental model

$n$ = sequence length = the number of tokens in the window, and it shows up everywhere: the attention score matrix is $n \times n$ ($O(n^2)$ -- the training wall), the KV cache is $O(n)$ memory (the inference wall, Chapter 10), and the positional encoding has to *reach* $n$ and generalize past the length it was trained on (Chapter 3). So extending context means paying down all three: the $n^2$ attention bill (FlashAttention / sparse attention, nodes 7.4, 4.5), the $O(n)$ cache bill (paging, quantization, GQA -- 7.3, 7.5, 4.5), and the positional bill (RoPE scaling -- 7.8). Tokenizer efficiency (Chapter 1) quietly matters too: fewer tokens per unit of text means more *effective* context for the same window.

### L3 -- The mathematics

**How $n$ enters.** Attention forms $QK^\top \in \mathbb{R}^{n\times n}$ per layer per head: $O(n^2 d)$ compute and $O(n^2)$ memory (if materialized) at training. Double $n$ $\to$ $4\times$ the attention cost. That is the quadratic wall.

**Inference is bounded by the cache, not the scores.** The KV cache is $2 \cdot L \cdot n \cdot d_{kv} \cdot \text{bytes}$ (Chapter 10) -- linear in $n$, but the dominant inference memory at large $n$; at 128k it can exceed the weights.

**Positional reach.** A model trained to length $T$ has only seen positions $< T$. Running at $n > T$ feeds it out-of-distribution positions, and quality drops -- unless the positions are interpolated (PI / NTK / YaRN, node 7.8). So the usable window is bounded by $\min$(what compute + memory you can afford, what positions still generalize).

**Nominal vs effective context.** Even within the nominal window, retrieval accuracy is U-shaped -- highest at the start and end, lowest in the middle (Liu et al., 2023). So "1M tokens" is the *capacity*; the *effective* context (where the model reliably uses information) is smaller and is what benchmarks like needle-in-a-haystack and RULER actually measure.

### L4 -- The research view

- **The growth curve.** 512 (BERT) $\to$ 1-2k (GPT-2/3) $\to$ 4-8k (Llama 2) $\to$ 128k (GPT-4-class, Llama 3) $\to$ 1M+ (Gemini, 2024-26). Each jump required progress on all three walls.
- **Three walls, three node families.** Compute $\to$ attention kernels (7.4) and sub-quadratic architectures like Mamba/SSMs (8.7). Memory $\to$ the KV cache (7.3) and GQA/MQA (4.5). Positions $\to$ RoPE scaling (7.8), Chapter 3.
- **The honesty problem.** Long $\ne$ used: "lost in the middle" (Liu et al., 2023) showed even long-context models underuse the middle. Early sparse-attention work (Longformer, 2020) traded global reach for linear cost; the field now mostly extends dense attention and pays the bill.
- **The competing paradigm.** RAG (node 9.3) retrieves only relevant chunks into a small window instead of stuffing everything in -- often cheaper, fresher, and more accurate than a giant context. Context-window vs retrieval is an ongoing, unsettled tradeoff.

### L5 -- Implementation (from scratch, no black boxes)

```python
def context_costs(n, d_model, n_layers, n_heads, trained_len, bytes_=2):
    # attention score matrix: n x n PER LAYER (transient) -- the O(n^2) wall
    attn_scores_GB = (n_heads * n * n * bytes_) / 1e9
    attn_tflops = (2 * n_layers * n_heads * n * n * (d_model // n_heads)) / 1e12
    # KV cache: O(n), accumulated across ALL layers -- this one persists through the request
    kv_cache_GB = (2 * n_layers * n * d_model * bytes_) / 1e9
    return {"n": n,
            "attn_scores_per_layer_GB": round(attn_scores_GB, 1),
            "attn_TFLOPs": round(attn_tflops, 1),
            "kv_cache_GB": round(kv_cache_GB, 1),
            "beyond_trained_positions": n > trained_len}


if __name__ == "__main__":
    cfg = dict(d_model=4096, n_layers=32, n_heads=32, trained_len=8192)
    for n in (8192, 32768, 131072):
        print(context_costs(n, **cfg))
    # the n x n score memory and FLOPs quadruple per doubling of n (the O(n^2) wall);
    # the KV cache grows only linearly; the positional flag flips once n > 8192.
    # real long-context inference never materializes the n x n matrix -- that's FlashAttention (7.4).
```

Run it and the three walls become literal: the $n \times n$ term quadruples each time you double $n$ (which is why a naive 128k context would need ~1 TB of score memory *per layer* -- and why FlashAttention, which never materializes it, is mandatory), the KV cache grows linearly, and the positional flag flips the moment you exceed the trained length and need RoPE scaling.

### Common misconceptions

- **"A bigger context window is strictly better."** Only if the model uses it -- "lost in the middle" shows mid-context information is often missed. Nominal $\ne$ effective.
- **"The context window is a fixed architectural constant."** It's extendable after training (RoPE scaling, 7.8), at some quality and compute cost. The exception is learned-absolute positions (Chapter 3), which have a hard ceiling.
- **"Long context replaces RAG."** They're complementary -- RAG (9.3) controls cost, recency, and freshness, and avoids the $n^2$ + cache bills. Retrieval into a small window often beats a giant one.
- **"The window limit is the $O(n^2)$ compute."** That's the *training* wall; at *inference* the binding constraint is usually the KV cache ($O(n)$ memory) plus positional generalization. Three walls, not one.
- **"Tokens are words for budgeting context."** Tokenizer efficiency (Chapter 1) changes how much text fits; non-Latin scripts cost more tokens and shrink the effective window.

### Papers

- Vaswani et al. -- *Attention Is All You Need* (2017), arXiv:1706.03762 -- the $O(n^2)$ origin of the compute wall.
- Beltagy et al. -- *Longformer: The Long-Document Transformer* (2020), arXiv:2004.05150 -- sparse attention for linear-cost long documents.
- Dao et al. -- *FlashAttention* (2022), arXiv:2205.14135 -- removes the $n \times n$ memory wall (exact, not approximate).
- Liu et al. -- *Lost in the Middle: How Language Models Use Long Contexts* (2023), arXiv:2307.03172 -- nominal vs effective context.
- Chen et al. -- *Extending Context Window via Position Interpolation* (2023), arXiv:2306.15595 -- extending the positional reach.

### Study materials

- **Book chapter** -- Sebastian Raschka, *Build a Large Language Model (From Scratch)* -- the context-length and KV-cache sections.
- **Video** -- Andrej Karpathy, *Deep Dive into LLMs* -- the context-window discussion and how it bounds what a model can hold.
- **Blog** -- the "needle in a haystack" / RULER long-context benchmark write-ups, and EleutherAI's *Transformer Math 101* for the cost side.
- **Visual / interactive** -- *LLM Visualization* (bbycroft.net/llm) for sequence length flowing through the stack; the "lost in the middle" U-curve figure from Liu et al.

### Read next (graph edges)

- **Long-context inference** -> node 7.8 (RoPE scaling: PI / NTK / YaRN -- how the window is actually extended).
- **The KV cache** -> node 7.3 (the $O(n)$ memory wall).
- **Self-attention** -> node 4.4 (the $O(n^2)$ compute wall).
- **Positional encoding** -> Chapter 3 / node 4.3 (positional generalization -- the third wall).
- **Parameters & memory** -> Chapter 10 / node 4.10 (where the cache sits in the memory budget -- links back here).
- **RAG** -> node 9.3 (the retrieval alternative to a giant window).
- **Efficient architectures** -> node 8.7 (Mamba / SSMs -- sidestepping $O(n^2)$).

---

*Chapter 11 status: complete -- written to the Volume 8 depth standard. With Chapter 11, index Part 4 (the transformer architecture) is complete -- 11/11 nodes, the v0.1 milestone. -- DataMaster*
