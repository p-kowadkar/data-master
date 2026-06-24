# Part 3 -- Deep Learning Foundations

> Where math and machine learning become neural networks. These eleven nodes -- the neuron and the MLP, activations, backpropagation, initialization, normalization, regularization, training mechanics, gradient pathologies, CNNs, the pre-transformer sequence models, and word embeddings -- are the immediate substrate of the transformer (Part 4). Many link straight into it: activations into the FFN, normalization and residuals into the block, the fixed-context bottleneck into attention itself. Standard five-depth-level bar, L1 kept beginner-accessible.
>
> Companion to `Part1_Mathematical_Foundations.md`, `Part2_Machine_Learning_Foundations.md`, and `volumes/Volume_8_Transformers_DeepDive.md`. Nodes: 3.1 The Neuron & the MLP - 3.2 Activation Functions - 3.3 Backpropagation - 3.4 Weight Initialization - 3.5 Normalization - 3.6 Regularization in DL - 3.7 Training Mechanics - 3.8 Gradient Pathologies - 3.9 CNNs - 3.10 Sequence Models (Pre-Transformer) - 3.11 Word Embeddings.

---

## 3.1 The Neuron & the MLP

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[1.1 Linear Algebra]], [[1.2 Calculus]], [[2.1 The Learning Problem]]
**Builds toward:** [[3.2 Activation Functions]], [[3.3 Backpropagation]], [[3.4 Weight Initialization]]

---

### L1

A single neuron does one thing: takes a list of numbers, multiplies each by a weight, adds them up, and then squashes the result through a function that introduces a bend. That squash is what makes neural networks useful -- without it, stacking neurons would just be stacking multiplications, and ten layers of multiplication is still just one multiplication.

The squash function is called an activation function. It introduces nonlinearity, which is the mathematical term for "the output can bend and curve instead of just being a straight line." Any pattern that isn't a straight line -- detecting an edge in an image, recognizing a word, distinguishing cancer cells -- requires nonlinearity.

A **multi-layer perceptron (MLP)** is what you get when you arrange many neurons in layers. Each neuron in a layer receives the outputs of every neuron in the previous layer. The layers transform the data step by step: the first layer might detect simple patterns (edges, word pieces), the next layer combines those into more complex patterns (shapes, phrases), and so on until the final layer makes a prediction.

The output of the final layer is the prediction. If you're classifying images, each output neuron gets a score for one class. The class with the highest score wins.

The key insight that took decades to appreciate: **depth matters more than width**. A network with many layers can represent certain functions with exponentially fewer neurons than a single-layer network. This is why "deep" learning is deep.

---

### L2

