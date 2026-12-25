# Part 0 -- Prerequisites & Tooling

> **[OWNED]** -- the environment and tooling layer beneath everything else. Most experienced readers already have this; it is here so the map has no blind spots and beginners have a starting point. Tool facts verified as of mid-2026; the L5 code is numpy-only and from-scratch (the verifier has no torch/einops), which matches the Atlas "no black boxes" style.


---

## 0.1 Python for ML

### L1 -- 5-Minute Intuition

Pure Python is slow for numbers. Every `a + b` on two python floats goes through the interpreter: box the values, look up the `__add__` method, dispatch, unbox, rebox the result. Do that a million times in a loop and you pay a million rounds of interpreter overhead. NumPy is the answer the entire ML stack is built on -- it stores numbers in a flat, typed C buffer and runs the loop in compiled C, so one array expression does the work of a million python iterations at native speed.

The one big idea: stop thinking in scalars and loops, start thinking in arrays and shapes. You describe *what* to compute over a whole block of memory (`A - B`, `X @ W`, `x.sum(axis=0)`) and NumPy decides *how* to walk that memory fast. Three ideas make this work and they propagate into every framework above NumPy. **Vectorization** -- express element-wise work as one array op so the loop happens in C, not python. **Broadcasting** -- a set of rules that lets a `(3,1)` and a `(1,4)` array combine into `(3,4)` without you writing nested loops or copying data. **Memory layout** -- an array is just a contiguous buffer plus metadata (shape, strides, dtype), which is why a transpose or a slice is usually a free *view* over the same bytes, not a copy. Learn these once in NumPy and you have the mental model for PyTorch tensors, JAX arrays, and pandas columns -- they all inherit it.

### L2 -- Engineer's Model

**ndarray**: the core object. It is a thin python wrapper around three things -- a pointer to a flat C buffer of raw bytes, a `dtype` (how to interpret each element: `float64`, `int32`, etc.), and a `shape` + `strides` pair (how to index into the buffer). The data is not a python list of python objects; it is a packed array of machine numbers. That packing is the whole point.

**Vectorization**: replace explicit python `for` loops over elements with whole-array operations. `c = a + b` adds two million-element arrays with one bytecode call that drops into a compiled C loop. The win is not magic SIMD (though you often get that too) -- it is eliminating a million trips through the python interpreter, each of which is dozens of nanoseconds of pure overhead. Rule of thumb: if you wrote a python loop whose body is arithmetic on array elements, you wrote it wrong. Find the array expression instead.

**Broadcasting**: how NumPy combines arrays of different but compatible shapes without copying. Instead of forcing you to manually tile a `(3,1)` column into a `(3,4)` block to add a `(1,4)` row, NumPy *pretends* the size-1 axes are stretched, walking them with a stride of 0. No memory is allocated for the stretch. This is what lets you subtract a per-feature mean `(1, D)` from a data matrix `(N, D)` in one line.

**View vs copy**: a *view* is a new ndarray object that points at the *same* buffer with different shape/strides metadata. A *copy* allocates fresh bytes. Slices (`a[2:5]`), transposes (`a.T`), and reshapes that preserve contiguity return views -- they are O(1) and share memory, so mutating the view mutates the parent. Fancy indexing (`a[[0,2,4]]`), most `reshape` calls that cross a non-contiguous layout, and any arithmetic return copies. Knowing which you have is the difference between a silent aliasing bug and a needless gigabyte allocation.

**Contiguity and order**: a 2-D array can be **C-contiguous** (row-major: the last axis is the fastest-varying in memory, elements of a row are adjacent) or **F-contiguous** (column-major: the first axis is fastest, Fortran/MATLAB convention). NumPy defaults to C order. `.flags` tells you which you have; `.strides` tells you the byte step to move one element along each axis. A transpose does not move a single byte -- it just swaps the shape and the strides, flipping a C-contiguous array into an F-contiguous view of the same bytes.

**dtype**: every element has the same fixed-width type. This is why the buffer can be flat and the C loop can be tight. It also means silent surprises: `int8` overflows, `float32` vs `float64` changes both precision and memory by 2x. Pick dtype deliberately -- it is half your memory budget.

### L3 -- Full Math

An ndarray of rank `n` is a buffer `B` (a flat sequence of bytes) plus a `dtype` of itemsize `s` bytes, a `shape` tuple, and a `strides` tuple. The element at index `(i_0, ..., i_{n-1})` lives at byte offset:

```
offset(i_0, ..., i_{n-1}) = base + sum_k ( i_k * strides[k] )

C-contiguous (row-major) strides for shape (d_0, ..., d_{n-1}):
    strides[k] = s * product( d_j for j > k )
    e.g. shape (3, 4) float64 (s = 8): strides = (32, 8)

F-contiguous (column-major):
    strides[k] = s * product( d_j for j < k )
    e.g. shape (3, 4) float64 (s = 8): strides = (8, 24)

transpose: swap shape and strides, touch zero bytes.
    A.shape   = (3, 4),  A.strides   = (32, 8)   # C order
    A.T.shape = (4, 3),  A.T.strides = (8, 32)   # now F order, same buffer
```

Broadcasting rule (applied right-to-left, trailing dimensions first). Compare the two shapes axis by axis from the end:

```
two axes are compatible iff  ( d_a == d_b )  OR  ( d_a == 1 )  OR  ( d_b == 1 )
the missing leading axes of the shorter shape are treated as 1
the output axis size is  max(d_a, d_b)
a size-1 axis is stretched by setting its stride to 0 (no copy)

(N, D) with (D,)    -> (1, D) -> (N, D)        OK
(3, 1) with (1, 4)  -> (3, 4)                  OK   outer-product shape
(N, D) with (N,)    -> trailing D vs N         FAIL unless D == N
```

Cost model for the L5 distance demo. Pairwise squared distances between an `(N, D)` set and an `(M, D)` set. The naive double loop runs `N * M` python iterations, each doing `D` scalar subtractions, squares, and a sum -- and each of those `N * M` iterations crosses the interpreter boundary. The vectorized form materializes one `(N, M, D)` broadcast difference (or uses the `||a||^2 - 2 a.b + ||b||^2` identity to avoid the 3-D temp) and runs the same arithmetic in a single C loop, paying interpreter overhead exactly once. Same FLOPs, but the python-iteration count drops from `N * M` to `1`.

```
squared distance identity (avoids the (N, M, D) temporary):
    D2[i, j] = ||a_i||^2 - 2 (a_i . b_j) + ||b_j||^2
             = sq_norm_a[:, None] - 2 * (A @ B.T) + sq_norm_b[None, :]
```

### L4 -- Research & History

- **1995 -- Numeric** (Jim Hugunin): the first array package for python, the ancestor of everything here. Established the ndarray-as-buffer idea.
- **2001 -- numarray** (STScI): a competing rewrite aimed at large astronomy datasets. The community split between Numeric and numarray was painful and motivated unification.
- **2005 -- NumPy 1.0 era** (Travis Oliphant): merged the best of Numeric and numarray into a single library, `numpy`. This is the substrate the modern stack stands on -- strides, broadcasting, and the C API all stabilized here.
- **2006 onward -- the stack compounds**: SciPy (algorithms on ndarrays), then pandas (2008, Wes McKinney -- labeled columns backed by NumPy), then scikit-learn (2007-2010 -- ML estimators consuming ndarrays). The shared array interface is what let these interoperate.
- **2011 -- "The NumPy Array" paper** (van der Walt, Colbert, Varoquaux): the canonical citation describing the array as a structure for efficient numerical computation.
- **2015 -- the `@` operator** (PEP 465): python gained a dedicated matrix-multiply operator, added because NumPy users needed `A @ B` to read like math instead of `A.dot(B)`.
- **2020 -- "Array programming with NumPy"** (Harris et al., *Nature*): the formal review paper, marking NumPy as foundational scientific infrastructure.
- **2020 -- the array API standard** (Consortium for Python Data API Standards): a common spec so NumPy, CuPy, PyTorch, and JAX expose the same surface. PyTorch tensors and JAX arrays deliberately mirror the NumPy API -- broadcasting rules, axis semantics, and view/copy behavior are inherited almost verbatim.
- **2024 -- NumPy 2.0 line** (released June 2024): the major version that cleaned up the type system and the C API; as of mid-2026 NumPy 2.x is the current series. A few names changed (notably `np.trapz` became `np.trapezoid`), and scalar extraction via `.item()` is the safe idiom across the 1.x/2.x boundary.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

print("=" * 60)
print("DEMO 1: vectorization -- pairwise squared distances")
print("=" * 60)

N, M, D = 50, 40, 8
A = rng.standard_normal((N, D))
B = rng.standard_normal((M, D))

# (1) explicit python loops: N*M iterations through the interpreter
D2_loops = np.empty((N, M))
py_iters = 0
for i in range(N):
    for j in range(M):
        diff = A[i] - B[j]          # one vectorized inner op of length D
        D2_loops[i, j] = float(np.dot(diff, diff))
        py_iters += 1

# (2) vectorized via the ||a||^2 - 2 a.b + ||b||^2 identity: ONE expression
sq_a = np.einsum("nd,nd->n", A, A)  # (N,)
sq_b = np.einsum("md,md->m", B, B)  # (M,)
D2_vec = sq_a[:, None] - 2.0 * (A @ B.T) + sq_b[None, :]

max_abs_err = float(np.max(np.abs(D2_loops - D2_vec)))
assert np.allclose(D2_loops, D2_vec), "results disagree"
print("results identical (max abs err = {:.2e})".format(max_abs_err))
print("python-loop iterations : {}  (N*M = {}*{})".format(py_iters, N, M))
print("vectorized expressions : 1")
print("interpreter-trip reduction : {}x".format(py_iters))

print()
print("=" * 60)
print("DEMO 2: broadcasting rules (trailing-dimension alignment)")
print("=" * 60)

pairs = [
    ((50, 8), (8,)),     # (N,D) + (D,)   -> (50, 8)
    ((3, 1), (1, 4)),    # column + row   -> (3, 4)  outer shape
    ((6, 1, 5), (4, 5)), # (6,1,5)+(4,5)  -> (6, 4, 5)
    ((50, 8), (50,)),    # (N,D) + (N,)   -> FAILS (8 vs 50)
]
for sa, sb in pairs:
    xa = np.ones(sa)
    xb = np.ones(sb)
    try:
        out = xa + xb
        print("OK    {!s:>14} + {!s:<10} -> {}".format(sa, sb, out.shape))
    except ValueError:
        print("FAIL  {!s:>14} + {!s:<10} -> incompatible (trailing axes clash)".format(sa, sb))

print()
print("=" * 60)
print("DEMO 3: memory layout -- strides, views, copies, aliasing")
print("=" * 60)

X = np.arange(12, dtype=np.float64).reshape(3, 4)   # C-contiguous by default
print("X shape={}  dtype={}  itemsize={}".format(X.shape, X.dtype, X.itemsize))
print("X strides (bytes) = {}".format(X.strides))
print("X C_CONTIGUOUS={}  F_CONTIGUOUS={}".format(
    X.flags["C_CONTIGUOUS"], X.flags["F_CONTIGUOUS"]))

Xt = X.T                                            # transpose = view, zero copy
print("X.T strides = {}  (axes swapped, same buffer)".format(Xt.strides))
print("X.T is a view sharing X's buffer : {}".format(np.shares_memory(Xt, X)))
print("X.T C_CONTIGUOUS={}  F_CONTIGUOUS={}".format(
    Xt.flags["C_CONTIGUOUS"], Xt.flags["F_CONTIGUOUS"]))

# reshape that respects C order -> view; reshape on the transpose -> forced copy
r_view = X.reshape(12)
print("X.reshape(12) shares buffer (view) : {}".format(np.shares_memory(r_view, X)))
r_copy = Xt.reshape(12)
print("X.T.reshape(12) shares buffer      : {}  (non-contiguous -> copy)".format(
    np.shares_memory(r_copy, X)))

