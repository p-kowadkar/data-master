# Part 1 -- Mathematical Foundations

> The substrate of everything else in AI Atlas. These six nodes -- linear algebra, calculus, probability & statistics, information theory, optimization, and numerics -- are `[CANON]`: learn them once and they compound forever. Every later node, from attention to RLHF, traces back here. Each is written to the standard five-depth-level bar (L1 intuition through L5 from-scratch code, plus misconceptions, papers, study materials, and a read-next graph), with the L1 intuition kept genuinely beginner-accessible.
>
> Companion to `volumes/Volume_8_Transformers_DeepDive.md` (the transformer architecture, index Part 4) and `01_CONTENT_INDEX.md` (the full map). Nodes: 1.1 Linear Algebra · 1.2 Calculus · 1.3 Probability & Statistics · 1.4 Information Theory · 1.5 Optimization · 1.6 Numerics & Floating Point.

---

## 1.1 Linear Algebra

> Every object inside a neural network -- a token, a hidden state, an entire batch -- is an array of numbers, and every operation that moves the network forward is a matrix multiply. Linear algebra is not a prerequisite to deep learning; it *is* deep learning's substrate. This node builds it from scalars up to SVD and matrix calculus, and shows exactly where each piece reappears in a transformer.

### L1 -- Intuition (the 5-minute version)

A neural network is a giant pile of numbers, and almost everything it does is "multiply a list of numbers by a grid of numbers." That's it. Linear algebra is the language for talking about lists of numbers (**vectors**) and grids of numbers (**matrices**) without losing your mind.

Start with the picture. A **vector** is an arrow: a list of coordinates that points somewhere in space. "King" inside a language model is an arrow in a 4096-dimensional space -- you can't draw it, but the rules are the same as the 2-D arrows you can. A **matrix** is a machine that *transforms* arrows: feed it one arrow, it spits out another -- stretched, rotated, flattened. When a transformer "processes" a token, it is literally sending that token's arrow through a stack of these transforming machines.

Here's the analogy that makes the whole field click. Think of a recipe that turns raw ingredients into a dish: so many grams of flour, sugar, butter become a cake with a certain sweetness, density, and color. The recipe is a fixed table of conversion rules -- a matrix. Change the ingredients (the input vector), apply the same table, get a different cake (the output vector). Training a network is just *adjusting the numbers in the conversion tables* until the dishes come out right.

Two ideas you'll meet over and over: some directions in a space matter more than others (a photo varies a lot left-to-right but barely top-to-bottom), and you can often *throw away* the directions that don't matter and lose almost nothing -- that's compression, and it's the seed of how a 7-billion-parameter model gets fine-tuned by training only a few million numbers.

One-sentence takeaway: **linear algebra is the study of vectors (arrows) and the matrices that transform them, and a neural network is nothing but a long chain of those transformations.**

### L2 -- The engineer's mental model

Four objects, distinguished only by how many indices you need to address one number inside them:

- **Scalar** -- one number. `3.7`. Zero indices. (`loss` is a scalar.)
- **Vector** -- a 1-D list. Needs one index: `v[i]`. (One token's embedding: `(d_model,)`.)
- **Matrix** -- a 2-D grid. Two indices: `M[i, j]`. (A weight matrix: `(d_in, d_out)`.)
- **Tensor** -- the general case, any number of indices. (An attention batch: `(batch, heads, seq, d_head)` -- four indices.)

"Tensor" in deep learning just means "n-dimensional array." Don't import the physics baggage. PyTorch calls everything a tensor; a scalar is a 0-D tensor, a vector a 1-D tensor, and so on. The skill that actually matters day to day is **shape arithmetic**: knowing that `(n, d) @ (d, m) -> (n, m)`, that the inner dimensions must match and cancel, and that the outer two survive. Ninety percent of real bugs are shape mismatches.

The single most important operation is **matrix multiplication**, and the right way to read `C = A @ B` is: *every output entry is a dot product*. $C_{ij}$ is row $i$ of $A$ dotted with column $j$ of $B$ -- "how aligned is this row with that column." Attention's score matrix is exactly this: every query row dotted with every key column gives "how relevant is token $i$ to token $j$" (node 4.4). Once you see matmul as a grid of dot products, attention stops being mysterious.

A few more working tools you'll reach for constantly:

- **Dot product** -- one number measuring alignment. Big and positive = same direction; zero = orthogonal (unrelated); negative = opposing. Similarity scores everywhere in ML are dot products.
- **Norm** -- the length of a vector. L2 (Euclidean) is the usual one; you normalize vectors to length 1 so only their *direction* matters (cosine similarity, RMSNorm).
- **A matrix as a linear transformation** -- multiplying by $W$ rotates, scales, and shears space. A neural network layer is `Wx + b` followed by a nonlinearity; the `Wx` part is pure linear algebra.
- **Eigenvectors** -- the special directions a matrix only stretches, never turns. They tell you the "natural axes" of a transformation.
- **SVD / low-rank** -- any matrix can be written as a few dominant "patterns" plus progressively weaker ones. Keep the strong ones, drop the rest: you've compressed the matrix. This is the entire mechanical basis of LoRA (node 8.2).

The mental model in one line: **the network holds its knowledge in matrices, runs data through them with matmuls, and learning is gradient descent nudging those matrix entries.**

### L3 -- The mathematics

**Objects and notation.** A vector $\mathbf{v} \in \mathbb{R}^n$ is an ordered $n$-tuple; we treat it as a column unless stated otherwise. A matrix $A \in \mathbb{R}^{m \times n}$ has $m$ rows, $n$ columns. By convention scalars are lowercase ($a$), vectors lowercase bold ($\mathbf{v}$), matrices uppercase ($A$). A tensor of order $k$ is an element of $\mathbb{R}^{n_1 \times \cdots \times n_k}$.

**Vector spaces, span, basis, rank.** A set of vectors $\{\mathbf{v}_1, \dots, \mathbf{v}_k\}$ is **linearly independent** if the only solution to $\sum_i c_i \mathbf{v}_i = \mathbf{0}$ is all $c_i = 0$ -- no vector is a combination of the others. Their **span** is the set of all linear combinations $\{\sum_i c_i \mathbf{v}_i\}$, which is the subspace they "reach." A **basis** is a linearly independent set that spans the whole space; its size is the **dimension**. The **rank** of a matrix is the dimension of the span of its columns (equivalently, its rows -- row rank equals column rank, a non-obvious theorem). Rank is *the* concept to internalize: it is the number of genuinely independent directions the matrix produces. A matrix can be huge and still low-rank -- and that gap is exactly what LoRA exploits.

**Matrix multiplication.** For $A \in \mathbb{R}^{m \times n}$, $B \in \mathbb{R}^{n \times p}$, the product $C = AB \in \mathbb{R}^{m \times p}$ is

$$C_{ij} = \sum_{k=1}^{n} A_{ik} B_{kj}.$$

Why this definition and not elementwise? Because matrix multiplication is **function composition**: if $A$ and $B$ are linear maps, $AB$ is the single map "do $B$, then $A$." That is why it is associative ($A(BC) = (AB)C$) but *not* commutative ($AB \neq BA$ in general) -- composing transformations in a different order is a different transformation. Cost is $O(mnp)$, the reason FLOP counts in deep learning are dominated by matmuls.

**Transpose, identity, inverse.** The transpose $A^\top$ swaps indices: $(A^\top)_{ij} = A_{ji}$, and $(AB)^\top = B^\top A^\top$ (order reverses). The identity $I$ has ones on the diagonal, zeros elsewhere, and acts as the do-nothing map: $AI = IA = A$. The inverse $A^{-1}$ (only for square, full-rank $A$) satisfies $A A^{-1} = I$ -- it undoes the transformation. Most matrices in deep learning are *not* square and have no inverse; we almost never compute one (it is numerically fragile and $O(n^3)$). When we need to "solve" we use decompositions instead.

**Dot product, outer product, norms.** The **dot (inner) product** of $\mathbf{a}, \mathbf{b} \in \mathbb{R}^n$ is

$$\mathbf{a} \cdot \mathbf{b} = \mathbf{a}^\top \mathbf{b} = \sum_i a_i b_i = \|\mathbf{a}\|\,\|\mathbf{b}\|\cos\theta,$$

so it simultaneously measures *alignment* (via $\cos\theta$) and feeds **cosine similarity** $\cos\theta = \frac{\mathbf{a}^\top\mathbf{b}}{\|\mathbf{a}\|\,\|\mathbf{b}\|}$. The **outer product** $\mathbf{a}\mathbf{b}^\top \in \mathbb{R}^{m \times n}$ goes the other way: it builds a *rank-1 matrix* whose every column is a scaled copy of $\mathbf{a}$. Rank-1 outer products are the atoms SVD and LoRA assemble matrices from. **Norms** measure size:

$$\|\mathbf{x}\|_p = \left(\sum_i |x_i|^p\right)^{1/p}.$$

$p=2$ is Euclidean length (L2, the default); $p=1$ is the sum of absolute values (L1, which induces sparsity -- the geometry of its unit ball has corners on the axes, so optimization is pushed onto them); $p \to \infty$ gives $\max_i |x_i|$. For matrices the **Frobenius norm** $\|A\|_F = \sqrt{\sum_{ij} A_{ij}^2}$ is the L2 norm of the flattened matrix, and it equals $\sqrt{\sum_i \sigma_i^2}$ in terms of singular values (below) -- a fact LoRA's error analysis leans on.

**Linear transformations and projections.** A map $T$ is **linear** iff $T(a\mathbf{x} + b\mathbf{y}) = aT(\mathbf{x}) + bT(\mathbf{y})$; every such map *is* a matrix once you fix a basis. A **projection** onto a unit vector $\mathbf{u}$ is $P\mathbf{x} = (\mathbf{u}^\top\mathbf{x})\mathbf{u}$, the shadow $\mathbf{x}$ casts onto $\mathbf{u}$'s line; projection matrices satisfy $P^2 = P$ (projecting twice changes nothing). Every Q/K/V step in attention is a linear projection of the residual stream into a subspace (node 4.4).

**Eigenvalues and eigendecomposition.** For a square $A$, a nonzero $\mathbf{v}$ is an **eigenvector** with **eigenvalue** $\lambda$ if

$$A\mathbf{v} = \lambda\mathbf{v}.$$

This says $\mathbf{v}$ is a direction $A$ only *scales*, never rotates -- the invariant axes of the transformation. If $A$ has $n$ independent eigenvectors, stack them as columns of $V$ and the eigenvalues on the diagonal of $\Lambda$ to get the **eigendecomposition** $A = V\Lambda V^{-1}$. For a **symmetric** matrix the eigenvectors are orthogonal and $A = Q\Lambda Q^\top$ with $Q$ orthogonal (the spectral theorem) -- the cleanest case, and why covariance matrices (always symmetric) diagonalize so nicely in PCA. Eigenvalues tell you the stretch factor along each natural axis; their product is the determinant, their sum the trace.

**Singular Value Decomposition (the keystone for LLMs).** Eigendecomposition needs a square matrix. SVD generalizes it to *any* $A \in \mathbb{R}^{m \times n}$:

$$A = U\Sigma V^\top, \qquad U \in \mathbb{R}^{m\times m},\ \Sigma \in \mathbb{R}^{m \times n},\ V \in \mathbb{R}^{n \times n}$$

where $U$ and $V$ are orthogonal and $\Sigma$ is diagonal with nonnegative entries $\sigma_1 \ge \sigma_2 \ge \cdots \ge 0$, the **singular values**. The geometric reading is exact and beautiful: *every linear map is a rotation ($V^\top$), then an axis-aligned scaling ($\Sigma$), then another rotation ($U$).* Equivalently, $A$ is a sum of rank-1 outer products weighted by importance:

$$A = \sum_{i=1}^{r} \sigma_i\, \mathbf{u}_i \mathbf{v}_i^\top, \qquad r = \text{rank}(A).$$

**Low-rank approximation (Eckart-Young).** Keep only the top $k$ terms:

$$A_k = \sum_{i=1}^{k} \sigma_i\, \mathbf{u}_i \mathbf{v}_i^\top.$$

The Eckart-Young theorem says $A_k$ is the *provably best* rank-$k$ approximation of $A$ under both the Frobenius and spectral norms, with error $\|A - A_k\|_F = \sqrt{\sum_{i>k}\sigma_i^2}$. This is *why* you can compress: if the singular values decay fast, a few terms carry almost all of $A$. A full weight update $\Delta W \in \mathbb{R}^{d \times d}$ has $d^2$ parameters; if it is approximately rank $k$, you can store it as $BA$ with $B \in \mathbb{R}^{d\times k}$, $A \in \mathbb{R}^{k \times d}$ -- only $2dk$ parameters. That $d^2 \to 2dk$ collapse is LoRA (node 8.2), and SVD is the reason it's mathematically sound.

**Orthogonality and rotations.** A matrix $Q$ is **orthogonal** if $Q^\top Q = I$ -- its columns are mutually perpendicular unit vectors. Orthogonal maps *preserve* lengths and angles: $\|Q\mathbf{x}\| = \|\mathbf{x}\|$ and $(Q\mathbf{x})^\top(Q\mathbf{y}) = \mathbf{x}^\top\mathbf{y}$. The 2-D rotation by angle $\phi$,

$$R(\phi) = \begin{bmatrix}\cos\phi & -\sin\phi\\ \sin\phi & \cos\phi\end{bmatrix}, \qquad R(\alpha)^\top R(\beta) = R(\beta - \alpha),$$

is the canonical example, and that composition identity $R(\alpha)^\top R(\beta) = R(\beta-\alpha)$ is *exactly* the algebra RoPE exploits: rotate query by $m\theta$ and key by $n\theta$, dot them, and the absolute angles cancel into a function of $m-n$ alone (node 4.3). RoPE is not "inspired by" rotation matrices -- it *is* a block-diagonal orthogonal matrix applied to Q and K.

**Matrix calculus (why backprop is vectorized).** Gradients of scalars with respect to vectors and matrices are what make training tractable. For a scalar loss $L$ and matrix $W$, the gradient $\frac{\partial L}{\partial W}$ has the *same shape as $W$*. The two identities you use constantly:

$$\frac{\partial (\mathbf{a}^\top\mathbf{x})}{\partial \mathbf{x}} = \mathbf{a}, \qquad \frac{\partial}{\partial W}\,(\mathbf{x}^\top W \mathbf{y}) = \mathbf{x}\mathbf{y}^\top.$$

For the workhorse layer $\mathbf{y} = W\mathbf{x}$, the **Jacobian** $\frac{\partial \mathbf{y}}{\partial \mathbf{x}} = W$, and backprop's reverse pass becomes: given upstream gradient $\mathbf{g} = \frac{\partial L}{\partial \mathbf{y}}$, the gradient to the input is $W^\top \mathbf{g}$ and the gradient to the weight is the outer product $\mathbf{g}\mathbf{x}^\top$. That transpose-and-outer-product pattern *is* the backward pass of every linear layer (full treatment in node 1.2 and node 3.3) -- which is why linear algebra and calculus are inseparable in deep learning.

### L4 -- The research view

**The canon.** None of this is recent. The Gaussian elimination lineage runs back two centuries; the modern axiomatic vector space is early 20th century; eigenvalue theory is 19th century (Cauchy, Jacobi). SVD has multiple independent discoverers -- Beltrami (1873) and Jordan (1874) for square matrices, Eckart and Young (1936) for the optimal low-rank result that now powers model compression. This is the most *stable* node in the entire Atlas: it will not age. What changes is *which corners of it the field leans on*, and over the last decade deep learning has leaned hard on three: matmul, SVD/low-rank, and orthogonal transforms.

**Matrices are the substrate of attention.** Scaled dot-product attention is four matmuls in a trench coat: $Q = XW_Q$, $K = XW_K$, $V = XW_V$ are linear projections, $QK^\top$ is the all-pairs dot-product score matrix, and $AV$ is the weighted blend. The $O(n^2)$ cost everyone fights (FlashAttention, sparse attention) is the cost of that one $QK^\top$ matmul. Multi-head attention is the same matrices reshaped across a head axis -- pure tensor bookkeeping (node 4.4, node 4.5). If you understand `(n,d) @ (d,n) -> (n,n)`, you understand the shape of attention.

**Low-rank is the dominant efficiency idea of the era.** The empirical observation behind LoRA (Hu et al., 2021) is that the *weight update* during fine-tuning has low "intrinsic rank" -- so $\Delta W$ can be factored as $BA$ with tiny inner dimension and trained at a fraction of the cost, frozen base model untouched. The whole PEFT family (LoRA, QLoRA, DoRA, node 8.2) is applied Eckart-Young. Low-rank structure also shows up in KV-cache compression (DeepSeek's multi-head latent attention factors K and V through a low-rank latent) and in classical model compression by SVD-truncating weight matrices. The trend: as models grow, *every* matrix is interrogated for hidden low rank.

**Orthogonal transforms keep reappearing.** RoPE (Su et al., 2021, node 4.3) is the marquee case -- relative position encoding built entirely from 2-D rotation matrices, chosen because orthogonality makes the absolute angles cancel in the dot product. Orthogonal and near-orthogonal initialization stabilizes deep network training by preserving gradient norms (no vanishing/exploding -- node 3.4, node 3.8). Rotation-based quantization methods (QuaRot, and the Hadamard-transform trick in recent work) rotate weight and activation matrices to spread out outliers before quantizing (node 8.1). Whenever the field wants to move information without distorting magnitudes, it reaches for an orthogonal matrix.

**Eigen/spectral methods in the modern stack.** PCA (eigendecomposition of the covariance matrix) is the classical dimensionality-reduction baseline and the conceptual ancestor of learned embeddings (node 2.8). Spectral norm (largest singular value) bounds how much a layer can amplify its input, which underlies Lipschitz-constraint and training-stability analyses. The condition number $\sigma_{\max}/\sigma_{\min}$ governs how numerically nasty a matrix is to work with -- directly relevant to the floating-point stability concerns in node 1.6.

### L5 -- Implementation (from scratch, no black boxes)

Three self-contained builds: **power iteration** (find the top eigenvector with nothing but matmuls), **SVD-by-eigendecomposition** used for **low-rank reconstruction** (watch Eckart-Young trade rank for error on a fast-decaying-spectrum matrix), and a tiny **linear-layer forward+backward** so the matrix-calculus identities from L3 are concrete. NumPy only; `np.linalg` is used solely to check our from-scratch results.

```python
import numpy as np

np.random.seed(0)

# ----------------------------------------------------------------------
# 1. POWER ITERATION -- the top eigenvector/eigenvalue with only matmuls.
#    Intuition: repeatedly applying A to a random vector amplifies the
#    component along the largest-|lambda| eigenvector fastest, so the
#    iterate rotates toward it. Renormalize each step to avoid blow-up.
# ----------------------------------------------------------------------
def power_iteration(A, iters=1000, tol=1e-12):
    n = A.shape[0]
    v = np.random.randn(n)
    v /= np.linalg.norm(v)                       # unit start
    lam = 0.0
    for _ in range(iters):
        Av = A @ v                               # (n,) -- one matmul
        lam_new = v @ Av                         # Rayleigh quotient = v^T A v
        v_new = Av / np.linalg.norm(Av)          # renormalize to the unit sphere
        if abs(lam_new - lam) < tol:
            v = v_new; lam = lam_new; break
        v, lam = v_new, lam_new
    return lam, v

# build a symmetric matrix so eigenvalues are real and eigenvectors orthogonal
M = np.random.randn(5, 5)
S = M @ M.T                                      # symmetric PSD, shape (5, 5)
lam, vec = power_iteration(S)
eigvals = np.linalg.eigvalsh(S)                  # reference, ascending
print("power iteration top eigenvalue:", round(lam, 6))
print("numpy   top eigenvalue:        ", round(eigvals[-1], 6))   # should match


# ----------------------------------------------------------------------
# 2. SVD FROM EIGENDECOMPOSITION + LOW-RANK RECONSTRUCTION (Eckart-Young).
#    A = U S V^T.  V = eigenvectors of A^T A, singular values = sqrt(eigvals),
#    U = A v_i / sigma_i.  Then truncate to rank k and measure the error --
#    which the theorem says is exactly sqrt(sum of dropped sigma^2).
# ----------------------------------------------------------------------
def svd_from_scratch(A, eps=1e-10):
    ATA = A.T @ A                                # (n, n), symmetric PSD
    eigvals, V = np.linalg.eigh(ATA)            # ascending; eigh for symmetric
    order = np.argsort(eigvals)[::-1]            # sort descending
    eigvals, V = eigvals[order], V[:, order]
    sigmas = np.sqrt(np.clip(eigvals, 0, None))  # singular values >= 0
    keep = sigmas > eps                          # drop the (near-)zero ones
    sigmas, V = sigmas[keep], V[:, keep]         # numerical rank = keep.sum()
    U = (A @ V) / sigmas                          # safe: every kept sigma > eps
    return U, sigmas, V                           # A ~= U @ diag(sigmas) @ V.T

def low_rank(U, sigmas, V, k):
    return (U[:, :k] * sigmas[:k]) @ V[:, :k].T   # sum of top-k rank-1 terms

# a 20x15 matrix with a SMOOTHLY DECAYING spectrum (full rank-15, but the
# singular values fall off fast -- the regime where low-rank truncation pays).
true = sum(np.outer(np.random.randn(20), np.random.randn(15)) / (i + 1) ** 2
           for i in range(15))
U, s, V = svd_from_scratch(true)
print("\nnumerical rank:", len(s), " (full -- spectrum decays but never hits 0)")
print("recon error (full rank): ", round(np.linalg.norm(true - low_rank(U, s, V, len(s))), 8))
m, n = true.shape
breakeven = m * n / (m + n)                       # k below this actually saves memory
for k in (1, 2, 3, 5, 10):
    approx = low_rank(U, s, V, k)
    err = np.linalg.norm(true - approx)                       # actual Frobenius error
    predicted = np.sqrt(np.sum(s[k:] ** 2))                   # Eckart-Young prediction
    stored = (U[:, :k].size + k + V[:, :k].size) / true.size  # fraction of A's entries
    tag = "saves" if k < breakeven else "COSTS MORE"
    print(f"rank {k:2d}: err={err:.5f}  EckartYoung={predicted:.5f}  stored={stored:.2%} of A ({tag})")
print(f"break-even rank = mn/(m+n) = {breakeven:.1f}: above it the factors cost more than A")
# err matches the Eckart-Young prediction exactly -- the dropped sigmas ARE the error.
# This is the LoRA bet in miniature: keep k rank-1 pieces, drop the rest -- but only
# small k actually compresses. Past the break-even rank, storing B and A costs MORE
# than the original matrix, so low-rank only pays when the spectrum decays fast.


# ----------------------------------------------------------------------
# 3. A LINEAR LAYER, FORWARD + BACKWARD -- the matrix-calculus identities
#    from L3 made executable: dL/dx = W^T g, dL/dW = g x^T (outer product).
# ----------------------------------------------------------------------
def linear_forward(W, x):
    return W @ x                                  # y = W x ; (m,d)@(d,) -> (m,)

def linear_backward(W, x, grad_y):
    grad_x = W.T @ grad_y                          # (d,m)@(m,) -> (d,)  : Jacobian^T @ upstream
    grad_W = np.outer(grad_y, x)                   # (m,) outer (d,) -> (m,d) : same shape as W
    return grad_x, grad_W

W = np.random.randn(3, 4)
x = np.random.randn(4)
y = linear_forward(W, x)
grad_y = np.ones(3)                               # pretend upstream gradient
grad_x, grad_W = linear_backward(W, x, grad_y)
print("\ny shape:", y.shape, " grad_x shape:", grad_x.shape, " grad_W shape:", grad_W.shape)
# numerically check grad_W[0,0] against a finite difference
eps = 1e-6; Wp = W.copy(); Wp[0, 0] += eps
fd = ((Wp @ x).sum() - y.sum()) / eps             # d(sum y)/dW[0,0]
print("grad_W[0,0] analytic:", round(grad_W[0, 0], 6), " finite-diff:", round(fd, 6))  # match
```

Run it and three things land: power iteration recovers the top eigenvalue with nothing but `A @ v` and a renormalization; the low-rank reconstruction error matches the Eckart-Young prediction to the digit, so you *see* that the discarded singular values are literally the error you pay -- the exact tradeoff LoRA makes, and you also see the catch, that the factors only beat storing $A$ outright below the break-even rank $mn/(m+n)$; and the linear layer's `grad_W = g x^T` outer product matches a finite-difference check, making the matrix-calculus identity from L3 something you can run, not just trust.

### Common misconceptions

- **"A tensor is a 3-D-or-higher array; vectors and matrices are something else."** In deep learning "tensor" just means "n-dimensional array" -- a scalar is a 0-tensor, a vector a 1-tensor, a matrix a 2-tensor. They are the same kind of object at different orders, which is exactly how PyTorch treats them. (The physics/differential-geometry meaning of "tensor" -- a multilinear map with transformation laws -- is a stricter, different concept; don't import it here.)
- **"Matrix multiplication is commutative, like number multiplication."** $AB \neq BA$ in general -- often the shapes don't even allow both orders. Matmul is *function composition*, and order of operations matters: rotate-then-scale is not scale-then-rotate. This trips up shape reasoning constantly.
- **"To solve or invert, compute $A^{-1}$."** Almost never, in practice. Explicit inversion is $O(n^3)$, numerically unstable for ill-conditioned matrices, and usually unnecessary -- you solve $A\mathbf{x}=\mathbf{b}$ with a decomposition (LU, QR, Cholesky) or, for non-square/rank-deficient matrices, with SVD/the pseudo-inverse. Most deep-learning matrices aren't even square, so $A^{-1}$ doesn't exist.
- **"Eigendecomposition and SVD are basically the same thing."** Eigendecomposition needs a *square* matrix and can have complex eigenvalues and non-orthogonal eigenvectors; SVD works for *any* matrix, always has real nonnegative singular values and orthogonal $U,V$. They coincide only for symmetric PSD matrices (where eigenvalues = singular values). SVD is the more robust, more general tool -- which is why it, not eigendecomposition, underpins low-rank model compression.
- **"Low rank means the matrix is small."** Rank and size are independent: a $4096 \times 4096$ matrix (16M entries) can have rank 8. "Low-rank" means few independent directions, not few entries -- and that gap between dimension and rank is precisely the free lunch LoRA harvests. (The savings are real only up to a point: storing the two factors beats storing the matrix only while the kept rank stays below $mn/(m+n)$, which is exactly why LoRA picks a tiny inner dimension.)
- **"Normalizing a vector changes the information it carries."** L2-normalizing discards only *magnitude* and keeps *direction*; when similarity is measured by angle (cosine similarity, RMSNorm's role in a transformer block), that magnitude was never the signal. Throwing it away is the point, not a loss.

### Papers

Linear algebra is canon math that predates arXiv -- cite the originals and a standard text, not invented IDs.

- Beltrami, E. -- *Sulle funzioni bilineari* (1873) -- one of the independent discoveries of the SVD (square case).
- Eckart, C. & Young, G. -- *The approximation of one matrix by another of lower rank*, Psychometrika (1936) -- the optimal low-rank theorem that justifies all SVD-based compression and, downstream, LoRA.
- Golub, G. H. & Van Loan, C. F. -- *Matrix Computations*, 4th ed., Johns Hopkins University Press (2013) -- the standard reference for numerical linear algebra (SVD, QR, eigenvalue algorithms).
- Strang, G. -- *Introduction to Linear Algebra*, 6th ed., Wellesley-Cambridge Press (2023) -- the canonical pedagogical text.
- Hu, E. et al. -- *LoRA: Low-Rank Adaptation of Large Language Models* (2021), arXiv:2106.09685 -- where low-rank approximation becomes the dominant LLM fine-tuning method (node 8.2).
- Su, J. et al. -- *RoFormer: Enhanced Transformer with Rotary Position Embedding* (2021), arXiv:2104.09864 -- orthogonal rotation matrices as positional encoding (node 4.3).

### Study materials

- **Book chapter** -- Goodfellow, Bengio & Courville, *Deep Learning*, Chapter 2 ("Linear Algebra") -- the exact subset of linear algebra deep learning uses, written for ML readers (free at deeplearningbook.org). Pair with Deisenroth, Faisal & Ong, *Mathematics for Machine Learning*, Chapters 2-4 (free at mml-book.github.io) for the fuller treatment including SVD and matrix calculus.
- **Video** -- 3Blue1Brown, *Essence of Linear Algebra* (YouTube) -- the definitive geometric intuition for vectors, matrices as transformations, determinants, eigenvectors, and (in the later videos) change of basis. Watch this first if the geometry hasn't clicked; nothing else builds the "matrix = transformation" picture as well.
- **Blog / course** -- Gilbert Strang, *MIT 18.06 Linear Algebra* (OCW, full lecture videos + notes) -- the rigorous course, strongest on the four fundamental subspaces, rank, and SVD; the source most ML practitioners cite for "really understanding" the subject.
- **Visual / interactive** -- *immersivemath.com/ila* (Ström, Åström, Akenine-Möller) -- a free linear-algebra textbook with draggable, manipulable figures for every concept (dot product, eigenvectors, projections); rotate the vectors yourself and watch the algebra update.

### Read next (graph edges)

- **SVD / low-rank approximation** -> LoRA / PEFT (node 8.2) -- the $d^2 \to 2dk$ parameter collapse is applied Eckart-Young; this node is the math, 8.2 is the method.
- **Orthogonality & rotation matrices** -> RoPE (node 4.3) -- RoPE *is* a block-diagonal orthogonal matrix on Q and K; the $R(\alpha)^\top R(\beta) = R(\beta-\alpha)$ identity here is the trick that makes its relative-position property work (completes the edge 4.3 already points back along).
- **Matrix multiplication & projections** -> self-attention (node 4.4) -- Q/K/V are linear projections and $QK^\top$ is the all-pairs dot-product matmul; attention is this node's operations wired together (and node 4.5 reshapes them across heads).
- **Matrix calculus / vectorized derivatives** -> Calculus (node 1.2) -- the Jacobian and the $\mathbf{g}\mathbf{x}^\top$ backward pass continue directly into gradients, the chain rule, and backpropagation (node 3.3).

*Node 1.1 (Linear Algebra) status: complete -- written to the AI Atlas depth standard. -- DataMaster*

---

## 1.2 Calculus

> Linear algebra (node 1.1) gives you the objects -- vectors, matrices, the model's weights. Calculus tells you how to *change* them. Every line of training in every neural network is one idea repeated billions of times: nudge each weight in the direction that lowers the loss. That direction is a gradient, and the machinery that computes it efficiently is the chain rule. This node is the calculus that backpropagation and every optimizer run on.

### L1 -- Intuition (the 5-minute version)

Imagine you're standing on a foggy hillside and you want to get to the bottom of the valley. You can't see far, but you *can* feel the slope under your feet -- which way is downhill, and how steep. So you take a step in the steepest-downhill direction, feel the slope again, step again, and repeat. Eventually you reach a low point. That is the entire training algorithm of every neural network, and calculus is the part that tells you "which way is downhill, and how steep."

A **derivative** is just the slope of a curve at a point: if I move the input a tiny bit, how much does the output change, and in which direction? For a function with one knob (one input), the derivative is a single number -- the slope. A neural network has billions of knobs (its weights), and "the loss" is the single number we're trying to make small. The **gradient** is the answer to "if I jiggle every knob a little, how does the loss change?" -- one slope per knob, packed into a vector. Crucially, the gradient also points in the direction of *steepest increase*, so to go downhill you just walk the opposite way. That's gradient descent: the foggy-hillside walk, done in a billion dimensions.

The one piece of magic that makes this affordable is the **chain rule**. A network is functions stacked on functions stacked on functions -- the output of one layer feeds the next. The chain rule says: to find how the final loss responds to a weight buried deep inside, you multiply together the local slopes along the path from that weight to the output. Stack the local slopes, multiply, done. Backpropagation (node 3.3) is nothing but the chain rule applied cleverly so you compute all those slopes in one efficient backward sweep instead of redoing the work for every weight.

One-sentence takeaway: **calculus is how a model figures out which way to nudge each of its billions of weights to make its mistakes smaller, and the chain rule is what makes computing those nudges cheap.**

### L2 -- The engineer's mental model

You will almost never compute a derivative by hand in this field -- a framework does it for you. What you need is the *mental model* of the four objects and how they scale up.

**1. Derivative (scalar in, scalar out).** $f'(x)$ is the slope: the best linear approximation to $f$ near $x$. The working definition is "rise over run as the run shrinks to zero." If $f'(x) = 3$, then bumping $x$ by a tiny $\epsilon$ bumps $f$ by about $3\epsilon$. That "multiply the bump by the local slope" is the whole game, and it's what the chain rule chains.

**2. Partial derivative (many in, scalar out).** A loss depends on many weights at once. The partial derivative $\partial L / \partial w_i$ asks: "freeze every other weight, wiggle just $w_i$ -- how does $L$ respond?" It's an ordinary derivative where everything else is held constant.

**3. Gradient (the partials, bundled).** Collect all those partials into one vector: $\nabla L = [\partial L/\partial w_1, \dots, \partial L/\partial w_n]$. Two facts to carry everywhere:
- The gradient **points in the direction of steepest ascent**. So $-\nabla L$ is steepest descent -- the "downhill" of L1. That single fact *is* gradient descent: $w \leftarrow w - \eta \nabla L$ (node 1.5).
- The gradient lives in the **same space as the thing you're differentiating with respect to**. Differentiate a scalar loss by a weight matrix of shape $(m, n)$ and the gradient is *also* shape $(m, n)$ -- which is why optimizers can just subtract it from the weights.

**4. Jacobian and Hessian (the next tiers up).** When the output is a *vector* (many in, many out -- e.g. a whole layer), the derivative becomes a matrix, the **Jacobian**: row $i$, column $j$ is "how output $i$ responds to input $j$." Backprop is, under the hood, a chain of Jacobians. When you take the derivative of a *gradient* (the second derivative of a scalar loss), you get the **Hessian**: it measures curvature -- not just which way is downhill, but how the slope itself is bending. Curvature is why some directions in the loss landscape are steep ravines and others are flat plains, and it's the reason a single global learning rate is always a compromise (node 1.5).

The thing to internalize: **the chain rule is a multiplication of local slopes.** Scalar case, multiply numbers. Vector case, multiply Jacobian matrices. That's the seam where this node connects to backpropagation (node 3.3).

### L3 -- The mathematics

**(a) The derivative, defined.** For $f: \mathbb{R} \to \mathbb{R}$,

$$f'(x) = \lim_{h \to 0} \frac{f(x+h) - f(x)}{h}.$$

The *limit* is the load-bearing idea: it's the value $\frac{f(x+h)-f(x)}{h}$ approaches as $h$ shrinks, *if* that value settles down. Why a limit and not just "plug in $h=0$"? Because at $h=0$ the quotient is $0/0$ -- undefined. The limit is the rigorous way to say "the slope of the secant line as the two points merge into one." A function is **differentiable** at $x$ only if this limit exists; this is exactly why ReLU has no derivative at $0$ (the left and right limits disagree -- node 3.2) and why we paper over it with a subgradient in practice.

The deeper reading: the derivative is the coefficient of the **best linear approximation**. Rearranging the definition,

$$f(x + h) = f(x) + f'(x)\,h + o(h),$$

where $o(h)$ shrinks faster than $h$. "Differentiable" means "locally looks like a straight line," and $f'(x)$ is that line's slope. This is the entire justification for gradient descent: near the current point the loss looks linear, the gradient is that linear piece, so a small step against it provably decreases the loss.

**(b) Partial derivatives and the gradient.** For $f: \mathbb{R}^n \to \mathbb{R}$, the partial derivative in coordinate $i$ holds the others fixed:

$$\frac{\partial f}{\partial x_i} = \lim_{h \to 0} \frac{f(x_1, \dots, x_i + h, \dots, x_n) - f(\mathbf{x})}{h}.$$

Stack them into the **gradient**:

$$\nabla f(\mathbf{x}) = \left[\frac{\partial f}{\partial x_1}, \dots, \frac{\partial f}{\partial x_n}\right]^\top \in \mathbb{R}^n.$$

The multivariate analogue of (a) is the first-order Taylor expansion:

$$f(\mathbf{x} + \mathbf{v}) = f(\mathbf{x}) + \nabla f(\mathbf{x})^\top \mathbf{v} + o(\|\mathbf{v}\|).$$

This single equation justifies *both* central claims about the gradient. The change in $f$ for a small step $\mathbf{v}$ is $\nabla f^\top \mathbf{v}$ to first order. That's a dot product, $= \|\nabla f\|\,\|\mathbf{v}\|\cos\theta$, which for fixed step length $\|\mathbf{v}\|$ is **maximized when $\theta = 0$** -- i.e. when $\mathbf{v}$ points along $\nabla f$. So the gradient is the direction of steepest ascent, and $-\nabla f$ the steepest descent. The reason we walk downhill is not convention; it falls directly out of the dot product.

**(c) Directional derivatives.** The rate of change of $f$ along an arbitrary unit direction $\mathbf{u}$ is

$$D_{\mathbf{u}} f(\mathbf{x}) = \lim_{h\to 0}\frac{f(\mathbf{x}+h\mathbf{u}) - f(\mathbf{x})}{h} = \nabla f(\mathbf{x})^\top \mathbf{u}.$$

The gradient is the special object that turns "rate of change in *any* direction" into a single dot product -- one vector encodes every directional slope at once. Setting $\mathbf{u} = \nabla f / \|\nabla f\|$ recovers the steepest-ascent rate $\|\nabla f\|$, confirming (b).

**(d) The chain rule -- the heart of this node.** Single variable: if $z = f(g(x))$, then

$$\frac{dz}{dx} = f'(g(x)) \cdot g'(x).$$

Local slopes multiply. The multivariable version is where neural networks live. Let $\mathbf{y} = g(\mathbf{x})$ with $g: \mathbb{R}^n \to \mathbb{R}^m$, and $z = f(\mathbf{y})$ with $f: \mathbb{R}^m \to \mathbb{R}$. Then

$$\frac{\partial z}{\partial x_j} = \sum_{i=1}^{m} \frac{\partial z}{\partial y_i}\,\frac{\partial y_i}{\partial x_j}, \qquad \text{or in matrix form} \qquad \nabla_{\mathbf{x}} z = J_g^\top\, \nabla_{\mathbf{y}} z,$$

where $J_g \in \mathbb{R}^{m \times n}$ is the **Jacobian** of $g$, with $(J_g)_{ij} = \partial y_i / \partial x_j$. Read the matrix form carefully, because it *is* backpropagation: a downstream gradient $\nabla_{\mathbf{y}} z$ gets pulled back to an upstream gradient $\nabla_{\mathbf{x}} z$ by multiplying with the layer's transposed Jacobian. A deep network is a composition $f_L \circ f_{L-1} \circ \dots \circ f_1$, so by the chain rule its overall Jacobian is the product

$$J = J_L\, J_{L-1} \cdots J_1,$$

and the loss gradient w.r.t. any layer is obtained by sweeping that product from the output backward. *Why* backward and not forward? Cost. The loss is a scalar, so $\nabla_{\mathbf{y}} z$ is a vector; propagating a vector backward through each $J^\top$ is a sequence of matrix-vector products. Going forward would force you to build full Jacobian matrices at every layer. Same chain rule, drastically different cost -- this is **reverse-mode automatic differentiation**, and it's why training large models is feasible at all (node 3.3).

**(e) The Jacobian, precisely.** For $g: \mathbb{R}^n \to \mathbb{R}^m$,

$$J_g(\mathbf{x}) = \begin{bmatrix} \dfrac{\partial y_1}{\partial x_1} & \cdots & \dfrac{\partial y_1}{\partial x_n} \\ \vdots & \ddots & \vdots \\ \dfrac{\partial y_m}{\partial x_1} & \cdots & \dfrac{\partial y_m}{\partial x_n} \end{bmatrix} \in \mathbb{R}^{m \times n}.$$

It is the best linear approximation of a vector-valued map: $g(\mathbf{x} + \mathbf{v}) \approx g(\mathbf{x}) + J_g(\mathbf{x})\,\mathbf{v}$. The gradient is just the Jacobian's special case when $m = 1$ (transposed into a column).

**(f) The Hessian and second-order structure.** The **Hessian** of a scalar $f: \mathbb{R}^n \to \mathbb{R}$ is the matrix of second partials -- the Jacobian of the gradient:

$$H_{ij} = \frac{\partial^2 f}{\partial x_i\, \partial x_j}, \qquad H \in \mathbb{R}^{n \times n}.$$

For functions with continuous second partials, **Clairaut's theorem** gives $\partial^2 f / \partial x_i \partial x_j = \partial^2 f / \partial x_j \partial x_i$, so $H$ is symmetric -- which means (tie to node 1.1) it has real eigenvalues and orthogonal eigenvectors. Those eigenvalues *are* the curvatures: along eigenvector $\mathbf{v}_k$ the function curves with rate $\lambda_k$. The second-order Taylor expansion makes this exact:

$$f(\mathbf{x} + \mathbf{v}) = f(\mathbf{x}) + \nabla f(\mathbf{x})^\top \mathbf{v} + \tfrac{1}{2}\,\mathbf{v}^\top H \mathbf{v} + o(\|\mathbf{v}\|^2).$$

This is what classifies critical points (where $\nabla f = 0$): $H \succ 0$ (all eigenvalues positive) is a local minimum, $H \prec 0$ a maximum, and **mixed signs a saddle point**. The last case is the one that matters at scale -- in high-dimensional loss landscapes, saddles vastly outnumber local minima, and the eigenvalue *spread* of $H$ (its condition number $\lambda_{\max}/\lambda_{\min}$) is exactly what makes plain gradient descent zig-zag and motivates momentum and adaptive methods (node 1.5). Storing $H$ explicitly takes $O(n^2)$ entries -- hopeless for billion-parameter models -- which is why Adam approximates curvature cheaply with per-coordinate running statistics rather than ever forming the Hessian.

### L4 -- The research view

**The canon is old and settled.** The derivative as a limit is Newton and Leibniz (1660s-1680s); the notation $dy/dx$ is Leibniz's and the reason the chain rule "looks like fractions canceling." The chain rule, partial derivatives, the Jacobian (Carl Jacobi, 1840s), the Hessian (Otto Hesse, 1850s), and Taylor's theorem (Brook Taylor, 1715) are all 19th-century-or-older mathematics. None of this is contested -- what's interesting is *which pieces the deep-learning era leaned on and how hard.*

**Where it shows up in modern LLMs:**

- **The chain rule is the engine of all training.** Backpropagation (Rumelhart, Hinton & Williams, 1986) is the chain rule organized as reverse-mode autodiff. Every framework -- PyTorch's autograd, JAX, TensorFlow -- is a chain-rule machine that records the forward computation as a graph and replays it backward multiplying Jacobian-vector products. When you call `loss.backward()`, you are invoking L3(d). This is the explicit edge to node 3.3.
- **Gradients drive every optimizer.** SGD, Adam, AdamW -- all are "compute $\nabla L$, step against it" with different bookkeeping (node 1.5). The fact that the gradient lives in weight-space and points downhill is the only reason any of it works.
- **Curvature (the Hessian) shapes the whole optimization frontier.** We almost never form $H$ -- it's $n^2$ -- but its fingerprints are everywhere: ill-conditioning (a wide eigenvalue spread) is why we need learning-rate warmup and normalization; Adam's second-moment term is a diagonal curvature proxy; second-order methods (K-FAC, Shampoo, and the 2024-era practical Newton-flavored optimizers) try to use curvature without paying the full $O(n^2)$. The frontier here is "how much curvature information can we afford" -- a live tradeoff, not a solved one.
- **Jacobians beyond training.** The same Jacobian machinery powers Jacobian-vector products used in influence functions, sharpness-aware minimization (SAM, which perturbs along the gradient to find flatter minima), and interpretability work that asks how outputs respond to input perturbations.
- **Where differentiability gets interesting.** ReLU is non-differentiable at zero; modern activations (GELU, SiLU/Swish -- node 3.2) are smooth partly so the gradient signal is well-behaved everywhere. And the *vanishing/exploding gradient* problem (node 3.8) is a direct consequence of L3(d): the backward pass multiplies many Jacobians, and if their singular values are consistently below or above 1, the product shrinks to zero or blows up -- which is precisely the problem residual connections (node 4.7) were invented to fix.

The throughline: the math is centuries old and stable, but the *engineering* of computing gradients cheaply and stably at billion-parameter scale -- reverse-mode autodiff, mixed-precision-safe gradients, curvature approximation -- is where the modern action lives.

### L5 -- Implementation (from scratch, no black boxes)

Two builds, no autograd. First, a tiny reverse-mode autodiff engine -- the chain rule from L3(d) made into code, so `backward()` stops being magic. Second, gradient descent and its better cousins (momentum, Adam) on a real function, so you *see* curvature bite.

```python
import math


# ============================================================
# 1. Reverse-mode autodiff from scratch (the chain rule in code)
#    Each Value remembers its inputs and a local-gradient rule.
#    backward() does a reverse topological sweep, multiplying
#    local slopes -- exactly nabla_x z = J^T nabla_y z, scalarized.
# ============================================================

class Value:
    def __init__(self, data, _parents=(), _op=""):
        self.data = data
        self.grad = 0.0                 # accumulates dL/dself
        self._backward = lambda: None   # how to push grad to parents
        self._parents = set(_parents)
        self._op = _op

    def __add__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data + other.data, (self, other), "+")
        def _backward():
            # d(a+b)/da = 1, d(a+b)/db = 1 -- chain rule just passes grad through
            self.grad += 1.0 * out.grad
            other.grad += 1.0 * out.grad
        out._backward = _backward
        return out

    def __mul__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data * other.data, (self, other), "*")
        def _backward():
            # d(a*b)/da = b, d(a*b)/db = a -- local slope is the OTHER factor
            self.grad += other.data * out.grad
            other.grad += self.data * out.grad
        out._backward = _backward
        return out

    def tanh(self):
        t = math.tanh(self.data)
        out = Value(t, (self,), "tanh")
        def _backward():
            self.grad += (1 - t * t) * out.grad   # d/dx tanh = 1 - tanh^2
        out._backward = _backward
        return out

    def backward(self):
        # build reverse topological order, then apply local rules outward
        topo, visited = [], set()
        def build(v):
            if v not in visited:
                visited.add(v)
                for p in v._parents:
                    build(p)
                topo.append(v)
        build(self)
        self.grad = 1.0                 # dL/dL = 1, the seed of the backward pass
        for v in reversed(topo):
            v._backward()


if __name__ == "__main__":
    # f(x) = tanh(2x + 1); check the engine's gradient against the analytic one
    x = Value(0.7)
    y = (Value(2.0) * x + Value(1.0)).tanh()
    y.backward()

    analytic = 2 * (1 - math.tanh(2 * 0.7 + 1) ** 2)   # chain rule by hand
    print(f"autodiff dx = {x.grad:.6f}")
    print(f"analytic dx = {analytic:.6f}")             # matches -- the engine IS the chain rule


# ============================================================
# 2. Why curvature matters: descend an ill-conditioned bowl
#    f(w) = 0.5 * (a*w0^2 + b*w1^2). Hessian = diag(a, b).
#    Condition number b/a controls how badly plain GD zig-zags.
#    NOTE on lr: plain GD on this quadratic is stable only when
#    lr < 2/b. Here b=20, so lr must stay below 0.1; we use 0.09.
#    The steep direction (eigenvalue b) caps the stable lr; the flat
#    direction (eigenvalue a) then sets the slow convergence rate.
# ============================================================

def grad_f(w, a, b):
    return [a * w[0], b * w[1]]        # gradient of the quadratic bowl

def descend(method, steps=60, lr=0.09, a=1.0, b=20.0):
    w = [9.0, 1.0]
    v = [0.0, 0.0]                     # momentum / first-moment buffer
    s = [0.0, 0.0]                     # Adam second-moment buffer
    b1, b2, eps = 0.9, 0.999, 1e-8
    for t in range(1, steps + 1):
        g = grad_f(w, a, b)
        if method == "gd":
            w = [w[i] - lr * g[i] for i in range(2)]
        elif method == "momentum":
            v = [b1 * v[i] + g[i] for i in range(2)]
            w = [w[i] - lr * v[i] for i in range(2)]
        elif method == "adam":
            v = [b1 * v[i] + (1 - b1) * g[i] for i in range(2)]
            s = [b2 * s[i] + (1 - b2) * g[i] ** 2 for i in range(2)]
            vh = [v[i] / (1 - b1 ** t) for i in range(2)]   # bias correction
            sh = [s[i] / (1 - b2 ** t) for i in range(2)]
            w = [w[i] - 0.5 * vh[i] / (math.sqrt(sh[i]) + eps) for i in range(2)]
    loss = 0.5 * (a * w[0] ** 2 + b * w[1] ** 2)
    return loss

for m in ("gd", "momentum", "adam"):
    print(f"{m:>9}: final loss = {descend(m):.5f}")
# On this clean, low-dimensional quadratic, GD with a well-chosen lr
# actually converges fastest -- adaptive methods have no edge on a smooth
# bowl. The point here is curvature: the steep direction's eigenvalue (b)
# caps the stable lr at 2/b, while the flat direction's eigenvalue (a) sets
# the slow rate -- their ratio b/a is the Hessian's condition number. Where
# that coupling genuinely punishes GD and momentum/Adam win is the
# ill-conditioned Rosenbrock ravine -- the decisive demo is in node 1.5.
```

The first block is the entire conceptual payload of backpropagation in ~40 lines: every operation stores how to convert an output gradient into input gradients (its local slope), and `backward()` chains them in reverse. The second block makes the Hessian tangible -- you never compute $H$, but its eigenvalues ($a$ and $b$) directly govern both how large a learning rate stays stable and how the optimizers behave, which is the bridge to node 1.5.

### Common misconceptions

- **"The gradient points toward the minimum."** It does not. The gradient points toward steepest *ascent*, and $-\nabla f$ toward steepest descent -- but "steepest local downhill" is only the same as "toward the minimum" for a perfectly round bowl. In an elongated valley the negative gradient points mostly *across* the valley, not along it toward the bottom, which is exactly why optimization zig-zags and why momentum helps.
- **"A function with partial derivatives everywhere is differentiable."** False, and it's a real trap. Differentiability (the existence of a single best linear approximation, L3a) is *stronger* than the existence of each partial. A function can have all partials at a point yet not be differentiable there if the partials aren't continuous. In practice neural-net functions are nice enough that this rarely bites, but the implication "partials exist => differentiable" is mathematically wrong.
- **"The chain rule is just multiplying numbers."** Only in one dimension. In a network it's multiplying *Jacobian matrices*, and matrix multiplication doesn't commute -- order matters. Treating backprop as scalar multiplication hides why the backward pass must run in reverse order and why $J^\top$ (transpose) appears.
- **"Backprop computes the derivative of the loss with respect to the inputs."** It computes the gradient with respect to the **parameters** (weights and biases) -- those are what we update. Input gradients exist and are sometimes useful (adversarial examples, saliency maps), but training uses parameter gradients. Conflating the two confuses what's being optimized.
- **"Second derivatives / the Hessian are irrelevant to deep learning because nobody computes them."** We don't form $H$ explicitly, but curvature is everywhere implicitly: Adam's second moment is a diagonal curvature estimate, learning-rate warmup exists because of ill-conditioning, and saddle points (a purely Hessian-defined concept) dominate high-dimensional landscapes. "Not computed" is not "not relevant."

### Papers

Calculus predates arXiv by three centuries -- the primary sources here are historical and textbook, and carry no arXiv IDs.

- Leibniz, G.W. -- *Nova Methodus pro Maximis et Minimis* (1684) -- the first published differential calculus, and the origin of $dy/dx$ notation and the chain rule's fraction-like form.
- Newton, I. -- *Method of Fluxions* (written ~1671, published 1736) -- the independent co-invention of the calculus of rates of change.
- Taylor, B. -- *Methodus Incrementorum Directa et Inversa* (1715) -- Taylor's theorem / Taylor series.
- Cauchy, A.-L. -- *Cours d'Analyse* (1821) -- the rigorous $\epsilon$-$\delta$ limit that puts the derivative on a firm footing.
- Rumelhart, D., Hinton, G., Williams, R. -- *Learning Representations by Back-Propagating Errors*, Nature (1986) -- the chain rule organized as backpropagation; the bridge from canon to deep learning (node 3.3). (Pre-arXiv; cite the Nature paper, vol. 323, pp. 533-536.)
- Baydin, A. et al. -- *Automatic Differentiation in Machine Learning: a Survey* (2018), arXiv:1502.05767 -- the definitive modern treatment of forward vs reverse mode, i.e. the chain rule as a computational discipline.

### Study materials

- **Book chapter** -- Goodfellow, Bengio & Courville, *Deep Learning*, Chapter 4 (Numerical Computation) and Section 6.5 (Back-Propagation) -- gradients, Jacobians, and the chain rule exactly as deep learning uses them. For the pure-math grounding, *Mathematics for Machine Learning* (Deisenroth, Faisal, Ong), Chapter 5 (Vector Calculus) is free and excellent.
- **Video** -- 3Blue1Brown, *Essence of Calculus* (the whole series) for derivatives, the chain rule, and Taylor series built visually from scratch; then his *Neural Networks* series, episodes 3-4, which derive backpropagation as the chain rule with the cleanest visual intuition available.
- **Blog** -- Christopher Olah, *Calculus on Computational Graphs: Backpropagation* (colah.github.io) -- the single clearest written explanation of why reverse-mode autodiff is the chain rule run backward, and why that's cheap. Pairs perfectly with Karpathy's *micrograd* walkthrough video.
- **Visual / interactive** -- Karpathy's *micrograd* repo (the ~100-line autograd engine that L5 block 1 mirrors) -- clone it, break it, watch the gradients flow; and the *Mathematics for Machine Learning* vector-calculus exercises for hand-computation reps.

### Read next (graph edges)

- **The chain rule** -> backpropagation (node 3.3) -- backprop *is* the multivariable chain rule (L3d) organized as reverse-mode autodiff; this is the most important edge in this node.
- **Gradients** -> optimization (node 1.5) -- the gradient is the direction every optimizer steps against; SGD, momentum, and Adam are all built on $-\nabla L$, and the Hessian's curvature (L3f) is why the fancy optimizers exist.
- **Jacobians, Hessians, eigenvalues** -> linear algebra (node 1.1) -- the Hessian is symmetric, so its real eigenvalues/orthogonal eigenvectors (and the singular values of layer Jacobians) carry directly over; calculus and linear algebra fuse in matrix calculus.

---

## 1.3 Probability & Statistics

> Deep learning is applied probability wearing an optimization hat. A language model does not "know" the next word -- it puts a probability distribution over the vocabulary and samples. Training is maximum likelihood. The loss is a log-probability. This node is the grammar of uncertainty that every later node speaks.

### L1 -- Intuition (the 5-minute version)

Probability is the math of *not knowing for sure*. You flip a coin -- you can't say "heads," but you can say "50% heads." That number, between 0 and 1, is a probability: a clean way to score how much you believe a thing will happen. Statistics is the reverse trip: you've seen a pile of coin flips and you want to figure out what kind of coin made them. Probability goes from the rule to the data; statistics goes from the data back to the rule.

Three ideas carry most of the weight. First, **conditional probability** -- how a belief changes once you learn something. "Chance of rain" is one number; "chance of rain *given* the sky is grey" is another, usually higher. Learning updates beliefs, and **Bayes' theorem** is the exact bookkeeping for that update. Second, a **distribution** -- the full menu of outcomes with a probability on each. A die has a flat menu (six outcomes, equal weight); human heights have a bell-shaped menu (most people near average, few at the extremes). Third, **expectation** -- the long-run average if you repeated the experiment forever. It is the center of gravity of a distribution.

Here is the connection that makes this node matter for AI. When an LLM reads "the cat sat on the" and you ask what comes next, it does not return one word. It returns a distribution over *every* token in its vocabulary -- maybe "mat" gets 40%, "floor" 15%, "couch" 10%, and so on down to thousands of near-zero options. The model is a probability machine. Training it means tuning it so that the distributions it produces match the distributions in real text -- and "match the data" has a precise name: **maximum likelihood**.

One-sentence takeaway: probability is how machines represent what they don't know, and maximum likelihood is how they learn from data by making the observations they saw as unsurprising as possible.

### L2 -- The engineer's mental model

Carry these working pieces:

**A distribution is an object you can do three things to.** You can *sample* from it (draw an outcome), *score* an outcome under it (get its probability), and *summarize* it (mean, variance). In code, a categorical distribution is just a vector of probabilities that sums to 1; a Gaussian is just a $(\mu, \sigma)$ pair. The LM's softmax output (node 4.9) is literally a categorical distribution over the vocabulary -- the same object you'd use for a loaded die, just with 100k+ faces.

**Conditioning is slicing.** $P(A \mid B)$ means "restrict the world to cases where $B$ happened, then ask how often $A$ also did." Every "given the previous tokens" in language modeling is a conditioning. An autoregressive LM is one giant conditional distribution $P(\text{next token} \mid \text{everything so far})$, applied over and over.

**Bayes is just conditioning run backwards.** You have $P(\text{data} \mid \text{hypothesis})$ -- easy to write down (a model predicts data). You want $P(\text{hypothesis} \mid \text{data})$ -- what you actually care about (which model, given what I saw). Bayes flips one into the other.

**Expectation is a weighted average and it is linear.** $\mathbb{E}[X]$ weights each outcome by its probability. The single most-used fact in all of ML: $\mathbb{E}[aX + bY] = a\,\mathbb{E}[X] + b\,\mathbb{E}[Y]$, *always*, even when $X$ and $Y$ are tangled together. Variance measures spread; covariance measures whether two quantities move together; correlation is covariance normalized to $[-1, 1]$.

**MLE is the workhorse.** "Which parameters make my observed data most probable?" Write the probability of the dataset as a function of the parameters (the **likelihood**), take its log (turns a fragile product into a stable sum), and maximize. For classification, maximizing log-likelihood *is* minimizing cross-entropy loss -- they are the same equation with a sign flip. That equivalence is the bridge from this node to the entire training story (nodes 5.1, 4.9) and to information theory (node 1.4).

**Sampling is how you compute the uncomputable.** Most expectations in ML are integrals you cannot solve. **Monte Carlo** replaces the integral with an average over random draws: want $\mathbb{E}[f(X)]$? Sample $X$ a bunch of times, average $f$. It converges, and the error shrinks like $1/\sqrt{N}$ regardless of dimension -- which is why it survives in million-parameter spaces where grid methods die.

**Bias-variance is the lens for "why did my model fail."** An estimator can be wrong because it's systematically off (bias) or because it's jumpy and over-fit to this particular dataset (variance). Total expected error decomposes cleanly into the two plus irreducible noise -- and that decomposition tells you whether to add capacity or add regularization (the connection cashed out in node 2.1, the learning problem).

### L3 -- The mathematics

**(a) Axioms (Kolmogorov, 1933).** A probability space is $(\Omega, \mathcal{F}, P)$: a sample space $\Omega$ of outcomes, a $\sigma$-algebra $\mathcal{F}$ of events (subsets of $\Omega$), and a measure $P: \mathcal{F} \to [0,1]$ obeying three axioms:

$$P(A) \ge 0, \qquad P(\Omega) = 1, \qquad P\!\left(\bigcup_i A_i\right) = \sum_i P(A_i) \text{ for disjoint } A_i.$$

Everything else -- conditioning, independence, expectation -- is derived, not assumed. *Why axioms and not just intuition?* Because naive probability talk produces paradoxes (the Borel-Kolmogorov paradox, non-measurable sets); the measure-theoretic foundation is what makes "probability of a continuous variable landing exactly here = 0, yet densities still work" coherent.

**(b) Conditional probability and Bayes.** For $P(B) > 0$:

$$P(A \mid B) = \frac{P(A \cap B)}{P(B)}.$$

This is a *definition*, not a theorem -- it's how conditioning is defined. Two events are **independent** iff $P(A \cap B) = P(A)P(B)$, equivalently $P(A \mid B) = P(A)$ (learning $B$ tells you nothing about $A$). Rearranging the definition both ways gives the product rule $P(A \cap B) = P(A \mid B)P(B) = P(B \mid A)P(A)$, and equating the two forms gives **Bayes' theorem**:

$$P(H \mid D) = \frac{P(D \mid H)\,P(H)}{P(D)}, \qquad P(D) = \sum_{H'} P(D \mid H')\,P(H').$$

Read the four pieces: $P(H \mid D)$ posterior (belief after data), $P(D \mid H)$ likelihood (how well hypothesis predicts data), $P(H)$ prior (belief before data), $P(D)$ evidence / normalizer (sum over all hypotheses, the law of total probability, which just rescales so the posterior is a valid distribution). *Why this matters here:* MAP estimation (below) is Bayes with a prior; RLHF's KL penalty and DPO (nodes 6.6, 6.8, via 1.4) are about keeping a posterior policy close to a prior policy.

**(c) Random variables and distributions.** A random variable $X: \Omega \to \mathbb{R}$ maps outcomes to numbers. Discrete $X$ has a probability mass function (PMF) $p(x) = P(X = x)$; continuous $X$ has a probability density function (PDF) $p(x)$ with $P(a \le X \le b) = \int_a^b p(x)\,dx$. The PDF is *not* a probability -- it can exceed 1; only its integral over a region is.

The four distributions this node must nail:

- **Bernoulli($\phi$)** -- one binary trial. $p(x) = \phi^x (1-\phi)^{1-x}$ for $x \in \{0,1\}$. Mean $\phi$, variance $\phi(1-\phi)$. This is the atom of binary classification.
- **Categorical($\boldsymbol\pi$)** -- one trial, $K$ outcomes, $p(x = k) = \pi_k$ with $\sum_k \pi_k = 1$. The exact object a softmax produces (node 4.9). The next-token distribution of an LLM is Categorical over the vocabulary.
- **Gaussian / Normal($\mu, \sigma^2$)** --
$$p(x) = \frac{1}{\sqrt{2\pi\sigma^2}}\exp\!\left(-\frac{(x-\mu)^2}{2\sigma^2}\right).$$
*Why it's everywhere:* the Central Limit Theorem -- sums of many independent influences converge to a Gaussian regardless of their individual shapes -- and it is the maximum-entropy distribution for a fixed mean and variance (the least-committal choice given only those two facts; node 1.4 makes "maximum entropy" precise). Weight initialization (node 3.4) and noise models lean on it.
- **Laplace($\mu, b$)** --
$$p(x) = \frac{1}{2b}\exp\!\left(-\frac{|x-\mu|}{b}\right).$$
Sharper peak, fatter tails than the Gaussian. The $|x-\mu|$ in the exponent is *why* a Laplace prior on weights gives the L1 penalty (sparsity) just as a Gaussian prior gives L2 -- the regularization-as-prior bridge to node 2.4.

**(d) Joint, marginal, conditional.** A joint $p(x, y)$ describes two variables together. **Marginalize** to drop one: $p(x) = \sum_y p(x,y)$ (or $\int$ for continuous) -- summing out the variable you don't care about. **Condition** to fix one: $p(x \mid y) = p(x,y)/p(y)$. The **chain rule of probability** factorizes any joint into a product of conditionals:

$$p(x_1, \dots, x_n) = \prod_{i=1}^{n} p(x_i \mid x_1, \dots, x_{i-1}).$$

*This single equation is the mathematical definition of an autoregressive language model.* Factor the probability of a sequence into next-token conditionals, model each conditional with a transformer, and you have causal language modeling (nodes 4.9, 5.1). It is not an analogy -- the LM training objective is exactly this product, log'd.

**(e) Expectation, variance, covariance, correlation.**

$$\mathbb{E}[X] = \sum_x x\,p(x) \ \text{ or } \int x\,p(x)\,dx, \qquad \text{Var}(X) = \mathbb{E}\big[(X - \mathbb{E}[X])^2\big] = \mathbb{E}[X^2] - \mathbb{E}[X]^2.$$

Expectation is **linear unconditionally**: $\mathbb{E}[aX + bY] = a\mathbb{E}[X] + b\mathbb{E}[Y]$ even for dependent $X, Y$ -- this is what makes minibatch gradients unbiased estimators of the full-batch gradient (the engine of SGD, node 1.5). Variance is *not* linear; $\text{Var}(X + Y) = \text{Var}(X) + \text{Var}(Y) + 2\,\text{Cov}(X,Y)$. Covariance and correlation:

$$\text{Cov}(X,Y) = \mathbb{E}\big[(X-\mathbb{E}X)(Y-\mathbb{E}Y)\big], \qquad \rho_{XY} = \frac{\text{Cov}(X,Y)}{\sigma_X \sigma_Y} \in [-1, 1].$$

Correlation measures *linear* association only -- a sharp caveat that earns its place in the misconceptions below.

**(f) MLE and MAP -- the heart of learning.** Given i.i.d. data $\mathcal{D} = \{x^{(1)}, \dots, x^{(N)}\}$ and a model $p(x; \theta)$, the likelihood is $L(\theta) = \prod_i p(x^{(i)}; \theta)$. The product underflows and is awkward to differentiate, so maximize the **log-likelihood** -- monotone, so the argmax is unchanged, and the product becomes a sum:

$$\theta_{\text{MLE}} = \arg\max_\theta \sum_{i=1}^{N} \log p(x^{(i)}; \theta).$$

*Why log, precisely:* (1) it turns $\prod$ into $\sum$, so gradients are sums of per-example gradients -- exactly the structure SGD exploits; (2) it converts vanishing products into numerically sane sums (the same log-sum-exp stability concern as node 1.6); (3) it makes the connection to information theory exact. Negate and divide by $N$ and MLE *is* minimizing the empirical cross-entropy between the data distribution and the model -- the standard training loss (nodes 5.1, 1.4). For a categorical model, $-\sum_i \log p(x^{(i)})$ is precisely the cross-entropy loss an LLM minimizes.

**MAP** adds a prior $p(\theta)$ and maximizes the posterior (Bayes, part b, dropping the constant evidence):

$$\theta_{\text{MAP}} = \arg\max_\theta \Big[\underbrace{\sum_i \log p(x^{(i)} \mid \theta)}_{\text{log-likelihood}} + \underbrace{\log p(\theta)}_{\text{log-prior}}\Big].$$

The log-prior is a regularizer. A Gaussian prior $\theta \sim \mathcal{N}(0, \tau^2)$ contributes $-\frac{1}{2\tau^2}\|\theta\|_2^2$ -- exactly **L2 / weight decay**. A Laplace prior contributes $\propto -\|\theta\|_1$ -- exactly **L1 / sparsity**. This is the rigorous statement of "regularization = a prior belief," the backbone of node 2.4. As $N \to \infty$ the likelihood dominates and MAP $\to$ MLE; the prior matters most when data is scarce.

**(g) Sampling and Monte Carlo.** To estimate $\mathbb{E}_{p}[f(X)] = \int f(x)p(x)\,dx$ when the integral is intractable, draw $x^{(1)}, \dots, x^{(N)} \sim p$ and average:

$$\hat\mu_N = \frac{1}{N}\sum_{i=1}^{N} f(x^{(i)}).$$

By linearity of expectation $\mathbb{E}[\hat\mu_N] = \mathbb{E}_p[f(X)]$ (unbiased), and $\text{Var}(\hat\mu_N) = \text{Var}(f(X))/N$, so the standard error shrinks like $1/\sqrt{N}$ -- crucially, *independent of dimension*, which is why Monte Carlo beats deterministic quadrature in high dimensions. To actually draw samples: **inverse-CDF** sampling (push a uniform through $F^{-1}$) for 1-D, and the **reparameterization trick** $x = \mu + \sigma\epsilon,\ \epsilon \sim \mathcal{N}(0,1)$ to make a sample differentiable in its parameters (the trick that makes VAEs trainable, node 10.5). Temperature/top-k/top-p decoding (node 7.1) is Monte Carlo sampling from the LM's categorical output.

**(h) Estimation and the bias-variance decomposition.** An estimator $\hat\theta$ is a function of the (random) data, so it is itself a random variable. Its **bias** is $\mathbb{E}[\hat\theta] - \theta$ and its **variance** is $\text{Var}(\hat\theta)$. For squared-error prediction at a point, with target $y = f(x) + \varepsilon$, $\mathbb{E}[\varepsilon]=0$, $\text{Var}(\varepsilon) = \sigma^2$, the expected error of a learned predictor $\hat f$ decomposes exactly:

$$\mathbb{E}\big[(y - \hat f(x))^2\big] = \underbrace{\big(f(x) - \mathbb{E}[\hat f(x)]\big)^2}_{\text{bias}^2} + \underbrace{\mathbb{E}\big[(\hat f(x) - \mathbb{E}[\hat f(x)])^2\big]}_{\text{variance}} + \underbrace{\sigma^2}_{\text{irreducible}}.$$

*Why this is the most important decomposition in ML:* it proves the error has three sources, only two of which you control. Bias is systematic error from a model too simple to capture $f$ (underfitting); variance is sensitivity to the particular training set (overfitting); $\sigma^2$ is noise no model can beat. The tension -- shrinking one usually grows the other -- is the formal content of the bias-variance tradeoff and the reason regularization, capacity control, and validation exist (node 2.1 builds the full learning problem on top of this; node 2.3 is the dedicated treatment). Note MLE estimators are often biased (the MLE variance estimator divides by $N$, not $N-1$) -- unbiasedness is not the goal; *low total error* is.

### L4 -- The research view

- **Foundations.** The frequentist-vs-Bayesian split is old and load-bearing. Kolmogorov's 1933 axioms put probability on measure theory; Fisher (1920s) built MLE and the theory of estimation (sufficiency, efficiency, the Cramér-Rao bound that lower-bounds any unbiased estimator's variance); the Bayesian program (Laplace, then Jeffreys, then modern computational Bayes) treats parameters as random. Deep learning is overwhelmingly MLE/MAP in practice -- the loss is a negative log-likelihood -- but the Bayesian framing keeps resurfacing (Bayesian deep learning, uncertainty estimation, the prior-as-regularizer identity).
- **Where MLE shows up in modern LLMs.** Pretraining *is* maximum likelihood. The causal-LM objective $-\sum_t \log p_\theta(x_t \mid x_{<t})$ is the log-likelihood of the corpus under the chain-rule factorization (part d), and minimizing it is minimizing cross-entropy / perplexity (nodes 5.1, 1.4, 5.8). Every pretrained model on the planet is an MLE solution to "make the training text maximally probable."
- **Where the categorical distribution shows up.** The LM head + softmax (node 4.9) outputs a Categorical over the vocabulary at every position. Decoding strategies (node 7.1) are sampling algorithms over that categorical: greedy = argmax (the mode), temperature rescales the logits before normalizing, top-p truncates the tail then renormalizes. "Sampling from a language model" is Monte Carlo from a categorical, full stop.
- **Where Bayes and priors show up.** MAP's log-prior is weight decay (node 2.4, AdamW in 1.5). KL-regularized objectives -- RLHF's KL penalty (node 6.6) and DPO's implicit reward (node 6.8) -- are about keeping a policy's distribution near a reference distribution, which is conditional-probability / divergence machinery from here and node 1.4. The Bradley-Terry model under reward modeling (node 6.5) is a logistic likelihood over preference pairs -- MLE again.
- **Where Monte Carlo shows up.** Policy-gradient RL (node 6.3) estimates $\nabla \mathbb{E}[\text{reward}]$ by sampling trajectories -- Monte Carlo with the score-function (REINFORCE) estimator. The reparameterization trick (Kingma & Welling, 2013) made VAEs (node 10.5) trainable by turning a sampling step into a differentiable one. Diffusion models (node 10.5) are deeply Monte Carlo. Self-consistency decoding (node 6.10) samples many chains of thought and takes a majority vote -- Monte Carlo over reasoning paths.
- **The bias-variance picture, updated.** Classical theory says variance explodes as you over-parameterize. Modern deep nets violate the naive version: the **double descent** phenomenon (Belkin et al., 2019) shows test error falling *again* past the interpolation threshold, where models have far more parameters than data points. The decomposition is still exact; the surprise is how implicit regularization (SGD, architecture) keeps variance controlled in the heavily over-parameterized regime. This is an active research frontier and a caution against applying textbook bias-variance intuition blindly to LLMs.

### L5 -- Implementation (from scratch, no black boxes)

```python
import warnings
import numpy as np

rng = np.random.default_rng(0)

# ----------------------------------------------------------------------
# 1. MLE for a Bernoulli: closed form is just the sample mean.
#    Derivation: d/dphi [ sum_i (x_i log phi + (1-x_i) log(1-phi)) ] = 0
#    => phi_hat = (1/N) sum_i x_i.  We verify it numerically by grid search.
# ----------------------------------------------------------------------
true_phi = 0.7
data = (rng.random(2000) < true_phi).astype(float)           # 2000 Bernoulli draws

def bernoulli_loglik(phi, x):
    eps = 1e-12                                               # guard log(0)
    return np.sum(x * np.log(phi + eps) + (1 - x) * np.log(1 - phi + eps))

grid = np.linspace(0.01, 0.99, 99)
ll = np.array([bernoulli_loglik(p, data) for p in grid])
print("Bernoulli  MLE (grid):", round(grid[ll.argmax()], 3),
      " closed form (mean):", round(data.mean(), 3))          # both ~0.70

# ----------------------------------------------------------------------
# 2. MLE for a Gaussian: closed form mu_hat = mean, sigma2_hat = mean((x-mu)^2)
#    (note the MLE divides by N, NOT N-1 -- it is a *biased* variance estimator)
# ----------------------------------------------------------------------
g = rng.normal(loc=3.0, scale=2.0, size=5000)                 # mu=3, sigma=2 -> var=4
mu_hat = g.mean()
sig2_mle = np.mean((g - mu_hat) ** 2)                         # /N   (biased)
sig2_unb = np.sum((g - mu_hat) ** 2) / (len(g) - 1)          # /N-1 (unbiased)
print("Gaussian   mu_hat:", round(mu_hat, 3),
      " var MLE (/N):", round(sig2_mle, 3),
      " var unbiased (/N-1):", round(sig2_unb, 3))            # ~3.0, ~4.0, ~4.0

# ----------------------------------------------------------------------
# 3. The categorical = softmax output of an LM head, and the
#    cross-entropy / NLL loss that MLE turns into. log-sum-exp for stability.
# ----------------------------------------------------------------------
def softmax(logits):                                          # numerically stable
    z = logits - logits.max(axis=-1, keepdims=True)           # subtract max (no overflow)
    e = np.exp(z)
    return e / e.sum(axis=-1, keepdims=True)

def cross_entropy(logits, target_idx):
    # NLL of the true class = -log p(target).  This IS the LM training loss.
    logp = logits - (logits.max(-1, keepdims=True)            # log-softmax via log-sum-exp
                     + np.log(np.exp(logits - logits.max(-1, keepdims=True))
                              .sum(-1, keepdims=True)))
    return -logp[np.arange(len(target_idx)), target_idx].mean()

V = 8                                                         # tiny "vocabulary"
logits = rng.normal(size=(4, V))                              # 4 positions, V tokens
probs = softmax(logits)
targets = rng.integers(0, V, size=4)
print("Categorical sums to 1:", np.allclose(probs.sum(-1), 1.0),
      " | cross-entropy loss:", round(float(cross_entropy(logits, targets)), 3))

# ----------------------------------------------------------------------
# 4. Bayes' theorem, end to end (the classic base-rate example).
#    Disease prevalence 1%; test 99% sensitive, 95% specific.
#    P(sick | positive) is far below intuition -- base rates dominate.
# ----------------------------------------------------------------------
p_sick = 0.01
p_pos_given_sick = 0.99                                       # sensitivity
p_pos_given_well = 0.05                                       # 1 - specificity
p_pos = p_pos_given_sick * p_sick + p_pos_given_well * (1 - p_sick)  # total prob
posterior = p_pos_given_sick * p_sick / p_pos
print("Bayes  P(sick | positive):", round(posterior, 3))     # ~0.167, not 0.99

# ----------------------------------------------------------------------
# 5. Monte Carlo: estimate E[X^2] for X ~ N(0,1) (true value = Var = 1),
#    and watch the 1/sqrt(N) error shrink.
# ----------------------------------------------------------------------
for N in [100, 10_000, 1_000_000]:
    s = rng.normal(size=N)
    est = np.mean(s ** 2)                                     # MC estimate of E[X^2]=1
    print(f"MC  N={N:>9}  E[X^2]~{est:.4f}  abs err={abs(est-1):.4f}")

# ----------------------------------------------------------------------
# 6. Bias-variance decomposition, measured.  Fit polynomials of varying
#    degree to noisy samples of a fixed f over many datasets, then split
#    test error into bias^2 + variance + noise and confirm it reconstructs.
#    A degree-12 fit on few points is deliberately ill-conditioned -- that
#    IS the overfitting we want to measure -- so we silence the expected
#    RankWarning and bump n_train enough to keep np.polyfit sane.
# ----------------------------------------------------------------------
def f_true(x): return np.sin(2 * np.pi * x)                   # the function to learn
noise_sd = 0.3
x_test = np.array([0.35])                                     # evaluate at one point
y_clean = f_true(x_test)

def fit_predict(degree, n_train=60):
    xt = rng.random(n_train)
    yt = f_true(xt) + rng.normal(0, noise_sd, n_train)
    coef = np.polyfit(xt, yt, degree)                         # least squares = Gaussian MLE
    return np.polyval(coef, x_test)[0]

with warnings.catch_warnings():
    warnings.simplefilter("ignore")                          # high-degree polyfit is ill-conditioned (np.RankWarning was removed in numpy 2.0)
    for degree in [1, 3, 12]:
        preds = np.array([fit_predict(degree) for _ in range(2000)])  # 2000 datasets
        bias2 = (y_clean[0] - preds.mean()) ** 2
        var = preds.var()
        total = bias2 + var + noise_sd ** 2                   # decomposition
        print(f"degree={degree:>2}  bias^2={bias2:.3f}  var={var:.3f}"
              f"  +noise={noise_sd**2:.3f}  => total~{total:.3f}")
    # degree 1: high bias, low var (underfit) ; degree 12: low bias, high var (overfit)
```

Every block is the math made literal: MLE recovered two ways (grid search vs the closed form it must agree with), the categorical that an LM head emits and the cross-entropy MLE collapses into, Bayes with its base-rate twist, Monte Carlo error decaying like $1/\sqrt{N}$, and the bias-variance decomposition *measured* across resampled datasets -- watch bias fall and variance climb as the polynomial degree grows, exactly as part (h) predicts.

### Common misconceptions

- **"A probability density is a probability."** No -- a PDF value $p(x)$ can exceed 1 (a tight Gaussian peaks above 1). Only the *integral* of a density over an interval is a probability, and for a continuous variable $P(X = x) = 0$ for every single point. The mass lives in regions, not points.
- **"Correlation zero means independent."** Only for jointly Gaussian variables. In general, $\rho = 0$ rules out *linear* association only. $Y = X^2$ with $X \sim \mathcal{N}(0,1)$ has zero correlation and total dependence. Independence implies zero correlation; the reverse is false.
- **"MLE gives unbiased estimates."** Frequently not. The Gaussian-variance MLE divides by $N$ and underestimates the true variance (that's why the "sample variance" divides by $N-1$). MLE is *consistent* (correct as $N \to \infty$) and asymptotically efficient, but it is not unbiased in general -- and low total error, not unbiasedness, is what you actually want (part h).
- **"The prior in MAP is just a hack to avoid overfitting."** It is overfitting prevention, but it is not a hack -- it is exactly a probabilistic statement of belief, and the L2/L1 penalties everyone uses *are* Gaussian/Laplace log-priors (part f). Regularization isn't bolted onto the likelihood; MAP derives it.
- **"More Monte Carlo samples fix everything fast."** The error falls like $1/\sqrt{N}$, so cutting error in half needs **4x** the samples and a 10x accuracy gain needs **100x**. Monte Carlo is dimension-robust, not fast-converging; this is why variance-reduction tricks (control variates, importance sampling, the reparameterization trick) matter in practice.
- **"Maximizing likelihood and minimizing loss are different things."** They are the same thing with a sign flip. Negative log-likelihood *is* cross-entropy loss for a categorical model; least squares *is* Gaussian MLE. The loss function isn't chosen arbitrarily -- it falls out of a probabilistic model of the data.

### Papers

- Kolmogorov, A. N. -- *Grundbegriffe der Wahrscheinlichkeitsrechnung* (*Foundations of the Theory of Probability*) (1933). The measure-theoretic axioms. (Pre-arXiv canon -- no arXiv ID.)
- Fisher, R. A. -- *On the Mathematical Foundations of Theoretical Statistics*, Philosophical Transactions of the Royal Society A (1922). The formal theory of maximum likelihood and estimation. (Pre-arXiv canon.)
- Bayes, T. & Price, R. -- *An Essay towards Solving a Problem in the Doctrine of Chances*, Philosophical Transactions (1763). The original statement of the theorem. (Pre-arXiv canon.)
- Metropolis, N. & Ulam, S. -- *The Monte Carlo Method*, Journal of the American Statistical Association (1949). The naming and framing of Monte Carlo estimation. (Pre-arXiv canon.)
- Geman, S., Bienenstock, E. & Doursat, R. -- *Neural Networks and the Bias/Variance Dilemma*, Neural Computation (1992). The decomposition stated for neural networks. (Pre-arXiv canon.)
- Belkin, M., Hsu, D., Ma, S. & Mandal, S. -- *Reconciling modern machine-learning practice and the classical bias-variance trade-off* (2019), arXiv:1812.11118. Double descent -- where the classical picture breaks for over-parameterized models.

### Study materials

- **Book chapter** -- Goodfellow, Bengio & Courville, *Deep Learning*, Chapter 3 (*Probability and Information Theory*) -- the exact subset of probability a deep-learning practitioner needs, including MLE and the distributions above; pairs with *Mathematics for Machine Learning* (Deisenroth et al.), Chapters 6 and 8 (free at mml-book.github.io).
- **Video** -- 3Blue1Brown, *Bayes' theorem* and *Binomial distributions* (the visual intuition for conditioning and updating), plus StatQuest (Josh Starmer) for MLE and the bias-variance tradeoff explained from zero.
- **Blog** -- Jeremy Kun, *Probability Theory -- A Primer* (jeremykun.com), and Cosma Shalizi's lecture notes for the estimation/bias-variance treatment with rigor and clarity.
- **Visual / interactive** -- *Seeing Theory* (seeing-theory.brown.edu) -- a genuinely interactive visual course covering probability axioms, distributions, conditional probability, and estimation; the best single hands-on companion for this node.

### Read next (graph edges)

- **Maximum likelihood estimation** -> nodes 4.9 & 5.1 (the LM training objective *is* MLE -- the causal-LM loss is the negative log-likelihood of the corpus under the chain-rule factorization; this cashes the 1.3 -> 5.1 edge).
- **The categorical distribution** -> node 4.9 (the softmax output is a Categorical over the vocabulary; decoding in node 7.1 is sampling from it -- the 1.3 -> 4.9 edge).
- **Information theory** -> node 1.4 (negative log-likelihood = cross-entropy; entropy, KL divergence, and perplexity formalize "how surprised is the model" -- the natural next node).
- **The learning problem** -> node 2.1 (empirical vs expected risk, generalization, and the bias-variance decomposition as the formal frame for what "learning" means).
- **Optimization** -> node 1.5 (MLE gives the objective; SGD/Adam are how you actually maximize it, and minibatch gradients are unbiased Monte Carlo estimates of the full gradient).

---

## 1.4 Information Theory

> Probability (node 1.3) tells you how likely things are. Information theory tells you how *surprised* you should be when they happen -- and that single idea, surprise measured in bits, turns out to be the loss function every language model is trained on, the leash that keeps an aligned model close to its base, and the number you report when you say a model is "good." Entropy, cross-entropy, KL, mutual information, perplexity: five faces of one quantity.

### L1 -- Intuition (the 5-minute version)

Imagine a friend texts you the weather every morning. If you live somewhere it's sunny 99% of the time, "sunny" tells you almost nothing -- you already knew. But "snow" in July would be a genuine jolt of news. Information theory makes that gut feeling exact: **the rarer an outcome, the more information it carries when it actually happens.** Common things are cheap to say; surprising things are expensive.

**Entropy** is just the *average* surprise of a source. A fair coin is maximally uncertain -- you learn a full "bit" with each flip. A coin that always lands heads has zero entropy: nothing to learn, no surprise, you could skip the message entirely. Entropy is, very literally, the minimum number of yes/no questions you'd need on average to pin down the outcome, which is also the minimum number of bits to encode it. That's not a metaphor -- it's why ZIP files work, and it's the same math.

Now the part that matters for LLMs. Suppose you don't actually know the true weather odds -- you have a *belief* about them, and you encode your messages using that belief. If your belief is wrong, your messages are longer than they had to be. **Cross-entropy** is the cost you pay using your imperfect model instead of the truth, and **KL divergence** is the *extra* cost -- the pure penalty for being wrong, the gap between your model and reality. A language model is exactly this: it has a belief about which word comes next, and training squeezes that belief toward the truth by driving the extra cost down. **Perplexity** is just this same number dressed up in friendlier clothes -- "the model was as confused as if it were guessing uniformly among N words."

One-sentence takeaway: **information theory measures surprise in bits, and an LLM is trained by relentlessly minimizing how surprised it is by real text.**

### L2 -- The engineer's mental model

Five quantities, one ladder. Each builds on the last.

**Surprise (self-information).** The surprise of an outcome with probability $p$ is $-\log p$. Probability 1 -> surprise 0 (no news). Probability near 0 -> surprise blows up. Logarithm because surprises of independent events should *add*, while their probabilities *multiply* -- and $\log$ is the function that turns multiplication into addition. Pick the log base and you pick the unit: base 2 -> bits, base $e$ -> nats. ML uses nats internally (natural log is what autograd differentiates cleanly); humans quote bits.

**Entropy = average surprise.** $H(p) = \mathbb{E}_{x \sim p}[-\log p(x)]$. The expected surprise of a source under its *own* distribution. Maximized by the uniform distribution (max uncertainty), zero for a point mass (a sure thing).

**Cross-entropy = average surprise under the *wrong* code.** You believe $q$, the truth is $p$. The bits you actually spend are $H(p, q) = \mathbb{E}_{x \sim p}[-\log q(x)]$ -- you draw real data from $p$ but score it with your model $q$. This is the LLM training loss, full stop. The labels are the true next tokens (samples from $p$), and $-\log q(\text{token})$ is the per-token loss the model pays.

**KL = the tax for being wrong.** $D_{KL}(p \,\|\, q) = H(p,q) - H(p)$. Cross-entropy minus the irreducible entropy. It's $\ge 0$ always, and $= 0$ only when $q = p$. Since $H(p)$ doesn't depend on your model, **minimizing cross-entropy and minimizing KL to the truth are the same optimization** -- the data's entropy is just a constant offset you can't beat. This is the single most useful fact in the section.

**Mutual information = how much knowing one thing tells you about another.** $I(X;Y)$ is the KL between the joint distribution and the product of marginals -- a measure of how far two variables are from independent. It's the reduction in uncertainty about $X$ once you learn $Y$.

**Perplexity = cross-entropy, exponentiated.** $\text{PPL} = e^{H(p,q)}$ (using nats). If cross-entropy is 2.0 nats, perplexity is $e^{2.0} \approx 7.4$ -- "the model is as uncertain as if it were choosing uniformly among 7.4 equally-likely tokens at each step." Lower is better. It's not a new quantity; it's a readability transform on the loss.

The whole training story in one line: the loss curve you stare at *is* cross-entropy in nats, and $e^{\text{loss}}$ is the perplexity you'd put in a paper.

### L3 -- The mathematics

**Self-information.** For an outcome $x$ with probability $p(x)$, the information content is

$$I(x) = -\log p(x).$$

The axioms force this form (Shannon's): information must be (i) non-negative, (ii) zero for a certain event, (iii) monotonically decreasing in probability, and crucially (iv) *additive* for independent events -- $I(x, y) = I(x) + I(y)$ when $p(x,y) = p(x)p(y)$. Only $-\log$ satisfies additivity, because $\log(ab) = \log a + \log b$. The base sets the unit (2 -> bits, $e$ -> nats, 10 -> dits); it only rescales by a constant, $\log_b x = \ln x / \ln b$.

**Shannon entropy.** The expected self-information of a distribution $p$:

$$H(p) = -\sum_{x} p(x)\log p(x) = \mathbb{E}_{x\sim p}\!\left[-\log p(x)\right].$$

*Why this is the answer and not some other average.* Shannon's source coding theorem makes it operational: $H(p)$ (in bits) is the tight lower bound on the expected number of bits to losslessly encode i.i.d. samples from $p$. You cannot compress below it; you can get arbitrarily close. Entropy isn't a vibe -- it is a hard limit on compression. For a binary variable with $P(1) = \rho$, $H = -\rho\log\rho - (1-\rho)\log(1-\rho)$, peaking at $\rho = 0.5$ (one bit) and zero at $\rho \in \{0,1\}$. Entropy is maximized, at $\log |\mathcal{X}|$, by the uniform distribution -- the cleanest proof is Gibbs' inequality applied to $D_{KL}(p \,\|\, \text{uniform}) \ge 0$, which rearranges to $H(p) \le \log|\mathcal{X}|$ with equality iff $p$ is uniform. Maximum entropy = maximum ignorance.

**Cross-entropy.** Encode data drawn from $p$ using a code optimal for $q$:

$$H(p, q) = -\sum_x p(x)\log q(x) = \mathbb{E}_{x\sim p}\!\left[-\log q(x)\right].$$

It is *asymmetric* ($H(p,q) \ne H(q,p)$) and bounded below by $H(p)$, with equality iff $q = p$. The connection to maximum likelihood is exact and worth seeing: for a dataset $\{x_1,\dots,x_N\}$, the empirical distribution $\hat p$ puts mass $1/N$ on each sample, and

$$H(\hat p, q) = -\frac{1}{N}\sum_{i=1}^{N}\log q(x_i) = -\frac{1}{N}\log \prod_i q(x_i).$$

**Minimizing cross-entropy is identical to maximizing log-likelihood.** This is *why* next-token training uses cross-entropy -- it is MLE in disguise. For a language model, $q(x_i)$ is the model's probability of the true token at position $i$ given the prefix, so the loss is the mean negative log-probability the model assigned to the actual text (node 5.1, node 4.9).

**KL divergence (relative entropy).** The extra bits paid for using $q$ instead of $p$:

$$D_{KL}(p \,\|\, q) = \sum_x p(x)\log\frac{p(x)}{q(x)} = H(p,q) - H(p) = \mathbb{E}_{x\sim p}\!\left[\log\frac{p(x)}{q(x)}\right].$$

Two properties earn it its central role. **(1) Non-negativity (Gibbs' inequality):** $D_{KL}(p\|q) \ge 0$, with equality iff $p = q$. Proof in one line via Jensen on the concave $\log$: $-D_{KL}(p\|q) = \mathbb{E}_p[\log\frac{q}{p}] \le \log \mathbb{E}_p[\frac{q}{p}] = \log\sum_x q(x) = \log 1 = 0$. **(2) Asymmetry:** $D_{KL}(p\|q) \ne D_{KL}(q\|p)$ in general, so it is *not* a metric (no symmetry, no triangle inequality). The asymmetry is a feature, and it has a name in practice. The **forward** KL $D_{KL}(p\|q)$ is *mean-seeking / mass-covering* -- it punishes $q$ for assigning low probability where $p$ has mass (the $p(x)\log\frac{1}{q(x)}$ term explodes), so $q$ smears to cover all of $p$'s support; this is what MLE/cross-entropy minimizes. The **reverse** KL $D_{KL}(q\|p)$ is *mode-seeking / zero-forcing* -- $q$ would rather concentrate on one mode of $p$ than cover everything; this is the flavor that shows up in variational inference and in the RLHF penalty below.

**The RLHF connection.** RLHF (node 6.6) optimizes a reward while penalizing drift from the reference policy $\pi_{\text{ref}}$ with a KL term:

$$\max_{\pi_\theta}\ \mathbb{E}_{x\sim\pi_\theta}\!\left[r(x)\right] - \beta\, D_{KL}\!\left(\pi_\theta \,\|\, \pi_{\text{ref}}\right).$$

The KL is a leash: it lets the policy chase reward but pays a rising tax for straying from the sensible base model, which is what stops reward hacking and gibberish. DPO (node 6.8) is the same KL-regularized objective solved in closed form -- its loss is literally derived from setting the gradient of this constrained problem to zero, which is why DPO needs no separate reward model.

**Mutual information.** The KL between the joint and the product of marginals:

$$I(X;Y) = D_{KL}\!\left(p(x,y) \,\|\, p(x)p(y)\right) = \sum_{x,y} p(x,y)\log\frac{p(x,y)}{p(x)p(y)} = H(X) - H(X\mid Y).$$

Read the last form: it is the *reduction in uncertainty* about $X$ from observing $Y$. It is symmetric ($I(X;Y) = I(Y;X)$), non-negative (it's a KL), and zero iff $X \perp Y$. It underlies contrastive objectives like InfoNCE (CLIP, node 10.3) and information-bottleneck views of representation learning.

**Perplexity, and its exact relationship to cross-entropy.** Perplexity is the exponential of the cross-entropy:

$$\text{PPL}(p, q) = b^{\,H(p,q)} \quad\Longleftrightarrow\quad H(p,q) = \log_b \text{PPL}(p,q),$$

where $b$ matches the log base of $H$ (use $e$ with nats, $2$ with bits -- and **you must keep base and exponent consistent**, the single most common perplexity bug). For a held-out sequence of $N$ tokens with the model assigning conditional probability $q(x_i \mid x_{<i})$:

$$\text{PPL} = \exp\!\left(-\frac{1}{N}\sum_{i=1}^{N}\ln q(x_i\mid x_{<i})\right) = \left(\prod_{i=1}^{N} q(x_i\mid x_{<i})\right)^{-1/N}.$$

That second form is the punchline: **perplexity is the inverse geometric mean of the per-token probabilities the model assigned to the true text.** If the model is perfectly confident and correct, every $q = 1$, the product is 1, and $\text{PPL} = 1$. If it spreads probability uniformly over a vocabulary of $V$, perplexity is $V$ -- hence the "effective number of choices" reading. A perplexity of 20 means the model was, on average, as uncertain as if picking uniformly among 20 tokens at each step. This is the headline metric for base-model evaluation (node 5.8), and it is *exactly* $e^{\text{loss}}$ for the training loss reported in nats.

**One numerical-stability note that you cannot skip.** Computing $-\log q$ where $q$ comes from a softmax invites overflow/underflow, so the loss is never computed as `log(softmax(logits))`. Instead use the **log-sum-exp identity**: for logits $z$, the log-probability of class $k$ is

$$\log\text{softmax}(z)_k = z_k - \operatorname{logsumexp}(z) = z_k - \left(m + \log\sum_j e^{z_j - m}\right),\quad m = \max_j z_j.$$

Subtracting the max $m$ keeps every exponent $\le 0$ (no overflow) while leaving the result exactly invariant -- this is the same stability trick that lives inside the softmax (node 1.6) and inside every framework's `cross_entropy`. L5 implements it by hand.

### L4 -- The research view

- **Origin.** Claude Shannon's *A Mathematical Theory of Communication* (1948) invented the entire field in one paper -- entropy, channel capacity, source and channel coding -- to answer an engineering question about telephone lines. Cross-entropy and KL as we use them trace to Kullback & Leibler (1951). The word "bit" itself was coined in Shannon's paper (credited to John Tukey). None of this was built for ML; it was built for compression and transmission, and we inherited it because *modeling a distribution well and compressing it well are the same problem*.
- **Compression as the through-line.** Shannon's source coding theorem ($H$ is the compression floor) is why "a language model is a compressor" is not a slogan but a theorem: a model achieving cross-entropy $H(p,q)$ nats/token gives a code at that rate via arithmetic coding. The Hutter Prize and the "intelligence as compression" thesis ride on exactly this equivalence, and it's why next-token loss is a clean, comparable currency across models.
- **Why cross-entropy beat squared error for classification.** Early nets used MSE on softmax outputs and trained slowly because the gradient vanishes when the output saturates. Cross-entropy's gradient through softmax is the clean $\hat p - y$ (predicted minus target) -- no saturation term -- which is why it became the default classification and language-modeling loss (node 5.1). The LM objective (node 4.9) is token-level cross-entropy and nothing more exotic.
- **KL everywhere in modern LLMs.** The KL penalty is the load-bearing regularizer of RLHF (node 6.6) -- without it PPO walks the policy off a cliff into reward-hacked nonsense. DPO (node 6.8) reparameterizes that *same* KL-constrained objective into a supervised loss, and the IPO/KTO/SimPO family (node 6.8) are variations on how the KL/preference tradeoff is framed. Label smoothing, variational autoencoders (node 10.5), and the ELBO are all KL terms in disguise. The forward-vs-reverse-KL distinction directly explains a practical difference: cross-entropy training (forward KL) makes models hedge and cover, while reverse-KL-flavored alignment can make them sharpen onto preferred modes.
- **Mutual information's comeback.** MI fell out of fashion as hard to estimate in high dimensions, then returned through contrastive learning: InfoNCE (van den Oord et al.) is a tractable lower bound on MI and is the engine behind CLIP (node 10.3) and most self-supervised representation learning (node 10.1). The information bottleneck principle (Tishby) frames a whole network as trading off $I(\text{input};\text{representation})$ against $I(\text{representation};\text{label})$.
- **Perplexity's reign and its limits.** Perplexity was *the* LM metric for decades and remains the cleanest base-model signal (node 5.8) -- but it is only comparable across models that share a tokenizer (it is per-token, and tokenizers cut text into different numbers of pieces), and it measures fit to a corpus, not helpfulness or correctness. That gap is exactly why post-training moved to preference-based and task-based evals (node 6.6, node 6.11). Bits-per-byte / bits-per-character are the tokenizer-independent fixes.

### L5 -- Implementation (from scratch, no black boxes)

```python
import numpy as np

# ----- the atoms: entropy, cross-entropy, KL (discrete distributions) -----

def entropy(p, base=np.e):
    """H(p) = -sum p log p. Average surprise of a source under itself."""
    p = np.asarray(p, dtype=float)
    nz = p > 0                                   # 0 log 0 := 0 (limit)
    return -np.sum(p[nz] * np.log(p[nz])) / np.log(base)

def cross_entropy(p, q, base=np.e):
    """H(p, q) = -sum p log q. Cost of coding p-data with model q."""
    p, q = np.asarray(p, float), np.asarray(q, float)
    nz = p > 0
    return -np.sum(p[nz] * np.log(q[nz])) / np.log(base)

def kl_divergence(p, q, base=np.e):
    """D_KL(p || q) = sum p log(p/q) = H(p,q) - H(p). The extra-bits tax."""
    p, q = np.asarray(p, float), np.asarray(q, float)
    nz = p > 0
    return np.sum(p[nz] * np.log(p[nz] / q[nz])) / np.log(base)

p = np.array([0.5, 0.25, 0.125, 0.125])          # a tidy distribution: H = 1.75 bits
q = np.array([0.25, 0.25, 0.25, 0.25])           # uniform belief
print("H(p)      =", round(entropy(p, base=2), 4), "bits")           # 1.75
print("H(p,q)    =", round(cross_entropy(p, q, base=2), 4), "bits")  # 2.0
print("D_KL(p|q) =", round(kl_divergence(p, q, base=2), 4), "bits")  # 0.25
# identity check: H(p,q) == H(p) + D_KL(p||q)
assert np.isclose(cross_entropy(p, q), entropy(p) + kl_divergence(p, q))

# asymmetry: KL is NOT symmetric. The pair above is a coincidence where
# forward and reverse KL come out exactly equal (0.25 each), so it cannot
# show asymmetry -- use a clearly-skewed p to make the gap obvious.
ps = np.array([0.7, 0.1, 0.1, 0.1])              # skewed truth
qs = np.array([0.25, 0.25, 0.25, 0.25])          # uniform belief
print("D_KL(ps|qs) =", round(kl_divergence(ps, qs, base=2), 4), "bits")  # 0.6432  (forward)
print("D_KL(qs|ps) =", round(kl_divergence(qs, ps, base=2), 4), "bits")  # 0.6201  (reverse)
assert not np.isclose(kl_divergence(ps, qs), kl_divergence(qs, ps))      # genuinely asymmetric

# ----- mutual information from a joint table -----

def mutual_information(joint, base=np.e):
    """I(X;Y) = D_KL( p(x,y) || p(x)p(y) ). Zero iff independent."""
    joint = np.asarray(joint, float)
    px = joint.sum(axis=1, keepdims=True)        # marginal over Y
    py = joint.sum(axis=0, keepdims=True)        # marginal over X
    indep = px * py                              # the independent baseline
    nz = joint > 0
    return np.sum(joint[nz] * np.log(joint[nz] / indep[nz])) / np.log(base)

corr = np.array([[0.4, 0.1], [0.1, 0.4]])        # X and Y agree -> dependent
indep = np.array([[0.25, 0.25], [0.25, 0.25]])   # X, Y independent
print("I(correlated) =", round(mutual_information(corr, base=2), 4))  # > 0
print("I(independent)=", round(mutual_information(indep, base=2), 4)) # ~0

# ----- the LLM path: stable cross-entropy from raw logits, + perplexity -----

def log_softmax(logits):
    """log-sum-exp trick: subtract the max so every exponent is <= 0. No overflow."""
    m = logits.max(axis=-1, keepdims=True)
    shifted = logits - m
    lse = np.log(np.exp(shifted).sum(axis=-1, keepdims=True))   # = log sum exp(z - m)
    return shifted - lse                                        # log softmax, exactly

def lm_cross_entropy(logits, targets):
    """Mean negative log-prob the model gave the TRUE next token. The training loss."""
    logp = log_softmax(logits)                   # (N, vocab)
    n = logits.shape[0]
    chosen = logp[np.arange(n), targets]         # pick true-token log-prob per position
    return -chosen.mean()                        # nats/token

def perplexity(logits, targets):
    """PPL = exp(cross_entropy). The inverse geometric mean of true-token probs."""
    return np.exp(lm_cross_entropy(logits, targets))

rng = np.random.default_rng(0)
N, V = 6, 10                                      # 6 positions, vocab of 10
logits = rng.normal(size=(N, V)) * 2.0
targets = rng.integers(0, V, size=N)             # the "true" next tokens

ce = lm_cross_entropy(logits, targets)
print("\ncross-entropy =", round(ce, 4), "nats/token")
print("perplexity    =", round(perplexity(logits, targets), 4))
print("uniform PPL    =", V, "(a model that learned nothing)")   # ceiling = vocab size

# a perfect model: put all mass on the true token -> loss 0, perplexity 1
perfect = np.full((N, V), -1e9)
perfect[np.arange(N), targets] = 1e9
print("perfect PPL    =", round(perplexity(perfect, targets), 4))  # 1.0
```

Every quantity is built from `-log p` and an expectation -- entropy averages under $p$, cross-entropy swaps in $q$ inside the log, KL is their difference, MI is a KL against the independent baseline, and perplexity is just `exp(cross_entropy)`. The `log_softmax` is the only subtle part, and it is the exact identity a framework's `cross_entropy` uses under the hood: shift by the max, then log-sum-exp, so you never exponentiate a large positive number. Note the two anchors the prints confirm -- a model that learned nothing hits perplexity = vocab size, a perfect model hits perplexity = 1.

### Common misconceptions

- **"Entropy is disorder / messiness."** That's a loose thermodynamic analogy that misleads in ML. Shannon entropy is precisely *expected surprise* = the compression floor in bits. A distribution isn't "messy," it's *uncertain*, and entropy quantifies exactly how much.
- **"Cross-entropy and KL divergence are different losses you'd choose between."** They differ only by $H(p)$, the data's own entropy, which is **constant in your model parameters**. Minimizing cross-entropy *is* minimizing KL to the data distribution -- same gradients, same optimum. You're never choosing between them in training.
- **"KL divergence is a distance."** It is not a metric: $D_{KL}(p\|q) \ne D_{KL}(q\|p)$ and it violates the triangle inequality. The asymmetry is meaningful -- forward KL covers all the mass (the cross-entropy/MLE behavior), reverse KL chases a single mode (the variational/alignment behavior). Treating it as symmetric will burn you when reasoning about RLHF and DPO.
- **"Lower perplexity always means a better model."** Only within the *same tokenizer*. Perplexity is per-token; a tokenizer that splits text into more pieces inflates the token count and changes the number, so cross-model perplexity comparisons are meaningless unless the vocabulary matches. Use bits-per-byte for tokenizer-independent comparison. And perplexity measures corpus fit, not truthfulness or helpfulness.
- **"Perplexity and cross-entropy are loosely related."** They are *exactly* related: $\text{PPL} = e^{H}$ when $H$ is in nats (or $2^H$ in bits). It is a deterministic one-to-one transform, not an approximation -- which is why people quote either interchangeably, just mind the base.
- **"Information is measured in bits, period."** Bits are base-2; ML computes in **nats** (base $e$) because natural log differentiates cleanly. They differ by the constant factor $\ln 2 \approx 0.693$. A loss of 2.0 nats is $2.0/\ln 2 \approx 2.89$ bits -- same information, different ruler.

### Papers

- Shannon, C. E. -- *A Mathematical Theory of Communication* (1948), *Bell System Technical Journal* 27 -- the founding paper; entropy, source coding, channel capacity. (Predates arXiv -- no arXiv ID.)
- Kullback, S. & Leibler, R. A. -- *On Information and Sufficiency* (1951), *Annals of Mathematical Statistics* 22(1) -- introduces what is now KL divergence. (Predates arXiv.)
- Cover, T. M. & Thomas, J. A. -- *Elements of Information Theory* (2nd ed., 2006), Wiley -- the standard reference textbook for everything in this node. (Book, not arXiv.)
- van den Oord, A., Li, Y. & Vinyals, O. -- *Representation Learning with Contrastive Predictive Coding* (2018), arXiv:1807.03748 -- InfoNCE as a tractable mutual-information bound; the bridge from MI to modern contrastive learning (node 10.3).
- Rafailov, R. et al. -- *Direct Preference Optimization: Your Language Model is Secretly a Reward Model* (2023), arXiv:2305.18290 -- shows the KL-regularized RLHF objective has a closed-form solution; the cleanest worked example of KL doing load-bearing work in LLMs (node 6.8).

### Study materials

- **Book chapter** -- Goodfellow, Bengio & Courville, *Deep Learning*, Section 3.13 ("Information Theory") -- the ML-facing treatment of entropy, cross-entropy, and KL in a few tight pages; pair with Cover & Thomas Ch. 2 for the full rigor.
- **Video** -- 3Blue1Brown, *"Solving Wordle using information theory"* -- the sharpest single explainer of entropy and bits, built from scratch around a concrete, addictive example with no prerequisites.
- **Blog** -- Christopher Olah, *Visual Information Theory* (colah.github.io) -- the canonical visual intro to entropy, cross-entropy, and KL, with the picture that makes cross-entropy's asymmetry finally click.
- **Visual / interactive** -- *Seeing Theory* (seeing-theory.brown.edu) for probability-into-information visual intuition, and Aurélien Géron's short video *"A Short Introduction to Entropy, Cross-Entropy and KL-Divergence"* for a tight 10-minute animated derivation tying all three together.

### Read next (graph edges)

- **Probability & statistics** -> node 1.3 (the foundation -- distributions, expectation, and MLE; information theory is built on top of expectations over distributions, and cross-entropy *is* MLE).
- **Cross-entropy** -> the training loss (node 5.1) and the LM objective (node 4.9) (next-token cross-entropy is the pretraining loss; this cashes the 1.4 -> 5.1 and 1.4 -> 4.9 edges).
- **KL divergence** -> the RLHF KL penalty (node 6.6) and DPO (node 6.8) (the leash that keeps an aligned policy near its base model, and the objective DPO solves in closed form; the 1.4 -> 6.6 and 1.4 -> 6.8 edges).
- **Perplexity** -> base-model evaluation (node 5.8) (perplexity = $e^{\text{cross-entropy}}$ is the headline base-model metric; the 1.4 -> 5.8 edge).
- **Numerics & floating point** -> node 1.6 (the log-sum-exp / softmax stability trick used to compute cross-entropy without overflow).

*Node 1.4 (Information Theory) status: complete -- written to the AI Atlas depth standard. -- DataMaster*

---

## 1.5 Optimization

> Training a neural net is one thing: find the weights that make the loss small. Optimization is the *how* -- and every modern LLM is trained by one specific descendant of gradient descent (AdamW) with a learning-rate schedule (warmup -> cosine decay) that is now so standard it is almost never questioned. This node builds the whole stack, from "roll downhill" to *why* Adam's two moving averages and that warmup ramp exist.

### L1 -- Intuition (the 5-minute version)

A model has millions or billions of dials (its weights). For any setting of the dials, you can measure how wrong the model is on your data -- that single number is the **loss**. Training is just turning the dials to make the loss as small as you can. Optimization is the recipe for *which way to turn them, and how far*.

The core trick is **gradient descent**, and the right picture is fog on a mountain. You are standing on a hillside (the loss landscape) in thick fog -- you cannot see the valley, but you *can* feel which direction is steepest downhill under your feet. So you take a small step that way, feel again, step again. Repeat thousands of times and you walk yourself down into a valley. The "feel the slope" part is the **gradient** (node 1.2 -- calculus gives you the slope in every direction at once); the "small step" part is the **learning rate** (too big and you leap over the valley or fly off the mountain; too small and you crawl).

Two complications turn this simple idea into the real thing. First, you have *way* too much data to feel the slope using all of it on every step -- so you estimate the slope from a small random handful of examples (a **mini-batch**) and accept that your sense of "downhill" is now noisy. That noisy version is **stochastic gradient descent (SGD)**, and it is what actually trains every large model. Second, plain steps are dumb: they stall on flat stretches, rattle back and forth across narrow ravines, and treat every dial the same. The fixes -- **momentum** (build up speed in a consistent direction, like a ball rolling), **adaptive rates** (give each dial its own step size based on its history), and **schedules** (start cautious, speed up, then slow down to settle) -- are the entire story of how the field got from "roll downhill" to **Adam**, the optimizer behind essentially every LLM.

One sentence to keep: **optimization is walking downhill on the loss landscape using a noisy estimate of the slope, and every famous optimizer is just a smarter rule for choosing the step.**

### L2 -- The engineer's mental model

You are minimizing a loss $L(\theta)$ over parameters $\theta$. The gradient $\nabla L(\theta)$ points in the direction of *steepest increase*, so you step the opposite way. That is the one equation everything else decorates:

$$\theta \leftarrow \theta - \eta\,\nabla L(\theta)$$

with $\eta$ the learning rate. Now the working mental models, in the order they fix real problems.

**Batch vs stochastic vs mini-batch.** Computing $\nabla L$ over the *full* dataset (batch GD) is correct but unaffordable -- one step per pass over billions of tokens. Computing it from a *single* example (pure SGD) is cheap but wildly noisy. The practical answer is **mini-batch SGD**: estimate the gradient from $B$ random examples. The estimate is unbiased, its noise shrinks like $1/\sqrt{B}$, and $B$ becomes a knob -- bigger batch, smoother steps and better hardware utilization; smaller batch, noisier steps that (sometimes helpfully) jiggle you out of bad spots.

**The landscape is not a bowl.** For a linear model the loss is convex -- one valley, roll in and you are done. For a deep net it is **non-convex**: many valleys, long flat plateaus, and -- the real enemy in high dimensions -- **saddle points**, where the surface goes up in some directions and down in others, so the gradient is near zero and naive descent stalls without being anywhere good. The reassuring empirical fact: in the millions-of-dimensions regime, *most* low-loss valleys turn out to be about equally good, and bad sharp local minima are rare. The thing that actually slows you is saddles and plateaus, not getting trapped in a uniquely terrible pit.

**Momentum: don't recompute direction from scratch each step.** Keep a running average of recent gradients (a velocity) and step along *that*. On a long consistent slope you accelerate; across a narrow ravine the side-to-side components cancel and the down-the-valley component survives. It is the single cheapest upgrade to SGD.

**Adaptive methods: per-parameter step sizes.** Some dials see large, frequent gradients; others see tiny, rare ones. A single global $\eta$ serves neither. **AdaGrad / RMSProp / Adam** track each parameter's gradient history and shrink the step for dials that have been moving a lot, enlarge it for dials that have been quiet. **Adam** = momentum (a running mean of the gradient) + RMSProp (a running mean of the gradient's *square*), and it is the default for transformers. **AdamW** is Adam with weight decay done correctly (decay the weights directly instead of bolting an L2 term onto the gradient) -- it is what actually trains modern LLMs.

**Schedules: change $\eta$ over training.** The learning rate is not a constant you set once. Real recipes **warm up** (ramp $\eta$ from ~0 over the first few hundred-to-thousand steps so the freshly-initialized model and Adam's empty statistics don't explode), then **decay** (cosine or linear down toward ~0 so the model settles into the valley instead of bouncing around its rim). Warmup -> cosine decay is the canonical LLM schedule.

Second-order methods (Newton, L-BFGS) use *curvature* (the Hessian), not just the slope, and converge in far fewer steps -- but the Hessian is $N \times N$ for $N$ parameters, hopelessly large for a billion-parameter model. **Awareness level only:** you will not train an LLM with Newton's method; you should know that Adam is, in spirit, a cheap diagonal approximation to using curvature.

```mermaid
flowchart TD
    GD["Gradient descent<br/>θ ← θ − η∇L"] --> SGD["Mini-batch SGD<br/>noisy ∇L from B samples"]
    SGD --> MOM["+ Momentum<br/>running mean of ∇L"]
    SGD --> ADA["+ Adaptive rate<br/>per-param step size"]
    MOM --> NAG["Nesterov<br/>look-ahead momentum"]
    ADA --> ADAG["AdaGrad<br/>sum of squared grads"]
    ADAG --> RMS["RMSProp<br/>decaying avg of squares"]
    MOM --> ADAM["Adam<br/>momentum + RMSProp"]
    RMS --> ADAM
    ADAM --> ADAMW["AdamW<br/>decoupled weight decay<br/>(the LLM default)"]
```

### L3 -- The mathematics

Setup: minimize $L(\theta)$, $\theta \in \mathbb{R}^N$. At step $t$ we have a gradient $g_t = \nabla_\theta L(\theta_t)$, in practice estimated on a mini-batch.

**(a) Why we step along $-\nabla L$, precisely.** Take the first-order Taylor expansion of the loss around the current point for a small step $\Delta\theta$:

$$L(\theta + \Delta\theta) \approx L(\theta) + \nabla L(\theta)^\top \Delta\theta.$$

To decrease the loss most per unit of step length, minimize $\nabla L^\top \Delta\theta$ subject to $\|\Delta\theta\| = \epsilon$. By Cauchy-Schwarz that inner product is minimized when $\Delta\theta \propto -\nabla L$. So the negative gradient is not a guess -- it is *provably* the steepest-descent direction for the Euclidean norm. The learning rate $\eta$ sets $\epsilon$. This also exposes the catch: the linear approximation is only trustworthy in a small neighborhood, which is exactly why $\eta$ must be small and why curvature (second-order terms) eventually matters.

**(b) Mini-batch SGD and why the noise is benign.** With a batch $\mathcal{B}$ of size $B$ drawn uniformly, the estimator

$$\hat{g}_t = \frac{1}{B}\sum_{i \in \mathcal{B}} \nabla_\theta \ell(\theta_t; x_i)$$

is unbiased, $\mathbb{E}[\hat{g}_t] = \nabla L(\theta_t)$, and its variance scales as $\propto 1/B$. So the gradient's *signal-to-noise* improves like $\sqrt{B}$ -- doubling the batch only cuts the noise by $\sqrt{2}$, which is why returns to ever-larger batches diminish. SGD's convergence to a stationary point requires the classic Robbins-Monro conditions on the step sizes, $\sum_t \eta_t = \infty$ and $\sum_t \eta_t^2 < \infty$ -- the first says you can travel arbitrarily far, the second says the noise must eventually be damped. (Real LLM schedules don't literally satisfy these; they approximate the intent with decay.)

**(c) Convexity, saddles, and where high dimensions help.** $L$ is convex if $L(\lambda a + (1-\lambda)b) \le \lambda L(a) + (1-\lambda)L(b)$; equivalently its Hessian $H = \nabla^2 L \succeq 0$ everywhere. Convex means every local minimum is global -- the easy world, and the world deep nets are *not* in. At a critical point ($\nabla L = 0$), the eigenvalues of $H$ classify it: all positive -> local min, all negative -> local max, **mixed signs -> saddle point**. The key high-dimensional fact (Dauphin et al., 2014): for a random critical point in $N$ dimensions, having *all* $N$ eigenvalues positive becomes exponentially unlikely as $N$ grows, so critical points are overwhelmingly **saddles**, not minima. This is why the practical obstacle in deep learning is saddles and plateaus -- regions of tiny gradient that stall SGD -- rather than the textbook fear of getting stuck in a bad local minimum.

**(d) Momentum and Nesterov.** Classical (heavy-ball) momentum maintains a velocity $v_t$:

$$v_t = \beta v_{t-1} + g_t, \qquad \theta_{t+1} = \theta_t - \eta\,v_t.$$

The velocity is a decaying sum of past gradients, $v_t = \sum_{k=0}^{t} \beta^{t-k} g_k$, so consistent directions accumulate (geometric series sums to a $1/(1-\beta)$ amplification) while oscillating ones cancel. **Nesterov accelerated gradient (NAG)** evaluates the gradient at the *look-ahead* point $\theta_t - \eta\beta v_{t-1}$ -- where momentum is about to carry you -- rather than where you currently stand:

$$v_t = \beta v_{t-1} + \nabla L(\theta_t - \eta\beta v_{t-1}), \qquad \theta_{t+1} = \theta_t - \eta v_t.$$

That tiny re-ordering -- correct course *after* the momentum step, not before -- gives a measurably better convergence rate on convex problems ($O(1/t^2)$ vs $O(1/t)$ for smooth convex $L$) and damps overshoot in practice.

**(e) The adaptive family.** All three keep a per-coordinate scale built from squared gradients.

*AdaGrad* accumulates the full history, $G_t = \sum_{k=1}^{t} g_k^2$ (elementwise), and steps

$$\theta_{t+1} = \theta_t - \frac{\eta}{\sqrt{G_t} + \epsilon}\odot g_t.$$

Rarely-updated parameters get large effective steps; busy ones get small steps -- great for sparse features. Its fatal flaw: $G_t$ only grows, so the effective rate decays monotonically to zero and learning grinds to a halt in long runs.

*RMSProp* fixes that by replacing the ever-growing sum with an exponentially decaying average, so old gradients fade:

$$E[g^2]_t = \rho\,E[g^2]_{t-1} + (1-\rho)\,g_t^2, \qquad \theta_{t+1} = \theta_t - \frac{\eta}{\sqrt{E[g^2]_t} + \epsilon}\odot g_t.$$

The denominator now tracks the *recent* gradient magnitude, so the step size stabilizes instead of vanishing.

*Adam* = momentum on the gradient (first moment $m_t$) **and** RMSProp on its square (second moment $v_t$):

$$m_t = \beta_1 m_{t-1} + (1-\beta_1)g_t, \qquad v_t = \beta_2 v_{t-1} + (1-\beta_2)g_t^2.$$

Both are initialized at zero, so early in training they are biased *toward* zero. The **bias correction** is the part most explanations skip and the reason Adam works out of the box -- divide out the initialization bias exactly:

$$\hat{m}_t = \frac{m_t}{1 - \beta_1^{\,t}}, \qquad \hat{v}_t = \frac{v_t}{1 - \beta_2^{\,t}}, \qquad \theta_{t+1} = \theta_t - \eta\,\frac{\hat{m}_t}{\sqrt{\hat{v}_t} + \epsilon}.$$

Why the correction is exact: with $m_0 = 0$, unrolling gives $m_t = (1-\beta_1)\sum_{k=1}^t \beta_1^{t-k} g_k$, and if the $g_k$ were stationary with mean $g$, then $\mathbb{E}[m_t] = g\,(1 - \beta_1^t)$ -- so dividing by $(1 - \beta_1^t)$ restores an unbiased estimate. Defaults $\beta_1 = 0.9,\ \beta_2 = 0.999,\ \epsilon = 10^{-8}$ are near-universal. Read the update as "momentum direction, rescaled per-coordinate by recent gradient magnitude" -- a cheap diagonal stand-in for the curvature a second-order method would compute exactly.

**(f) Adam vs AdamW -- the decoupling that matters.** L2 regularization adds $\frac{\lambda}{2}\|\theta\|^2$ to the loss, which contributes $\lambda\theta$ to the gradient. In plain SGD that is *identical* to weight decay. In Adam it is **not**: the $\lambda\theta$ term gets divided by $\sqrt{\hat v_t}$ along with everything else, so parameters with large gradient history get *less* decay -- a coupling nobody wants. **AdamW** (Loshchilov & Hutter) decouples them, applying decay straight to the weights outside the adaptive rescaling:

$$\theta_{t+1} = \theta_t - \eta\left(\frac{\hat{m}_t}{\sqrt{\hat{v}_t} + \epsilon} + \lambda\,\theta_t\right).$$

This single fix measurably improves generalization and is *the* reason AdamW, not Adam, is the LLM default.

**(g) Learning-rate schedules.** $\eta$ becomes $\eta_t$. **Warmup**: ramp linearly from $0$ to the peak $\eta_{\max}$ over the first $T_w$ steps, $\eta_t = \eta_{\max}\cdot t/T_w$. The reason is concrete -- at $t=1$ Adam's second moment $\hat v_t$ is estimated from a *single* noisy batch, so its variance is enormous and the update can be huge in the wrong direction; warmup buys time for $\hat v_t$ to become a stable estimate before steps get large. (This is the mechanism behind the warmup <-> pre-norm/post-norm connection in node 4.7: post-norm transformers are so warmup-sensitive that early large steps destabilize them, while pre-norm tames the gradient scale and relaxes the requirement.) **Cosine decay**: after warmup, anneal smoothly to a floor,

$$\eta_t = \eta_{\min} + \tfrac{1}{2}(\eta_{\max} - \eta_{\min})\left(1 + \cos\!\left(\pi\,\frac{t - T_w}{T - T_w}\right)\right),$$

which spends a long time near the peak (fast progress) then eases gently into the minimum (fine settling). **Linear decay** is the simpler straight-line ramp-down; both beat a constant rate, and cosine is the prevailing LLM choice.

**(h) Second-order methods (awareness).** Newton's method uses the full curvature, stepping $\theta_{t+1} = \theta_t - H^{-1} g_t$, which converges quadratically near a minimum -- but $H$ is $N \times N$ and $H^{-1}$ is $O(N^3)$, impossible at LLM scale. **L-BFGS** approximates $H^{-1}$ from a short history of gradient/step pairs (limited memory), and is excellent for smooth, full-batch, smaller problems -- but it assumes a consistent (low-noise) gradient, which mini-batch training violates, so it is rarely used for deep nets. The takeaway is the framing: Adam's $1/\sqrt{\hat v_t}$ is a crude diagonal proxy for the curvature these methods compute properly.

### L4 -- The research view

**The lineage.** Gradient descent is Cauchy (1847). Stochastic approximation is Robbins-Monro (1951). Momentum is Polyak's heavy ball (1964); Nesterov's accelerated method (1983) gave it an optimal convergence rate for smooth convex problems. The adaptive era is recent and fast: AdaGrad (Duchi et al., 2011) -> RMSProp (Hinton, famously introduced only in a 2012 Coursera lecture slide, never formally published) -> **Adam** (Kingma & Ba, 2014), which fused the two and became the most-cited optimizer in deep learning. **AdamW** (Loshchilov & Hutter, 2017/2019) corrected Adam's weight-decay coupling and is now the production default.

**Where it lands in modern LLMs.** Essentially every large language model -- GPT, Llama, Mistral, Qwen, Gemma -- is trained with **AdamW** under a **warmup -> cosine-decay** schedule, with $\beta_1 \approx 0.9$, $\beta_2 \approx 0.95$ (LLM pretraining commonly drops $\beta_2$ from Adam's 0.999 to 0.95 because long-horizon, non-stationary gradients want a shorter second-moment memory), gradient clipping to a fixed global norm (node 3.7), and weight decay around 0.1. This recipe is so entrenched it is rarely ablated.

**The memory cost is load-bearing.** Adam/AdamW store *two* extra full-precision values per parameter -- the first and second moments $m_t, v_t$. For an $N$-parameter model in mixed precision the optimizer state alone is on the order of $8N$ bytes (two fp32 moments), often *more* than the model weights themselves. This is precisely why the training-memory accounting in node 4.10 separates weights / gradients / optimizer states, and why memory-saving optimizers exist: **Adafactor** (Shazeer & Stern, 2018) factorizes the second moment to cut its memory, and **8-bit Adam** (Dettmers et al., 2021) quantizes the optimizer states. The choice of optimizer is, at scale, partly a *memory* decision -- the direct edge into node 4.10.

**Active frontiers (verify live -- this corner moves).** Adam's dominance is finally being challenged. **Lion** (Chen et al., 2023, EvoLved Sign Momentum) uses only the sign of an interpolated momentum, keeping a single state instead of two -- competitive at large scale with half the optimizer memory. **Sophia** (Liu et al., 2023) is a light second-order method using a cheap diagonal Hessian estimate, reporting ~2x fewer steps on LLM pretraining. **Muon** (2024-2025) and **Shampoo**-style matrix/structure-aware preconditioners are the current research interest for faster large-model training. Whether any dethrones AdamW in production is open; treat specific claims as dated.

**Tradeoffs, compressed.** SGD+momentum -- cheapest memory, often best final generalization on vision CNNs, but slow and LR-finicky on transformers. Adam/AdamW -- robust, fast to converge, the LLM default, at the cost of 2x optimizer-state memory. Adafactor / 8-bit Adam -- trade a little stability/precision for large memory savings at scale. Second-order (Newton/L-BFGS) -- few steps but infeasible memory and noise-intolerant; awareness only.

### L5 -- Implementation (from scratch, no black boxes)

Three things, all runnable, all NumPy so every step is visible: (1) plain GD vs momentum vs Adam vs AdamW on a hard 2-D surface so you can *see* the difference; (2) Adam written out with bias correction, and AdamW with decoupled decay; (3) the warmup -> cosine schedule plotted as numbers.

```python
import numpy as np

# ---------------------------------------------------------------
# A hard test surface: the Rosenbrock function. Curved valley, ill-conditioned --
# exactly the ravine where plain GD crawls and momentum/Adam shine.
# minimum at (1, 1), value 0.
# ---------------------------------------------------------------
def rosenbrock(p):
    x, y = p
    return (1 - x) ** 2 + 100 * (y - x ** 2) ** 2

def grad_rosenbrock(p):                         # exact gradient (no autodiff black box)
    x, y = p
    dx = -2 * (1 - x) - 400 * x * (y - x ** 2)
    dy = 200 * (y - x ** 2)
    return np.array([dx, dy])


def vanilla_gd(grad, theta, lr, steps):
    for _ in range(steps):
        theta = theta - lr * grad(theta)
    return theta


def momentum_gd(grad, theta, lr, steps, beta=0.9):
    v = np.zeros_like(theta)
    for _ in range(steps):
        v = beta * v + grad(theta)              # velocity = decaying sum of grads
        theta = theta - lr * v
    return theta


def adam(grad, theta, lr, steps, b1=0.9, b2=0.999, eps=1e-8):
    m = np.zeros_like(theta)                    # 1st moment (momentum)
    v = np.zeros_like(theta)                    # 2nd moment (RMSProp)
    for t in range(1, steps + 1):
        g = grad(theta)
        m = b1 * m + (1 - b1) * g
        v = b2 * v + (1 - b2) * g ** 2
        m_hat = m / (1 - b1 ** t)               # bias correction -- the part that matters
        v_hat = v / (1 - b2 ** t)
        theta = theta - lr * m_hat / (np.sqrt(v_hat) + eps)
    return theta


def adamw(grad, theta, lr, steps, b1=0.9, b2=0.999, eps=1e-8, wd=0.01):
    m = np.zeros_like(theta)
    v = np.zeros_like(theta)
    for t in range(1, steps + 1):
        g = grad(theta)
        m = b1 * m + (1 - b1) * g
        v = b2 * v + (1 - b2) * g ** 2
        m_hat = m / (1 - b1 ** t)
        v_hat = v / (1 - b2 ** t)
        # decoupled decay: applied to theta directly, NOT folded into g
        theta = theta - lr * (m_hat / (np.sqrt(v_hat) + eps) + wd * theta)
    return theta


# ---------------------------------------------------------------
# The canonical LLM schedule: linear warmup -> cosine decay.
# ---------------------------------------------------------------
def lr_schedule(step, peak=3e-4, warmup=100, total=1000, floor=0.0):
    if step < warmup:                                   # ramp 0 -> peak
        return peak * step / warmup
    progress = (step - warmup) / (total - warmup)       # 0 -> 1 after warmup
    return floor + 0.5 * (peak - floor) * (1 + np.cos(np.pi * progress))


if __name__ == "__main__":
    start = np.array([-1.2, 1.0])               # classic hard Rosenbrock start
    print("start loss:", round(rosenbrock(start), 4))

    # same step count; each optimizer at a sensible LR for its dynamics.
    # Adam/AdamW need a larger LR than GD/momentum to exploit per-coord rescaling.
    gd  = vanilla_gd(grad_rosenbrock,  start.copy(), lr=2e-3, steps=5000)
    mom = momentum_gd(grad_rosenbrock, start.copy(), lr=2e-3, steps=5000)
    adm = adam(grad_rosenbrock,        start.copy(), lr=1e-2, steps=5000)
    admw = adamw(grad_rosenbrock,      start.copy(), lr=1e-2, steps=5000, wd=1e-4)

    for name, th in [("GD", gd), ("Momentum", mom), ("Adam", adm), ("AdamW", admw)]:
        print(f"{name:9s} -> theta={np.round(th, 4)}  loss={rosenbrock(th):.3e}")

    # the schedule as raw numbers: see the ramp up then the cosine down
    for s in [0, 50, 100, 300, 600, 1000]:
        print(f"step {s:4d}  lr={lr_schedule(s):.6e}")
```

Running it, every method makes real progress down the curved Rosenbrock valley, but the spread is instructive. Plain GD at `lr=2e-3` only crawls to `loss ~5e-5` after 5000 steps -- the ill-conditioned ravine punishes a single global step size. Adam, at the larger `lr=1e-2` its per-coordinate rescaling can exploit, drives the loss to `~5e-10` and AdamW to `~2e-8` -- both far below GD, exactly because rescaling each coordinate by its own recent gradient magnitude is what an anisotropic valley rewards. The surprise is that plain momentum at `lr=2e-3` reaches the minimum to *machine precision* (`~1e-29`, the smallest of the four) on this *clean, deterministic, 2-D* surface -- the honest lesson being that on a noiseless toy problem heavy-ball momentum is hard to beat, and Adam's real edge shows up in the *noisy, high-dimensional, non-stationary* regime of actual LLM training, not on a smooth bowl-and-ravine like this. The schedule print shows `lr` climbing linearly to the peak at step 100, then the cosine easing it back toward zero by step 1000 -- the same curve every LLM pretraining run rides.

### Common misconceptions

- **"Gradient descent finds the global minimum."** Only for convex losses. Deep-net losses are non-convex; GD finds *a* stationary point, and the practical obstacle is not bad local minima but **saddle points and plateaus** -- the high-dimensional fact that critical points are overwhelmingly saddles (Dauphin et al.) is the real story.
- **"SGD is descent on a single example; mini-batch SGD is a different algorithm."** They are the same algorithm at different batch sizes. The mini-batch gradient is an *unbiased estimate* of the full gradient with variance $\propto 1/B$ -- "stochastic" refers to that sampling noise, not a separate method.
- **"Adam is just SGD with a fancy learning rate."** Adam maintains two per-parameter running averages (gradient and gradient-squared) and rescales each coordinate independently -- it changes the *direction* of the step, not only its length, and is closer to a diagonal second-order method than to scaled SGD.
- **"Adam always beats momentum / SGD."** Not on every problem. On clean, low-noise objectives -- and famously on many vision CNNs -- well-tuned SGD+momentum often matches or out-generalizes Adam (the L5 toy run shows momentum hitting the Rosenbrock minimum to machine precision). Adam's advantage is robustness and convergence speed on *noisy, high-dimensional, non-stationary* losses like LLM pretraining, not a universal dominance.
- **"Adam and AdamW differ only by a constant."** They differ in *where* weight decay enters. Adam folds L2 into the gradient, so decay gets divided by $\sqrt{\hat v_t}$ per coordinate; AdamW decouples it onto the weights directly. That distinction measurably changes generalization and is why AdamW, not Adam, trains modern LLMs.
- **"Warmup is a minor heuristic / just lets the data shuffle in."** It is mechanistic: early in training Adam's second-moment estimate $\hat v_t$ is computed from one or two noisy batches and is wildly unreliable, so a full-size step can blow up. Warmup holds steps small until $\hat v_t$ stabilizes -- which is also why post-norm transformers (node 4.7) are so much more warmup-sensitive than pre-norm ones.
- **"A bigger batch always means faster training."** Gradient noise falls only as $1/\sqrt{B}$, so doubling the batch buys diminishing accuracy per step while doubling compute per step -- past a critical batch size you gain little, and you usually must scale the learning rate to keep step quality up.

### Papers

- Robbins & Monro -- *A Stochastic Approximation Method* (1951), *Annals of Mathematical Statistics* 22(3) -- the foundation of SGD; predates arXiv, no ID.
- Polyak -- *Some Methods of Speeding Up the Convergence of Iteration Methods* (1964), *USSR Comp. Math. and Math. Physics* 4(5) -- the heavy-ball momentum method; predates arXiv.
- Nesterov -- *A Method for Solving the Convex Programming Problem with Convergence Rate $O(1/k^2)$* (1983), *Soviet Math. Doklady* -- accelerated gradient; predates arXiv.
- Duchi, Hazan & Singer -- *Adaptive Subgradient Methods for Online Learning and Stochastic Optimization* (2011), *JMLR* 12 -- AdaGrad; no canonical arXiv ID, cite JMLR.
- Kingma & Ba -- *Adam: A Method for Stochastic Optimization* (2014), arXiv:1412.6980 -- the optimizer behind nearly every LLM.
- Loshchilov & Hutter -- *Decoupled Weight Decay Regularization* (2017/2019), arXiv:1711.05101 -- AdamW; the decay fix that became the default.
- Dauphin et al. -- *Identifying and Attacking the Saddle Point Problem in High-Dimensional Non-Convex Optimization* (2014), arXiv:1406.2572 -- why saddles, not local minima, dominate.
- Loshchilov & Hutter -- *SGDR: Stochastic Gradient Descent with Warm Restarts* (2016), arXiv:1608.03983 -- cosine annealing of the learning rate.

### Study materials

- **Book chapter** -- Goodfellow, Bengio & Courville, *Deep Learning*, Chapter 8 ("Optimization for Training Deep Models") -- the rigorous reference for everything here, from ill-conditioning to the adaptive family. Free at deeplearningbook.org.
- **Video** -- Andrej Karpathy, *Neural Networks: Zero to Hero* (the micrograd and makemore lectures) -- builds gradient descent and the optimizer loop from scratch, every step visible; pair with 3Blue1Brown's *Gradient descent, how neural networks learn* for the geometric intuition.
- **Blog** -- Sebastian Ruder, *An overview of gradient descent optimization algorithms* (ruder.io/optimizing-gradient-descent) -- the canonical single-page tour of SGD -> momentum -> Adam, with the exact update rules.
- **Visual / interactive** -- distill.pub, *Why Momentum Really Works* (Goh, 2017) -- an interactive that lets you feel how the momentum coefficient $\beta$ trades speed against oscillation on an ill-conditioned surface.

### Read next (graph edges)

- **Calculus** -> node 1.2 (the gradient itself -- partial derivatives, Jacobians, the chain rule -- is the object every optimizer consumes; this cashes the 1.2 <-> 1.5 edge).
- **Backpropagation** -> node 3.3 (where the gradients optimization uses *come from* -- backprop computes $\nabla L$, the optimizer decides what to do with it; the uses-gradients-from edge).
- **Training mechanics** -> node 3.7 (batches, gradient clipping, gradient accumulation, effective batch size -- the practical knobs that wrap the optimizer in a real training loop).
- **Parameters & memory accounting** -> node 4.10 (AdamW stores two extra states per parameter -- the optimizer is often the largest single term in training VRAM; the Adam-state-memory edge).
- **Residuals & normalization placement** -> node 4.7 (learning-rate warmup connects directly to pre-norm vs post-norm: post-norm transformers are far more warmup-sensitive; the warmup <-> norm-placement edge).
- **Numerics & floating point** -> node 1.6 (bf16 vs fp16 for the forward/backward pass, loss scaling, and why optimizer states are kept in higher precision).

---

## 1.6 Numerics & Floating Point

> A neural network is billions of real numbers crammed into finite bit-patterns, then pushed through trillions of multiply-adds. Every one of those numbers is an approximation, and the gap between the math you wrote and the bits the hardware ran is where training silently dies -- NaNs, dead gradients, a loss that won't go down. This node is the floor under all of it: how a float is built, why bf16 beats fp16 for training despite having *fewer* mantissa bits, and the two tricks (log-sum-exp, the softmax shift) that keep the most common LLM operation from overflowing.

### L1 -- Intuition (the 5-minute version)

A computer cannot store a real number. There are infinitely many numbers between 0 and 1, and a chip has a fixed number of switches. So every number a model touches is rounded to the nearest one it *can* store -- like writing prices to two decimal places. Most of the time the rounding is invisible. Sometimes it is the whole story.

Think of a float as **scientific notation in binary**, with a fixed budget of digits split between two jobs. Some digits set the *scale* -- is this number near a billion or near a billionth? (call this the **range**). The rest set the *detail* -- once you know the scale, how finely can you pin the value down? (call this the **precision**). Here's the catch: the budget is fixed. Spend more bits on range and you cover from the very tiny to the very huge, but each value is coarser. Spend more bits on precision and you nail values finely, but if a number drifts too big or too small you fall off the edge -- it rounds to infinity or collapses to zero.

That tradeoff is the entire reason there are so many float "sizes" with names like fp32, fp16, bf16, fp8. They are different ways of dividing the same kind of budget. And it explains the single most important practical fact in the whole node: when people train large models in 16 bits, they reach for **bf16** over **fp16**, even though bf16 is the *less precise* of the two. Why? Because in training, the numbers that blow up (gradients can be enormous, then vanishingly small) need *range* more than they need *detail*. fp16 has lovely precision but a narrow range, so gradients keep falling off the edge to zero. bf16 throws away precision to buy the same enormous range as full fp32 -- so nothing falls off the edge, and training just works.

One more everyday menace: the most common operation in an LLM is **softmax** (turning a row of scores into probabilities), and it involves $e^x$. Exponentials explode fast -- $e^{1000}$ is not a number any float can hold, it's just "infinity." The fix is a one-line trick: before exponentiating, subtract the largest score from every score. The probabilities come out *identical* (it cancels in the math), but now the biggest exponent is $e^0 = 1$ and nothing overflows. That little subtraction runs inside every attention layer of every transformer.

**Takeaway:** a float trades range against precision on a fixed bit budget; training cares more about range (so bf16 wins over fp16); and the softmax-shift / log-sum-exp tricks are how you do exponentials in finite precision without overflowing.

### L2 -- The engineer's mental model

A floating-point number is three fields: a **sign** bit, a block of **exponent** bits, and a block of **mantissa** (a.k.a. fraction/significand) bits. The value is, roughly,

$$\text{value} = (-1)^{\text{sign}} \times 1.\text{mantissa} \times 2^{\text{exponent} - \text{bias}}.$$

The exponent bits set the **dynamic range** (how big and how small you can go); the mantissa bits set the **precision** (how many significant binary digits, hence the relative spacing between representable numbers). Total bits = how much memory each number costs. That is the whole game.

The formats you actually meet, by how they split the budget:

| Format | Bits | Exponent | Mantissa | Range (max ≈) | Why it exists |
|---|---|---|---|---|---|
| fp64 (double) | 64 | 11 | 52 | $10^{308}$ | scientific computing; almost never in DL |
| fp32 (single) | 32 | 8 | 23 | $3.4\times10^{38}$ | the default "master" precision |
| fp16 (half) | 16 | 5 | 10 | $6.5\times10^{4}$ | high precision, **narrow** range |
| bf16 (brain float) | 16 | 8 | 7 | $3.4\times10^{38}$ | fp32's range in 16 bits, **low** precision |
| fp8 E4M3 | 8 | 4 | 3 | $448$ | weights/activations (range traded for a little precision) |
| fp8 E5M2 | 8 | 5 | 2 | $5.7\times10^{4}$ | gradients (more range, less precision) |

Read the fp16-vs-bf16 row carefully, because it is the punchline of the node. Both are 16 bits. fp16 spends them 5/10 (exponent/mantissa); bf16 spends them 8/7. bf16's exponent field is *the same width as fp32's* -- so bf16 has fp32's range but only ~7 bits of precision. fp16 has more precision but tops out around 65,504 and underflows around $6\times10^{-8}$.

In training, gradients routinely span many orders of magnitude and can be tiny. In fp16 those small gradients underflow straight to zero -- the update vanishes, the layer stops learning. The historical fix was **loss scaling**: multiply the loss by a big constant before the backward pass to shove the whole gradient distribution up into fp16's representable window, then divide it back out before the optimizer step. It works, but it's a hyperparameter you have to babysit (too high -> overflow to inf, too low -> still underflowing). bf16 deletes that whole problem: same range as fp32 means gradients don't fall off the bottom, so **bf16 needs no loss scaling**. You pay in precision, and it turns out training tolerates that fine. This is exactly the mixed-precision story picked up in node 5.7.

The second half of the mental model is **stability**. Even in a generous format, two operations bite:

- **Overflow** in $\exp$: softmax computes $e^{x_i}$, and a single large logit sends it to inf, after which every downstream number is NaN.
- **Catastrophic cancellation / underflow**: subtracting nearly-equal numbers, or summing many tiny ones, loses the low-order bits.

The softmax-shift and log-sum-exp tricks (L3) are the standard defenses, and they are not optional cleverness -- they are baked into every production softmax and cross-entropy implementation.

### L3 -- The mathematics

**IEEE 754 representation.** A normal floating-point number with sign $s$, stored exponent $e$ (an unsigned integer in $[1, 2^{w}-2]$ for a $w$-bit exponent field), and mantissa bits giving fraction $f \in [0,1)$ is

$$x = (-1)^{s}\,\big(1 + f\big)\,2^{\,e - b}, \qquad b = 2^{w-1}-1 \ \text{(the exponent bias)}.$$

The leading $1$ is *implicit* -- normalized binary always starts with 1, so you don't store it; that's the "free" bit of precision. The bias $b$ lets a single unsigned field encode both positive and negative exponents. Reserved exponent codes carry the special values: all-ones with zero mantissa is $\pm\infty$, all-ones with nonzero mantissa is NaN, and all-zeros is the **subnormal** regime $x = (-1)^s f \cdot 2^{1-b}$ (the implicit leading bit becomes $0$, which lets values shrink below the smallest normal number at the cost of precision -- gradual underflow).

Plugging in the field widths gives the table above. For fp32, $w=8 \Rightarrow b=127$, max normal $\approx (2-2^{-23})\,2^{127}\approx 3.4\times10^{38}$. For bf16, $w=8 \Rightarrow b=127$ as well -- *identical exponent range to fp32* -- with only 7 mantissa bits. For fp16, $w=5 \Rightarrow b=15$, max normal $= 65504$.

**Why range and precision trade off, precisely.** Precision is best expressed by **machine epsilon** $\varepsilon = 2^{-p}$ where $p$ is the number of mantissa bits (so the representable numbers near $1$ are spaced $2^{-p}$ apart). The relative rounding error of any single round-to-nearest operation is bounded by the **unit roundoff** $u = \tfrac{1}{2}\varepsilon = 2^{-(p+1)}$:

$$\text{fl}(x) = x(1+\delta), \qquad |\delta| \le u.$$

- fp32: $p=23 \Rightarrow u = 2^{-24} \approx 6\times10^{-8}$.
- fp16: $p=10 \Rightarrow u = 2^{-11} \approx 4.9\times10^{-4}$.
- bf16: $p=7 \Rightarrow u = 2^{-8} \approx 3.9\times10^{-3}$.

So bf16's *every-operation* relative error is ~8x larger than fp16's. That is the price. The benefit is the exponent: range scales as $2^{2^{w-1}}$, so the 3 extra exponent bits bf16 has over fp16 multiply the reachable magnitude by a factor of $2^{2^{7}-2^{4}}=2^{112}$ -- the difference between topping out at $6.5\times10^4$ and topping out at $3.4\times10^{38}$. **Why this asymmetry favors bf16 for training:** SGD is a noisy estimator already; an extra $\sim10^{-3}$ relative perturbation per op is absorbed (the master weights are kept in fp32 anyway -- node 5.7), whereas *underflowing a gradient to exactly zero is not noise, it is information destruction* -- the parameter receives no signal at all. Range failures are catastrophic; precision failures are tolerable. That asymmetry is the entire bf16-over-fp16 argument.

**The softmax stability trick.** Softmax over logits $x \in \mathbb{R}^{n}$ is

$$\sigma(x)_i = \frac{e^{x_i}}{\sum_{j=1}^{n} e^{x_j}}.$$

The exponentials are the danger: a logit of $90$ already overflows fp32's $e^{x}$ at $\sim 88.7$, and bf16/fp16 overflow far sooner. The fix uses a property softmax has for free -- **shift invariance**. For any constant $c$,

$$\sigma(x - c)_i = \frac{e^{x_i - c}}{\sum_j e^{x_j - c}} = \frac{e^{-c}e^{x_i}}{e^{-c}\sum_j e^{x_j}} = \sigma(x)_i.$$

The $e^{-c}$ cancels top and bottom, so subtracting any constant leaves the output *exactly* unchanged. Choose $c = \max_j x_j$. Then the largest exponent becomes $e^{0}=1$ (no overflow), and every other term is $e^{\text{negative}} \in (0,1]$ (no overflow). The smallest terms may underflow to $0$, but that is harmless -- they were going to contribute ~nothing anyway, and the denominator still contains the $1$ from the max term, so you never divide by zero. **Why this is the right constant:** $\max$ guarantees the largest exponent is exactly $0$, which simultaneously kills overflow on the top end and keeps the dominant term at full precision. This is why it is the universal choice, and it ties directly into the attention softmax of node 4.4 (the $\sqrt{d_k}$ scaling there is a *different* numerical concern -- controlling the *variance* of the logits before they hit this softmax -- but it lands on the same operation).

**The log-sum-exp trick.** Training loss is computed in log-space (cross-entropy is $-\log \sigma(x)_y$), so what you actually need is the log-normalizer $\text{LSE}(x) = \log \sum_j e^{x_j}$. Computing it naively overflows for the same reason. Factor out the max $m = \max_j x_j$:

$$\log \sum_{j} e^{x_j} = \log \Big( e^{m} \sum_{j} e^{x_j - m} \Big) = m + \log \sum_{j} e^{x_j - m}.$$

Now every exponent $x_j - m \le 0$, so each $e^{x_j-m} \in (0,1]$ -- no overflow -- and at least one term equals $1$, so the inner sum is $\ge 1$ and its log is well-defined (no $\log 0$). The whole computation is exact up to rounding, with the dangerous magnitude pulled outside the $\log$. Log-softmax follows immediately:

$$\log \sigma(x)_i = x_i - \text{LSE}(x) = (x_i - m) - \log \sum_j e^{x_j - m},$$

which is *more* stable than computing softmax then taking its log, because it never forms the small probability before logging it (no $\log(\text{tiny})$ round-trip). This is why frameworks expose `log_softmax` and `cross_entropy` as fused primitives rather than asking you to compose `log(softmax(x))`.

### L4 -- The research view

**A short history.** IEEE 754 (1985, revised 2008/2019) standardized fp32/fp64 and made numerical results portable across hardware -- before it, every vendor's float behaved differently. Deep learning lived in fp32 by default for years. The first big move was NVIDIA's **Mixed Precision Training** (Micikevicius et al., 2017): keep an fp32 *master copy* of the weights, do the forward/backward in fp16 for 2x throughput and half the memory, and use **loss scaling** to keep small fp16 gradients from underflowing. It worked but the loss-scale was a fiddly knob.

**bf16 -- the format designed for the problem.** Google's TPU team introduced **bfloat16** ("brain float"): truncate fp32's mantissa to 7 bits but *keep all 8 exponent bits*, so it has fp32's exact dynamic range. The systematic study (Kalamkar et al., 2019) showed bf16 trains across CNNs, RNNs, transformers, and recommenders to fp32-level quality **with no loss scaling and no hyperparameter retuning** -- because nothing underflows. Conversion fp32 <-> bf16 is also trivial (just truncate/pad the low mantissa bits). bf16 is now the default training dtype on TPUs, on NVIDIA Ampere and later (A100/H100), and in essentially every open-LLM training recipe (Llama, Mistral, Qwen, etc.). This is the format node 5.7 (mixed-precision training) and node 4.10 (training memory) assume.

**fp8 -- the current frontier.** Hopper (H100) and later added native **fp8**, standardized by Micikevicius et al. (2022) as two encodings: **E4M3** (range to 448, more precision -- for weights and activations) and **E5M2** (range to ~57k, more range, less precision -- for gradients, mirroring the bf16-style "gradients need range" logic at 8 bits). fp8 *training* needs per-tensor scaling factors to keep each tensor centered in its tiny representable window, and it is now used in frontier pretraining (e.g. parts of DeepSeek-V3's training) and increasingly in inference. The trajectory fp32 -> fp16/bf16 -> fp8 (-> fp4 experiments) is the same tradeoff applied at ever-smaller budgets, and where the precision floor finally hits the model quality is exactly the subject of **quantization** (node 8.1): quantization takes this "fewer bits" idea *past* the native float formats into int8/int4 and clever per-group scaling, and the numerics here are the prerequisite for understanding why NF4, GPTQ, and AWQ have to work as hard as they do.

**Where the tricks live in LLMs.** The log-sum-exp/softmax-shift is not an optimization, it is correctness: it runs inside every attention softmax (node 4.4) and every cross-entropy loss (node 1.4, node 5.1). FlashAttention's *online softmax* (node 7.4) is a streaming variant of exactly this trick -- it computes the running max and running normalizer tile-by-tile so it never materializes the full $n\times n$ score matrix, which is the log-sum-exp recurrence applied incrementally.

### L5 -- Implementation (from scratch, no black boxes)

Three things made concrete: decode an IEEE 754 float by hand, watch fp16 underflow where bf16 survives, and implement stable softmax / log-sum-exp / cross-entropy and verify they match the naive versions where the naive ones don't explode.

```python
import numpy as np
import struct


# --- 1. Decode an fp32 number into (sign, exponent, mantissa) from its raw bits ---

def decode_fp32(x):
    """Pull a float apart into IEEE 754 fields and rebuild it to prove the formula."""
    bits = struct.unpack('>I', struct.pack('>f', x))[0]   # 32-bit pattern as an int
    sign = (bits >> 31) & 0x1                              # 1 bit
    exp  = (bits >> 23) & 0xFF                             # 8 bits
    mant = bits & 0x7FFFFF                                 # 23 bits
    bias = 127
    frac = mant / (1 << 23)                                # f in [0, 1)
    value = (-1) ** sign * (1 + frac) * 2.0 ** (exp - bias)  # the L3 formula
    return sign, exp, mant, value


s, e, m, v = decode_fp32(6.5)
print(f"6.5 -> sign={s} exp={e} (unbiased {e-127}) mantissa={m}  rebuilt={v}")  # rebuilt=6.5


# --- 2. Range vs precision: fp16 underflows a small gradient; bf16 keeps the range ---

def to_bf16(x):
    """Truncate fp32 to bf16 by lopping off the low 16 mantissa bits (round-to-nearest-even)."""
    x = np.float32(x)
    bits = x.view(np.uint32)
    # round-to-nearest-even on the bits we are about to drop
    rounding = ((bits >> 16) & 1) + 0x7FFF
    bits = (bits + rounding) & 0xFFFF0000
    return bits.view(np.float32)

g = 1e-7                       # a small-but-real gradient
print("value          :", g)
print("as fp16        :", np.float16(g))   # -> 1e-07 survives (just), but...
print("as fp16 (1e-8) :", np.float16(1e-8))  # -> 0.0   UNDERFLOW: signal destroyed
print("as bf16 (1e-8) :", to_bf16(1e-8))     # -> ~1e-08 survives: same range as fp32
# fp16 max is 65504; bf16 max is ~3.4e38 -- the range gap that motivates bf16 for training
print("fp16 max       :", np.finfo(np.float16).max)   # 65504.0


# --- 3. Stable softmax / log-sum-exp / cross-entropy ---

def softmax_naive(x):
    e = np.exp(x)                       # overflows for large x
    return e / e.sum()

def softmax_stable(x):
    z = x - np.max(x)                   # the shift: max exponent becomes e^0 = 1
    e = np.exp(z)
    return e / e.sum()

def logsumexp(x):
    m = np.max(x)
    return m + np.log(np.sum(np.exp(x - m)))   # magnitude pulled outside the log

def log_softmax(x):
    return x - logsumexp(x)             # never forms tiny probs before logging

def cross_entropy(logits, target_idx):
    return -log_softmax(logits)[target_idx]    # = -log p(correct class)


x = np.array([1000.0, 1001.0, 1002.0])         # realistic post-scaling logits
print("naive softmax  :", softmax_naive(x))    # [nan nan nan]  -- exp(1002) = inf
print("stable softmax :", softmax_stable(x))   # [0.0900, 0.2447, 0.6652]  correct
# stable result equals softmax of the SHIFTED logits exactly (shift-invariance):
print("matches shifted:", np.allclose(softmax_stable(x), softmax_naive(x - x.max())))

print("logsumexp      :", logsumexp(x))        # 1002.407..., finite and exact
print("cross-entropy  :", cross_entropy(x, target_idx=2))  # small loss: model is confident & right
```

Two things to read off the output. The fp16 line goes to `0.0` for $10^{-8}$ while bf16 holds it -- that is range failure (information destroyed) vs survival, the whole bf16 argument in one print. And `softmax_naive` returns `nan` on logits that `softmax_stable` handles cleanly, with the stable result provably equal to the shifted naive one -- the shift-invariance identity from L3, in code.

### Common misconceptions

- **"More bits / higher precision is always better."** No -- for *training*, range matters more than precision, which is exactly why bf16 (7 mantissa bits) beats fp16 (10 mantissa bits) despite being less precise. The right format depends on whether your numbers risk falling off the *edge* (range) or just need *detail* (precision).
- **"bf16 is just fp16 but newer/better."** They are different *splits* of 16 bits, not versions. fp16 = 5 exponent / 10 mantissa (precise, narrow range); bf16 = 8 exponent / 7 mantissa (imprecise, fp32-wide range). fp16 is still preferable where you need the extra precision and your values stay in a safe range (some inference, some int8 dequant paths).
- **"The softmax max-subtraction is an approximation."** It is exact. Shift-invariance ($\sigma(x-c)=\sigma(x)$) is an algebraic identity -- the $e^{-c}$ cancels. You get the *same* probabilities, just without the overflow. It changes the numerics, never the math.
- **"Mixed precision means the whole model runs in 16 bits."** No -- a master copy of the weights (and usually the optimizer state and the loss/accumulations) stays in fp32; only the forward/backward compute is 16-bit. That fp32 master copy is *why* bf16's coarse precision doesn't accumulate into drift. (Detail in node 5.7.)
- **"Loss scaling is always needed for 16-bit training."** It's an fp16 workaround for fp16's narrow range. bf16 has fp32's range, so bf16 training typically needs *no* loss scaling at all -- one of its main practical advantages.
- **"`log(softmax(x))` is fine."** It's numerically worse than a fused `log_softmax`: forming the (possibly tiny) probability first, then logging it, loses precision and can hit $\log 0$. Compute $x - \text{LSE}(x)$ directly.

### Papers

- IEEE -- *IEEE Standard for Floating-Point Arithmetic (IEEE 754)*, 1985 (revised 2008, 2019) -- the standard defining fp32/fp64, special values, and rounding. (Standards document, not arXiv.)
- Micikevicius, Narang, Alben, Diamos, Elsen, Garcia, Ginsburg, Houston, Kuchaiev, Venkatesh, Wu -- *Mixed Precision Training* (2017), arXiv:1710.03740 -- fp16 training with an fp32 master copy + loss scaling.
- Kalamkar et al. -- *A Study of BFLOAT16 for Deep Learning Training* (2019), arXiv:1905.12322 -- the systematic case that bf16 trains to fp32 quality with no loss scaling.
- Micikevicius et al. -- *FP8 Formats for Deep Learning* (2022), arXiv:2209.05433 -- the E4M3 / E5M2 8-bit formats and why gradients get the higher-range encoding.
- Goldberg -- *What Every Computer Scientist Should Know About Floating-Point Arithmetic* (1991), *ACM Computing Surveys* 23(1) -- the canonical reference on rounding, cancellation, and stability. (Journal article; the log-sum-exp trick itself is folklore numerical analysis, no single arXiv source.)

### Study materials

- **Book chapter** -- Goodfellow, Bengio & Courville, *Deep Learning*, Section 4.1 ("Overflow and Underflow") -- works the softmax stabilization example exactly as above; free at deeplearningbook.org.
- **Video** -- Andrej Karpathy, *Let's reproduce GPT-2 (124M)* -- the segment where he switches the training loop to bf16/TF32 and explains the memory and throughput effect live, on real hardware.
- **Blog** -- the PyTorch *Automatic Mixed Precision* docs/recipe and NVIDIA's "Mixed-Precision Training" developer blog -- the practical fp16-vs-bf16, loss-scaling, and `autocast` story for actual training loops.
- **Visual / interactive** -- *Float Exposed* (float.exposed) and the classic IEEE 754 visualizer (h-schmidt.net/FloatConverter) -- flip individual sign/exponent/mantissa bits and watch the decoded value change; the fastest way to internalize the range-vs-precision split.

### Read next (graph edges)

- **The softmax stability trick** -> node 4.4 (the attention softmax and the $\sqrt{d_k}$ scaling -- $\sqrt{d_k}$ controls logit *variance* before softmax; the max-shift here keeps that same softmax from overflowing -- two complementary numerical defenses on one operation).
- **Quantization** -> node 8.1 (pushing "fewer bits" past native floats into int8/int4, NF4, GPTQ, AWQ; this node is the prerequisite numerics).
- **bf16 -> mixed-precision training** -> node 5.7 (the fp32-master-copy / autocast recipe, loss scaling for fp16, and why bf16 skips it).
- **bf16 -> training memory** -> node 4.10 (what 16-bit weights, gradients, and fp32 optimizer states actually cost in VRAM).
- **Cross-entropy & perplexity** -> node 1.4 (the log-sum-exp trick is how the training loss and perplexity are computed without overflow).