**The single neuron.** Given input x ∈ ℝᵈ, a neuron computes:

    a = f(w'x + b)

where w ∈ ℝᵈ is the weight vector, b ∈ ℝ is the bias, and f: ℝ → ℝ is the activation function. The pre-activation z = w'x + b is a linear function of the input; f(z) introduces nonlinearity.

**A layer of neurons.** Stack n neurons with different weights into a matrix W ∈ ℝ^{n×d} and bias vector b ∈ ℝⁿ. A layer computes:

    a = f(Wx + b)

where f is applied element-wise. This maps input ℝᵈ → output ℝⁿ. The n neurons in the layer all look at the same input x but extract different features.

**MLP.** A network with L layers:

    h⁰ = x                          (input)
    hˡ = f(Wˡ hˡ⁻¹ + bˡ)           (hidden layer l)
    ŷ = softmax(Wᴸhᴸḃⁱ⁻¹ + bᴸ)     (output layer)

The final layer often uses a different activation (softmax for multi-class, sigmoid for binary, identity for regression).

**Capacity.** The number of parameters in an MLP with input d, hidden layers of width n, and L layers is:

    n × d (first layer) + (L-1) × n² (hidden layers) + k × n (output layer)

≈ O(L n²) for typical d, k << n. Modern MLPs in transformers use width ~4× the model dimension.

**Why nonlinearity is essential.** Without f, the composition of L linear layers is a single linear transformation:

    W_L (W_{L-1} (...(W_1 x + b_1)...)) = Ãx + b̃

for some Ã, b̃. The depth becomes irrelevant -- you could replace the whole network with one matrix. Any activation function that is not polynomial (ReLU, sigmoid, tanh, GELU) breaks this collapse.

---

### L3

**Universal approximation theorem (Cybenko, 1989).** Let f: ℝᵈ → ℝ be any continuous function on a compact domain K ⊂ ℝᵈ. For any ε > 0, there exists a single-hidden-layer network with sigmoid activations:

    ĝ(x) = Σᵢ αᵢ σ(wᵢ'x + bᵢ)

such that sup_{x∈K} |f(x) - ĝ(x)| < ε.

Interpretation: shallow networks are universal approximators. The catch: the required width n may be exponential in the input dimension d. For d=100, the number of neurons needed to approximate a function to ε precision can be astronomically large.

**Why depth helps: exponential expressiveness.** Montufar et al. (2014) showed that a ReLU network with L layers and width n can compute a piecewise-linear function with at most O(n^d)^L regions -- exponential in depth. A single-layer network of the same total parameter count achieves only O(n) regions. Deep networks can represent exponentially more complex functions with the same parameter budget.

**The XOR example.** The single neuron (linear classifier) cannot solve XOR: {(0,0)→0, (0,1)→1, (1,0)→1, (1,1)→0}. The four points are not linearly separable. A 2-hidden-unit MLP can: the first layer creates two linearly separable sub-problems, and the second layer combines them. Formally, the MLP can compute:

    h₁ = σ(x₁ + x₂ - 0.5),    h₂ = σ(x₁ + x₂ - 1.5)
    ŷ = σ(h₁ - h₂ - 0.5)  ≈  XOR(x₁, x₂)

**Gradient-based training.** The MLP parameters θ = {W¹, b¹, ..., Wᴸ, bᴸ} are learned by minimizing the empirical loss L(θ) via gradient descent. The gradient ∂L/∂θ is computed by backpropagation (node 3.3): applying the chain rule layer by layer from the output back to the input. For a single output neuron:

    ∂L/∂Wˡ = δˡ (hˡ⁻¹)'

where δˡ = ∂L/∂zˡ is the "error signal" at layer l, computed recursively:

    δˡ = (Wˡ⁺¹)' δˡ⁺¹ ⊙ f'(zˡ)

The ⊙ denotes element-wise multiplication; f'(zˡ) is the derivative of the activation at the pre-activation values.

---

### L4

**The perceptron (1958).** Frank Rosenblatt's perceptron was a single-layer neuron with a step-function activation. It could learn any linearly separable function, and the perceptron convergence theorem guaranteed it would. The 1950s AI community was optimistic.

**The XOR problem and the first AI winter (1969).** Minsky and Papert's book *Perceptrons* (1969) proved that a single-layer perceptron cannot solve XOR and other non-linearly separable problems. This killed funding for neural networks for nearly a decade -- the field missed that multi-layer networks could solve the problem, because there was no efficient way to train them yet.

**Backpropagation revival (1986).** Rumelhart, Hinton, and Williams (1986) popularized the backpropagation algorithm, showing that multi-layer networks could be trained efficiently via gradient descent. This reignited the field -- MLPs with one or two hidden layers appeared in handwriting recognition, speech, and language.

**The second winter (1990s-2006) and the deep learning breakthrough.** MLPs couldn't scale: training deep networks reliably was hampered by vanishing gradients, poor initializations, and limited compute. SVMs and kernel methods outperformed them on most benchmarks. Then in 2006, Hinton et al. showed that deep belief nets could be pretrained layer by layer, restoring interest. The real breakthrough was AlexNet (2012): a deep convolutional net trained on GPUs that cut ImageNet error in half, showing that depth + data + compute could win decisively.

**MLPs inside transformers.** Every transformer block contains an MLP (the "FFN" or feed-forward network): a two-layer network with a wider hidden dimension (~4× the model dimension) and GELU/SwiGLU activation. The MLP acts as a key-value memory that complements what the attention layer computes. Together they are the two defining operations of the transformer block.

---

### L5

```python
import numpy as np

# MLP from scratch -- solving XOR, the canonical demonstration that
# nonlinearity + depth is necessary and sufficient.
# No ML frameworks; just numpy.

rng = np.random.default_rng(42)

# XOR: the four input-output pairs
X = np.array([[0, 0], [0, 1], [1, 0], [1, 1]], dtype=float)
y = np.array([[0], [1], [1], [0]], dtype=float)

# First: confirm a single neuron (logistic regression) fails on XOR
def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))

# Single neuron: 2 inputs, 1 output
w_lin = rng.normal(0, 0.5, (2, 1))
b_lin = np.zeros((1, 1))

for _ in range(3000):
    pred = sigmoid(X @ w_lin + b_lin)
    dz = pred - y
    w_lin -= 0.5 * (X.T @ dz) / len(X)
    b_lin -= 0.5 * dz.mean(axis=0, keepdims=True)

pred_lin = sigmoid(X @ w_lin + b_lin)
acc_lin = ((pred_lin > 0.5).astype(int) == y.astype(int)).mean()
print("Single neuron (linear classifier) on XOR:")
for xi, yi, pi in zip(X, y, pred_lin):
    print("  %s -> target=%.0f  pred=%.3f  class=%d" % (
        xi.astype(int), yi[0], pi[0], int(pi[0] > 0.5)))
print("  Accuracy: %.2f  (best a linear model can do is 0.75 -- it can't solve XOR)\n" % acc_lin)

# Two-layer MLP: input(2) -> hidden(4) -> output(1)
# Initialization: He-like for sigmoid (scale 1/sqrt(fan_in))
W1 = rng.normal(0, 1.0 / np.sqrt(2), (2, 4))
b1 = np.zeros((1, 4))
W2 = rng.normal(0, 1.0 / np.sqrt(4), (4, 1))
b2 = np.zeros((1, 1))

lr = 1.0
losses = []

for step in range(6000):
    # Forward pass
    z1 = X @ W1 + b1          # (4, 4)
    a1 = sigmoid(z1)           # (4, 4)
    z2 = a1 @ W2 + b2          # (4, 1)
    a2 = sigmoid(z2)           # (4, 1)

    # Cross-entropy loss
    loss = -np.mean(y * np.log(a2 + 1e-9) + (1 - y) * np.log(1 - a2 + 1e-9))
    losses.append(float(loss))

    # Backprop (chain rule, layer by layer from output to input)
    # Output layer: d(CE)/dz2 = a2 - y  (sigmoid + cross-entropy simplification)
    dz2 = (a2 - y) / len(X)         # (4, 1)
    dW2 = a1.T @ dz2                # (4, 1)
    db2 = dz2.sum(axis=0, keepdims=True)

    # Hidden layer
    da1 = dz2 @ W2.T                # (4, 4)
    dz1 = da1 * a1 * (1 - a1)       # (4, 4)  -- sigmoid derivative
    dW1 = X.T @ dz1                 # (2, 4)
    db1 = dz1.sum(axis=0, keepdims=True)

    # Parameter update
    W2 -= lr * dW2
    b2 -= lr * db2
    W1 -= lr * dW1
    b1 -= lr * db1

    if step in (0, 500, 1000, 2000, 4000, 5999):
        print("step %5d  loss=%.5f" % (step, loss))

print()
print("Two-layer MLP predictions on XOR:")
for xi, yi, pi in zip(X, y, a2):
    print("  %s -> target=%.0f  pred=%.4f  class=%d" % (
        xi.astype(int), yi[0], pi[0], int(pi[0] > 0.5)))

acc_mlp = ((a2 > 0.5).astype(int) == y.astype(int)).mean()
print("  Accuracy: %.2f" % acc_mlp)
print()
print("The MLP solved XOR. The single neuron could not.")
print("The hidden layer learned a representation that makes XOR linearly separable.")
```

---

### Common misconceptions

**"More neurons always means better performance."** Width helps up to a point, but past it you're adding parameters that don't improve generalization -- they just fit noise. Depth often helps more than width: a deeper narrower network with the same parameters typically generalizes better than a shallower wider one.

**"Each neuron learns one specific feature."** In practice, individual neurons in hidden layers don't correspond to interpretable concepts. Representations are distributed: a concept is encoded as a pattern of activations across many neurons, not a single one. (Superposition: features can be embedded in fewer dimensions than features, meaning individual neurons may activate for multiple unrelated concepts.)

**"The bias term is optional."** The bias b shifts the activation function horizontally. Without it, the neuron can only be activated by inputs that are "large enough" -- the decision boundary must pass through the origin. The bias allows the boundary to sit anywhere in input space. Removing it significantly limits the model's representational power.

**"Universal approximation means shallow networks are sufficient."** Yes, a single-hidden-layer network can approximate any function -- but the required width may be exponential in the input dimension. Depth provides exponential efficiency gains: you can approximate a much larger class of functions with polynomial depth and width.

**"The output of the network is a probability."** Only if you apply softmax (multi-class) or sigmoid (binary) at the output and use appropriate loss functions. The raw output (logits) is not constrained to [0,1] or to sum to 1. Many modern loss functions (e.g., cross-entropy applied to logits directly) work on the unnormalized output and handle the normalization internally for numerical stability.

---

### Papers

- Rosenblatt, F. -- The Perceptron: A Probabilistic Model for Information Storage and Organization in the Brain. *Psychological Review*, 65(6):386-408, 1958. The founding paper for the single-layer trainable neuron. Pre-arXiv; no arXiv ID.
- Cybenko, G. -- Approximation by Superpositions of a Sigmoidal Function. *Mathematics of Control, Signals, and Systems*, 2(4):303-314, 1989. The universal approximation theorem for single-hidden-layer networks. Pre-arXiv; no arXiv ID.
- Rumelhart, D.E., Hinton, G.E. & Williams, R.J. -- Learning Representations by Back-propagating Errors. *Nature*, 323:533-536, 1986. The backpropagation paper that revived neural network training. Pre-arXiv; no arXiv ID.
- Montufar, G., Pascanu, R., Cho, K. & Bengio, Y. -- On the Number of Linear Regions of Deep Neural Networks. *NeurIPS 2014*. arXiv:1402.1869. Proves deep ReLU nets can represent exponentially more regions than shallow ones.
- Hornik, K., Stinchcombe, M. & White, H. -- Multilayer Feedforward Networks Are Universal Approximators. *Neural Networks*, 2(5):359-366, 1989. Extended Cybenko's result to any non-polynomial activation. Pre-arXiv; no arXiv ID.

---

### Study materials

- **Book:** Goodfellow, Bengio & Courville, *Deep Learning* (MIT Press, 2016) -- Ch. 6 covers feedforward networks, the universal approximation theorem, and backpropagation. Free online at deeplearningbook.org.
- **Book:** Nielsen, M., *Neural Networks and Deep Learning* (2015) -- Ch. 1-2 are the clearest introduction to the perceptron and MLP anywhere. Free at neuralnetworksanddeeplearning.com.
- **Video:** 3Blue1Brown "Neural Networks" series (YouTube) -- the visual introduction to the MLP. Part 1-2 cover the forward pass and gradient descent intuitively.
- **Video:** Andrej Karpathy "Neural Networks: Zero to Hero" -- builds a micrograd (autograd engine) from scratch then scales up to a character-level LM. Best engineering walkthrough of MLP training.
- **Visual:** The "playground.tensorflow.org" interactive -- modify MLP depth, width, activation in real time and watch the decision boundary change. Indispensable for building intuition about what each architectural choice does.

---

### Read next

- [[3.2 Activation Functions]] -- what functions f can be used, and why different choices (ReLU vs GELU vs SwiGLU) matter for gradient flow and expressiveness.
- [[3.3 Backpropagation]] -- the algorithm that computes ∂L/∂W efficiently for all layers simultaneously.
- [[3.4 Weight Initialization]] -- how you initialize W and b at the start of training determines whether gradients flow or vanish. Closely tied to activation function choice.
- [[2.7 Classical Models]] -- logistic regression is an MLP with zero hidden layers; everything classical ML did can be viewed as a special case of the MLP.
- [[4.6 FFN & SwiGLU]] -- the feed-forward network inside each transformer block is a two-layer MLP with a wider hidden dimension and SwiGLU activation.

---

## 3.2 Activation Functions

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[3.1 The Neuron & the MLP]], [[1.2 Calculus]]
**Builds toward:** [[3.3 Backpropagation]], [[3.8 Gradient Pathologies]], [[4.6 FFN & SwiGLU]]

---

### L1

The activation function is the bend. Without it, no matter how many layers you stack, the whole network reduces to one matrix multiplication. The bend is what lets the network represent curves, corners, and complex boundaries.

The first activation anyone learns is sigmoid: squash any number into (0,1). It's intuitive -- outputs look like probabilities. But it has a fatal flaw: for large or small inputs, the function flattens out. The gradient there is nearly zero. When training a deep network, you multiply gradients together layer by layer, and multiplying small numbers makes them vanishingly small before they reach the early layers. The early layers don't learn. This is the vanishing gradient problem.

ReLU (rectified linear unit) solved this in 2012: f(x) = max(0, x). Positive inputs pass through unchanged, negative inputs become zero. The gradient where it passes is exactly 1 -- not small, not squashed. This one change made training deep networks practical.

ReLU has its own problem: once a neuron outputs zero for all training examples, it never gets a gradient, so it never updates, so it stays zero forever. That's a "dead" neuron. Leaky ReLU fixes this by letting a tiny signal through for negative inputs. GELU and SiLU -- the activations used in modern transformers and LLMs -- go further: they smoothly gate the input, letting through a data-dependent fraction rather than a hard cut at zero.

---

### L2

**Sigmoid.** σ(z) = 1/(1 + e^{-z}). Output in (0,1). Gradient: σ(z)(1-σ(z)), which peaks at 0.25 when z=0 and falls toward zero as |z| grows. Saturates for |z| > 4: gradient < 0.01.

**Tanh.** tanh(z) = (e^z - e^{-z})/(e^z + e^{-z}). Output in (-1,1). Gradient: 1 - tanh(z)². Zero-centered, which gives slightly better gradient flow than sigmoid. Still saturates.

**ReLU.** f(z) = max(0, z). Gradient: 1 for z > 0, 0 for z ≤ 0. No saturation for positive inputs. However: a neuron is "dead" if z ≤ 0 for all inputs -- gradient is zero, weight update is zero, neuron stays dead permanently. With poor initialization or large negative bias, a significant fraction of neurons can die.

**Leaky ReLU / ELU / PReLU.** Fix dying ReLU by allowing non-zero gradient for negative inputs:
- Leaky ReLU: f(z) = z if z > 0 else αz (α typically 0.01 or 0.1).
- PReLU: same, but α is a learned parameter per neuron.
- ELU: f(z) = z if z > 0 else α(e^z - 1). Smooth at z=0, negative saturation for large |z|.

**GELU (Gaussian Error Linear Unit).** f(z) = z · Φ(z) where Φ is the standard normal CDF. Approximated as:

    GELU(z) ≈ 0.5z · (1 + tanh[√(2/π) · (z + 0.044715z³)])

Smooth everywhere, no dead neurons. Used in GPT-2, BERT, and their descendants. The slight non-monotonicity (small dip for slightly negative z) helps optimization.

**SiLU / Swish.** f(z) = z · σ(z). Similar to GELU but simpler: multiply the input by its own sigmoid. Smooth, non-monotonic. Used in EfficientNet and some LLaMA variants.

**SwiGLU.** Used in the FFN of LLaMA, PaLM, Mistral. Takes two linear projections and combines them with element-wise multiplication:

    SwiGLU(x, W, V) = SiLU(xW) ⊙ (xV)

The second projection creates a learned gate that can suppress or amplify dimensions of the transformation. Empirically outperforms GELU on most large-scale language model benchmarks.

---

### L3

**Vanishing gradients and the sigmoid bottleneck.** In a network with L layers, the gradient of the loss with respect to W¹ involves a product of L terms:

    ∂L/∂W¹ = (∂L/∂aᴸ) · ∏ₗ₌₂ᴸ (Wˡ · diag(f'(zˡ⁻¹)))

For sigmoid, max(f') = 0.25. For a 10-layer network with typical weight scales, the gradient at layer 1 is roughly 0.25^{10} ≈ 10^{-6} of the gradient at layer 10. The early layers receive effectively zero gradient signal and do not learn.

**Why ReLU works: gradient highway.** For positive pre-activations, f'(z) = 1 exactly. The product ∏ₗ f'(zˡ) is 1 for all active neurons. The gradient passes through unchanged. This is the core insight: ReLU maintains gradient magnitude through depth for the active portion of the network.

**GELU derivation.** The Gaussian CDF interpretation: GELU(z) = z · P(X ≤ z) where X ~ N(0,1). The activation probabilistically gates the input -- it passes through the proportion of the Gaussian distribution below z. For large positive z, P(X ≤ z) → 1, so GELU(z) ≈ z. For large negative z, P(X ≤ z) → 0, so GELU(z) ≈ 0. The gradient:

    GELU'(z) = Φ(z) + z · φ(z)

where φ is the standard normal PDF. Positive everywhere for z > -0.17 (the inflection point), never exactly zero. GELU has a small non-monotone dip: GELU(z) < 0 for z ∈ (-0.17, 0). This provides a weak negative gradient for slightly-sub-threshold inputs.

**Why smoothness matters.** ReLU has a kink at z=0: f'(0) is undefined. The loss surface inherits this non-smoothness. Smooth activations (GELU, SiLU) produce smoother loss landscapes, which improves gradient consistency and makes large-scale optimization more stable.

**SwiGLU: gated linear units.** The general gated linear unit (GLU) form:

    GLU(x, W, V, b, c) = σ(xW + b) ⊙ (xV + c)

When σ = SiLU, we get SwiGLU. The gate SiLU(xW) learns to suppress or amplify each dimension of xV. This is a learned, input-dependent sparse transformation: the MLP can zero out parts of its own computation per input, unlike a fixed activation.

---

### L4

**The sigmoid era (1980s-2000s).** Early neural networks exclusively used sigmoid and tanh. The vanishing gradient problem was formally described by Hochreiter (1991) and Bengio et al. (1994), but wasn't yet seen as fatal because networks weren't deep enough for it to dominate.

**ReLU's rise (2011-2012).** Glorot et al. (2011) showed empirically that ReLU outperforms sigmoid and tanh for deep nets. Krizhevsky et al. (2012) used ReLU in AlexNet, and the ImageNet breakthrough partly came from it. For several years, ReLU was the unchallenged default.

**The transformer activation era (2019-present).** GPT-2 (Radford et al., 2019) used GELU and showed better results than ReLU. The leading hypothesis: smoother loss surfaces are more beneficial as model size scales. GELU is now the default for BERT-like models. Then Shazeer (2020) reintroduced gated linear units, and LLaMA (Touvron et al., 2023) used SwiGLU -- which became the new default for large language models. The activation function history is a microcosm of how empirical performance, not theory, drives architecture decisions.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

# All major activation functions and their derivatives

def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))

def sigmoid_grad(z):
    s = sigmoid(z)
    return s * (1 - s)

def tanh_act(z):
    return np.tanh(z)

def tanh_grad(z):
    return 1.0 - np.tanh(z) ** 2

def relu(z):
    return np.maximum(0.0, z)

def relu_grad(z):
    return (z > 0).astype(float)

def leaky_relu(z, alpha=0.01):
    return np.where(z > 0, z, alpha * z)

def leaky_relu_grad(z, alpha=0.01):
    return np.where(z > 0, 1.0, alpha)

def gelu(z):
    return 0.5 * z * (1.0 + np.tanh(np.sqrt(2.0 / np.pi) * (z + 0.044715 * z ** 3)))

def gelu_grad(z):
    eps = 1e-5
    return (gelu(z + eps) - gelu(z - eps)) / (2 * eps)

def silu(z):
    return z * sigmoid(z)

# Gradient magnitude comparison -- shows where sigmoid/tanh saturate
print("Gradient magnitudes at selected pre-activation values:")
print("  z   | sigmoid | tanh  | relu  | gelu")
for z_val in [-6, -4, -2, 0, 2, 4, 6]:
    z = np.array([float(z_val)])
    print("  %+3d | %.5f | %.5f | %.5f | %.5f" % (
        z_val,
        sigmoid_grad(z).item(),
        tanh_grad(z).item(),
        relu_grad(z).item(),
        gelu_grad(z).item(),
    ))

print()
print("Sigmoid and tanh gradients collapse toward 0 for |z| > 4.")
print("ReLU gradient is exactly 1 for z > 0, 0 for z <= 0.")
print("GELU gradient stays positive (> 0) and never exactly 0.\n")

# Dying ReLU demo: deep network with negative bias
# Count dead neurons (output == 0 for the entire batch) by layer.

n_layers = 8
width = 200
x_batch = rng.normal(0, 1, (500, width))

activation_fns = {
    "ReLU":      relu,
    "LeakyReLU": leaky_relu,
    "GELU":      gelu,
}

print("Dead neuron fraction by layer (bias = -2.5, weight scale = 1.5/sqrt(width)):")
header = "Layer | " + " | ".join("%-10s" % k for k in activation_fns)
print(header)

x_act = {k: x_batch.copy() for k in activation_fns}

for layer in range(n_layers):
    W = rng.normal(0, 1.5 / np.sqrt(width), (width, width))
    b = -2.5 * np.ones(width)
    parts = []
    for name, f in activation_fns.items():
        z = x_act[name] @ W + b
        a = f(z)
        dead_frac = (a == 0).all(axis=0).mean()
        parts.append("%-10.4f" % dead_frac)
        x_act[name] = a
    print("  %2d  | " % (layer + 1) + " | ".join(parts))

print()
print("ReLU neurons die permanently once all batch inputs yield z <= 0.")
print("LeakyReLU: never truly dead -- alpha*z passes through, so fraction stays 0.")
print("GELU: smooth, no hard zeros, but output is near-zero for large negative z.")
print()

# GELU output values -- show the non-monotone dip
print("GELU vs ReLU output values:")
print("  z    | GELU    | ReLU  | SiLU")
for z_val in [-3.0, -1.0, -0.5, -0.17, 0.0, 0.5, 1.0, 2.0, 3.0]:
    z = np.array([z_val])
    print("  %+4.2f | %7.4f | %5.4f | %5.4f" % (
        z_val, gelu(z).item(), relu(z).item(), silu(z).item()))

print()
print("GELU(z) < 0 for z in (-0.17, 0) -- the non-monotone dip.")
print("This means the network can produce a small negative gradient signal")
print("for slightly sub-threshold inputs, which aids optimization.")
```

---

### Common misconceptions

**"ReLU never has vanishing gradients."** ReLU eliminates saturation-induced vanishing gradients for positive activations -- but dead neurons contribute zero gradient. If many neurons are dead, the effective depth of the network shrinks. Vanishing gradients can still occur in the surviving active sub-network if weight matrices have small singular values.

**"GELU is strictly better than ReLU in all settings."** For transformers and large-scale NLP, yes. For smaller models or CNNs on images, ReLU often performs comparably while being faster (no tanh computation). GELU's advantage is most pronounced when training large models on large datasets.

**"The dying ReLU problem is catastrophic and common."** With proper He initialization, initial pre-activations are centered near zero, so neuron death is rare at the start of training. The risk grows during training if learning rate is too large or gradients push biases strongly negative. In practice, dying ReLU is a concern but rarely causes total training failure in modern pipelines.

**"SwiGLU is just a fancier activation."** SwiGLU uses two separate linear projections and combines them. This means the FFN with SwiGLU has 3 weight matrices instead of 2 (to keep parameter count comparable, the hidden dimension is reduced to ~2/3 of what it would be with plain GELU). The gating is an input-dependent selection mechanism, qualitatively different from a fixed activation applied to one linear projection.

**"The output of the activation should be in [0,1] for stability."** ReLU is unbounded above and works fine. The key stability requirement is that the variance of activations doesn't explode or vanish across layers -- which is handled by weight initialization (Xavier/He), not by constraining the activation range.

---

### Papers

- Glorot, X., Bordes, A. & Bengio, Y. -- Deep Sparse Rectifier Neural Networks. *AISTATS 2011*. Popularized ReLU for deep networks.
- Maas, A.L., Hannun, A.Y. & Ng, A.Y. -- Rectifier Nonlinearities Improve Neural Network Acoustic Models. *ICML 2013*. Introduced Leaky ReLU.
- Hendrycks, D. & Gimpel, K. -- Gaussian Error Linear Units (GELUs). arXiv:1606.08415, 2016. The original GELU paper.
- Ramachandran, P., Zoph, B. & Le, Q. -- Searching for Activation Functions. arXiv:1710.05941, 2017. Introduced Swish/SiLU.
- Shazeer, N. -- GLU Variants Improve Transformer. arXiv:2002.05202, 2020. Introduced SwiGLU; showed gated variants beat GELU in transformer FFNs.

---

### Study materials

- **Book:** Goodfellow et al., *Deep Learning* Ch. 6.3 -- covers sigmoid, tanh, ReLU and the vanishing gradient problem in mathematical detail.
- **Video:** Andrej Karpathy, Makemore Series Part 3 (YouTube) -- walks through activation statistics and dead neurons in a real training run.
- **Visual:** playground.tensorflow.org -- try sigmoid vs ReLU on the spiral dataset; observe that sigmoid often fails to converge where ReLU succeeds.
- **Paper:** Klambauer et al., Self-Normalizing Neural Networks (arXiv:1706.02515) -- introduces SELU, an activation that maintains mean=0, var=1 through deep networks without batch norm. A fascinating alternative approach to the normalization problem.

---

### Read next

- [[3.3 Backpropagation]] -- activations are where the chain rule actually hurts; understanding gradient flow through each activation is core to understanding backprop.
- [[3.8 Gradient Pathologies]] -- vanishing/exploding gradients and their mitigation strategies. Activation functions are one lever; gradient clipping and residual connections are others.
- [[4.6 FFN & SwiGLU]] -- direct application: how SwiGLU is used in transformer FFNs and why it outperforms plain ReLU/GELU at scale.

---

## 3.3 Backpropagation

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[3.1 The Neuron & the MLP]], [[3.2 Activation Functions]], [[1.2 Calculus]]
**Builds toward:** [[3.4 Weight Initialization]], [[3.7 Training Mechanics]], [[3.8 Gradient Pathologies]]

---

### L1

Training a neural network means adjusting millions of parameters so that the output gets closer to the right answer. To do that, you need to know: if I nudge this specific weight slightly, does the loss go up or down, and by how much? That's the gradient.

The naive approach -- nudge one weight, measure the change in loss, repeat for every weight -- requires as many forward passes as there are parameters. For a model with 100 million parameters, that's 100 million forward passes just to compute one gradient. Useless.

Backpropagation does it in **one forward pass and one backward pass**. The key insight: the gradient of the loss with respect to any weight is computed by starting from the output (where the loss is) and working backwards through the network, reusing intermediate computations. The chain rule from calculus is what makes this possible: the gradient at each layer is the gradient from the layer above, multiplied by the local gradient at this layer.

The backward pass is what makes deep learning scalable. Without it, neural networks with more than a few parameters would be untrainable.

---

### L2

**The forward pass -- save everything.** Given input x, run the computation forward:

    z¹ = W¹x + b¹,    a¹ = f(z¹)
    z² = W²a¹ + b²,   a² = f(z²)
    ŷ = a²,           L = loss(ŷ, y)

All intermediate values (z¹, a¹, z², a²) must be saved -- the backward pass needs them.

**The backward pass -- chain rule layer by layer.** Start with the gradient of the loss with respect to the output, then work backwards:

1. Compute dL/dz² (output layer delta): for cross-entropy + sigmoid, this simplifies to ŷ - y.
2. Compute dL/dW² = (a¹)' · dL/dz²     and     dL/db² = dL/dz²
3. Propagate to previous layer: dL/da¹ = (W²)' · dL/dz²
4. Apply activation gradient: dL/dz¹ = dL/da¹ ⊙ f'(z¹)
5. Compute dL/dW¹ = x' · dL/dz¹     and     dL/db¹ = dL/dz¹

**Computational graphs.** Every operation in the network defines a node in a computational graph. Backprop is just traversing this graph in reverse topological order, accumulating gradients. This is the basis for modern automatic differentiation (autograd) systems like PyTorch.

**Gradient accumulation.** Each weight appears once in a forward pass but its gradient must be accumulated when used in multiple paths. This is why the backward function for each node adds to (+=) rather than assigns to (=) the gradient.

**Complexity.** One forward + backward pass costs ~2-3× a single forward pass in FLOPs. The memory cost is the key constraint: you must store all activations from the forward pass. For a model with L layers and batch size B, memory usage is O(B × L × d) where d is the layer width.

---

### L3

**Formal chain rule.** For scalar outputs, the chain rule states:

    ∂L/∂w = ∂L/∂z · ∂z/∂w

For vector-valued functions (which is what a layer is), we use the Jacobian. If a = f(z) where a, z ∈ ℝⁿ, then da/dz is an n×n matrix. But applying a full Jacobian at each layer is O(n²) per element -- too slow.

For element-wise activations like ReLU and sigmoid, da/dz is diagonal: each output depends only on the corresponding input. The Jacobian simplifies to a diagonal matrix diag(f'(z)), and the product (da/dz)' · δ reduces to f'(z) ⊙ δ (element-wise multiplication). This is why element-wise activations are so popular: they avoid the O(n²) Jacobian.

**Vector-Jacobian product (VJP).** What backprop actually computes is not the full Jacobian but the VJP: given upstream gradient vector v and local function f: ℝⁿ → ℝᵐ, compute Jf' · v ∈ ℝⁿ. This is always cheaper than computing Jf explicitly. Reverse-mode autodiff = composing VJPs from output to input.

**Memory vs compute tradeoff.** Naively, you store all activations: O(L × n × B) memory. Gradient checkpointing (Chen et al., 2016) trades compute for memory: only store every √L-th layer's activations and recompute the rest during the backward pass. Total memory: O(√L × n × B). Total extra compute: ~1 extra forward pass. This is now standard when training very large models.

**Exact two-layer derivation.** Let L = CE(σ(a¹W² + b²), y):

    δ² = ∂L/∂z² = ŷ - y                             (n × 1)
    ∂L/∂W² = (a¹)' δ²                                 (d × 1)
    ∂L/∂b² = δ²                                       (1-vector)
    δ¹ = ∂L/∂z¹ = ((W²)' δ²) ⊙ σ'(z¹)               (m × 1)
    ∂L/∂W¹ = x' δ¹                                    (d × m)
    ∂L/∂b¹ = δ¹

The δˡ are called "error signals" or "local gradients." The backward pass propagates them from right to left (output to input), multiplying by the transposed weight matrix at each step, then squishing by the activation derivative.

---

### L4

**Werbos (1974).** Paul Werbos derived backpropagation in his 1974 PhD thesis at Harvard, applying it to neural networks. The work was largely ignored for over a decade.

**Rumelhart, Hinton & Williams (1986).** The same algorithm was independently rediscovered and published in Nature in 1986, titled "Learning Representations by Back-propagating Errors." This paper reached a much wider audience and is usually credited with launching the modern neural network era. It showed that hidden-layer representations could be learned automatically, not hand-engineered.

**LeCun's convolutional networks (1989).** LeCun applied backprop to convolutional networks for handwriting recognition, demonstrating that the algorithm scaled to practical visual tasks with shared weight structures.

**Automatic differentiation.** Modern frameworks (Theano 2010, TensorFlow 2015, PyTorch 2016) generalize backprop into "autograd" systems that build computational graphs dynamically (PyTorch's define-by-run approach) and compute gradients automatically. The user writes forward code; the backward pass is derived symbolically or by tracing.

**The "bitter lesson" (Sutton, 2019).** Backprop is scale-invariant: the same algorithm trains a 1-layer network and a 1000-layer network. This is one reason the field's progress has been so reliably tied to compute budgets. Backprop, combined with GPU parallelism, meant that better hardware directly translated to better models without requiring new algorithms.

---

### L5

```python
# Minimal scalar-valued autograd engine (micrograd style).
# Implements reverse-mode automatic differentiation from scratch.
# Demonstrates that backprop = composing chain-rule steps in reverse topological order.

import math

class Value:
    def __init__(self, data, _children=(), _op=''):
        self.data = float(data)
        self.grad = 0.0
        self._backward = lambda: None
        self._prev = set(_children)
        self._op = _op

    def __add__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data + other.data, (self, other), '+')
        def _backward():
            self.grad += out.grad        # dL/da = dL/dout * 1
            other.grad += out.grad
        out._backward = _backward
        return out

    def __mul__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data * other.data, (self, other), '*')
        def _backward():
            self.grad += other.data * out.grad   # dL/da = dL/dout * b
            other.grad += self.data * out.grad   # dL/db = dL/dout * a
        out._backward = _backward
        return out

    def __pow__(self, exponent):
        out = Value(self.data ** exponent, (self,), '**%s' % exponent)
        def _backward():
            self.grad += exponent * (self.data ** (exponent - 1)) * out.grad
        out._backward = _backward
        return out

    def exp(self):
        e = math.exp(self.data)
        out = Value(e, (self,), 'exp')
        def _backward():
            self.grad += e * out.grad    # d(exp(x))/dx = exp(x)
        out._backward = _backward
        return out

    def sigmoid(self):
        s = 1.0 / (1.0 + math.exp(-self.data))
        out = Value(s, (self,), 'sigmoid')
        def _backward():
            self.grad += s * (1 - s) * out.grad  # d(sigmoid)/dx = sigmoid*(1-sigmoid)
        out._backward = _backward
        return out

    def log(self):
        out = Value(math.log(self.data + 1e-12), (self,), 'log')
        def _backward():
            self.grad += (1.0 / (self.data + 1e-12)) * out.grad
        out._backward = _backward
        return out

    def __neg__(self): return self * -1
    def __sub__(self, other): return self + (-other)
    def __truediv__(self, other): return self * other**-1
    def __radd__(self, other): return self + other
    def __rmul__(self, other): return self * other
    def __rsub__(self, other): return other + (-self)
    def __rtruediv__(self, other): return other * self**-1
    def __repr__(self): return "Value(%.4f, grad=%.4f)" % (self.data, self.grad)

    def backward(self):
        topo, visited = [], set()
        def build(v):
            if id(v) not in visited:
                visited.add(id(v))
                for child in v._prev:
                    build(child)
                topo.append(v)
        build(self)
        self.grad = 1.0
        for v in reversed(topo):
            v._backward()

# --- Gradient check: verify autograd against numerical differentiation ---
print("=== Gradient check: autograd vs numerical ===\n")

def check(expr_fn, inputs, h=1e-5):
    vals = [Value(x) for x in inputs]
    out = expr_fn(*vals)
    out.backward()
    ag_grads = [v.grad for v in vals]

    ng_grads = []
    for i in range(len(inputs)):
        x_plus  = inputs[:]
        x_minus = inputs[:]
        x_plus[i]  += h
        x_minus[i] -= h
        ng = (expr_fn(*[Value(v) for v in x_plus]).data -
              expr_fn(*[Value(v) for v in x_minus]).data) / (2 * h)
        ng_grads.append(ng)

    return ag_grads, ng_grads

def f1(a, b):
    return (a * b + a ** 2).sigmoid()

def f2(a, b, c):
    return (a + b).sigmoid() * c.log()

for name, fn, inputs in [
    ("sigmoid(a*b + a^2)", f1, [0.5, -1.3]),
    ("sigmoid(a+b)*log(c)", f2, [1.0, 0.7, 2.5]),
]:
    ag, ng = check(fn, inputs)
    print("Function: %s" % name)
    for i, (a, n) in enumerate(zip(ag, ng)):
        print("  input[%d]:  autograd=%.6f  numerical=%.6f  err=%.2e" % (
            i, a, n, abs(a - n)))
    print()

# --- Train a two-neuron network on XOR using the autograd engine ---
print("=== XOR training with scalar autograd ===\n")
print("(Slow -- scalar Values, no vectorization. For demonstration only.)\n")

import random
random.seed(42)
def randn(): return random.gauss(0, 0.5)

# 2 inputs, 2 hidden neurons, 1 output
W1 = [[Value(randn()) for _ in range(2)] for _ in range(2)]  # 2 hidden x 2 in
b1 = [Value(0.0), Value(0.0)]
W2 = [Value(randn()) for _ in range(2)]                       # 1 out x 2 hidden
b2 = Value(0.0)

