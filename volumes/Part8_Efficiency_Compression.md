# Part 8 -- Efficiency, Compression & Adaptation

## 8.1 Quantization

### L1 -- 5-Minute Intuition
A 7B-parameter model in float32 weighs 28 GB. Quantization shrinks each weight from a 32-bit float to an 8-bit or 4-bit integer. The math is simple: map the floating-point range to a fixed set of integers, store the scale factor, and reconstruct on the fly. You lose a tiny bit of precision but gain 4-8x compression -- and because memory bandwidth is the bottleneck during inference, smaller weights mean faster decoding.

### L2 -- Engineer's Model
Two flavors dominate: **symmetric** (absmax) and **asymmetric** (zero-point). Symmetric maps the weight range [-W_max, W_max] to [-127, 127] using a single scale factor. Asymmetric handles non-centered distributions (ReLU outputs, for example) by adding a zero-point offset. **Post-training quantization (PTQ)** applies after training with a small calibration dataset. **Quantization-aware training (QAT)** simulates quantization noise during the forward pass so the model learns to be robust. For 4-bit, **NF4** (normal float 4) outperforms uniform int4 by placing the 16 quantization levels at quantiles of a standard normal -- the distribution most weights follow.

The practical problem: **activation quantization** is harder than weight quantization. A single large outlier in a hidden state (common in LLMs above ~6B params) forces the scale to be large, clipping all small values to zero. SmoothQuant migrates outlier difficulty from activations to weights by multiplying each channel by a per-channel scale.

### L3 -- Full Math
Symmetric absmax quantization for a tensor W:

```
scale = max(|W|) / (2^(b-1) - 1)
W_q = round(W / scale)          # integers in [-2^(b-1)+1, 2^(b-1)-1]
W_hat = W_q * scale             # dequantized approximation
```

Asymmetric (zero-point):

```
scale = (W_max - W_min) / (2^b - 1)
zero_point = round(-W_min / scale)
W_q = round(W / scale) + zero_point
W_hat = (W_q - zero_point) * scale
```

NF4 is defined by the quantile function of N(0,1): the 16 code values c_0,...,c_15 satisfy P(W <= c_i) = (i+0.5)/16. Each block of 64 weights is normalized by its own absmax before lookup, so the normal assumption applies locally.

Quantization error: E[||W - W_hat||^2] grows as scale^2 / 12 for uniform quantization (standard result from uniform quantizer theory).

### L4 -- Research & History
- **GPTQ (2022)**: layer-wise second-order quantization using approximate Hessian information; 4-bit with near-fp16 perplexity on OPT/BLOOM.
- **AWQ (2023)**: activation-aware weight quantization; protects salient channels identified by activation statistics.
- **NF4 + double quantization**: introduced in QLoRA (2023); double quantization compresses the scale factors themselves.
- **SmoothQuant (2022)**: migrates quantization difficulty from activations to weights via a per-channel scale migration factor.
- **GGUF / llama.cpp**: community quantization formats supporting Q4_K_M, Q5_K_S etc., enabling consumer CPU inference.

**Common misconception**: "Int8 is always twice as fast as fp16." Speed depends on whether the hardware has efficient int8 kernels and whether the bottleneck is compute vs. memory bandwidth.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)
W = rng.normal(0, 1, (64, 64)).astype(np.float32)

def absmax_quantize(W, bits=8):
    qmax = 2 ** (bits - 1) - 1
    scale = np.max(np.abs(W)) / qmax
    W_q = np.round(W / scale).clip(-qmax, qmax).astype(np.int8)
    return W_q, scale

def absmax_dequantize(W_q, scale):
    return W_q.astype(np.float32) * scale

def zeropoint_quantize(W, bits=8):
    qmax = 2 ** bits - 1
    w_min, w_max = W.min(), W.max()
    scale = (w_max - w_min) / qmax
    zp = round(float(-w_min / scale))
    W_q = np.round(W / scale).astype(np.int32) + zp
    W_q = W_q.clip(0, qmax).astype(np.uint8)
    return W_q, scale, zp

def zeropoint_dequantize(W_q, scale, zp):
    return (W_q.astype(np.float32) - zp) * scale

# NF4 grid: 16 quantile values of N(0,1) centered at 0
def make_nf4_grid():
    from math import erf, sqrt
    def normal_cdf_inv(p):
        # Brent's method approximation via erfinv
        import math
        def erfinv(x):
            a = 0.147
            ln = math.log(1 - x*x)
            t = 2/(math.pi*a) + ln/2
            return math.copysign(math.sqrt(math.sqrt(t*t - ln/a) - t), x)
        return sqrt(2) * erfinv(2*p - 1)
    grid = [normal_cdf_inv((i + 0.5) / 16) for i in range(16)]
    # normalize so max abs value = 1
    m = max(abs(v) for v in grid)
    return [v/m for v in grid]

NF4_GRID = make_nf4_grid()

def nf4_quantize_block(block):
    absmax = np.max(np.abs(block))
    if absmax == 0:
        return np.zeros(len(block), dtype=np.uint8), 0.0
    normed = block / absmax
    grid = np.array(NF4_GRID, dtype=np.float32)
    indices = np.array([np.argmin(np.abs(grid - v)) for v in normed], dtype=np.uint8)
    return indices, absmax

def nf4_dequantize_block(indices, absmax):
    grid = np.array(NF4_GRID, dtype=np.float32)
    return grid[indices] * absmax

# --- Demonstrate ---
W_q8, scale8 = absmax_quantize(W, bits=8)
W_rec8 = absmax_dequantize(W_q8, scale8)
mse8 = float(np.mean((W - W_rec8)**2))

W_q4, scale4 = absmax_quantize(W, bits=4)  # using int8 container for 4-bit range
W_rec4 = absmax_dequantize(W_q4, scale4)
mse4 = float(np.mean((W - W_rec4)**2))

# NF4 on first 64 weights flattened
flat = W.flatten()[:64]
nf4_idx, nf4_scale = nf4_quantize_block(flat)
nf4_rec = nf4_dequantize_block(nf4_idx, nf4_scale)
mse_nf4 = float(np.mean((flat - nf4_rec)**2))

print("Quantization error (MSE) on 64x64 weight matrix:")
print("  Int8 absmax:  {:.6f}".format(mse8))
print("  Int4 absmax:  {:.6f}".format(mse4))
print("  NF4 (64 wts): {:.6f}".format(mse_nf4))

# Memory savings table
params_7b = 7e9
fp32_gb = params_7b * 4 / 1e9
fp16_gb = params_7b * 2 / 1e9
int8_gb = params_7b * 1 / 1e9
int4_gb = params_7b * 0.5 / 1e9

print("\nMemory footprint for a 7B model:")
print("  fp32: {:.1f} GB".format(fp32_gb))
print("  fp16: {:.1f} GB".format(fp16_gb))
print("  int8: {:.1f} GB".format(int8_gb))
print("  int4: {:.1f} GB".format(int4_gb))