# a slice is a view: mutating it writes through to the parent
row_view = X[1]                                     # second row, a view
print("before: X[1, 0] = {}".format(float(X[1, 0])))
row_view[0] = -99.0
print("after mutating view: X[1, 0] = {}  (parent changed via alias)".format(
    float(X[1, 0])))

# verify a real copy does NOT alias
indep = X[1].copy()
indep[1] = 123.0
print("mutating .copy() leaves parent intact: X[1, 1] = {}".format(float(X[1, 1])))
```

### Papers
- van der Walt, Colbert, Varoquaux, "The NumPy Array: A Structure for Efficient Numerical Computation" (2011)
- Harris et al., "Array programming with NumPy" (*Nature*, 2020)
- PEP 465, "A dedicated infix operator for matrix multiplication" (2015)
- McKinney, "Data Structures for Statistical Computing in Python" (pandas, 2010)

### Study Materials
- NumPy official documentation -- "NumPy fundamentals" and "Broadcasting" guides (numpy.org/doc)
- NumPy "Internals" reference on ndarray memory layout, strides, and views (numpy.org/doc)
- "From Python to NumPy" by Nicolas Rougier (free online book on vectorization patterns)
- The array API standard reference (data-apis.org/array-api), to see what PyTorch and JAX inherit

### Common Misconceptions
- "Slicing copies the data." -- A basic slice like `a[2:5]` returns a *view* over the same buffer. Mutating it mutates the parent. Use `.copy()` when you need independence.
- "Transpose rearranges the array in memory." -- `a.T` is a free metadata change: it swaps shape and strides and touches zero bytes. The bytes only move if you later force a copy (e.g. `np.ascontiguousarray` or a reshape that crosses the layout).
- "Broadcasting allocates the stretched array." -- The size-1 axes are walked with a stride of 0; no memory is allocated for the broadcast itself. The output of the *operation* is allocated, but the operands are not tiled.

### Read Next
- 0.2 Tensors and Autograd (PyTorch tensors are NumPy arrays plus a device and a gradient tape -- same shape/stride mental model)
- 1.1 Linear Algebra (the matrix operations vectorization is built to express)
- 0.6 Environment & hardware (where contiguity and dtype choices become a throughput and memory budget)

---

## 0.2 PyTorch Fundamentals

**Tags:** `[CANON]` `[TOOLING]`
**Prerequisites:** [[0.1 Python for AI]], [[1.1 Linear Algebra]], [[1.2 Calculus]]
**Builds toward:** [[3.1 The Neuron & the MLP]], [[3.3 Backpropagation]], [[3.7 Training Mechanics]]

---

### L1 -- 5-Minute Intuition

PyTorch is the workbench almost every modern deep learning model is built on. As of mid-2026 it is the dominant framework -- the thing the research papers ship code in, the thing the labs train frontier models with, the thing you will be expected to read and write fluently. If you only ever learn one DL framework, learn this one.

The one big idea: PyTorch gives you a `Tensor`, which is just a multi-dimensional array (like a numpy array) with two superpowers bolted on. First, it can live on a GPU, so the same matrix multiply that crawls on your CPU runs hundreds of times faster on parallel hardware. Second, and this is the magic, it remembers every operation you do to it. Multiply two tensors, add a third, square the result -- PyTorch quietly records that chain. Then you call `.backward()` and it walks the chain in reverse, handing you the gradient of your final number with respect to every tensor that fed into it. That is automatic differentiation, and it is the entire reason training a 100-billion-parameter model is even possible: you never compute a single derivative by hand.

Everything else PyTorch gives you is convenience built on top of those two ideas. `nn.Module` is a tidy box that holds your learnable tensors (the weights). An optimizer like SGD or Adam reads the gradients PyTorch computed and nudges the weights to make the loss smaller. A `DataLoader` chops your dataset into batches and feeds them in. Mixed precision lets you do the math in half-size numbers to go faster and use less memory. But strip all of that away and the heart of PyTorch is one sentence: a tensor that records what you did to it, so the gradient comes back for free.

### L2 -- Engineer's Model

The working model is five moving parts that fit together into a training loop. Learn the parts, then learn how they chain.

**Tensor**: the universal data container. An n-dimensional array of numbers with a dtype (float32 by default, also fp16/bf16/int) and a device (CPU or a specific GPU). It behaves like numpy -- broadcasting, slicing, matmul with `@` -- but adds the two extras: GPU residency and gradient tracking. Set `x.requires_grad_(True)` (or it inherits the flag from any parent that has it) and PyTorch starts taping operations on `x`.

**Autograd**: the tape. Every op on a requires-grad tensor appends a node to a dynamic computation graph, recording the inputs and a recipe for the local derivative. The graph is built on the fly during the forward pass (this is "define-by-run" -- the graph is whatever your Python actually executed, so loops and `if`s just work). Call `loss.backward()` on a scalar and autograd does reverse-mode differentiation: it walks the graph from the loss back to the leaves, multiplying local derivatives via the chain rule, and deposits the result in each leaf's `.grad`. After that the graph is freed.

**nn.Module**: the parameter container. Subclass it, register tensors as `nn.Parameter` (these are leaves with `requires_grad=True`), and implement `forward()`. The module tracks all its parameters so you can hand them to an optimizer in one call (`model.parameters()`), move them all to GPU at once (`model.to("cuda")`), and flip train/eval mode for things like dropout. Layers like `nn.Linear`, `nn.Conv2d`, `nn.LayerNorm` are just pre-built Modules.

**Optimizer**: the updater. You construct it with the parameter list and a learning rate: `opt = torch.optim.Adam(model.parameters(), lr=1e-3)`. It does nothing on its own. In the loop you call `opt.zero_grad()` to clear last step's gradients (PyTorch *accumulates* into `.grad`, it does not overwrite -- forget this and your gradients pile up and explode), then after `backward()` you call `opt.step()` to apply the update rule to every parameter using its `.grad`. SGD subtracts `lr * grad`. Adam keeps running averages of the gradient and its square to adapt the step size per parameter.

**Dataset and DataLoader**: the feeder. A `Dataset` answers two questions -- how many items (`__len__`) and give me item i (`__getitem__`). A `DataLoader` wraps it and handles batching, shuffling, and parallel loading with worker processes, yielding ready-to-train mini-batches.

The canonical loop wires all five together:

```
for epoch in range(num_epochs):
    for batch_x, batch_y in dataloader:      # DataLoader feeds batches
        batch_x = batch_x.to(device)         # move data onto the GPU
        batch_y = batch_y.to(device)
        pred = model(batch_x)                # forward: builds the autograd tape
        loss = loss_fn(pred, batch_y)        # a single scalar
        opt.zero_grad()                      # clear old gradients
        loss.backward()                      # reverse-mode autodiff fills .grad
        opt.step()                           # optimizer nudges the weights
```

**Device and GPU placement**: tensors and modules sit on a device. Ops require all operands on the *same* device -- mixing a CPU tensor and a CUDA tensor throws. The discipline is: pick `device = "cuda" if torch.cuda.is_available() else "cpu"`, send the model there once, and send each batch there inside the loop. `.to(device)` returns a moved copy for tensors and moves in place for modules.

**Mixed precision (AMP)**: the speed-and-memory lever. Default training is fp32 (4 bytes per number). Doing the heavy matmuls in fp16 or bf16 (2 bytes) roughly halves memory and runs much faster on tensor-core GPUs, but fp16 has a tiny dynamic range and tiny gradients underflow to zero. `torch.amp.autocast` runs the forward pass in the low-precision type while keeping a master fp32 copy of the weights and doing the accumulation in fp32; with fp16 you also wrap the loss in a `GradScaler` that multiplies it up before backward and divides back after, to keep small gradients representable. bf16 has fp32's exponent range so it usually needs no scaler.

### L3 -- Full Math

The mathematical core of PyTorch is reverse-mode automatic differentiation. Everything below is the precise mechanics of how `.backward()` turns a recorded graph into gradients.

A neural network forward pass is a composition of primitive functions. Write the computation as a directed acyclic graph where each node `v_i` is produced by an op from its parent nodes. The final node is a scalar loss `L`. We want `dL/dv_i` for every node, especially the leaf parameters.

```
forward:   v_i = f_i(parents(v_i))          for i = 1..n,  v_n = L
goal:      g_i = dL/dv_i                     for every node i
```

The chain rule gives the recurrence. The gradient flowing into a node is the sum, over every child that consumed it, of the child's gradient times the local partial derivative of the child with respect to this node:

```
g_n = dL/dL = 1                              (seed at the output)
g_i = sum over children c of  g_c * (dv_c / dv_i)
```

That `dv_c / dv_i` is the *local Jacobian* of the op that produced child c. Reverse mode never forms full Jacobians; it computes Jacobian-vector products. For a vector-valued op y = f(x), the backward step takes the upstream gradient `g_y = dL/dy` and returns `g_x = J_f^T @ g_y`, where `J_f` is the Jacobian dy/dx. This is the *vector-Jacobian product* (VJP), and it is what each op's backward closure implements.

Concrete local rules (the ones the L5 engine implements):

```
add:    z = a + b           ->  dz/da = 1,        dz/db = 1
                                g_a += g_z,        g_b += g_z
mul:    z = a * b           ->  dz/da = b,        dz/db = a
                                g_a += b * g_z,    g_b += a * g_z
matmul: Z = A @ B           ->  g_A += g_Z @ B^T,  g_B += A^T @ g_Z
mse:    L = mean((p - y)^2) ->  g_p = (2 / N) * (p - y)
```

Note `g_a += ...` rather than `g_a = ...`. A node reused by k children receives k contributions, and they must be summed -- this is multivariate chain rule, and it is why PyTorch *accumulates* into `.grad` and why you must `zero_grad()` each step.

**Topological ordering.** To compute `g_i` correctly you must have already accumulated the gradients from *all* of node i's children before you process node i. So you process nodes in reverse topological order: a topological sort of the forward graph, then walk it backwards. The L5 engine does exactly this -- a depth-first post-order traversal builds the topo list, and `backward()` iterates it in reverse calling each node's local closure.

**Complexity.** This is the punchline that makes deep learning feasible. For a function with one scalar output and m parameters, reverse mode computes *all* m partial derivatives in a single backward pass whose cost is a small constant multiple (about 1x to 3x) of one forward pass -- independent of m. Forward-mode autodiff or finite differences would cost O(m) forward passes, one per parameter. For m in the billions, reverse mode is the only option. The price is memory: every intermediate value needed by a backward rule must be kept alive from forward until backward, so activation memory scales with the depth and width of the graph. Gradient checkpointing trades compute for this memory by recomputing activations on the backward pass instead of storing them.

**Optimizer update rules.** Once `.grad` holds `g = dL/d(theta)` for each parameter theta:

```
SGD (with momentum mu):
    b_t   = mu * b_{t-1} + g_t
    theta = theta - lr * b_t

Adam (lr alpha, betas b1 b2, epsilon eps), step t:
    m_t      = b1 * m_{t-1} + (1 - b1) * g_t          (1st moment)
    v_t      = b2 * v_{t-1} + (1 - b2) * g_t^2        (2nd moment)
    m_hat    = m_t / (1 - b1^t)                       (bias correction)
    v_hat    = v_t / (1 - b2^t)
    theta    = theta - alpha * m_hat / (sqrt(v_hat) + eps)