def mlp_forward(x):
    # Hidden layer
    h = [(sum(W1[j][i] * x[i] for i in range(2)) + b1[j]).sigmoid() for j in range(2)]
    # Output
    return (sum(W2[j] * h[j] for j in range(2)) + b2).sigmoid()

XOR = [([0,0], 0), ([0,1], 1), ([1,0], 1), ([1,1], 0)]
params = [p for row in W1 for p in row] + b1 + W2 + [b2]

lr = 1.0
for step in range(2000):
    total_loss = Value(0.0)
    for (xi, yi) in XOR:
        xi_vals = [Value(float(v)) for v in xi]
        pred = mlp_forward(xi_vals)
        yi_val = Value(float(yi))
        loss = -(yi_val * pred.log() + (Value(1.0) - yi_val) * (Value(1.0) - pred).log())
        total_loss = total_loss + loss

    for p in params:
        p.grad = 0.0
    total_loss.backward()

    for p in params:
        p.data -= lr * p.grad

    if step % 400 == 0:
        print("step %4d  loss=%.4f" % (step, total_loss.data))

print()
print("Final predictions:")
for (xi, yi) in XOR:
    xi_vals = [Value(float(v)) for v in xi]
    pred = mlp_forward(xi_vals)
    print("  %s -> target=%d  pred=%.4f  class=%d" % (
        xi, yi, pred.data, int(pred.data > 0.5)))

print()
print("The same XOR problem as node 3.1, solved using our autograd engine.")
print("The engine traced the computation graph, applied the chain rule in reverse,")
print("and updated every parameter in O(forward pass) time -- that's backprop.")
```

---

### Common misconceptions

**"Backprop computes 'what the network thinks it got wrong.'"** Backprop computes mathematical gradients -- the direction and magnitude of change in the loss with respect to each parameter. It says nothing about what the network "understands." Calling gradients "error signals" is a useful shorthand, not a description of any semantic property.

**"Backprop requires differentiable operations throughout."** Almost, but not exactly. ReLU is not differentiable at z=0, yet backprop works fine in practice: the subgradient (gradient set to 0 or 1 at the kink) is used. The measure-zero discontinuity at z=0 is rarely encountered in practice and doesn't affect convergence.

**"Backprop is the same as gradient descent."** Backprop is the algorithm for computing gradients. Gradient descent is the algorithm for using those gradients to update parameters. They're separate steps. Backprop feeds gradient descent. You could use any optimizer (Adam, SGD, AdaGrad) after computing gradients via backprop.

**"The backward pass is slower than the forward pass."** Not by much. A backward pass costs roughly 2-3× a forward pass in FLOPs. Memory is often the binding constraint, not compute -- you must keep all forward activations in memory until their corresponding backward pass.

**"Autograd frameworks compute backprop symbolically."** Modern frameworks like PyTorch use dynamic computation graphs: they trace the operations in your forward code at runtime, building the graph as you go. The backward pass is then computed by traversing this dynamic graph. This "define-by-run" approach (vs Theano/TensorFlow 1.x's "define-then-run") is what makes PyTorch feel like regular Python.

---

### Papers

- Rumelhart, D.E., Hinton, G.E. & Williams, R.J. -- Learning Representations by Back-propagating Errors. *Nature*, 323:533-536, 1986. The paper that launched modern deep learning. Pre-arXiv.
- Werbos, P. -- Beyond Regression: New Tools for Prediction and Analysis in the Behavioral Sciences. PhD Thesis, Harvard University, 1974. The original derivation of backpropagation. Pre-arXiv.
- Chen, T., Xu, B., Zhang, C. & Guestrin, C. -- Training Deep Nets with Sublinear Memory Cost. arXiv:1604.06174, 2016. Gradient checkpointing: trade compute for memory in the backward pass.
- Baydin, A.G., Pearlmutter, B.A., Radul, A.A. & Siskind, J.M. -- Automatic Differentiation in Machine Learning: a Survey. arXiv:1502.05767, 2015. Comprehensive survey of forward-mode vs reverse-mode autodiff.
- Paszke, A., et al. -- PyTorch: An Imperative Style, High-Performance Deep Learning Library. *NeurIPS 2019*. arXiv:1912.01703. The paper describing PyTorch's autograd design.

---

### Study materials

- **Video:** Andrej Karpathy, "The spelled-out intro to neural networks and backpropagation: building micrograd" (YouTube, 2022) -- builds the autograd engine in this node's L5 from scratch in 2.5 hours. The best hands-on introduction to backprop that exists.
- **Book:** Goodfellow et al., *Deep Learning* Ch. 6.5 -- covers backprop from first principles with full Jacobian notation.
- **Blog:** Colah's "Calculus on Computational Graphs: Backpropagation" (colah.github.io) -- visual explanation of how the chain rule maps to graph traversal.
- **Code:** karpathy/micrograd on GitHub -- the minimal autograd engine (~150 lines) this node's L5 is modeled on. Read the source.

---

### Read next

- [[3.4 Weight Initialization]] -- backprop tells you how to update weights; initialization tells you where to start. Start badly and gradients vanish or explode from step one.
- [[3.7 Training Mechanics]] -- optimizers (SGD, Adam, AdamW) are how you turn gradients from backprop into parameter updates.
- [[3.8 Gradient Pathologies]] -- what goes wrong with gradients: vanishing, exploding, dead neurons, and how residual connections, normalization, and gradient clipping address them.

---

## 3.4 Weight Initialization

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[3.1 The Neuron & the MLP]], [[3.2 Activation Functions]], [[3.3 Backpropagation]]
**Builds toward:** [[3.5 Normalization]], [[3.8 Gradient Pathologies]]

---

### L1

Before training starts, every weight in the network needs a starting value. The choice matters enormously -- bad initialization can make it impossible to train the network at all, while good initialization gives the optimizer a running start.

**Zero initialization fails.** If all weights start at zero, every neuron in a given layer computes exactly the same thing -- they're all looking at the same inputs with the same weights. They'll also receive the same gradient and update identically. All neurons in a layer stay synchronized forever. This is the "symmetry problem": zero initialization is symmetric across neurons, and symmetry is never broken.

**Random initialization also fails if the scale is wrong.** Initialize weights too large (e.g., from N(0, 1)): the activations grow exponentially through layers, saturating sigmoid/tanh neurons and producing exploding gradients. Initialize too small (e.g., from N(0, 0.001)): the activations shrink exponentially, everything becomes zero, and gradients vanish.

The goal is to choose weights so that the **variance of activations and gradients stays roughly constant across layers** -- neither exploding nor vanishing. This is what Xavier and He initialization achieve.

---

### L2

**What "variance stability" means.** At initialization, we want:

    Var(aˡ) ≈ Var(aˡ⁻¹)  for all layers l

If this holds, signals neither grow nor shrink as they pass through the network. The same logic applies to gradients in the backward pass.

**Xavier / Glorot initialization (2010).** For tanh activations (which are approximately linear around zero at initialization):

    Var(Wᵢⱼ) = 2 / (fan_in + fan_out)

where fan_in is the number of inputs to a layer and fan_out the number of outputs. In practice: sample from N(0, √(2/(fan_in+fan_out))) or U[−√(6/(fan_in+fan_out)), +√(6/(fan_in+fan_out))].

**He / Kaiming initialization (2015).** For ReLU activations -- which zero out half their inputs:

    Var(Wᵢⱼ) = 2 / fan_in

Sample from N(0, √(2/fan_in)). The factor of 2 compensates for the fact that ReLU kills half the neurons, halving the effective signal.

**Biases.** Almost always initialized to zero. Zero bias with small random weights avoids starting in the dead zone for ReLU while breaking weight symmetry.

**Modern transformers.** GPT-style models use a modified He scheme: standard N(0, 0.02) for embeddings and the input projections, with a factor of 1/√(2L) applied to the output projections of residual blocks (L = number of layers). This keeps the output of the residual stream stable at initialization.

---

### L3

**Variance propagation through a linear layer.** Consider one layer: z = Wx where x ∈ ℝⁿ, W ∈ ℝᵐˣⁿ, and W's entries are i.i.d. with mean 0, variance σ²_W.

    Var(zⱼ) = Σᵢ Var(Wⱼᵢ xᵢ) = Σᵢ σ²_W · Var(xᵢ) = n · σ²_W · Var(x)

For the output variance to equal the input variance, we need:

    n · σ²_W = 1    →    σ²_W = 1/n = 1/fan_in

This is the "signal preservation" argument. Xavier's derivation applies this to both forward and backward passes and takes the average:

    σ²_W = 2 / (fan_in + fan_out)

**Adjustment for ReLU.** For ReLU, roughly half the neurons output 0 at any time. This halves the effective signal. To maintain variance:

    fan_in · σ²_W · E[ReLU(x)²] = Var(x)

Under the assumption that the pre-activations z are i.i.d. zero-mean with variance σ²:

    E[ReLU(z)²] = σ²/2

Plugging in: fan_in · σ²_W · (σ²/2) = σ²  →  σ²_W = 2/fan_in. This is He initialization.

**Gradient variance.** The same analysis applies to gradients in the backward pass. The gradient ∂L/∂xᵢ = Σⱼ Wⱼᵢ · δⱼ. For Var(grad) to equal Var(upstream grad):

    σ²_W = 1/fan_out (from the backward pass constraint)

Xavier takes the geometric mean of these two constraints. He ignores the fan_out constraint because the dominant direction in ReLU networks is forward.

**Why modern networks need less care about initialization.** Layer normalization and batch normalization (node 3.5) normalize activations at each layer, breaking the variance explosion/vanishing chain. With normalization layers, initialization is less critical -- the normalization will bring activations back to unit variance regardless of initialization. This is one reason transformers (which use LayerNorm throughout) are more robust to initialization choices than plain MLPs.

---

### L4

**The pre-2010 era: random Gaussians.** Early neural networks typically used N(0, σ²) initialization with σ chosen heuristically. The connection between initialization scale and gradient flow wasn't formally understood. Networks deeper than 3-4 layers were essentially untrainable with sigmoid activations because of vanishing gradients.

**Glorot & Bengio (2010).** Xavier Glorot and Yoshua Bengio published the first formal analysis of how initialization scale affects variance propagation. The paper also diagnosed sigmoid saturation as a key failure mode and showed that linear activations at initialization require the 2/(fan_in+fan_out) scaling. This gave practitioners the first principled initialization recipe.

**He, Zhang et al. (2015).** Kaiming He's team extended the analysis to ReLU activations, adding the factor of 2 to account for ReLU's zeroing behavior. The He initialization paper accompanied the residual network (ResNet) paper, enabling stable training of networks up to 1000 layers.

**Today: initialization + normalization.** For modern transformer architectures with LayerNorm in every block, initialization matters less because normalization corrects the variance at each block boundary. The GPT series uses simple N(0, 0.02) for most parameters. The primary remaining concern is the residual scaling: each residual block adds to the residual stream, and without special scaling (1/√(2L)), the residual stream's variance grows with depth.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

# Demonstrate how initialization affects activation and gradient variance
# across layers at the start of training.

n_layers = 10
width = 256
batch_size = 128

def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))

def relu(z):
    return np.maximum(0.0, z)

def tanh_act(z):
    return np.tanh(z)

def sigmoid_grad(a):
    return a * (1 - a)

def relu_grad(z):
    return (z > 0).astype(float)

def tanh_grad(z):
    return 1.0 - np.tanh(z) ** 2

x0 = rng.normal(0, 1, (batch_size, width))

init_schemes = {
    "constant(0.01)": ("constant", 0.01, None),
    "Xavier (tanh)":  ("xavier", None, None),
    "He (ReLU)":      ("he", None, None),
    "too_large(3.0)": ("constant", 3.0, None),
}

activation_sets = {
    "sigmoid": (sigmoid, sigmoid_grad),
    "tanh":    (tanh_act, tanh_grad),
    "relu":    (relu, relu_grad),
}

def make_weights(scheme, fan_in, fan_out):
    if scheme[0] == "constant":
        return rng.normal(0, scheme[1], (fan_in, fan_out))
    elif scheme[0] == "xavier":
        std = np.sqrt(2.0 / (fan_in + fan_out))
        return rng.normal(0, std, (fan_in, fan_out))
    elif scheme[0] == "he":
        std = np.sqrt(2.0 / fan_in)
        return rng.normal(0, std, (fan_in, fan_out))

print("Activation variance by layer (forward pass)")
print("Good init keeps variance near 1.0 throughout\n")

for act_name, (act_fn, act_grad_fn) in activation_sets.items():
    print("  Activation: %s" % act_name)
    print("  Layer | " + " | ".join("%-15s" % k for k in init_schemes))

    for layer_idx in range(n_layers):
        row_parts = []
        for scheme_name, scheme in init_schemes.items():
            # Re-run forward pass up to this layer from fresh weights each time
            # (seeded so each scheme's layers are independent)
            rng2 = np.random.default_rng(layer_idx * 100 + hash(scheme_name) % 100)
            x = rng.normal(0, 1, (batch_size, width))
            for l in range(layer_idx + 1):
                W_l = make_weights(scheme, width, width)
                x = act_fn(x @ W_l)
            row_parts.append("%-15.4f" % float(np.var(x)))
        print("    %2d  | " % (layer_idx + 1) + " | ".join(row_parts))
    print()

print("Expected behavior:")
print("  constant(0.01): variance collapses to 0 (signal vanishes)")
print("  Xavier with tanh: stays near 1.0 (the target)")
print("  He with ReLU: stays near 1.0 (designed for ReLU)")
print("  too_large(3.0): variance explodes, sigmoid/tanh saturate")
print()
print("Note: Xavier + ReLU combination is suboptimal (var drifts).")
print("      He + ReLU is the correct pairing.")
print("      For tanh, Xavier is correct; He slightly overshoots.")
```

---

### Common misconceptions

**"Any random initialization works as long as it's not zero."** Scale matters critically. N(0, 1) is random and non-zero, but it produces exploding activations in deep networks with sigmoid. The scale must be chosen based on network depth, width, and activation function.

**"Xavier initialization works for ReLU."** Xavier assumes the activation function is approximately linear (tanh, sigmoid near zero). ReLU kills half its inputs, so Xavier undershoots by a factor of √2. Use He initialization for ReLU and its variants (Leaky ReLU, ELU). Using Xavier with ReLU is one of the most common initialization mistakes.

**"Better initialization means you don't need batch normalization."** No -- they solve different problems. Initialization sets the distribution at step 0. As training progresses, activations drift away from the initial distribution. Batch normalization continuously renormalizes activations. Both matter; they're complementary.

**"Initialization is a solved problem."** It's better understood than in 2010, but not fully solved. Residual network initialization, transformer-specific initialization, and initialization for quantized models each have their own subtleties. The 1/√(2L) residual scaling for GPT models was derived empirically, not from a complete theory.

**"The same initialization works for all layers."** Layers close to the output receive larger gradient signals (they're closer to the loss); layers close to the input receive smaller signals. Uniform initialization across all layers is a simplification that works adequately, but architectures like FixUp (Zhang et al., 2019) show that per-layer scaling can improve training.

---

### Papers

- Glorot, X. & Bengio, Y. -- Understanding the Difficulty of Training Deep Feedforward Neural Networks. *AISTATS 2010*. Introduced Xavier/Glorot initialization; formal variance propagation analysis.
- He, K., Zhang, X., Ren, S. & Sun, J. -- Delving Deep into Rectifiers: Surpassing Human-Level Performance on ImageNet Classification. *ICCV 2015*. arXiv:1502.01852. He/Kaiming initialization; enabled ResNets to go 100+ layers.
- Zhang, H., Dauphin, Y.N. & Ma, T. -- Fixup Initialization: Residual Learning Without Normalization. *ICLR 2019*. arXiv:1901.09321. Per-layer scaling to enable residual networks without batch norm.
- Huang, G., Liu, Z., Maaten, L.V.D. & Weinberger, K.Q. -- Densely Connected Convolutional Networks. *CVPR 2017*. arXiv:1608.06993. Shows that skip connections across layers significantly reduce initialization sensitivity.

---

### Study materials

- **Blog:** "A Recipe for Training Neural Networks" -- Andrej Karpathy (karpathy.github.io). Section on initialization covers practical advice that bridges theory and practice.
- **Book:** Goodfellow et al., *Deep Learning* Ch. 8.4 -- covers random initialization, variance propagation, and the Glorot/He derivations.
- **Video:** Andrej Karpathy, Makemore Part 3 (YouTube) -- live-debugs an initialization problem during training; demonstrates measuring activation and gradient statistics during training.
- **Visual:** plotting the distribution of activations (histograms) at each layer during a forward pass is the most direct diagnostic for initialization problems. Look for: distributions collapsing to zero (too small), distributions hitting saturation limits (too large), or reasonable bell-shaped distributions (correct).

---

### Read next

- [[3.5 Normalization]] -- batch normalization, layer normalization, and group normalization directly address the problem initialization partially solves: keeping activation distributions stable during training.
- [[3.8 Gradient Pathologies]] -- vanishing/exploding gradients; initialization is the first defense, normalization is the second, residual connections are the third.
- [[3.3 Backpropagation]] -- the backward pass analysis mirrors the forward pass analysis; bad initialization causes gradient variance to explode or vanish layer by layer.

---

## 3.5 Normalization

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[3.1 The Neuron & the MLP]], [[3.4 Weight Initialization]], [[1.1 Linear Algebra]]
**Builds toward:** [[3.8 Gradient Pathologies]], [[4.7 Residuals & normalization placement]], [[4.6 FFN & SwiGLU]]

---

### L1

Even with perfect initialization, activation distributions drift as training proceeds. The weights in layer 1 update, which changes the distribution of inputs to layer 2, which changes how layer 2's weights update, which changes inputs to layer 3 -- and so on. Each layer is constantly adapting to a moving target. This is called **internal covariate shift**, and it makes training slow and fragile.

Normalization layers fix this: after each transformation, they force the activations back to a well-defined distribution (zero mean, unit variance), then immediately apply learnable scale and shift parameters to let the network restore any distribution it needs. The result: each layer always receives inputs from a predictable distribution regardless of what the previous layer is doing.

Batch Normalization (BatchNorm) was the breakthrough that made very deep CNNs trainable in 2015 -- it reduced training time by 14× on ImageNet. But BatchNorm works by averaging over a batch of examples, and doesn't work well for variable-length sequences. Layer Normalization (LayerNorm) normalizes over the feature dimension instead, and is what transformers use. Modern LLMs often use RMSNorm, a simpler variant that skips the mean-centering step.

---

### L2

**Batch Normalization (BN).** Given a batch of pre-activations z ∈ ℝ^{B×d} (B examples, d features):

1. Compute batch mean and variance: μ = mean(z, axis=batch), σ² = var(z, axis=batch)
2. Normalize: ẑ = (z - μ) / √(σ² + ε)
3. Scale and shift: y = γ ⊙ ẑ + β (γ, β are learned per-feature parameters)

At inference, μ and σ² are replaced by running averages accumulated during training (since you may not have a full batch). This creates a train/inference discrepancy that must be handled carefully.

**Layer Normalization (LN).** Same computation but along the feature dimension, not the batch dimension:

1. For each example x ∈ ℝᵈ: μ = mean(x), σ² = var(x)
2. Normalize: x̂ = (x - μ) / √(σ² + ε)
3. Scale and shift: y = γ ⊙ x̂ + β

No batch statistics -- normalization is per-example. No train/inference discrepancy. Works for any batch size including 1.

**RMSNorm.** Simplified layer norm that skips mean centering:

    RMSNorm(x) = x / RMS(x) · γ,    where RMS(x) = √((1/d) Σⱼ xⱼ²)

About 7-15% faster than LN (one fewer reduction). The mean centering step in LN turns out to be unnecessary if the network has biases elsewhere; RMSNorm works as well or better on LLMs (LLaMA 1-3, Mistral, Gemma).

**Where each is used:**
- **BatchNorm:** CNNs (ResNet, EfficientNet). Normalizes over (B, H, W) for each channel.
- **LayerNorm:** Transformers (BERT, GPT-2/3). Normalizes over the feature (embedding) dimension.
- **RMSNorm:** Modern LLMs (LLaMA 1-3, Mistral, Qwen, Gemma, GPT-4 architecture likely). Same placement as LayerNorm but faster.
- **GroupNorm:** CNNs with small batches. Splits channels into groups and normalizes per group.
- **InstanceNorm:** Style transfer. Normalizes per-example, per-channel.