# Outlier problem: absmax scale dominated by one outlier
W_out = rng.normal(0, 0.1, 1024).astype(np.float32)
W_out[0] = 50.0  # single outlier
scale_naive = np.max(np.abs(W_out)) / 127
# clip to 99.5th percentile before scaling
clip_val = np.percentile(np.abs(W_out), 99.5)
scale_clipped = clip_val / 127
print("\nOutlier problem (1 outlier at 50.0, rest N(0,0.1)):")
print("  Naive scale:   {:.4f}  (wastes 7 bits of range)".format(float(scale_naive)))
print("  Clipped scale: {:.4f}  (uses full int8 range for normal weights)".format(float(scale_clipped)))
```

### Papers
- Frantar et al., "GPTQ: Accurate Post-Training Quantization for Generative Pre-trained Transformers" (2022)
- Lin et al., "AWQ: Activation-aware Weight Quantization for LLM Compression and Acceleration" (2023)
- Dettmers et al., "QLoRA: Efficient Finetuning of Quantized LLMs" (2023)
- Xiao et al., "SmoothQuant: Accurate and Efficient Post-Training Quantization for Large Language Models" (2022)

### Study Materials
- Tim Dettmers' blog on quantization fundamentals
- bitsandbytes library documentation (bnb.int4, bnb.int8)
- llama.cpp GGUF quantization guide

### Common Misconceptions
- "Quantization always hurts quality significantly" -- int8 PTQ on LLMs typically degrades perplexity by <0.5 ppt; 4-bit with GPTQ/AWQ is usually <1 ppt.
- "You need QAT to get good results" -- PTQ with calibration data is sufficient for most deployments.
- "Half the bits = half the latency" -- only if you're memory-bandwidth-bound AND have efficient dequantization kernels.

### Read Next
- 8.2 PEFT / LoRA (quantization + LoRA = QLoRA)
- 7.9 Latency vs. Throughput (why memory bandwidth matters)
- 7.3 KV Cache (same memory pressure)

---

## 8.2 PEFT / LoRA

### L1 -- 5-Minute Intuition
Full fine-tuning a 7B model requires updating 7 billion parameters -- that's 28 GB of gradients plus optimizer states, totaling ~112 GB for AdamW. LoRA (Low-Rank Adaptation) freezes the original weights and adds a tiny pair of matrices whose product approximates the weight change. You only train the small matrices. At the end you can either keep the adapter separate or merge it back into the original weights with zero inference overhead.

### L2 -- Engineer's Model
For a weight matrix W (shape d x d), LoRA replaces the update delta_W with B @ A where A is (r x d) and B is (d x r) with rank r << d. The output is:

```
h = W x + (alpha/r) * B @ A @ x
```

A is initialized with a Gaussian, B with zeros, so the LoRA output starts at zero and doesn't disturb the pretrained model. Only A and B are trained. Typical r values: 4-64. alpha is a scaling hyperparameter (often equal to r).

You can apply LoRA to any linear projection -- Q, K, V in attention, and even feed-forward layers. The effective parameter count drops from millions per layer to thousands. Multiple task adapters can coexist simultaneously (one per downstream task) and be swapped without reloading the base model.

**QLoRA** combines 4-bit quantization of the frozen base model with LoRA adapters in fp16, enabling fine-tuning of 65B models on a single 48 GB GPU.

### L3 -- Full Math
For a pre-trained weight W_0 in R^(d x k), the LoRA update is:

```
W = W_0 + (alpha/r) * B A
```

where A in R^(r x k), B in R^(d x r). Parameter count:
- Full update: d * k parameters
- LoRA: r*(d+k) parameters

For a 4096 x 4096 matrix with r=8:
- Full: 16,777,216
- LoRA: 8 * (4096+4096) = 65,536  (0.39% of full)

Gradient of loss w.r.t. A: dL/dA = (alpha/r) * B^T * (dL/dh) * x^T
Gradient w.r.t. B: dL/dB = (alpha/r) * (dL/dh) * (A x)^T

After training, merge: W_merged = W_0 + (alpha/r) * B @ A. Forward pass is now identical to the original linear layer.

### L4 -- Research & History
- **LoRA (Hu et al., 2021)**: original paper; showed adapter quality matches full fine-tuning on many benchmarks.
- **QLoRA (Dettmers et al., 2023)**: 4-bit base + LoRA; introduced NF4, double quantization, paged AdamW.
- **LoftQ (2023)**: jointly initializes quantized base + LoRA to minimize initialization error.
- **LoRA+**: separate learning rates for A and B improve convergence.
- **DoRA (2024)**: decomposes weight into magnitude + direction, applies LoRA to direction only.
- **Adapter layers (Houlsby 2019)**: predecessor; added bottleneck MLP after attention/FFN; LoRA avoids inference latency by merging.

**Common misconception**: "LoRA is always worse than full fine-tuning." On large models (>13B), LoRA often matches or exceeds full fine-tuning because the base model provides strong regularization and the adapter prevents overfitting.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

class LoRALayer:
    def __init__(self, W_frozen, rank=8, alpha=16):
        self.W = W_frozen  # frozen, shape (d_out, d_in)
        self.r = rank
        self.scale = alpha / rank
        d_out, d_in = W_frozen.shape
        self.A = rng.normal(0, 1, (rank, d_in)).astype(np.float32)
        self.B = np.zeros((d_out, rank), dtype=np.float32)

    def forward(self, x):
        base = self.W @ x
        lora = self.B @ (self.A @ x)
        return base + self.scale * lora

    def merge(self):
        return self.W + self.scale * (self.B @ self.A)

    def param_count(self):
        d_out, d_in = self.W.shape
        return self.r * (d_out + d_in)

    def full_param_count(self):
        return self.W.shape[0] * self.W.shape[1]

d_in, d_out = 4096, 4096
W_frozen = rng.normal(0, 0.02, (d_out, d_in)).astype(np.float32)

layer = LoRALayer(W_frozen, rank=8, alpha=16)

x = rng.normal(0, 1, d_in).astype(np.float32)

out_before = layer.forward(x)

# Simulate one gradient step: update B so LoRA adds a small signal
# B_grad ~ random direction
B_grad = rng.normal(0, 0.01, layer.B.shape).astype(np.float32)
lr = 0.001
layer.B -= lr * B_grad

out_after = layer.forward(x)

# Merge and verify identical output
W_merged = layer.merge()
out_merged = W_merged @ x + np.zeros(d_out)  # no separate adapter

# With B updated, merged forward should equal layer.forward exactly
out_lora_again = layer.forward(x)
diff = float(np.max(np.abs(out_lora_again - W_merged @ x)))

print("LoRA parameter efficiency:")
print("  Full matrix params:  {:,}".format(layer.full_param_count()))
print("  LoRA params (r=8):   {:,}  ({:.2f}% of full)".format(
    layer.param_count(), 100 * layer.param_count() / layer.full_param_count()))

print("\nLoRA output shift after 1 gradient step:")
print("  ||out_after - out_before||: {:.4f}".format(float(np.linalg.norm(out_after - out_before))))

print("\nMerge verification (max diff between merged W forward and LoRA forward):")
print("  Max diff: {:.2e}  (should be ~0)".format(diff))

# Show how rank affects expressiveness vs. cost
print("\nRank vs. parameter count (4096 x 4096 layer):")
for r in [1, 4, 8, 16, 32, 64]:
    params = r * (d_out + d_in)
    pct = 100 * params / (d_out * d_in)
    print("  r={:3d}: {:8,} params  ({:.3f}% of full)".format(r, params, pct))
```

