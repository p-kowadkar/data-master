# Part 2 -- Machine Learning Foundations

> The bridge from raw math to learning systems. These eight nodes -- the learning problem, the paradigms, the bias-variance tradeoff, regularization, validation, metrics, classical models, and representations -- are the concepts every later part assumes. `[CANON]`: they age slowly and pay off everywhere. Each is written to the standard five-depth-level bar (L1 intuition through L5 from-scratch code, plus misconceptions, papers, study materials, and a read-next graph), with the L1 kept genuinely beginner-accessible.
>
> Companion to `Part1_Mathematical_Foundations.md`, `Part3_Deep_Learning_Foundations.md`, and `volumes/Volume_8_Transformers_DeepDive.md`. Nodes: 2.1 The Learning Problem - 2.2 Learning Paradigms - 2.3 Bias-Variance Tradeoff - 2.4 Regularization - 2.5 Data Splits & Validation - 2.6 Evaluation Metrics - 2.7 Classical Models - 2.8 Representations & Embeddings.

---

## 2.1 The Learning Problem

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[1.3 Probability & Statistics]], [[1.5 Optimization]]
**Builds toward:** [[2.2 Learning Paradigms]], [[2.3 Bias-Variance Tradeoff]], [[2.4 Regularization]]

---

### L1

Imagine writing a program that decides whether an email is spam. You could try a long list of rules -- "if it says 'Nigerian prince', it's spam; if it comes from my boss, it isn't" -- but this breaks the moment spammers adapt. Machine learning takes the opposite approach: instead of writing rules yourself, you show the program thousands of labeled examples and let it find the pattern on its own.

That's the core shift. A machine learning system is trained on examples rather than programmed with explicit instructions. What it learns is a function -- given an input (the email), produce an output (spam or not). The tricky part isn't learning a function that fits your training examples; any program can memorize those. The hard part is learning a function that works on emails it has never seen before.

That gap -- between "works on the examples I showed it" and "works on new data from the world" -- is the central problem of machine learning. Everything in Part 2 is about characterizing, measuring, or controlling it.

---

### L2

The formal setup has four components.

**The data.** There is an unknown distribution P over (input, output) pairs (X, Y). You never see P directly. You only see a training set S = {(x₁, y₁), ..., (xₙ, yₙ)}, drawn i.i.d. from P. The learning algorithm's job is to extract something useful from this finite sample.

**The hypothesis class.** You choose a family H of candidate functions h: X → Y. This encodes your prior beliefs about what the function looks like. H might be all linear functions of word counts (for spam), all polynomials of degree ≤ 3, or all neural networks of a given architecture. H constrains what you can learn.

**The loss function.** ℓ(ŷ, y) measures how wrong a prediction ŷ is when the true label is y. For binary classification: ℓ = 1[ŷ ≠ y]. For regression: ℓ = (ŷ - y)².

**The two risks.** This is the central distinction:
- True risk: R(h) = E_{(x,y)~P}[ℓ(h(x), y)] -- what you actually care about. Unknowable without P.
- Empirical risk: R̂(h) = (1/n) Σᵢ ℓ(h(xᵢ), yᵢ) -- what you can measure. The algorithm minimizes this.

Empirical risk minimization (ERM) picks h_ERM = argmin_{h∈H} R̂(h). The fundamental question of learning theory is: when does minimizing the thing you can measure (empirical risk) also minimize the thing you care about (true risk)?

---

### L3

**The generalization gap.** For any fixed h, by the law of large numbers, R̂(h) → R(h) as n → ∞. But ERM doesn't fix h before seeing S -- it picks whichever h ∈ H fits S best, after seeing S. That data-dependent selection is the source of optimism bias: R̂(h_ERM) systematically underestimates R(h_ERM). The quantity we need to bound is:

    gen_gap = R(h_ERM) - R̂(h_ERM)

**Uniform convergence.** The standard route is to show that, with high probability, empirical risk is uniformly close to true risk over all h ∈ H simultaneously:

    P(sup_{h∈H} |R(h) - R̂(h)| > ε) ≤ δ

If this holds, ERM can't be fooled: even the h that minimizes empirical risk can't have a true risk much worse than its empirical risk.

**Finite hypothesis classes.** For |H| < ∞, apply a union bound over all h ∈ H, then Hoeffding's inequality on each (assuming ℓ ∈ [0,1]):

    P(sup_{h∈H} |R(h) - R̂(h)| > ε) ≤ 2|H| · exp(-2nε²)

Setting this ≤ δ and solving for the bound on the ERM hypothesis:

    R(h_ERM) ≤ R̂(h_ERM) + sqrt[ ln(2|H|/δ) / (2n) ]

To halve the error term, you need four times as much data. The log(|H|) factor means you can afford exponentially large discrete hypothesis classes with polynomially more data.

**VC dimension.** For infinite H (e.g., all linear classifiers in ℝᵈ), |H| = ∞ and the finite bound is vacuous. The right complexity measure is the VC dimension VC(H): the size of the largest set of points that H can shatter (correctly label in all 2ⁿ possible binary labelings).

Key examples:
- Threshold classifiers on ℝ (h_θ(x) = 1[x ≥ θ]): VC = 1
- Linear classifiers in ℝᵈ (half-spaces): VC = d + 1
- Degree-d polynomial classifiers in ℝ: VC = d + 1
- Sine classifiers h_{a}(x) = 1[sin(ax) ≥ 0]: VC = ∞ despite a being 1-dimensional

**Growth function and Sauer's lemma.** The growth function m_H(n) = max_{x₁,...,xₙ} |{(h(x₁),...,h(xₙ)) : h∈H}| counts the maximum number of distinct output patterns H can produce on n points. If VC(H) = d, Sauer's lemma bounds this:

    m_H(n) ≤ Σ_{k=0}^{d} C(n,k) = O((en/d)^d)

Polynomial in n rather than exponential -- this is what enables uniform convergence for infinite H.

**VC generalization bound.** With probability ≥ 1-δ over a sample of size n:

    R(h_ERM) ≤ R̂(h_ERM) + sqrt[ (8/n) · (VC(H) · ln(2en/VC(H)) + ln(4/δ)) ]

The key scaling is O(sqrt(VC(H)/n)): the error term grows with model complexity and shrinks with data. To learn to ε accuracy with probability 1-δ, you need n = O(VC(H)/ε² · log(1/(δε))).

---

### L4

**The 1984 origin.** Leslie Valiant introduced PAC learning in "A Theory of the Learnable" (1984). The question: what does it mean for a concept to be efficiently learnable from examples? The answer was distribution-free (no assumptions on P), polynomial (sample and compute), and probabilistic -- not "always correct" but "probably approximately correct." Vapnik and Chervonenkis had laid the statistical groundwork in 1971 with their uniform convergence theorem. Together these form the classical foundations of learning theory.

**The orthodox picture, 1985-2010.** Learning theory developed a coherent story: complexity (VC dimension, Rademacher complexity) controls generalization. Big models overfit. The prescription was to match model complexity to sample size -- regularize, prune, select. This picture motivated SVMs (maximize margin → small effective VC), early stopping, dropout.

**The deep learning paradox, 2012-present.** Modern deep networks have billions of parameters, VC dimension essentially unbounded, and yet generalize on ImageNet with 1M training examples. Zhang et al. (2017, arXiv:1611.03530) formalized the contradiction: a ResNet trained on ImageNet with random labels memorizes them completely (100% training accuracy) yet shows no generalization. Classical theory can only say the bound is loose. The same architecture that learns on real labels also perfectly memorizes random labels -- suggesting capacity isn't the controlling factor.

**Modern explanations (partial, ongoing).** Several mechanisms have empirical and theoretical support:
- **Implicit regularization of SGD.** Gradient descent with small step sizes and small batches has an implicit bias toward flat minima, which generalize better. The optimizer is a regularizer.
- **Double descent.** Belkin et al. (2018, arXiv:1812.11118) showed test error follows a double-U curve: rises at the interpolation threshold (parameters ≈ data points), then falls again as capacity increases past it. Beyond the threshold, additional capacity is benign.
- **Benign overfitting.** Bartlett et al. (2020, arXiv:1906.11300) showed that linear interpolators can generalize if the data has sufficiently high effective rank -- roughly, if the signal is spread across many directions, memorizing noise in the rest doesn't hurt.
- **Neural tangent kernel (NTK).** Sufficiently wide networks at random init behave like kernel machines with a data-dependent kernel; generalization then follows from kernel theory. Practitioners don't operate in this regime, but it provides one analyzable limit.

The classical intuition survives: more data always helps, simpler models generalize better all else equal. But the classical bounds don't explain modern practice -- they're necessary, not sufficient.

---

### L5

```python
import numpy as np

# True distribution: y = sin(2pi*x) + N(0, sigma^2), x ~ Uniform(0,1)
# We fit polynomials of increasing degree via least squares and track
# the generalization gap: how much worse is true risk than empirical risk?

rng = np.random.default_rng(42)
n_train = 20
n_test = 5000
sigma = 0.3

def f_star(x):
    return np.sin(2 * np.pi * x)

x_tr = rng.uniform(0, 1, n_train)
y_tr = f_star(x_tr) + rng.normal(0, sigma, n_train)
x_te = rng.uniform(0, 1, n_test)
y_te = f_star(x_te) + rng.normal(0, sigma, n_test)

# Irreducible noise floor: no model can do better than sigma^2 on expectation
bayes_risk = sigma ** 2

print("f*(x) = sin(2*pi*x),  n_train=%d,  sigma=%.1f" % (n_train, sigma))
print("Bayes risk (noise floor) = sigma^2 = %.4f" % bayes_risk)
print()
print("%-7s | %8s | %9s | %10s | %9s" % (
    "degree", "n_params", "emp_risk", "true_risk", "gap"))
print("-" * 58)

for deg in [1, 2, 3, 5, 7, 9]:
    # Polynomial.fit uses Chebyshev basis internally for numerical stability
    p = np.polynomial.polynomial.Polynomial.fit(x_tr, y_tr, deg)
    emp  = float(np.mean((p(x_tr) - y_tr) ** 2))
    true = float(np.mean((p(x_te) - y_te) ** 2))
    print("deg=%2d  | %8d | %9.4f | %10.4f | %+9.4f" % (
        deg, deg + 1, emp, true, true - emp))

print()
print("Low-degree models: empirical and true risk track each other (small gap).")
print("High-degree models: empirical risk collapses, true risk diverges.")
print()

# Part 2: what does unrestricted ERM pick?
# ERM searches over degrees 1..9 and picks the one that minimizes TRAINING loss.
print("ERM scans degrees 1-9, picking the one with lowest training loss:")
best_deg_erm, best_emp_erm = -1, float("inf")
for deg in range(1, 10):
    p = np.polynomial.polynomial.Polynomial.fit(x_tr, y_tr, deg)
    emp = float(np.mean((p(x_tr) - y_tr) ** 2))
    if emp < best_emp_erm:
        best_emp_erm, best_deg_erm = emp, deg

p_erm = np.polynomial.polynomial.Polynomial.fit(x_tr, y_tr, best_deg_erm)
true_of_erm = float(np.mean((p_erm(x_te) - y_te) ** 2))

p_3 = np.polynomial.polynomial.Polynomial.fit(x_tr, y_tr, 3)
true_of_3 = float(np.mean((p_3(x_te) - y_te) ** 2))

print("  ERM winner: deg=%d  (emp=%.5f  true=%.4f)" % (
    best_deg_erm, best_emp_erm, true_of_erm))
print("  Degree  3:  deg=3   (emp not min,  true=%.4f)" % true_of_3)
print()
print("ERM picked the most complex model -- lowest training loss, not best generalization.")
print("This is why learning requires more than ERM: you need a capacity constraint or penalty.")
```

---

### Common misconceptions

**"Training loss measures how well the model learned."** It measures how well it memorized the training set. A degree-9 polynomial through 20 noisy points has near-zero training loss and has learned nothing useful. True risk is what matters; empirical risk is just the proxy you're forced to use.

**"More data always means better generalization."** It does, holding model complexity fixed. But if you scale complexity with data (as practitioners do), the relationship is more nuanced. The classical lesson is about the ratio n / complexity, not n alone.

**"PAC bounds tell you how many samples you need in practice."** PAC bounds are worst-case, distribution-free guarantees. For a neural network with 10⁹ parameters, PAC bounds require 10⁹-scale data. Deep networks generalize with 10⁶ samples, which means either the effective complexity is much smaller than the parameter count, or the classical bounds are the wrong tool.

**"The hypothesis class is something the data tells you."** No -- you choose H. It encodes prior beliefs about what function maps input to output. The data tells you which hypothesis within H to use. If the true function lies outside H, even infinite data can't fix it (model misspecification).

**"ERM is the optimal learning strategy."** ERM is minimax-optimal in the agnostic PAC setting when ignoring computational cost. In practice, regularized ERM -- which penalizes complex hypotheses -- almost always beats pure ERM on finite data. Pure ERM selects the model that fits training data best; regularized ERM selects the model that best trades off fit and simplicity.

---

### Papers

- Valiant, L.G. -- A Theory of the Learnable. *Communications of the ACM*, 27(11):1134-1142, 1984. The founding paper of PAC learning. Defines formal learnability and polynomial sample complexity. Pre-arXiv; no arXiv ID.
- Vapnik, V. & Chervonenkis, A. -- On the Uniform Convergence of Relative Frequencies of Events to Their Probabilities. *Theory of Probability & Its Applications*, 16(2):264-280, 1971. The VC theorem itself. Pre-arXiv; no arXiv ID.
- Zhang, C., Bengio, S., Hardt, M., Recht, B. & Vinyals, O. -- Understanding Deep Learning Requires Rethinking Generalization. *ICLR 2017*. arXiv:1611.03530. Proved experimentally that deep networks perfectly memorize random labels, breaking the classical story.
- Bartlett, P.L. & Mendelson, S. -- Rademacher and Gaussian Complexities: Risk Bounds and Structural Results. *JMLR*, 3:463-482, 2002. Cleaner complexity measure than VC dimension for modern continuous-output models. Pre-arXiv; no arXiv ID.
- Belkin, M., Hsu, D., Ma, S. & Mandal, S. -- Reconciling Modern Machine-Learning Practice and the Classical Bias-Variance Trade-Off. *PNAS* 116(32):15849-15854, 2019. arXiv:1812.11118. The double-descent paper: test risk rises then falls again as model capacity crosses the interpolation threshold.

---

### Study materials

- **Book:** Shalev-Shwartz & Ben-David, *Understanding Machine Learning: From Theory to Algorithms* (Cambridge, 2014) -- Ch. 2-6 cover ERM, PAC, VC theory cleanly. Free PDF on the authors' site.
- **Book:** Vapnik, *The Nature of Statistical Learning Theory* (Springer, 2nd ed., 2000) -- dense but authoritative; the original source for SVM and VC theory.
- **Video:** Caltech CS156 *Learning from Data* (Yaser Abu-Mostafa, 2012), Lectures 1-4. The clearest exposition of the formal learning setup anywhere. Free on YouTube.
- **Video:** Stanford CS229 (Andrew Ng), Lecture 1 -- covers the setup and notation clearly in the first 20 minutes. Widely available.
- **Visual:** The Caltech CS156 "Learning Diagram" slide (Lecture 2) -- a single diagram showing P, S, A, H, g and the relationships between them. Worth bookmarking as a reference card.

---

### Read next