---

### L3

**The internal covariate shift argument (Ioffe & Szegedy, 2015).** Formally: let xˡ be the input to layer l. As the parameters of layers 1, ..., l-1 change during training, the distribution p(xˡ | θ₁, ..., θₗ₋₁) shifts. Layer l must continuously adapt to this moving distribution, which impedes optimization. BatchNorm fixes the first two moments (mean and variance) of xˡ, removing the distribution shift caused by earlier layer updates.

**The learnable γ and β parameters.** After normalization, the activations have zero mean and unit variance. This might not be optimal for the network -- for instance, some transformations work better with a different scale. The γ and β parameters are initialized as γ=1, β=0 (identity), and the network learns to restore whatever distribution is useful. This means normalization is non-destructive: the network can always "undo" it.

**Pre-norm vs post-norm in transformers.** Original transformer (Vaswani et al., 2017) used post-norm: apply LayerNorm after the residual addition (x + f(x)). GPT-2 and subsequent models switched to pre-norm: apply LayerNorm before the sublayer (x + f(LN(x))). Pre-norm is more stable at initialization (the residual stream starts as identity, LN normalizes the branch input) and allows training to 100B+ parameters without careful warm-up schedules.

**Why RMSNorm works without centering.** The mean subtraction in LayerNorm removes any constant shift in the feature vector. But networks have bias terms throughout -- bias terms can absorb any mean shift. So the centering step in LayerNorm is partially redundant. RMSNorm drops it and relies on the network's existing bias parameters. Empirically, LN and RMSNorm converge to similar quality; RMSNorm is faster.

**Gradient flow.** Normalization improves gradient flow because:
1. It prevents activation saturation (sigmoid/tanh saturate when |z| is large; normalization keeps |z| moderate).
2. It reduces the magnitude of the Jacobian through each layer, which in turn prevents exploding gradients.
3. For residual networks with pre-norm, the gradient can flow directly through the residual path (∂L/∂x = ∂L/∂(x + f(LN(x))) = ∂L/∂y · (1 + ∂f(LN(x))/∂x)). The "1" term provides a direct gradient path.

---

### L4

**Batch Normalization (2015).** Ioffe and Szegedy's BatchNorm paper is one of the most cited in all of deep learning. It reduced the number of training steps needed for ResNet-style models by 14×, enabled higher learning rates, and acted as a regularizer (via the random batch statistics acting as noise). For about three years after 2015, almost every new CNN architecture included BatchNorm.

**The problem with BatchNorm for sequences.** For variable-length sequences (NLP tasks), the batch dimension and sequence dimension are interleaved. Different sequence positions have different semantic roles; averaging statistics across a batch of sequences with different lengths is meaningless. LayerNorm (Ba et al., 2016) was introduced for RNNs and later adopted by transformers.

**RMSNorm (2019).** Zhang & Sennrich showed that the mean centering step in LayerNorm contributes little to the final performance, while removing it reduces the computational cost. RMSNorm has since become the standard for new LLM architectures.

**Normalization as the alternative to initialization.** The combination of residual connections + pre-LayerNorm means that transformers are remarkably insensitive to initialization scale. You can initialize all weights from N(0, 0.02) and the model trains stably regardless of depth. This is a stark contrast to pre-normalization deep networks where initialization was life-or-death. Normalization didn't just improve training -- it changed which aspects of the architecture mattered.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

# Batch Normalization and Layer Normalization from scratch.
# Compare activation distributions with and without normalization
# across a deep network.

def batch_norm(z, gamma, beta, eps=1e-5):
    mu = z.mean(axis=0, keepdims=True)        # (1, d) -- mean over batch
    var = z.var(axis=0, keepdims=True)         # (1, d) -- variance over batch
    z_hat = (z - mu) / np.sqrt(var + eps)     # (B, d) -- normalized
    return gamma * z_hat + beta, mu, var, z_hat

def layer_norm(x, gamma, beta, eps=1e-5):
    mu = x.mean(axis=-1, keepdims=True)        # (B, 1) -- mean over features
    var = x.var(axis=-1, keepdims=True)        # (B, 1) -- variance over features
    x_hat = (x - mu) / np.sqrt(var + eps)     # (B, d) -- normalized
    return gamma * x_hat + beta, mu, var, x_hat

def rms_norm(x, gamma, eps=1e-5):
    rms = np.sqrt((x ** 2).mean(axis=-1, keepdims=True) + eps)
    return gamma * (x / rms)

def relu(z):
    return np.maximum(0, z)

# Forward pass: compare variance of activations with and without normalization
n_layers = 8
d = 128
B = 64

# Slightly large initialization to expose the variance explosion problem
def init_weights():
    return rng.normal(0, 0.5, (d, d))

x_no_norm = rng.normal(0, 1, (B, d))
x_bn = x_no_norm.copy()
x_ln = x_no_norm.copy()

gamma_ones = np.ones((1, d))
beta_zeros = np.zeros((1, d))

print("Activation variance across layers (std = 0.5 initialization, ReLU):")
print("Layer | No Norm    | BatchNorm  | LayerNorm")

for layer in range(n_layers):
    W = init_weights()

    # No normalization
    x_no_norm = relu(x_no_norm @ W)
    var_no = float(np.var(x_no_norm))

    # With BatchNorm
    z_bn = x_bn @ W
    x_bn, *_ = batch_norm(z_bn, gamma_ones, beta_zeros)
    x_bn = relu(x_bn)
    var_bn = float(np.var(x_bn))

    # With LayerNorm
    z_ln = x_ln @ W
    x_ln, *_ = layer_norm(z_ln, gamma_ones, beta_zeros)
    x_ln = relu(x_ln)
    var_ln = float(np.var(x_ln))

    print("  %2d  | %10.4f | %10.4f | %10.4f" % (
        layer + 1, var_no, var_bn, var_ln))

print()
print("Without normalization: variance drifts -- signal may explode or vanish.")
print("With BatchNorm/LayerNorm: variance stays near 0.5 (ReLU halves var from 1.0).\n")

# BatchNorm train vs inference discrepancy demo
print("=== BatchNorm train vs inference ===\n")

rng2 = np.random.default_rng(7)
W_demo = rng2.normal(0, 0.3, (32, 32))
gamma_d = np.ones((1, 32))
beta_d = np.zeros((1, 32))
eps = 1e-5

# Simulate training: accumulate running statistics
running_mean = np.zeros((1, 32))
running_var = np.ones((1, 32))
momentum = 0.1

for step in range(50):
    x_batch = rng2.normal(3.0, 2.0, (64, 32))   # non-zero mean input
    z = x_batch @ W_demo
    mu = z.mean(axis=0, keepdims=True)
    var = z.var(axis=0, keepdims=True)
    running_mean = (1 - momentum) * running_mean + momentum * mu
    running_var  = (1 - momentum) * running_var  + momentum * var

# Inference: use running stats, not batch stats
x_inf = rng2.normal(3.0, 2.0, (4, 32))          # small batch (e.g., 4 examples)
z_inf = x_inf @ W_demo

# BatchNorm inference (use running stats)
out_train = (z_inf - running_mean) / np.sqrt(running_var + eps)

# What would happen with current-batch stats (wrong at inference)
mu_wrong = z_inf.mean(axis=0, keepdims=True)
var_wrong = z_inf.var(axis=0, keepdims=True)
out_wrong = (z_inf - mu_wrong) / np.sqrt(var_wrong + eps)

print("BN inference with running stats (correct): mean=%.4f, std=%.4f" % (
    float(out_train.mean()), float(out_train.std())))
print("BN inference with batch stats (incorrect): mean=%.4f, std=%.4f" % (
    float(out_wrong.mean()), float(out_wrong.std())))
print()
print("LayerNorm has no train/inference discrepancy -- it only uses per-example stats.")

# RMSNorm vs LayerNorm
print()
print("=== RMSNorm vs LayerNorm ===")
x_test = rng.normal(0.5, 2.0, (8, 64))   # non-zero mean
gamma_rms = np.ones(64)

ln_out, *_ = layer_norm(x_test, np.ones((1, 64)), np.zeros((1, 64)))
rn_out = rms_norm(x_test, gamma_rms)

print("Input:    mean=%.4f  std=%.4f" % (float(x_test.mean()), float(x_test.std())))
print("LayerNorm: mean=%.4f  std=%.4f (zero mean enforced)" % (
    float(ln_out.mean()), float(ln_out.std())))
print("RMSNorm:   mean=%.4f  std=%.4f (mean NOT enforced, but scale is)" % (
    float(rn_out.mean()), float(rn_out.std())))
print()
print("RMSNorm doesn't subtract the mean -- it only rescales by the RMS.")
print("Works in practice because network biases absorb any mean shift.")
```

---

### Common misconceptions

**"Batch normalization is just data normalization."** Data normalization (preprocessing) is applied once to the input features before training. Batch normalization is applied at every layer during every forward pass, using statistics computed from the current mini-batch. It's a dynamic, trainable normalization that changes throughout training.

**"Layer normalization and batch normalization are interchangeable."** They normalize over different dimensions and have different properties. BatchNorm has a train/inference discrepancy (running stats vs batch stats) and breaks with small batches; it also doesn't work for variable-length sequences. LayerNorm has neither of these problems. For transformers and NLP, LayerNorm/RMSNorm is the correct choice.

**"The γ and β parameters mean normalization can do anything."** If γ and β can restore any distribution, why normalize at all? The point is the optimization landscape. Starting from a normalized distribution, gradient descent converges much faster, even if the network could in principle learn the same function without normalization. The normalization constrains the optimization path, not the final solution.

**"Batch normalization acts only as a regularizer."** The regularization effect is a side effect: because mini-batch statistics are noisy, they inject stochasticity similar to dropout. This acts as regularization. But the primary motivation was to stabilize training dynamics, not regularization. Using very large batch sizes with BN reduces this regularization effect, which can slightly hurt generalization.

**"Pre-norm is always better than post-norm."** Pre-norm (LN before the sublayer) is more stable for training, especially for large models. But post-norm (LN after the residual addition) sometimes achieves slightly better final performance -- the original transformer used post-norm. For training stability at scale, pre-norm is preferred. GPT-style models all use pre-norm.

---

### Papers

- Ioffe, S. & Szegedy, C. -- Batch Normalization: Accelerating Deep Network Training by Reducing Internal Covariate Shift. *ICML 2015*. arXiv:1502.03167. Introduced BatchNorm; 14× speedup on ImageNet.
- Ba, J., Kiros, J. & Hinton, G. -- Layer Normalization. arXiv:1607.06450, 2016. Introduced LayerNorm for RNNs; later adopted by transformers.
- Zhang, B. & Sennrich, R. -- Root Mean Square Layer Normalization. *NeurIPS 2019*. arXiv:1910.07467. Introduced RMSNorm; showed mean centering is unnecessary.
- Wu, Y. & He, K. -- Group Normalization. *ECCV 2018*. arXiv:1803.08494. Works for small batches by normalizing within groups of channels.
- Santurkar, S., Tsipras, D., Ilyas, A. & Madry, A. -- How Does Batch Normalization Help Optimization? *NeurIPS 2018*. arXiv:1805.11604. Argues BN works by smoothing the loss landscape, not reducing internal covariate shift.

---

### Study materials

- **Book:** Goodfellow et al., *Deep Learning* Ch. 8.7 -- covers batch normalization, the running statistics mechanism, and the train/inference discrepancy.
- **Video:** Andrej Karpathy, Makemore Part 3 (YouTube) -- implements BatchNorm from scratch in a character-level language model, with extensive diagnosis of "dead neurons" and "saturated activations."
- **Paper:** Santurkar et al. (2018) above -- the revisionist paper arguing that BN's benefit isn't what Ioffe/Szegedy claimed. Important for understanding what BN actually does.
- **Visual:** histogram the activations at each layer, before and after normalization, during a training run. This is the most direct way to see what normalization is doing.

---

### Read next

- [[4.7 Residuals & normalization placement]] -- LayerNorm in the context of transformer blocks; pre-norm vs post-norm placement; how residual connections combine with LayerNorm to enable stable deep training.
- [[3.8 Gradient Pathologies]] -- the problem normalization partially solves; residual connections and gradient clipping are the other tools.
- [[3.7 Training Mechanics]] -- normalization interacts with learning rate scheduling and optimizer choice. Large batch training with BN changes the effective learning rate scaling.

---

## 3.6 Regularization in DL

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[3.1 The Neuron & the MLP]], [[2.4 Regularization]], [[2.3 Bias-Variance Tradeoff]]
**Builds toward:** [[3.7 Training Mechanics]], [[4.4 Self-attention]]

---

### L1

A neural network with enough capacity can memorize the training data perfectly. If you train long enough, it will -- every training example, every label, every noise artifact. This is overfitting: the network has learned the training set rather than the underlying pattern.

Regularization is any technique that reduces overfitting by constraining what the network can learn. The classical approaches from machine learning (L1, L2 penalties) work on deep networks too. But neural networks introduced new techniques, of which dropout is the most famous.

**Dropout:** during training, randomly zero out a fraction of neurons at every forward pass. No single neuron can be relied on -- the network must learn redundant representations spread across many neurons. At test time, all neurons are active, and their outputs are scaled down to match the expected value during training. The net effect is an implicit ensemble of many different sub-networks, trained on different data at each step.

Beyond dropout, the main regularization tools for deep learning are: weight decay (L2 penalty on weights), early stopping (stop training before the model overfits), and data augmentation (artificially expand the training set by transforming existing examples).

---

### L2

**Dropout.** Introduced with probability p of dropping (zeroing) each neuron. The surviving neurons are scaled by 1/(1-p) to maintain expected output (inverted dropout). At test time: no dropping, no scaling -- use all neurons.

    a_train = (mask ⊙ a) / (1 - p),    mask ~ Bernoulli(1 - p)
    a_test  = a

Inverted dropout (scaling at train time) is the standard -- it means test code doesn't need to know about the dropout rate.

**Weight decay (L2).** Add λ‖θ‖² to the loss:

    L_reg(θ) = L(θ) + λ/2 · Σᵢ θᵢ²

The gradient update becomes: θ ← θ - η(∇L + λθ) = (1 - ηλ)θ - η∇L

The (1 - ηλ) term shrinks every weight slightly at each step. For SGD, L2 regularization and weight decay are equivalent. For Adam, they're NOT: L2 regularization enters the adaptive moment estimates (m and v), which changes the effective decay. AdamW (node 2.4) fixes this by applying the decay directly.

**Early stopping.** Monitor validation loss during training. Stop when it starts rising (indicating overfitting has begun). Keep the checkpoint with the lowest validation loss. Simple, effective, zero computational overhead. The main cost: you must hold out a validation set.

**Data augmentation.** Artificially expand the training set by applying label-preserving transformations: flip, crop, rotate, color jitter (images); back-translation, synonym substitution (text); time stretching, pitch shift (audio). Augmentation is domain-specific but is often the single most impactful regularization technique for computer vision.

**Dropout variants for transformers:**
- Attention dropout: randomly zero some attention weights (used in original transformer, BERT, GPT-2)
- Residual dropout: apply dropout to the output of each sublayer before adding to the residual stream
- DropPath / Stochastic Depth: randomly drop entire residual blocks during training

---

### L3

**Dropout as model ensemble.** With dropout rate p and d hidden neurons, there are (1-p)^d ≈ e^{-pd} possible sub-networks (each neuron either kept or dropped). Each training step trains a different sub-network. At test time, using all neurons with a 1-p scale factor approximates the geometric mean prediction of all sub-networks. This is the ensemble interpretation: dropout implicitly trains and averages an exponential number of models.

**Dropout vs regularization.** Unlike L2/L1 which penalize weight magnitude, dropout penalizes co-adaptation between neurons. If neuron A and neuron B always fire together (co-adapt), dropout breaks this by randomly silencing one or the other. The network must learn features that are individually useful, not just jointly useful. This produces more diverse, robust feature representations.

**MC Dropout for uncertainty.** Gal & Ghahramani (2016) showed that dropout at inference time (enabled, with N forward passes) approximates Bayesian inference: the variance in predictions across N passes is an estimate of epistemic uncertainty. This turns any dropout-trained network into an uncertainty-quantifying model without retraining.

**The bias-variance perspective.** Dropout increases variance (different neurons are dropped each time, so the output is stochastic) and decreases variance of the learned function (by preventing overfitting to specific training examples). These are different "variances": dropout adds prediction stochasticity during training while reducing the variance of the final learned function.

**DropPath / Stochastic Depth (Huang et al., 2016).** Each residual block is dropped with probability p_l = l/L · p (deeper layers dropped more often). The surviving blocks are scaled by 1/(1-p_l). At test time, all blocks are used. This regularizes by training different sub-graphs of the network, similar to dropout but at the block level rather than the neuron level.

---

### L4

**The dropout paper (Srivastava et al., 2014).** Dropout was introduced by Srivastava, Hinton et al. in 2014 (though Hinton had presented early versions at conferences starting 2012). It dramatically improved results on speech recognition, image classification, and NLP tasks. For a period, dropout was used in nearly every deep network.

**Post-BN decline.** After BatchNorm became standard (2015), dropout became less necessary. BatchNorm's stochasticity from mini-batch statistics provides implicit regularization similar to dropout. Using both BN and dropout can hurt performance. Modern CNNs (ResNet, EfficientNet) typically use weight decay + data augmentation + stochastic depth, not dropout.

**Dropout in transformers.** BERT and GPT-2 used dropout throughout (attention dropout + residual dropout). Large modern LLMs (GPT-4 and beyond) either reduce dropout rates to near zero or drop it entirely -- at scale, the training data provides sufficient regularization through diversity. Weight decay and stochastic depth remain common.

**Data augmentation as the dominant regularizer.** For vision tasks, aggressive data augmentation (Cutout, RandAugment, MixUp, CutMix) is now more important than any learned regularization like dropout. CLIP and ViT-style training pipelines rely heavily on augmentation rather than architectural regularization.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))

def relu(z):
    return np.maximum(0.0, z)

# Inverted dropout: scale at training time so test code needs no modification.
def dropout(x, rate, training=True):
    if not training or rate == 0.0:
        return x
    mask = (rng.random(x.shape) > rate).astype(float)
    return x * mask / (1.0 - rate)

# Small MLP: train / test loop with and without regularization.
# Dataset: 2-circle classification, small training set to force overfitting.

def make_circles(n, noise=0.1):
    t = rng.uniform(0, 2 * np.pi, n)
    r = rng.choice([0.5, 1.0], n)
    x = np.column_stack([r * np.cos(t) + rng.normal(0, noise, n),
                         r * np.sin(t) + rng.normal(0, noise, n)])
    y = (r > 0.7).astype(float)
    return x, y

X_train, y_train = make_circles(80, noise=0.15)
X_test,  y_test  = make_circles(400, noise=0.05)

def init_mlp(d_in, d_hidden, d_out):
    scale = np.sqrt(2.0 / d_in)
    W1 = rng.normal(0, scale, (d_in, d_hidden))
    b1 = np.zeros(d_hidden)
    scale2 = np.sqrt(2.0 / d_hidden)
    W2 = rng.normal(0, scale2, (d_hidden, 1))
    b2 = np.zeros(1)
    return [W1, b1, W2, b2]

def forward(params, x, training=True, drop_rate=0.0):
    W1, b1, W2, b2 = params
    h = relu(x @ W1 + b1)
    h = dropout(h, drop_rate, training=training)
    out = sigmoid(h @ W2 + b2).squeeze()
    return h, out

def ce_loss(pred, y):
    return -np.mean(y * np.log(pred + 1e-9) + (1-y) * np.log(1-pred + 1e-9))

def train(params, drop_rate=0.0, l2=0.0, n_steps=600, lr=0.05):
    W1, b1, W2, b2 = params
    train_losses, test_accs, train_accs = [], [], []

    for step in range(n_steps):
        h, pred = forward(params, X_train, training=True, drop_rate=drop_rate)
        loss = ce_loss(pred, y_train)

        # Backprop
        dout = (pred - y_train) / len(y_train)                   # (n,)
        dW2 = h.T @ dout[:, None]                                 # (hidden, 1)
        db2 = dout.sum()
        dh = (dout[:, None] @ W2.T) * (h > 0)                    # ReLU grad
        dW1 = X_train.T @ dh
        db1 = dh.sum(axis=0)

        # L2 gradient
        dW2 += l2 * W2
        dW1 += l2 * W1

        W1 -= lr * dW1; b1 -= lr * db1
        W2 -= lr * dW2; b2 -= lr * db2
        params = [W1, b1, W2, b2]

        if step % 100 == 0:
            _, tr_pred = forward(params, X_train, training=False)
            _, te_pred = forward(params, X_test, training=False)
            train_accs.append(((tr_pred > 0.5) == y_train).mean())
            test_accs.append(((te_pred > 0.5) == y_test).mean())
            train_losses.append(float(ce_loss(tr_pred, y_train)))

    return params, train_losses, train_accs, test_accs

configs = [
    ("No regularization",    0.0, 0.0),
    ("Dropout(0.4)",         0.4, 0.0),
    ("L2(0.05)",             0.0, 0.05),
    ("Dropout+L2",           0.3, 0.03),
]

print("Training comparison on 80-example circles dataset:\n")
print("%-25s | Train loss | Train acc | Test acc | Gap" % "Config")
print("-" * 70)

for name, dr, l2 in configs:
    p = init_mlp(2, 32, 1)
    p, losses, tr_accs, te_accs = train(p, drop_rate=dr, l2=l2, n_steps=600)
    _, tr_pred = forward(p, X_train, training=False)
    _, te_pred = forward(p, X_test, training=False)
    tr_acc = float(((tr_pred > 0.5) == y_train).mean())
    te_acc = float(((te_pred > 0.5) == y_test).mean())
    print("%-25s | %10.4f | %9.3f | %8.3f | %+.3f" % (
        name, float(ce_loss(tr_pred, y_train)), tr_acc, te_acc, te_acc - tr_acc))

print()
print("Without regularization: highest train accuracy (no constraint on fitting).")
print("L2: adds bias (lower train acc) but tightest gap -- regularization working.")
print("Dropout+L2: strongest regularizer; may underfit on simple datasets.")
print()
print("=== Dropout at train vs inference ===")
rng2 = np.random.default_rng(0)
x_demo = np.ones((1, 10))
for rate in [0.0, 0.3, 0.5]:
    out_train = dropout(x_demo.copy(), rate, training=True)
    out_test  = dropout(x_demo.copy(), rate, training=False)
    print("rate=%.1f  train_mean=%.3f (survives scaled up)  test_mean=%.3f (all ones)" % (
        rate, float(out_train.mean()), float(out_test.mean())))
```