```

AdamW differs from Adam by decoupling weight decay: it subtracts `alpha * wd * theta` directly rather than folding decay into the gradient, which is why it is the default for training transformers.

### L4 -- Research & History

- **2002 -- Torch (Collobert, Bengio, Mariethoz).** The original Torch, a modular machine learning library written in C++ (the Lua front end came later, with Torch7 around 2011). It established the tensor-plus-neural-net-modules design that PyTorch would later inherit and bring to Python.
- **2015 -- Autograd (Maclaurin, Duvenaud, Adams).** A pure-Python/numpy library that differentiated native numpy code by recording a tape of operations. It is the direct conceptual ancestor of PyTorch's define-by-run autograd, and the L5 engine in this node is a miniature of exactly this idea.
- **Jan 2017 -- PyTorch 0.1 (Paszke, Chintala et al., Facebook AI Research).** The first public release. Its bet was define-by-run: build the graph dynamically as Python executes, instead of TensorFlow 1.x's define-then-run static graphs. This made models with data-dependent control flow trivial to write and debug, and the research community switched fast.
- **Dec 2018 -- PyTorch 1.0.** Merged with Caffe2 and added TorchScript, a path to capture a model as a static graph for production deployment -- closing the research-to-production gap that had favored TensorFlow.
- **2019 -- "PyTorch: An Imperative Style, High-Performance Deep Learning Library" (Paszke et al., NeurIPS 2019).** The canonical paper. It argues that an imperative, Pythonic API need not sacrifice speed, and documents the autograd and execution engine.
- **2019 onward -- native AMP / `torch.cuda.amp`.** Automatic mixed precision lands as a first-class feature, formalizing the fp16-compute / fp32-master-weights / loss-scaling recipe (building on NVIDIA's Apex). bf16 support follows as Ampere-class and later GPUs make it cheap.
- **Mar 2023 -- PyTorch 2.0 and `torch.compile`.** The flagship 2.x feature: a just-in-time compiler (TorchDynamo graph capture + TorchInductor fusion/codegen) that speeds up eager models with a one-line wrapper, while keeping the define-by-run programming model. This was the biggest architectural shift since 1.0.
- **Oct 2024 -- FlexAttention (PyTorch 2.5).** A programmable attention API that lets you express many attention variants (causal, sliding-window, ALiBi, custom masks) and have them fused into efficient kernels, instead of hand-writing a CUDA kernel per variant.
- **2024-2025 -- ExecuTorch.** The official on-device / edge runtime for running PyTorch models on phones, microcontrollers, and embedded hardware, reaching stable releases in this window.
- **As of mid-2026 -- the 2.x line is current at PyTorch 2.11** (released March 2026; 2.10 in January 2026, 2.9 in October 2025). The framework is the default substrate for training and research across the major labs. Verify the exact current version at github.com/pytorch/pytorch/releases.

### L5 -- Runnable Python

```python
import numpy as np

# A tiny reverse-mode autograd engine in pure numpy -- the heart of PyTorch
# rebuilt from scratch. A Value wraps a scalar, stores its gradient, and keeps
# a local backward closure recording how to push gradient to its parents. We
# then fit a 1-feature linear regression y = w*x + b by manual SGD, watching
# the loss fall and (w, b) approach the true parameters. No torch, just numpy.

rng = np.random.default_rng(42)


class Value:
    """A scalar node on a dynamic computation graph (PyTorch's Tensor, shrunk)."""

    def __init__(self, data, parents=()):
        self.data = float(data)
        self.grad = 0.0
        self._parents = parents          # the Values this one was built from
        self._backward = lambda: None    # local VJP: push grad to parents

    def __add__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data + other.data, (self, other))

        def _backward():
            # d(out)/d(self) = 1, d(out)/d(other) = 1  -> accumulate
            self.grad += out.grad
            other.grad += out.grad
        out._backward = _backward
        return out

    def __mul__(self, other):
        other = other if isinstance(other, Value) else Value(other)
        out = Value(self.data * other.data, (self, other))

        def _backward():
            # d(out)/d(self) = other, d(out)/d(other) = self
            self.grad += other.data * out.grad
            other.grad += self.data * out.grad
        out._backward = _backward
        return out

    def __pow__(self, p):
        out = Value(self.data ** p, (self,))

        def _backward():
            self.grad += (p * self.data ** (p - 1)) * out.grad
        out._backward = _backward
        return out

    def __neg__(self):
        return self * -1.0

    def __sub__(self, other):
        return self + (-other if isinstance(other, Value) else Value(-other))

    def __radd__(self, other):
        return self + other

    def backward(self):
        # Build reverse-topological order via post-order DFS, then replay it.
        topo, seen = [], set()

        def build(v):
            if id(v) not in seen:
                seen.add(id(v))
                for parent in v._parents:
                    build(parent)
                topo.append(v)
        build(self)
        self.grad = 1.0                  # seed: dL/dL = 1
        for v in reversed(topo):
            v._backward()


# --- Synthetic data: a noisy line with known true parameters ----------------
TRUE_W, TRUE_B = 2.0, -1.0
N = 64
xs = rng.uniform(-3.0, 3.0, size=N)
ys = TRUE_W * xs + TRUE_B + rng.normal(0.0, 0.1, size=N)

# --- Learnable parameters (leaf nodes), deliberately wrong to start ---------
w = Value(0.0)
b = Value(0.0)
lr = 0.05

print("fitting y = w*x + b  (true w=%.2f, b=%.2f) via scratch autograd + SGD"
      % (TRUE_W, TRUE_B))
print("%5s %12s %10s %10s" % ("step", "mse_loss", "w", "b"))

for step in range(41):
    # Forward pass: build the autograd graph for mean squared error.
    loss = Value(0.0)
    for xi, yi in zip(xs, ys):
        pred = w * xi + b                 # w*x + b, tape recorded
        diff = pred - yi
        loss = loss + diff * diff         # sum of squared errors
    loss = loss * (1.0 / N)               # mean

    # Backward pass: zero grads, then reverse-mode autodiff fills them.
    w.grad = 0.0
    b.grad = 0.0
    loss.backward()

    # SGD step: nudge each parameter down its gradient.
    w.data -= lr * w.grad
    b.data -= lr * b.grad

    if step % 5 == 0:
        print("%5d %12.6f %10.5f %10.5f"
              % (step, loss.data, w.data, b.data))

print()
print("learned w=%.4f b=%.4f   (target w=%.2f b=%.2f)"
      % (w.data, b.data, TRUE_W, TRUE_B))