### Papers
- Hu et al., "LoRA: Low-Rank Adaptation of Large Language Models" (2021)
- Dettmers et al., "QLoRA: Efficient Finetuning of Quantized LLMs" (2023)
- Liu et al., "DoRA: Weight-Decomposed Low-Rank Adaptation" (2024)

### Study Materials
- Hugging Face PEFT library documentation
- Sebastian Raschka's "Finetuning LLMs with LoRA" tutorial
- Lightning AI LoRA from scratch blog post

### Common Misconceptions
- "You must always merge the adapter at inference time" -- you can keep them separate and swap adapters per request (useful for multi-tenant serving).
- "Higher rank is always better" -- higher rank overfits faster on small datasets; r=4 or r=8 often suffices.
- "LoRA only works on attention" -- it can be applied to any linear layer including FFN up/down projections.

### Read Next
- 8.1 Quantization (QLoRA = 8.1 + 8.2)
- 6.2 Supervised fine-tuning (SFT) / instruction tuning (the task LoRA is typically used for)
- 6.6 RLHF (LoRA fine-tunes the reference and reward models)

---

## 8.3 Knowledge Distillation

### L1 -- 5-Minute Intuition
A large teacher model carries information not just in which class it picks, but in how confident it is about each wrong class. "This image is 80% cat, 15% lynx, 5% dog" tells a student model much more than "cat." Distillation trains a small student to match the teacher's full probability distribution (soft targets) at a raised temperature, compressing the teacher's knowledge into fewer parameters.

### L2 -- Engineer's Model
Standard cross-entropy trains on hard labels (one-hot). Distillation uses a mixture:

```
L = (1 - lambda) * CE(y_hard, student_probs) + lambda * T^2 * KL(teacher_T || student_T)
```

where T^2 is a normalization factor ensuring gradients are similar to the hard-label case (logit gradients scale as 1/T^2 without this correction). Teacher logits are divided by temperature T before softmax to soften the distribution.

The KL term is the key signal: it trains the student to reproduce the teacher's inter-class relationships. A cat vs. dog classifier knows that cats look more like leopards than like trucks -- this relational structure transfers.

**Sequence-level distillation** for language models: instead of per-token KL, generate teacher output sequences and train the student on them as hard targets. Cheaper to compute but loses soft information.

**Feature distillation**: student intermediate layers match teacher intermediate layers (after linear projection). Used in DistilBERT: student layer i matches teacher layer 2i.

### L3 -- Full Math
Soft targets: p_T(k | x) = softmax(z_k^teacher / T)

Student loss on soft targets: KL(p_T^teacher || p_T^student) = sum_k p_T^teacher(k) * log(p_T^teacher(k) / p_T^student(k))

Temperature scaling changes gradient magnitude. For student logit z_i, d/dz_i CE(soft) = (q_i - p_i) / T exactly. At high T the gap q_i - p_i itself shrinks like 1/T, so the gradient scales as 1/T^2, and multiplying the KL term by T^2 keeps gradient scale consistent with hard-label training.

In the limit T -> inf, soft targets flatten toward uniform, and the T^2-scaled loss turns into matching the teacher's (zero-meaned) logits. At T = 1, soft targets = normal softmax -- still a full distribution, but a confident teacher leaves so little mass on the wrong classes that they barely affect the loss. T in [2, 20] is the useful range.

### L4 -- Research & History
- **Hinton et al. "Distilling the Knowledge in a Neural Network" (2015)**: original paper; coined "soft targets" and temperature scaling.
- **DistilBERT (2019)**: 6-layer student of 12-layer BERT; 40% smaller, 60% faster, 97% of BERT performance on GLUE.
- **TinyBERT (2020)**: distills both attention matrices and hidden states, not just output logits.
- **Phi series (Microsoft, 2023-2024)**: small models trained on high-quality synthetic data generated by larger models -- a form of data-level distillation.
- **MiniLLM (2023)**: reverse KL divergence for LLM distillation avoids student learning to assign probability to teacher hallucinations.

**Common misconception**: "Distillation is only for classification." Sequence-level distillation works for any generative task; generation quality of small models trained on GPT-4 outputs often rivals much larger models trained on raw data.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def softmax(logits, T=1.0):
    z = logits / T
    z = z - np.max(z)
    e = np.exp(z)
    return e / e.sum()

def kl_div(p, q, eps=1e-9):
    p = np.clip(p, eps, None)
    q = np.clip(q, eps, None)
    return float(np.sum(p * np.log(p / q)))

def distillation_loss(teacher_logits, student_logits, hard_label, T=4.0, lam=0.7):
    n_classes = len(teacher_logits)

    # Hard-label cross-entropy
    student_probs = softmax(student_logits, T=1.0)
    hard_ce = -np.log(student_probs[hard_label] + 1e-9)

    # Soft-target KL (T^2 normalized)
    teacher_soft = softmax(teacher_logits, T=T)
    student_soft = softmax(student_logits, T=T)
    soft_kl = kl_div(teacher_soft, student_soft) * (T ** 2)

    total = (1 - lam) * hard_ce + lam * soft_kl
    return total, hard_ce, soft_kl

# Simulate teacher and student logits for a 10-class problem
n_classes = 10
teacher_logits = np.array([2.0, 0.5, 0.3, -0.5, -1.0, 0.1, 0.2, -0.3, 0.4, -0.8], dtype=np.float32)
student_logits_good = np.array([1.8, 0.4, 0.2, -0.4, -0.9, 0.0, 0.1, -0.2, 0.3, -0.7], dtype=np.float32)
student_logits_bad  = np.array([1.0, 1.0, 1.0,  1.0,  1.0, 1.0, 1.0,  1.0, 1.0,  1.0], dtype=np.float32)

hard_label = 0  # class 0 is correct

print("Teacher soft targets at different temperatures:")
for T in [1.0, 2.0, 4.0, 10.0]:
    probs = softmax(teacher_logits, T=T)
    print("  T={:4.1f}: top-3 probs [{:.3f}, {:.3f}, {:.3f}] entropy={:.3f}".format(
        T, sorted(probs)[-1], sorted(probs)[-2], sorted(probs)[-3],
        float(-np.sum(probs * np.log(probs + 1e-9)))))