---

### Common misconceptions

**"Dropout and weight decay do the same thing."** They regularize in different ways. Weight decay penalizes weight magnitude, biasing toward smaller weights. Dropout prevents co-adaptation between neurons, forcing redundant representations. They're complementary and can be combined. In practice, L2 + dropout together sometimes outperforms either alone.

**"You should always use dropout to prevent overfitting."** With BatchNorm, dropout is often harmful or at best redundant. BatchNorm's noise (from mini-batch statistics) provides implicit regularization. Using both BN and dropout together in a CNN typically hurts performance. Use dropout primarily for fully-connected layers without BN, or in transformers (residual/attention dropout at mild rates).

**"Dropout with rate 0.5 means the network is using half its capacity."** Not exactly. The dropout rate is a hyperparameter that controls the strength of regularization. A rate of 0.5 doesn't mean training is half as effective; it trains an ensemble of 2^d different sub-networks (exponential, not half). The effective capacity isn't halved -- it's distributed across many sub-models.

**"Early stopping is 'giving up' early -- just train for longer with stronger regularization."** Early stopping exploits the fact that different aspects of the model are learned at different rates. The network first learns low-frequency, generalizable patterns; as training continues, it starts fitting high-frequency noise. Stopping at the right moment captures the general patterns without the noise. Strong regularization and early stopping often complement each other.

**"Data augmentation is a data engineering trick, not real regularization."** Data augmentation is theoretically the strongest regularization: it enlarges the effective training set, which directly reduces variance. It's the primary regularization for modern vision models (RandAugment, MixUp, CutMix) and does more for generalization than any learned regularization technique on image tasks.

---

### Papers

- Srivastava, N., Hinton, G., Krizhevsky, A., Sutskever, I. & Salakhutdinov, R. -- Dropout: A Simple Way to Prevent Neural Networks from Overfitting. *JMLR*, 15(1):1929-1958, 2014. The dropout paper; became one of the most cited ML papers.
- Gal, Y. & Ghahramani, Z. -- Dropout as a Bayesian Approximation: Representing Model Uncertainty in Deep Learning. *ICML 2016*. arXiv:1506.02142. Shows that MC Dropout approximates Bayesian posterior inference.
- Huang, G., Sun, Y., Liu, Z., Sedra, D. & Weinberger, K.Q. -- Deep Networks with Stochastic Depth. *ECCV 2016*. arXiv:1603.09382. DropPath / Stochastic Depth; drops entire residual blocks.
- Loshchilov, I. & Hutter, F. -- Decoupled Weight Decay Regularization. arXiv:1711.05101, 2019. Introduced AdamW, showing that L2 regularization ≠ weight decay under adaptive optimizers.
- Cubuk, E., et al. -- RandAugment: Practical Automated Data Augmentation with a Reduced Search Space. *NeurIPS 2020*. arXiv:1909.13719. State-of-the-art data augmentation policy.

---

### Study materials

- **Book:** Goodfellow et al., *Deep Learning* Ch. 7 -- most comprehensive coverage of regularization in deep learning: norm penalties, ensemble methods, dropout, data augmentation.
- **Video:** Andrej Karpathy, Makemore Part 4 (YouTube) -- adds regularization to the character-level model; shows how dropout and weight decay interact with training dynamics.
- **Tutorial:** PyTorch documentation on dropout layers -- shows both the nn.Dropout API and the behavior difference between .train() and .eval() mode.

---

### Read next

- [[3.7 Training Mechanics]] -- regularization interacts with optimizer choice (AdamW, learning rate schedules) and batch size. The full training pipeline.
- [[2.4 Regularization]] -- the ML Foundations view: L1/L2 penalties, ERM with regularization, and the bias-variance tradeoff. Dropout and weight decay as DL extensions of the same ideas.
- [[2.3 Bias-Variance Tradeoff]] -- regularization is the practical handle for the bias-variance tradeoff. More regularization = more bias, less variance.

---

## 3.7 Training Mechanics

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[3.3 Backpropagation]], [[3.5 Normalization]], [[3.6 Regularization in DL]]
**Builds toward:** [[3.8 Gradient Pathologies]], [[5.1 The pretraining objective]]

---

### L1

Training a neural network boils down to: pick some parameters, compute how wrong they are (loss), compute which direction makes them less wrong (gradients), move in that direction (optimizer step), repeat. But the devil is in every one of those steps.

**Batch size** controls how many training examples you use to estimate the gradient at each step. Larger batches give more accurate gradients but require more memory and longer iterations. Smaller batches give noisier gradients -- which turns out to help, because noise prevents getting stuck in sharp minima.

**Learning rate** is how big a step you take in the gradient direction. Too large and you overshoot and diverge. Too small and training takes forever. Finding the right learning rate is one of the most consequential hyperparameter choices in training.

**Optimizers** are the algorithms that turn gradients into parameter updates. Vanilla SGD -- move directly in the gradient direction -- works but is slow and sensitive to learning rate. Adam tracks a moving average of gradients (direction) and a moving average of squared gradients (scale), and uses both to adapt the step size for each parameter independently. Most LLMs are trained with AdamW (Adam with decoupled weight decay).

**Learning rate schedules** change the learning rate during training: ramp it up slowly at the start (warmup), then decay it following a cosine curve. This is nearly universal in transformer training.

---

### L2

**SGD with momentum.** Standard SGD: θ ← θ - η∇L. With momentum:

    v ← β·v + ∇L
    θ ← θ - η·v

The velocity v accumulates past gradients. If gradients consistently point in the same direction, v grows and steps get larger (accelerating). If gradients oscillate, v averages out (damping oscillations). β = 0.9 is standard.

**Adam (Adaptive Moment Estimation).** Kingma & Ba, 2015:

    m_t = β₁·m_{t-1} + (1-β₁)·g_t          (first moment -- gradient EMA)
    v_t = β₂·v_{t-1} + (1-β₂)·g_t²          (second moment -- squared gradient EMA)
    m̂_t = m_t / (1 - β₁ᵗ),   v̂_t = v_t / (1 - β₂ᵗ)    (bias correction)
    θ ← θ - η · m̂_t / (√v̂_t + ε)

Defaults: β₁=0.9, β₂=0.999, ε=1e-8. The m̂_t / √v̂_t ratio normalizes each parameter's update by the recent history of its gradient magnitude -- parameters with large gradients get smaller effective steps, and vice versa.

**AdamW.** Weight decay is applied directly to weights, not through the gradient:

    θ ← (1 - η·λ)θ - η · m̂_t / (√v̂_t + ε)

This decouples weight decay from the gradient adaptation. For SGD, L2 and weight decay are equivalent; for Adam they're not (L2 enters the v_t accumulation, making effective decay parameter-dependent).

**Learning rate warmup.** Start with a very small learning rate and linearly increase it to the peak value over N_warmup steps. Without warmup, large initial gradients from random initialization can cause Adam's moment estimates to be miscalibrated in the early steps, destabilizing training. Warmup gives the optimizer time to build accurate moment estimates before taking large steps.

**Cosine decay.** After warmup, decay the learning rate following a cosine curve from η_max to η_min:

    η(t) = η_min + 0.5·(η_max - η_min) · (1 + cos(π · (t - N_warmup) / N_total))

Cosine decay is smooth, reaches nearly zero at the end of training, and empirically outperforms linear or step decay.

**Gradient clipping.** If the gradient norm exceeds a threshold G, rescale the gradient to have norm exactly G:

    g ← g · min(1, G / ‖g‖₂)

This prevents catastrophic parameter updates from occasional large gradient spikes (common at the start of training or near a sharp loss region).

---

### L3

**Why Adam's bias correction matters.** At step t=1, m₁ = (1-β₁)·g₁. Without correction, m̂₁ = (1-β₁)·g₁ << g₁ for β₁=0.9. Dividing by (1-β₁¹) = 0.1 gives m̂₁ = g₁ -- the correct initialization. Without correction, Adam takes extremely small steps in the first few iterations. For very large models (long warmup), this matters less; for small experiments, the correction is important.

**Adam vs SGD: conditioning.** Adam performs well on ill-conditioned problems -- those where gradient magnitudes vary widely across parameters. The v_t accumulator estimates the typical scale of each parameter's gradient; dividing by √v̂_t normalizes the update to have roughly unit scale for every parameter, regardless of gradient magnitude. This makes Adam essentially insensitive to the conditioning number of the loss curvature. SGD requires careful learning rate tuning per dimension; Adam adapts.

**Why AdamW outperforms Adam+L2.** Under Adam, adding L2 regularization multiplies the regularization term λθ by the adaptive factor 1/√v̂_t. Parameters with large gradient variance get less regularization than parameters with small gradient variance. This breaks the intent of uniform weight decay. AdamW applies weight decay after the optimizer step, independently of the gradient history. Loshchilov & Hutter (2019) showed this consistently improves generalization.

**The learning rate warmup necessity for transformers.** At initialization, the residual stream has zero mean, unit variance, and the attention scores are uniform (softmax of near-zero logits). The first few gradient steps establish the model's initial representations. Large learning rates at this point cause the model to lock into a poor attractor early. Warmup slows down the first steps, letting the model find a better starting configuration. Typical warmup: 2000-4000 steps for LLMs.

---

### L4

**Adagrad (Duchi et al., 2011).** First adaptive optimizer: accumulate sum of squared gradients G_t = Σ g²_s, then θ ← θ - η / √G_t · g. The denominator grows over time, so learning rates shrink monotonically -- Adagrad "forgets" nothing. This works well for sparse problems (NLP with sparse features) but can stop learning too early on dense problems.

**RMSprop (Hinton, 2012, lecture notes).** Fixed Adagrad's monotonic shrinkage by using an exponential moving average instead of a sum: v_t = ρ·v_{t-1} + (1-ρ)·g². Allows learning rates to recover after a quiet period. Adam combines RMSprop (second moment) with momentum (first moment) plus bias correction.

**The Transformer paper learning rate schedule (Vaswani et al., 2017).** The original schedule: η = d_model^{-0.5} · min(step^{-0.5}, step · N_warmup^{-1.5}). Warmup for N_warmup steps, then decay as step^{-0.5}. Works well for the original base transformer but has been replaced by cosine decay in subsequent work.

**The "grokking" phenomenon (Power et al., 2022).** Networks can overfit for thousands of steps, then suddenly generalize -- accuracy on the test set jumps dramatically after the training accuracy has saturated. This happens especially with weight decay and extended training. The mechanism isn't fully understood but relates to the optimizer slowly smoothing the loss landscape while weight decay keeps weights small. Understanding grokking is an active research area.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

# Compare SGD, SGD+Momentum, and Adam on an ill-conditioned quadratic.
# f(x, y) = x^2 + 1000*y^2  (condition number = 1000)
# True minimum at (0, 0).
# SGD struggles: the right learning rate for x (flat) is too large for y (steep).
# Adam adapts per-parameter and converges quickly on both.

def loss(params):
    x, y = params
    return x ** 2 + 1000.0 * y ** 2

def grad(params):
    x, y = params
    return np.array([2.0 * x, 2000.0 * y])

def run_optimizer(name, n_steps=800, lr=0.005, clip=None):
    params = np.array([3.0, 1.0])      # start at (3, 1)

    # State for each optimizer
    v = np.zeros(2)                    # momentum / Adam m
    v2 = np.zeros(2)                   # Adam v
    beta1, beta2, eps = 0.9, 0.999, 1e-8

    losses = [float(loss(params))]
    for t in range(1, n_steps + 1):
        g = grad(params)
        if clip is not None:
            gnorm = np.linalg.norm(g)
            if gnorm > clip:
                g = g * clip / gnorm

        if name == "SGD":
            params = params - lr * g

        elif name == "SGD+Momentum":
            v = 0.9 * v + g
            params = params - lr * v

        elif name == "Adam":
            v  = beta1 * v  + (1 - beta1) * g
            v2 = beta2 * v2 + (1 - beta2) * g ** 2
            m_hat = v  / (1 - beta1 ** t)
            v_hat = v2 / (1 - beta2 ** t)
            params = params - lr * m_hat / (np.sqrt(v_hat) + eps)

        losses.append(float(loss(params)))

    return params, losses

print("Ill-conditioned quadratic: f(x, y) = x^2 + 1000*y^2")
print("Starting point: (3, 1).  True minimum: (0, 0).\n")
print("%-15s | Final loss    | Final params (x, y)    | Steps to < 0.001" % "Optimizer")
print("-" * 75)

for name, lr in [("SGD", 0.0005), ("SGD+Momentum", 0.0005), ("Adam", 0.05)]:
    final_params, loss_hist = run_optimizer(name, lr=lr, n_steps=2000)
    steps_to_conv = next((i for i, v in enumerate(loss_hist) if v < 0.001), None)
    print("%-15s | %-13.6f | (%-8.4f, %-8.4f) | %s" % (
        name, loss_hist[-1], final_params[0], final_params[1],
        str(steps_to_conv) if steps_to_conv else ">2000"))

print()
print("SGD with lr=0.0005: safe for steep y direction but slow to converge.")
print("Adam with lr=0.05: large lr is safe because per-param scaling normalizes it.\n")

# Learning rate schedule: warmup + cosine decay
print("=== Learning rate schedule: warmup + cosine decay ===\n")
import math

def lr_schedule(step, warmup_steps, total_steps, lr_max, lr_min=0.0):
    if step < warmup_steps:
        return lr_max * step / warmup_steps
    prog = (step - warmup_steps) / (total_steps - warmup_steps)
    cosine = 0.5 * (1 + math.cos(math.pi * prog))
    return lr_min + (lr_max - lr_min) * cosine

total = 1000
warmup = 100
lr_max = 0.01

print("Step  | LR")
for s in list(range(0, 200, 20)) + [500, 750, 999]:
    lr = lr_schedule(s, warmup, total, lr_max)
    bar = "#" * int(lr / lr_max * 40)
    print("  %4d | %.5f  %s" % (s, lr, bar))

print()
print("LR ramps from 0 to lr_max over the first %d steps (warmup)." % warmup)
print("Then decays via cosine curve from lr_max to 0 over the remaining steps.")
print("This schedule is nearly universal in transformer LLM pretraining.")

# Gradient clipping demo
print()
print("=== Gradient clipping demo ===\n")
grad_norms = [0.5, 1.0, 2.0, 5.0, 10.0, 50.0, 200.0]
clip_thresh = 1.0
print("grad_norm | after_clip | clipped?")
for gnorm in grad_norms:
    after = min(gnorm, clip_thresh)
    print("  %6.1f  | %9.4f  | %s" % (gnorm, after, "YES" if gnorm > clip_thresh else "no"))