print("final grad on w=%.2e (near zero => converged to a minimum)" % w.grad)
```

### Papers
- Paszke et al. (Facebook AI Research) -- *PyTorch: An Imperative Style, High-Performance Deep Learning Library* (2019), NeurIPS -- the canonical PyTorch paper.
- Maclaurin, Duvenaud, Adams -- *Autograd: Effortless Gradients in Numpy* (2015), ICML AutoML workshop -- the define-by-run numpy autodiff that PyTorch's tape descends from.
- Baydin, Pearlmutter, Radul, Siskind -- *Automatic Differentiation in Machine Learning: a Survey* (2018), JMLR -- the reference for reverse-mode vs forward-mode autodiff.
- Kingma & Ba -- *Adam: A Method for Stochastic Optimization* (2015), ICLR, arXiv:1412.6980 -- the Adam optimizer.
- Loshchilov & Hutter -- *Decoupled Weight Decay Regularization* (2019), ICLR, arXiv:1711.05101 -- AdamW, the transformer-training default.

### Study Materials
- **Official tutorials** -- pytorch.org/tutorials -- start with "Learn the Basics" and "A Gentle Introduction to torch.autograd"; the canonical, maintained entry point.
- **Release notes** -- github.com/pytorch/pytorch/releases -- the source of truth for what each version (2.9, 2.10, 2.11) actually changed; check here before quoting a version-specific feature.
- **micrograd (Andrej Karpathy)** -- github.com/karpathy/micrograd -- a ~150-line scalar autograd engine; the L5 code in this node is the same idea, and his "building micrograd" video walks every line.
- **AMP recipe** -- pytorch.org/docs/stable/amp.html and the "Automatic Mixed Precision" tutorial -- the fp16/bf16 + GradScaler workflow in practice.
- **torch.compile guide** -- pytorch.org/docs (the "torch.compile" tutorial) -- how graph capture and fusion speed up eager models with one line.

### Common Misconceptions
- **"Gradients are computed fresh each step, so I do not need to clear them."** Wrong, and it is the single most common PyTorch bug. `.grad` *accumulates* -- each `backward()` adds to whatever is already there. That is deliberate (it lets you sum gradients across micro-batches), but it means you must call `opt.zero_grad()` every step or your gradient is the running sum of all past steps and training blows up.
- **"A tensor is just a numpy array with a GPU flag."** The GPU is half of it; the load-bearing half is the autograd tape. A requires-grad tensor silently records every op into a graph so `.backward()` can replay it. A plain numpy array has no memory of how it was made -- which is exactly why differentiating numpy code by hand is painful and the L5 engine has to rebuild that tape from scratch.
- **"fp16 mixed precision just means I cast everything to half and go faster."** No -- pure fp16 training diverges because fp16's dynamic range is too small and small gradients underflow to zero. AMP keeps an fp32 master copy of the weights, runs only the safe ops in low precision, and (for fp16) scales the loss up before backward and down after so gradients stay representable. bf16 has fp32's exponent range so it skips the scaler, but it still keeps fp32 master weights.

### Read Next
- **3.3 Backpropagation** -- the L5 engine here is backprop in miniature; that node covers the layer-by-layer matrix form and the error-signal recurrence in full.
- **3.7 Training Mechanics** -- the optimizer/learning-rate/batching machinery that wraps the bare training loop shown in L2.
- **0.1 Python for ML** -- the broadcasting and vectorization model that PyTorch tensors inherit wholesale; master it first.
- **7.4 Attention kernels** -- where FlexAttention and the fused-kernel story (touched on in L4) get unpacked for transformers.

---

## 0.3 Tensor Manipulation

> Model code is 10% math and 90% moving numbers into the right shape. Every transformer forward pass is a relentless sequence of reshapes, transposes, broadcasts, and gathers -- and if you can't read those operations fluently, you can't read model code at all. This node is the daily vocabulary: einops-style rearrange/reduce/repeat, the broadcasting rules that let a bias vector add to a whole batch, and the fancy-indexing tricks (boolean masks, gather, take_along_axis) that select and reorder data without a single Python loop. The L5 reimplements the einops core in pure numpy so you see there is no magic underneath -- just reshape and transpose.

### L1 -- 5-Minute Intuition

A tensor is just an n-dimensional grid of numbers, and almost everything a neural network does between the matrix multiplies is *rearranging that grid*. Splitting a batch of images into patches, slicing an attention tensor into multiple heads, collapsing a sequence down to one pooled vector -- none of that is "math" in the calculus sense. It's bookkeeping. You are taking the same numbers and presenting them to the next operation in a different shape.

The big idea: **the numbers don't change, only the addressing does.** A grid of 24 numbers can be seen as 2 rows of 12, or 4 rows of 6, or a 2x3x4 box -- same 24 numbers, different labels on the axes. Reshaping is relabeling. Transposing is swapping which axis you walk first. Once you internalize that, scary-looking lines like `x.reshape(B, H, T, d).transpose(1, 2)` stop being scary -- they're just "regroup these numbers so the attention code can find the heads."

Three families of moves cover almost all of it. **Rearrange** moves and regroups axes without touching values (split a dimension, merge two, swap their order). **Reduce** collapses an axis by summing or averaging it away (mean-pool, max-pool). **Repeat/broadcast** stretches a small tensor over a big one so a length-512 bias can add to a whole batch without you writing the copy loop. The einops library gave these moves readable, named-axis syntax -- you write `rearrange(x, 'b (h w) c -> b h w c', h=14)` instead of a cryptic chain of reshape and transpose calls -- but under the hood it compiles to exactly those primitive ops.

One-sentence takeaway: **tensor manipulation is the art of changing the shape and ordering of an array without changing the numbers, and it is the literal day-to-day language of model code.**

### L2 -- Engineer's Model

The mental model is: an array is a flat block of memory plus a *shape* and a set of *strides* that tell you how to walk it. Most operations are cheap because they only rewrite the shape/stride metadata, not the data.

**Shape**: the tuple of axis lengths, e.g. `(32, 196, 768)` for batch=32, 196 patches, 768 channels. Memorize the convention of whatever framework you're in; bugs live in the gap between the shape you think you have and the shape you actually have. Print shapes constantly.

**Reshape**: reinterpret the same buffer with new axis lengths. Legal only if the total element count matches (`32*196*768` stays constant). It is (usually) free -- no copy -- because the bytes are untouched; only the shape metadata changes. The mental check: read the elements in row-major (C) order, then re-chunk them into the new shape.

**Transpose / permute**: swap the order of axes. This *does* change which element is "next" in logical order, so it changes strides; a later reshape may then force a copy (this is the classic "reshape after transpose needs `.contiguous()`" trap in PyTorch).

**Broadcasting**: the rule that lets a `(768,)` bias add to a `(32, 196, 768)` activation. Align shapes from the *right*; an axis is compatible if the lengths are equal or one of them is 1; a length-1 (or missing) axis is virtually stretched to match. No memory is copied -- the small tensor is *read* repeatedly. This is why you add a bias with `x + b`, not a loop.

**Rearrange (einops)**: named-axis notation for "move/split/merge axes." `'b (h w) c -> b h w c'` says "the second axis is actually h*w; unpack it into separate h and w axes." It reads like an equation and is self-documenting -- the single biggest readability upgrade in modern model code. It compiles to reshape + transpose; nothing it does is impossible in raw numpy, it's just clearer.

**Reduce (einops)**: `'b h w c -> b c'` with `reduction='mean'` says "collapse the h and w axes by averaging." Same idea as `x.mean(axis=(1,2))` but the surviving axes are named in the output pattern, so you can't silently keep the wrong one.

**Advanced (fancy) indexing**: selecting elements with arrays instead of slices. Three flavors you'll use weekly:
- **Boolean mask**: `x[mask]` keeps the rows/elements where `mask` is True. The workhorse for "drop padding tokens" or "select positive logits."
- **Integer-array (fancy) indexing**: `x[[2, 0, 1]]` reorders or gathers rows by an explicit index list. This is how you reorder a batch, or gather embeddings by token id (`embedding_table[token_ids]`).
- **take_along_axis / gather**: pick one element per row using a *per-row* index. Given top-k indices per row, `np.take_along_axis(scores, idx, axis=1)` pulls out those scores. This is the gather op behind top-k sampling, beam search, and label-based loss lookups.

The unifying rule of thumb: **if you're about to write a Python `for` loop over a tensor axis, stop -- there is almost certainly a reshape, a broadcast, or a fancy-index that does it in one vectorized line, faster and clearer.**

### L3 -- Full Math

The precise mechanics. None of this is approximate -- these are exact, deterministic index transformations.

**Memory layout and strides.** A tensor with shape $(d_0, d_1, \dots, d_{n-1})$ stored in row-major (C) order keeps its elements in a flat buffer. The element at logical index $(i_0, \dots, i_{n-1})$ lives at flat offset

```
offset = sum_{k=0}^{n-1} i_k * stride_k
stride_k = product of d_j for all j > k        (row-major)
so stride_{n-1} = 1, stride_{n-2} = d_{n-1}, ...
```

Reshape keeps the flat buffer and recomputes strides from the new shape; it is O(1) metadata work and requires the data be contiguous in the order implied. Transpose just permutes the `stride` and `shape` tuples -- also O(1) -- but the result is no longer contiguous, so a subsequent reshape that crosses a permuted axis must materialize a copy.

**Rearrange as compose(reshape, transpose, reshape).** Any einops rearrange pattern decomposes into at most: one reshape to split grouped axes, one transpose to reorder, one reshape to merge axes. For the patchify pattern used in Vision Transformers, an image $(H, W, C)$ with patch size $p$ becomes:

```
'(gh ph) (gw pw) c -> (gh gw) (ph pw c)'
step 1 reshape: (H, W, C) -> (gh, ph, gw, pw, c)   where gh=H/p, gw=W/p
step 2 transpose: (gh, ph, gw, pw, c) -> (gh, gw, ph, pw, c)   axes (0,2,1,3,4)
step 3 reshape: (gh, gw, ph, pw, c) -> (gh*gw, ph*pw*c)
result: (num_patches, patch_h*patch_w*C)
```

The round-trip back to the image inverts each step in reverse with the inverse permutation. Because every step is a pure index relabel, the composition is exactly invertible -- no information is lost or approximated.

**Reduce.** A reduction over axis set $S$ maps shape $(\dots)$ to the shape with those axes removed (or kept as length 1 with `keepdims`). For mean over axis $a$ of length $L$: $y_{\dots} = \frac{1}{L}\sum_{i_a=0}^{L-1} x_{\dots, i_a, \dots}$. Cost is $O(\text{number of input elements})$; the output is smaller by a factor of $\prod_{a \in S} d_a$.

**Broadcasting rule (formal).** Two shapes are broadcast-compatible iff, aligning them from the trailing axis, each pair $(d_k^A, d_k^B)$ satisfies $d_k^A = d_k^B$ or $\min(d_k^A, d_k^B) = 1$. The result axis length is $\max(d_k^A, d_k^B)$; a missing leading axis is treated as length 1. No data is copied -- the size-1 axis is read with stride 0 (the same element is revisited). This is why broadcasting is memory-free and why an accidental size-1 axis can silently blow your output up to a huge shape (the classic `(n,1) + (1,n) -> (n,n)` surprise).

**Advanced indexing semantics.**

```
Boolean mask:   y = x[m]    where m.shape == x.shape (or a prefix)
                y is 1-D (or collapses the masked axes), length = count of True in m.
                It is a COPY, not a view -- you cannot rely on it aliasing x.

Integer fancy:  y = x[idx]  where idx is an int array of shape S
                y.shape == S + x.shape[1:]   (advanced index replaces axis 0)
                y[j] = x[idx[j]]             gather rows by id; duplicates allowed.

take_along_axis: y = np.take_along_axis(x, idx, axis=a)
                idx must match x.shape on every axis except possibly a.
                y[..., j, ...] = x[..., idx[..., j, ...], ...]   (per-position lookup)
                this is "gather" -- one selected element per output position.
```

The key distinction: basic slicing (`x[1:3]`) returns a *view* (no copy, aliases the original); advanced indexing (boolean or integer arrays) returns a *copy*. Mutating `x[mask] = 0` works because numpy special-cases assignment, but `x[mask]` on the right-hand side is always fresh memory.

**Complexity summary.** Reshape/transpose: $O(1)$ metadata (transpose-then-reshape may cost $O(N)$ for the copy). Broadcasting add: $O(N_{\text{out}})$ time, $O(1)$ extra memory. Boolean mask / fancy index / take_along_axis: $O(N_{\text{selected}})$ time, $O(N_{\text{selected}})$ memory for the copy. The whole point of this vocabulary is to push per-element work into these vectorized $O(N)$ kernels and out of the Python interpreter.

### L4 -- Research & History

A dated trail of the tools and ideas that made tensor manipulation the readable, vectorized vocabulary it is today.

- **1995 -- Numeric, the ancestor of numpy.** Jim Hugunin's Numeric library brought array broadcasting and fancy indexing to Python; it merged with Numarray's ideas into modern numpy.
- **2006 -- NumPy 1.0 (Travis Oliphant).** Unified the Python array ecosystem. Its broadcasting rules and advanced-indexing semantics (boolean masks, integer arrays, `take`) became the de-facto standard that every later framework copied.
- **2007 onward -- broadcasting goes universal.** The numpy broadcasting contract (align from the right, stretch size-1 axes) was adopted essentially verbatim by Theano, TensorFlow, PyTorch, and JAX, so the same shape rules you learn in numpy transfer everywhere.
- **2015-2016 -- the deep-learning array wars.** TensorFlow (2015) and PyTorch (2016) made tensor reshaping/transposing the inner loop of model code. PyTorch's `view`/`reshape`/`permute` and the `.contiguous()` gotcha date from here; this is the era where "shape bugs" became the dominant class of model bug.
- **2018 -- einops (Alex Rogozhnikov).** Introduced named-axis `rearrange`/`reduce`/`repeat` with a single readable string notation that works across numpy, PyTorch, TensorFlow, and JAX. The pitch: replace illegible chains of reshape+transpose with self-documenting patterns. As of mid-2026 einops is the de-facto standard for readable tensor operations and is used throughout reference implementations of transformers (the ViT and many attention reference codebases are written in it).
- **2020 -- Vision Transformer (Dosovitskiy et al.).** Made the "patchify an image into a sequence" rearrange a canonical pattern -- the exact `(gh ph) (gw pw) c -> (gh gw) (ph pw c)` move reimplemented in this node's L5. ViT reference code popularized writing the patch embedding as a single einops `rearrange`.
- **2018-2020 -- JAX and `vmap` (Google).** Reframed "manipulate the batch axis by hand" as "write the single-example function and let `vmap` add the axis." Pushed the field further toward thinking in named/auto-managed axes rather than manual reshapes.
- **As of mid-2026 -- the toolkit is stable.** numpy advanced indexing, broadcasting, and einops-style rearrange/reduce/repeat are settled canon. einops added `einops.einsum` and pack/unpack helpers, but the core three ops are unchanged and remain the readable-tensor-ops baseline across frameworks.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

# ======================================================================
# AI ATLAS 0.3 -- Tensor Manipulation, from scratch in numpy.
# We reimplement the einops core (rearrange / reduce) using only
# reshape + transpose, then show advanced indexing: boolean masks,
# take_along_axis (gather), and integer fancy indexing.
# ======================================================================

# ----------------------------------------------------------------------
# 1. REARRANGE -- patchify an (H, W, C) image into (num_patches, patch_dim)
#    Pattern: '(gh ph) (gw pw) c -> (gh gw) (ph pw c)'  (the ViT move).
#    Built ONLY from reshape + transpose -- this is all einops does.
# ----------------------------------------------------------------------
def patchify(img, p):
    H, W, C = img.shape
    gh, gw = H // p, W // p                      # grid of patches
    print("  input image shape :", img.shape)
    # step 1 -- split H into (gh, ph) and W into (gw, pw)
    x = img.reshape(gh, p, gw, p, C)
    print("  after reshape     :", x.shape, " (gh, ph, gw, pw, c)")
    # step 2 -- bring the two patch-grid axes together: (gh, gw, ph, pw, c)
    x = x.transpose(0, 2, 1, 3, 4)
    print("  after transpose   :", x.shape, " (gh, gw, ph, pw, c)")
    # step 3 -- merge grid -> num_patches and (ph,pw,c) -> patch_dim
    x = x.reshape(gh * gw, p * p * C)
    print("  after reshape     :", x.shape, " (num_patches, patch_dim)")
    return x, (gh, gw, p, C)

def unpatchify(patches, meta):
    gh, gw, p, C = meta                          # invert every step in reverse
    x = patches.reshape(gh, gw, p, p, C)
    x = x.transpose(0, 2, 1, 3, 4)               # (gh, ph, gw, pw, c)
    return x.reshape(gh * p, gw * p, C)

H = W = 4
C = 2
p = 2
img = np.arange(H * W * C).reshape(H, W, C).astype(np.float64)
print("REARRANGE (patchify):")
patches, meta = patchify(img, p)
recon = unpatchify(patches, meta)
print("  round-trips back?  :", bool(np.array_equal(recon, img)), "(reshape/transpose lose nothing)")

# ----------------------------------------------------------------------
# 2. REDUCE -- mean-pool over patches: collapse the patch axis by averaging.
#    einops 'n d -> d' with mean ; here just an axis-0 mean.
# ----------------------------------------------------------------------
pooled = patches.mean(axis=0)
print("\nREDUCE (mean-pool over patches):")
print("  patches shape:", patches.shape, "-> pooled shape:", pooled.shape)
print("  pooled[:4]   :", np.round(pooled[:4], 2).tolist())

# ----------------------------------------------------------------------
# 3a. BOOLEAN MASK -- select rows whose mean exceeds a threshold.
# ----------------------------------------------------------------------
row_means = patches.mean(axis=1)
thresh = float(row_means.mean())
mask = row_means > thresh
print("\nBOOLEAN MASK (rows with above-average mean):")
print("  row means     :", np.round(row_means, 2).tolist())
print("  threshold     :", round(thresh, 2))
print("  mask          :", mask.tolist())
kept = patches[mask]                              # advanced index -> a COPY
print("  kept shape    :", patches.shape, "->", kept.shape)

# ----------------------------------------------------------------------
# 3b. take_along_axis -- gather the top-k scores per row from a score matrix.
#     argsort gives per-row indices; take_along_axis pulls the values.
# ----------------------------------------------------------------------
scores = rng.integers(0, 100, size=(3, 6)).astype(np.float64)
k = 2
topk_idx = np.argsort(scores, axis=1)[:, ::-1][:, :k]   # (3, k) per-row indices
topk_val = np.take_along_axis(scores, topk_idx, axis=1) # gather those values
print("\nTAKE_ALONG_AXIS (top-%d per row):" % k)
print("  scores:\n", scores.astype(int))
print("  topk indices (per row):", topk_idx.tolist())
print("  topk values  (per row):", topk_val.astype(int).tolist())
# sanity: gathered values must equal a plain per-row sort of the top-k
expect = np.sort(scores, axis=1)[:, ::-1][:, :k]
print("  matches sorted top-k? :", bool(np.array_equal(topk_val, expect)))

# ----------------------------------------------------------------------
# 3c. INTEGER FANCY INDEXING -- reorder rows by an explicit index list.
# ----------------------------------------------------------------------
order = np.array([2, 0, 1])                       # new row order
reordered = scores[order]                         # gather rows by id
print("\nFANCY INDEXING (reorder rows", order.tolist(), "):")
print("  before row 0 :", scores[0].astype(int).tolist())
print("  after  row 0 :", reordered[0].astype(int).tolist(), "(was old row 2)")
print("  shapes       :", scores.shape, "->", reordered.shape, "(same shape, rows moved)")

# ----------------------------------------------------------------------
# 4. BROADCASTING -- add a per-channel bias to every patch with NO loop
#    and NO copy of the bias. Show the memory we did NOT allocate.
# ----------------------------------------------------------------------
bias = np.arange(patches.shape[1]).astype(np.float64)   # shape (patch_dim,)
biased = patches + bias                                  # (n, d) + (d,) broadcasts
loop_bytes = patches.size * bias.itemsize                # if we'd tiled bias per row
real_bytes = bias.size * bias.itemsize                   # what broadcasting actually holds
print("\nBROADCASTING (add per-channel bias):")
print("  patches", patches.shape, "+ bias", bias.shape, "->", biased.shape)
print("  bias bytes if tiled per row:", loop_bytes, " actually stored:", real_bytes)
print("  saved by broadcasting      :", loop_bytes - real_bytes, "bytes")
```