- [[2.2 Learning Paradigms]] -- now that the formal setup is in place, the first fork is what kind of signal y you have: full labels, no labels, or something in between.
- [[2.3 Bias-Variance Tradeoff]] -- decomposes true risk into bias², variance, and irreducible noise. Directly extends the generalization gap concept from this node.
- [[2.4 Regularization]] -- the practical answer to "how do you constrain ERM to prevent overfitting?" Adds a complexity penalty to the empirical risk objective.
- [[1.3 Probability & Statistics]] -- the LLN and concentration inequalities (Hoeffding, McDiarmid) that power the bounds in L3.
- [[1.5 Optimization]] -- ERM requires minimizing the empirical risk; Part 1.5 covers the gradient-based algorithms (SGD, Adam) used to do that.
- [[3.3 Backpropagation]] -- the specific algorithm used to compute gradients of empirical risk for neural networks.

---

## 2.2 Learning Paradigms

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[2.1 The Learning Problem]]
**Builds toward:** [[2.3 Bias-Variance Tradeoff]], [[2.7 Classical Models]], [[3.1 The Neuron & the MLP]]

---

### L1

Not all learning problems look the same. The biggest difference is in what signal you have to learn from.

In **supervised learning**, every training example comes with the right answer attached. You show the model 1000 images labeled "cat" or "dog" and it learns to distinguish them. Most of the models people use day-to-day -- spam filters, fraud detectors, image classifiers -- are supervised.

In **unsupervised learning**, you have data but no labels. You're asking the model to find structure on its own: which examples are similar (clustering), what the underlying shape of the data looks like (density estimation), or whether you can compress the data without losing much (dimensionality reduction). You're not telling the system what's right -- you're asking it to find what's interesting.

In **reinforcement learning**, there are no examples at all -- just an agent that takes actions in an environment and receives rewards. The agent has to figure out, through trial and error, which actions lead to high reward. Chess engines and robotics use this.

There are also intermediate paradigms: **semi-supervised** (a few labels, lots of unlabeled data), **self-supervised** (create your own labels from the structure of the data -- the main recipe for GPT and BERT), and **RLHF** (reinforcement learning from human feedback, the technique that turns a raw language model into ChatGPT). Modern AI systems often combine several paradigms at once.

---

### L2

The formal distinction is what's in the training signal and what you're optimizing.

**Supervised learning.** Training data: S = {(x₁, y₁), ..., (xₙ, yₙ)}, y ∈ Y given. Objective: minimize expected loss E_{(x,y)~P}[ℓ(h(x), y)] over some hypothesis class H. Two sub-cases:
- Classification: Y is discrete (finite set of classes). Loss is typically cross-entropy or 0-1.
- Regression: Y ⊆ ℝ or ℝᵈ. Loss is typically squared error.

**Unsupervised learning.** Training data: S = {x₁, ..., xₙ}, no y. Objective depends on the task:
- Density estimation: model P(X) directly. Objective: maximize log-likelihood Σᵢ log p_θ(xᵢ).
- Clustering: assign each xᵢ to one of k clusters. Objective: minimize intra-cluster variance (k-means) or maximize cluster posterior (GMM-EM).
- Dimensionality reduction: find a low-dimensional representation z = f(x) that preserves structure. Objective: minimize reconstruction error (PCA, autoencoders) or maximize mutual information (contrastive methods).

**Self-supervised learning.** Training data: S = {x₁, ..., xₙ}, no y. A pseudo-label yᵢ is derived automatically from xᵢ itself. For language: predict the next token (GPT) or predict masked tokens (BERT). For images: predict rotations, crops, or contrastive pairs. This creates unlimited supervised signal from unlabeled data.

**Reinforcement learning.** No training dataset; an agent with policy π(a|s) interacts with an environment. At each step t, it observes state sₜ, takes action aₜ ~ π(·|sₜ), receives reward rₜ, and transitions to sₜ₊₁. Objective: maximize expected discounted return G = Σₜ γᵗ rₜ, γ ∈ [0,1).

**Semi-supervised learning.** Training data: a small labeled set S_L = {(xᵢ, yᵢ)} and a large unlabeled set S_U = {xⱼ}. Objective: learn from both. The unlabeled data helps by revealing the structure of P(X), which constrains where decision boundaries can usefully go.

---

### L3

**Supervised: the loss-risk duality.** For supervised learning with hypothesis h_θ parameterized by θ, empirical risk minimization becomes:

    θ* = argmin_θ (1/n) Σᵢ ℓ(h_θ(xᵢ), yᵢ)

For classification with cross-entropy loss (ℓ = -log p_θ(y|x)):

    θ* = argmax_θ Σᵢ log p_θ(yᵢ|xᵢ)

This is maximum likelihood estimation of the conditional distribution P(Y|X). Supervised learning and conditional MLE are the same thing.

**Unsupervised: density estimation.** A generative model p_θ(x) is trained by maximum likelihood:

    θ* = argmax_θ Σᵢ log p_θ(xᵢ) = argmin_θ KL(p_data || p_θ)

The second equality shows MLE minimizes the KL divergence from the data distribution to the model -- connecting to [[1.4 Information Theory]].

**Clustering: k-means as coordinate descent.** k-means minimizes the within-cluster sum of squares:

    J(μ, Z) = Σᵢ ||xᵢ - μ_{zᵢ}||²

where μ_k is the mean of cluster k and zᵢ ∈ {1,...,K} is xᵢ's assignment. The EM analogy: the E-step assigns each point to the nearest centroid (hard assignment); the M-step recomputes centroids as cluster means. This is coordinate descent on J, guaranteed to decrease J each iteration, but not guaranteed to find the global minimum.

**RL: the Bellman equation.** Define the value function V^π(s) = E_π[Σₜ γᵗ rₜ | s₀ = s]. It satisfies the Bellman equation:

    V^π(s) = E_{a~π(·|s), s'~T(·|s,a)} [r(s,a) + γ V^π(s')]

The optimal value V*(s) = max_π V^π(s) satisfies the Bellman optimality equation, obtained by replacing the expectation over π with a max:

    V*(s) = max_a E_{s'~T(·|s,a)} [r(s,a) + γ V*(s')]