print()
print("Clipping rescales the gradient vector to have norm <= threshold.")
print("Direction is preserved; only magnitude is clipped.")
print("Standard threshold: 1.0 for most LLM pretraining (GPT, LLaMA, etc.).")
```

---

### Common misconceptions

**"Adam always outperforms SGD."** On small datasets and image classification, SGD with momentum + cosine decay often matches or outperforms Adam. SGD generalizes better in some settings because the noise in its gradient estimates acts as regularization; Adam's adaptive learning rates can fit sharp minima that SGD navigates around. For NLP and large-scale pretraining, Adam/AdamW is the standard because it's less sensitive to learning rate choice.

**"Larger batch size is always better."** Larger batches give less noisy gradient estimates, which is good. But gradient noise is also regularization -- small-batch SGD tends to find flatter minima that generalize better. When you scale batch size up by k×, you must typically scale the learning rate up by ~√k (or linearly, depending on the setting) to maintain equivalent training dynamics. Very large batch training often requires additional regularization to compensate for the lost noise.

**"The learning rate is the most important hyperparameter."** True in the sense that it has the largest effect on whether training succeeds at all. But in practice, the learning rate schedule (warmup + decay) is more important than the peak value, within a reasonable range. A good schedule with a slightly suboptimal peak LR typically outperforms a bad schedule with the perfect peak LR.

**"Weight decay and L2 regularization are the same thing."** For SGD, yes. For Adam (and other adaptive optimizers), no. L2 adds a gradient term λθ that enters the moment estimates m and v, causing the effective decay to depend on the gradient history in a complicated way. AdamW applies weight decay directly to the parameters, independent of gradients. Always use AdamW when training with Adam-family optimizers and regularization.

**"Gradient clipping fixes exploding gradients."** Clipping prevents individual catastrophic updates, but it doesn't address the root cause of gradient explosion. If gradients are consistently very large, the learning rate, initialization, or architecture may need adjustment. Clipping is a safety net, not a solution to gradient pathology.

---

### Papers

- Kingma, D. & Ba, J. -- Adam: A Method for Stochastic Optimization. *ICLR 2015*. arXiv:1412.6980. The Adam optimizer paper; one of the most cited ML papers.
- Loshchilov, I. & Hutter, F. -- Decoupled Weight Decay Regularization. *ICLR 2019*. arXiv:1711.05101. Introduced AdamW; showed L2 ≠ weight decay under adaptive optimizers.
- Duchi, J., Hazan, E. & Singer, Y. -- Adaptive Subgradient Methods for Online Learning and Stochastic Optimization. *JMLR*, 12:2121-2159, 2011. Adagrad -- the first adaptive optimizer.
- Chen, X., Liang, C., Huang, D., Real, E., Wang, K., et al. -- Symbolic Discovery of Optimization Algorithms. arXiv:2302.06675, 2023. Introduced Lion optimizer (EvoLved Sign Momentum); claims better performance than AdamW on some tasks.
- Power, A., Burda, Y., Edwards, H., Babuschkin, I. & Misra, V. -- Grokking: Generalization Beyond Overfitting on Small Algorithmic Datasets. arXiv:2201.02177, 2022. The grokking paper; showed delayed generalization under extended training with weight decay.

---

### Study materials

- **Blog:** Lilian Weng, "An Overview of Gradient Descent Optimization Algorithms" (lilianweng.github.io) -- exhaustive survey of optimizer variants with math and visual comparisons.
- **Video:** Andrej Karpathy, "Let's build the GPT Tokenizer" and makemore series -- uses AdamW with cosine schedule throughout; shows practical training mechanics.
- **Book:** Goodfellow et al., *Deep Learning* Ch. 8 -- covers SGD, momentum, learning rate schedules, and adaptive methods.
- **Experiment:** Implement the ill-conditioned quadratic experiment from the L5, sweep different learning rates for SGD vs Adam, and observe that Adam's working range is 2-3 orders of magnitude wider than SGD's.

---

### Read next

- [[3.8 Gradient Pathologies]] -- training mechanics interacts directly with gradient instability; clipping, normalization, and residual connections are the tools for keeping gradients healthy during training.
- [[5.1 The pretraining objective]] -- the training mechanics used at scale: cosine schedules, weight decay, gradient clipping, and checkpoint management for multi-week pretraining runs.
- [[2.4 Regularization]] -- weight decay in the ML foundations context; how the AdamW formulation connects to L2-regularized ERM.

---

## 3.8 Gradient Pathologies

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[3.3 Backpropagation]], [[3.2 Activation Functions]], [[3.4 Weight Initialization]], [[3.5 Normalization]]
**Builds toward:** [[3.10 Sequence Models (Pre-Transformer)]], [[4.7 Residuals & normalization placement]]

---

### L1

Deep networks have a fundamental problem: the gradient must travel from the output (where the loss is) back through every layer to reach the early weights (which need to update). This is the backward pass. At each layer, the gradient is multiplied by the local Jacobian (the matrix of partial derivatives at that layer). Multiplying many matrices together makes the result either very small or very large.

**Vanishing gradients:** if the Jacobians at each layer have eigenvalues less than 1, the gradient shrinks exponentially with depth. By layer 10 or 20, the gradient reaching the early layers is essentially zero. Those layers don't learn. This is why sigmoid and tanh networks with more than 4-5 layers were basically untrainable before 2010.

**Exploding gradients:** if the Jacobians have eigenvalues greater than 1, the gradient grows exponentially. Parameters update by catastrophically large amounts. Loss goes to infinity. Especially severe in recurrent networks, where the same weight matrix is multiplied across hundreds of time steps.

Three solutions emerged over time. For vanishing: LSTM gates (1997) in recurrent networks, residual connections (2015) in feedforward networks, and better activations (ReLU). For exploding: gradient clipping. For both: normalization layers.

---

### L2

**The root cause.** In backprop, the gradient at layer l is:

    δˡ = (W^{l+1})' δ^{l+1} ⊙ f'(zˡ)

The gradient is multiplied by the transposed weight matrix and the activation derivative at every layer. Deep networks multiply these together across L layers. By the product of matrices theorem:

    ‖δ¹‖ ≈ ‖δᴸ‖ · ∏ˡ₌₁ᴸ (spectral_norm(Wˡ) · max|f'|)

If each factor is < 1, the product → 0 exponentially. If each factor is > 1, the product → ∞.

**Vanishing gradients: what happens.** Early layers receive near-zero gradients. Their weights don't update. The network's effective depth is reduced to the last few layers -- all the computation in early layers is wasted or random. Training appears to be working (loss decreases) but the model is only learning in a shallow subset of its layers.

**Exploding gradients: what happens.** A large gradient step moves the parameters to a completely different region of the loss landscape, typically much worse. The loss spikes. Training may recover or diverge permanently. RNNs on long sequences are especially prone because the same matrix is applied at every step.

**Solutions:**
- **Residual connections** (He et al., 2015): x → x + f(x). The gradient flows directly through the x path: ∂L/∂x = ∂L/∂(x + f(x)) · (1 + ∂f/∂x). The "1" term provides a direct gradient highway.
- **Gradient clipping** (Pascanu et al., 2013): rescale gradients to have at most norm G. Prevents catastrophic updates; doesn't fix the root cause.
- **LSTM / GRU gates**: learned gates that explicitly control gradient flow through time. The LSTM cell's additive update (c_t = f·c_{t-1} + i·g) provides a direct pathway without multiplication, similar to residual connections.
- **Normalization layers**: keep activations in the linear regime of saturating activations; reduce the magnitude of weight matrix products.
- **Better activations (ReLU)**: no saturation for positive inputs → f'(z) = 1 → no contribution to vanishing from the activation term.

---

### L3

**Spectral analysis.** The key quantity is the spectral radius ρ(J) of the Jacobian J = diag(f'(z)) · W at each layer. For stability:
- If ρ(J) < 1 for all layers: vanishing.
- If ρ(J) > 1 for any layer: potential explosion.
- If ρ(J) = 1: neither -- signals and gradients propagate without change.

For a random Gaussian weight matrix W ∈ ℝ^{d×d} with σ²_W entries, the expected spectral radius scales as σ√d. For unit spectral radius: σ ≈ 1/√d = 1/√fan_in. This is exactly the Xavier/He initialization target -- initialization is designed to set ρ(J) ≈ 1 at the start of training.

**Residual connections and gradient flow.** For a residual block y = x + f(x):

    ∂L/∂x = ∂L/∂y · (1 + ∂f/∂x) = ∂L/∂y + ∂L/∂y · ∂f/∂x

The "1" provides an additive gradient path that bypasses f entirely. Even if f has small Jacobians, the gradient can flow through the identity path unimpeded. For L residual blocks:

    ∂L/∂x⁰ = ∂L/∂xᴸ · (1 + J₁)(1 + J₂)...(1 + Jₗ)

Expanding this product of (1 + Jₗ) terms yields 2^L terms, most of which are products of fewer than L Jacobians. The dominant term when Jₗ are small is ∂L/∂xᴸ itself -- gradient flows directly from output to input, regardless of depth.

**LSTM gradient flow.** The cell state update: c_t = f_t ⊙ c_{t-1} + i_t ⊙ g_t. The gradient through the cell state at step t is:

    ∂L/∂c_{t-1} = ∂L/∂c_t · f_t

The forget gate f_t ∈ (0, 1) controls gradient flow: f_t ≈ 1 means gradient flows freely backward, f_t ≈ 0 means it's blocked. Crucially, the update is additive (not multiplicative through a weight matrix), which gives the LSTM a much longer effective gradient path than a vanilla RNN.

---

### L4

**Hochreiter (1991).** Sepp Hochreiter's diploma thesis formally analyzed vanishing gradients and showed that standard RNNs cannot learn long-range dependencies. This led him (with Schmidhuber) to develop the LSTM in 1997 -- the first architecture specifically designed to address gradient pathology. LSTMs dominated sequence modeling for 15 years.

**Bengio et al. (1994).** Bengio, Simard, and Frasconi published "Learning Long-Term Dependencies with Gradient Descent is Difficult," showing that the vanishing gradient problem is fundamental and not a matter of optimization choices.

**Pascanu, Mikolov & Bengio (2013).** "On the Difficulty of Training Recurrent Neural Networks" formalized the exploding gradient problem for RNNs and proposed gradient clipping as the solution. Gradient clipping became standard practice for all RNN training.

**He et al. (2015) -- ResNets.** "Deep Residual Learning for Image Recognition" introduced residual connections and enabled training networks of 50, 101, 152, and even 1000+ layers. The key insight was simple: add the input directly to the output of a block. This paper enabled the deep learning era as we know it -- essentially every subsequent architecture (transformers included) uses residual connections.

**Highway networks (Srivastava et al., 2015).** A concurrent approach: learn a gate T that interpolates between the identity and the transformation: y = H(x)·T(x) + x·(1 - T(x)). ResNets simplify this by setting T = 1 always (the identity is always included). The simpler ResNet outperformed highway networks.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

# Demonstrate vanishing vs stable gradients:
# plain deep MLP vs residual MLP.
# Measure gradient norm at each layer during a backward pass.

def relu(z):
    return np.maximum(0.0, z)

def relu_grad(z):
    return (z > 0).astype(float)

n_layers = 20
d = 64
batch = 32

# Slightly "correct" initialization to highlight the difference,
# but not so bad that everything vanishes/explodes immediately
sigma_small = 0.9 / np.sqrt(d)    # slightly under-scaled
sigma_ok    = np.sqrt(2.0 / d)    # He initialization

def forward_plain(x, weights, biases):
    activations, pre_acts = [], []
    for W, b in zip(weights, biases):
        z = x @ W + b
        pre_acts.append(z.copy())
        x = relu(z)
        activations.append(x.copy())
    return x, activations, pre_acts

def backward_plain(upstream_grad, activations, pre_acts, weights):
    grad_norms = []
    delta = upstream_grad
    for l in reversed(range(n_layers)):
        delta = delta * relu_grad(pre_acts[l])
        grad_norms.append(float(np.linalg.norm(delta)))
        delta = delta @ weights[l].T
    return list(reversed(grad_norms))

def forward_residual(x, weights, biases):
    activations, pre_acts = [], []
    for W, b in zip(weights, biases):
        z = x @ W + b
        pre_acts.append(z.copy())
        r = relu(z)
        activations.append(r.copy())
        x = x + r        # residual: y = x + f(x)
    return x, activations, pre_acts

def backward_residual(upstream_grad, activations, pre_acts, weights, x_inputs):
    grad_norms = []
    delta = upstream_grad
    for l in reversed(range(n_layers)):
        # Gradient flows through residual: dL/dx = dL/dy * (1 + df/dx)
        delta_branch = delta * relu_grad(pre_acts[l]) @ weights[l].T
        delta = delta + delta_branch    # identity path + branch path
        grad_norms.append(float(np.linalg.norm(delta)))
    return list(reversed(grad_norms))

# Run experiment for both architectures with small sigma
x0 = rng.normal(0, 1, (batch, d))

for label, sigma in [("Under-scaled (0.9/sqrt(d))", sigma_small),
                     ("He init (sqrt(2/d))",        sigma_ok)]:
    Ws = [rng.normal(0, sigma, (d, d)) for _ in range(n_layers)]
    bs = [np.zeros(d) for _ in range(n_layers)]

    # Plain MLP
    x_inputs_plain = [x0]
    x = x0.copy()
    for W, b in zip(Ws, bs):
        z = x @ W + b
        x = relu(z)
        x_inputs_plain.append(x.copy())
    out_plain, acts_plain, pre_plain = forward_plain(x0.copy(), Ws, bs)
    upstream = np.ones_like(out_plain) / (batch * d)
    gnorms_plain = backward_plain(upstream, acts_plain, pre_plain, Ws)

    # Residual MLP
    x_inputs_res = [x0.copy()]
    x = x0.copy()
    for W, b in zip(Ws, bs):
        z = x @ W + b
        r = relu(z)
        x = x + r
        x_inputs_res.append(x.copy())
    out_res, acts_res, pre_res = forward_residual(x0.copy(), Ws, bs)
    gnorms_res = backward_residual(upstream, acts_res, pre_res, Ws, x_inputs_res)

    print("=== %s ===" % label)
    print("Layer | Plain MLP grad norm | Residual MLP grad norm | Ratio")
    for i in [0, 2, 5, 9, 14, 19]:
        p = gnorms_plain[i]
        r = gnorms_res[i]
        ratio = r / (p + 1e-15)
        print("  %2d  | %20.6f | %23.6f | %.2fx" % (i+1, p, r, ratio))
    print()

print("Without residual connections: gradient norm decays exponentially toward early layers.")
print("With residual connections: gradient norm stays stable across all 20 layers.")
print("This is why ResNets train to 100+ layers while plain MLPs fail beyond ~10.")
```

---

### Common misconceptions

**"Vanishing gradients are fixed by using ReLU."** ReLU eliminates the saturation-induced vanishing gradient problem from f'(z) terms. But vanishing gradients can still occur from the weight matrix multiplication chain -- even with ReLU activations, a very deep plain MLP with unit-normal weights will have vanishing gradients because of the spectral properties of the weight matrices. Residual connections and proper initialization are also needed.

**"Gradient clipping solves exploding gradients."** Clipping prevents catastrophic updates but doesn't prevent the gradients from being consistently large. If gradients are always near the clip threshold, training will be slow and noisy. Clipping is a safety net; the real fix is proper initialization and normalization.

**"Residual connections make the network shallower."** The identity path in a residual block provides an alternative gradient flow route -- but the "skip" is not the main path, and the network isn't functionally shallower. Rather, residual connections create a dense ensemble of sub-networks of different depths. The network learns to use both the transformed path and the identity path as needed. This is why residual networks can be 1000 layers deep while vanilla networks struggle past 20.

**"LSTM solved the vanishing gradient problem for sequences."** LSTM solved it for medium-length sequences (say, up to a few hundred steps) by providing an additive cell state update. But LSTMs still struggle with very long-range dependencies (thousands of steps), and their sequential nature prevents parallelization. This is what motivated the attention mechanism and ultimately the transformer.

**"Exploding gradients are always visible as loss spikes."** Sometimes yes, sometimes no. Gradient clipping prevents the parameter update from being large, so loss may continue decreasing while gradients are frequently clipped. The way to detect clipping-as-a-symptom is to log the gradient norm and the fraction of steps where clipping is active. If clipping is active > 10% of steps, the architecture or learning rate may need adjustment.

---

### Papers

- Hochreiter, S. -- Untersuchungen zu dynamischen neuronalen Netzen. Diploma thesis, TU Munich, 1991. The original vanishing gradient analysis. German; no arXiv ID.
- Bengio, Y., Simard, P. & Frasconi, P. -- Learning Long-Term Dependencies with Gradient Descent is Difficult. *IEEE Trans. Neural Networks*, 5(2):157-166, 1994. Formal proof that standard RNNs cannot learn long-range dependencies. Pre-arXiv.
- Pascanu, R., Mikolov, T. & Bengio, Y. -- On the Difficulty of Training Recurrent Neural Networks. *ICML 2013*. arXiv:1211.5063. Exploding gradients in RNNs; gradient clipping.
- He, K., Zhang, X., Ren, S. & Sun, J. -- Deep Residual Learning for Image Recognition. *CVPR 2016*. arXiv:1512.03385. Residual connections; enabled 100-1000 layer networks.
- Srivastava, R.K., Greff, K. & Schmidhuber, J. -- Highway Networks. arXiv:1505.00387, 2015. Learned gating (concurrent with ResNets; ResNets proved simpler and better).

---

### Study materials

- **Blog:** Andrej Karpathy, "Yes you should understand backprop" (Medium, 2016) -- explains precisely how vanishing and exploding gradients arise from the chain rule, without hand-waving.
- **Paper:** He et al. (2015) above -- read specifically Section 3 which motivates residual connections from the gradient flow perspective.
- **Visualization:** plot the histogram of gradient norms at each layer during training. You'll see the distribution shift (smaller at early layers for deep plain networks, roughly uniform for residual networks). This is one of the core diagnostic plots for training health.
- **Book:** Goodfellow et al., *Deep Learning* Ch. 10.7 -- covers vanishing and exploding gradients in the context of recurrent networks, with the formal eigenvalue analysis.

---

### Read next

- [[4.7 Residuals & normalization placement]] -- how residual connections and LayerNorm are combined in the transformer block to solve gradient pathologies at scale.
- [[3.10 Sequence Models (Pre-Transformer)]] -- LSTMs and GRUs: the gradient-pathology-aware architectures that dominated NLP before transformers. Understanding their limitations motivates attention.
- [[3.3 Backpropagation]] -- gradient pathologies are entirely a product of backprop dynamics. Understanding what backprop actually computes is prerequisite to diagnosing pathologies.

---

## 3.9 CNNs

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[3.1 The Neuron & the MLP]], [[3.3 Backpropagation]], [[1.1 Linear Algebra]]
**Builds toward:** [[10.2 Vision Transformers (ViT)]], [[3.10 Sequence Models (Pre-Transformer)]]

---

### L1

Images have two properties that make fully-connected networks wasteful. First: the relevant information is local. Whether a pixel is part of an edge doesn't depend on a pixel in the opposite corner -- only on neighboring pixels. A fully-connected layer connects every output neuron to every input pixel, wasting most of its capacity modeling irrelevant long-range interactions.

Second: patterns repeat at different locations. The filter that detects a vertical edge should be the same filter regardless of whether the edge appears at the top, middle, or bottom of the image. Why train separate weights to detect the same thing 1,000 times in different positions?

Convolutional neural networks exploit both properties. A **convolutional layer** slides a small filter (say, 3×3 pixels) across the image, applying the same weights at every position. This is **weight sharing** -- one set of weights is reused across all positions. The output is a **feature map**: one number per position, representing whether that filter's pattern appeared there. Stack multiple filters and you get multiple feature maps, each detecting a different pattern.

The result: CNNs use far fewer parameters than a fully-connected equivalent, train faster, and generalize better on spatial data. AlexNet (2012) used this to cut ImageNet error in half and launched the deep learning era.

---

### L2

**2D convolution.** Given an input feature map X ∈ ℝ^{H×W} and a kernel K ∈ ℝ^{k×k}:

    Output[i, j] = Σ_m Σ_n X[i+m, j+n] · K[m, n]

Applied at every valid (i, j) position. Output size: (H - k + 1) × (W - k + 1) without padding.

**Padding.** Add p rows/columns of zeros around the input to control output size. "Same" padding (p = (k-1)/2 for odd k) keeps output spatial size = input spatial size.

**Stride.** Move the kernel s pixels at each step instead of 1. Output size: floor((H - k + s) / s) × floor((W - k + s) / s). Stride 2 halves the spatial dimensions.

**Multiple channels and filters.** Real images have C_in channels (e.g., RGB = 3). A convolution kernel has shape (k, k, C_in). A convolutional layer with C_out filters has parameters W ∈ ℝ^{C_out × C_in × k × k} and outputs C_out feature maps.

**Pooling.** Reduces spatial size by aggregating a patch:
- Max pooling: take the maximum in each k×k patch. Retains the strongest detected feature.
- Average pooling: take the mean. Used in global average pooling at the end of the network.

**Typical CNN architecture.**

    Input → [Conv → BatchNorm → ReLU → MaxPool] × N → Flatten → Linear → Output

Early layers: small kernels (3×3), many channels (64, 128), learn low-level features (edges, colors).
Later layers: more channels (256, 512), smaller feature maps, learn high-level features (shapes, textures).

---

### L3

**Translation equivariance.** Convolution is equivariant to translation: if the input is shifted by (Δi, Δj), the output feature map shifts by the same amount. Formally: f(T_{Δ}(x)) = T_{Δ}(f(x)) where T_{Δ} is the translation operator. This is why the same filter detects the same feature regardless of where it appears in the image.