### Papers

- Harris, C. R. et al. -- *Array programming with NumPy*, Nature (2020) -- the reference paper for numpy's broadcasting and advanced-indexing model.
- Rogozhnikov, A. -- *einops: Clear and Reliable Tensor Manipulations with Einstein-like Notation*, ICLR (2022) -- the named-axis rearrange/reduce/repeat notation.
- Dosovitskiy, A. et al. -- *An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale* (2020), arXiv:2010.11929 -- popularized patchify-as-rearrange; the L5 reimplements its patch op.
- Oliphant, T. E. -- *A Guide to NumPy* (2006) -- the original specification of numpy semantics, including strides, views, and fancy indexing.

### Study Materials

- **Docs** -- NumPy *Indexing on ndarrays* and *Broadcasting* guides (numpy.org/doc/stable) -- the authoritative, example-driven reference for boolean masks, integer indexing, `take_along_axis`, and the broadcasting rule.
- **Docs / tutorial** -- einops official site (einops.rocks) -- the interactive tutorial that walks `rearrange`/`reduce`/`repeat` from first patterns to attention reshapes; the fastest way to internalize named-axis notation.
- **Blog** -- Eli Bendersky, *Broadcasting arrays in Numpy* (eli.thegreenplace.net) -- a clear stride-level explanation of why broadcasting is memory-free.
- **Reference code** -- lucidrains' `vit-pytorch` (github.com/lucidrains/vit-pytorch) -- canonical example of einops `rearrange` used for the patch-embedding step in real model code.

### Common Misconceptions

- **"Reshape and transpose are interchangeable ways to rearrange a tensor."** They are not. Reshape relabels the *same* element order (free, no copy); transpose changes which axis you walk first (changes strides). `reshape(2,3)` then `reshape(3,2)` returns the original; `transpose` then `reshape` generally does not, and in PyTorch a reshape after a transpose may need `.contiguous()` or it errors. They compose to do different things.
- **"Advanced indexing returns a view, so I can mutate it in place."** Basic slicing (`x[1:3]`) returns a view that aliases the original; boolean-mask and integer-array indexing (`x[mask]`, `x[[2,0,1]]`) return a fresh *copy*. `x[mask] += 1` works only because numpy special-cases the in-place assignment form; `y = x[mask]; y += 1` does not touch `x`.
- **"Broadcasting copies the small tensor to match the big one, so it costs memory."** No copy happens. The size-1 (or missing) axis is read with stride 0 -- the same element is revisited -- so broadcasting is $O(1)$ extra memory. The real danger is the opposite: an accidental size-1 axis can make the *output* explode (`(n,1) + (1,n)` silently produces an $n \times n$ result).

### Read Next

- **Linear Algebra (node 1.1)** -- the matmuls these reshapes feed; multi-head attention is `(B,T,d) -> (B,H,T,d_head)` rearrange wrapped around a batched matmul.
- **Self-Attention (node 4.4)** -- where head-splitting rearrange, broadcasting masks, and gather (for KV lookup) all show up at once in real model code.
- **Numerics & Floating Point (node 1.6)** -- reductions (mean/sum over an axis) are where summation order and float precision start to bite.
- **NumPy & Array Programming (node 0.1)** -- the broader array toolkit; this node zooms in on the shape-and-index subset you use most in model code.

---

## 0.4 The Research Ecosystem

### L1 -- 5-Minute Intuition
The field moves faster than any textbook can. The real curriculum lives on arXiv, in conference proceedings, and in the code repos hanging off the papers. So the skill that actually compounds is not "knowing the latest model" -- it is knowing how to find, read, and triage primary sources fast enough that you are never more than a few weeks behind. Two moves do most of the work. First, read papers in three passes instead of front-to-back: a 10-minute skim for the big picture, a closer read for the method, then a from-scratch reimplementation only when a paper earns it. Second, learn the map -- arXiv (where everything lands first), Papers with Code (paper plus runnable code plus leaderboards), Hugging Face (the models and datasets themselves), and the citation graph (Semantic Scholar / Google Scholar) that tells you which old paper everyone keeps coming back to. The one big idea: you do not read the literature linearly, you navigate it -- and centrality in the citation graph is one of the cheapest signals for "what must I read first."

