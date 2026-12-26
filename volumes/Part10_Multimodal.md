# Part 10 -- Multimodal & Representation Learning

## 10.1 Self-Supervised Learning

### L1 -- 5-Minute Intuition
Labeled data is expensive. Self-supervised learning creates its own supervision signal from the data itself -- no human labels needed. Three families dominate: **contrastive** (make two views of the same image similar, and all other images dissimilar), **masked** (hide part of the input and reconstruct it), and **predictive** (predict the representation of one part from another). These methods produce rich representations that transfer to downstream tasks better than supervised pretraining at the same scale.

### L2 -- Engineer's Model
**Contrastive (SimCLR / MoCo)**: take an image, apply two random augmentations (crop, color jitter, blur), pass both through the same encoder. The NT-Xent loss pushes the two views together and every other image in the batch apart (MoCo v1/v2 draws its negatives from a queue of earlier batches instead). A projection head (2-layer MLP) maps encodings to the contrast space; only the encoder beneath it is kept for downstream tasks.

**Masked autoencoding (MAE)**: mask 75% of image patches, reconstruct the masked pixels using a Vision Transformer encoder-decoder. Masking 75% (much higher than BERT's 15%) forces the model to learn global structure rather than local texture. The decoder is lightweight and discarded at transfer time; the encoder is used downstream.

**JEPA (Joint Embedding Predictive Architecture)**: predict the representation of masked regions from context regions -- not the pixel values. Avoids the model wasting capacity on predicting high-frequency details that carry no semantic content (see 10.9 for depth).

Key difference: contrastive methods need negative examples (risk of false negatives in the batch); masked methods don't but require heavy masking to prevent trivial solutions; predictive methods have no negatives, so they need another guard against collapse -- usually a target branch with no gradient, often an exponential moving average (EMA) copy (BYOL, I-JEPA), though SimSiam shows that stop-gradient plus a predictor is enough without any EMA.

### L3 -- Full Math
NT-Xent loss for N positive pairs, batch size 2N:

```
L = -(1/2N) * sum_{i=1}^{N} [log(exp(sim(z_i, z_{i+N})/tau) / sum_{j!=i} exp(sim(z_i, z_j)/tau))
                              + log(exp(sim(z_{i+N}, z_i)/tau) / sum_{j!=i+N} exp(sim(z_{i+N},z_j)/tau))]
```

MAE reconstruction loss (only on masked patches M):

```
L_MAE = (1/|M|) * sum_{m in M} ||p_m - x_m||^2
```

where p_m is the decoder prediction and x_m is the original normalized pixel value.

Collapse prevention: contrastive -- the negatives in the denominator mean a constant embedding only reaches chance-level loss (there is no required minimum count, but more negatives tend to give better representations; SimCLR tried batches of 256-8192, MoCo queues of up to 65536); MAE -- 75% masking rate prevents trivial interpolation; JEPA -- target encoder is EMA of online encoder (no gradient flows through target).

### L4 -- Research & History
- **SimCLR (Chen et al., 2020)**: showed contrastive SSL can match supervised ImageNet; identified projection head and data augmentation as critical.
- **MoCo v1/v2 (He et al., 2020; Chen et al., 2020)**: momentum-contrast queue; decouples negative count from batch size. MoCo v3 (Chen et al., 2021) drops the queue and takes negatives from a large batch.
- **BYOL (Grill et al., 2020)**: self-supervised learning without negative examples using predictor + EMA target; surprisingly stable.
- **MAE (He et al., 2022)**: 75% masking + lightweight decoder; ViT-H pretrained with MAE exceeds supervised counterpart.
- **DINO v2 (Oquab et al., 2023)**: curated data + distillation objective; best general-purpose visual features before VLMs.
- **I-JEPA (Assran et al., 2023)**: first JEPA in image domain; predicts representations in abstract feature space.

**Common misconception**: "Self-supervised = unsupervised." SSL is supervised by the structure of the data itself. The key word is "self" -- the supervision is automatic, not absent.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def softmax(x):
    e = np.exp(x - np.max(x))
    return e / e.sum()

def nt_xent_loss(z1, z2, temperature=0.5):
    """NT-Xent loss for N positive pairs (2N total embeddings)."""
    N = z1.shape[0]
    z1 = z1 / (np.linalg.norm(z1, axis=1, keepdims=True) + 1e-9)
    z2 = z2 / (np.linalg.norm(z2, axis=1, keepdims=True) + 1e-9)
    z = np.concatenate([z1, z2], axis=0)  # (2N, d)
    sim = z @ z.T / temperature            # (2N, 2N)
    np.fill_diagonal(sim, -1e9)

    loss = 0.0
    for i in range(N):
        row = sim[i]
        row_max = float(np.max(row))
        lse = row_max + float(np.log(np.sum(np.exp(row - row_max))))
        loss += -(float(sim[i, N + i]) - lse)
    for i in range(N):
        row = sim[N + i]
        row_max = float(np.max(row))
        lse = row_max + float(np.log(np.sum(np.exp(row - row_max))))
        loss += -(float(sim[N + i, i]) - lse)
    return loss / (2 * N)

# Simulate encoder embeddings
N, d = 16, 128

# Positive pairs: same image, different augmentation -> similar
z_base = rng.normal(0, 1, (N, d)).astype(np.float32)
z1_pos = z_base + 0.05 * rng.normal(0, 1, (N, d)).astype(np.float32)  # view 1
z2_pos = z_base + 0.05 * rng.normal(0, 1, (N, d)).astype(np.float32)  # view 2

# Completely random pairs -> high loss
z1_rand = rng.normal(0, 1, (N, d)).astype(np.float32)
z2_rand = rng.normal(0, 1, (N, d)).astype(np.float32)

print("NT-Xent loss values:")
for T in [0.1, 0.5, 1.0]:
    loss_good = nt_xent_loss(z1_pos, z2_pos, temperature=T)
    loss_bad  = nt_xent_loss(z1_rand, z2_rand, temperature=T)
    print("  T={:.1f}  aligned pairs: {:.3f}  random pairs: {:.3f}".format(T, loss_good, loss_bad))

# Similarity of aligned vs random pairs
z1_n = z1_pos / (np.linalg.norm(z1_pos, axis=1, keepdims=True) + 1e-9)
z2_n = z2_pos / (np.linalg.norm(z2_pos, axis=1, keepdims=True) + 1e-9)
aligned_sims = [float(z1_n[i] @ z2_n[i]) for i in range(N)]
print("\nMean cosine sim (aligned pairs): {:.4f}".format(sum(aligned_sims) / N))

r1 = z1_rand / (np.linalg.norm(z1_rand, axis=1, keepdims=True) + 1e-9)
r2 = z2_rand / (np.linalg.norm(z2_rand, axis=1, keepdims=True) + 1e-9)
rand_sims = [float(r1[i] @ r2[i]) for i in range(N)]
print("Mean cosine sim (random pairs):   {:.4f}".format(sum(rand_sims) / N))

# MAE masking demo
print("\nMAE masking (75% mask ratio, 196 patches for 224x224/16):")
n_patches = 196
mask_ratio = 0.75
n_masked = int(n_patches * mask_ratio)
n_visible = n_patches - n_masked
mask_ids = rng.choice(n_patches, n_masked, replace=False)
visible_ids = np.setdiff1d(np.arange(n_patches), mask_ids)
print("  Total patches:   {}".format(n_patches))
print("  Visible patches: {}  (encoder input)".format(n_visible))
print("  Masked patches:  {}  (reconstruction targets)".format(n_masked))
print("  Why 75%? 15% (BERT-style) is too easy -- model interpolates locally")

# SSL method comparison
print("\nSSL method comparison:")
print("{:<16s} {:>12s} {:>14s} {:>18s}".format("Method", "Negatives?", "Reconstruction", "Collapse risk"))
rows = [
    ("SimCLR",   "Yes (batch)", "No  (contrastive)", "Low (negatives help)"),
    ("MoCo v1/v2", "Yes (queue)", "No  (contrastive)", "Low (momentum enc)"),
    ("BYOL",     "No",          "No  (predictive)",  "Med (EMA target)"),
    ("MAE",      "No",          "Yes (pixels)",      "Low (hard task)"),
    ("I-JEPA",   "No",          "Yes (repr space)",  "Low (EMA target)"),
]
for row in rows:
    print("  {:<16s} {:>12s} {:>14s} {:>18s}".format(*row))
```

### Papers
- Chen et al., "A Simple Framework for Contrastive Learning of Visual Representations" (SimCLR, 2020)
- Grill et al., "Bootstrap Your Own Latent" (BYOL, 2020)
- He et al., "Masked Autoencoders Are Scalable Vision Learners" (MAE, 2022)
- Oquab et al., "DINOv2: Learning Robust Visual Features without Supervision" (2023)
- Assran et al., "Self-Supervised Learning from Images with a Joint-Embedding Predictive Architecture" (I-JEPA, 2023)

### Study Materials
- Lilian Weng's "Self-Supervised Representation Learning" blog post
- PyTorch Lightning Bolts SSL implementations
- MAE demo notebook (facebookresearch/mae)

### Common Misconceptions
- "Contrastive SSL needs huge batches" -- MoCo v1/v2's queue decouples negative count from batch size; you can use reasonable batch sizes.
- "MAE only works for images" -- the principle extends to audio (masked spectrogram prediction), text (BERT), and point clouds (Point-MAE).

### Read Next
- 10.2 Vision Transformers (the backbone used in MAE and DINO)
- 10.3 CLIP (extends contrastive SSL to image-text pairs)
- 10.9 JEPA & World Models (the predictive SSL approach)

---

## 10.2 Vision Transformers (ViT)

### L1 -- 5-Minute Intuition
A Vision Transformer treats an image like a sentence: split it into a grid of fixed-size patches, flatten each patch into a vector, project to a common embedding dimension, and feed the sequence of patch embeddings into a standard Transformer encoder. A 224x224 image with 16x16 patches becomes 196 tokens -- then the self-attention layers can model relationships between any two patches directly, no matter how far apart spatially.

### L2 -- Engineer's Model
**Patch embedding**: reshape (H, W, C) image into N = (H/P) * (W/P) patches of size (P, P, C). Flatten each patch to a vector of length P^2*C, then project with a learned linear layer to d_model. For ViT-B/16: H=W=224, P=16, d=768, N=196.

**CLS token**: prepend a special learnable [CLS] token to the sequence. Its representation after all attention layers is used for classification (following BERT). Alternatively, global average pooling over all patch tokens works equally well (MAE uses this).

**Position embeddings**: unlike text, the Transformer has no notion of spatial structure. ViT adds learnable 1D position embeddings to each patch token. 2D sinusoidal embeddings and relative position biases also work but provide marginal gains at standard resolutions.

**Scale variants**:
- ViT-Ti (tiny): d=192, 3 heads, 12 layers, 5.7M params
- ViT-S (small): d=384, 6 heads, 12 layers, 22M params
- ViT-B (base): d=768, 12 heads, 12 layers, 86M params
- ViT-L (large): d=1024, 16 heads, 24 layers, 307M params
- ViT-H (huge): d=1280, 16 heads, 32 layers, 632M params

### L3 -- Full Math
Patch embedding: x_p = reshape(image) in R^(N x P^2*C). Token: z_i = E * x_p_i + e_pos_i, where E in R^(d x P^2*C) is the projection matrix and e_pos is the learnable position embedding.

Full sequence: Z_0 = [z_CLS; z_1; z_2; ...; z_N] in R^((N+1) x d)

Transformer encoder (L layers):
```
Z_l' = MSA(LN(Z_{l-1})) + Z_{l-1}   (multi-head self-attention)
Z_l  = MLP(LN(Z_l')) + Z_l'          (feed-forward)
```

Classification: y = MLP_head(LN(Z_L[0])), using the CLS token representation.

Attention cost: O(N^2 * d) where N = 196 for ViT-B/16. For higher resolution (e.g., N=784 for 448x448/16), N grows 4x, so attention cost grows 16x.

### L4 -- Research & History
- **ViT (Dosovitskiy et al., 2020)**: "An Image is Worth 16x16 Words"; first pure Transformer for image classification; required JFT-300M pretraining to beat CNNs.
- **DeiT (Touvron et al., 2021)**: distillation token enables ImageNet training without large pretraining datasets.
- **Swin Transformer (Liu et al., 2021)**: hierarchical ViT with shifted window attention; O(N) cost; backbone for dense prediction tasks.
- **BEiT (Bao et al., 2022)**: BERT-style masked image modeling on visual tokens (dVAE codebook).
- **MAE (He et al., 2022)**: simple masked autoencoder; 75% masking; ViT-H achieves 87.8% on ImageNet.
- **FlexViT / NaViT (2023)**: flexible patch sizes and aspect ratios.

**Common misconception**: "ViT is strictly better than CNNs." ViTs need more data to match CNNs at small scales; CNNs have built-in translation invariance that ViTs must learn. Hybrid CNN-ViT architectures (e.g., EfficientViT) often win at the efficiency frontier.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def patchify(image, patch_size=16):
    """Split (H, W, C) image into (N_patches, patch_size^2 * C) tokens."""
    H, W, C = image.shape
    n_h, n_w = H // patch_size, W // patch_size
    img = image.reshape(n_h, patch_size, n_w, patch_size, C)
    img = img.transpose(0, 2, 1, 3, 4)  # (n_h, n_w, P, P, C)
    return img.reshape(n_h * n_w, patch_size * patch_size * C)

def vit_embed(image, patch_size=16, d_model=768):
    """Patch embedding + CLS token + positional encoding."""
    patches = patchify(image, patch_size)          # (N, P^2*C)
    N, patch_dim = patches.shape
    # Learned projection E: (P^2*C, d_model)
    E = rng.normal(0, 1 / np.sqrt(patch_dim), (patch_dim, d_model)).astype(np.float32)
    tokens = patches.astype(np.float32) @ E       # (N, d_model)
    # Prepend CLS token
    cls = rng.normal(0, 0.02, (1, d_model)).astype(np.float32)
    tokens = np.concatenate([cls, tokens], axis=0)  # (N+1, d_model)
    # Add learnable position embeddings
    pos_emb = rng.normal(0, 0.02, tokens.shape).astype(np.float32)
    return tokens + pos_emb

# Demo: 224x224 RGB image with patch_size=16
image = rng.normal(0, 1, (224, 224, 3)).astype(np.float32)
tokens = vit_embed(image, patch_size=16, d_model=768)

n_patches = (224 // 16) ** 2
print("ViT-B/16 on 224x224 image:")
print("  Patch size:    16 x 16 pixels")
print("  Patch count:   {:d} x {:d} = {:d} patches".format(224//16, 224//16, n_patches))
print("  Patch dim:     {:d} x {:d} x {:d} = {:d}".format(16, 16, 3, 16*16*3))
print("  Token sequence (with CLS): {:d} tokens x d_model={:d}".format(n_patches + 1, 768))
print("  Token array shape: {}".format(tokens.shape))

# Attention complexity at different resolutions
print("\nAttention complexity (Q*K^T): O(N^2 * d)")
print("{:>12s} {:>10s} {:>16s} {:>12s}".format("Resolution", "N patches", "N^2 (self-attn)", "vs 224x224"))
base_N = (224 // 16) ** 2
for res in [224, 384, 448, 512]:
    N = (res // 16) ** 2
    ratio = N**2 / base_N**2
    print("  {:>10d} {:>10d} {:>16,} {:>11.1f}x".format(res, N, N**2, ratio))

# ViT scale variants
print("\nViT scale variants:")
print("{:<8s} {:>6s} {:>8s} {:>8s} {:>10s}".format("Model", "d_model", "heads", "layers", "params (M)"))
variants = [
    ("ViT-Ti",  192, 3,  12,  5.7),
    ("ViT-S",   384, 6,  12, 22.0),
    ("ViT-B",   768, 12, 12, 86.0),
    ("ViT-L",  1024, 16, 24, 307.0),
    ("ViT-H",  1280, 16, 32, 632.0),
]
for name, d, heads, layers, params in variants:
    print("  {:<8s} {:>6d} {:>8d} {:>8d} {:>10.1f}".format(name, d, heads, layers, params))

# MAE masking on patches
mask_ratio = 0.75
n_visible = int(n_patches * (1 - mask_ratio))
print("\nMAE: {} of {} patches visible (encoder processes {:d} tokens)".format(
    n_visible, n_patches, n_visible + 1))
```

### Papers
- Dosovitskiy et al., "An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale" (ViT, 2020)
- Touvron et al., "Training data-efficient image transformers & distillation through attention" (DeiT, 2021)
- Liu et al., "Swin Transformer: Hierarchical Vision Transformer using Shifted Windows" (2021)
- He et al., "Masked Autoencoders Are Scalable Vision Learners" (MAE, 2022)

### Study Materials
- timm (PyTorch Image Models) -- comprehensive ViT implementations
- lucidrains/vit-pytorch -- clean PyTorch ViT from scratch
- Google Brain "Vision Transformer" colab notebook

### Common Misconceptions
- "ViT requires 224x224 input" -- ViT accepts any resolution divisible by patch_size; position embeddings can be interpolated for new resolutions.
- "More heads = better" -- heads in ViT are primarily a way to split the d_model budget; the key hyperparameter is total d_model, not head count.

### Read Next
- 10.1 Self-Supervised Learning (MAE uses ViT as the backbone)
- 10.3 CLIP (ViT is the image encoder in CLIP)
- 4.4 Attention Mechanism (the same mechanism running on image patches)

---

## 10.3 CLIP & Contrastive Image-Text Learning

### L1 -- 5-Minute Intuition
CLIP trains on 400 million image-text pairs scraped from the internet. For each batch of N pairs, it learns to maximize similarity between the N correct (image, text) pairs and minimize similarity between the N^2 - N incorrect ones. The result: a joint embedding space where "a photo of a dog" lands near dog images. This enables zero-shot transfer: at test time, embed the image and compare to text prompts for each class -- no task-specific training needed.

### L2 -- Engineer's Model
**Architecture**: two independent encoders (dual encoder / bi-encoder): a ViT or ResNet for images, a Transformer for text. Both project into the same d-dimensional embedding space (d=512 or 1024 typically). The projection head is a linear layer applied after each encoder.

**Training**: for a batch of N (image, text) pairs, compute the N x N similarity matrix (image_embs @ text_embs.T). Apply cross-entropy loss to both rows (image -> find correct text) and columns (text -> find correct image). The diagonal is the correct matches.

**Zero-shot transfer**: wrap class names in prompts: "a photo of a {class_name}". Embed all prompts. At inference, embed the image and take argmax of cosine similarities to class text embeddings. No finetuning required on the target dataset.

**CLIP limitations**: poor on fine-grained tasks (distinguishing dog breeds), spatial reasoning ("left of"), counting, and abstract concepts not well-represented in internet image-text pairs.

### L3 -- Full Math
Symmetric InfoNCE loss for a batch of N pairs:

```
L = -(1/2N) * sum_i [log(exp(s_ii/tau) / sum_j exp(s_ij/tau))   # image->text
                   + log(exp(s_ii/tau) / sum_j exp(s_ji/tau))]   # text->image
```

where s_ij = (image_emb_i / ||image_emb_i||) . (text_emb_j / ||text_emb_j||).

Temperature tau is a learnable parameter initialized to 0.07, so the logit scale 1/tau that multiplies the similarities starts at 1/0.07 (about 14.3). CLIP caps the logit scale at 100 (tau >= 0.01), and the released ViT-L/14 ends at that cap.

Scaling: CLIP trains on 400M pairs; LAION-2B (2.3B pairs) powers OpenCLIP. Batch size: 32768 at scale -- large batches help because each image is contrasted with every other caption in the batch. SigLIP's pairwise sigmoid loss copes better than softmax with small batches.

Zero-shot accuracy on ImageNet: CLIP ViT-L/14@336px achieves 76.2% top-1, comparable to ResNet-50 trained supervised on ImageNet, with no ImageNet training.

### L4 -- Research & History
- **CLIP (Radford et al., OpenAI 2021)**: original paper; 400M pairs, 5 ResNet and 3 ViT image encoders; established zero-shot transfer as a practical capability.
- **ALIGN (Jia et al., Google 2021)**: 1.8B noisy image-text pairs; showed scale can make up for noise.
- **OpenCLIP (Ilharco et al., 2021)**: open-source CLIP training on LAION; ViT-H/14 beats original CLIP.
- **SigLIP (Zhai et al., 2023)**: sigmoid loss instead of softmax; each image-text pair is its own binary problem. It still scores all N^2 pairs, but needs no batch-wide normalization, uses less memory and beats softmax at smaller batch sizes.
- **EVA-CLIP-18B (2024)**: 18B parameters, 17.5B of them in the image encoder; the largest and strongest open CLIP model at its release.
- **DataComp (2023)**: showed curation can beat raw scale; a CLIP ViT-L/14 trained on its 1.4B filtered pairs beat one trained on the 2.3B pairs of LAION-2B by 6.1 points of ImageNet zero-shot accuracy.

**Common misconception**: "CLIP understands the relationship between objects in an image." CLIP is a global image-text matching model -- it has no notion of spatial relationships within the image. A VLM built on CLIP can achieve this (see 10.4).

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def softmax(x):
    e = np.exp(x - np.max(x))
    return e / e.sum()

def clip_loss(image_embs, text_embs, logit_scale=np.log(1/0.07)):
    """Symmetric InfoNCE loss (CLIP-style). logit_scale = log(1/tau), at most log(100)."""
    N = len(image_embs)
    img = image_embs / (np.linalg.norm(image_embs, axis=1, keepdims=True) + 1e-9)
    txt = text_embs  / (np.linalg.norm(text_embs,  axis=1, keepdims=True) + 1e-9)
    scale = np.exp(logit_scale)  # 1/tau
    logits = scale * (img @ txt.T)  # (N, N)
    labels = np.arange(N)

    def ce_rows(mat, labs):
        loss = 0.0
        for i, row in enumerate(mat):
            row_max = float(np.max(row))
            lse = row_max + float(np.log(np.sum(np.exp(row - row_max))))
            loss += -(float(row[labs[i]]) - lse)
        return loss / len(mat)

    return (ce_rows(logits, labels) + ce_rows(logits.T, labels)) / 2

def zero_shot_classify(image_emb, class_names, text_embs, logit_scale=np.log(1/0.07)):
    """CLIP zero-shot classification."""
    img_n = image_emb / (np.linalg.norm(image_emb) + 1e-9)
    txt_n = text_embs / (np.linalg.norm(text_embs, axis=1, keepdims=True) + 1e-9)
    scale = np.exp(logit_scale)  # 1/tau
    logits = scale * (img_n @ txt_n.T)
    probs = softmax(logits)
    return sorted(zip(class_names, probs), key=lambda x: -x[1])

# Simulate CLIP embeddings
N, d = 8, 512
image_embs = rng.normal(0, 1, (N, d)).astype(np.float32)
# Correct text embeddings: similar to corresponding images
text_embs_good = image_embs + 0.1 * rng.normal(0, 1, (N, d)).astype(np.float32)
# Shuffled text embeddings: mismatched
shuffle_idx = rng.permutation(N)
text_embs_bad = text_embs_good[shuffle_idx]

print("CLIP symmetric InfoNCE loss:")
print("  Matched pairs (diagonal correct): {:.3f}".format(
    clip_loss(image_embs, text_embs_good)))
print("  Mismatched (shuffled text):       {:.3f}".format(
    clip_loss(image_embs, text_embs_bad)))

# Similarity matrix for matched pairs
img_n = image_embs / (np.linalg.norm(image_embs, axis=1, keepdims=True) + 1e-9)
txt_n = text_embs_good / (np.linalg.norm(text_embs_good, axis=1, keepdims=True) + 1e-9)
sim_matrix = img_n @ txt_n.T

print("\nSimilarity matrix (first 4x4, diagonal = correct pairs):")
print("       " + "".join("{:>8s}".format("txt{}".format(j)) for j in range(4)))
for i in range(4):
    row_str = "  img{}: ".format(i)
    for j in range(4):
        val = "{:.3f}".format(float(sim_matrix[i, j]))
        row_str += "{:>8s}".format(val + ("*" if i == j else ""))
    print(row_str)

# Zero-shot classification demo
class_names = ["cat", "dog", "airplane", "car", "ship", "bird", "truck", "deer"]
# Simulate: text embeddings for each class prompt
class_embs = rng.normal(0, 1, (len(class_names), d)).astype(np.float32)
# Make "cat" text embedding similar to our query image
query_image = class_embs[0] + 0.2 * rng.normal(0, 1, d).astype(np.float32)

ranked = zero_shot_classify(query_image, class_names, class_embs)
print("\nZero-shot classification ('a photo of a ...'):")
for name, prob in ranked[:4]:
    bar = "#" * int(prob * 40)
    print("  {:8s}: {:.3f}  {}".format(name, prob, bar))

# Batch size effect on negatives
print("\nNegatives per step vs batch size:")
for bs in [256, 1024, 4096, 32768]:
    print("  batch={:6d}: {:8,} negatives per image".format(bs, bs - 1))
```

### Papers
- Radford et al., "Learning Transferable Visual Models From Natural Language Supervision" (CLIP, 2021)
- Jia et al., "Scaling Up Visual and Vision-Language Representation Learning With Noisy Text Supervision" (ALIGN, 2021)
- Zhai et al., "Sigmoid Loss for Language Image Pre-Training" (SigLIP, 2023)
- Gadre et al., "DataComp: In search of the next generation of multimodal datasets" (2023)

### Study Materials
- OpenCLIP repository (mlfoundations/open_clip)
- Hugging Face CLIP model page with zero-shot pipeline
- LAION-5B dataset paper

### Common Misconceptions
- "Higher temperature in CLIP = better" -- temperature is a learnable parameter; the model finds its optimum. Manually forcing very low or high temperature destabilizes training.
- "CLIP zero-shot is always worse than fine-tuned" -- CLIP zero-shot outperforms many few-shot fine-tuned models, especially on distribution shift. The zero-shot baseline is surprisingly strong.

### Read Next
- 10.4 Vision-Language Models (CLIP is the image encoder in LLaVA and similar)
- 10.1 Self-Supervised Learning (CLIP as contrastive SSL on image-text pairs)
- 9.1 Embeddings for Retrieval (CLIP embeddings used for cross-modal image search)

---

## 10.4 Vision-Language Models (VLMs)

### L1 -- 5-Minute Intuition
A VLM is an LLM that has been given eyes. The simplest recipe: take a frozen CLIP image encoder, project its output tokens through a small MLP, and feed those tokens into the LLM's token sequence alongside text. The LLM then "sees" the image as a set of soft visual tokens in its context window. LLaVA follows this recipe; Gemini was instead trained on images and text together from the start, and GPT-4V's architecture is unpublished.

### L2 -- Engineer's Model
**LLaVA-style (projector-based)**: 
1. Image -> CLIP ViT -> (N_img, d_vision) feature map [e.g., 256 tokens x 1024 dims for CLIP ViT-L]
2. Project: W_proj in R^(d_vision x d_llm), produces (N_img, d_llm)
3. Interleave visual tokens and text tokens in the LLM input sequence

The visual tokens occupy space in the context window. For a 336x336 image with patch_size=14 (CLIP ViT-L/14@336): 576 visual tokens. At 4096-token context, one image uses ~14%.

**LLaVA-HD / LLaVA-NeXT**: tile the image into sub-images (2x2 grid + full image = 5x), each encoded separately. 5 * 576 = 2880 visual tokens per image. Enables reading text in images.

**Flamingo-style (cross-attention)**: freeze both LLM and vision encoder; add perceiver resampler to compress visual tokens to a fixed count (e.g., 64), then inject via cross-attention at every LLM layer. Less invasive -- doesn't consume context window space.

**Native multimodal tokenization (Chameleon style)**: image patches are tokenized into discrete visual tokens via a VQ-VAE, placed directly in the token stream alongside text tokens. No CLIP-style encoder plus projector. GPT-4o and Gemini are also natively multimodal, but neither is published as reading images this way.

**Training stages**:
1. Feature alignment: freeze LLM + vision encoder, train only projector on image-caption pairs
2. Visual instruction tuning: unfreeze LLM, train on VQA / conversation data

**Answering from the picture**: nothing in this setup forces an answer to rest on the image. The language model writes what is likely, and a keyboard is likely beside a laptop whether or not the photo has one. Naming things that aren't there is called **object hallucination**. Three habits help:
- **Point**: have the model name the region its answer rests on, so you can check it.
- **Ask**: when several regions fit the question ("what color is the bird?" with two birds), have it ask which one is meant.
- **Decline**: when nothing fits, have it say so.

Models don't do this reliably by default, so test for it: include questions whose right answer is "that isn't in the picture."

### L3 -- Full Math
Projector: W in R^(d_llm x d_v). For each visual feature v_i: t_i = W * v_i (linear) or t_i = MLP(v_i) (LLaVA-1.5 uses 2-layer MLP with GELU).

Visual tokens in context: the LLM sees:
[SYS tokens] + [visual tokens t_1...t_N] + [user text tokens] + [response tokens]

Total context budget: N_vis + N_text + N_response <= L_max. For Llama-3 with L_max=8192 and N_vis=576, up to 7616 tokens remain for text.

Perceiver resampler (Flamingo): Q is a fixed set of N_q learned queries, K and V come from visual features. Output: N_q vectors of dim d_model. Compressed from N_vis=2048 down to N_q=64 in Flamingo.

### L4 -- Research & History
- **Flamingo (Alayrac et al., 2022)**: first in-context few-shot VLM; cross-attention fusion; showed N-shot visual QA.
- **LLaVA (Liu et al., 2023)**: simple projector approach; GPT-4-generated instruction data; opened the recipe for the community.
- **POPE ([Li et al., 2023](https://arxiv.org/abs/2305.10355))**: measures object hallucination with yes/no questions such as "Is there a car in the image?", half of them about objects that are absent. The original LLaVA said yes to about 95% of all the questions when the absent objects were picked at random, and to 99% when they were things often seen beside the objects in the picture.
- **LLaVA-1.5 (2023)**: MLP projector instead of linear; VQA v2, GQA, TextVQA benchmarks.
- **InternVL / Qwen-VL (2023-2024)**: larger vision encoders + interleaved training at scale.
- **LLaVA-NeXT / LLaVA-OneVision (2024)**: high-resolution tiling; video support.
- **GPT-4V (OpenAI, 2023)**: proprietary; strong on document understanding and spatial reasoning.
- **Gemini (2023-2024)**: native multimodal from pretraining; no separate fusion step.

**Common misconception**: "VLMs understand 3D spatial relationships." Standard VLMs are trained on 2D images and have poor depth and 3D reasoning. Spatially-aware VLMs require specialized training (point clouds, multi-view data, or depth supervision).

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def gelu(x):
    return 0.5 * x * (1 + np.tanh(np.sqrt(2 / np.pi) * (x + 0.044715 * x**3)))

def llava_projector(visual_features, d_vision=1024, d_llm=4096):
    """2-layer MLP projector (LLaVA-1.5 style)."""
    W1 = rng.normal(0, 1/np.sqrt(d_vision), (d_vision, d_llm)).astype(np.float32)
    b1 = np.zeros(d_llm, dtype=np.float32)
    W2 = rng.normal(0, 1/np.sqrt(d_llm), (d_llm, d_llm)).astype(np.float32)
    b2 = np.zeros(d_llm, dtype=np.float32)
    h = gelu(visual_features @ W1 + b1)
    return h @ W2 + b2

def perceiver_resampler(visual_features, n_queries=64, d_model=1024):
    """Flamingo-style: compress N_vis tokens to n_queries via cross-attention."""
    N_vis, d_v = visual_features.shape
    # Learned query vectors
    Q = rng.normal(0, 0.02, (n_queries, d_model)).astype(np.float32)
    W_k = rng.normal(0, 0.02, (d_v, d_model)).astype(np.float32)
    W_v = rng.normal(0, 0.02, (d_v, d_model)).astype(np.float32)
    K = visual_features @ W_k  # (N_vis, d_model)
    V = visual_features @ W_v  # (N_vis, d_model)
    # Attention: Q (n_queries, d) x K^T (d, N_vis)
    attn = Q @ K.T / np.sqrt(d_model)  # (n_queries, N_vis)
    attn = attn - np.max(attn, axis=1, keepdims=True)  # stability
    attn = np.exp(attn) / (np.sum(np.exp(attn), axis=1, keepdims=True) + 1e-9)
    return attn @ V  # (n_queries, d_model)

# Demo: CLIP ViT-L/14@336 produces 576 visual tokens of dim 1024
N_vis_336  = (336 // 14) ** 2  # = 576
N_vis_224  = (224 // 14) ** 2  # = 256
d_vision, d_llm = 1024, 4096

visual_features_336 = rng.normal(0, 1, (N_vis_336, d_vision)).astype(np.float32)

# Project to LLM space
visual_tokens = llava_projector(visual_features_336, d_vision, d_llm)

print("LLaVA-style projection (CLIP ViT-L/14@336 -> Llama-3):")
print("  Vision encoder output: ({}, {})".format(N_vis_336, d_vision))
print("  After MLP projector:   ({}, {})".format(*visual_tokens.shape))

# Flamingo-style resampler
compressed = perceiver_resampler(visual_features_336, n_queries=64, d_model=d_vision)
print("\nFlamingo-style Perceiver Resampler:")
print("  Vision features input: ({}, {})".format(N_vis_336, d_vision))
print("  Compressed output:     ({}, {})  ({:.1f}x smaller)".format(
    *compressed.shape, N_vis_336 / compressed.shape[0]))

# Context window budget
L_max = 8192
print("\nContext window budget (Llama-3, L_max={:,}):".format(L_max))
configs = [
    ("LLaVA-1.5 (224px)",   N_vis_224,      1),
    ("LLaVA-1.5 (336px)",   N_vis_336,      1),
    ("LLaVA-NeXT (336px)",  N_vis_336 * 5,  1),  # 4 tiles + full
    ("Flamingo (resampler)", 64,             1),
]
for name, n_img, n_images in configs:
    vis_budget = n_img * n_images
    text_budget = L_max - vis_budget - 128  # 128 for system prompt
    pct = 100 * vis_budget / L_max
    print("  {:<30s}: {:4d} vis tokens ({:.0f}%),  {:4d} text tokens".format(
        name, vis_budget, pct, max(0, text_budget)))

# VLM training stages
print("\nLLaVA training stages:")
stages = [
    ("Stage 1: Feature alignment", "Projector only", "558K image-caption pairs", "~2h on 8xA100"),
    ("Stage 2: Visual instruction",  "Full LLM + proj", "665K VQA/conv pairs",     "~15h on 8xA100"),
]
for name, trainable, data, time in stages:
    print("  {:30s}  trainable={}  data={}".format(name, trainable, data))
```

### Papers
- Alayrac et al., "Flamingo: a Visual Language Model for Few-Shot Learning" (2022)
- Liu et al., "Visual Instruction Tuning" (LLaVA, 2023)
- Li et al., "Evaluating Object Hallucination in Large Vision-Language Models" (EMNLP 2023, arXiv 2305.10355)
- Liu et al., "Improved Baselines with Visual Instruction Tuning" (LLaVA-1.5, 2023)
- Liu et al., "LLaVA-NeXT: Improved reasoning, OCR, and world knowledge" (2024)

### Study Materials
- LLaVA project page (llava-vl.github.io)
- Hugging Face LLaVA model card and inference examples
- Andrej Karpathy's "Building LLMs from Scratch" (visual extension)

### Common Misconceptions
- "The vision encoder must be CLIP" -- any strong visual feature extractor works; SigLIP, DINOv2, and EVA-CLIP are all used depending on the VLM.
- "More visual tokens always helps" -- beyond ~576 tokens, diminishing returns on most benchmarks, while context window pressure increases. LLaVA-NeXT's tiling is mainly for document/OCR tasks.

### Read Next
- 10.3 CLIP (the image encoder inside most VLMs)
- 10.2 ViT (the architecture of the vision encoder)
- 4.4 Attention Mechanism (cross-attention used in Flamingo-style fusion)

---

## 10.5 Generative Vision: Diffusion Models

### L1 -- 5-Minute Intuition
Diffusion models learn to reverse a noise process. The forward process gradually adds Gaussian noise to an image over T steps until it looks like pure static. The model is trained to predict and remove that noise, one step at a time. At generation time, you start from pure noise and reverse the process ~50-1000 steps, landing on a realistic image. Latent diffusion (Stable Diffusion) runs this in the compressed latent space of a VAE (in SD 1.x, 8x smaller per side and 48x fewer values), so each step is far cheaper.

### L2 -- Engineer's Model
**Forward process**: a fixed Markov chain that adds noise: q(x_t | x_{t-1}) = N(sqrt(1-beta_t) * x_{t-1}, beta_t * I). By the reparametrization trick, you can jump to any timestep t directly from x_0: q(x_t | x_0) = N(sqrt(alpha_bar_t) * x_0, (1 - alpha_bar_t) * I).

**Reverse process**: a neural network (a U-Net in DDPM and SD 1.x, a transformer in DiT) predicts the noise epsilon_theta(x_t, t) added at step t. Trained with L2 loss against the true noise: L = E[||epsilon - epsilon_theta(x_t, t)||^2].

**Sampling schedules**: DDPM uses T=1000 steps. DDIM (deterministic) can sample in 20-50 steps with similar quality by skipping steps. Flow matching (used in Flux, Stable Diffusion 3) is a cleaner formulation: predict the velocity field that transports noise to data directly.

**Conditioning**: text conditioning uses cross-attention to inject CLIP or T5 text embeddings at every U-Net layer. Classifier-free guidance (CFG): jointly train conditioned (text provided) and unconditioned (null text). At inference: eps_guided = eps_uncond + w * (eps_cond - eps_uncond). Higher w = more faithful to prompt, less diverse.

### L3 -- Full Math
Linear beta schedule: beta_t = beta_min + t/(T-1) * (beta_max - beta_min), typically beta_min=0.0001, beta_max=0.02.

alpha_t = 1 - beta_t; alpha_bar_t = prod_{s=1}^{t} alpha_s

Forward: x_t = sqrt(alpha_bar_t) * x_0 + sqrt(1 - alpha_bar_t) * epsilon, epsilon ~ N(0, I)

Signal-to-Noise Ratio (SNR): SNR(t) = alpha_bar_t / (1 - alpha_bar_t)
- At t=0 (clean x_0, alpha_bar = 1): SNR = inf (pure signal). After one noising step (index 0 in the L5 code) it is already finite, about 10,000
- At t=T: SNR ~ 0 (pure noise)
- Training weights each t inversely by SNR contribution (min-SNR weighting strategy)

DDPM reverse step: x_{t-1} = (1/sqrt(alpha_t)) * (x_t - beta_t/sqrt(1-alpha_bar_t) * epsilon_theta(x_t, t)) + sigma_t * z, z ~ N(0,I)

CFG: eps_cfg = eps_uncond + w * (eps_cond - eps_uncond); w in [3, 15] typical range.

### L4 -- Research & History
- **DDPM (Ho et al., 2020)**: first modern diffusion model; connected score matching to denoising autoencoders.
- **DDIM (Song et al., 2020)**: deterministic sampling, 10-50x faster inference.
- **Stable Diffusion (Rombach et al., 2022)**: latent diffusion model; open-sourced; galvanized the field.
- **DALL-E 2 / Imagen (OpenAI / Google, 2022)**: cascade diffusion; highest quality at the time.
- **DiT (Peebles & Xie, 2022)**: Diffusion Transformer; replaces U-Net with ViT backbone.
- **Flow Matching (Lipman et al., 2022)**: cleaner generalization of diffusion; used in SD3, Flux.
- **Consistency Models (Song et al., 2023)**: single-step or 2-step sampling via consistency constraints.

**Common misconception**: "Diffusion models output deterministic images for a given prompt." Without fixing the random seed, each generation samples from the learned distribution -- outputs vary. CFG scale and seed together determine the output.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def make_schedule(T=1000, beta_start=1e-4, beta_end=0.02):
    betas     = np.linspace(beta_start, beta_end, T, dtype=np.float64)
    alphas    = 1.0 - betas
    alpha_bar = np.cumprod(alphas)
    return betas, alphas, alpha_bar

def q_sample(x0, t, alpha_bar, noise=None):
    """Forward diffusion: q(x_t|x_0) = N(sqrt(ab)*x0, (1-ab)*I)."""
    if noise is None:
        noise = rng.standard_normal(x0.shape).astype(np.float32)
    ab = float(alpha_bar[t])
    return np.sqrt(ab) * x0 + np.sqrt(1.0 - ab) * noise, noise

def ddpm_reverse_step(x_t, t, predicted_noise, betas, alphas, alpha_bar):
    """One DDPM reverse step: p(x_{t-1} | x_t)."""
    beta_t    = float(betas[t])
    alpha_t   = float(alphas[t])
    ab_t      = float(alpha_bar[t])
    # Predicted x0
    x0_pred   = (x_t - np.sqrt(1.0 - ab_t) * predicted_noise) / np.sqrt(ab_t)
    x0_pred   = np.clip(x0_pred, -1.0, 1.0)
    # Reverse mean
    coef1     = np.sqrt(alpha_t) * (1.0 - (ab_t / alpha_t)) / (1.0 - ab_t)
    coef2     = np.sqrt(ab_t / alpha_t) * beta_t / (1.0 - ab_t)
    mean      = coef1 * x_t + coef2 * x0_pred
    # Variance
    sigma_t   = np.sqrt(beta_t * (1.0 - ab_t / alpha_t) / (1.0 - ab_t)) if t > 0 else 0.0
    z         = rng.standard_normal(x_t.shape).astype(np.float32) if t > 0 else np.zeros_like(x_t)
    return mean.astype(np.float32) + sigma_t * z

def snr(alpha_bar):
    return alpha_bar / (1.0 - alpha_bar + 1e-9)

# Build schedule
T = 1000
betas, alphas, alpha_bar = make_schedule(T)

# SNR at different timesteps
print("Forward diffusion: SNR(t) = alpha_bar_t / (1 - alpha_bar_t)")
print("{:>6s} {:>10s} {:>12s} {:>12s}".format("t", "alpha_bar", "SNR", "noise_std"))
for t_pct in [0.0, 0.1, 0.25, 0.5, 0.75, 0.9, 1.0]:
    t = min(int(t_pct * (T - 1)), T - 1)
    ab = float(alpha_bar[t])
    s = snr(np.array([ab]))[0]
    print("  {:>4d} {:>10.4f} {:>12.4f} {:>12.4f}".format(
        t, ab, s, np.sqrt(1.0 - ab)))

# Forward process demo on a simple 1D signal
x0 = np.array([1.0, -0.5, 0.3, 0.8, -0.2], dtype=np.float32)
print("\nForward diffusion of x0 = {}:".format(x0.round(2).tolist()))
for t in [0, 100, 250, 500, 750, 999]:
    xt, _ = q_sample(x0, t, alpha_bar)
    ab = float(alpha_bar[t])
    print("  t={:4d}: alpha_bar={:.4f}  x_t={}".format(
        t, ab, xt.round(3).tolist()))

# One reverse step (denoising)
t_demo = 500
xt, true_noise = q_sample(x0, t_demo, alpha_bar)
# Oracle: perfectly predict the noise
x_prev = ddpm_reverse_step(xt, t_demo, true_noise, betas, alphas, alpha_bar)
print("\nDDPM reverse step (oracle noise predictor, t={}):".format(t_demo))
print("  x_t:      {}".format(xt.round(3).tolist()))
print("  x_(t-1): {}".format(x_prev.round(3).tolist()))
print("  x_0:      {}".format(x0.round(3).tolist()))

# Latent diffusion: space savings
print("\nLatent diffusion (SD): image vs latent size")
for res in [256, 512, 1024]:
    img_pixels = res * res * 3
    lat_pixels = (res // 8) * (res // 8) * 4  # 8x spatial downscale, 4 channels
    print("  {:4d}x{:<4d}: image={:>7,}  latent={:>5,}  size ratio={:.0f}x".format(
        res, res, img_pixels, lat_pixels, img_pixels / lat_pixels))

# CFG demo (conceptual)
print("\nClassifier-Free Guidance (w scales):")
print("  w=1.0: no guidance (pure sample from model)")
print("  w=7.5: standard for image generation (prompt-faithful)")
print("  w=15+: over-saturated colors, reduced diversity")
```

### Papers
- Ho et al., "Denoising Diffusion Probabilistic Models" (DDPM, 2020)
- Song et al., "Denoising Diffusion Implicit Models" (DDIM, 2020)
- Rombach et al., "High-Resolution Image Synthesis with Latent Diffusion Models" (SD, 2022)
- Peebles & Xie, "Scalable Diffusion Models with Transformers" (DiT, 2022)
- Lipman et al., "Flow Matching for Generative Modeling" (2022)

### Study Materials
- Lilian Weng's "What are Diffusion Models?" blog post
- Hugging Face Diffusers library documentation
- Jonathan Ho's DDPM colab (clear derivation)

### Common Misconceptions
- "Latent diffusion is just a compressed version of pixel diffusion" -- the VAE latent space has a different structure than pixel space; the model must learn in latent geometry, not pixel geometry.
- "More diffusion steps = always better quality" -- past ~100 steps with DDIM, quality plateaus. Consistency models achieve comparable quality in 1-2 steps.

### Read Next
- 10.3 CLIP (text conditioning in diffusion uses CLIP or T5 text encoders)
- 10.4 VLMs (VLMs and diffusion models share the vision encoder component)
- 10.8 Any-to-Any Models (unified models that generate images, audio, and text)

---

## 10.6 Audio & Speech

### L1 -- 5-Minute Intuition
Audio is a 1D waveform sampled 16,000-48,000 times per second. Feeding raw samples to a Transformer would make even a 5-second clip 80,000 tokens long. The standard solution: convert the waveform to a log-mel spectrogram (a 2D time-frequency map), then treat it like an image. Whisper encodes a 30-second window as 1500 mel-frame tokens and decodes to text autoregressively. EnCodec goes the other way -- compress audio into a small stream of discrete tokens using residual vector quantization, enabling audio generation models.

### L2 -- Engineer's Model
**Mel spectrogram**: frame the waveform into overlapping windows (25ms window, 10ms hop), apply FFT, warp frequency axis to the mel scale (perceptually uniform). Log-compress the power. Result: (T_frames, n_mels) matrix where T_frames = audio_duration / hop_length.

**Whisper architecture**: a standard encoder-decoder Transformer. The encoder is a small conv stem plus Transformer blocks over an 80-channel log-mel spectrogram; the decoder is autoregressive. Trained on 680,000 hours of weakly-supervised transcription from the internet. The decoder cross-attends to the encoder output, which supplies the cross-attention K,V.

**EnCodec (audio codec as tokenizer)**: waveform -> CNN encoder -> residual vector quantization (RVQ). RVQ: encode residuals at each level into discrete codebook indices. At 24kHz, 6kbps: 8 codebooks at 75Hz = 600 tokens/second. The indices are the "audio tokens" used by audio generation models like MusicGen and VALL-E.

**TTS (Text-to-Speech)**: text -> phoneme / subword tokens -> audio token prediction (via LLM or diffusion) -> EnCodec decoder -> waveform. VALL-E, VoxtLM, and similar models treat TTS as language modeling over audio tokens.

### L3 -- Full Math
Mel filterbank: apply M triangular bandpass filters in mel frequency, spaced linearly in mel scale:
```
mel(f) = 2595 * log10(1 + f/700)
```

Log-mel spectrogram: S[t, m] = log(sum_f |STFT[t, f]|^2 * filterbank[m, f] + eps)

For Whisper-base: n_mels=80, hop=160 samples (at 16kHz = 10ms), window=400 samples (25ms). A 30-second audio: T = 30 * 100 = 3000 frames. After two Conv1D layers, only the second with stride 2: 1500 encoder tokens.

RVQ residual quantization:
- Level 1: quantize x -> c_1 = nearest(x, codebook_1); r_1 = x - c_1
- Level 2: quantize r_1 -> c_2 = nearest(r_1, codebook_2); r_2 = r_1 - c_2
- ...
- Level K: quantize r_{K-1} -> c_K
- Decode: x_hat = sum_k c_k

Bitrate: K codebooks * log2(codebook_size) bits/frame * frame_rate = K * 10 * 75 bits/sec at 1024-size codebooks (10 bits each, 75Hz).

### L4 -- Research & History
- **Whisper (Radford et al., OpenAI 2022)**: 680k hours weak supervision; multilingual, robust to noise; open-sourced.
- **EnCodec (Defossez et al., 2022)**: neural audio codec at 1.5-24kbps; enables audio generation via LLMs.
- **AudioLM (Borsos et al., 2022)**: hierarchical language modeling over semantic + acoustic tokens.
- **MusicGen (Copet et al., 2023)**: text-conditioned music generation; single-stage Transformer over EnCodec tokens.
- **VALL-E (Wang et al., 2023)**: zero-shot TTS via EnCodec token prediction; 3-second enrollment.
- **Whisper.cpp / faster-whisper**: optimized inference; whisper.cpp runs on CPU with quantization.

**Common misconception**: "Whisper understands audio in real-time." The standard Whisper model processes fixed 30-second chunks -- not streaming. Near-live wrappers such as whisper-live buffer the incoming audio, transcribe it piece by piece and can use VAD. Distil-Whisper is a smaller, faster distilled model, not a streaming one.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def mel_frame_count(duration_s, sample_rate=16000, hop_samples=160):
    """Number of mel spectrogram frames for a given audio duration."""
    n_samples = int(duration_s * sample_rate)
    return n_samples // hop_samples

def whisper_token_count(duration_s, sample_rate=16000, hop_samples=160, conv_stride=2):
    """Encoder token count after Whisper's conv stem (only the second conv has stride 2)."""
    frames = mel_frame_count(duration_s, sample_rate, hop_samples)
    return frames // conv_stride

def encodec_token_count(duration_s, n_codebooks=8, frame_rate=75):
    """Total EnCodec tokens (all codebook levels)."""
    n_frames = int(duration_s * frame_rate)
    return n_frames * n_codebooks

def rvq_encode(x, codebooks):
    """Residual vector quantization: encode scalar x into K levels."""
    codes = []
    residual = float(x)
    for cb in codebooks:
        nearest_idx = int(np.argmin(np.abs(cb - residual)))
        codes.append(nearest_idx)
        residual -= float(cb[nearest_idx])
    return codes

def rvq_decode(codes, codebooks):
    """Reconstruct from RVQ codes."""
    return sum(float(cb[c]) for cb, c in zip(codebooks, codes))

# Mel spectrogram shapes
print("Mel spectrogram frame counts (16kHz, hop=10ms):")
print("{:>12s} {:>10s} {:>18s} {:>18s}".format("Duration", "Frames", "Whisper tokens", "Raw samples"))
for dur in [1, 5, 10, 30]:
    frames = mel_frame_count(dur)
    wtokens = whisper_token_count(dur)
    raw = dur * 16000
    print("  {:>10d}s {:>10d} {:>18d} {:>18,}".format(dur, frames, wtokens, raw))

# EnCodec token counts
print("\nEnCodec token counts at different bitrates:")
print("{:>6s} {:>12s} {:>14s} {:>20s}".format("Dur", "Codebooks", "Tokens/sec", "Total tokens"))
for dur in [1, 5, 30]:
    for n_cb in [2, 4, 8]:
        t_per_sec = n_cb * 75
        total = encodec_token_count(dur, n_codebooks=n_cb)
        print("  {:>4d}s {:>12d} {:>14d} {:>20d}".format(dur, n_cb, t_per_sec, total))

# RVQ demo on simple 1D scalars
print("\nRVQ encoding/decoding (1D demo, 3 codebook levels):")
n_codes = 8
codebooks = [
    np.linspace(-1.0, 1.0, n_codes),  # level 1: coarse
    np.linspace(-0.5, 0.5, n_codes) * 0.5,  # level 2: medium
    np.linspace(-0.25, 0.25, n_codes) * 0.25,  # level 3: fine
]
test_values = [0.73, -0.45, 0.12, 0.95, -0.88]
print("{:>10s} {:>12s} {:>14s} {:>10s}".format("Original", "Codes", "Reconstructed", "Error"))
for v in test_values:
    codes = rvq_encode(v, codebooks)
    recon = rvq_decode(codes, codebooks)
    print("  {:>8.3f} {:>12s} {:>14.4f} {:>10.4f}".format(
        v, str(codes), recon, abs(v - recon)))

# Audio vs text token rates
print("\nToken rate comparison:")
print("{:<25s} {:>15s}".format("Source", "Tokens/second"))
for row in [
    ("Text (GPT-4, ~3/word)",       "~15"),
    ("Whisper (compressed)",         "50"),
    ("EnCodec 1.5kbps (2 cb)",       "150"),
    ("EnCodec 6kbps (8 cb)",         "600"),
    ("Raw audio (16kHz, 1 sample)",  "16,000"),
]:
    print("  {:<25s} {:>15s}".format(*row))
```

### Papers
- Radford et al., "Robust Speech Recognition via Large-Scale Weak Supervision" (Whisper, 2022)
- Defossez et al., "High Fidelity Neural Audio Compression" (EnCodec, 2022)
- Wang et al., "Neural Codec Language Models are Zero-Shot Text to Speech Synthesizers" (VALL-E, 2023)
- Copet et al., "Simple and Controllable Music Generation" (MusicGen, 2023)

### Study Materials
- OpenAI Whisper model card and GitHub repository
- Hugging Face EnCodec documentation
- "Audio Signal Processing for ML" course (YouTube/Valerio Velardo)

### Common Misconceptions
- "Mel spectrograms lose information" -- the mel filterbank loses phase information (which FFT discards anyway for power spectrum) but preserves all perceptually relevant frequency content.
- "EnCodec tokens are just audio chunks" -- they are codebook indices from quantized neural latents, not raw sample values. They require the EnCodec decoder to reconstruct audio.

### Read Next
- 10.8 Any-to-Any Models (audio and text tokens mixed in a unified model)
- 7.2 Constrained Decoding (controlling audio token generation)
- 10.7 Video Understanding (audio as one modality in multimodal video models)

---

## 10.7 Video Understanding

### L1 -- 5-Minute Intuition
Video is just a sequence of images through time. The naive approach: run a ViT on each frame independently. The problem: at 8 frames/second and 196 patches per frame, 1 second of video is already 1568 tokens -- and temporal relationships between frames are invisible to per-frame encoding. Temporal attention layers that connect the same patch position across frames fix this, but the quadratic cost in total tokens becomes brutal. Most practical video models use factored (spatial then temporal) attention or selectively sparse sampling.

### L2 -- Engineer's Model
**Token count**: for a T-second clip at F fps, H x W resolution, patch size P: N = T * F * (H/P) * (W/P). At 1fps, 224x224, P=16: 196 tokens/second. At 8fps: 1568 tokens/second. At 24fps: 4704 tokens/second.

**Full 3D attention (ViViT style)**: self-attention over all T*N_spatial tokens jointly. O((T*N)^2) -- prohibitively expensive for >2s clips.

**Factored spatial-temporal attention**: first apply spatial attention within each frame (T independent N^2 attention operations), then apply temporal attention along the time axis for each spatial position (N independent T^2 attention operations). Cost: T*N^2 + N*T^2, much cheaper than (T*N)^2 when T and N are both large.

**Video generation**: tokenize each frame into VQ-VAE latent codes (discrete visual tokens), then model the sequence of tokens causally (VideoGPT) or with diffusion (Sora, Lumiere). Sora uses a "spacetime patch" tokenizer -- video volumes are divided into 3D patches, each encoded as a single token.

### L3 -- Full Math
Token count: N_vid = T * F * (H/P)^2. Example: 2s, 8fps, 256x256, P=16 -> 2*8*(16)^2 = 4096 tokens.

Factored attention cost ratio vs full 3D:
```
Factored: T*N_s^2 + N_s*T^2  (N_s = spatial tokens per frame)
Full 3D:  (T*N_s)^2

Ratio = (T*N_s^2 + N_s*T^2) / (T*N_s)^2 = 1/T + 1/N_s
```

For T=8, N_s=196: ratio = 1/8 + 1/196 ~ 0.13 -- factored is ~8x cheaper.

Tubelet embedding (ViViT): instead of per-frame patches, extract 3D patches of shape (t, p, p) across time. This immediately connects temporal context within each token.

### L4 -- Research & History
- **ViViT (Arnab et al., 2021)**: Video Vision Transformer; introduced four factorization strategies for video attention.
- **TimeSformer (Bertasius et al., 2021)**: divided space-time attention; widely used in video understanding.
- **VideoMAE (Tong et al., 2022)**: masked autoencoding on video with extremely high masking (90-95%); temporal redundancy makes video much easier to reconstruct than images.
- **Sora (OpenAI, 2024)**: video generation via spacetime patches + DiT; demonstrated consistent minutes-long video generation.
- **V-JEPA (Bardes et al., 2024)**: video JEPA; predicts representations of masked video regions from context.

**Common misconception**: "Video models just run ViT on each frame." Frame-by-frame ViT has no temporal information -- it can't distinguish motion from static scenes. Temporal attention is essential for any task involving change over time.

### L5 -- Runnable Python

```python
import numpy as np

def video_token_count(duration_s, fps=8, height=224, width=224, patch_size=16):
    """Total visual tokens for a video clip."""
    n_frames = int(duration_s * fps)
    tokens_per_frame = (height // patch_size) * (width // patch_size)
    return n_frames, tokens_per_frame, n_frames * tokens_per_frame

def factored_attention_cost(n_frames, n_spatial):
    """Compare factored vs full 3D attention operation count."""
    full_cost    = (n_frames * n_spatial) ** 2
    spatial_cost = n_frames * (n_spatial ** 2)
    temporal_cost = n_spatial * (n_frames ** 2)
    factored_cost = spatial_cost + temporal_cost
    return full_cost, factored_cost, full_cost / factored_cost

# Token counts
print("Video token counts:")
print("{:>8s} {:>6s} {:>8s} {:>10s} {:>14s}".format(
    "Dur(s)", "FPS", "Frames", "N/frame", "Total tokens"))
for dur in [1, 4, 16]:
    for fps in [4, 8, 24]:
        n_f, n_s, total = video_token_count(dur, fps=fps, height=224, width=224, patch_size=16)
        print("  {:>6d} {:>6d} {:>8d} {:>10d} {:>14,}".format(dur, fps, n_f, n_s, total))

# Factored vs full 3D attention
print("\nFactored vs full 3D attention (224x224/16, variable clip length):")
print("{:>8s} {:>10s} {:>14s} {:>14s} {:>10s}".format(
    "Frames", "N_spatial", "Full 3D ops", "Factored ops", "Speedup"))
n_spatial = (224 // 16) ** 2  # 196
for n_frames in [4, 8, 16, 32, 64]:
    full, factored, ratio = factored_attention_cost(n_frames, n_spatial)
    print("  {:>6d} {:>10d} {:>14,} {:>14,} {:>9.1f}x".format(
        n_frames, n_spatial, full, factored, ratio))

# VideoMAE masking
print("\nVideoMAE: masking ratio vs effective information per step")
n_patches_3d = 8 * 14 * 14  # 8 temporal, 14x14 spatial (ViT-B/16)
for mask_ratio in [0.75, 0.90, 0.95]:
    n_visible = int(n_patches_3d * (1 - mask_ratio))
    print("  mask={:.0f}%: {:,} total 3D patches, {:3d} visible (encoder input)".format(
        mask_ratio * 100, n_patches_3d, n_visible))

# Spacetime patch tokenizer (Sora-style)
print("\nSpacetime patch tokenizer (Sora style):")
print("{:>8s} {:>8s} {:>10s} {:>12s} {:>14s}".format(
    "Res", "Dur(s)", "FPS", "Patch(t,p,p)", "Token count"))
for res, dur, fps, t_patch, p_patch in [
    (256,  1,  8,  1, 16),
    (512,  4,  8,  2, 16),
    (1024, 4, 24,  2, 16),
]:
    n_t = int(dur * fps) // t_patch
    n_s = (res // p_patch) ** 2
    total = n_t * n_s
    print("  {:>6d} {:>8d} {:>10d} {:>12s} {:>14,}".format(
        res, dur, fps, "({},{},{})".format(t_patch, p_patch, p_patch), total))
```

### Papers
- Arnab et al., "ViViT: A Video Vision Transformer" (2021)
- Bertasius et al., "Is Space-Time Attention All You Need for Video Understanding?" (TimeSformer, 2021)
- Tong et al., "VideoMAE: Masked Autoencoders are Data-Efficient Learners for Self-Supervised Video Pre-Training" (2022)
- Bardes et al., "Revisiting Feature Prediction for Learning Visual Representations from Video" (V-JEPA, 2024)

### Study Materials
- Hugging Face VideoMAE model page
- PyTorchVideo library documentation
- Sora technical report (openai.com/sora)

### Common Misconceptions
- "Video models need all frames" -- most video understanding tasks can be solved by sampling 4-8 frames uniformly from the clip. Dense frame sampling mainly helps for fine-grained motion tasks (action recognition at high speed).
- "Temporal redundancy is a problem to solve" -- VideoMAE exploits it as a feature: 90% masking still provides enough information because adjacent frames are nearly identical. This makes video SSL much cheaper than image SSL per token.

### Read Next
- 10.2 ViT (video models extend ViT to the temporal dimension)
- 10.6 Audio & Speech (audio is the other modality in video understanding)
- 10.8 Any-to-Any Models (unified models that process video, audio, and text)

---

## 10.8 Any-to-Any / Unified Multimodal Models

### L1 -- 5-Minute Intuition
Why have separate models for text, images, audio, and video? Unified multimodal models tokenize all modalities into a single discrete vocabulary and train one autoregressive model over the combined stream. Image tokens, audio tokens, and text tokens become interchangeable -- the model can generate any modality from any other. Chameleon, from Meta, takes this approach for images and text. GPT-4o and Gemini are also single models across modalities, but neither is published as using one discrete vocabulary. The core challenge: keeping all modalities balanced during training so the model doesn't collapse to text.

### L2 -- Engineer's Model
**Unified tokenization**: image patches -> VQ-VAE discrete codes (e.g., 8192-token image codebook); audio -> EnCodec codes (1024-token codebook per level); text -> BPE (32k-vocab). Everything lands in a flat token stream.

**Architecture**: a single autoregressive Transformer over the combined vocabulary. Position embeddings must handle 2D (image) and 1D (text, audio) structure simultaneously.

**Training**: interleave modalities in the training corpus. Risk: text is overrepresented in internet data -- the model defaults to text mode. Fix: upsample image and audio data, use modality-conditional dropout.

**Chameleon (Meta, 2024)**: 7B-34B model; image and text tokens share the same vocabulary and positional encoding. Training instability at scale requires careful norm placement (query-key norm).

**GPT-4o**: processes text, images, and audio natively in a single model; responds in real-time with voice, seeing screen content. Exact architecture undisclosed.

### L3 -- Full Math
Unified vocabulary size: V = V_text + V_image + V_audio = 32000 + 8192 + 8192 = 48,384 (approximate; implementations vary). Here V_audio is 8 EnCodec codebooks x 1024 entries each; the L5 demo keeps only two of them.

Any-to-any generation: given a sequence of mixed-modality tokens x_1, ..., x_n, generate x_{n+1}, ..., x_{n+k} where each x_i belongs to any modality's vocabulary. The model is trained with standard cross-entropy: L = -sum_i log P(x_i | x_{<i}).

Token-type prediction accuracy matters: the model must know when to switch from generating image tokens to text tokens. This is typically handled by special boundary tokens (<image_start>, <image_end>, <audio_start>, etc.).

### L4 -- Research & History
- **Unified-IO (Lu et al., 2022)**: early unified model for vision and language tasks (images, text, boxes, masks) with a single Transformer; Unified-IO 2 (2023) added audio, video and action.
- **Chameleon (Team Chameleon, Meta 2024)**: early token interleaving; revealed training instability at scale.
- **GPT-4o (OpenAI, 2024)**: native multimodal; end-to-end audio without cascaded ASR.
- **Gemini 1.5 (Google, 2024)**: 1M+ token context across modalities.
- **AnyGPT (Zhan et al., 2024)**: discretizes speech, music, images into tokens; one GPT over all modalities.
- **Show-o (2024)**: unified diffusion + autoregression for image understanding and generation.

**Common misconception**: "Any-to-any models just chain specialized models together." Cascade systems (ASR -> LLM -> TTS) lose information at each handoff (emotion in voice, prosody). Truly unified models capture cross-modal relationships that cascades cannot -- a unified model can generate an angry voice response because it understood the emotional context of the image, not just the text transcription.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

# Unified token vocabulary (only 2 of the 8 EnCodec codebooks, so the total is below L3's)
VOCABS = {
    "Text (BPE)":              32000,
    "Image VQ-VAE (16x16 cb)":  8192,
    "Audio EnCodec L1":         1024,
    "Audio EnCodec L2":         1024,
    "Special tokens":             64,
}
total_vocab = sum(VOCABS.values())

print("Unified multimodal vocabulary:")
offset = 0
for modality, size in VOCABS.items():
    print("  {:30s} {:>6,} tokens  (ids {:>6,} - {:>6,})".format(
        modality, size, offset, offset + size - 1))
    offset += size
print("  {:30s} {:>6,} tokens".format("TOTAL", total_vocab))

# Token stream example: interleaved image + text + audio
print("\nSample unified token stream:")
stream = [
    ("<image_start>",    "special"),
    ("img_3847",         "image"),
    ("img_1204",         "image"),
    ("img_7531",         "image"),
    ("...576 more...",   "image"),
    ("<image_end>",      "special"),
    ("Describe",         "text"),
    ("this",             "text"),
    ("image",            "text"),
    (":",                "text"),
    ("A",                "text"),
    ("sunset",           "text"),
    ("over",             "text"),
    ("the",              "text"),
    ("ocean",            "text"),
    ("<audio_start>",    "special"),
    ("aud_0412",         "audio_L1"),
    ("aud_0918",         "audio_L2"),
    ("<audio_end>",      "special"),
]
modality_colors = {
    "special": "SPEC",
    "image":   "IMG ",
    "text":    "TXT ",
    "audio_L1": "AUD1",
    "audio_L2": "AUD2",
}
for token, mtype in stream[:12]:
    print("  [{}] {}".format(modality_colors[mtype], token))
print("  ...")

# Modality balance in training data
print("\nModality token balance challenge:")
print("{:<25s} {:>15s} {:>18s}".format("Source", "Tokens/example", "Typical web ratio"))
balance = [
    ("Text (avg doc)",       "~500 tokens",    "Very overrepresented"),
    ("Image (256x256 VQ)",   "~256 tokens",    "Moderate"),
    ("Audio (30s EnCodec)",  "~18,000 tokens", "Underrepresented"),
    ("Video (4s @ 8fps)",    "~6,272 tokens",  "Underrepresented"),
]
for row in balance:
    print("  {:<25s} {:>15s} {:>18s}".format(*row))

# Cross-modal generation pathways
print("\nCross-modal generation pathways:")
pathways = [
    ("image + text prompt",  "->", "text caption"),
    ("audio",                "->", "text transcript"),
    ("text",                 "->", "image tokens -> VQ-decode -> image"),
    ("image",                "->", "audio description + TTS tokens"),
    ("video frames + audio", "->", "text summary"),
]
for src, arrow, tgt in pathways:
    print("  {:25s} {} {}".format(src, arrow, tgt))
```

### Papers
- Team Chameleon, "Chameleon: Mixed-Modal Early-Fusion Foundation Models" (Meta, 2024)
- Zhan et al., "AnyGPT: Unified Multimodal LLM with Discrete Sequence Modeling" (2024)
- Lu et al., "Unified-IO 2: Scaling Autoregressive Multimodal Models with Vision, Language, Audio, and Action" (2023)

### Study Materials
- GPT-4o system card (openai.com)
- Gemini technical report (google.com)
- Hugging Face "Multimodal Models" course module

### Common Misconceptions
- "Any-to-any is just a wrapper around multiple specialized models" -- the unified model has cross-modal attention at every layer; it's architecturally different from a pipeline.
- "VQ-VAE tokens are lossy in a damaging way" -- for generation purposes, the perceptual loss from tokenization is designed to be imperceptible. The codebook is trained to minimize perceptual similarity, not pixel-level MSE.

### Read Next
- 10.4 VLMs (the understood-and-generation subset of any-to-any models)
- 10.6 Audio & Speech (one modality in the unified stream)
- 10.5 Diffusion Models (an alternative generation mechanism vs. discrete token prediction)

---

## 10.9 JEPA & World Models

### L1 -- 5-Minute Intuition
LeCun's thesis: next-token prediction is the wrong objective for intelligence. Predicting pixels forces the model to generate high-frequency details (texture, lighting) that carry no semantic content, wasting capacity and making training unstable. JEPA (Joint Embedding Predictive Architecture) avoids this: instead of predicting the pixels of a masked region, predict its representation. The model learns what things are (abstract representation) without wasting effort on what they look like in detail. A world model built this way learns predictable structure, not noise.

### L2 -- Engineer's Model
**JEPA structure**: two encoders with the same architecture -- a context encoder and a target encoder whose weights are an EMA copy of the context encoder's. Given an image, mask some patches. Context encoder encodes the visible patches. A predictor network takes context representations + mask positions and predicts representations of the masked regions. The target encoder (no gradient) produces the ground truth representations. Loss: a distance between predicted and target representations (average squared L2 in the I-JEPA paper; its released code, like the L5 demo, uses smooth L1).

**Key difference from MAE**: MAE predicts pixels (decoder maps to pixel values). I-JEPA predicts features (predictor maps to the target encoder's feature space). Pixel prediction requires the model to "hallucinate" texture and color -- representation prediction only requires semantic correctness.

**V-JEPA**: same idea applied to video clips. Mask large spatiotemporal regions (not random patches). The model must predict abstract motion and object trajectories, not pixel values.

**World model connection**: a world model predicts the future state of an environment given the current state and an action. In representation space: next_state_repr = f(current_state_repr, action). This is exactly the JEPA structure. LeCun argues this is the right path to human-level AI: a system that models the world's predictable structure in abstract space.

### L3 -- Full Math
JEPA loss:

```
L_JEPA = (1/|M|) * sum_{m in M} ||predict(context_repr, mask_pos_m) - sg(target_repr_m)||^2
```

where sg = stop-gradient (no gradient flows through target encoder), and target_repr_m is the EMA target encoder's output for the m-th masked region.

EMA update for target encoder: theta_target <- tau * theta_target + (1 - tau) * theta_online. Typical tau = 0.996-0.999.

How it avoids collapse without negatives: the two branches are asymmetric. The target encoder gets no gradient and is a slow EMA copy, and only the context side has a predictor. Varied mask positions alone would not prevent it: an encoder that maps everything to one constant makes every target that constant, and the loss is zero.

The energy-based perspective: JEPA is minimizing an energy function E(x, y) = ||predict(x_visible) - encode(x_masked)||^2. The EMA target prevents collapse.

### L4 -- Research & History
- **LeCun "A Path Towards Autonomous Machine Intelligence" (2022)**: architectural blueprint for world models; JEPA as the foundation.
- **I-JEPA (Assran et al., FAIR 2023)**: image JEPA; linear probe performance matches or exceeds MAE with fewer training epochs.
- **V-JEPA (Bardes et al., FAIR 2024)**: video JEPA with spatiotemporal masking; strong transfer without pixel reconstruction.
- **V-JEPA 2 (2025)**: 1B parameter video world model; action-conditioned prediction for robotics.
- **MC-JEPA (Bardes et al., 2023)**: one shared encoder learns motion (optical flow) and content features together.

**Common misconception**: "JEPA is just BYOL applied to masked patches." BYOL predicts the full image representation; JEPA predicts masked-region representations conditioned on context positions -- it's localized and spatial, enabling the predictor to learn spatial relationships between regions.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

def ema_update(target_params, online_params, tau=0.996):
    """Exponential moving average update: target <- tau*target + (1-tau)*online."""
    return tau * target_params + (1 - tau) * online_params

def jepa_loss(predicted_reprs, target_reprs):
    """Smooth L1 loss between predicted and target representations (no gradient for target)."""
    diff = predicted_reprs - target_reprs
    # Smooth L1 (Huber): L1 for |x|>1, L2 for |x|<=1
    abs_diff = np.abs(diff)
    loss_per_elem = np.where(abs_diff < 1.0, 0.5 * diff**2, abs_diff - 0.5)
    return float(np.mean(loss_per_elem))

def pixel_reconstruction_loss(predicted_pixels, target_pixels):
    """Standard MSE in pixel space -- includes all texture/noise."""
    return float(np.mean((predicted_pixels - target_pixels) ** 2))

# Show why pixel reconstruction is harder: high-frequency noise dominates
d_repr = 256  # representation space dimension
n_patches = 49  # masked patches (25% of 196)

# Target: semantic representation (smooth, low-frequency)
target_repr = rng.normal(0, 1, (n_patches, d_repr)).astype(np.float32) * 0.5

# Target: pixels = representation projection + high-freq texture noise
W_decode = rng.normal(0, 1, (d_repr, 768)).astype(np.float32)  # 768 pixels per patch
semantic_signal = target_repr @ W_decode / np.sqrt(d_repr)
texture_noise   = rng.normal(0, 2.0, (n_patches, 768)).astype(np.float32)  # strong noise
target_pixels   = semantic_signal + texture_noise

# Predictor that captures the semantic signal well but ignores texture
predicted_repr  = target_repr + 0.1 * rng.normal(0, 1, target_repr.shape).astype(np.float32)
predicted_pixels = semantic_signal + rng.normal(0, 2.0, (n_patches, 768)).astype(np.float32)

loss_jepa = jepa_loss(predicted_repr, target_repr)
loss_pixel = pixel_reconstruction_loss(predicted_pixels, target_pixels)

print("JEPA vs pixel reconstruction losses:")
print("  JEPA (repr space):   {:.4f}  (predictor nails semantics)".format(loss_jepa))
print("  Pixel MSE:           {:.4f}  (dominated by texture noise)".format(loss_pixel))
print()
print("Why this matters: a model trying to minimize pixel MSE spends most capacity")
print("  learning texture, lighting, and high-freq noise that carries no semantic content.")
print("  JEPA sidesteps this entirely -- only semantic structure is predicted.")

# EMA target encoder convergence
print("\nEMA target encoder update (tau=0.996):")
online = rng.normal(0, 1, 5).astype(np.float32)
target = np.zeros(5, dtype=np.float32)
print("  Step 0:  online={} target={}".format(online.round(3).tolist(), target.round(3).tolist()))
for step in [1, 10, 100, 500, 1000]:
    for _ in range(step - (0 if step == 1 else [0,1,10,100,500][([1,10,100,500,1000].index(step))])):
        target = ema_update(target, online)
    print("  Step {:4d}: target={}".format(step, target.round(3).tolist()))

# JEPA masking strategies
# Settings and scores from the I-JEPA paper, Table 6
print("\nI-JEPA masking strategies (score = ImageNet linear probe, 1% of labels):")
n_patches_total = 196
for strategy, mask_pct, context_pct, note in [
    ("Multi-block mask",   17.5, 25, "4 targets this size (paper default, 54.2%)"),
    ("Random mask",        60,   40, "MAE-style; far worse for JEPA (17.6%)"),
    ("Block mask",         60,   40, "One big target; also far worse (20.2%)"),
]:
    n_target  = round(n_patches_total * mask_pct / 100)
    n_context = round(n_patches_total * context_pct / 100)
    print("  {:20s}: target={:3d}, context={:3d} -- {}".format(
        strategy, n_target, n_context, note))

# World model: action-conditioned state prediction
print("\nWorld model (action-conditioned JEPA):")
d_state, d_action = 512, 64
state_repr  = rng.normal(0, 1, d_state).astype(np.float32)
action      = rng.normal(0, 1, d_action).astype(np.float32)
W_transition = rng.normal(0, 1 / np.sqrt(d_state + d_action), (d_state + d_action, d_state)).astype(np.float32)
state_action = np.concatenate([state_repr, action])
next_state_pred = np.tanh(state_action @ W_transition)
print("  Current state repr:  shape={}, norm={:.3f}".format(state_repr.shape, float(np.linalg.norm(state_repr))))
print("  Action:              shape={}, norm={:.3f}".format(action.shape, float(np.linalg.norm(action))))
print("  Predicted next repr: shape={}, norm={:.3f}".format(next_state_pred.shape, float(np.linalg.norm(next_state_pred))))
print("  This is the JEPA predictor applied to a world model: predict future state repr,")
print("  not future pixels -- enabling efficient planning in representation space.")
```

### Papers
- LeCun, "A Path Towards Autonomous Machine Intelligence" (2022)
- Assran et al., "Self-Supervised Learning from Images with a Joint-Embedding Predictive Architecture" (I-JEPA, 2023)
- Bardes et al., "Revisiting Feature Prediction for Learning Visual Representations from Video" (V-JEPA, 2024)
- Bardes et al., "MC-JEPA: A Joint-Embedding Predictive Architecture for Self-Supervised Learning of Motion and Content Features" (2023)

### Study Materials
- LeCun's ICLR 2022 keynote (YouTube)
- FAIR I-JEPA and V-JEPA GitHub repositories
- Yann LeCun's blog "Objective-Driven AI: Towards AI Systems that can Learn, Remember, Reason, and Plan"

### Common Misconceptions
- "JEPA requires contrastive negatives to prevent collapse" -- unlike SimCLR, JEPA uses an EMA target encoder (stop-gradient) and a predictor to prevent collapse without any negatives. Varied mask positions alone would not be enough.
- "Next-token prediction is equivalent to JEPA for text" -- for text, tokens are already abstract (semantic units, not pixels). LeCun's critique applies mainly to continuous modalities where the raw signal has high-frequency irrelevant variation.

### Read Next
- 10.1 Self-Supervised Learning (JEPA as one SSL paradigm; compare to MAE and contrastive)
- 10.7 Video Understanding (V-JEPA extends JEPA to temporal prediction)
- A.3 Agent design (world models enable lookahead planning in agentic systems -- planning via ReAct / ToT / LATS)