**Equivariance vs invariance.** Equivariance means the output location tracks the input location. Invariance means the output is unchanged by the transformation (the predicted class label doesn't depend on position). Max pooling introduces partial translation invariance: small shifts in feature location are absorbed by the max operation. Global average pooling at the end achieves full translation invariance.

**Parameter efficiency.** A fully-connected layer mapping a 224×224 RGB image to 1000 classes has 224²×3×1000 ≈ 150 million parameters in the first layer alone. AlexNet's first convolutional layer (11×11 kernel, 96 filters) has only 11×11×3×96 ≈ 35,000 parameters. The weight-sharing trick reduces parameter count by ~4000× for the first layer.

**Receptive field.** The receptive field of a neuron is the set of input pixels it depends on. A 3×3 conv has a 3×3 receptive field. Two stacked 3×3 convs have a 5×5 effective receptive field. L stacked 3×3 convs have a (2L+1)×(2L+1) receptive field. Deeper networks see more context without larger kernels.

**The backprop of convolution.** For a convolutional layer with weight K, the gradient of the loss with respect to K is a sum of cross-correlations between the upstream gradient and the input patches. The gradient with respect to the input is the transpose convolution (convolution with K flipped 180°). This is why transposed convolutions (deconvolutions) appear in generative models.

---

### L4

**LeNet (LeCun et al., 1989).** The first practical CNN: convolutional layers + average pooling + fully-connected output, trained end-to-end with backprop on handwritten digit recognition. It worked -- but couldn't scale to harder problems with the compute available in the 1980s-90s.

**AlexNet (Krizhevsky, Sutskever & Hinton, 2012).** The ImageNet breakthrough: a 5-layer CNN trained on two GPUs, cut top-5 ImageNet error from 26.2% to 15.3%. Key innovations over LeNet: ReLU activations, dropout, data augmentation, GPU training. The moment deep learning became the mainstream approach.

**VGG, Inception, ResNet (2014-2016).** The race to build deeper, better CNNs: VGG (3×3 convolutions only, very deep), Inception (parallel branches with different filter sizes), ResNet (residual connections enabling 50-1000+ layers). ResNet-50 with residual connections still wins against VGG-19 with 3× more parameters.

**The transformer era (2021+).** Vision Transformer (ViT, Dosovitskiy et al., 2021) showed that a pure attention model, with no convolutions, could match or beat CNNs on ImageNet if trained on enough data. The key insight: split the image into 16×16 patches, embed each patch as a token, and apply a standard transformer. CNNs still dominate in data-limited regimes (strong inductive biases help when data is scarce); transformers dominate at scale. Hybrid models (convolutional patch embeddings + attention) combine both.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

# 2D convolution from scratch -- no scipy, no framework.
# Demonstrates the core operation, multiple filters, and pooling.

def conv2d(x, kernel, stride=1, padding=0):
    """Single-channel 2D convolution.
    x: (H, W) input, kernel: (kH, kW)
    """
    if padding > 0:
        x = np.pad(x, ((padding, padding), (padding, padding)))
    H, W = x.shape
    kH, kW = kernel.shape
    oH = (H - kH) // stride + 1
    oW = (W - kW) // stride + 1
    out = np.zeros((oH, oW))
    for i in range(oH):
        for j in range(oW):
            out[i, j] = np.sum(x[i*stride:i*stride+kH, j*stride:j*stride+kW] * kernel)
    return out

def conv2d_multichannel(x, kernels, stride=1, padding=0):
    """Multi-filter convolution: x (C_in, H, W), kernels (C_out, C_in, kH, kW)"""
    C_out, C_in, kH, kW = kernels.shape
    C, H, W = x.shape
    assert C == C_in
    oH = (H + 2*padding - kH) // stride + 1
    oW = (W + 2*padding - kW) // stride + 1
    out = np.zeros((C_out, oH, oW))
    for f in range(C_out):
        for c in range(C_in):
            out[f] += conv2d(x[c], kernels[f, c], stride=stride, padding=padding)
    return out

def max_pool2d(x, ksize=2, stride=2):
    """Max pooling. x: (C, H, W)"""
    C, H, W = x.shape
    oH = (H - ksize) // stride + 1
    oW = (W - ksize) // stride + 1
    out = np.zeros((C, oH, oW))
    for i in range(oH):
        for j in range(oW):
            out[:, i, j] = x[:, i*stride:i*stride+ksize, j*stride:j*stride+ksize].max(axis=(1, 2))
    return out

def relu(z):
    return np.maximum(0, z)

# Create a synthetic 16x16 "image" with an H-shape
img = np.zeros((16, 16))
img[4:12, 4:6]  = 1   # left vertical bar
img[4:12, 10:12] = 1  # right vertical bar
img[7:9, 4:12]  = 1   # horizontal bar

print("16x16 input image (H shape):")
for row in img:
    print("".join("#" if v > 0 else "." for v in row))
print()

# Edge detection filters (learned equivalents in real CNNs)
K_horiz = np.array([[-1, -1, -1],   # horizontal edge
                    [ 2,  2,  2],
                    [-1, -1, -1]], dtype=float)
K_vert  = np.array([[-1,  2, -1],   # vertical edge
                    [-1,  2, -1],
                    [-1,  2, -1]], dtype=float)

horiz_map = conv2d(img, K_horiz, padding=1)
vert_map  = conv2d(img, K_vert,  padding=1)
relu_h = relu(horiz_map)
relu_v = relu(vert_map)

print("Horizontal edge feature map (top 6 rows, after ReLU):")
for row in relu_h[:6]:
    print("".join("%5.1f" % v for v in row[:8]) + "  ...")
print()
print("Vertical edge feature map (top 6 rows, after ReLU):")
for row in relu_v[:6]:
    print("".join("%5.1f" % v for v in row[:8]) + "  ...")
print()

# Multi-channel convolution: 1 input channel, 4 output filters (randomly initialized)
x_batch = img[np.newaxis, :, :]    # (1, 16, 16) -- 1 channel
K4 = rng.normal(0, 1.0 / np.sqrt(9), (4, 1, 3, 3))   # 4 filters, 1 channel, 3x3

feature_maps = relu(conv2d_multichannel(x_batch, K4, padding=1))
print("4 random filter outputs -- shapes and stats:")
for i, fm in enumerate(feature_maps):
    print("  Filter %d: shape=%s  mean=%.4f  max=%.4f  nonzero=%d/%d" % (
        i, str(fm.shape), float(fm.mean()), float(fm.max()),
        int((fm > 0).sum()), fm.size))

pooled = max_pool2d(feature_maps, ksize=2, stride=2)
print("\nAfter 2x2 max pooling:")
for i, pm in enumerate(pooled):
    print("  Filter %d: shape=%s  (spatial size halved)" % (i, str(pm.shape)))

print()
print("Parameter count comparison:")
print("  FC layer (16x16 input, 64 outputs):    %d params" % (16*16*64))
print("  Conv layer (3x3 kernels, 4 filters):   %d params" % (3*3*1*4))
print("  Conv layer captures spatial structure with ~%dx fewer params." % (16*16*64 // (3*3*1*4)))
```

---

### Common misconceptions

**"Convolution and correlation are the same thing."** In signal processing, convolution involves flipping the kernel before sliding it. In deep learning, what's called "convolution" is actually cross-correlation (no flip). The distinction doesn't matter for learned kernels -- a flipped kernel is just a different kernel that the network can learn.

**"Max pooling is better than stride-2 convolution for downsampling."** Max pooling was the historical default, but many modern architectures (ResNet after the first layer, EfficientNet, ConvNeXt) use stride-2 convolution instead. Stride-2 convolution is learnable and lets the network decide how to downsample. The "maxpooling is always better" belief is a holdover from pre-2014 architectures.

**"CNNs are obsolete because of ViTs."** Vision Transformers match CNNs at scale, but CNNs retain strong inductive biases (locality, translation equivariance) that help enormously in data-limited regimes. For medical imaging, satellite imagery, and other domains where data is scarce, CNNs often still win. Hybrid architectures (convolution for early patches + attention for global context) are increasingly common.

**"Deeper convolutions always learn better features."** Depth helps, but you quickly hit diminishing returns and gradient pathology without residual connections. VGG-19 barely outperforms VGG-16, while ResNet-50 outperforms both with similar compute. The key insight from ResNets: depth is useful only when paired with residual connections and proper initialization.

**"A 3×3 convolution sees a 3×3 area of the image."** A single 3×3 conv sees a 3×3 area. But a stack of L 3×3 convolutions has a (2L+1)×(2L+1) receptive field. After 7 layers, you have a 15×15 receptive field -- essentially global for small images. In practice, receptive field growth matters less than feature hierarchy: early layers detect edges, middle layers detect shapes, late layers detect object parts.

---

### Papers

- LeCun, Y., Boser, B., Denker, J.S., Henderson, D., Howard, R.E., Hubbard, W. & Jackel, L.D. -- Backpropagation Applied to Handwritten Zip Code Recognition. *Neural Computation*, 1(4):541-551, 1989. The original CNN for handwriting recognition. Pre-arXiv.
- Krizhevsky, A., Sutskever, I. & Hinton, G.E. -- ImageNet Classification with Deep Convolutional Neural Networks. *NeurIPS 2012*. The AlexNet paper; launched modern deep learning. Pre-arXiv; available from Krizhevsky's site.
- Simonyan, K. & Zisserman, A. -- Very Deep Convolutional Networks for Large-Scale Image Recognition. *ICLR 2015*. arXiv:1409.1556. VGGNet; showed systematic depth scaling with 3×3 filters.
- He, K., Zhang, X., Ren, S. & Sun, J. -- Deep Residual Learning for Image Recognition. *CVPR 2016*. arXiv:1512.03385. ResNet; residual connections for 100-1000 layer CNNs.
- Dosovitskiy, A., et al. -- An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale. *ICLR 2021*. arXiv:2010.11929. ViT; transformers applied to images, challenging CNN dominance at scale.

---

### Study materials

- **Book:** Goodfellow et al., *Deep Learning* Ch. 9 -- comprehensive treatment of convolution, pooling, architectures, and parameter efficiency.
- **Video:** Andrej Karpathy, CS231n (Stanford) -- Lecture 5 "Convolutional Neural Networks" on YouTube. The best single-lecture introduction to CNNs, with visual explanations of convolution and pooling.
- **Visual:** The CNN explainer tool at poloclub.github.io/cnn-explainer -- shows a real LeNet forward pass with animated convolution. Essential for building intuition.
- **Code:** PyTorch's nn.Conv2d documentation -- the production API. The parameters `in_channels`, `out_channels`, `kernel_size`, `stride`, `padding`, `dilation`, `groups` map directly to the concepts here.

---

### Read next

- [[3.10 Sequence Models (Pre-Transformer)]] -- the parallel trajectory to CNNs for sequential data: RNNs, LSTMs, and GRUs.
- [[10.2 Vision Transformers (ViT)]] -- how CNNs are used as visual encoders in modern multimodal systems; ViT and CNN comparison at production scale.
- [[3.8 Gradient Pathologies]] -- CNNs with residual connections sidestep gradient pathologies. Understanding why completes the picture of why ResNets work.

---

## 3.10 Sequence Models (Pre-Transformer)

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[3.1 The Neuron & the MLP]], [[3.3 Backpropagation]], [[3.8 Gradient Pathologies]]
**Builds toward:** [[4.4 Self-attention]], [[3.11 Word Embeddings]]

---

### L1

Text, speech, code, time series -- sequential data where the order of elements carries meaning. "I hate waiting" and "I'm not waiting" contain many of the same words but opposite intents. The meaning of the fifth word depends on what the first four said.

A fully-connected network handles a fixed-size input at once. For sequences of variable length, you need something different. **Recurrent Neural Networks (RNNs)** process one step at a time, maintaining a **hidden state** -- a fixed-size vector that summarizes everything the network has seen so far. At each step, the hidden state is updated based on the current input and the previous hidden state. After the final step, the hidden state is the network's representation of the entire sequence.

The problem: gradients must flow backward through every time step, and the same weight matrix is applied at each step. As with deep networks, this causes vanishing or exploding gradients over long sequences. RNNs can't reliably learn dependencies spanning more than 20-30 tokens.

The **Long Short-Term Memory (LSTM)** (1997) solved this with a dedicated **cell state** -- a highway that runs through the sequence with only additive operations, allowing gradients to flow backward without vanishing. LSTMs dominated NLP for 15 years until the transformer.

---

### L2

**Vanilla RNN.** At each time step t, given input x_t and previous hidden state h_{t-1}:

    h_t = tanh(W_h h_{t-1} + W_x x_t + b)
    ŷ_t = softmax(W_y h_t + b_y)

The hidden state is a fixed-size vector (typically 256-1024 dimensions). The same matrices W_h, W_x are used at every time step. Trained with backpropagation through time (BPTT): unroll the network for T steps and apply standard backprop.

**LSTM.** Adds a cell state c_t alongside the hidden state h_t. Four learnable gates control information flow:

    f_t = σ(W_f [h_{t-1}; x_t] + b_f)       forget gate: how much of c_{t-1} to keep
    i_t = σ(W_i [h_{t-1}; x_t] + b_i)       input gate: how much of new info to write
    g_t = tanh(W_g [h_{t-1}; x_t] + b_g)    candidate: what new content to write
    o_t = σ(W_o [h_{t-1}; x_t] + b_o)       output gate: what to expose from cell state
    c_t = f_t ⊙ c_{t-1} + i_t ⊙ g_t         cell state update (additive!)
    h_t = o_t ⊙ tanh(c_t)                    hidden state

Key: the cell state update is additive. This provides a direct gradient path backward through time.

**GRU (Gated Recurrent Unit).** Simplified LSTM with two gates instead of four; merges cell and hidden state:

    z_t = σ(W_z [h_{t-1}; x_t] + b_z)       update gate
    r_t = σ(W_r [h_{t-1}; x_t] + b_r)       reset gate
    g_t = tanh(W_g [r_t ⊙ h_{t-1}; x_t])    candidate
    h_t = (1 - z_t) ⊙ h_{t-1} + z_t ⊙ g_t  update

Fewer parameters than LSTM, similar performance on most tasks. Standard choice when LSTM is unnecessarily expensive.

**Seq2seq (encoder-decoder).** For tasks like machine translation: encode the source sequence with an LSTM to produce a context vector (the final hidden state), then decode from that context vector step by step. The bottleneck: the entire source sequence is compressed into a single fixed-size vector. Long sequences overflow this capacity.

---

### L3

**Backpropagation through time (BPTT).** Unroll the RNN for T steps: treat it as a T-layer deep network with shared weights. Apply standard backprop. The gradient of the loss at step t flows backward through all previous steps, encountering the transposed weight matrix W_h' at each step:

    ∂L_t/∂h_1 = ∂L_t/∂h_t · (W_h')^{t-1} · diag(tanh'(z))

For t large, (W_h')^{t-1} either vanishes (eigenvalues < 1) or explodes (eigenvalues > 1). Vanishing gradients prevent learning long-range dependencies; exploding gradients cause instability.

**LSTM's gradient highway.** The gradient through the cell state:

    ∂c_t/∂c_{t-1} = f_t

The gradient is multiplied by the forget gate f_t ∈ (0,1) at each step. Crucially, this is an elementwise multiplication by a vector (not a matrix multiply), and the forget gate learns to be near 1 when information must be preserved over many steps. This is the additive analogy to residual connections: the cell state provides an approximately constant gradient pathway.

**The fixed-context bottleneck.** In seq2seq, the source sequence is compressed into one vector of fixed size. For a 50-word source sentence, all information -- each word's identity, syntactic role, semantic contribution -- must fit in this vector. Empirically, translation quality degrades rapidly for sentences longer than 20-30 tokens.

**Bahdanau attention (2015).** Solution to the bottleneck: at each decoder step, compute an attention distribution over all encoder hidden states, and create a context vector as a weighted sum. The decoder dynamically "attends to" different parts of the source at each output step. This was the first attention mechanism, and it dramatically improved long-sequence translation. It directly motivated the transformer's self-attention.

---

### L4

**Elman RNN (1990).** Jeff Elman's paper introduced the simple recurrent network: feed the hidden state back into the input at the next time step. The core idea of RNNs. Proved that even this simple memory structure could capture aspects of grammar and sequence structure.

**LSTM (Hochreiter & Schmidhuber, 1997).** Sepp Hochreiter and Jürgen Schmidhuber developed the LSTM as a direct solution to vanishing gradients identified in Hochreiter's 1991 thesis. The paper is dense and initially overlooked; widespread adoption came in the 2000s-2010s through work on handwriting recognition (Graves et al.) and speech (Graves, Mohamed & Hinton, 2013).

**GRU (Cho et al., 2014).** The same paper that introduced the encoder-decoder for machine translation also introduced the GRU as a simpler alternative to LSTM. Cho, van Merrienboer, Bahdanau, et al. showed both architectures worked well; GRU has fewer parameters.

**Bahdanau attention (2015).** Dzmitry Bahdanau, Kyunghyun Cho, and Yoshua Bengio's paper "Neural Machine Translation by Jointly Learning to Align and Translate" introduced the attention mechanism for seq2seq. The paper describes using a small MLP to compute alignment scores between decoder states and encoder states. This was the decisive step toward the transformer.

**The fall of RNNs (2017+).** "Attention is All You Need" (Vaswani et al., 2017) removed the recurrence entirely. The transformer processes all positions in parallel, with attention allowing each position to directly attend to any other. This solved the long-range dependency problem fundamentally (all distances become O(1) instead of O(T)) and, crucially, was fully parallelizable -- RNNs must process steps sequentially. LLaMA and GPT are all-transformer; RNNs are now niche (embedded systems, streaming where parallelism is unavailable).

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

# LSTM from scratch -- no framework.
# Task: next-character prediction on a short repeating sequence.
# Tests whether the LSTM can learn periodic patterns requiring memory.

# Vocabulary: a, b, c, d
chars = ['a', 'b', 'c', 'd']
ch2i = {c: i for i, c in enumerate(chars)}
i2ch = {i: c for c, i in ch2i.items()}
V = len(chars)

# Training sequence: "abcdabcdabcd..."
seq = "abcdabcd" * 6
data = [ch2i[c] for c in seq]

def one_hot(idx, size=V):
    z = np.zeros(size)
    z[idx] = 1.0
    return z

def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -500, 500)))

# LSTM parameters: input dim = V, hidden dim = H
H = 32

def init_lstm(V, H):
    scale = 0.1
    # Gates: [W_h (H x H), W_x (H x V), b (H,)] for f, i, g, o
    params = {}
    for gate in ['f', 'i', 'g', 'o']:
        params['W_h_' + gate] = rng.normal(0, scale, (H, H))
        params['W_x_' + gate] = rng.normal(0, scale, (H, V))
        params['b_' + gate] = np.zeros(H)
    # Output layer
    params['W_y'] = rng.normal(0, scale, (V, H))
    params['b_y'] = np.zeros(V)
    return params

def lstm_forward(params, xs, h0=None, c0=None):
    T = len(xs)
    h = np.zeros(H) if h0 is None else h0
    c = np.zeros(H) if c0 is None else c0

    cache = []
    hs, ys = [], []

    for t in range(T):
        x = one_hot(xs[t])

        f = sigmoid(params['W_h_f'] @ h + params['W_x_f'] @ x + params['b_f'])
        i = sigmoid(params['W_h_i'] @ h + params['W_x_i'] @ x + params['b_i'])
        g = np.tanh(params['W_h_g'] @ h + params['W_x_g'] @ x + params['b_g'])
        o = sigmoid(params['W_h_o'] @ h + params['W_x_o'] @ x + params['b_o'])

        c_new = f * c + i * g
        h_new = o * np.tanh(c_new)

        logits = params['W_y'] @ h_new + params['b_y']
        exp_l = np.exp(logits - logits.max())
        probs = exp_l / exp_l.sum()

        cache.append((x, h, c, f, i, g, o, c_new, h_new, probs))
        hs.append(h_new)
        ys.append(probs)
        h, c = h_new, c_new

    return ys, hs, cache, h, c

def lstm_loss_and_grads(params, xs, ys_target):
    """Forward + BPTT backward in one pass."""
    probs_all, _, cache, _, _ = lstm_forward(params, xs)

    total_loss = 0.0
    for t, target in enumerate(ys_target):
        total_loss -= np.log(probs_all[t][target] + 1e-9)
    total_loss /= len(ys_target)

    # Backpropagation through time
    grads = {k: np.zeros_like(v) for k, v in params.items()}
    dh_next = np.zeros(H)
    dc_next = np.zeros(H)

    for t in reversed(range(len(xs))):
        x_t, h_tm1, c_tm1, f_t, i_t, g_t, o_t, c_t, h_t, probs_t = cache[t]

        # Output layer gradient (cross-entropy + softmax combined)
        dy = probs_t.copy()
        dy[ys_target[t]] -= 1.0
        dy /= len(ys_target)
        grads['W_y'] += np.outer(dy, h_t)
        grads['b_y'] += dy

        # Gradient at h_t: from output layer + next time step
        dh = params['W_y'].T @ dy + dh_next

        # LSTM cell backward (chain rule through gates)
        do_pre = dh * np.tanh(c_t) * o_t * (1.0 - o_t)
        dc     = dh * o_t * (1.0 - np.tanh(c_t) ** 2) + dc_next
        df_pre = dc * c_tm1 * f_t * (1.0 - f_t)
        di_pre = dc * g_t  * i_t * (1.0 - i_t)
        dg_pre = dc * i_t  * (1.0 - g_t ** 2)

        # Accumulate weight gradients for each gate
        for gate, dp in [('f', df_pre), ('i', di_pre), ('g', dg_pre), ('o', do_pre)]:
            grads['W_h_' + gate] += np.outer(dp, h_tm1)
            grads['W_x_' + gate] += np.outer(dp, x_t)
            grads['b_' + gate]   += dp

        # Propagate error to previous step
        dh_next = (params['W_h_f'].T @ df_pre +
                   params['W_h_i'].T @ di_pre +
                   params['W_h_g'].T @ dg_pre +
                   params['W_h_o'].T @ do_pre)
        dc_next = dc * f_t

    return total_loss, grads

print("=== Training LSTM on 'abcdabcd...' next-char prediction (BPTT) ===\n")
params = init_lstm(V=V, H=H)
lr = 0.05
window = 16   # train on 16-step windows to stress long-range memory

print("Step  | Loss    | Sample generation (seed='a', greedy)")
print("-" * 60)

for step in range(2001):
    start = int(rng.integers(0, max(1, len(data) - window - 1)))
    xs_t = data[start:start + window]
    ys_t = data[start + 1:start + window + 1]

    loss, grads = lstm_loss_and_grads(params, xs_t, ys_t)

    # Gradient clipping
    total_norm = np.sqrt(sum(np.sum(g ** 2) for g in grads.values()))
    clip = 5.0
    if total_norm > clip:
        for k in grads:
            grads[k] *= clip / total_norm

    for k in params:
        params[k] -= lr * grads[k]

    if step % 400 == 0:
        seed = [ch2i['a']]
        generated = [i2ch[seed[0]]]
        h, c = np.zeros(H), np.zeros(H)
        for _ in range(11):
            probs, _, _, h, c = lstm_forward(params, seed, h0=h, c0=c)
            pred = int(np.argmax(probs[-1]))
            generated.append(i2ch[pred])
            seed = [pred]
        print("  %4d | %.4f  | '%s'" % (step, float(loss), "".join(generated)))

print()
print("The LSTM learns the abcd cycle. The cell state carries the phase across steps.")
print("A vanilla RNN would fail on this without the additive cell-state update.")
```

---

### Common misconceptions

**"LSTMs have solved the long-range dependency problem."** LSTMs dramatically improve over vanilla RNNs, but they don't fully solve the problem. Long-range dependencies spanning hundreds of tokens are still difficult for LSTMs to capture reliably. Empirically, LSTM quality degrades for sequences longer than ~200 tokens; the transformer's O(1) attention distance is what genuinely solved it.

**"GRU is a simpler, weaker LSTM."** GRU has fewer parameters (no cell state, two gates instead of four) but achieves nearly identical performance on most benchmarks. It's not "weaker" -- it's a different parameterization that works equally well. GRU is sometimes preferable when parameter count is constrained.

**"RNNs are obsolete."** RNNs are no longer state-of-the-art for NLP, but they remain relevant for: streaming/real-time applications (RNNs process one token at a time without attending back to all history), embedded systems (inference cost scales as O(1) per step vs transformer's O(n²) attention), and specific tasks with natural Markov structure. RWKV and Mamba (2023-2024) are "linear RNNs" that reclaim parallelism during training while maintaining constant-time inference.

**"The hidden state of an LSTM is its 'memory.'"** The hidden state h_t is better thought of as the output -- it's what the LSTM passes to subsequent layers. The cell state c_t is the actual long-term memory, protected by gates. An LSTM with a small h but large c can maintain long memories while exposing a compact representation to the decoder.

**"Attention was invented for transformers."** Attention mechanisms predate transformers by two years. Bahdanau et al. (2015) introduced attention as a component of a seq2seq LSTM model, specifically to fix the fixed-context bottleneck. The transformer (Vaswani et al., 2017) replaced the LSTM with pure attention -- but attention itself is older.

---

### Papers

- Hochreiter, S. & Schmidhuber, J. -- Long Short-Term Memory. *Neural Computation*, 9(8):1735-1780, 1997. The LSTM paper. Pre-arXiv; one of the most cited papers in ML.
- Cho, K., van Merrienboer, B., Gulcehre, C., Bahdanau, D., Bougares, F., Schwenk, H. & Bengio, Y. -- Learning Phrase Representations using RNN Encoder-Decoder for Statistical Machine Translation. arXiv:1406.1078, 2014. Introduced GRU and seq2seq encoder-decoder.
- Sutskever, I., Vinyals, O. & Le, Q.V. -- Sequence to Sequence Learning with Neural Networks. arXiv:1409.3215, 2014. Large-scale seq2seq with LSTM; showed dramatic MT improvement over phrase-based systems.
- Bahdanau, D., Cho, K. & Bengio, Y. -- Neural Machine Translation by Jointly Learning to Align and Translate. arXiv:1409.0473, 2015. Introduced attention in seq2seq; directly precedes the transformer.
- Graves, A., Mohamed, A. & Hinton, G. -- Deep Recurrent Neural Networks for Acoustic Modelling in Speech Recognition. arXiv:1303.5778, 2013. Deep bidirectional LSTMs; dominated ASR for years.

---

### Study materials

- **Blog:** Colah's "Understanding LSTM Networks" (colah.github.io) -- the most-read explanation of LSTM gates. Clear diagrams, no math overload.
- **Video:** Andrej Karpathy, "The Unreasonable Effectiveness of Recurrent Neural Networks" (karpathy.github.io, 2015) -- trains a character-level RNN on Shakespeare and shows that even simple RNNs learn striking linguistic structure.
- **Code:** Andrej Karpathy's char-rnn GitHub -- character-level language model with vanilla RNN and LSTM. Directly related to this node's L5.
- **Book:** Goodfellow et al., *Deep Learning* Ch. 10 -- full treatment of recurrent networks, BPTT, vanishing gradients in RNNs, and LSTMs.

---

### Read next

- [[4.4 Self-attention]] -- the direct successor to the LSTM's Bahdanau attention; understanding RNNs makes the motivation for and design of self-attention clear.
- [[3.11 Word Embeddings]] -- the standard input representation for any sequence model: dense vectors encoding semantic relationships between tokens.
- [[3.8 Gradient Pathologies]] -- why LSTMs were needed: the formal analysis of why vanilla RNNs can't learn long-range dependencies.

---

## 3.11 Word Embeddings

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[2.8 Representations & Embeddings]], [[3.1 The Neuron & the MLP]], [[1.1 Linear Algebra]]
**Builds toward:** [[4.4 Self-attention]], [[4.1 Tokenization]], [[3.10 Sequence Models (Pre-Transformer)]]

---

### L1

Words are not numbers. To feed text into a neural network, you need to convert words to vectors. The naive approach -- one-hot encoding, where each word is a vector of all zeros except a 1 in the word's position -- gives vectors where every word is equally distant from every other word. "Cat" and "kitten" are just as different as "cat" and "quantum."

Dense word embeddings fix this. Each word is represented by a short vector (typically 50-300 dimensions) where similar words end up in similar regions of the vector space. More surprisingly: these vectors support arithmetic. The famous result: vector("king") - vector("man") + vector("woman") ≈ vector("queen"). The embedding space encodes semantic relationships.

How do you learn these vectors? The key insight is the **distributional hypothesis**: words that appear in similar contexts have similar meanings. "Dog" and "cat" both appear near "pet," "food," "animal," and "bark/meow" -- so they should have similar vectors. Word2vec (2013) exploits this by training a tiny neural network: given a center word, predict which words are likely to appear nearby. The learned weights of this network are the word embeddings.

---

### L2

**From one-hot to dense.** One-hot vectors for a vocabulary of V words have size V (typically 10,000-100,000). Dense embeddings have size d (typically 50-300). The embedding layer is a lookup table: a V×d matrix where row i is the embedding of word i.

**Skip-gram.** Given a corpus, for each center word w, predict context words c in a window of size k on each side. The model maximizes:

    log P(c | w) = log σ(u_c · v_w)

where v_w is the center embedding, u_c is the context embedding, and σ is sigmoid. Each word has two vectors: center (E) and context (C). After training, E (or the average of E and C) is used as the embedding.

**Negative sampling.** Computing the full softmax over the vocabulary (10,000+ words) at each step is expensive. Negative sampling approximates it: for each positive pair (w, c), sample k negative context words c' from the noise distribution p(w)^{3/4}, and maximize:

    log σ(u_c · v_w) + Σ_{neg} log σ(-u_{c'} · v_w)

This makes training O(k) per positive pair instead of O(V).

**GloVe (Global Vectors).** Instead of predicting context words directly, GloVe trains on co-occurrence counts: X_{ij} = how often word j appears in word i's context across the whole corpus. The objective is to minimize:

    Σ_{i,j} f(X_{ij}) (u_i · v_j + b_i + b_j - log X_{ij})²

where f is a weighting function that downweights rare co-occurrences. GloVe uses global statistics explicitly; word2vec uses local context windows.

**FastText.** Extends word2vec to subword units: the embedding of a word is the average of its character n-gram embeddings (e.g., "where" = sum of "whe", "her", "ere", "wher", "here", "where"). This handles out-of-vocabulary words and morphology (inflections, prefixes, suffixes).

---

### L3

**The PMI connection (Levy & Goldberg, 2014).** Skip-gram with negative sampling implicitly factorizes the matrix:

    M_{ij} = log (X_{ij} · |D| / (X_i · X_j)) - log k

where X_{ij} is the co-occurrence count, |D| is the corpus size, and k is the negative sampling rate. This is the shifted pointwise mutual information (SPMI) matrix. Word2vec embeddings are the factorization of this matrix: E ≈ U · Σ^{1/2} (the SVD of M). This connects skip-gram to the SVD-based methods in node 2.8 and shows they're computing the same underlying representation.

**Static vs contextualized embeddings.** Word2vec and GloVe produce one vector per word regardless of context. "Bank" has the same embedding in "river bank" and "savings bank." Contextualized embeddings (ELMo, 2018; BERT, 2019) produce a different vector for each occurrence of a word based on its context. This is the fundamental shift: instead of embedding words, you embed positions-in-context. The transformer's attention mechanism is the mechanism for contextualization.

**Embedding geometry.** The semantic analogies in word embeddings (king - man + woman = queen) reflect the linear structure of the underlying semantic space. If gender is encoded as a consistent direction in embedding space, then any word with a male form can be translated to its female form by adding the gender vector. This linearity is a consequence of the distributional structure of language, not a deliberate design choice.

**Anisotropy problem.** Word2vec and GloVe embeddings are anisotropic: the vectors are not uniformly spread across the d-dimensional space, but concentrated in a narrow cone. This makes raw cosine similarity less useful (most pairs have moderately high similarity regardless of actual semantic relationship). Various post-processing methods (all-but-the-mean, PCA whitening) improve isotropy.

---

### L4

**Neural language models (Bengio et al., 2003).** The first use of distributed representations for words: train a small feedforward network to predict the next word, with word embeddings as the first layer. The embeddings were incidental to the main task -- language modeling -- but the distributed representations generalized well.

**Word2vec (Mikolov et al., 2013).** Three papers in quick succession: the skip-gram and CBOW architectures (arXiv:1301.3781), the negative sampling and subsampling tricks (arXiv:1310.4546), and the linguistic regularities in word vectors ("king - man + woman = queen"). Word2vec was faster, simpler, and worked better than previous methods. It democratized NLP -- even researchers without large compute budgets could get good embeddings.

**GloVe (Pennington, Socher & Manning, 2014).** Stanford's competing approach using global co-occurrence statistics. Slightly better on semantic analogy benchmarks; requires a co-occurrence matrix precomputation step. GloVe and word2vec embeddings are roughly equivalent in practice; choice is a matter of preference and corpus.

**ELMo → BERT → the transformer era.** ELMo (Peters et al., 2018) introduced contextualized word vectors using bidirectional LSTMs. BERT (Devlin et al., 2019) replaced LSTMs with transformers for contextualization and showed massive improvements across NLP tasks. After BERT, static embeddings like word2vec became obsolete for high-performance NLP -- but remain relevant for lightweight applications, word-level analysis, and as conceptual stepping stones.

---

### L5

```python
import numpy as np
from collections import Counter, defaultdict

rng = np.random.default_rng(42)

# Skip-gram with negative sampling from scratch.
# Demonstrates: (1) building center-context pairs, (2) training embeddings,
# (3) semantic similarity emerges from co-occurrence patterns.

corpus = [
    "the cat sat on the mat",
    "the dog sat on the log",
    "the cat and the dog are friends",
    "cat and dog are both pets",
    "the mat and the log are furniture",
    "furniture includes chairs tables and sofas",
    "cats and dogs are common pets",
    "pets need food and water and care",
    "the cat drank water near the mat",
    "the dog ate food near the log",
    "chairs and tables are wooden furniture",
    "wooden chairs and sofas are comfortable",
]

# Build vocabulary
all_words = " ".join(corpus).split()
counts = Counter(all_words)
vocab = sorted(counts, key=lambda w: -counts[w])
w2i = {w: i for i, w in enumerate(vocab)}
i2w = {i: w for w, i in w2i.items()}
V = len(vocab)
tokens = [w2i[w] for w in all_words]

print("Vocabulary (%d words): %s" % (V, " ".join(vocab[:15])))
print()

# Build center-context pairs (window size = 2)
window = 2
pairs = []
for pos, center in enumerate(tokens):
    for offset in range(-window, window + 1):
        ctx_pos = pos + offset
        if offset != 0 and 0 <= ctx_pos < len(tokens):
            pairs.append((center, tokens[ctx_pos]))

print("Total center-context pairs: %d\n" % len(pairs))

# Noise distribution: P(w)^(3/4), normalized
freq = np.array([counts[i2w[i]] for i in range(V)], dtype=float)
noise_dist = freq ** 0.75
noise_dist /= noise_dist.sum()

# Initialize: center embeddings E, context embeddings C
d = 16     # embedding dimension (small corpus, small dim)
E = rng.normal(0, 0.5 / np.sqrt(d), (V, d))   # center embeddings
C = rng.normal(0, 0.5 / np.sqrt(d), (V, d))   # context embeddings

lr = 0.05
k_neg = 5   # negative samples per positive pair

def sigmoid(z):
    return 1.0 / (1.0 + np.exp(-np.clip(z, -10, 10)))

# Training
n_epochs = 80
for epoch in range(n_epochs):
    rng.shuffle(pairs)
    total_loss = 0.0

    for center, ctx in pairs:
        v = E[center]
        u_pos = C[ctx]

        # Positive pair gradient
        score_pos = np.dot(v, u_pos)
        sig_pos = sigmoid(score_pos)
        d_pos = 1 - sig_pos      # gradient of log sigma(score)

        grad_v = d_pos * u_pos
        grad_u_pos = d_pos * v

        total_loss -= np.log(sig_pos + 1e-9)

        # Negative sampling
        neg_idxs = rng.choice(V, size=k_neg, p=noise_dist, replace=True)
        for neg in neg_idxs:
            u_neg = C[neg]
            score_neg = np.dot(v, u_neg)
            sig_neg = sigmoid(-score_neg)    # gradient of log sigma(-score)
            d_neg = 1 - sig_neg

            grad_v -= d_neg * u_neg
            C[neg] -= lr * d_neg * v   # push negative context away from center
            total_loss -= np.log(sig_neg + 1e-9)

        E[center] += lr * grad_v
        C[ctx] += lr * grad_u_pos

    if (epoch + 1) % 20 == 0:
        print("Epoch %2d  loss=%.2f" % (epoch + 1, total_loss / len(pairs)))

# Final embeddings: average center and context
emb = (E + C) / 2.0

def cosine_sim(a, b):
    return np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-9)

def nearest(word, top=5):
    if word not in w2i:
        return []
    v = emb[w2i[word]]
    sims = [(i2w[i], cosine_sim(v, emb[i])) for i in range(V) if i != w2i[word]]
    return sorted(sims, key=lambda x: -x[1])[:top]

print()
print("Nearest neighbors by cosine similarity:")
for query in ["cat", "dog", "mat", "furniture", "pets"]:
    nbrs = nearest(query, 3)
    if nbrs:
        print("  %-12s -> %s" % (query, ", ".join("%s(%.2f)" % (w, s) for w, s in nbrs)))

# Semantic arithmetic: cat - mat + log = ?
print()
v_cat = emb[w2i["cat"]]
v_mat = emb[w2i["mat"]]
v_log = emb[w2i["log"]]
v_query = v_cat - v_mat + v_log
sims = [(i2w[i], cosine_sim(v_query, emb[i])) for i in range(V)
        if i not in (w2i["cat"], w2i["mat"], w2i["log"])]
top_result = sorted(sims, key=lambda x: -x[1])[:3]
print("cat - mat + log =? %s" % ", ".join("%s(%.2f)" % (w, s) for w, s in top_result))
print("Target: 'dog' (cat:mat::dog:log). Analogy arithmetic needs a much larger corpus.")
print("On 100M+ word corpora, word2vec returns 'dog' or similar >80% of the time.")
print()
print("Embeddings capture semantic structure from co-occurrence alone,")
print("with no labels or explicit semantic annotations.")
```

---

### Common misconceptions

**"Word2vec learns word meanings."** Word2vec learns distributional representations -- vectors that capture which words tend to appear in similar contexts. "Meaning" in a deep linguistic sense requires much more. The embeddings capture association, not semantics: "terrible" and "wonderful" may end up close in embedding space if they appear in similar grammatical contexts (both are adjectives modifying nouns), even though they have opposite meanings.

**"Word embeddings are features the model uses."** In modern transformer LLMs, word embeddings are the starting point, not the final representation. The attention mechanism produces different embeddings for each token depending on the full context. The embeddings passed through a transformer are deeply contextualized -- they are not the same as the input embeddings.

**"GloVe is better than word2vec (or vice versa)."** On standard benchmarks (word similarity and analogy tasks), GloVe and word2vec perform similarly. The choice depends on corpus size, vocabulary, and the downstream task. GloVe uses global statistics so benefits from seeing the full co-occurrence matrix; word2vec can be trained with streaming data.

**"Larger embedding dimensions are always better."** Embedding dimension has an optimal value that depends on vocabulary size and corpus size. For very small vocabularies or corpora, d=50 is often sufficient. For large vocabularies and corpora (100B+ tokens), d=4096 (as in LLaMA) is appropriate. Overcapacity (d >> needed) doesn't hurt much but wastes memory; undercapacity causes information loss.

**"The king - man + woman = queen example shows word2vec is intelligent."** This analogy works for some relationships (gender, capital city, verb tense) but fails dramatically on others. The analogy success rate is typically 60-80% on curated benchmark sets, which means 20-40% failure even on clean test cases. The analogies that work reflect consistent co-occurrence patterns in the training corpus; those that fail reflect inconsistent or absent patterns.

---

### Papers

- Bengio, Y., Ducharme, R., Vincent, P. & Jauvin, C. -- A Neural Probabilistic Language Model. *JMLR*, 3:1137-1155, 2003. The first distributed word embeddings as a side effect of neural language modeling. Pre-arXiv.
- Mikolov, T., Chen, K., Corrado, G. & Dean, J. -- Efficient Estimation of Word Representations in Vector Space. arXiv:1301.3781, 2013. The word2vec paper: skip-gram and CBOW.
- Mikolov, T., Sutskever, I., Chen, K., Corrado, G. & Dean, J. -- Distributed Representations of Words and Phrases and their Compositionality. *NeurIPS 2013*. arXiv:1310.4546. Negative sampling and subsampling; the analogy ("king - man + woman = queen") paper.
- Pennington, J., Socher, R. & Manning, C.D. -- GloVe: Global Vectors for Word Representation. *EMNLP 2014*. GloVe; global co-occurrence statistics for embedding training.
- Levy, O. & Goldberg, Y. -- Neural Word Embedding as Implicit Matrix Factorization. *NeurIPS 2014*. Shows word2vec implicitly factorizes the shifted PMI matrix.

---

### Study materials

- **Blog:** Colah's "Deep Learning, NLP, and Representations" (colah.github.io) -- the best conceptual introduction to why distributed representations outperform one-hot encoding.
- **Visual:** projector.tensorflow.org -- Google's embedding projector. Upload your own embeddings or explore pretrained GloVe embeddings in 3D (PCA/t-SNE projected).
- **Video:** Stanford CS224n (YouTube) -- Lecture 1-2 cover word vectors, skip-gram, GloVe, and the word analogy results in detail.
- **Book:** Jurafsky & Martin, *Speech and Language Processing* (3rd ed., free draft online) Ch. 6 -- the most complete treatment of word embeddings from an NLP perspective.

---

### Read next

- [[4.4 Self-attention]] -- embeddings are the input; attention is how transformers create context-dependent representations from those embeddings.
- [[4.1 Tokenization]] -- in modern LLMs, the unit isn't a word but a subword token (BPE/WordPiece/SentencePiece). The embedding table maps tokens, not words.
- [[2.8 Representations & Embeddings]] -- the SVD-of-co-occurrence approach to embeddings, which is the matrix factorization view of what skip-gram is implicitly doing.