### L2 -- Engineer's Model
**The three-pass method (Keshav, 2007)**: a paper is not a novel, do not read it linearly.
- *Pass 1 (5-10 min, the bird's eye)*: title, abstract, intro, all section headings, the conclusion, and a glance at the figures. Skip the body. After this you should be able to say what category the paper is in, what it claims, and whether it is worth a pass 2. Most papers stop here -- and that is the point.
- *Pass 2 (about an hour, the mechanism)*: read the whole thing, study the figures and tables carefully, but skip proofs and heavy derivations. Mark references you want to chase. After this you can summarize the method to someone else.
- *Pass 3 (hours, the deep dive)*: reconstruct the paper. Re-derive the math, or reimplement the algorithm from scratch, challenging every assumption. This is the Atlas "no black boxes" pass -- you only spend it on the handful of papers that are load-bearing for your work.

**The venue map** -- four platforms, four jobs:
- **arXiv**: the preprint server where almost everything appears first, often months before peer review. The categories you live in are `cs.LG` (machine learning), `cs.CL` (computation and language / NLP), and `cs.AI` (general AI). No gatekeeping -- which means quality varies and you triage hard.
- **Papers with Code**: links a paper to its code repos and to leaderboards (SOTA tables per benchmark/dataset). Built for "is this reproducible, and what is the current best result on task X." Meta retired the original paperswithcode.com in July 2025; use the revival at paperswithcode.co.
- **Hugging Face**: hosts the actual artifacts -- model weights (the Hub), datasets, and Spaces (runnable demos). Where a paper becomes a `from_pretrained` call.
- **Semantic Scholar / Google Scholar**: the citation graph. Forward citations ("who cited this") find the descendants; backward citations find the ancestors. This is how you locate the seminal node in an area you just walked into.

**The conferences** -- what each is for:
- **NeurIPS, ICML, ICLR**: the big three for general ML and deep learning. Architectures, optimization, theory, training methods land here.
- **ACL, EMNLP**: the NLP venues -- language modeling, tokenization, evaluation of language systems, the linguistics-flavored work.
- A paper appearing at one of these has cleared peer review, which raises the prior on quality -- but the arXiv preprint is usually what you actually read, and it predates the conference by months.

**Triage signals** (you combine these, never trust one alone): citation centrality (is everyone pointing at it), recency (mid-2026 work vs a 2019 baseline), reproducibility (is there code that runs, via Papers with Code), and venue (did it clear review). A 2017 paper with 100k citations and a clean repo is a must-read; a fresh arXiv preprint with no code and no citations yet might be gold or might be noise -- you read pass 1 and decide.

### L3 -- Full Math
The cheapest quantitative triage signal is **centrality in the citation graph**, and the canonical centrality measure is **PageRank** (Page & Brin, 1998 -- built for web pages, but a citation network is the same object: a directed graph where an edge means "cites").

Model the corpus as a directed graph of `n` papers. Build the link matrix `M` where column `j` distributes paper `j`'s outgoing citation "vote" uniformly across the papers it cites. To make this a proper Markov transition we (a) handle dangling nodes (papers that cite nothing) by spreading their mass uniformly, and (b) add a damping factor `d` (conventionally 0.85) that mixes the link-following walk with a uniform random jump. The PageRank vector `r` is the stationary distribution:

```
Google matrix:
  G = d * M_hat + (1 - d) * (1/n) * ones(n, n)
  where M_hat = M with each all-zero (dangling) column replaced by 1/n in every entry

Fixed point (column-stochastic convention, r is a column vector summing to 1):
  r = G r

Power iteration:
  r_0 = (1/n) * ones(n)
  r_{t+1} = d * M_hat * r_t + (1 - d) / n * ones(n)
  stop when ||r_{t+1} - r_t||_1 < tol

Equivalent per-paper update:
  r(i) = (1 - d)/n + d * sum over j that cite-into i of  r(j) / outdeg(j)
```

Why it works as a "seminal paper" detector: a paper accumulates high PageRank when it is cited by many papers that are themselves highly cited. A raw citation count rewards being cited a lot; PageRank rewards being cited *by important work*, which is closer to "foundational." Complexity is `O(n + e)` per iteration (`e` = number of citation edges) using the sparse update, and the number of iterations to a fixed tolerance scales like `log(tol) / log(d)` -- a few dozen iterations at `d = 0.85` regardless of `n`, because the second eigenvalue of `G` is bounded by `d`. The damping factor is what guarantees a unique stationary vector (the Google matrix is irreducible and aperiodic) and what bounds that convergence rate.

Caveats baked into the math: PageRank is recency-blind (a 2024 paper has had less time to accumulate citations than a 2017 one -- the graph is biased toward older work), and it is field-size-blind (a huge subfield inflates everyone's scores). That is exactly why centrality is *one* signal, combined with recency, reproducibility, and venue rather than used alone.

### L4 -- Research & History
- **1998 -- PageRank (Page & Brin)**: "The Anatomy of a Large-Scale Hypertextual Web Search Engine." The eigenvector-centrality-on-a-directed-graph idea that powers both web search and, repurposed, citation ranking. The math in L5 is this paper.
- **1991 -- arXiv (Ginsparg, then at Los Alamos)**: started as a physics preprint server (`xxx.lanl.gov`); the `cs` categories grew later. As of mid-2026 it is the default first home for ML/NLP work, with `cs.LG`, `cs.CL`, and `cs.AI` the core categories for this Atlas.
- **2007 -- The three-pass method (S. Keshav, "How to Read a Paper")**: a one-page note from a systems researcher that became the standard reading protocol. The L1/L2 structure above is lifted directly from it.
- **2015 -- Semantic Scholar (Allen Institute for AI / AI2)**: an AI-powered academic search and citation-graph tool; its public API and citation data make programmatic triage (the L5-style ranking) practical at scale.
- **2018 -- Papers with Code (Robert Stojnic and Ross Taylor; later under Meta AI)**: pairs papers with code repos and benchmark leaderboards. Meta retired the original site in July 2025, and paperswithcode.com now redirects to Hugging Face's Trending Papers. Niels Rogge of Hugging Face launched a revival with code links and leaderboards at paperswithcode.co in May 2026.
- **2016 onward -- Hugging Face**: began as a chatbot company, pivoted to the `transformers` library and then to the Hub (models, datasets, Spaces). As of mid-2026 it is where a paper's artifacts actually live and run.
- **The conferences (long-running)**: NeurIPS (since 1987), ICML (since 1980), ICLR (since 2013) for general ML/DL; ACL (since 1962) and EMNLP (since 1996) for NLP. Acceptance at these clears peer review, but the arXiv preprint is what circulates first -- typically months ahead of the proceedings.

### L5 -- Runnable Python

```python
import numpy as np

# A tiny citation graph of 7 (synthetic) papers in an imaginary subfield.
# Goal: rank which papers are most "seminal" via PageRank centrality on the
# citation network -- the same signal you use to find the must-read works
# when you parachute into a new area. Edge (j -> i) means "paper j cites i".
np.set_printoptions(precision=4, suppress=True)

titles = [
    "P0: Foundational Theory",     # old, heavily cited
    "P1: Core Architecture",       # builds on P0, also seminal
    "P2: Scaling Study",
    "P3: Efficiency Trick",
    "P4: Application A",
    "P5: Application B",
    "P6: Survey (cites everyone)",
]
n = len(titles)

# citations[j] = list of papers that paper j cites.
citations = {
    0: [],            # P0 cites nothing (older foundational work) -> dangling node
    1: [0],           # P1 cites P0
    2: [0, 1],        # P2 cites P0, P1
    3: [1],           # P3 cites P1
    4: [1, 2],        # P4 cites P1, P2
    5: [1, 3],        # P5 cites P1, P3
    6: [0, 1, 2, 3, 4, 5],  # the survey cites almost everyone
}

# Build the column-stochastic link matrix M: column j spreads j's vote over
# the papers j cites. Dangling columns (no out-citations) are left zero for
# now and patched in the iteration as a uniform jump.
M = np.zeros((n, n))
outdeg = np.zeros(n)
for j, cited in citations.items():
    outdeg[j] = len(cited)
    for i in cited:
        M[i, j] = 1.0 / len(cited)   # i receives a share of j's vote

damping = 0.85
tol = 1e-8
max_iter = 100

r = np.ones(n) / n                   # uniform prior over papers
dangling = (outdeg == 0)             # mask of papers that cite nothing
teleport = np.ones(n) / n            # uniform random-jump distribution

print("PageRank power iteration (damping alpha = {:.2f}):".format(damping))
print("  {:>4s}  {:>10s}  {:>12s}".format("iter", "L1_delta", "top_paper"))
for t in range(1, max_iter + 1):
    # dangling papers spread their entire mass uniformly (closes the leak)
    dangling_mass = r[dangling].sum()
    link = M @ r + dangling_mass * teleport
    r_next = damping * link + (1.0 - damping) * teleport
    delta = float(np.abs(r_next - r).sum())
    r = r_next
    top = int(np.argmax(r))
    print("  {:>4d}  {:>10.3e}  {:>12s}".format(t, delta, "P" + str(top)))
    if delta < tol:
        print("  converged: L1 change below tol after {} iters".format(t))
        break

print("\nmass conservation check (should be ~1.0): {:.6f}".format(float(r.sum())))

order = np.argsort(-r)
print("\nFinal PageRank ranking (most central / seminal first):")
print("  {:>4s}  {:>8s}  {:>9s}  {}".format("rank", "score", "in-cites", "title"))
in_cites = np.array([sum(1 for c in citations.values() if i in c) for i in range(n)])
for rank, i in enumerate(order):
    print("  {:>4d}  {:>8.4f}  {:>9d}  {}".format(
        rank + 1, float(r[i]), int(in_cites[i]), titles[i]))

# Contrast with naive citation count to show PageRank is not just a tally:
naive = np.argsort(-in_cites)
print("\nNaive ranking by raw in-citation count (for contrast):")
for rank, i in enumerate(naive[:3]):
    print("  {:>4d}  in-cites={:<2d}  {}".format(rank + 1, int(in_cites[i]), titles[i]))

print("\nNote: citation centrality is ONE triage signal. Combine it with")
print("recency (older papers accrue more cites), reproducibility (is there")
print("runnable code, e.g. via Papers with Code), and venue (did it clear")
print("peer review at NeurIPS/ICML/ICLR/ACL/EMNLP) before deciding what to read.")
```

### Papers
- Page, L. and Brin, S., "The Anatomy of a Large-Scale Hypertextual Web Search Engine" (1998) -- the PageRank algorithm.
- Page, Brin, Motwani, Winograd, "The PageRank Citation Ranking: Bringing Order to the Web" (Stanford tech report, 1999).
- Keshav, S., "How to Read a Paper" (ACM SIGCOMM CCR, 2007) -- the three-pass method.

### Study Materials
- arXiv -- preprint server; browse `cs.LG`, `cs.CL`, `cs.AI` (arxiv.org/list/cs.LG/recent).
- Papers with Code -- papers linked to code and benchmark leaderboards (the revival at paperswithcode.co; the old paperswithcode.com redirects to Hugging Face's Trending Papers).
- Hugging Face Hub -- models, datasets, and Spaces (huggingface.co).
- Semantic Scholar -- AI-powered citation-graph search from AI2 (semanticscholar.org); Google Scholar for forward/backward citations (scholar.google.com).
- Keshav, "How to Read a Paper" -- the original one-page PDF, widely mirrored (search the title).

### Common Misconceptions
- "If it is on arXiv it is peer-reviewed." No -- arXiv is a preprint server with no peer review. The conference acceptance is the review signal; the arXiv version often predates (and sometimes differs from) the published one. Triage on code, citations, and venue, not on "it is on arXiv."
- "Read every paper start to finish." That is how you read three papers a month instead of triaging thirty. Pass 1 exists precisely so you can reject most papers in ten minutes and spend pass 3 only on the few that matter.
- "Most citations = most important." Raw citation count rewards volume, not foundational-ness, and it is biased toward older and larger subfields. PageRank-style centrality is closer, but still recency-blind -- which is why you always pair it with recency, reproducibility, and venue.

### Read Next
- 0.1 Python & NumPy -- the numpy power iteration in L5 is the same linear-algebra muscle you use everywhere in the Atlas.
- 0.5 Experiment Tooling (W&B) -- once you have triaged the literature, this is how you track your own runs against it.
- 11.1 Evaluation -- leaderboards and benchmarks are how the reproducibility/SOTA half of triage actually gets measured.
- 1.1 Linear Algebra -- PageRank is eigenvector centrality; the Markov-chain stationary-vector view lives here.

---

## 0.5 Experiment Tooling

### L1 -- 5-Minute Intuition
An untracked, unseeded experiment is not science -- it is a rumor. If you cannot rerun a result and get the same number, and you cannot line up two runs side by side and say which config won and by how much, you have learned nothing you can defend. Experiment tooling is the boring infrastructure that turns "I think the bigger learning rate helped" into "run 17 (lr=3e-4) beat run 12 (lr=1e-3) by 1.8 points of val accuracy, here is the curve, here is the exact commit and seed." Two ideas carry the whole node: seed everything so a run is byte-reproducible, and log everything (configs, metrics, code version) to a tracker so runs are comparable. TensorBoard draws you pretty live curves; trackers like Weights & Biases, MLflow, and Neptune remember the whole experiment so future-you (and your teammates) can reconstruct it.

### L2 -- Engineer's Model
**The tracker's job**: a tracker is a database keyed by *run*. Each run records (a) the config that produced it -- hyperparameters, dataset version, code commit; (b) a time series of metrics -- loss and accuracy per step; (c) artifacts -- checkpoints, plots, sample outputs. With that, "compare run A vs B" becomes a query, not an archaeology dig.

**The three trackers, as of mid-2026**:
- **MLflow**: open-source, end-to-end MLOps (tracking, model registry, deployment). Commercialized by Databricks. Pick it when you want to self-host, own your data, and standardize a whole org's lifecycle.
- **Weights & Biases (W&B)**: developer-first, best-in-class dashboards and sweep UI. Now vertically integrated with the CoreWeave GPU cloud. Pick it when polished visualization and fast iteration matter most.
- **Neptune.ai**: enterprise, infrastructure-agnostic metadata store built for scale and governance -- thousands of runs, strict access control. Pick it when run volume and compliance dominate.

**TensorBoard is not a tracker**: it is a real-time visualizer. It plots scalars, histograms, and graphs beautifully *during* training, but it does not version your code or data and has no notion of a run config you can diff. Great as a live dashboard inside development; it cannot give full reproducibility on its own.

**Notebooks vs scripts**: notebooks (Jupyter) win for exploration -- inline plots, poke-and-prod, fast feedback. They lose for reproducibility: out-of-order cell execution means hidden state, and `.ipynb` JSON diffs are painful in git. Scripts win for anything you need to rerun, version, schedule, or share -- a `train.py` driven by a config file is deterministic, diffable, and CI-friendly. The mature workflow is: prototype in a notebook, then graduate the keeper logic into a script the moment you care about the result.

**Reproducibility checklist**: fix every RNG seed (python `random`, numpy, the framework, plus CUDA determinism flags), pin every dependency version, and log the full config alongside the metrics. Skip any one and "same code, different number" comes back to haunt you.

### L3 -- Full Math
A run is a tuple `R = (config, {(step, metric)}, artifacts)`. Comparing runs is just selecting and reducing over that metric stream:

```
best_value(R)  = min or max over steps of metric_R[step]      # min for loss, max for accuracy
final_value(R) = metric_R[last_step]
winner(R1, R2) = argmax_R best_value(R)                        # for a "higher-is-better" metric
```

Reproducibility is a statement about pseudo-random number generators. A PRNG is a deterministic map:

```
state_{t+1} = f(state_t)
x_t         = g(state_t)          # the value you observe (a "random" draw)
```

`f` and `g` are fixed functions. The ONLY free input is `state_0`, set by the seed. Therefore:

```
same seed  + same code + same lib versions  ->  identical state sequence  ->  byte-identical draws
diff seed                                    ->  different state_0         ->  divergent draws
```

This is why a seeded stochastic routine reproduces exactly: noisy gradient descent, bootstrap resampling, dropout masks -- all of it is `g(state_t)` under the hood. Pinning versions matters because changing `f` or `g` (a library upgrade that alters the algorithm) breaks the chain even with the same seed.

GPU non-determinism adds a wrinkle the seed alone cannot fix: floating-point reductions across thousands of parallel threads finish in nondeterministic order, and `a + b + c` is not bit-identical to `c + b + a` in finite precision. CUDA determinism flags force a fixed, slower reduction order to recover bit-exactness. So full reproducibility = fixed seed AND deterministic kernels AND pinned versions AND logged config.

### L4 -- Research & History
- **2005 -- Git** ships and popularizes content-addressed version control; code reproducibility becomes a solved problem, exposing that *data and configs* were the unsolved part.
- **2015 -- TensorBoard** ships with TensorFlow: the first widely-used live training-curve visualizer. Sets the expectation that you watch loss in real time.
- **2017 -- Weights & Biases** founded; developer-first experiment tracking with a hosted dashboard and, later, hyperparameter sweeps. As of mid-2026 it is vertically integrated with the CoreWeave GPU cloud.
- **2018 -- MLflow** released by Databricks as an open-source, end-to-end MLOps platform (Tracking, Projects, Models, Registry). As of mid-2026 it is the default open self-hosted choice and remains Databricks-commercialized.
- **2019 -- Neptune.ai** launches as an infrastructure-agnostic metadata store; over the following years it positions for enterprise scale and governance -- high run volume, access control, audit.
- **2019 -- reproducibility checklists go mainstream** (NeurIPS 2019 introduces a reproducibility checklist; Dodge et al.'s "Show Your Work" lands the same year. The broader ML community formalizes seed-fixing, dependency pinning, and config logging as table stakes for publication, codified by Pineau et al.'s NeurIPS Reproducibility Program in 2020).
- **As of mid-2026** the landscape splits cleanly three ways: MLflow (open-source, own-your-data, full lifecycle), W&B (developer UX and visualization, CoreWeave-integrated), Neptune (enterprise metadata DB for scale and governance). TensorBoard remains the go-to live visualizer but is not a substitute for any of them -- it versions neither code nor data.

### L5 -- Runnable Python

```python
import numpy as np

# Demo 1: reproducibility. A PRNG is deterministic given its seed, so a
# stochastic routine reruns byte-identically under the same seed and diverges
# under a different one. We use noisy gradient descent on f(w) = (w - 3)^2.

def noisy_gd(seed, steps=40, lr=0.1, noise=0.5):
    rng = np.random.default_rng(seed)
    w = 0.0
    traj = []
    for _ in range(steps):
        grad = 2.0 * (w - 3.0)                 # true gradient of (w-3)^2
        grad = grad + rng.normal(0.0, noise)   # gradient noise (the stochastic part)
        w = w - lr * grad
        traj.append(w)
    return np.asarray(traj)

run_a = noisy_gd(seed=42)
run_b = noisy_gd(seed=42)     # same seed -> must match to the last bit
run_c = noisy_gd(seed=7)      # different seed -> must diverge

print("Demo 1 -- reproducibility of a stochastic routine")
print("  seed 42 vs seed 42 : byte-identical = {}".format(
    bool(np.array_equal(run_a, run_b))))
print("  seed 42 vs seed  7 : byte-identical = {}".format(
    bool(np.array_equal(run_a, run_c))))
print("  max abs divergence (42 vs 7) at final step = {:.6f}".format(
    float(np.abs(run_a[-1] - run_c[-1]))))
print("  final w: seedA={:.6f}  seedB={:.6f}  seedC={:.6f}".format(
    float(run_a[-1]), float(run_b[-1]), float(run_c[-1])))

# Demo 2: a minimal in-memory experiment tracker. This is exactly what
# W&B / MLflow / Neptune do at scale -- log (step, metric) pairs per run,
# then query best/final and declare a winner.

class Tracker:
    def __init__(self, mode="max"):       # "max" for accuracy, "min" for loss
        self.mode = mode
        self.runs = {}                    # name -> {"config": dict, "history": list}
    def log_run(self, name, config, history):
        self.runs[name] = {"config": config, "history": list(history)}
    def best(self, name):
        vals = [v for _, v in self.runs[name]["history"]]
        return max(vals) if self.mode == "max" else min(vals)
    def final(self, name):
        return self.runs[name]["history"][-1][1]
    def winner(self):
        key = max if self.mode == "max" else min
        return key(self.runs, key=lambda n: self.best(n))

def fake_training_curve(seed, target, steps=30):
    rng = np.random.default_rng(seed)
    base = np.linspace(0.5, target, steps)            # rising val accuracy
    noisy = base + rng.normal(0.0, 0.01, steps)       # measurement noise
    return list(enumerate(np.clip(noisy, 0.0, 1.0).tolist()))

trk = Tracker(mode="max")
trk.log_run("run_lr_1e-3", {"lr": 1e-3, "seed": 100}, fake_training_curve(100, 0.86))
trk.log_run("run_lr_3e-4", {"lr": 3e-4, "seed": 100}, fake_training_curve(101, 0.91))

print("\nDemo 2 -- run comparison (metric: val_acc, higher is better)")
print("  {:<14s} {:>8s} {:>10s} {:>10s}".format("run", "lr", "best", "final"))
for name in trk.runs:
    print("  {:<14s} {:>8.0e} {:>10.4f} {:>10.4f}".format(
        name, trk.runs[name]["config"]["lr"], trk.best(name), trk.final(name)))
win = trk.winner()
print("  winner -> {} (best val_acc = {:.4f})".format(win, trk.best(win)))
print("  bytes logged (approx) = {}".format(
    sum(len(r["history"]) for r in trk.runs.values()) * 2 * 8))
```

### Papers
- Chen et al. (Databricks), "Developments in MLflow: A System to Accelerate the Machine Learning Lifecycle" (2020)
- Biewald (Weights & Biases), "Experiment Tracking with Weights and Biases" (project docs, 2020)
- Pineau et al., "Improving Reproducibility in Machine Learning Research (The NeurIPS Reproducibility Program)" (2020)
- Abadi et al., "TensorFlow: A System for Large-Scale Machine Learning" (introduces TensorBoard, 2016)

### Study Materials
- "A Comprehensive Comparison of ML Experiment Tracking Tools" -- Towards Data Science (towardsdatascience.com/a-comprehensive-comparison-of-ml-experiment-tracking-tools-9f0192543feb/)
- "MLflow vs Weights & Biases" -- ZenML blog (zenml.io/blog/mlflow-vs-weights-and-biases)
- MLflow Tracking documentation (mlflow.org)
- Weights & Biases Quickstart and Sweeps docs (docs.wandb.ai)
- Neptune.ai documentation on run metadata at scale (docs.neptune.ai)

### Common Misconceptions
- "TensorBoard is an experiment tracker." -- It is a live visualizer. It plots scalars and graphs during a run but does not version code or data, does not store a diffable config per run, and gives you no governance. It complements a tracker; it does not replace one.
- "I set the framework seed, so my run is reproducible." -- Setting one seed is necessary, not sufficient. You must seed every RNG (python, numpy, framework), enable CUDA determinism flags on GPU, AND pin dependency versions. A library upgrade that changes an algorithm breaks reproducibility even with the same seed.
- "Notebooks and scripts are interchangeable." -- Notebooks carry hidden out-of-order execution state and diff badly in git; they are for exploration. Anything you need to rerun, schedule, or trust gets graduated into a versioned script.

### Read Next
- 0.4 The Research Ecosystem (where reproducible results turn into papers worth reading)
- 0.6 Environment & Hardware (conda / uv / venv and CUDA -- pinning the stack the seed assumes)
- 2.5 Data Splits & Validation (tracking is how you catch leakage across runs)
- 11.1 Evaluation (bootstrap CIs and Elo -- comparing runs at benchmark scale)

---

## 0.6 Environment & Hardware

### L1 -- 5-Minute Intuition
Two things quietly decide whether your training run even starts: the environment that pins your dependencies and the hardware that does the math. The environment is the boring half -- get the wrong CUDA build of PyTorch and nothing runs; pin nothing and your repo breaks the moment a transitive dependency ships a new release. The hardware is the interesting half -- a GPU is not "a faster CPU", it is a different shape of machine: thousands of small cores plus very high memory bandwidth, built to grind through the dense parallel matrix multiplies that deep learning is made of. The one big idea: your model OOMs not because it is "too big" in some abstract sense, but because **parameters + gradients + optimizer states + activations** add up to more bytes than fit in VRAM -- and once you can count those bytes, every fix (mixed precision, smaller batch, gradient checkpointing) becomes obvious.

### L2 -- Engineer's Model
**The environment layer.** You need reproducible, isolated dependency sets so two projects don't fight over versions.
- **uv** (Astral): as of mid-2026 the default for new Python projects -- around 75M monthly PyPI downloads (it overtook Poetry), 10-100x faster than pip because it's written in Rust with a real resolver and a global cache. It manages packages, virtual environments, Python versions, and lockfiles in one tool. The catch: it installs Python packages, not system libraries -- it cannot give you CUDA, cuDNN, ffmpeg, or arbitrary C libs.
- **conda / mamba**: still essential the moment non-Python system deps enter the picture. conda ships compiled binaries (CUDA toolkit, cuDNN, MKL, ffmpeg) as first-class packages; mamba is the fast C++ reimplementation of the conda resolver. This is why GPU and scientific stacks still lean on conda even in 2026.
- **Poetry** (v2.3.x as of mid-2026, around 66M downloads): smooth for *publishing libraries* -- clean `pyproject.toml`, good build/publish flow. Slower resolver than uv; less of a fit for raw training repos.
- **venv + pip**: the stdlib baseline. Always there, no install needed, no lockfile or resolver. Fine for a throwaway script; weak for a team repo.

Mental rule: **uv for app/training repos, conda/mamba when system libraries are in play, Poetry to publish a package, venv+pip when you want zero extra tooling.**

**CUDA and cuDNN.** CUDA is NVIDIA's GPU compute platform (the driver, runtime, and `nvcc` compiler that let you run code on the GPU). cuDNN is the deep-learning primitive library on top of it -- hand-tuned convolutions, attention, normalization kernels. The thing that trips beginners: modern framework wheels (PyTorch, JAX) **bundle their own CUDA runtime and cuDNN**, so you usually only need a recent NVIDIA *driver*, not a system-wide CUDA toolkit. You install a system CUDA toolkit only when you compile custom kernels yourself.

**CPU vs GPU.** A CPU has a handful of big, fast, latency-optimized cores with deep caches and branch prediction -- great for serial, branchy logic. A GPU has thousands of small throughput-optimized cores plus very high memory bandwidth -- great when you have one operation applied to millions of elements (a matmul) and don't care about per-element latency. Deep learning is almost entirely dense matmuls, so the GPU's shape fits the workload. The relevant lens is the **roofline**: a kernel is either *memory-bound* (you're starved feeding the cores) or *compute-bound* (the cores are the bottleneck), decided by its **arithmetic intensity** -- FLOPs done per byte moved.

**What eats VRAM in training.** For a model with P parameters, the four buckets are: **weights** (P numbers), **gradients** (one per weight, same count), **optimizer states** (Adam keeps 2 moments per weight -- m and v), and **activations** (every intermediate tensor saved for the backward pass, which scales with batch size and sequence length). Inference only needs weights (plus a KV cache); training needs all four. That's why a model that "fits" for inference OOMs in training.

### L3 -- Full Math
Roofline model. A device has peak compute `P_peak` (FLOP/s) and peak memory bandwidth `B_peak` (bytes/s). A kernel that does `F` FLOPs while moving `Q` bytes has arithmetic intensity:

```
I = F / Q          (FLOPs per byte)

ridge point:   I_ridge = P_peak / B_peak     (FLOPs per byte)

attainable FLOP/s:
    if  I <  I_ridge :  memory-bound,  perf = B_peak * I   (< P_peak)
    if  I >= I_ridge :  compute-bound, perf = P_peak

fraction of peak achieved = perf / P_peak
```

Elementwise ops (add, ReLU) move several bytes per element and do ~1 FLOP -> tiny `I` -> memory-bound. A square matmul of size n moves O(n^2) bytes but does O(n^3) FLOPs, so `I` grows with n -> compute-bound for large n. This is the whole reason matmuls win on GPUs and why "fuse the elementwise ops" is standard advice.

Training memory budget. Let `P` = parameter count, and let `b_p` be bytes per element of the *parameter/compute* dtype (fp16/bf16 = 2, fp32 = 4). A standard mixed-precision Adam setup keeps:

```
weights            = P * b_p
gradients          = P * b_p
adam moment m      = P * b_opt
adam moment v      = P * b_opt
(optional fp32 master copy of weights for mixed precision = P * 4)

model_state_bytes  = weights + gradients + m + v (+ master copy)

activations        ~ A_per_sample * batch_size
                   (grows with batch size, sequence length, and depth;
                    gradient checkpointing trades compute to shrink this)

total_VRAM = model_state_bytes + activations + overhead
OOM when   total_VRAM > VRAM_capacity
```

Two common conventions: pure fp32 training uses `b_p = b_opt = 4`, so model state is `16 * P` bytes (4 buckets x 4 bytes). Mixed precision typically keeps fp16/bf16 weights+grads (`b_p = 2`) but fp32 optimizer moments and an fp32 master copy (`b_opt = 4`) -- the well-known "Adam is ~16-18 bytes/param" rule. The key consequence: mixed precision mostly shrinks the *activation* and weight/grad buckets, while the fp32 master copy plus the two fp32 Adam moments keep `model_state` near `16 * P` either way. So for a large model the model state, not activations, is usually the wall. Levers that reduce `total_VRAM`: lower precision (`b_p`: 4 -> 2, also halves activations), smaller batch (cuts `activations` linearly), gradient checkpointing (cuts `activations` at the cost of a second forward pass), gradient accumulation (keeps a large *effective* batch while keeping the in-memory batch small), and -- when the model state itself overflows -- shrinking the optimizer state via 8-bit Adam (`b_opt`: 4 -> 1) or sharding it across devices with ZeRO. See 3.7 for the training-mechanics side of this.

### L4 -- Research & History
- **2007 -- CUDA 1.0 (NVIDIA)**: general-purpose GPU compute goes mainstream; you can finally write parallel code for the GPU without graphics-API tricks.
- **2012 -- AlexNet (Krizhevsky, Sutskever, Hinton)**: trained on two GTX 580 GPUs, it crushed ImageNet and made "train deep nets on GPUs" the default. cuDNN follows in 2014 as NVIDIA's DL primitive library.
- **2017 -- mixed-precision training (Micikevicius et al., NVIDIA/Baidu)**: fp16 compute with an fp32 master copy and loss scaling -- roughly halves memory and speeds up training, the foundation of today's bf16 runs.
- **2016-2019 -- gradient checkpointing (Chen et al., 2016) and ZeRO (Rajbhandari et al., 2019)**: recompute activations instead of storing them; shard optimizer states/gradients/weights across devices -- both attack the exact VRAM buckets in L3.
- **conda (Anaconda, 2012) and mamba (QuantStack, 2019)**: conda brings system-level binary packaging to Python; mamba reimplements its solver in C++ for speed.
- **Poetry (Eustace, 2018)**: brings real dependency resolution and `pyproject.toml`-based publishing to Python; as of mid-2026 it sits around 66M monthly downloads on v2.3.x, still a favorite for libraries.
- **uv (Astral, 2024)**: a Rust package/venv/python-version manager; by mid-2026 it's the de facto default for new projects at roughly 75M monthly downloads, having passed Poetry, with a 10-100x speedup over pip. Still can't install non-Python system deps, so conda/mamba keep their niche.

### L5 -- Runnable Python

```python
import numpy as np

# AI Atlas 0.6 -- Environment & Hardware
# Two from-scratch demos, numpy only:
#   (1) roofline model: arithmetic intensity, ridge point, memory- vs compute-bound
#   (2) GPU training-memory budget: weights + grads + Adam states + activations

# ---------------------------------------------------------------------------
# Demo 1: the roofline model
# ---------------------------------------------------------------------------
# A stylized accelerator (numbers are illustrative, "as of mid-2026" class).
PEAK_FLOPS = 100e12     # 100 TFLOP/s of dense compute
PEAK_BW    = 2.0e12     # 2 TB/s of memory bandwidth
RIDGE = PEAK_FLOPS / PEAK_BW   # FLOPs/byte where memory- meets compute-bound

def roofline(flops, bytes_moved):
    """Return (intensity, attainable_flops, fraction_of_peak, regime)."""
    intensity = flops / bytes_moved
    if intensity < RIDGE:
        attainable = PEAK_BW * intensity      # starved by bandwidth
        regime = "memory-bound"
    else:
        attainable = PEAK_FLOPS               # cores are the limit
        regime = "compute-bound"
    return intensity, attainable, attainable / PEAK_FLOPS, regime

print("=== Roofline model ===")
print("peak compute = {:.0f} TFLOP/s, peak BW = {:.1f} TB/s".format(
    PEAK_FLOPS / 1e12, PEAK_BW / 1e12))
print("ridge point  = {:.1f} FLOPs/byte (below -> memory-bound)".format(RIDGE))

# Kernel A: fp16 elementwise add over N elements.
# reads 2 inputs + writes 1 output = 3 * 2 bytes/elem; does 1 FLOP/elem.
N = 50_000_000
add_flops = 1.0 * N
add_bytes = 3 * 2 * N
# Kernel B: square fp16 matmul (n x n)(n x n).
# FLOPs ~ 2 n^3; bytes ~ 3 n^2 * 2 (two inputs + one output).
n = 4096
mm_flops = 2.0 * n**3
mm_bytes = 3 * n**2 * 2

for name, f, q in [("fp16 elementwise add", add_flops, add_bytes),
                   ("fp16 4096x4096 matmul", mm_flops, mm_bytes)]:
    I, perf, frac, regime = roofline(f, q)
    print("\n{}:".format(name))
    print("  intensity = {:.3f} FLOPs/byte  -> {}".format(I, regime))
    print("  attainable = {:.1f} TFLOP/s ({:.1f}% of peak)".format(
        perf / 1e12, 100.0 * frac))

# ---------------------------------------------------------------------------
# Demo 2: GPU training-memory budget calculator
# ---------------------------------------------------------------------------
# fp32_act_per_sample is the activation memory per sample if everything were
# fp32; activations are actually stored in the compute dtype, so bf16 halves
# this bucket. opt_bytes is bytes per Adam moment (fp32=4, 8-bit Adam=1).
def training_memory(P, dtype="bf16", batch=8, fp32_act_per_sample=0.20e9,
                    master_copy=True, opt_bytes=4):
    """Bytes of VRAM for training a P-parameter model with Adam."""
    b_p = 2 if dtype in ("fp16", "bf16") else 4   # weights/grads dtype
    weights = P * b_p
    grads   = P * b_p
    m_state = P * opt_bytes        # Adam first moment
    v_state = P * opt_bytes        # Adam second moment
    master  = P * 4 if (master_copy and b_p == 2) else 0
    model_state = weights + grads + m_state + v_state + master
    # activations live in the compute dtype, so they scale with b_p
    activations = fp32_act_per_sample * (b_p / 4.0) * batch
    return {"weights": weights, "grads": grads, "adam_m": m_state,
            "adam_v": v_state, "master_fp32": master,
            "activations": activations,
            "model_state": model_state,
            "total": model_state + activations}

def gib(x):
    return x / (1024**3)

P = 1_300_000_000        # 1.3B-parameter model
VRAM = 16 * 1024**3      # a 16 GiB card

print("\n=== Training memory budget: {:.2f}B params on a {:.0f} GiB card ===".format(
    P / 1e9, gib(VRAM)))

cfg = training_memory(P, dtype="fp32", batch=8)
print("\nfp32, batch=8 breakdown:")
for k in ["weights", "grads", "adam_m", "adam_v", "master_fp32",
          "activations", "total"]:
    print("  {:<12s} {:8.2f} GiB".format(k, gib(cfg[k])))
print("  fits in {:.0f} GiB? {}".format(gib(VRAM), cfg["total"] <= VRAM))

# The lesson: for a model this size the Adam *model state* (~19 GiB) is the
# wall, not activations. So bf16 and a smaller batch alone never get there --
# you have to shrink the optimizer state too (8-bit Adam, or ZeRO sharding).
print("\nApplying the levers (model_state is what dominates here):")
runs = [
    ("fp32, batch=8           ", dict(dtype="fp32", batch=8)),
    ("bf16, batch=8           ", dict(dtype="bf16", batch=8)),
    ("bf16, batch=1           ", dict(dtype="bf16", batch=1)),
    ("bf16, batch=1, 8bit-adam", dict(dtype="bf16", batch=1, opt_bytes=1)),
    ("bf16, batch=8, 8bit-adam", dict(dtype="bf16", batch=8, opt_bytes=1)),
]
for label, kw in runs:
    r = training_memory(P, **kw)
    verdict = "OK" if r["total"] <= VRAM else "OOM"
    print("  {} -> total {:6.2f} GiB (state {:5.2f} + act {:4.2f})  [{}]".format(
        label, gib(r["total"]), gib(r["model_state"]),
        gib(r["activations"]), verdict))
```

### Papers
- Micikevicius et al., "Mixed Precision Training" (2017)
- Chen et al., "Training Deep Nets with Sublinear Memory Cost" (gradient checkpointing, 2016)
- Rajbhandari et al., "ZeRO: Memory Optimizations Toward Training Trillion Parameter Models" (2019)
- Williams, Waterman, Patterson, "Roofline: An Insightful Visual Performance Model for Multicore Architectures" (2009)
- NVIDIA cuDNN / Deep Learning documentation (https://docs.nvidia.com/deeplearning/)

### Study Materials
- Python environment managers compared -- uv vs Poetry vs pyenv vs pipenv vs conda (https://www.bigiron.cc/guides/python-environment-managers-uv-vs-poetry-vs-pyenv-vs-pipenv-vs-conda)
- NVIDIA Deep Learning docs hub, including cuDNN and CUDA guides (https://docs.nvidia.com/deeplearning/)
- Astral uv documentation and conda/mamba user guides (the canonical references for each tool's CLI)

### Common Misconceptions
- "uv replaces conda." It doesn't -- uv is a Python package/venv/version manager and cannot install CUDA, cuDNN, ffmpeg, or other system libraries. When those are in play, conda/mamba still earn their keep.
- "I need to install the CUDA toolkit to use a GPU." Usually not -- modern PyTorch/JAX wheels bundle their own CUDA runtime and cuDNN, so a recent NVIDIA driver is enough. You only need a system toolkit to compile custom kernels.
- "My model OOMs because the weights are too big." The weights are often the smallest bucket. Gradients, the two Adam moments, an fp32 master copy, and activations together dwarf the raw parameters -- that sum is what overflows VRAM.

### Read Next
- 1.6 Numerics & floating point (fp32 vs fp16 vs bf16 -- the dtype that sets every byte count here)
- 3.7 Training mechanics (gradient accumulation and effective batch size -- the activation-memory lever)
- 8.1 Quantization (pushing bytes-per-weight even lower for inference and training)
- 0.2 PyTorch fundamentals (where device placement and mixed precision actually get called)