print()
for label, logits in [("Good student", student_logits_good), ("Bad student", student_logits_bad)]:
    total, hard, soft = distillation_loss(teacher_logits, logits, hard_label, T=4.0, lam=0.7)
    print("{}:  total={:.3f}  hard_CE={:.3f}  soft_KL={:.3f}".format(label, total, hard, soft))

print()
print("What soft targets reveal (teacher assigns non-trivial P to related classes):")
teacher_soft = softmax(teacher_logits, T=4.0)
pairs = sorted(enumerate(teacher_soft), key=lambda x: -x[1])
for idx, p in pairs[:4]:
    print("  class {:2d}: {:.3f}".format(idx, p))
```

### Papers
- Hinton et al., "Distilling the Knowledge in a Neural Network" (2015)
- Sanh et al., "DistilBERT, a distilled version of BERT" (2019)
- Gu et al., "MiniLLM: Knowledge Distillation of Large Language Models" (2023)

### Study Materials
- Hinton's original NeurIPS 2014 workshop paper (more accessible than the arXiv version)
- Hugging Face blog: "Knowledge Distillation -- fine-tuning in half the time"

### Common Misconceptions
- "The teacher must be a bigger version of the same architecture" -- you can distill across architectures (e.g., BERT teacher to LSTM student).
- "T^2 normalization is optional" -- without it, soft-target gradients are T^2 times smaller than hard-label gradients, making the soft term nearly invisible.

### Read Next
- 8.2 PEFT / LoRA (alternative to distillation for shrinking inference cost)
- 8.4 Pruning & Sparsity (complementary compression technique)
- 5.4 Scaling laws (why we need compression in the first place)

---

## 8.4 Pruning & Sparsity

### L1 -- 5-Minute Intuition
Not all weights in a neural network contribute equally. Many are close to zero -- removing them (setting them to exactly zero) makes the model sparse. A sparse model can skip multiplications for zero weights, reducing compute. The challenge: after you remove weights, accuracy drops. You need to retrain or fine-tune to recover it. Structured pruning removes entire heads or layers (easy to accelerate); unstructured pruning removes individual weights (requires sparse kernels to actually speed up).

### L2 -- Engineer's Model
**Magnitude pruning**: remove weights with |W_ij| below a threshold. Simple, surprisingly effective. Schedule: gradually increase sparsity from 0% to 80% over training using a cubic or linear sparsity schedule.

**Structured pruning** targets entire computational units:
- **Attention head pruning**: score each head by its contribution (gradient x activation), remove the least important.
- **Layer dropping**: remove entire transformer layers (in LLM pruning studies the first few layers are the most critical and the deeper ones more expendable, but test with generation, since reasoning can suffer even when perplexity looks fine).
- **Width pruning**: remove individual neurons from FFN layers.

**Lottery Ticket Hypothesis (Frankle & Carlin, 2019)**: within a randomly initialized dense network, there exists a sparse "winning ticket" subnetwork that, when trained in isolation from the same initialization, matches the full network's performance. Finding it requires iterative magnitude pruning + rewinding.

**Practical constraint**: unstructured sparsity (random weight removal) rarely speeds up inference on GPUs without sparse BLAS kernels. 2:4 structured sparsity (at least 2 zeros in every 4-element block) is natively accelerated on NVIDIA Ampere/Hopper via SPARSE TENSOR CORES.

### L3 -- Full Math
Global magnitude pruning: given sparsity target s, remove all weights with |W_ij| < percentile_s(|W|).

Head importance score for head h: I_h = |sum_{x in dataset} dL/dh_output * h_output|

Iterative magnitude pruning loop:
1. Train to convergence
2. Prune p% of remaining weights by magnitude
3. Rewind optimizer to initial checkpoint (or fine-tune)
4. Repeat k times until target sparsity reached

Taylor expansion criterion: importance of weight W_ij approximates delta_L when removing it:

```
I_ij = |dL/dW_ij * W_ij|  (first-order Taylor)
```

Second-order (OBS): I_ij = W_ij^2 / (2 * H^-1_jj) where H is the Hessian -- more accurate but expensive.

### L4 -- Research & History
- **LeCun et al. "Optimal Brain Damage" (1990)**: saliency-based pruning using diagonal Hessian.
- **Frankle & Carlin "The Lottery Ticket Hypothesis" (2019)**: iterative magnitude pruning reveals winning tickets.
- **SparseGPT (2023)**: one-shot unstructured pruning of LLMs to 50-60% sparsity with minimal perplexity loss, using Hessian-based weight updates.
- **Wanda (2023)**: pruning by magnitude * input activation norm; no gradient required.
- **2:4 sparsity + NVIDIA Sparse Tensor Cores**: up to 2x peak matmul throughput on A100/H100 (whole-model speedup is smaller) with minimal accuracy loss.

**Common misconception**: "Pruning is straightforward -- just remove small weights." Without retraining or fine-tuning afterward, accuracy drops severely. The recovery step is as important as the pruning step.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def magnitude_prune(W, sparsity):
    threshold = np.percentile(np.abs(W), sparsity * 100)
    mask = np.abs(W) > threshold
    return W * mask, mask

def compute_sparsity(W):
    return float(np.sum(W == 0) / W.size)

def reconstruction_mse(W_orig, W_pruned):
    return float(np.mean((W_orig - W_pruned) ** 2))

# Simulate a weight matrix
W = rng.normal(0, 1, (256, 256)).astype(np.float32)
# Most weights near zero (realistic for trained networks)
W = W * rng.exponential(0.1, W.shape).astype(np.float32)

print("Sparsity vs. MSE error:")
print("{:>10s}  {:>10s}  {:>12s}".format("Sparsity%", "ActualSpar", "MSE"))
for s in [0.0, 0.3, 0.5, 0.7, 0.9, 0.95]:
    W_p, mask = magnitude_prune(W, s)
    actual_s = compute_sparsity(W_p)
    mse = reconstruction_mse(W, W_p)
    print("{:>10.0f}  {:>10.3f}  {:>12.6f}".format(s*100, actual_s, mse))

# Head importance scoring (simulated)
print("\nSimulated attention head importance (Taylor criterion):")
n_heads = 8
head_activations = [rng.normal(0, 1, (32, 64)).astype(np.float32) for _ in range(n_heads)]
head_grads       = [rng.normal(0, 0.1, (32, 64)).astype(np.float32) for _ in range(n_heads)]
importance = [float(np.sum(np.abs(g * a))) for g, a in zip(head_grads, head_activations)]
ranked = sorted(enumerate(importance), key=lambda x: x[1])
for rank, (h, imp) in enumerate(ranked):
    flag = " <-- prune" if rank < 2 else ""
    print("  Head {:d}: importance={:.2f}{}".format(h, imp, flag))

# 2:4 structured sparsity demonstration
print("\n2:4 structured sparsity (at least 2 zeros per 4-element block):")
W_small = rng.normal(0, 1, (4, 8)).astype(np.float32)
W_24 = W_small.copy()
for i in range(W_small.shape[0]):
    for j in range(0, W_small.shape[1], 4):
        block = W_24[i, j:j+4]
        # Zero the 2 smallest by position, so a tie can never leave 3 or 4 nonzeros
        block[np.argsort(np.abs(block))[:2]] = 0.0
        W_24[i, j:j+4] = block
actual_sparsity = compute_sparsity(W_24)
print("  Target sparsity: 0.500, Achieved: {:.3f}".format(actual_sparsity))
print("  MSE vs original: {:.4f}".format(reconstruction_mse(W_small, W_24)))
```