Q-learning estimates Q*(s, a) = E[r + γ max_{a'} Q*(s', a')] via temporal difference updates and recovers the optimal policy as π*(s) = argmax_a Q*(s,a).

**Self-supervised: the pretext task framework.** Given unlabeled x, define a transformation τ that produces a "view" x̃ and a pseudo-label ỹ derived from x. Train h_θ to predict ỹ from x̃ using standard supervised loss. The underlying assumption: if h_θ solves the pretext task, the learned representations h_θ(x) are useful for downstream supervised tasks. For GPT, the pretext task is next-token prediction: x̃ is a prefix of a sentence, ỹ is the next token.

---

### L4

**The classical era (pre-2010).** Supervised learning dominated applied ML. Unsupervised methods (PCA, k-means, GMMs) were used for preprocessing and compression. RL was largely theoretical or applied to toy domains. The paradigm boundary was sharp: you either had labels or you didn't.

**The self-supervised revolution (2013-present).** Word2Vec (2013) showed that predicting surrounding words from a center word creates useful representations -- without any manual labels. BERT (2018) scaled this: mask 15% of tokens, predict the masked tokens, emerge with representations that transfer to nearly every NLP task. GPT (2018) took the autoregressive route: predict the next token. These approaches turned "unlabeled text on the internet" into a massive supervised training signal. The paradigm shift: pretraining on unlabeled data at scale, fine-tuning on small labeled datasets.

**RLHF: bridging RL and supervised pretraining.** InstructGPT (2022, Ouyang et al., arXiv:2203.02155) introduced the now-standard fine-tuning pipeline: (1) supervised fine-tuning on human demonstrations, (2) train a reward model from human pairwise comparisons, (3) fine-tune the LM with PPO to maximize the reward model. This is reinforcement learning where the "environment" is a human rater. Every major LLM (GPT-4, Claude, Gemini) uses some variant of this.

**Paradigm blurring.** Modern systems routinely combine all four paradigms. A language model is pretrained self-supervised, aligned with RL, fine-tuned supervised on domain data, and the representations it learns can cluster documents in an unsupervised sense. Asking "which paradigm is this?" is often the wrong question for modern systems.

**Foundation models and the label bottleneck.** The key insight of the 2020s: labeling data is expensive and slow; internet-scale unlabeled data is cheap and abundant. Self-supervised pretraining on unlabeled data extracts general representations, then a small amount of supervised fine-tuning specializes them. This decoupling broke the label bottleneck that had constrained applied ML for decades.

---

### L5

```python
import numpy as np

# Side-by-side: supervised (logistic regression) vs unsupervised (k-means)
# on the same 2D dataset. Shows how the same data looks from each paradigm.

rng = np.random.default_rng(0)
n = 150

# Generate 3 Gaussian clusters in 2D
means = np.array([[0.0, 0.0], [4.0, 0.0], [2.0, 3.5]])
true_labels = np.repeat([0, 1, 2], n // 3)
X = np.vstack([rng.normal(means[k], 0.9, (n // 3, 2)) for k in range(3)])

# ---- UNSUPERVISED: k-means (no labels used) ----
def kmeans(X, k, n_iter=100):
    idx = rng.choice(len(X), k, replace=False)
    centers = X[idx].copy()
    for _ in range(n_iter):
        dists = np.linalg.norm(X[:, None, :] - centers[None, :, :], axis=2)
        assign = np.argmin(dists, axis=1)
        for c in range(k):
            if (assign == c).any():
                centers[c] = X[assign == c].mean(axis=0)
    return assign, centers

km_labels, km_centers = kmeans(X, k=3)

# Cluster purity: best match between cluster ids and true labels (assignment problem)
def purity(pred, true, k):
    total = 0
    for c in range(k):
        mask = pred == c
        if mask.any():
            counts = np.bincount(true[mask], minlength=k)
            total += counts.max()
    return total / len(true)

km_purity = purity(km_labels, true_labels, 3)
print("=== UNSUPERVISED: k-means (k=3) ===")
print("No labels used during training.")
print("Learned cluster centers:")
for i, c in enumerate(km_centers):
    print("  cluster %d: (%.2f, %.2f)  [true mean: (%.1f, %.1f)]" % (
        i, c[0], c[1], means[i][0], means[i][1]))
print("Purity vs true labels: %.3f" % km_purity)
print()

# ---- SUPERVISED: logistic regression (uses true labels) ----
# One-vs-rest multiclass with softmax + gradient descent
def softmax(Z):
    E = np.exp(Z - Z.max(axis=1, keepdims=True))
    return E / E.sum(axis=1, keepdims=True)

def one_hot(y, k):
    Y = np.zeros((len(y), k))
    Y[np.arange(len(y)), y] = 1
    return Y

# Add bias column
X_b = np.hstack([X, np.ones((len(X), 1))])
W = np.zeros((3, 3))  # 3 classes x 3 features (x, y, bias)
Y_oh = one_hot(true_labels, 3)
lr = 0.05

for _ in range(300):
    logits = X_b @ W.T         # (n, 3)
    probs  = softmax(logits)   # (n, 3)
    grad   = (probs - Y_oh).T @ X_b / len(X)  # (3, 3)
    W -= lr * grad

pred_labels = np.argmax(X_b @ W.T, axis=1)
acc = (pred_labels == true_labels).mean()

print("=== SUPERVISED: logistic regression (uses all labels) ===")
print("Labels used: yes (all %d training examples)" % len(X))
print("Accuracy: %.3f" % acc)
print()

print("=== COMPARISON ===")
print("%-30s  %-12s  %-10s" % ("Paradigm", "Labels used", "Accuracy"))
print("-" * 56)
print("%-30s  %-12s  %.3f" % ("Unsupervised (k-means)", "none", km_purity))
print("%-30s  %-12s  %.3f" % ("Supervised (logistic reg.)", "all 150", acc))
print()
print("K-means discovers the clusters purely from geometry.")
print("Logistic regression uses labels to draw discriminative boundaries.")
print("On clean Gaussian clusters, unsupervised k-means can match or beat supervised --")
print("it aligns with the natural geometry, which here matches the labels exactly.")
print("Supervised methods pull ahead when the data is noisy or the structure is complex.")
```

---

### Common misconceptions

**"Self-supervised learning is unsupervised learning."** Self-supervised learning creates its own labels from the data structure (next token, masked token, rotation prediction) and then trains a supervised model on those pseudo-labels. The key difference: there is a well-defined prediction target and a standard loss. Calling it unsupervised muddles the formalism.

**"Reinforcement learning requires a simulator."** RL requires an environment that returns rewards for actions. Real environments work too: recommendation systems (each recommendation is an action, the click/skip is the reward), robot learning from physical hardware, or human raters (RLHF). Simulators are common because they're cheap and fast, not because they're required.

**"Semi-supervised learning always helps."** Adding unlabeled data helps only if the unlabeled data comes from the same distribution as the labeled data AND if the unlabeled distribution is informative about the decision boundary. If the unlabeled data is out-of-distribution, it can hurt. The smoothness assumption -- nearby points should have the same label -- must hold.

**"The paradigm choice is fixed by the problem."** Not always. Many problems can be cast multiple ways. Next-word prediction on text is self-supervised; generating text given a prompt given feedback from humans is RLHF; classifying sentiment in text is supervised. The same data can be used under different paradigms depending on what signal you're willing to use and at what cost.

**"Unsupervised learning has no objective."** It always has an objective -- maximize likelihood, minimize reconstruction error, maximize mutual information between views. What it lacks is an external label. The objective is either a property of the data distribution itself (density) or a downstream proxy (contrastive objectives).

---

### Papers

- LeCun, Y., Chopra, S., Hadsell, R., Ranzato, M. & Huang, F. -- A Tutorial on Energy-Based Learning. 2006. An early unified view of supervised, unsupervised, and structured prediction under a single energy framework. No arXiv ID (workshop paper).
- Devlin, J., Chang, M-W., Lee, K. & Toutanova, K. -- BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding. *NAACL 2019*. arXiv:1810.04805. The masked token prediction paradigm; launched the modern transfer-learning era in NLP.
- Radford, A., Wu, J., Child, R., Luan, D., Amodei, D. & Sutskever, I. -- Language Models are Unsupervised Multitask Learners. *OpenAI Blog*, 2019. The GPT-2 paper. Shows autoregressive language modeling as a self-supervised paradigm that transfers to many tasks zero-shot. No arXiv ID (tech report).
- Ouyang, L., Wu, J., Jiang, X. et al. -- Training Language Models to Follow Instructions with Human Feedback. *NeurIPS 2022*. arXiv:2203.02155. The InstructGPT paper; the canonical reference for RLHF applied to language models.
- Chapelle, O., Scholkopf, B. & Zien, A. (eds.) -- *Semi-Supervised Learning*. MIT Press, 2006. The canonical reference for the theoretical and algorithmic sides of semi-supervised learning. No arXiv ID.

---

### Study materials

- **Book:** Shalev-Shwartz & Ben-David, *Understanding Machine Learning* (Cambridge, 2014) -- Ch. 24-26 cover unsupervised learning and RL formally, connecting to the supervised framework.
- **Book:** Sutton & Barto, *Reinforcement Learning: An Introduction* (MIT Press, 2nd ed., 2018) -- Ch. 1-4 cover the RL framework. Free PDF on the authors' site.
- **Video:** Andrej Karpathy, "The Unreasonable Effectiveness of Recurrent Neural Networks" blog post (2015) -- intuitive motivation for self-supervised language modeling before "self-supervised" was common vocabulary.
- **Video:** Stanford CS224N (NLP with DL), Lecture 12+ on BERT/GPT for the self-supervised paradigm applied to language.
- **Visual:** The GPT-3 paper (arXiv:2005.14165) Figure 1 -- shows the three stages: pretraining, zero-shot, few-shot. Clear visual of how one pretrained model supports multiple downstream tasks.

---

### Read next

- [[2.3 Bias-Variance Tradeoff]] -- the decomposition of generalization error applies to supervised learning; understanding it requires having the supervised setup from 2.1-2.2.
- [[2.7 Classical Models]] -- covers the specific model families (linear, SVM, decision trees, k-means, GMMs) that instantiate these paradigms.
- [[3.1 The Neuron & the MLP]] -- the neural network hypothesis class; can be trained under any paradigm depending on the loss function used.
- [[4.1 Tokenization]] and [[4.2 Embeddings]] -- the self-supervised pretraining paradigm is what produced the token representations that transformers use.
- [[2.1 The Learning Problem]] -- the formal setup that makes the distinction between paradigms precise.

---

## 2.3 Bias-Variance Tradeoff

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[2.1 The Learning Problem]], [[1.3 Probability & Statistics]]
**Builds toward:** [[2.4 Regularization]], [[2.5 Data Splits & Validation]], [[3.4 Weight Initialization]]

---

### L1

A model can fail in two distinct ways, and they pull in opposite directions.

**Bias** is systematic error -- the model is consistently wrong in the same direction. A straight line fitted to a curved relationship will always be off, no matter how much data you give it. Bias comes from making assumptions that don't fit the true function.

**Variance** is inconsistency -- the model's output changes a lot depending on which training examples you happened to get. A degree-9 polynomial fitted to 10 noisy points will look completely different from another degree-9 polynomial fitted to 10 different noisy points. Variance comes from the model being too sensitive to the training data.

These two errors trade off against each other. A very simple model (say, a constant) has high bias (it ignores everything) but low variance (it always predicts the same thing regardless of training data). A very complex model has low bias (it can fit any function) but high variance (it's thrown around by noise in the data).

The noise in the data -- the part no model can remove -- is a third component. It's called irreducible error.

The goal of model selection is finding the complexity level that minimizes the sum: bias² + variance + irreducible noise.

---

### L2

For a regression problem with squared error loss and true underlying function f*(x), the expected test error of a model h_D (trained on dataset D drawn from P) at a single test point x is:

    E_D[(h_D(x) - y)²] = Bias(x)² + Var(x) + σ²

where:
- **Bias(x)** = E_D[h_D(x)] - f*(x) -- how far the average prediction is from the truth
- **Var(x)** = E_D[(h_D(x) - E_D[h_D(x)])²] -- how much the prediction fluctuates across different training sets
- **σ²** = E[(y - f*(x))²] -- irreducible noise in the labels themselves

The expected squared error is the sum of these three terms. The noise term σ² is constant for a given problem -- no model can beat it. The tradeoff is between bias² and variance.

**Why they trade off:** Increasing model complexity (more parameters, higher-degree polynomial, deeper network) typically decreases bias (the model can fit more complex true functions) but increases variance (the model is more sensitive to which training examples it saw). Decreasing complexity does the reverse.

**The classical U-shaped curve:** Plot test error vs model complexity. As complexity increases from very low to moderate, bias² falls faster than variance rises, so test error falls. Past the sweet spot, variance rises faster than bias² falls, so test error rises. The minimum is the bias-variance sweet spot.

---

### L3

**Derivation.** Fix a test point (x, y), where y = f*(x) + ε and ε ~ (0, σ²). Let h_D be a model trained on D. Expand the squared error:

    E_D,ε[(h_D(x) - y)²]
      = E_D,ε[(h_D(x) - f*(x) - ε)²]
      = E_D[(h_D(x) - f*(x))²] + σ²        (cross term vanishes: ε is independent of D)

Expand the remaining term by adding and subtracting E_D[h_D(x)] ≡ h̄(x):

    E_D[(h_D(x) - f*(x))²]
      = E_D[(h_D(x) - h̄(x) + h̄(x) - f*(x))²]
      = E_D[(h_D(x) - h̄(x))²] + (h̄(x) - f*(x))² + 2·E_D[(h_D(x) - h̄(x))]·(h̄(x) - f*(x))

The cross term vanishes since E_D[h_D(x) - h̄(x)] = 0 by definition of h̄(x). So:

    E[(h_D(x) - y)²] = (h̄(x) - f*(x))² + E_D[(h_D(x) - h̄(x))²] + σ²
                      =       Bias(x)²    +           Var(x)         + σ²

**Averaging over test points:**

    E_D,x,ε[(h_D(x) - y)²] = E_x[Bias(x)²] + E_x[Var(x)] + σ²

This is the decomposition of the true risk into its three components.

**Key properties.**
- Bias² is a function of the hypothesis class and the true function. It cannot be reduced by getting more data (only by changing H or changing the algorithm's inductive bias).
- Variance decreases with n: more training data → better estimates → lower variance. For many model families, variance scales as O(d/n) where d is the number of parameters.
- Noise σ² is irreducible: it's the inherent unpredictability of y given x in the data-generating process.

**The regularization connection.** Ridge regression (L2 penalty λ||θ||²) introduces bias -- the estimator is pulled toward zero -- in exchange for lower variance. The optimal λ trades off these two: as λ → 0, you recover OLS (zero bias, high variance in small data); as λ → ∞, you get the zero predictor (maximum bias, zero variance). The optimal λ minimizes the sum.

**Beyond squared error.** The decomposition in the exact form above holds only for squared loss. For classification with 0-1 loss or cross-entropy, analogous but not identical decompositions exist. The qualitative tradeoff (simple models underfit, complex models overfit) holds broadly, but "bias + variance = expected error" is a squared-loss statement.

---

### L4

**Classical era.** The bias-variance decomposition was stated clearly by Geman, Bienenstock & Doursat (1992, Neural Computation) in the context of neural networks -- noting that early stopping, weight decay, and ensembling could reduce variance at the cost of increased bias. Hastie, Tibshirani & Friedman's *Elements of Statistical Learning* (2001) made it the central organizing concept of supervised ML. For a decade it was the lens through which every model choice was analyzed.

**The classical prescription.** Keep model complexity matched to data size. With n data points, don't use more than ~sqrt(n) or n/10 features (rough rules of thumb). Cross-validate to find the sweet spot. Regularize if you must use complex models.

**Double descent: the classical story breaks down.** Belkin et al. (2018, arXiv:1812.11118) showed that if you keep adding parameters past the point where the model interpolates the training data, test error starts falling again. This produces a double-U curve: the classical U on the left (underfitting → sweet spot → overfitting) and a second descent on the right (overparameterized regime). The interpolation threshold -- where parameters ≈ training data size -- is the peak of the second hump.

Deep neural networks in practice sit firmly in the overparameterized regime (billions of parameters, millions of data points). Empirically, test error is NOT high there -- it's low. This doesn't contradict bias-variance; it means the variance in the overparameterized regime is surprisingly well-controlled by SGD's implicit regularization.

**Benign overfitting.** For linear models with high-dimensional data, interpolating perfectly (zero training loss) can still generalize if the data has high effective rank -- the signal is spread over many directions and the noise is absorbed into the redundant dimensions without corrupting the signal. The decomposition still applies; it's just that the variance in the overparameterized regime is lower than classical theory predicts.

**Bias-variance in ensembles.** Averaging k independent predictors reduces variance by factor k (each predictor's variance contributes 1/k) while leaving bias unchanged. This is why random forests outperform single trees: the ensemble reduces variance at no bias cost, as long as the trees are sufficiently decorrelated.

---

### L5

```python
import numpy as np

# Monte Carlo bias-variance decomposition.
# f*(x) = sin(2*pi*x), labels y = f*(x) + N(0, sigma^2).
# We train polynomial regressors of different degrees on many independent
# training sets and estimate bias^2, variance, and noise separately.
# Claim: bias^2 + variance + sigma^2 should match measured test MSE.
# Caveat: at high variance, finite n_datasets introduces MC sampling error.

rng = np.random.default_rng(42)
n_train    = 20
n_datasets = 500
sigma      = 0.3
x_te       = np.linspace(0.05, 0.95, 20)   # fixed test grid
f_te       = np.sin(2 * np.pi * x_te)       # noiseless ground truth

bayes_risk = sigma ** 2   # = 0.09

print("f*(x) = sin(2*pi*x) | n_train=%d | n_datasets=%d | sigma=%.1f" % (
    n_train, n_datasets, sigma))
print("Bayes risk = sigma^2 = %.4f" % bayes_risk)
print()
header = "%-7s | %8s | %8s | %8s | %8s | %8s"
row    = "deg=%2d  | %8.4f | %8.4f | %8.4f | %8.4f | %8.4f"
print(header % ("degree", "bias^2", "variance", "b2+v+n2", "measured", "gap"))
print("-" * 73)

for deg in [1, 3, 5, 7, 9, 11]:
    all_preds  = np.zeros((n_datasets, len(x_te)))
    all_mse    = np.zeros(n_datasets)

    for i in range(n_datasets):
        x_tr = rng.uniform(0, 1, n_train)
        y_tr = np.sin(2 * np.pi * x_tr) + rng.normal(0, sigma, n_train)
        p = np.polynomial.polynomial.Polynomial.fit(x_tr, y_tr, deg)
        y_hat = p(x_te)
        all_preds[i] = y_hat
        # Measured MSE: predictions vs noisy test labels
        y_te_noisy = f_te + rng.normal(0, sigma, len(x_te))
        all_mse[i] = np.mean((y_hat - y_te_noisy) ** 2)

    mean_pred = all_preds.mean(axis=0)        # h_bar(x)
    bias_sq   = float(np.mean((mean_pred - f_te) ** 2))
    variance  = float(np.mean(all_preds.var(axis=0)))
    noise     = bayes_risk
    predicted = bias_sq + variance + noise
    measured  = float(all_mse.mean())

    print(row % (deg, bias_sq, variance, predicted, measured, measured - predicted))

print()
print("At low degrees: bias^2 dominates (model is too simple).")
print("At degree 3-5: near the sweet spot for sin(2*pi*x) with n=20.")
print("At high degrees: variance explodes; MC gap grows too (sampling artifact).")
print("Irreducible noise floor is always sigma^2 = %.4f." % bayes_risk)
print()

# Show the ensemble trick: averaging reduces variance
print("Ensemble effect on degree-9 (average k independent fits):")
deg = 9
for k in [1, 5, 20, 100]:
    # Estimated variance of ensemble = variance_single / k (if uncorrelated)
    # Bias stays the same
    preds_k = np.zeros((n_datasets // k, len(x_te)))
    for i in range(n_datasets // k):
        ensemble_preds = []
        for j in range(k):
            x_tr = rng.uniform(0, 1, n_train)
            y_tr = np.sin(2 * np.pi * x_tr) + rng.normal(0, sigma, n_train)
            p = np.polynomial.polynomial.Polynomial.fit(x_tr, y_tr, deg)
            ensemble_preds.append(p(x_te))
        preds_k[i] = np.mean(ensemble_preds, axis=0)
    mean_k = preds_k.mean(axis=0)
    var_k = float(np.mean(preds_k.var(axis=0)))
    bias_k = float(np.mean((mean_k - f_te) ** 2))
    print("  k=%3d members: bias^2=%.4f  variance=%.4f  predicted_risk=%.4f" % (
        k, bias_k, var_k, bias_k + var_k + bayes_risk))
print("Variance falls roughly as 1/k; bias is unchanged. This is bagging in a nutshell.")
```

---

### Common misconceptions

**"High bias means bad on training data."** Not necessarily. High-variance models can also have high training accuracy (they memorize training data). Bias is about the expected prediction across many training sets -- a model can be consistently wrong (high bias) while fitting any individual training set well (which is variance doing the work).

**"Reducing variance always hurts bias."** This is the classical tradeoff, but it's not universal. Bagging (averaging multiple high-variance models) reduces variance without increasing bias. Larger datasets reduce variance without touching bias. The tradeoff is not an identity -- you can sometimes get both.

**"Neural networks have high variance."** Large neural networks trained with SGD and weight decay have surprisingly well-controlled variance in practice. SGD's implicit regularization and the geometry of the loss landscape constrain the variance more than the raw parameter count suggests. The classical prediction (huge model = huge variance) is wrong for deep networks with careful training.

**"The U-shaped curve is universal."** The U-shaped test error curve holds in many classical settings. Modern overparameterized models show double descent: a second descent after the interpolation threshold. The bias-variance tradeoff still holds; what changes is the shape of the variance curve in the overparameterized regime.

**"More data reduces bias."** More data reduces variance (for a fixed model class), not bias. Bias is set by the mismatch between the hypothesis class H and the true function f*. If H can't represent f*, no amount of data fixes that -- you need a richer H.

---

### Papers

- Geman, S., Bienenstock, E. & Doursat, R. -- Neural Networks and the Bias/Variance Dilemma. *Neural Computation*, 4(1):1-58, 1992. The first clear statement of the decomposition in the neural network context. Pre-arXiv; no arXiv ID.
- Hastie, T., Tibshirani, R. & Friedman, J. -- *The Elements of Statistical Learning* (2nd ed., Springer, 2009), Ch. 7. The canonical textbook treatment. Free PDF at the authors' site.
- Belkin, M., Hsu, D., Ma, S. & Mandal, S. -- Reconciling Modern Machine-Learning Practice and the Classical Bias-Variance Trade-Off. *PNAS*, 116(32):15849-15854, 2019. arXiv:1812.11118. The double-descent paper.
- Breiman, L. -- Bagging Predictors. *Machine Learning*, 24:123-140, 1996. Shows that averaging independently trained models reduces variance without increasing bias. Pre-arXiv; no arXiv ID.
- Nakkiran, P., Kaplun, G., Bansal, Y., Yang, T., Barak, B. & Sutskever, I. -- Deep Double Descent: Where Bigger Models and More Data Hurt. *ICLR 2020*. arXiv:1912.02292. Empirical verification of double descent at scale.

---

### Study materials

- **Book:** Hastie, Tibshirani & Friedman, *The Elements of Statistical Learning* (2009) -- Ch. 7 (Model Assessment and Selection) contains the cleanest textbook treatment of bias-variance and the U-curve.
- **Book:** Shalev-Shwartz & Ben-David, *Understanding Machine Learning* (Cambridge, 2014) -- Ch. 5 covers the tradeoff from a PAC-learning angle.
- **Video:** Stanford CS229, Lecture on Bias-Variance. Andrew Ng walks through the tradeoff with clear visualizations of the U-curve.
- **Blog:** Scott Fortmann-Roe, "Understanding the Bias-Variance Tradeoff" (2012) -- widely cited; includes interactive visualizations at scott.fortmann-roe.com/docs/BiasVariance.html.
- **Visual:** The Caltech CS156 Learning from Data lecture on overfitting (Lecture 11) -- shows the tradeoff in the polynomial regression context with animated fits.

---

### Read next

- [[2.4 Regularization]] -- the main tool for controlling variance by adding a penalty on model complexity to the empirical risk.
- [[2.5 Data Splits & Validation]] -- cross-validation estimates the point on the bias-variance curve for each model, allowing you to choose model complexity without access to true risk.
- [[3.8 Gradient Pathologies]] -- vanishing/exploding gradients in deep networks are related to the variance of activations across layers.
- [[3.6 Regularization in DL]] -- dropout, batch norm, and early stopping are all bias-variance management strategies for deep networks.
- [[2.1 The Learning Problem]] -- the generalization gap that bias-variance decomposes is the same gap introduced formally there.


---

## 2.4 Regularization

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[2.1 The Learning Problem]], [[2.3 Bias-Variance Tradeoff]], [[1.5 Optimization]]
**Builds toward:** [[2.5 Data Splits & Validation]], [[3.6 Regularization in DL]], [[4.7 Residuals & Normalization]]

---

### L1

Regularization is any technique that makes a model generalize better by penalizing complexity. The word sounds fancy, but the idea is intuitive: if two models fit your training data equally well, prefer the simpler one.

The most common forms add a penalty term to the loss function. Instead of minimizing just "how wrong am I on the training set," you minimize "how wrong am I on the training set, PLUS how complex is my model." Complexity gets a price tag, so the model doesn't just chase noise.

**L2 regularization (Ridge):** penalizes large weights. A weight of 5.0 costs more than a weight of 0.5. The model learns to spread evidence across many small weights rather than betting everything on one.

**L1 regularization (Lasso):** penalizes the total magnitude of weights. It has a special property: it drives unimportant weights exactly to zero. If you have 100 features but only 10 actually matter, L1 will zero out the other 90 automatically. L2 won't -- it just makes them small.

Other forms of regularization don't touch the loss function at all. Dropout randomly disables neurons during training so the network can't rely on any single path. Early stopping halts training before the model has a chance to overfit. Data augmentation creates more training variety so the model sees a harder, richer version of the task.

All of these push in the same direction: reduce the gap between training performance and test performance.

---

### L2

The regularized objective adds a penalty R(θ) to the empirical risk:

    L(θ) = R̂(θ) + λ · R(θ)

where λ ≥ 0 controls the strength of regularization.

**L2 regularization (Ridge / weight decay in SGD):**

    R(θ) = (1/2)||θ||₂² = (1/2) Σⱼ θⱼ²

Gradient: ∇_θ [λ R(θ)] = λθ. SGD update: θ ← θ - η(g + λθ) = (1 - ηλ)θ - ηg. The factor (1 - ηλ) shrinks weights toward zero each step. This is why L2 reg in SGD and weight decay are identical -- the gradient contribution λθ and the direct shrinkage ηλθ are the same operation. They are NOT the same under Adam (see L4).

**L1 regularization (Lasso):**

    R(θ) = ||θ||₁ = Σⱼ |θⱼ|

L1 is not differentiable at θⱼ = 0, so gradient descent doesn't directly apply. Coordinate descent with the subgradient yields the soft-thresholding update:

    θⱼ* = sign(zⱼ) · max(|zⱼ| - λ, 0)

where zⱼ is the unconstrained coordinate-wise optimum. For |zⱼ| < λ, the result is exactly 0 -- the penalty overwhelms the data fit for that feature, so the model zeros it out. This is the source of L1's sparsity.

**Dropout.** During training, each neuron is kept active with probability p and zeroed with probability 1-p. At test time, all neurons are active and outputs are scaled by p. This is not a loss penalty but a noise injection that prevents co-adaptation -- neurons can't rely on specific other neurons always being there, forcing robust independent representations. Srivastava et al. (2014) showed it is approximately equivalent to averaging an exponential number of different network architectures at test time.

**Label smoothing.** Instead of training against hard one-hot targets y ∈ {0,1}^K, use soft targets ỹ = (1-ε)y + ε/K. The model is penalized for being too confident, reducing overfit to spurious patterns in label assignment. Acts as a form of output regularization with a clear KL-divergence interpretation.

---

### L3

**Ridge closed form.** For linear regression with L2 regularization and objective (1/2n)||y - Xθ||² + (λ/2)||θ||²:

    ∇_θ L = -(1/n) X'(y - Xθ) + λθ = 0
    (X'X/n + λI) θ = X'y/n
    θ_ridge = (X'X/n + λI)^{-1} X'y/n

The matrix (X'X/n + λI) is always invertible (positive definite for any λ > 0), even when X'X is rank-deficient. This solves the multicollinearity problem: when features are highly correlated, X'X is nearly singular and OLS is numerically unstable. Ridge's λI addition stabilizes it.

**Lasso soft-thresholding derivation.** For the coordinate-wise minimum of (1/(2n))||y - Xθ||² + λ||θ||₁, holding all θⱼ, j≠k fixed, let zₖ = (1/n) Xₖ'rₖ be the one-dimensional OLS estimate where rₖ = y - X_{-k}θ_{-k}. The subgradient condition gives:

    ∂/∂θₖ [(θₖ - zₖ)² / 2 + λ|θₖ|] = 0
    θₖ - zₖ + λ · ∂|θₖ| ∋ 0

The solution is the soft-thresholding operator:
    θₖ* = sign(zₖ) max(|zₖ| - λ, 0)

For |zₖ| ≤ λ: the subdifferential ∂|θₖ|@0 contains [-1,1], so θₖ = 0 satisfies the condition. Geometrically: the L1 ball's corners sit on the coordinate axes, and contours of the OLS objective are ellipsoids that touch the L1 ball at corners -- exactly at sparse solutions.

**MAP interpretation.** Regularized MLE = MAP estimation with a prior on θ:
- L2 regularization ↔ Gaussian prior: θ ~ N(0, σ²_prior I), giving -λ||θ||² term with λ = σ²/(2σ²_prior)
- L1 regularization ↔ Laplace prior: θ ~ Laplace(0, b), giving -λ||θ||₁ term with λ = σ²/b

The Laplace prior has heavier tails than Gaussian, which assigns higher prior probability to both very small and very large θ values. But the tall sharp peak at 0 is what drives sparsity: it's cheaper under the prior to be exactly zero than to be slightly nonzero.

**Weight decay is not L2 under Adam.** In SGD, the gradient of (λ/2)||θ||² contributes λθ to the update, which equals direct weight decay ηλθ. Under Adam, the L2 gradient term λθ enters the first and second moment estimates m and v, which then adaptively scale it. The effective update becomes:

    θ ← θ - η · m̂ / (sqrt(v̂) + ε)

where m̂ and v̂ incorporate the λθ contribution. The effective weight decay per parameter is λ / (sqrt(v̂) + ε), which varies across parameters depending on gradient history. For parameters with large v̂ (high-gradient-variance features), the effective decay is smaller -- L2 with Adam under-regularizes high-activity parameters. AdamW decouples: apply weight decay directly (θ ← (1-ηλ)θ) before the Adam step, so decay is uniform.

---

### L4

**Historical origins.** Ridge regression was introduced by Hoerl & Kennard (1970) for ill-conditioned linear systems. Tibshirani's Lasso (1996) added sparsity via the L1 penalty and a convex optimization formulation, which was a breakthrough because it made variable selection automatic and computationally tractable (unlike subset selection, which is NP-hard). The elastic net (Zou & Hastie, 2005) combined L1 and L2.

**Dropout (2014).** Srivastava et al. proposed dropout as a form of ensemble averaging -- at each forward pass, you're training a thinned network; at test time, you're implicitly averaging exponentially many networks. It became standard in image classification but fell out of fashion in transformers, where attention already provides a form of adaptive routing.

**Implicit regularization of SGD.** The understanding of what regularizes modern deep networks shifted after 2017. Explicit penalties like L2/dropout help but aren't the full story. SGD itself provides implicit regularization by preferring flat minima (small gradient steps in the loss landscape) over sharp minima. The choice of batch size, step size, and the noise profile of gradients all matter. This is why modern practice uses both explicit (weight decay) and implicit (small batch SGD) regularization.

**AdamW (2017, Loshchilov & Hutter).** Identified the discrepancy between L2 regularization and weight decay under adaptive optimizers. AdamW, which decouples weight decay from the adaptive gradient scaling, became standard for transformer training: GPT-2, BERT, and all successors use AdamW with weight decay 0.1-0.01, NOT L2 regularization.

**Label smoothing in transformers.** The original transformer (Vaswani et al., 2017) used label smoothing with ε=0.1, which Müller et al. (2019) showed improves calibration and accuracy simultaneously by preventing the model from accumulating probability mass too aggressively on the highest-logit class.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)
n, d = 60, 30

# True sparse signal: only 4 of 30 features matter
w_true = np.zeros(d)
w_true[[3, 9, 17, 24]] = [2.5, -1.8, 3.0, -2.2]

X = rng.normal(0, 1, (n, d))
y = X @ w_true + rng.normal(0, 0.5, n)

def ridge(X, y, lam):
    n, d = X.shape
    return np.linalg.solve(X.T @ X / n + lam * np.eye(d), X.T @ y / n)

def lasso_cd(X, y, lam, n_iter=500):
    # Coordinate descent for (1/2n)||y-Xw||^2 + lam*||w||_1
    n, d = X.shape
    w = np.zeros(d)
    for _ in range(n_iter):
        for j in range(d):
            # Residual with feature j added back
            r = y - X @ w + X[:, j] * w[j]
            z = X[:, j] @ r / n
            # Soft thresholding
            w[j] = np.sign(z) * max(abs(z) - lam, 0)
    return w

print("Sparse recovery: L1 (Lasso) vs L2 (Ridge)")
print("True support: features 3, 9, 17, 24  |  n=%d, d=%d" % (n, d))
print()

for lam in [0.05, 0.15, 0.40]:
    w_r = ridge(X, y, lam)
    w_l = lasso_cd(X, y, lam)

    # Count "detected" features: weight magnitude > threshold
    thresh = 0.2
    ridge_detected = set(np.where(np.abs(w_r) > thresh)[0])
    lasso_detected = set(np.where(np.abs(w_l) > thresh)[0])
    true_support   = {3, 9, 17, 24}

    ridge_prec = len(ridge_detected & true_support) / max(len(ridge_detected), 1)
    lasso_prec = len(lasso_detected & true_support) / max(len(lasso_detected), 1)
    ridge_rec  = len(ridge_detected & true_support) / 4
    lasso_rec  = len(lasso_detected & true_support) / 4

    print("lambda=%.2f" % lam)
    print("  Ridge | nonzero: %2d | precision: %.2f | recall: %.2f" % (
        len(ridge_detected), ridge_prec, ridge_rec))
    print("  Lasso | nonzero: %2d | precision: %.2f | recall: %.2f" % (
        len(lasso_detected), lasso_prec, lasso_rec))
    print()

print("Ridge never zeros out features -- it shrinks but spreads.")
print("Lasso zeros out irrelevant features -- it selects the support.")
print()

# Show weight decay vs L2 under Adam
# Two weights start at 1.0. Their loss gradients only flip sign, so on average
# the loss pulls neither weight anywhere and any shrinking comes from the regularizer.
# The first weight sees gradients of size 0.1, the second sees gradients of size 10.
print("Weight decay vs L2 under Adam (two weights, both start at 1.0)")
print()

def adam(scales, lam, decoupled, lr=0.01, steps=500):
    b1, b2, eps = 0.9, 0.999, 1e-8
    w = np.ones(len(scales)); m = np.zeros(len(scales)); v = np.zeros(len(scales))
    for t in range(1, steps + 1):
        g = scales * (1 if t % 2 else -1)
        if decoupled:
            w = (1 - lr * lam) * w  # AdamW: decay applied directly, before the Adam step
        else:
            g = g + lam * w         # L2: the penalty goes through m and v like any gradient
        m = b1 * m + (1 - b1) * g
        v = b2 * v + (1 - b2) * g * g
        m_hat = m / (1 - b1 ** t)
        v_hat = v / (1 - b2 ** t)
        w = w - lr * m_hat / (np.sqrt(v_hat) + eps)
    return w

scales = np.array([0.1, 10.0])
print("gradient size:   %8.1f %8.1f" % tuple(scales))
print("Adam + L2:   w = %8.3f %8.3f" % tuple(adam(scales, 0.1, decoupled=False)))
print("AdamW:       w = %8.3f %8.3f" % tuple(adam(scales, 0.1, decoupled=True)))
print()
print("Adam + L2 divides the penalty by sqrt(v), so the weight with large")
print("gradients is barely regularized. AdamW shrinks both by the same factor.")
```

---

### Common misconceptions

**"L2 and weight decay are always equivalent."** They are equivalent under SGD (and other non-adaptive optimizers). Under Adam, L2 regularization feeds the weight penalty through the adaptive gradient scaling, which under-regularizes high-variance parameters. AdamW applies the decay directly and uniformly. This is the bug that motivated Loshchilov & Hutter (2017).

**"Dropout prevents overfitting by adding noise."** Noise is the mechanism, but ensemble averaging is the interpretation. At test time, no noise is added -- the full network runs with scaled weights, which approximates the geometric mean of exponentially many dropout masks. The regularization comes from the model never being able to rely on a fixed path.

**"More regularization is always better."** More regularization always reduces variance, but it increases bias. Regularizing too strongly (λ too large) gives you a model that ignores the data entirely -- every weight is pulled to zero. The right λ minimizes the sum of bias² and variance, which you estimate via cross-validation.

**"L1 always produces sparser solutions than L2."** It does at the optimum. But coordinate descent for lasso can be slow to converge, and in finite iterations you may see many small but nonzero weights. The sparsity property is of the global optimum, not the intermediate iterates.

**"Regularization is only for small datasets."** Modern large models use aggressive weight decay (λ = 0.1 in many transformer training recipes) even with billions of training tokens. At scale, regularization prevents the loss surface from developing sharp minima that generalize poorly, not just from memorizing training examples.

---

### Papers

- Hoerl, A.E. & Kennard, R.W. -- Ridge Regression: Biased Estimation for Nonorthogonal Problems. *Technometrics*, 12(1):55-67, 1970. Introduced L2 regularization for linear regression. Pre-arXiv; no arXiv ID.
- Tibshirani, R. -- Regression Shrinkage and Selection via the Lasso. *JRSS-B*, 58(1):267-288, 1996. The Lasso paper: L1 penalty, soft thresholding, automatic variable selection. Pre-arXiv; no arXiv ID.
- Srivastava, N., Hinton, G., Krizhevsky, A., Sutskever, I. & Salakhutdinov, R. -- Dropout: A Simple Way to Prevent Neural Networks from Overfitting. *JMLR*, 15:1929-1958, 2014. No arXiv ID (published directly in JMLR).
- Loshchilov, I. & Hutter, F. -- Decoupled Weight Decay Regularization. *ICLR 2019*. arXiv:1711.05101. Shows that L2 regularization and weight decay diverge under Adam; introduces AdamW.
- Müller, R., Kornblith, S. & Hinton, G. -- When Does Label Smoothing Help? *NeurIPS 2019*. arXiv:1906.02629. Provides the theoretical and empirical analysis of label smoothing as regularization.

---

### Study materials

- **Book:** Hastie, Tibshirani & Friedman, *The Elements of Statistical Learning* (2009) -- Ch. 3 (ridge, lasso, elastic net) and Ch. 4 (regularization paths). The canonical technical reference.
- **Book:** Bishop, *Pattern Recognition and Machine Learning* (Springer, 2006) -- Ch. 3.3 covers regularization as MAP estimation (Gaussian/Laplace priors). Clear derivations.
- **Video:** Stanford CS229 (Andrew Ng) regularization lecture -- walks through the intuition and L2 math cleanly.
- **Blog:** Distill.pub "Regularization for Simplicity" -- interactive visualizations of L1 vs L2 constraint regions and how they touch the OLS ellipsoid.
- **Visual:** The lasso constraint region (L1 ball in 2D) is a diamond with corners on the axes. The OLS ellipsoid touches the diamond at a corner, which is a sparse solution. The L2 ball is a circle with no corners; the optimum is generally not sparse. This picture is in virtually every ML textbook.

---

### Read next

- [[2.5 Data Splits & Validation]] -- cross-validation is how you select λ without leaking test information.
- [[2.3 Bias-Variance Tradeoff]] -- regularization trades variance for bias; the tradeoff is the theoretical reason regularization helps generalization.
- [[3.6 Regularization in DL]] -- dropout, batch normalization, early stopping, and stochastic depth for neural networks.
- [[1.5 Optimization]] -- AdamW, the standard optimizer for transformer training, is defined by the decoupled weight decay introduced in this node.
- [[4.7 Residuals & Normalization]] -- layer norm and residual connections in transformers act as implicit regularization on the signal magnitude.

---

## 2.5 Data Splits & Validation

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[2.1 The Learning Problem]], [[2.3 Bias-Variance Tradeoff]]
**Builds toward:** [[2.6 Evaluation Metrics]], [[2.4 Regularization]]

---

### L1

You can't trust a score computed on the data you trained with. A student who memorizes the answers to last year's exam will score 100% on that exam but fail any new questions. The same is true for ML models: evaluating on training data tells you how well the model memorized, not how well it will perform in the world.

The solution is simple in principle: keep some data separate and don't let the model see it during training. Evaluate only on that held-out data.

The problem is that in practice you also need to make decisions during development -- which features to use, how complex the model should be, when to stop training. If you use the held-out test set to guide those decisions, you've effectively "trained" on the test set too. The score is no longer trustworthy.

The standard answer is a three-way split:

- **Training set**: what the model actually trains on.
- **Validation set** (also called dev set): used during development to make decisions about model choices. You're allowed to look at validation performance and adjust.
- **Test set**: locked away until the very end. Used exactly once to report the final number. If you look at it to make decisions, it's contaminated.

When your data is small, a single validation split wastes too much. **K-fold cross-validation** solves this: split the data into k parts, train on k-1 and validate on the remaining 1, rotate through all k possibilities, and average the results. You use all your data for both training and validation, just not at the same time.

---

### L2

**The holdout method.** Split the dataset S into S_train (fraction 1-p) and S_val (fraction p). Train h on S_train, evaluate R̂_val(h) = (1/|S_val|) Σ_{(x,y)∈S_val} ℓ(h(x),y). R̂_val is an unbiased estimator of the true risk R(h) -- but a noisy one; its variance is O(1/|S_val|).

The tradeoff: a larger validation set gives a lower-variance estimate but leaves less data for training. Typical splits: 70/15/15 or 60/20/20 (train/val/test) for medium datasets; larger datasets can afford smaller val/test fractions.

**K-fold cross-validation.** Partition S randomly into k disjoint folds F₁,...,Fₖ of equal size. For each i ∈ {1,...,k}:
- Train h_i on S \ Fᵢ (all data except fold i)
- Evaluate error eᵢ = (1/|Fᵢ|) Σ_{(x,y)∈Fᵢ} ℓ(h_i(x), y)

The k-fold CV estimate: CV_k = (1/k) Σᵢ eᵢ

This estimate is nearly unbiased because each model is trained on (k-1)/k of the data, close to the full dataset. As k → n (leave-one-out, LOO), bias is essentially zero but computation cost is O(n) model fits.

**Stratified k-fold.** For classification, ensure each fold has the same class proportions as the full dataset. Without stratification, an unlucky fold with no minority-class examples gives a misleading score.

**Group splits.** A random split treats every row as a separate case. Often they aren't: forty scans come from one patient, two hundred orders from one customer, a reading a day from one farm. Put some of a patient's scans in training and the rest in validation, and the model can score well by recognizing the patient instead of the disease. If the model has to work on patients it has never met, choose whole patients for validation and keep all of a patient's rows on one side. In scikit-learn that is `GroupKFold` or `GroupShuffleSplit`.

**Splits for a forecast.** If the model will predict the future, split by date as well: train on rows dated before a cutoff, test on rows from the cutoff on. Then check when each feature was written down, because that can be later than the date on its row -- a harvest total filled in the next month, a diagnosis code added at discharge. A forecast made on Monday can't use a number recorded on Thursday. Rebuild such a row from what was known that day, or drop it. If a feature always arrives late, leave the whole feature out, because you won't have it when you forecast either. Check the answers too: when you forecast 30 days ahead, the last 30 days of rows before the cutoff have answers nobody knew yet at the cutoff, so keep those rows out of training.

When the model must handle new farms *and* new days, both rules apply at once: train on the other farms before the cutoff, test on the held-out farms from the cutoff on. Leave out the rows that fit neither side. The held-out farms' old rows would teach the model about the farms it is tested on, and the other farms' later rows would teach it about the days it is tested on. You lose some data and get a score you can believe.

**Nested CV for model selection.** When using CV to both select a model AND evaluate it, a single CV loop is biased (you've fit the hyperparameters to the validation folds). Nested CV uses an outer loop for unbiased performance estimation and an inner loop for hyperparameter selection. Computationally expensive (k_outer × k_inner model fits) but gives a statistically valid number.

---

### L3

**Bias of the k-fold estimator.** Let θ be a model trained on n samples. The k-fold estimator trains on n(k-1)/k samples and evaluates on n/k. If the learning algorithm's risk decreases as R(n) for n training samples:

    Bias(CV_k) ≈ R(n(k-1)/k) - R(n)

For most learning algorithms, R(n) is a decreasing convex function (diminishing returns to data). The bias is negative (CV underestimates how well the full-data model would perform) and decreases as k increases. LOO (k=n) has near-zero bias.

**Variance of the k-fold estimator.** The k fold errors e₁,...,eₖ are not independent: each pair of folds shares n(k-2)/k training examples, introducing correlation ρ ≈ (k-2)/(k-1) between fold errors. The variance of CV_k:

    Var(CV_k) = σ²/k + ρ σ² (1 - 1/k)

where σ² is the per-fold variance. The correlation term dominates for large k -- contrary to the expectation that more folds always give lower variance. LOO (k=n) has maximum inter-fold correlation and often higher variance than 5- or 10-fold CV, despite lower bias.

**The 5- or 10-fold compromise.** Kohavi (1995) empirically showed that k=10 provides a good bias-variance balance across a range of datasets and models. The intuition: enough folds to reduce bias below other sources of noise, but not so many that inter-fold correlation inflates variance.

**Adaptive data analysis and the contaminated test set.** If you look at the test set to make t decisions (each decision is "does A do better than B on the test set?"), the test set's evaluations are no longer independent. Dwork et al. (2015) showed that after t adaptive queries to a test set of size n, the maximum generalization error you can certifiably bound grows as O(sqrt(t log(1/δ) / n)). For a leaderboard with 1000 teams each submitting 10 guesses (t = 10,000), a test set of 10,000 examples is genuinely insufficient.

**The bootstrap.** An alternative to k-fold: repeatedly sample n examples with replacement from S, use non-sampled examples (the "out-of-bag" examples, ~36.8% of S on average) as the validation set. The bootstrap estimate has higher variance than LOO but is also used for confidence intervals (the .632 bootstrap corrects for the reduced effective training size).

---

### L4

**Historical note.** The idea of held-out evaluation is as old as ML itself, but k-fold was formalized and studied systematically by Kohavi (1995) in "A Study of Cross-Validation and Bootstrap for Accuracy Estimation and Model Selection." This paper is the source of the "use k=10" recommendation and the first systematic comparison of holdout, LOO, and k-fold.

**The multiple comparison problem and benchmarks.** By 2015, major ML benchmarks (ImageNet, GLUE, SuperGLUE) began showing signs of overfitting to the test set -- not by any individual team, but collectively. Hundreds of teams evaluating against the same test set, making decisions based on public leaderboard rankings, effectively created an adaptive data analysis problem. Performance on the benchmark no longer reflected real-world performance. This motivated:
- Blind test sets (held by organizers, never released)
- Checkpointed evaluation (limited submission frequency)
- Dynamic benchmarks that regenerate or rotate examples

**LLM evaluation contamination (2023-present).** A related problem: LLMs are pretrained on internet-scale text that likely contains answers to evaluation benchmarks. A model that "sees" MMLU questions during pretraining will score higher on MMLU not because it generalizes better, but because it has memorized the answers. "Data contamination" is now a standard concern in LLM evaluation papers, with protocols for detecting and reporting it.

**Practical guidance at scale.** For very large datasets (>10M examples), a fixed holdout split (rather than k-fold) is standard -- the dataset is large enough that a small holdout fraction gives a low-variance estimate, and k-fold's computational cost (k full training runs) is prohibitive. For small/medium datasets (<10K), k-fold is strongly preferred.

---

### L5

```python
import numpy as np

# Demonstrates: k-fold CV from scratch, bias-variance of estimator,
# and the contaminated-test-set failure mode.

rng = np.random.default_rng(42)
n = 200
sigma = 0.4

x = rng.uniform(0, 1, n)
y = np.sin(2 * np.pi * x) + rng.normal(0, sigma, n)

# True test MSE: large independent holdout approximates the true risk
x_te_large = rng.uniform(0, 1, 5000)
y_te_large = np.sin(2 * np.pi * x_te_large) + rng.normal(0, sigma, 5000)

def fit_mse(x_tr, y_tr, x_va, y_va, deg):
    p = np.polynomial.polynomial.Polynomial.fit(x_tr, y_tr, deg)
    return float(np.mean((p(x_va) - y_va) ** 2))

def kfold_cv(x, y, k, deg, rng_seed=0):
    idx = np.random.default_rng(rng_seed).permutation(len(x))
    fold_size = len(x) // k
    scores = []
    for i in range(k):
        va_idx = idx[i * fold_size:(i + 1) * fold_size]
        tr_idx = np.setdiff1d(idx, va_idx)
        scores.append(fit_mse(x[tr_idx], y[tr_idx], x[va_idx], y[va_idx], deg))
    return np.array(scores)

deg = 3
p_full = np.polynomial.polynomial.Polynomial.fit(x, y, deg)
true_risk = float(np.mean((p_full(x_te_large) - y_te_large) ** 2))
train_risk = float(np.mean((p_full(x) - y) ** 2))

print("Degree-%d polynomial | n=%d | sigma=%.1f" % (deg, n, sigma))
print("Training MSE    : %.4f  (optimistic -- evaluated on training data)" % train_risk)
print("True test MSE   : %.4f  (5000-sample holdout approximating true risk)" % true_risk)
print()

print("k-fold CV estimates (mean +/- std over folds):")
print("%-12s | %9s | %9s | %9s" % ("method", "mean", "std", "bias vs true"))
print("-" * 50)
for k in [2, 5, 10, n]:
    label = "LOO" if k == n else "%d-fold" % k
    folds = kfold_cv(x, y, k, deg)
    mean, std = folds.mean(), folds.std()
    print("%-12s | %9.4f | %9.4f | %+9.4f" % (
        label, mean, std, mean - true_risk))

print()
print("All CV methods estimate true risk much better than training MSE does.")
print("LOO is nearly unbiased; 5/10-fold have slightly higher bias but lower variance.")
print()

# The contaminated test set failure
print("=" * 60)
print("FAILURE MODE: using the test set to pick the best model")
print("=" * 60)
print()

# Simulate: pick the degree with best CV estimate (correct)
# vs pick the degree with best test set score (wrong/optimistic)
n_te_small = 40
x_te, y_te = x_te_large[:n_te_small], y_te_large[:n_te_small]

degrees = list(range(1, 9))
cv_scores   = [kfold_cv(x, y, 5, d).mean() for d in degrees]
test_scores = [fit_mse(x, y, x_te, y_te, d) for d in degrees]

best_deg_cv   = degrees[int(np.argmin(cv_scores))]
best_deg_test = degrees[int(np.argmin(test_scores))]

# Evaluate chosen model on the true large holdout
mse_cv   = fit_mse(x, y, x_te_large, y_te_large, best_deg_cv)
mse_test = fit_mse(x, y, x_te_large, y_te_large, best_deg_test)

print("Model selection via 5-fold CV:    best deg=%d  true MSE=%.4f" % (best_deg_cv, mse_cv))
print("Model selection via test set:     best deg=%d  test MSE=%.4f (reported)  true MSE=%.4f" % (
    best_deg_test, min(test_scores), mse_test))
print()
print("The 'test set' score is %.4f but the real performance is %.4f." % (
    min(test_scores), mse_test))
print("Reported score is optimistic because the selection process fit to the test set.")
```

---

### Common misconceptions

**"The validation set and test set are the same thing."** They serve different roles. The validation set is used repeatedly during development to guide decisions. The test set is used exactly once, at the end, to report the final result. Conflating them is the most common evaluation mistake in practice.

**"More folds always gives a better CV estimate."** More folds (higher k) reduces bias but can increase variance due to inter-fold correlation. LOO (k=n) has the lowest bias but often higher variance than 5-fold or 10-fold. The optimal k depends on dataset size, algorithm, and the shape of the learning curve.

**"k-fold CV is valid for time series."** Standard k-fold shuffles the data randomly, which for time series means using future data to predict the past -- a form of data leakage. For time series, use forward-chaining CV (train on {1,...,t}, validate on {t+1,...,t+k}) or a fixed time-based holdout.

**"If your test score is high, you're done."** Only if you've used the test set exactly once. If you've reported test performance, adjusted your model, and re-evaluated, the test set score is no longer a valid estimate of true generalization. This is how benchmark scores inflate over time.

**"Cross-validation gives you the final model."** CV gives you a performance estimate, not a final model. After selecting hyperparameters via CV, you retrain on the full training set with those hyperparameters, then evaluate once on the test set. The CV models (trained on subsets) are discarded.

---

### Papers

- Kohavi, R. -- A Study of Cross-Validation and Bootstrap for Accuracy Estimation and Model Selection. *IJCAI*, 14:1137-1145, 1995. The empirical study that established k=10 as the standard recommendation. Pre-arXiv; no arXiv ID.
- Arlot, S. & Celisse, A. -- A Survey of Cross-Validation Procedures for Model Selection. *Statistics Surveys*, 4:40-79, 2010. Comprehensive theoretical survey of CV bias, variance, and consistency properties. No arXiv ID.
- Dwork, C., Feldman, V., Hardt, M., Pitassi, T., Reingold, O. & Roth, A. -- Preserving Statistical Validity in Adaptive Data Analysis. *STOC 2015*. arXiv:1411.2664. The formal framework for bounding degradation when a test set is used adaptively.
- Cawley, G.C. & Talbot, N.L.C. -- On Over-fitting in Model Selection and Subsequent Selection Bias in Performance Evaluation. *JMLR*, 11:2079-2107, 2010. Empirical study of how CV-based model selection still introduces optimism bias. No arXiv ID.

---

### Study materials

- **Book:** Hastie, Tibshirani & Friedman, *The Elements of Statistical Learning* (2009) -- Ch. 7.10-7.12 covers CV, bootstrap, and the .632 estimator with full statistical analysis.
- **Book:** Géron, A., *Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow* (3rd ed., O'Reilly, 2022) -- Ch. 2 covers the practical workflow of train/val/test splits at an engineering level.
- **Video:** fast.ai Lesson 2 (Jeremy Howard) -- practical walk-through of creating proper splits, common leakage sources, and why the validation set matters. Very concrete.
- **Blog:** Rachel Thomas (fast.ai), "How (and why) to create a good validation set" -- one of the clearest practical explanations of what can go wrong with splits.

---

### Read next

- [[2.6 Evaluation Metrics]] -- once you have a proper test split, what exactly do you compute on it? Different metrics favor different model behaviors.
- [[2.4 Regularization]] -- cross-validation is how you tune the regularization strength λ without contaminating the test set.
- [[2.3 Bias-Variance Tradeoff]] -- more folds = less bias, more correlation between folds = higher variance; the CV tradeoff is another instance of the fundamental tension.
- [[1.3 Probability & Statistics]] -- the statistical properties of the CV estimator (bias, variance, consistency) rest on the LLN and CLT from Part 1.3.

---

## 2.6 Evaluation Metrics

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[2.1 The Learning Problem]], [[2.5 Data Splits & Validation]], [[1.3 Probability & Statistics]]
**Builds toward:** [[2.7 Classical Models]], [[3.7 Training Mechanics]]

---

### L1

Once you have a model and a test set, you need a number that summarizes how good the model is. That number is the evaluation metric. Choosing the wrong one can make a terrible model look good.

The most common metric for classification is **accuracy**: the fraction of examples the model got right. Simple, intuitive -- and often the wrong choice. If 95% of your emails are not spam, a classifier that labels everything "not spam" has 95% accuracy, but it's useless.

When classes are imbalanced or when different kinds of mistakes have different costs, you need finer metrics:

- **Precision:** of all the times the model said "positive," how often was it right? High precision means few false alarms.
- **Recall (sensitivity):** of all the actual positives, how many did the model catch? High recall means few missed cases.
- **F1 score:** the harmonic mean of precision and recall. Forces you to have both.

But precision and recall depend on the threshold you use to convert a score into a decision. The **ROC curve** shows how precision and recall trade off across every possible threshold, and the **AUC** (area under the ROC curve) summarizes this in a single number that doesn't depend on threshold choice.

Beyond binary classification, there are metrics for regression (MAE, MSE, R²), multi-class problems (macro/micro/weighted F1), ranking tasks (NDCG, MAP), and generation (BLEU, BERTScore). The right metric is always the one that best captures what actually matters for the application.

---

### L2

**Confusion matrix.** For binary classification (positive/negative), every prediction falls into one of four cells:

|                     | Predicted Positive | Predicted Negative |
|---------------------|--------------------|--------------------|
| **Actual Positive** | TP (true positive) | FN (false negative)|
| **Actual Negative** | FP (false positive)| TN (true negative) |

All binary classification metrics are functions of (TP, FP, FN, TN).

**Core metrics:**
- Accuracy = (TP + TN) / (TP + FP + FN + TN)
- Precision = TP / (TP + FP) -- "when you say positive, how often are you right?"
- Recall = TP / (TP + FN) -- "of all actual positives, how many did you find?"
- F1 = 2 · Precision · Recall / (Precision + Recall) -- harmonic mean
- Specificity = TN / (TN + FP) -- recall for the negative class

**ROC curve.** A classifier produces a score s(x) ∈ ℝ. At threshold τ, predict positive iff s(x) ≥ τ. As τ varies from +∞ to -∞:
- TPR (true positive rate = recall) increases from 0 to 1
- FPR (false positive rate = 1 - specificity) increases from 0 to 1

Plot TPR vs FPR: this is the ROC curve. A random classifier produces a diagonal line (AUC = 0.5); a perfect classifier has TPR=1, FPR=0 (AUC = 1.0). AUC equals the probability that a randomly chosen positive example has a higher score than a randomly chosen negative example.

**Precision-recall curve.** Plot precision vs recall as τ varies. More informative than ROC when positives are rare -- ROC is "inflated" by the large number of true negatives in imbalanced settings.

**Calibration.** A model is well-calibrated if, among examples where it predicts probability p, a fraction p of them are actually positive. Calibration is distinct from discrimination (AUC): a model can rank examples correctly but assign wrong probability values. Expected Calibration Error (ECE) bins predictions by confidence and measures the gap between mean predicted probability and empirical accuracy within each bin.

---

### L3

**AUC as probability.** The AUC equals:

    AUC = P(s(x⁺) > s(x⁻))

where x⁺ is a random positive example and x⁻ is a random negative example. Proof: integrating the ROC curve by substitution, the area element at threshold τ is TPR'(τ) · FPR'(τ) dτ, which equals the probability that the positive's score exceeds the negative's score at that threshold.

**Relationship between ROC and PR curves.** Davis & Goadrich (2006) showed that a curve dominates in ROC space if and only if it dominates in PR space -- but the visual appearance differs dramatically. On highly imbalanced problems (1% positives), a near-perfect model looks nearly identical to a poor model on the ROC curve (both have high AUC) but they separate clearly on the PR curve.

**F_β generalization.** F1 weights precision and recall equally. F_β weights recall β times as much as precision:

    F_β = (1 + β²) · Precision · Recall / (β² · Precision + Recall)

F₂ (β=2) favors recall -- used when false negatives are more costly (e.g., cancer screening). F₀.₅ (β=0.5) favors precision -- used when false alarms are more costly (e.g., spam filtering with important emails).

**Multi-class extension:**
- Macro-average: compute metric per class, take mean. Treats each class equally regardless of frequency.
- Micro-average: aggregate TP, FP, FN across all classes, then compute. Dominated by the majority class.
- Weighted-average: weight per-class metric by class support. Balanced between macro and micro.

**ECE (Expected Calibration Error).** Bin predictions into M equal-width bins by predicted probability:

    ECE = Σ_{m=1}^{M} (|B_m|/n) · |acc(B_m) - conf(B_m)|

where acc(B_m) = mean true label in bin m and conf(B_m) = mean predicted probability in bin m. Guo et al. (2017) showed modern neural networks are systematically overconfident (conf > acc for high-probability predictions) and that temperature scaling -- dividing logits by a learned scalar T > 1 -- is a simple post-hoc calibration fix.

---

### L4

**The shift from accuracy to AUC.** Before ~2000, accuracy was the standard metric in ML papers. The shift to AUC and PR curves was driven partly by class imbalance in real applications (medical diagnosis, fraud detection, information retrieval) and partly by Hanley & McNeil (1982) who formalized AUC as the probability interpretation. By the 2010s, AUC became the standard for binary classification benchmarks.

**Calibration's resurgence.** Neural networks produce un-calibrated probabilities -- older models (logistic regression, Naive Bayes) had better-calibrated outputs, partly because they were lower-capacity and partly because they directly modeled p(y|x). Guo et al. (2017) documented the miscalibration problem in modern networks and popularized temperature scaling as a fix. For applications where the probability matters (medical risk scores, decision-making pipelines), calibration is as important as discrimination.

**Metrics for generative models.** Standard classification metrics don't apply when the output is free text or images. The field has struggled with evaluation ever since:
- BLEU (2002): n-gram overlap with human reference. Fast to compute, poorly correlated with human judgment for longer, more creative outputs.
- BERTScore (2020): contextual embedding similarity. Better correlates with human scores but depends on the reference model.
- LLM-as-judge (2023+): use a stronger LLM to score outputs. Scales to open-ended tasks but introduces the judge's biases.

None are fully satisfying; the field converges on human evaluation for important comparisons, with automated metrics for iteration speed.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)
n = 2000
# Imbalanced dataset: 5% positive class (e.g., rare fraud / disease)
y_true = (rng.random(n) < 0.05).astype(int)
n_pos = int(y_true.sum())
print("Dataset: n=%d | positives=%d (%.1f%%) | negatives=%d (%.1f%%)" % (
    n, n_pos, 100*n_pos/n, n - n_pos, 100*(n-n_pos)/n))
print()

# Model produces probability scores: positives skew higher, negatives lower
scores = np.where(
    y_true == 1,
    rng.beta(4, 2, n),   # positives: skewed toward 1
    rng.beta(1, 4, n),   # negatives: skewed toward 0
)

# ---- Confusion matrix utilities ----
def tp_fp_fn_tn(y_true, y_pred):
    tp = int(((y_pred == 1) & (y_true == 1)).sum())
    fp = int(((y_pred == 1) & (y_true == 0)).sum())
    fn = int(((y_pred == 0) & (y_true == 1)).sum())
    tn = int(((y_pred == 0) & (y_true == 0)).sum())
    return tp, fp, fn, tn

def all_metrics(y_true, y_pred, name):
    tp, fp, fn, tn = tp_fp_fn_tn(y_true, y_pred)
    acc  = (tp + tn) / len(y_true)
    prec = tp / (tp + fp) if (tp + fp) > 0 else float("nan")
    rec  = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1   = 2*prec*rec/(prec+rec) if (prec+rec) > 0 else 0.0
    print("%-26s  acc=%5.3f  prec=%s  rec=%5.3f  F1=%5.3f" % (
        name, acc,
        ("%5.3f" % prec) if not (prec != prec) else "  N/A",
        rec, f1))
    return acc, prec, rec, f1

# ACCURACY TRAP: always-negative beats a naive model on accuracy
y_always_neg = np.zeros(n, dtype=int)
y_thresh_50  = (scores >= 0.5).astype(int)

print("ACCURACY TRAP (imbalanced data):")
print("-" * 70)
all_metrics(y_true, y_always_neg, "Always predict negative")
all_metrics(y_true, y_thresh_50,  "Model @ threshold=0.5")
print()
print("The always-negative model has HIGHER accuracy -- but recall=0.")
print("Accuracy is meaningless here; P/R/F1 expose the real difference.")

# ---- ROC curve and AUC from scratch ----
print()
print("ROC curve (from scratch, trapezoid rule AUC):")
thresholds = np.concatenate([[np.inf], np.sort(np.unique(scores))[::-1], [-np.inf]])
tprs, fprs = [0.0], [0.0]
for t in thresholds:
    y_p = (scores >= t).astype(int)
    tp, fp, fn, tn = tp_fp_fn_tn(y_true, y_p)
    tprs.append(tp / (tp + fn) if (tp + fn) > 0 else 0.0)
    fprs.append(fp / (fp + tn) if (fp + tn) > 0 else 0.0)
tprs.append(1.0); fprs.append(1.0)
tprs, fprs = np.array(tprs), np.array(fprs)
auc = float(np.trapezoid(tprs, fprs))
print("  AUC = %.4f  (0.5 = random, 1.0 = perfect)" % auc)

# Print a few points on the curve to show the tradeoff
print("  Sample (FPR, TPR) points at different thresholds:")
for t in [0.8, 0.6, 0.5, 0.3, 0.1]:
    y_p = (scores >= t).astype(int)
    tp, fp, fn, tn = tp_fp_fn_tn(y_true, y_p)
    fpr = fp / (fp + tn) if (fp + tn) > 0 else 0
    tpr = tp / (tp + fn) if (tp + fn) > 0 else 0
    prec = tp / (tp + fp) if (tp + fp) > 0 else float("nan")
    print("    t=%.1f  FPR=%.3f  TPR(recall)=%.3f  precision=%.3f" % (
        t, fpr, tpr, prec if prec == prec else 0))

# ---- Calibration ----
print()
print("Calibration check (10 equal-width bins):")
n_bins = 10
bin_edges = np.linspace(0, 1, n_bins + 1)
ece = 0.0
print("  %-18s | %8s | %8s | %8s" % ("bin", "n_samples", "mean_conf", "frac_pos"))
for i in range(n_bins):
    lo, hi = bin_edges[i], bin_edges[i + 1]
    mask = (scores >= lo) & (scores < hi if i < n_bins - 1 else scores <= hi)
    if mask.sum() > 0:
        conf = scores[mask].mean()
        frac = y_true[mask].mean()
        ece += mask.sum() / n * abs(conf - frac)
        print("  [%.1f, %.1f)          | %8d | %8.3f | %8.3f" % (
            lo, hi, mask.sum(), conf, frac))
print("  ECE = %.4f  (0 = perfect calibration)" % ece)
print("  Well-calibrated: mean predicted probability tracks actual positive rate per bin.")
```

---

### Common misconceptions

**"High accuracy means the model is good."** Only on balanced datasets. On a dataset with 99% negative examples, predicting "negative" always gives 99% accuracy. The model has learned nothing and is useless for finding the 1% positives. Always check class distribution before reporting accuracy.

**"AUC is always the right metric."** AUC measures the probability that a random positive outscores a random negative -- a ranking property. It doesn't tell you anything about calibration (whether the model's probabilities are reliable), absolute precision at the operating threshold, or performance on rare examples. For some tasks (fraud detection, medical screening), precision at a specific recall level matters more than average AUC.

**"Maximizing F1 means both precision and recall are high."** F1 = 1 iff both precision and recall are 1. But F1 = 0.5 could mean (P=0.33, R=1.0) or (P=1.0, R=0.33) or many other combinations. Interpreting F1 alone without looking at P and R separately can be misleading.

**"A calibrated model and a high-AUC model are the same thing."** Completely independent properties. A model can have high AUC (ranks positives above negatives consistently) but poor calibration (assigns probability 0.9 to events that happen 40% of the time). Calibration matters when the probability itself is used for decisions (expected value calculations, risk scores), not just the ranking.

**"Test set metrics are the true metrics."** They're estimates. A test set of 100 examples gives very high variance. A 5% difference in accuracy on a 100-sample test set is not statistically significant. Always consider sample size when reporting evaluation numbers.

---

### Papers

- Hanley, J.A. & McNeil, B.J. -- The Meaning and Use of the Area Under a ROC Curve. *Radiology*, 143(1):29-36, 1982. Established AUC as the probability that a random positive outscores a random negative. Pre-arXiv; no arXiv ID.
- Davis, J. & Goadrich, M. -- The Relationship Between Precision-Recall and ROC Curves. *Proc. 23rd ICML*, pp. 233-240, 2006. Shows ROC and PR dominance are equivalent but PR is more informative for imbalanced problems. No arXiv ID.
- Saito, T. & Rehmsmeier, M. -- The Precision-Recall Plot Is More Informative than the ROC Plot When Evaluating Binary Classifiers on Imbalanced Datasets. *PLOS ONE*, 10(3):e0118432, 2015. No arXiv ID.
- Guo, C., Pleiss, G., Sun, Y. & Weinberger, K.Q. -- On Calibration of Modern Neural Networks. *ICML 2017*. arXiv:1706.04599. Documents the calibration problem in modern networks and introduces temperature scaling as a fix.
- Niculescu-Mizil, A. & Caruana, R. -- Predicting Good Probabilities with Supervised Learning. *Proc. 22nd ICML*, pp. 625-632, 2005. Survey of which models are well vs poorly calibrated. No arXiv ID.

---

### Study materials

- **Book:** Hastie, Tibshirani & Friedman, *The Elements of Statistical Learning* (2009) -- Ch. 9.2 covers ROC curves and AUC in the context of classifier comparison.
- **Video:** Aurélien Géron, "ROC and AUC, clearly explained" (StatQuest with Josh Starmer, YouTube) -- the clearest visual walkthrough of what ROC curves actually measure.
- **Video:** Stanford CS229 (Andrew Ng), lectures on evaluation metrics for classification and regression.
- **Blog:** Google Developers, "Classification: ROC Curve and AUC" in the Machine Learning Crash Course -- clean interactive examples, well-explained confusion matrix.
- **Visual:** The calibration reliability diagram -- a square plot where x-axis is mean predicted probability per bin and y-axis is mean actual positive rate. A perfectly calibrated model lies on the diagonal. Modern neural networks systematically appear above the diagonal (overconfident).

---

### Read next

- [[2.7 Classical Models]] -- each model family has characteristic performance profiles on these metrics; understanding metrics is prerequisite to comparing models.
- [[2.5 Data Splits & Validation]] -- the test split described there is where you compute the metrics defined here.
- [[3.7 Training Mechanics]] -- training decisions (loss function, stopping criterion) affect calibration; cross-entropy loss is the natural link between classification loss and calibration.
- [[1.3 Probability & Statistics]] -- AUC as a probability statement and ECE as an expected value both rest on the basic probabilistic foundations.

---

## 2.7 Classical Models

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[2.1 The Learning Problem]], [[2.2 Learning Paradigms]], [[1.5 Optimization]]
**Builds toward:** [[3.1 The Neuron & the MLP]], [[2.8 Representations & Embeddings]]

---

### L1

Before deep learning dominated benchmarks, a handful of model families handled most practical ML tasks. Understanding them is not just history -- they remain competitive on tabular data and are the conceptual building blocks that neural networks generalize.

**Linear models** (logistic regression, linear regression, SVM with linear kernel): draw a straight line (or hyperplane) that separates classes or minimizes squared error. Fast, interpretable, work great when the signal is actually linear in the features. Everything after this is trying to deal with the cases where it's not.

**Decision trees** split the feature space into rectangles, fitting a constant in each. The tree structure is a program of if-then rules; a random forest averages hundreds of randomly different trees; gradient boosting builds trees sequentially to correct the previous ensemble's mistakes. Boosted trees (XGBoost, LightGBM) are still the dominant method on tabular data with mixed feature types.

**k-Nearest Neighbors (k-NN)**: no training at all -- at prediction time, find the k training examples most similar to the query and vote. Works anywhere you can define a meaningful distance. Terrible at scale (O(n) per prediction), great for understanding what "learning" can look like without any parameterization.

**Naive Bayes**: model each feature's contribution to the label as independent. Wildly wrong assumption in most domains but computationally trivial and often surprisingly competitive in text classification.

**SVMs** find the hyperplane that maximizes the margin between the closest positive and negative training examples (the "support vectors"). With a kernel trick, they implicitly operate in high-dimensional feature spaces. Were the dominant classification method 1995-2012, largely displaced by deep learning afterward.

---

### L2

**Logistic regression.** Models P(y=1|x) = σ(w'x + b) where σ(z) = 1/(1+e^{-z}). Training: minimize cross-entropy loss -[y log σ(w'x) + (1-y) log(1-σ(w'x))] via SGD. The decision boundary is the hyperplane w'x + b = 0. Output is a calibrated probability estimate.

**Linear SVM.** Find w, b that minimizes (1/2)||w||² subject to yᵢ(w'xᵢ + b) ≥ 1 for all i. The margin is 2/||w||; maximizing margin = minimizing ||w||². The constraint ensures all training points are correctly classified with a margin of at least 1. Soft-margin SVM relaxes the constraint with slack variables ξᵢ ≥ 0 and penalty C·Σξᵢ.

**Decision tree.** Recursively partition feature space. At each node, choose the feature f and threshold τ that maximizes information gain:

    IG(f, τ) = H(y) - [n_L/n · H(y_L) + n_R/n · H(y_R)]

where H is entropy (or Gini impurity) and L/R subscripts denote the left/right child. Grow until leaves are pure or a stopping criterion is met; prune back to reduce overfitting.

**Random forest.** Train k decision trees, each on a bootstrap sample of the training data and at each split using only a random subset of features (typically sqrt(d) for classification). Prediction: majority vote. Bagging reduces variance; random feature subsets decorrelate the trees (more decorrelation = bigger variance reduction).

**Gradient boosting.** Initialize f₀(x) = const. At step m:
1. Compute pseudo-residuals rᵢ = -∂L/∂f(xᵢ) at current prediction
2. Fit a shallow tree hₘ to the residuals
3. Update f_m(x) = f_{m-1}(x) + η · hₘ(x)

This is functional gradient descent in the space of functions -- each tree is one gradient step. XGBoost adds second-order approximation and regularization on tree structure.

**k-NN.** Prediction for x: find the k training points {x₁,...,xₖ} with smallest ||x - xᵢ||. Predict: majority class (classification) or mean yᵢ (regression). Hyperparameters: k (bias-variance control), distance metric. Decision boundary is a Voronoi diagram; becomes increasingly complex as k→1.

---

### L3

**Logistic regression = conditional MLE.** The negative log-likelihood under Bernoulli(σ(w'x)):

    L(w) = -Σᵢ [yᵢ log σ(w'xᵢ) + (1-yᵢ) log(1-σ(w'xᵢ))]

This is a convex function of w (since σ is log-concave). Gradient:

    ∇_w L = -Σᵢ (yᵢ - σ(w'xᵢ)) xᵢ = X'(σ(Xw) - y)

No closed form; solved by SGD, LBFGS, or Newton's method.

**SVM dual and kernel trick.** The primal problem has as many constraints as training points. The dual (Lagrangian with multipliers αᵢ ≥ 0) is:

    max_α Σᵢ αᵢ - (1/2) Σᵢ Σⱼ αᵢ αⱼ yᵢ yⱼ x'ᵢ xⱼ
    s.t.  Σᵢ αᵢ yᵢ = 0, 0 ≤ αᵢ ≤ C

The key: the objective only involves inner products x'ᵢxⱼ. Replacing x'ᵢxⱼ with a kernel K(xᵢ, xⱼ) = φ(xᵢ)'φ(xⱼ) lets you implicitly compute in a high-dimensional feature space φ without explicitly computing φ. Common kernels: RBF K(x,z) = exp(-γ||x-z||²), polynomial K(x,z) = (x'z + c)^d. The final predictor w = Σᵢ αᵢyᵢφ(xᵢ); support vectors are training points with αᵢ > 0.

**Information gain and entropy.** For binary classification with n examples and fraction p positive:

    H(p) = -p log₂(p) - (1-p) log₂(1-p)  [bits]

Information gain of split (f, τ): IG = H(parent) - weighted entropy of children. CART uses Gini impurity G(p) = 2p(1-p) instead of entropy: faster to compute, similar splits, minimized at 0 or 1.

**Naive Bayes.** By Bayes' rule: P(y|x) ∝ P(y) · Π_j P(x_j|y). The "naive" assumption is that features x₁,...,x_d are conditionally independent given y. For Gaussian NB: P(x_j|y=k) = N(μ_jk, σ²_jk) where μ_jk and σ²_jk are estimated from training data. Despite the independence assumption being almost always wrong, the decision boundary is often close to the optimal one.

**k-NN bias-variance.** As k→1: zero bias on training data, maximum variance (one noisy label can flip a prediction). As k→n: predicts the majority class always (maximum bias, zero variance). Optimal k trades these off; cross-validation on a range of k values is the standard method.

---

### L4

**The pre-deep-learning era.** SVMs dominated classification benchmarks 1995-2012 after the Boser-Guyon-Vapnik kernel SVM paper (1992) and the landmark Cortes-Vapnik JMLR paper (1995). They were state-of-the-art on handwritten digit recognition, text classification, and bioinformatics -- largely because they had strong theoretical generalization guarantees (margin ≤ VC dimension) and effective kernel tricks. Boosted trees (AdaBoost, 1997; Gradient Boosting, 2001) competed in many settings.

**Why deep learning displaced SVMs (2012).** AlexNet's ImageNet win was not subtle -- the gap was ~10 percentage points. The critical factor: SVMs with hand-engineered features could not scale the way neural networks could. Representation learning (automatic feature extraction) turned out to matter more than the choice of classifier on top of fixed features.

**Tabular data: the exception.** On structured/tabular data with heterogeneous feature types (a mix of continuous, categorical, and ordinal variables), gradient boosted trees (XGBoost 2016, LightGBM 2017, CatBoost 2018) consistently match or beat deep networks. The reasons are still debated: trees handle missing values and mixed types naturally, no hyperparameter search is required for architecture, and the gradient boosting iteration is extremely compute-efficient.

**When to use each model.** Rough practical guidelines:
- Linear models: first baseline for any problem. Unexpectedly competitive when n is small relative to d.
- Decision trees / gradient boosting: tabular data, mixed types, missing values, interpretability requirements.
- k-NN: when you have a good distance metric and n is manageable; retrieval problems.
- Naive Bayes: text classification with bag-of-words features; when speed and interpretability matter more than accuracy.
- SVMs: small/medium datasets with kernel-compatible structure; when margin maximization has theoretical appeal.
- Neural networks: images, text, audio, video, graphs -- any domain with hierarchical structure in the input.

---

### L5

```python
import numpy as np

# Implement logistic regression, k-NN, and a decision stump from scratch.
# Compare on a simple 2D binary classification problem.

rng = np.random.default_rng(42)
n = 300

# Two overlapping Gaussian clusters
X_pos = rng.multivariate_normal([1.5, 1.5], [[1.2, 0.4], [0.4, 1.2]], n // 2)
X_neg = rng.multivariate_normal([-1.5, -1.5], [[1.2, 0.4], [0.4, 1.2]], n // 2)
X = np.vstack([X_pos, X_neg])
y = np.array([1] * (n // 2) + [0] * (n // 2))

perm = rng.permutation(n)
X, y = X[perm], y[perm]
X_tr, y_tr = X[:240], y[:240]
X_te, y_te = X[240:], y[240:]

def acc(y_true, y_pred):
    return float((y_true == y_pred).mean())

# ---- 1. Logistic Regression via SGD ----
def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))

def logreg_fit(X, y, lr=0.05, epochs=200):
    X_b = np.hstack([X, np.ones((len(X), 1))])
    w = np.zeros(X_b.shape[1])
    for _ in range(epochs):
        g = X_b.T @ (sigmoid(X_b @ w) - y) / len(y)
        w -= lr * g
    return w

def logreg_predict(X, w):
    X_b = np.hstack([X, np.ones((len(X), 1))])
    return (sigmoid(X_b @ w) >= 0.5).astype(int)

w_lr = logreg_fit(X_tr, y_tr)
y_pred_lr = logreg_predict(X_te, w_lr)

# ---- 2. k-Nearest Neighbors ----
def knn_predict(X_tr, y_tr, X_te, k=7):
    # (n_test, n_train) pairwise L2 distances
    diffs = X_te[:, None, :] - X_tr[None, :, :]
    dists = np.sqrt((diffs ** 2).sum(axis=2))
    nn_idx = np.argsort(dists, axis=1)[:, :k]
    votes  = y_tr[nn_idx]
    return (votes.sum(axis=1) > k // 2).astype(int)

y_pred_knn = knn_predict(X_tr, y_tr, X_te, k=7)

# ---- 3. Decision Stump (one split, information gain) ----
def entropy(labels):
    p = labels.mean()
    if p <= 0 or p >= 1:
        return 0.0
    return -(p * np.log2(p) + (1 - p) * np.log2(1 - p))

def stump_fit(X, y):
    best = {"gain": -1, "feat": 0, "thresh": 0, "left_label": 0}
    H_root = entropy(y)
    n = len(y)
    for f in range(X.shape[1]):
        vals = np.sort(np.unique(X[:, f]))
        for thresh in (vals[:-1] + vals[1:]) / 2:
            left_mask  = X[:, f] <= thresh
            right_mask = ~left_mask
            if left_mask.sum() == 0 or right_mask.sum() == 0:
                continue
            H_children = (left_mask.sum() / n * entropy(y[left_mask]) +
                          right_mask.sum() / n * entropy(y[right_mask]))
            gain = H_root - H_children
            if gain > best["gain"]:
                best = {"gain": gain, "feat": f, "thresh": thresh,
                        "left_label": int(y[left_mask].mean() >= 0.5)}
    return best

def stump_predict(X, stump):
    pred = np.where(
        X[:, stump["feat"]] <= stump["thresh"],
        stump["left_label"],
        1 - stump["left_label"]
    )
    return pred.astype(int)

stump = stump_fit(X_tr, y_tr)
y_pred_stump = stump_predict(X_te, stump)

# ---- Summary ----
print("Binary classification: 2D overlapping Gaussians")
print("n_train=%d | n_test=%d" % (len(X_tr), len(X_te)))
print()
print("%-30s  accuracy" % "model")
print("-" * 44)
print("%-30s  %.3f" % ("Logistic Regression (SGD)", acc(y_te, y_pred_lr)))
print("%-30s  %.3f" % ("k-NN (k=7)", acc(y_te, y_pred_knn)))
print("%-30s  %.3f  [split: feat=%d at %.2f]" % (
    "Decision Stump (1 split)", acc(y_te, y_pred_stump),
    stump["feat"], stump["thresh"]))
print()
print("All three find the same signal. Logistic regression is better calibrated.")
print("Decision stump is the worst -- a single split can't capture the full boundary.")
print("k-NN captures nonlinearity but pays O(n) per prediction.")
```

---

### Common misconceptions

**"SVMs are inherently better than logistic regression."** For linearly separable data, SVMs maximize the margin which gives a specific geometric guarantee. For noisy real data, logistic regression with L2 regularization often performs comparably and produces calibrated probabilities. SVMs do not output probabilities natively and require Platt scaling post-hoc.

**"Decision trees overfit and are bad."** Individual trees overfit badly. Ensembles of trees (random forests, gradient boosting) do not -- they're among the strongest methods on tabular data. The single-tree view is misleading about the family as a whole.

**"k-NN doesn't learn anything."** k-NN doesn't build a model during training, but at inference it implicitly uses the full training distribution. The "learning" is in the training set itself, stored in memory. The limitation is computational: O(nd) per prediction.

**"Naive Bayes is always wrong because the independence assumption is wrong."** The independence assumption is almost always violated. But the posterior class probabilities P(y|x) can still be correct enough to rank classes properly, even when the individual feature probabilities P(x_j|y) are miscalibrated. The decision boundary is often correct even when the probabilities are not.

**"Gradient boosting beats random forests on tabular data."** Gradient boosting is more flexible and usually wins with careful tuning. But random forests require almost no hyperparameter tuning and are more robust to outliers. For quick iteration or when tuning budget is limited, random forests are competitive.

---

### Papers

- Rosenblatt, F. -- The Perceptron: A Probabilistic Model for Information Storage and Organization in the Brain. *Psychological Review*, 65(6):386-408, 1958. The perceptron -- first trainable linear classifier. Pre-arXiv; no arXiv ID.
- Cortes, C. & Vapnik, V. -- Support-Vector Networks. *Machine Learning*, 20(3):273-297, 1995. The canonical SVM paper with the soft-margin extension. Pre-arXiv; no arXiv ID.
- Breiman, L. -- Random Forests. *Machine Learning*, 45(1):5-32, 2001. Introduced the random feature subset trick that decorrelates trees. Pre-arXiv; no arXiv ID.
- Friedman, J.H. -- Greedy Function Approximation: A Gradient Boosting Machine. *Annals of Statistics*, 29(5):1189-1232, 2001. The gradient boosting framework as functional gradient descent. Pre-arXiv; no arXiv ID.
- Chen, T. & Guestrin, C. -- XGBoost: A Scalable Tree Boosting System. *KDD 2016*. arXiv:1603.02754. Second-order boosting with regularization on tree structure; the state-of-the-art tabular model.

---

### Study materials

- **Book:** Hastie, Tibshirani & Friedman, *The Elements of Statistical Learning* (2009) -- Ch. 4 (linear methods), 9-10 (trees and boosting), 12 (SVMs). The reference text for all of these.
- **Book:** Schölkopf & Smola, *Learning with Kernels* (MIT Press, 2002) -- the definitive SVM and kernel methods reference.
- **Video:** StatQuest with Josh Starmer (YouTube) -- excellent individual videos on each: Decision Trees, Random Forests, Gradient Boost, SVMs, Logistic Regression. Clear, visual, correct.
- **Video:** fast.ai Lesson on tabular data (Jeremy Howard) -- practical walk-through of when gradient boosting beats neural nets on structured data.
- **Visual:** The SVM margin diagram -- two parallel hyperplanes separated by the margin, with support vectors sitting on the margin boundaries. Found in every ML textbook; understanding it geometrically is more important than memorizing the dual.

---

### Read next

- [[3.1 The Neuron & the MLP]] -- logistic regression with one hidden layer IS a two-layer neural network; the jump from classical to deep is smaller than it appears.
- [[2.8 Representations & Embeddings]] -- classical models require hand-crafted features; representation learning is what neural networks add on top.
- [[2.4 Regularization]] -- L1/L2 regularization is applied to all classical models; ridge regression is logistic regression's linear counterpart with closed-form solution.
- [[2.6 Evaluation Metrics]] -- the metrics from 2.6 are used to compare the models introduced here.
- [[1.5 Optimization]] -- gradient descent and Newton's method are used to train logistic regression; the kernel SVM dual is a QP optimization problem.

---

## 2.8 Representations & Embeddings

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[2.1 The Learning Problem]], [[2.2 Learning Paradigms]], [[1.1 Linear Algebra]]
**Builds toward:** [[3.11 Word Embeddings]], [[4.2 Embeddings]], [[3.1 The Neuron & the MLP]]

---

### L1

Every ML model takes numbers as input. The question is: which numbers? The process of converting raw data into a set of numbers that a model can use is called representation -- and it might be the most important design decision in machine learning.

Compare two representations for the word "cat":
- **One-hot vector:** a vector with 50,000 zeros and one 1 in the position that means "cat." Every word is equally distant from every other word. "Cat" and "kitten" are just as different as "cat" and "democracy."
- **Dense embedding:** a 300-dimensional vector, learned from data, where "cat" and "kitten" are close together (similar direction), both are somewhat close to "dog," and both are far from "democracy."

The dense embedding is a better representation for any downstream task involving language, because it encodes similarity -- words used in similar ways are nearby. A classifier on top of dense embeddings needs far less training data than a classifier on top of one-hot vectors.

This is the idea behind representation learning: don't hand-craft features; learn a mapping from raw inputs to a feature space where the structure of the data is explicit. Deep neural networks are largely just very good at learning representations. The hidden layers transform the input into increasingly abstract representations, and the final layer classifies or predicts based on the last representation.

The payoff is **transfer learning**: representations learned on one large task (predict the next word in all of Wikipedia) transfer to many downstream tasks (sentiment analysis, named entity recognition, question answering) with minimal additional training.

---

### L2

**One-hot encoding.** Categorical feature with k values → k-dimensional binary vector with exactly one 1. No notion of similarity between categories; the Euclidean distance between any two one-hots is always sqrt(2). Necessary for discrete inputs in many classical models.

**Dense embeddings.** A d-dimensional vector v ∈ ℝᵈ for each item. Similarity measured by cosine similarity: cos(u, v) = u'v / (||u|| · ||v||). Items with similar meaning / usage have high cosine similarity. Dimension d is a hyperparameter (typical values: 50-1024 for word embeddings, larger for modern sentence embeddings).

**Word2Vec.** Trained on a large text corpus. Two variants:
- Skip-gram: given a center word w, predict surrounding context words.
- CBOW (Continuous Bag of Words): given context words, predict the center word.

Both learn two matrices: U (center word vectors) and V (context word vectors). After training, U (or U+V/2) is the embedding matrix. The key: words appearing in similar contexts end up with similar vectors, because they're being trained to predict similar distributions over context words.

**Geometric properties.** Learned embeddings encode relationships as vector arithmetic: v(king) - v(man) + v(woman) ≈ v(queen). This works because "man" and "king" differ primarily along a gender dimension, and adding the "woman" vector moves along that same dimension. These aren't programmed in -- they emerge from the co-occurrence structure of the training corpus.

**Sentence and document embeddings.** Averaging word embeddings produces a simple sentence embedding (sentence2vec). Transformer-based models like BERT produce contextual embeddings where the same word gets a different vector in different sentences. Modern models like text-embedding-ada-002 produce a single vector for an entire document, useful for semantic search and retrieval-augmented generation (RAG).

---

### L3

**Skip-gram with negative sampling.** For a training corpus, extract (center word w, context word c) pairs where c appears within a window of w. Objective:

    maximize Σ_{(w,c)} log σ(v_c · u_w) + k · E_{c'~P_n} [log σ(-v_{c'} · u_w)]

where σ is sigmoid, k is the number of negative samples, and P_n is a "noise" distribution (typically unigram^(3/4)). Each positive pair (w,c) is pushed to have high dot product; k randomly sampled negative pairs (w,c') are pushed to have low dot product. This avoids the O(|V|) normalization in full softmax.

**PMI matrix factorization.** Levy & Goldberg (2014) showed that skip-gram with negative sampling implicitly factorizes the Pointwise Mutual Information (PMI) matrix:

    PMI(w, c) = log [P(w,c) / (P(w) P(c))]

Specifically, the optimal vectors satisfy u_w · v_c = PMI(w,c) - log k. This connects neural word embeddings to classical matrix factorization methods like LSA (which factorizes the log co-occurrence matrix via SVD).

**GloVe.** Directly factorizes the co-occurrence matrix. Loss:

    J = Σ_{i,j: X_{ij}>0} f(X_{ij}) (u_i'v_j + b_i + b_j - log X_{ij})²

where X_{ij} is the co-occurrence count and f is a capping function f(x) = (x/x_max)^α for x < x_max, else 1, preventing very frequent pairs from dominating. The resulting embeddings are competitive with word2vec.

**PCA embedding.** Given data matrix X ∈ ℝ^{n×d}, the first k principal components are the eigenvectors of the sample covariance corresponding to the k largest eigenvalues. The projected matrix Z = XW_k ∈ ℝ^{n×k} (W_k is the top-k eigenvectors) is the optimal linear embedding: it maximizes variance in k dimensions. Equivalently, minimize reconstruction error ||X - ZW_k'||². The SVD of X gives W_k directly.

**Autoencoder embedding.** Encoder f_θ: ℝᵈ → ℝᵏ and decoder g_φ: ℝᵏ → ℝᵈ trained to minimize reconstruction loss ||x - g_φ(f_θ(x))||². The encoder's output f_θ(x) is the embedding. Unlike PCA, the encoder can be nonlinear, allowing the embedding to capture curved manifolds in the data.

---

### L4

**The feature engineering era.** Before 2012, each domain had specialized hand-crafted features:
- Computer vision: SIFT (Scale-Invariant Feature Transform), HOG (Histogram of Oriented Gradients)
- NLP: TF-IDF (term frequency-inverse document frequency), n-gram features, parse tree paths
- Speech: MFCCs (Mel-Frequency Cepstral Coefficients)

Each of these took years of domain expertise and clever engineering. The bottleneck was not the model on top of the features -- it was the features themselves.

**Word2Vec (2013): the distributed representation breakthrough.** Mikolov et al. showed that simple prediction tasks on a large unlabeled corpus produce embeddings with striking geometric properties -- vector arithmetic captures semantic relationships (king - man + woman = queen). More importantly, the embeddings transferred: train word vectors on Wikipedia, use them as features in NLP tasks with only a small labeled dataset. This was the first clear demonstration that representation learning beats hand-crafted features in NLP.

**AlexNet (2012): representation transfer in vision.** AlexNet's convolutional layers learned to detect edges, textures, and object parts. Zeiler & Fergus (2014) visualized what each filter had learned and found a clear hierarchy: layer 1 detects oriented edges and color blobs, layer 2 detects corners and textures, deeper layers detect object parts. These features transferred to completely different vision tasks with fine-tuning -- the birth of transfer learning in vision.

**The contextual embedding shift (2018).** Word2Vec embeddings are context-independent: "bank" always maps to the same vector regardless of sentence. BERT introduced contextual embeddings: the representation of a word depends on its full context. A BERT embedding for "bank" in "river bank" is different from "bank" in "bank account." This solved the polysemy problem and produced better representations for virtually every NLP task.

**Embedding models as infrastructure (2022+).** Text embedding APIs (OpenAI's text-embedding series, Cohere's embed, etc.) now serve as semantic search infrastructure. A document is encoded once into a dense vector; retrieval queries are similarly encoded; cosine similarity finds the most relevant documents. This is the retrieval layer in RAG (Retrieval-Augmented Generation) pipelines. The quality of the embedding model directly determines retrieval precision.

---

### L5

```python
import numpy as np

# Representations via SVD of co-occurrence matrix (the linear algebra of word embeddings).
# No ML framework needed -- this is the mathematical core of GloVe and LSA.

rng = np.random.default_rng(42)

# Toy vocabulary and a known co-occurrence structure.
# Four semantic groups: animals, vehicles, foods, weather.
vocab = ["dog", "cat", "wolf", "lion",              # animals
         "car", "bus", "truck", "train",             # vehicles
         "apple", "bread", "rice", "pasta",          # foods
         "rain", "snow", "wind", "sun"]              # weather

V = len(vocab)  # 16

# Construct a synthetic co-occurrence matrix:
# Words in the same group co-occur frequently, cross-group rarely.
groups = [[0,1,2,3], [4,5,6,7], [8,9,10,11], [12,13,14,15]]

X = np.ones((V, V)) * 0.1  # small baseline cross-group co-occurrence
np.fill_diagonal(X, 0)      # word doesn't co-occur with itself

# Add high within-group co-occurrence
for g in groups:
    for i in g:
        for j in g:
            if i != j:
                X[i, j] = 10.0 + rng.uniform(0, 2)

# GloVe-style embedding: learn U, V such that U[i] @ V[j] ≈ log(X[i,j])
# Equivalent (up to biases) to: SVD of the log co-occurrence matrix
log_X = np.log(X + 1)

# SVD: log_X = U S Vt  ->  take top-d components for d-dimensional embeddings
U, S, Vt = np.linalg.svd(log_X, full_matrices=False)
d = 2   # 2D so we can reason about it; real embeddings use d=50-300

# Embeddings: use U * sqrt(S) (GloVe convention: combine center + context vectors)
E = U[:, :d] * np.sqrt(S[:d])   # (V, d)

print("Vocabulary size: %d | embedding dim: %d (SVD of log co-occurrence)" % (V, d))
print()

# Cosine similarity matrix
def cosine_sim(A):
    norms = np.linalg.norm(A, axis=1, keepdims=True)
    return (A / (norms + 1e-9)) @ (A / (norms + 1e-9)).T

C = cosine_sim(E)

# Show nearest neighbors for a few words
query_words = ["dog", "car", "apple", "rain"]
print("Nearest neighbors (cosine similarity in 2D embedding space):")
for w in query_words:
    i = vocab.index(w)
    sims = C[i].copy()
    sims[i] = -1  # exclude self
    top3 = np.argsort(sims)[::-1][:3]
    neighbors = ", ".join("%s(%.2f)" % (vocab[j], sims[j]) for j in top3)
    print("  %-8s -> %s" % (w, neighbors))

print()
print("Within-group similarity vs cross-group similarity:")
def avg_sim(group_a, group_b):
    sims = []
    for i in group_a:
        for j in group_b:
            if i != j:
                sims.append(C[i, j])
    return float(np.mean(sims))

group_names = ["animals", "vehicles", "foods", "weather"]
for gi in range(4):
    within = avg_sim(groups[gi], groups[gi])
    cross  = np.mean([avg_sim(groups[gi], groups[gj])
                      for gj in range(4) if gj != gi])
    print("  %-10s: within-group=%.3f, cross-group=%.3f" % (
        group_names[gi], within, cross))

print()
# Show the "vector arithmetic" property at the group level
# dog - animal_mean + vehicle_mean should be close to a vehicle
animal_mean  = E[groups[0]].mean(axis=0)
vehicle_mean = E[groups[1]].mean(axis=0)
v_dog = E[vocab.index("dog")]

target = v_dog - animal_mean + vehicle_mean
# Find closest word in vocabulary
sims_to_target = cosine_sim(np.vstack([target, E]))[0, 1:]
best = vocab[int(np.argmax(sims_to_target))]
print("Vector arithmetic: dog - mean(animals) + mean(vehicles)")
print("  Closest word: '%s' (cosine sim = %.3f)" % (best, sims_to_target.max()))
print("  The embedding space learned to encode group membership as a direction.")
```

---

### Common misconceptions

**"Embeddings are just a lookup table."** An embedding layer IS a lookup table (a matrix where each row is a learned vector). But what makes it powerful is what those vectors encode -- learned during training to capture semantic relationships, not randomly assigned. The lookup is the inference; the learning is the training process that shaped the entries.

**"Word2Vec captures meaning."** Word2Vec captures distributional similarity -- words that appear in similar contexts get similar vectors. "Good" and "bad" end up somewhat close because they appear in the same positions in sentences (before nouns, after verbs). Distributional similarity is correlated with meaning but not identical to it.

**"Larger embedding dimension is always better."** More dimensions give more capacity to represent distinctions, but also more parameters to train. For small vocabularies or small datasets, large embeddings overfit. Typical word embedding sizes (50-300) are chosen empirically; sentence embeddings are larger (768-3072) because they encode more complex structure.

**"Pre-trained embeddings should always be frozen."** Starting with frozen pre-trained embeddings gives a good baseline. Fine-tuning them (allowing the embedding to update during task-specific training) usually helps, especially if the task domain differs from the pretraining corpus. The tradeoff: fine-tuning risks catastrophic forgetting of generalizable representations.

**"Cosine similarity and Euclidean distance measure the same thing for embeddings."** Cosine similarity normalizes for magnitude, measuring only direction. Euclidean distance is sensitive to both direction and magnitude. For embeddings where magnitude has been normalized (word2vec unit-norms after training), they're equivalent. For un-normalized embeddings, they differ. Most embedding retrieval systems use cosine (or inner product with unit-normalized vectors, which is the same).

---

### Papers

- Mikolov, T., Chen, K., Corrado, G. & Dean, J. -- Efficient Estimation of Word Representations in Vector Space. *ICLR Workshop 2013*. arXiv:1301.3781. The word2vec paper -- skip-gram and CBOW, plus the king-man+woman=queen demonstration.
- Pennington, J., Socher, R. & Manning, C. -- GloVe: Global Vectors for Word Representation. *EMNLP 2014*. arXiv:1405.4803 (earlier version as tech report). The GloVe paper: directly factorizes the log co-occurrence matrix with a weighted least-squares objective.
- Levy, O. & Goldberg, Y. -- Neural Word Embedding as Implicit Matrix Factorization. *NeurIPS 2014*. arXiv:1411.6182 (tech report). Shows skip-gram-NS implicitly factorizes the shifted PMI matrix -- connecting neural embeddings to classical SVD methods.
- Zeiler, M.D. & Fergus, R. -- Visualizing and Understanding Convolutional Networks. *ECCV 2014*. arXiv:1311.3901. Shows what representations convolutional networks actually learn; established the hierarchy of visual features across layers.
- Reimers, N. & Gurevych, I. -- Sentence-BERT: Sentence Embeddings using Siamese BERT-Networks. *EMNLP 2019*. arXiv:1908.10084. The paper that made BERT useful for semantic search by producing fixed-size sentence embeddings.

---

### Read next

- [[3.11 Word Embeddings]] -- the deep learning perspective on word representations: embeddings as the first layer of an NLP network, training word2vec/GloVe end-to-end.
- [[4.2 Embeddings]] -- how transformers extend static word embeddings to contextual embeddings via the attention mechanism.
- [[4.1 Tokenization]] -- what gets embedded: the tokenization step that converts raw text into discrete indices before embedding lookup.
- [[3.1 The Neuron & the MLP]] -- an MLP is just a series of representation transformations; the hidden layers compute increasingly abstract embeddings.
- [[1.1 Linear Algebra]] -- SVD, cosine similarity, and matrix factorization are the mathematical core of static embedding methods.