### Papers
- Frankle & Carlin, "The Lottery Ticket Hypothesis" (2019)
- Frantar & Alistarh, "SparseGPT: Massive Language Models Can Be Accurately Pruned in One Shot" (2023)
- Sun et al., "A Simple and Effective Pruning Approach for Large Language Models" (Wanda, 2023)

### Study Materials
- NVIDIA Sparse Tensor Core documentation
- DeepMind blog: "Compressing Neural Networks with Pruning"

### Common Misconceptions
- "Unstructured pruning always speeds up inference" -- you need hardware/software sparse kernel support (e.g., cuSPARSE or A100 2:4 sparse tensor cores) or the sparsity provides zero speedup.
- "Higher sparsity = better compression ratio" -- at very high sparsity (>90%), accuracy often collapses without extensive fine-tuning.

### Read Next
- 8.1 Quantization (combine with pruning for maximum compression)
- 8.3 Knowledge Distillation (alternative approach to model compression)
- 8.5 Mixture of Experts (structured sparsity at the architectural level)

---

## 8.5 Mixture of Experts (MoE)

### L1 -- 5-Minute Intuition
Instead of every input passing through the same feed-forward network, MoE routes each token to a small subset of "expert" FFN layers -- say 2 out of 8. Total parameters go up (you have 8 FFNs instead of 1) but only the selected experts run: with experts the size of the dense FFN, top-1 routing costs the same FFN compute as the dense model and top-2 costs twice as much, not 8x. You get a model with 8x more knowledge capacity at 1-2x the compute cost. The catch: all experts must fit in GPU memory, and routing must be balanced -- if tokens pile up on one expert, compute gets uneven.

### L2 -- Engineer's Model
A gating network produces a score per expert, selects the top-k (typically k=2), and computes a weighted sum of expert outputs:

```
y = sum_{i in top_k} g_i * E_i(x)
```

where g_i are softmax-normalized scores over the selected experts. The router is a learned linear projection (d_model -> n_experts) followed by softmax.

**Load balancing** is the core challenge. Without regularization, the gating network collapses: a few popular experts always win (routing collapse). The standard fix is an auxiliary load-balancing loss that penalizes imbalance. Mixtral and Switch Transformer use a variant of:

```
L_aux = n_experts * sum_e f_e * P_e
```

where f_e = fraction of tokens routed to expert e, and P_e = mean gate probability for expert e. Minimizing this encourages uniform routing.

**Expert parallelism**: in distributed training, each device hosts a subset of experts. MoE layers require all-to-all communication (scatter tokens to the right expert device, gather outputs back).

### L3 -- Full Math
For token x with gating scores h(x) = W_g x in R^E:

```
G(x) = TopK(softmax(h(x)), k)
y = sum_{i: G_i > 0} G_i * E_i(x)
```

Normalization: after top-k selection, gates are re-normalized: G_i = softmax(h(x))_i / sum_{j in top_k} softmax(h(x))_j.

Load balance loss:
- f_e = (1/T) * sum_t 1[token t routed to e]   (fraction of tokens)
- P_e = (1/T) * sum_t softmax(h(x_t))_e         (mean gate probability)
- L_lb = n_experts * sum_e f_e * P_e

This loss is differentiable through P_e (gate probabilities) but not through f_e (hard routing decisions). The product f_e * P_e creates a smooth surrogate that's still informative about imbalance.

### L4 -- Research & History
- **Mixture of Experts (Jacobs et al., 1991)**: original concept for gated ensemble of specialists.
- **Sparsely-Gated MoE (Shazeer et al., 2017)**: scaled MoE to billions of parameters; introduced noisy top-k gating.
- **Switch Transformer (Fedus et al., 2021)**: simplified to top-1 routing; showed MoE scales better than dense at fixed compute budget.
- **GLaM (Du et al., 2022)**: 1.2T parameter MoE (64 experts) outperforming GPT-3 at 1/3 the energy.
- **Mixtral 8x7B (Mistral, 2023)**: open-weight MoE, 2 active experts from 8; outperforms Llama 2 70B at 1/6 the active compute.
- **DeepSeek-V2/V3 (2024)**: fine-grained MoE with shared experts next to routed ones (the DeepSeekMoE design); V2 has 160 routed experts (top-6), V3 has 256 (top-8).

**Common misconception**: "MoE models are 8x cheaper to run than their parameter count suggests." With top-2 of 8 experts the expert compute is 4x lower than running all of them (8x only with top-1), and the saving is in compute, not memory -- you still load all expert weights into VRAM (or need complex offloading). MoE is a compute/memory tradeoff.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def softmax(x):
    e = np.exp(x - np.max(x))
    return e / e.sum()

def top_k_gating(logits, k=2):
    top_idx = np.argsort(logits)[-k:]
    mask = np.zeros(len(logits), dtype=bool)
    mask[top_idx] = True
    selected = np.where(mask, logits, -np.inf)
    gates = softmax(selected[mask])  # renormalize over selected
    return top_idx[np.argsort(top_idx[np.argsort(logits[-k:])])], gates, mask

def moe_forward(x, W_gate, experts, k=2):
    gate_logits = W_gate @ x  # shape (n_experts,)
    top_idx = np.argsort(gate_logits)[-k:]
    raw_scores = np.array([gate_logits[i] for i in top_idx])
    gates = softmax(raw_scores)
    output = np.zeros(experts[0].shape[0])
    for g, idx in zip(gates, top_idx):
        output += g * (experts[idx] @ x)
    return output, top_idx, gates

def load_balance_loss(gate_probs_all, routed_to_all, n_experts):
    T = len(routed_to_all)
    f = np.zeros(n_experts)
    P = np.zeros(n_experts)
    for t in range(T):
        for e in routed_to_all[t]:
            f[e] += 1.0 / T
        P += gate_probs_all[t] / T
    return float(n_experts * np.sum(f * P))

# Setup: 8 experts, d_model=64
n_experts = 8
d_model = 64
d_ffn = 128

experts = [rng.normal(0, 0.02, (d_model, d_model)).astype(np.float32) for _ in range(n_experts)]
W_gate  = rng.normal(0, 0.02, (n_experts, d_model)).astype(np.float32)

# Route a batch of 32 tokens
batch_size = 32
tokens = rng.normal(0, 1, (batch_size, d_model)).astype(np.float32)

all_gate_probs = []
all_routed_to  = []
expert_counts  = np.zeros(n_experts, dtype=int)

for x in tokens:
    gate_logits = W_gate @ x
    top_idx = np.argsort(gate_logits)[-2:]  # top-2
    raw = gate_logits[top_idx]
    gates = softmax(raw)
    full_probs = softmax(gate_logits)

    all_gate_probs.append(full_probs)
    all_routed_to.append(top_idx)
    for idx in top_idx:
        expert_counts[idx] += 1

lb_loss = load_balance_loss(all_gate_probs, all_routed_to, n_experts)

print("Expert routing distribution (32 tokens, top-2 per token = 64 total routes):")
for e, cnt in enumerate(expert_counts):
    bar = "#" * cnt
    print("  Expert {:d}: {:3d} tokens  {}".format(e, cnt, bar))

print("\nLoad balance loss: {:.4f}  (lower = more balanced)".format(lb_loss))
print("Ideal (perfectly uniform): {:.4f}".format(2.0))  # = top-k, since the f_e sum to k

# MoE vs dense parameter efficiency
print("\nParameter comparison: MoE (top-2) vs Dense:")
n_e = 8
d_m = 4096
d_ff = 16384  # typical 4x expansion
dense_params = d_m * d_ff * 2  # up + down projection
moe_total_params = n_e * dense_params
moe_active_params = 2 * dense_params  # top-2 experts active
print("  Dense FFN params:       {:>12,}".format(dense_params))
print("  MoE total params:       {:>12,}  ({}x dense)".format(moe_total_params, n_e))
print("  MoE active params:      {:>12,}  ({}x dense: only the top-{} experts run)".format(moe_active_params, 2, 2))
print("  Knowledge capacity:     {:>12,}  params per forward pass budget".format(moe_total_params))
```

### Papers
- Shazeer et al., "Outrageously Large Neural Networks: The Sparsely-Gated Mixture-of-Experts Layer" (2017)
- Fedus et al., "Switch Transformers: Scaling to Trillion Parameter Models with Simple and Efficient Sparsity" (2021)
- Jiang et al., "Mixtral of Experts" (2023)
- Dai et al., "DeepSeekMoE: Towards Ultimate Expert Specialization in Mixture-of-Experts Language Models" (2024)

### Study Materials
- Hugging Face blog: "Mixture of Experts Explained"
- MegaBlocks library (efficient MoE kernels for GPU)

### Common Misconceptions
- "MoE reduces GPU memory requirements" -- all expert weights must reside in memory even if only 2 are active per token.
- "More experts is always better" -- returns diminish, and every added expert still has to be stored and kept evenly loaded. There is no fixed ceiling, though: DeepSeek routes over 160-256 experts and Switch-C over 2048.
- "Top-1 routing is strictly worse than top-2" -- Switch Transformer showed top-1 can match top-2 with proper training; top-2 is more common in practice for gradient signal reasons.

### Read Next
- 8.4 Pruning & Sparsity (MoE is architectural sparsity)
- 4.6 The feedforward (FFN / MLP) block (where MoE replaces the dense FFN)
- 8.6 Model Merging (combining expert knowledge after training)

---

## 8.6 Model Merging

### L1 -- 5-Minute Intuition
You fine-tuned one model on SQL and another on Python. Rather than maintaining two models, can you average their weights? Surprisingly, yes -- if they share the same base model. Merging linearly interpolates weight spaces. The model soup trick averages multiple checkpoints of the same training run to get better than any individual checkpoint. Task arithmetic adds "task vectors" (the delta from base to fine-tuned) to combine capabilities. No training required at merge time.

### L2 -- Engineer's Model
Three main methods:

**Model Soup (Wortsman et al., 2022)**: average N fine-tuned models trained from the same pretrained base, differing only in hyperparameters or data augmentation. Outperforms any individual member on average.

**Task Arithmetic (Ilharco et al., 2023)**: define task vector tau_t = W_ft - W_base. Merge: W = W_base + lambda * sum(tau_t). Adding vectors = adding capabilities. Negating a vector = forgetting a capability (e.g., subtracting a "toxic" task vector). Works because fine-tuned models occupy a linear region around the pretrained checkpoint.

**SLERP (Spherical Linear Interpolation)**: instead of linear interpolation in weight space, interpolate along the great circle on the unit hypersphere. Prevents magnitude collapse when interpolating two very different vectors. Used for smoother model blending.

**DARE + TIES (2023)**: DARE randomly drops task vector elements, reducing interference. TIES resolves sign conflicts between task vectors by electing, per parameter, the sign with the larger total magnitude, then averaging only the values that agree with it.

### L3 -- Full Math
Task vector: tau = W_ft - W_base

Task arithmetic merge: W_merged = W_base + lambda * (tau_1 + tau_2 + ... + tau_T)

Linear mode connectivity: two models W_A, W_B are linearly mode connected if there exists a permutation P such that the loss along the linear path (1-t)*W_A + t*P(W_B) is approximately flat. Permutation alignment (Git Re-Basin) finds P before merging.

SLERP for two vectors v_0, v_1:
```
slerp(t) = sin((1-t)*omega) / sin(omega) * v_0 + sin(t*omega) / sin(omega) * v_1
```
where omega = arccos(v_0 . v_1 / (||v_0|| ||v_1||)).

DARE: randomly zero out fraction p of tau elements: tau_dare = tau * mask where mask ~ Bernoulli(1-p), then rescale by 1/(1-p) to preserve expected magnitude.

### L4 -- Research & History
- **Wortsman et al. "Model Soups" (2022)**: averaging fine-tuned checkpoints outperforms best individual; works without validation set if checkpoints are similar.
- **Ilharco et al. "Editing Models with Task Arithmetic" (2022)**: task vectors compose linearly; negation removes capabilities.
- **Yadav et al. "TIES-Merging" (2023)**: trim, elect sign, disjoint merge -- handles parameter interference in multi-task merging.
- **Yu et al. "DARE" (2023)**: random task vector dropout before merging reduces interference without harming individual tasks much.
- **Akiba et al. "Evolutionary Optimization of Model Merging Recipes" (2024)**: genetic search over merge coefficients finds non-obvious combinations.

**Common misconception**: "Model merging only works if models have identical architectures." True, but also they must have the same weight shapes -- you can't merge Llama 7B with Mistral 7B unless they're architecture-compatible.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def task_vector(W_base, W_ft):
    return W_ft - W_base

def task_arithmetic_merge(W_base, task_vectors, lam=1.0):
    tau_sum = sum(task_vectors)
    return W_base + lam * tau_sum

def slerp(v0, v1, t):
    v0 = v0.flatten().astype(np.float64)
    v1 = v1.flatten().astype(np.float64)
    n0 = np.linalg.norm(v0)
    n1 = np.linalg.norm(v1)
    if n0 == 0 or n1 == 0:
        return ((1 - t) * v0 + t * v1).reshape(1, -1)
    u0, u1 = v0 / n0, v1 / n1
    dot = np.clip(np.dot(u0, u1), -1.0, 1.0)
    omega = np.arccos(dot)
    if np.abs(omega) < 1e-10:
        return ((1 - t) * v0 + t * v1).reshape(1, -1)
    result = (np.sin((1-t)*omega)/np.sin(omega)) * v0 + (np.sin(t*omega)/np.sin(omega)) * v1
    return result.reshape(1, -1)

def dare_drop(tau, p=0.5):
    mask = (rng.random(tau.shape) > p).astype(np.float32)
    return tau * mask / (1 - p + 1e-9)

# Simulate base + 2 fine-tuned models
d = 512
W_base   = rng.normal(0, 0.02, (d, d)).astype(np.float32)
W_sql    = W_base + rng.normal(0, 0.005, (d, d)).astype(np.float32)  # sql fine-tune
W_code   = W_base + rng.normal(0, 0.005, (d, d)).astype(np.float32)  # code fine-tune
W_toxic  = W_base + rng.normal(0, 0.005, (d, d)).astype(np.float32)  # task to remove

tau_sql   = task_vector(W_base, W_sql)
tau_code  = task_vector(W_base, W_code)
tau_toxic = task_vector(W_base, W_toxic)

# Task arithmetic: add sql + code, subtract toxic
W_merged = task_arithmetic_merge(W_base, [tau_sql, tau_code, -tau_toxic], lam=0.7)

# Model soup: average of sql + code checkpoints
W_soup = (W_sql + W_code) / 2.0

# SLERP between sql and code (first row as proxy)
v0 = W_sql[0:1, :]
v1 = W_code[0:1, :]
v_slerp = slerp(v0, v1, t=0.5).astype(np.float32)
v_lerp  = (v0 + v1) / 2.0

slerp_mag = float(np.linalg.norm(v_slerp))
lerp_mag  = float(np.linalg.norm(v_lerp))
orig_mag  = float(np.linalg.norm(v0))

print("Model merging approaches:")
print("  Base model norm:              {:.4f}".format(float(np.linalg.norm(W_base))))
print("  Task arith (sql+code-toxic):  {:.4f}".format(float(np.linalg.norm(W_merged))))
print("  Model soup (avg sql+code):    {:.4f}".format(float(np.linalg.norm(W_soup))))

print("\nSLERP vs LERP magnitude comparison (first row):")
print("  Original row magnitude:       {:.4f}".format(orig_mag))
print("  LERP midpoint magnitude:      {:.4f}  (can shrink at orthogonal vectors)".format(lerp_mag))
print("  SLERP midpoint magnitude:     {:.4f}  (preserves magnitude)".format(slerp_mag))

# DARE dropout on task vector
tau_sql_dare = dare_drop(tau_sql, p=0.5)
density = float(np.sum(tau_sql_dare != 0) / tau_sql_dare.size)
print("\nDARE task vector dropout (p=0.5):")
print("  Density after drop:  {:.3f}  (target: 0.500)".format(density))
print("  Frobenius norm before: {:.4f}".format(float(np.linalg.norm(tau_sql))))
print("  Frobenius norm after:  {:.4f}  (rescaled to preserve expectation)".format(float(np.linalg.norm(tau_sql_dare))))

# Task score comparison
print("\nSimulated task scores (higher = better):")
x_test = rng.normal(0, 1, d).astype(np.float32)
scores = {
    "Base": float(np.mean(np.abs(W_base @ x_test))),
    "SQL fine-tune": float(np.mean(np.abs(W_sql @ x_test))),
    "Code fine-tune": float(np.mean(np.abs(W_code @ x_test))),
    "Task arith merge": float(np.mean(np.abs(W_merged @ x_test))),
    "Model soup": float(np.mean(np.abs(W_soup @ x_test))),
}
for name, score in scores.items():
    print("  {:22s}: {:.4f}".format(name, score))
```

### Papers
- Wortsman et al., "Model Soups: Averaging Weights of Multiple Fine-tuned Models Improves Accuracy without Increasing Inference Time" (2022)
- Ilharco et al., "Editing Models with Task Arithmetic" (2022)
- Yadav et al., "TIES-Merging: Resolving Interference When Merging Models" (2023)
- Yu et al., "Language Models are Super Mario: Absorbing Abilities from Homologous Models as a Free Lunch" (DARE, 2023)

### Study Materials
- MergeKit library (open-source model merging toolkit)
- Hugging Face blog: "Merge Large Language Models with MergeKit"

### Common Misconceptions
- "Model merging always degrades performance vs. fine-tuning" -- for tasks similar to training distribution, merged models can match individual fine-tunes while combining capabilities.
- "SLERP is always better than LERP" -- for very similar vectors (small angular distance), LERP and SLERP give nearly identical results; SLERP matters most for nearly orthogonal weight differences.

### Read Next
- 8.2 PEFT / LoRA (fine-tuning method that produces the adapters being merged)
- 8.5 Mixture of Experts (architectural alternative to merging separate models)
- 6.2 Supervised fine-tuning (SFT) / instruction tuning (the task fine-tunes being merged typically target)

---

## 8.7 Efficient Architectures (SSMs & Mamba)

### L1 -- 5-Minute Intuition
Attention compute is quadratic in sequence length -- doubling the context quadruples the work and doubles the KV cache. State space models (SSMs) maintain a fixed-size hidden state that summarizes everything seen so far, like a recurrent network. Inference memory stays the same size however long the input gets, instead of growing with N. Mamba makes the state transitions input-dependent (selective SSM), so the model can choose what to remember -- combining RNN efficiency with something approaching attention's selectivity.

### L2 -- Engineer's Model
A linear SSM in discrete form: given input x_t, hidden state h_t, output y_t:

```
h_t = A * h_{t-1} + B * x_t
y_t = C * h_t
```

A, B, C are learnable matrices. For efficiency, A is typically diagonal (DSSM) so the recurrence is element-wise. During training, you can unroll this into a convolution (SSM kernel), enabling parallel computation. During inference, you run it autoregressively -- one step, one update to the state vector.

**Mamba** makes B, C, and the discretization step Delta_t functions of the input x_t (selective SSM). The state transition is now content-aware: the model learns to retain relevant information and ignore noise. This selectivity is what closes much of the quality gap with attention.

**Memory comparison**: At N=1M tokens, attention KV cache ~ 2 (K and V) * 1M * d_model (4096) * 2 bytes = 16GB per layer, about 500GB over 32 layers, growing linearly with N. Mamba state ~ d_state * d_model values per layer -- constant in sequence length. Linear attention and RWKV take similar approaches.

### L3 -- Full Math
Continuous SSM: h'(t) = A h(t) + B x(t), y(t) = C h(t) + D x(t)

Discretization (zero-order hold with step Delta):
```
A_bar = exp(Delta * A)
B_bar = (A_bar - I) * A^{-1} * B  ~= Delta * B  (for diagonal A)
```

Recurrence: h_k = A_bar * h_{k-1} + B_bar * x_k

Convolution kernel: K = [C B_bar, C A_bar B_bar, C A_bar^2 B_bar, ...]  (length L)
y = x conv K  (parallelizable over sequence dimension)

Mamba selective SSM: B_t = W_B x_t, C_t = W_C x_t, Delta_t = softplus(W_Delta x_t + b_Delta). Now A_bar and B_bar are time-varying, breaking the convolution parallelism -- Mamba uses a custom hardware-aware scan kernel (parallel prefix scan) for efficient training.

Memory: standard attention KV cache scales as O(N * n_layers * n_heads * d_head). SSM recurrent state per layer: d_state * d_model (constant, independent of N).

### L4 -- Research & History
- **S4 (Gu et al., 2021)**: first efficient SSM with structured state matrix (HIPPO initialization); matched or beat Transformers on long-range dependency benchmarks.
- **H3 (Fu et al., 2022)**: hybrid SSM+attention; targeted gaps in associative recall tasks.
- **Mamba (Gu & Dao, 2023)**: selective SSM; linear scaling with sequence length; competitive with Transformers on language modeling at moderate scale.
- **Mamba-2 (2024)**: reformulated as structured state space duality; connects SSMs to attention via tensor contraction.
- **Jamba (AI21, 2024)**: hybrid Transformer-Mamba architecture; alternates attention and SSM layers.
- **RWKV (2023)**: recurrent architecture with linear attention approximation; purely recurrent inference.

**Common misconception**: "SSMs have definitively beaten Transformers." At scale (>10B params on large data), Transformers still lead. SSMs close the gap and win on very long sequences; hybrid architectures (e.g., Jamba, Zamba) are the current frontier.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def ssm_recurrent(A_bar, B_bar, C, x_seq):
    N, d_state = B_bar.shape[0], A_bar.shape[0]
    L = len(x_seq)
    h = np.zeros(d_state, dtype=np.float32)
    outputs = []
    for x_t in x_seq:
        h = A_bar * h + B_bar * x_t  # diagonal A_bar -> element-wise
        y_t = float(C @ h)
        outputs.append(y_t)
    return np.array(outputs, dtype=np.float32)

def ssm_scan_memory(L, d_state, d_model, dtype_b=2):
    # SSM state memory per layer: constant in L
    state_bytes = d_state * d_model * dtype_b
    return state_bytes

def attention_kv_memory(L, n_heads, d_head, dtype_b=2):
    return 2 * L * n_heads * d_head * dtype_b

# Discrete SSM parameters (diagonal A for efficiency)
d_state = 16
d_model = 1
# A diagonal: decay factors in (0, 1) for stability
A_bar = np.exp(-0.1 * rng.uniform(0.5, 2.0, d_state)).astype(np.float32)
B_bar = rng.normal(0, 0.1, d_state).astype(np.float32)
C     = rng.normal(0, 0.1, d_state).astype(np.float32)

# Input sequence
L = 64
x_seq = rng.normal(0, 1, L).astype(np.float32)

y = ssm_recurrent(A_bar, B_bar, C, x_seq)

print("SSM recurrence demo (L={}, d_state={}):".format(L, d_state))
print("  First 8 outputs:  " + " ".join("{:.3f}".format(v) for v in y[:8]))
print("  Output std:  {:.4f}".format(float(np.std(y))))
print("  State decays (A_bar, first 4): " + " ".join("{:.3f}".format(v) for v in A_bar[:4]))

# Mamba-style selective SSM: B_t, C_t depend on x_t
print("\nSelective SSM (Mamba) - input-dependent B and C:")
W_B = rng.normal(0, 0.1, (d_state,)).astype(np.float32)
W_C = rng.normal(0, 0.1, (d_state,)).astype(np.float32)

def mamba_selective_step(h, x_t, A_bar):
    B_t = np.tanh(W_B * x_t)
    C_t = np.tanh(W_C * x_t)
    h_new = A_bar * h + B_t * x_t
    y_t = float(C_t @ h_new)
    return h_new, y_t

h = np.zeros(d_state, dtype=np.float32)
y_selective = []
for x_t in x_seq:
    h, y_t = mamba_selective_step(h, x_t, A_bar)
    y_selective.append(y_t)

print("  First 8 selective outputs: " + " ".join("{:.3f}".format(v) for v in y_selective[:8]))

# Memory comparison at different sequence lengths
print("\nMemory comparison: SSM state vs Attention KV cache")
print("{:>12s}  {:>14s}  {:>14s}  {:>10s}".format("Seq len", "SSM state (MB)", "Attn KV (MB)", "Ratio"))
for seq_len in [1024, 8192, 65536, 1048576]:
    ssm_b = ssm_scan_memory(seq_len, d_state=64, d_model=4096, dtype_b=2)
    attn_b = attention_kv_memory(seq_len, n_heads=32, d_head=128, dtype_b=2)
    ssm_mb = ssm_b / 1e6
    attn_mb = attn_b / 1e6
    ratio = attn_mb / ssm_mb if ssm_mb > 0 else float('inf')
    print("{:>12,}  {:>14.2f}  {:>14.2f}  {:>10.1f}x".format(seq_len, ssm_mb, attn_mb, ratio))

# Inference comparison table
print("\nInference cost scaling (single layer, per new token):")
print("{:>14s}  {:>16s}  {:>18s}".format("Architecture", "Compute/token", "Memory/token grows"))
print("{:>14s}  {:>16s}  {:>18s}".format("Attention", "O(N * d)", "Yes (O(N))"))
print("{:>14s}  {:>16s}  {:>18s}".format("SSM/Mamba", "O(d * d_state)", "No (O(1))"))
print("{:>14s}  {:>16s}  {:>18s}".format("Linear Attn", "O(d^2)", "No (O(1))"))
```

### Papers
- Gu et al., "Efficiently Modeling Long Sequences with Structured State Spaces" (S4, 2021)
- Gu & Dao, "Mamba: Linear-Time Sequence Modeling with Selective State Spaces" (2023)
- Lieber et al., "Jamba: A Hybrid Transformer-Mamba Language Model" (2024)
- Dao & Gu, "Transformers are SSMs: Generalized Models and Efficient Algorithms Through Structured State Space Duality" (Mamba-2, 2024)

### Study Materials
- Gu's annotated S4 code (srush.github.io)
- Albert Gu's PhD thesis on structured SSMs
- "The Annotated Mamba" blog post

### Common Misconceptions
- "Mamba is purely recurrent at training time" -- Mamba uses a parallel scan (associative scan) during training for efficiency; recurrence is only used at inference.
- "SSMs can't do in-context learning" -- they can, but are weaker than Transformers at tasks requiring direct token-to-token retrieval (associative recall).
- "Linear complexity means twice as fast for every doubling of context" -- SSMs win at very long contexts (>100k tokens); for typical 2-8k tokens, Transformers with FlashAttention are competitive.

### Read Next
- 7.3 KV Cache (the bottleneck SSMs bypass)
- 7.4 Attention Kernels / FlashAttention (the efficient attention SSMs compete with)
- 4.8 Architecture families (the architecture SSMs aim to replace)
