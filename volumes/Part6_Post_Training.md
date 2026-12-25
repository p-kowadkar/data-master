# Part 6 -- Post-Training: Alignment & Instruction

> What turns a next-token predictor into an assistant. These twelve nodes cover the full post-training stack: why base models don't follow instructions (6.1), SFT with instruction tuning and chat templates (6.2), minimum RL background for RLHF (6.3), preference data collection (6.4), reward modeling (6.5), RLHF with PPO (6.6), RLAIF and Constitutional AI (6.7), direct preference optimization methods (6.8), sampling-based alignment (6.9), reasoning via verifiable rewards (6.10), LLM-as-a-Judge evaluation (6.11), and alignment concepts including sycophancy and jailbreaks (6.12).
>
> Picks up directly from `Part5_Language_Modeling_Pretraining.md` (base model training) and feeds into `Part7_Inference_Decoding_Serving.md` (serving the aligned model).

---

## 6.1 The Base-to-Assistant Gap

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[5.1 The Pretraining Objective]], [[5.8 Base-Model Evaluation]]
**Builds toward:** [[6.2 Supervised Fine-Tuning]], [[6.6 RLHF]]

---

### L1

A base language model has one goal: predict the next token. When you prompt it with "What is the capital of France?", it doesn't know that you want an answer. From its perspective, this looks like the beginning of a web page or a conversation -- and the most likely next tokens might be "What is the capital of Germany?", or "I don't know", or "Paris, which lies on the Seine river" -- or even another question, continuing a quiz template.

This is the **base-to-assistant gap**: the model has learned the distribution of text on the internet, but that distribution includes all kinds of text, not just helpful answers to questions. To make the model actually answer questions, follow instructions, and behave like an assistant, you need to do additional training on top of the base model.

Post-training has three main stages (though different labs vary the recipe):

1. **Supervised Fine-Tuning (SFT)**: train on examples of the behavior you want -- question-answer pairs, instruction-response pairs, conversations. The model learns "when someone asks a question this way, I should respond this way."

2. **Preference learning (RLHF or DPO)**: given multiple possible responses, train the model to prefer the ones humans rate higher -- more helpful, more accurate, less harmful.

3. **Safety fine-tuning**: train the model to refuse harmful requests and to behave appropriately on sensitive topics.

---

### L2

**Why base models don't follow instructions.** The pretraining objective (next-token prediction) trains the model on the entire internet. The internet contains instructions followed by responses, but also: instructions followed by more instructions (forum threads), instructions followed by wrong answers, instructions followed by advertisements. The model has learned all of these continuation patterns.

**The distribution shift.** A base model trained on web text sees prompts like "Explain X" in contexts like:
- A Wikipedia article that starts with "Explain" (continues as an encyclopedia)
- A Stack Overflow question (continues with another person's clarifying question)
- A blog post (continues with an essay)
- A Q&A dataset (continues with a correct answer)

All of these are in-distribution. The base model assigns probability to all of them, which means it can produce any of these behaviors depending on subtle prompt wording.

**What SFT does.** SFT trains the model on a curated dataset of (instruction, response) pairs. The response tokens are always in the "assistant" style -- helpful, direct, accurate. After SFT, the model strongly associates question-format prompts with assistant-format responses.

**What RLHF adds.** SFT teaches format and style. RLHF adds quality ranking -- among all plausible assistant-style responses, the model learns to prefer the ones that humans rate as better. SFT can produce responses that sound like an assistant but are factually wrong, verbose, or unhelpful; RLHF corrects these.

---

### L3

**Formal framing.** Let P_base be the base model distribution. Let P_target be the distribution of high-quality assistant responses. The post-training problem is: find a model P_ft such that:

    P_ft(y | x_instruction) ≈ P_target(y | x_instruction)

subject to: P_ft doesn't diverge too much from P_base (to preserve the base model's capabilities).

The KL divergence constraint D_KL(P_ft ‖ P_base) < ε is made explicit in RLHF (the KL penalty term) and implicit in SFT (which starts from P_base and takes relatively few gradient steps).

**Why the KL constraint matters.** Unconstrained optimization toward P_target would catastrophically forget the base model's capabilities. Pretraining took 10^23-10^24 FLOPs to build broad knowledge and capabilities; post-training should reshape behavior without erasing that foundation. In practice, SFT runs for 1-3 epochs on a small dataset; the tiny number of gradient steps limits forgetting.

**The format vs. content distinction.** SFT primarily teaches format (respond as an assistant, follow the template, be concise). RLHF primarily teaches content quality (be accurate, avoid harmful outputs, prefer better explanations). This distinction is useful but fuzzy -- format affects content (a response that goes on for 10 paragraphs is also lower quality).

---

### L4

**The InstructGPT paper (Ouyang et al., 2022).** The first published demonstration that RLHF applied to a GPT base model produced dramatically better assistant behavior. The 1.3B InstructGPT model was preferred by human raters over the 175B GPT-3 base model. This established the post-training paradigm used by virtually all modern assistants.

**Scaling and the alignment tax.** Early work found that alignment sometimes slightly reduced capability on certain benchmarks (the "alignment tax"). Later work (RLHF at larger scale, better SFT data) reduced this gap. Modern aligned models (GPT-4, Claude 3) are generally better than their base counterparts on most benchmarks.

**The assistant persona hypothesis.** One interpretation: SFT doesn't teach new capabilities -- it teaches the model to "role-play" as a helpful assistant, and in that role, it accesses capabilities the base model already had. This is supported by the observation that base models can often be prompted to produce assistant-like behavior with the right few-shot examples.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

def softmax(logits):
    logits = logits - logits.max()
    e = np.exp(logits)
    return e / e.sum()

# Simulate the base-to-assistant gap.
# Given: "Please explain how neural networks learn."
# What completion styles does a base model assign probability to?
# What does an assistant model assign probability to?

continuation_styles = [
    "Direct explanation",
    "More questions (quiz template)",
    "Wikipedia-style article",
    "Paper abstract continuation",
    "Another instruction (dataset template)",
    "Code example",
    "Off-topic continuation",
]

# Base model: trained on web text -- assigns non-trivial probability to all styles
# because all styles exist in pretraining data after instruction-like prompts
base_logits = np.array([1.8, 1.4, 2.1, 1.3, 1.5, 1.2, 0.8])

# After SFT on instruction-response pairs: strongly favors direct explanation
# Other styles are still possible but much less likely
sft_logits = np.array([4.5, 0.2, 1.1, 0.5, -0.5, 0.8, -1.0])

# After RLHF on top of SFT: further refined -- even better quality signal
# Similar style distribution to SFT but better within-style quality
rlhf_logits = np.array([5.2, -0.3, 0.8, 0.2, -1.5, 0.6, -2.0])

base_probs = softmax(base_logits)
sft_probs  = softmax(sft_logits)
rlhf_probs = softmax(rlhf_logits)

print("Prompt: 'Please explain how neural networks learn.'\n")
print("%-32s | Base model | After SFT | After RLHF" % "Continuation style")
print("-" * 72)
for style, bp, sp, rp in zip(continuation_styles, base_probs, sft_probs, rlhf_probs):
    best = ""
    if bp == base_probs.max():  best += " <-base"
    print("  %-30s | %10.3f | %9.3f | %10.3f%s" % (style, bp, sp, rp, best))

print()
print("Base model: spreads probability across all valid web-text continuations.")
print("After SFT:  strongly concentrates on direct explanation.")
print("After RLHF: further concentrates; out-of-style options nearly zero.")
print()

# Quantify the gap: entropy of the distribution
def entropy(p):
    p = p[p > 0]
    return float(-np.sum(p * np.log(p)))

print("Distribution entropy (lower = more focused on desired behavior):")
print("  Base model: %.3f nats" % entropy(base_probs))
print("  After SFT:  %.3f nats" % entropy(sft_probs))
print("  After RLHF: %.3f nats" % entropy(rlhf_probs))
print()
print("Each post-training stage reduces entropy (increases confidence about behavior),")
print("but the base model's entropy is already informative -- it knows what text follows")
print("instruction-like prompts. SFT just narrows which type of text is targeted.")
```

---

### Common misconceptions

**"Base models have no instruction-following ability."** Base models have seen instruction-response pairs during pretraining and can follow instructions in some contexts. GPT-3 could do few-shot instruction following without any fine-tuning. The issue is reliability and calibration -- a base model will follow instructions sometimes and continue as a wiki article other times depending on prompt wording. SFT makes it reliable.

**"RLHF is the only difference between base and assistant models."** Modern post-training stacks involve multiple stages: SFT (multiple rounds), preference learning (DPO, RLHF, or RLAIF), constitutional principles, safety training, and sometimes specialized capability training (tool use, coding, math). The full stack is proprietary and varies across labs.

**"More post-training always makes models better."** Excessive SFT on low-quality data degrades capability. Excessive RLHF (too many RL steps, too high reward coefficient) can produce models that are sycophantic (optimizing for human approval rather than accuracy) or excessively cautious. Post-training requires careful calibration.

**"Post-training teaches the model new knowledge."** Post-training primarily reshapes behavior and access patterns. Factual knowledge comes from pretraining. You can't add knowledge about an event that happened after pretraining via SFT; you'd need to include it in pretraining data or use retrieval.

---

### Papers

- Ouyang, L., et al. -- Training language models to follow instructions with human feedback. *NeurIPS 2022*. arXiv:2203.02155. InstructGPT; the first RLHF-aligned GPT model; established the SFT+RLHF pipeline.
- Wei, J., et al. -- Finetuned Language Models Are Zero-Shot Learners. *ICLR 2022*. arXiv:2109.01652. FLAN; showed instruction-tuning enables zero-shot generalization.
- Mishra, S., et al. -- Cross-Task Generalization via Natural Language Crowdsourcing Instructions. *ACL 2022*. arXiv:2104.08773. NATURAL INSTRUCTIONS; instruction tuning at multi-task scale.

---

### Read next

- [[6.2 Supervised Fine-Tuning]] -- the first and most critical post-training stage.
- [[6.6 RLHF]] -- the reward-based stage that refines quality after SFT.

---

## 6.2 Supervised Fine-Tuning

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[6.1 The Base-to-Assistant Gap]], [[5.1 The Pretraining Objective]]
**Builds toward:** [[6.6 RLHF]], [[6.8 Direct Preference Methods]]

---

### L1

Supervised Fine-Tuning (SFT) is the most direct way to teach a model new behavior: show it examples of what you want, and train it to reproduce those examples. For language models, SFT means collecting a dataset of (instruction, response) pairs written or curated by humans, and training the model to predict the response tokens given the instruction tokens.

The key mechanic that makes SFT different from pretraining: the loss is computed only on the response (assistant) tokens, not on the instruction (user/system) tokens. This is called "response masking." The model is trained to generate responses, not to complete user prompts.

---

### L2

**The SFT dataset.** Examples in an SFT dataset look like:

    User: How do I sort a list in Python?
    Assistant: You can sort a list using the built-in `sorted()` function or the `.sort()` method...

The dataset typically has 10,000 to 1,000,000 such examples, spanning diverse tasks: question answering, coding, writing, summarization, math, roleplay.

**Response masking.** During SFT training, the cross-entropy loss is computed only at positions where the target token is an assistant token:

    L_SFT = -(1 / |A|) sum_{t in A} log P(x_t | x_{<t})

where A is the set of assistant token positions. User and system tokens are excluded.

**Why mask?** If you trained on all tokens, the model would learn to predict user messages from prior assistant messages -- exactly the wrong direction. You'd create a model that's good at generating questions, not answers.

**Multi-turn conversations.** SFT can include multi-turn conversations with multiple user/assistant exchanges. Each assistant turn is included in the loss; each user turn is masked. This teaches the model to maintain context across turns.

**SFT hyperparameters.** Typical settings: 1-3 epochs (more leads to overfitting), learning rate 1e-5 to 2e-5 (much lower than pretraining), cosine decay with warmup. Models are rarely trained from scratch on SFT data -- always fine-tuning from a base model checkpoint.

**Instruction template diversity.** Training on multiple phrasings of the same task dramatically improves zero-shot generalization. A model trained on ten templates for sentiment classification ("Is this positive or negative?", "Classify the sentiment:", "Determine the reviewer's opinion:") generalizes to the eleventh; a model trained on one does not. This is the key finding from FLAN: template diversity, not just task diversity, drives generalization.

**Data formats: ShareGPT and ChatML.** Modern SFT datasets use two dominant formats. *ShareGPT format*: JSON with `role`/`value` pairs, multi-turn conversation; used by Vicuna, WizardLM, most open-source datasets. *ChatML format*: `<|im_start|>role\ncontent<|im_end|>` tokens injected into the token stream; used in OpenAI-generated data and models trained on it. At training time, apply the model's chat template to convert conversations to the format the tokenizer expects -- stored in `tokenizer_config.json` as a Jinja2 template and applied via `tokenizer.apply_chat_template(messages)`. A mismatch between training format and serving format degrades instruction-following performance significantly, because the special role-boundary tokens look like regular content instead of structural markers.

---

### L3

**The data quality vs. quantity tradeoff.** LIMA (Zhou et al., 2023) showed that 1000 carefully curated high-quality examples produced models competitive with those trained on 50,000 lower-quality examples. The finding: SFT data quality matters more than quantity. This is especially true when the base model is large and already has broad capabilities; SFT is more about "behavior unlocking" than capability building.

**Packing for efficiency.** In practice, many short conversations are packed into a single long sequence to fully utilize the context window. The loss mask ensures only assistant tokens contribute. This avoids wasting GPU compute on padding.

**The catastrophic forgetting risk.** Extended SFT on a narrow task can degrade performance on other tasks. Mitigation: use diverse SFT data covering many domains, limit epochs, and maintain a small fraction of general pretraining data during SFT (data mixing).

**The SFT-to-RLHF boundary.** RLHF requires a starting policy that's already in the right behavior regime -- if you tried RLHF directly from a base model, the policy would produce mostly incoherent outputs and the reward model's signal would be noisy. SFT provides the warm start that makes RLHF stable.

**Chain-of-thought as instruction type.** Including "let's think step by step" style reasoning examples in the instruction dataset dramatically improves performance on reasoning tasks. Chain-of-thought (CoT) instruction tuning is now standard -- FLAN-CoT includes CoT templates, and most modern instruction datasets include CoT examples for math and logic tasks.

---

### L4

**InstructGPT SFT data (2022).** OpenAI collected ~14,000 human-written demonstrations from contractors trained to write high-quality assistant responses. This small but high-quality dataset was the foundation for InstructGPT.

**FLAN-T5 (2022) and instruction template diversity.** Wei et al. showed that diversity of instruction templates mattered as much as diversity of tasks. Training on many phrasings of the same underlying task improved zero-shot generalization. FLAN-T5 covered 1836 tasks and 473 datasets.

**Alpaca (2023).** Stanford's Alpaca fine-tuned LLaMA-7B on 52,000 instruction-response pairs generated by OpenAI's text-davinci-003 ("self-instruct"). This was the first widely used open-source SFT model and demonstrated that LLM-generated data could produce competitive SFT.

**LIMA (2023).** Showed 1000 curated examples matched 52,000-example datasets. Launched the "less is more" era of SFT data curation -- subsequent work focused heavily on quality filtering rather than data collection at scale.

**WizardLM Evol-Instruct (2023).** Used a strong LLM to progressively increase instruction complexity ("add two more constraints to this question"). Showed that complexity-controlled data generation improved response quality for hard instructions.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

def softmax(logits, axis=-1):
    logits = logits - logits.max(axis=axis, keepdims=True)
    e = np.exp(logits)
    return e / e.sum(axis=axis, keepdims=True)

# SFT loss with response masking.
# Key: only compute loss on assistant tokens.

VOCAB = 50

# Simulate a packed sequence: two conversation turns concatenated.
# Roles: 0 = user/system (masked), 1 = assistant (included in loss)
packed = [
    # Turn 1
    {"tokens": [12, 5, 33, 8, 44, 2],    "role": 0},   # user: "How do I sort a list?"
    {"tokens": [7, 21, 14, 3, 41, 18, 9], "role": 1},  # assistant: "Use sorted()..."
    # Turn 2
    {"tokens": [22, 9, 35, 11, 6, 48],   "role": 0},   # user: "What about reverse sort?"
    {"tokens": [15, 3, 28, 19, 2, 33, 11, 4], "role": 1},  # assistant: "Use reverse=True..."
]

# Flatten to a sequence of (token, role) pairs
all_tokens = []
all_roles  = []
for seg in packed:
    all_tokens.extend(seg["tokens"])
    all_roles.extend([seg["role"]] * len(seg["tokens"]))

T = len(all_tokens) - 1
inputs  = all_tokens[:-1]
targets = all_tokens[1:]
target_roles = all_roles[1:]

loss_mask = np.array([1 if r == 1 else 0 for r in target_roles])

# Simulate model logits
logits = rng.normal(0, 1, (T, VOCAB))
probs  = softmax(logits)
log_probs = np.log(probs[np.arange(T), targets] + 1e-9)

# Compare: full loss vs SFT masked loss
full_loss = -log_probs.mean()
sft_loss  = -log_probs[loss_mask == 1].mean()

n_asst  = int(loss_mask.sum())
n_total = T

print("SFT response masking demo\n")
print("Sequence: %d positions | %d assistant (loss-included) | %d user/system (masked)" % (
    n_total, n_asst, n_total - n_asst))
print()
print("Full loss (all tokens):           %.4f  perplexity=%.1f" % (
    full_loss, float(np.exp(full_loss))))
print("SFT loss (assistant tokens only): %.4f  perplexity=%.1f" % (
    sft_loss, float(np.exp(sft_loss))))
print()
print("Position breakdown:")
print("  Pos | Input | Target | Role     | In loss | log P(target)")
print("  " + "-" * 58)
for i in range(n_total):
    role_str = "asst " if target_roles[i] == 1 else "user "
    in_loss  = "YES" if loss_mask[i] == 1 else "no "
    print("  %3d | %5d | %6d | %-8s | %-7s | %7.4f" % (
        i, inputs[i], targets[i], role_str, in_loss, log_probs[i]))

print()

# Simulate: effect of SFT data quality on downstream performance
print("=== SFT data quality vs quantity (LIMA finding) ===\n")
print("Simulated downstream accuracy after SFT with different datasets:\n")
print("%-35s | N examples | Quality score | Acc" % "Dataset")
print("-" * 65)

datasets = [
    ("52K auto-generated (low quality)", 52000, 0.55),
    ("50K web-scraped (mixed)",          50000, 0.65),
    ("10K human-written (moderate)",     10000, 0.75),
    ("1K curated (high quality)",         1000, 0.85),
    ("500 expert-curated",                 500, 0.80),
]
for name, n, quality in datasets:
    # Accuracy = f(quality, log(n)) -- quality matters more than n
    acc = 0.40 + 0.45 * quality + 0.05 * np.log10(max(n, 1)) / 5
    acc += rng.normal(0, 0.01)
    acc = float(np.clip(acc, 0, 1))
    print("  %-33s | %10d | %13.2f | %.3f" % (name, n, quality, acc))

print()
print("LIMA (2023) key finding: 1000 carefully curated examples")
print("outperformed 52K auto-generated examples. Quality >> quantity for SFT.")
```

---

### Common misconceptions

**"SFT teaches the model to always answer."** SFT teaches the model to answer in the training distribution style. If trained only on helpful responses, it may answer even when it shouldn't. Safety fine-tuning adds refusal behavior on top.

**"SFT requires human-written data."** LLM-generated SFT data (using a strong teacher model) is now common and competitive. Alpaca used text-davinci-003 (a GPT-3.5-series model), Vicuna used user-shared ChatGPT conversations from ShareGPT. The key constraint is the quality of the teacher model and the quality of the prompt used to generate demonstrations.

**"You need millions of SFT examples."** For a large base model with strong pretraining, 1000-10,000 high-quality examples is often sufficient to unlock the desired behavior. More data helps with coverage and robustness but shows diminishing returns. LIMA demonstrated this empirically.

**"The wrong chat template is a minor issue."** Using the wrong chat template at inference time causes distribution shift: special role-boundary tokens look like content, not structure. Performance on instruction-following benchmarks can drop 20-40%. Always use `tokenizer.apply_chat_template()` rather than manual formatting.

---

### Papers

- Ouyang, L., et al. -- Training language models to follow instructions with human feedback. arXiv:2203.02155, 2022. SFT + RLHF; the InstructGPT paper.
- Zhou, C., et al. -- LIMA: Less Is More for Alignment. *NeurIPS 2023*. arXiv:2305.11206. 1000 curated examples competitive with 52K; quality over quantity.
- Taori, R., et al. -- Alpaca: A Strong, Replicable Instruction-Following Model. Stanford Blog, 2023. LLaMA fine-tuned on 52K GPT-generated examples; accessible SFT at low cost.
- Chung, H.W., et al. -- Scaling Instruction-Finetuned Language Models (FLAN-T5). arXiv:2210.11416, 2022. Scaled instruction tuning to 1836 tasks; CoT templates.
- Xu, C., et al. -- WizardLM: Empowering Large Language Models to Follow Complex Instructions. arXiv:2304.12244, 2023. Evol-Instruct; progressively increasing instruction complexity.

---

### Read next

- [[6.3 Minimum RL Background]] -- the RL foundations behind the RLHF training loop.
- [[6.4 Preference Data]] -- collecting the pairwise preference pairs that drive RLHF and DPO.

---

## 6.3 Minimum RL Background

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[6.2 Supervised Fine-Tuning]]
**Builds toward:** [[6.6 RLHF]], [[6.10 Reasoning & RLVR]]

---

### L1

RLHF uses reinforcement learning to optimize the policy (the language model) against a reward signal. You don't need to master RL to understand RLHF, but you do need three concepts: the Markov Decision Process formalism that defines the optimization problem, the REINFORCE policy gradient that estimates gradients from sampled trajectories, and PPO's clipped objective that stabilizes updates. This node covers exactly those three, nothing more.

---

### L2

**The MDP formalism.** A Markov Decision Process is (S, A, R, T, γ): states S, actions A, reward function R(s, a), transition T(s'|s, a), discount γ. For language model RLHF: each state is the prompt plus all tokens generated so far; each action is the next token (vocabulary size = action space); the reward is a scalar assigned at the end of the sequence (from the reward model); γ ≈ 1 since sequences are short. The policy π(a|s) is the LM itself.

**REINFORCE.** The policy gradient theorem says:

    ∇_θ E_π[R] = E_π[R · ∇_θ log π_θ(a|s)]

In words: sample a trajectory (sequence of actions), observe the reward, then increase the log-probability of actions that received high reward. This is unbiased but high-variance -- a single reward signal must update all tokens that led to it.

**Baseline subtraction.** Subtract a baseline b from R before multiplying: E_π[(R - b) · ∇ log π]. This reduces variance without adding bias (b doesn't depend on the action). The standard choice is b = V(s), the expected future reward from state s. The quantity A(s, a) = Q(s, a) - V(s) is called the **advantage**: how much better is this specific action than average?

**PPO clipped surrogate.** To avoid destructively large policy updates, PPO computes the probability ratio r_t = π_new(a_t|s_t) / π_old(a_t|s_t) and clips it:

    L_clip = min(r_t · A_t, clip(r_t, 1-ε, 1+ε) · A_t)

with ε typically 0.2. When A_t > 0 (good action): caps how much we boost its probability (ratio ≤ 1+ε). When A_t < 0 (bad action): caps how much we suppress it (ratio ≥ 1-ε). This makes large policy changes unprofitable, stabilizing training.

**Actor-critic.** Actor = the policy π being trained. Critic = a separate value network V(s) that estimates expected return from each state. The critic provides the baseline and the advantage estimate without needing Monte Carlo returns. In RLHF, the critic is typically a second model initialized from the reward model.

---

### L3

**Why LLMs use token-level MDP.** The alternative -- treating each complete response as one "action" -- would require computing gradients through the full autoregressive generation process. Token-level MDP allows standard backpropagation through the policy distribution at each step, with the reward distributed across tokens via the advantage.

**Generalized Advantage Estimation (GAE).** The raw advantage A_t = r_t + γV(s_{t+1}) - V(s_t) is noisy. GAE smooths over multiple steps:

    A^GAE_t = sum_{l=0}^{inf} (γλ)^l δ_{t+l}

where δ_t = r_t + γV(s_{t+1}) - V(s_t) is the TD error and λ ∈ [0, 1] controls bias-variance tradeoff (λ=0: low variance, high bias; λ=1: low bias, high variance). RLHF typically uses λ ≈ 0.95.

**Importance sampling.** PPO's ratio r_t = π_new/π_old is an importance sampling correction. When the policy changes, trajectories sampled under π_old are reweighted by r_t to estimate expectations under π_new. The clipping prevents r_t from drifting far from 1.0, keeping the importance weights reliable.

**Why REINFORCE alone fails for LLMs.** With sequences of 512-2048 tokens and a single end-of-sequence reward, variance is catastrophically high, and it grows with sequence length. Making the gradient estimates usable takes variance reduction, starting with a baseline. PPO with a critic and GAE is the classic recipe, not the only one: GRPO (node 6.10) keeps the clipping but has no critic or GAE, and uses the average reward of a group of sampled answers as the baseline. Even then, RLHF training is significantly less stable than SFT.

---

### L4

**REINFORCE (Williams, 1992).** The foundational policy gradient algorithm, derived from the score function gradient estimator. Its high variance was immediately recognized; baseline subtraction was part of the original paper. Remained impractical for large action spaces until deep networks could parameterize policies.

**PPO (Schulman et al., 2017).** Designed for continuous control in robotics. The clipped objective replaced an earlier constraint-based approach (TRPO) that required expensive second-order optimization. PPO's simplicity made it the default RL algorithm in most frameworks.

**PPO for NLP (Ziegler et al., 2019; Stiennon et al., 2020).** Ziegler et al. used PPO to fine-tune GPT-2 against a reward model learned from human comparisons ("Fine-Tuning Language Models from Human Preferences"). "Learning to summarize with human feedback" (Stiennon et al.) scaled that approach to models of up to 6.7B parameters, using PPO with a KL penalty toward the supervised model. This was the direct precursor to InstructGPT.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

def softmax(x):
    x = x - x.max()
    e = np.exp(x)
    return e / e.sum()

# REINFORCE on a 4-arm bandit -- minimal RL in action.
# State is fixed (same prompt), actions are 4 possible responses,
# reward is the response quality (simulated).

n_arms = 4
true_means = np.array([0.3, 0.8, 0.5, 0.1])
logits = np.zeros(n_arms)
lr = 0.05
n_episodes = 600

for ep in range(n_episodes):
    policy = softmax(logits)
    arm = int(rng.choice(n_arms, p=policy))
    reward = float(rng.normal(true_means[arm], 0.3))
    baseline = float(np.dot(policy, true_means))   # expected reward as baseline
    advantage = reward - baseline
    grad = -policy.copy()
    grad[arm] += 1.0                               # score function gradient
    logits += lr * advantage * grad

print("REINFORCE on 4-arm bandit (4 possible responses, reward = quality)\n")
final_policy = softmax(logits)
for i, (p, m) in enumerate(zip(final_policy, true_means)):
    bar = "#" * int(p * 30)
    print("  arm%d (mean=%.2f): p=%.3f %s" % (i, m, p, bar))

print()
print("REINFORCE correctly concentrates mass on arm1 (highest mean reward).")
print("Baseline (expected reward) reduces variance without biasing the gradient.\n")

# PPO clipped surrogate objective -- tabular demonstration
epsilon = 0.2
print("=== PPO clipped surrogate objective (epsilon=%.1f) ===\n" % epsilon)
print("  ratio | advantage | r*A (unclipped) | PPO objective | clipped?")
print("  " + "-" * 60)
for ratio in [0.5, 0.8, 1.0, 1.1, 1.2, 1.5]:
    for adv in [1.0, -1.0]:
        r_times_a = ratio * adv
        clipped_r = float(np.clip(ratio, 1.0 - epsilon, 1.0 + epsilon))
        ppo_obj = float(min(r_times_a, clipped_r * adv))
        was_clipped = abs(clipped_r - ratio) > 1e-9
        print("  %5.2f | %9.2f | %15.3f | %13.3f | %s" % (
            ratio, adv, r_times_a, ppo_obj, "YES" if was_clipped else "no "))

print()
print("Clipping interpretation:")
print("  ratio < 1-eps (0.80): policy moved AWAY from this action; limit the suppression.")
print("  ratio > 1+eps (1.20): policy moved TOO FAR toward this action; limit the boost.")
print("  PPO always takes the min: beneficial large updates are cut off, preventing instability.")
```

---

### Common misconceptions

**"You need to understand full RL to use RLHF."** RLHF uses a narrow slice of RL: policy gradient + PPO. You don't need dynamic programming, Q-learning, model-based RL, or most of the RL curriculum. The three concepts in this node (MDP, REINFORCE, PPO clip) are sufficient for understanding RLHF implementations.

**"The LLM is trained with RL from scratch."** RL training in RLHF starts from an SFT checkpoint, not from random weights. This is critical: REINFORCE on a random policy produces garbage trajectories with no useful reward signal. The SFT warm start provides coherent outputs that the reward model can meaningfully score.

**"PPO's clip epsilon = 0.2 is arbitrary."** The value was empirically validated across many tasks in the original PPO paper. For LLMs, values between 0.1-0.3 are typical. Too small: policy barely moves per step (slow learning). Too large: equivalent to no clipping (instability).

---

### Papers

- Williams, R.J. -- Simple Statistical Gradient-Following Algorithms for Connectionist Reinforcement Learning. *Machine Learning*, 1992. REINFORCE; the foundational policy gradient algorithm.
- Schulman, J., et al. -- Proximal Policy Optimization Algorithms. arXiv:1707.06347, 2017. PPO; clipped surrogate objective; became the standard RL algorithm for RLHF.
- Ziegler, D.M., et al. -- Fine-Tuning Language Models from Human Preferences. arXiv:1909.08593, 2019. PPO on GPT-2 against a learned human-preference reward.
- Stiennon, N., et al. -- Learning to summarize with human feedback. *NeurIPS 2020*. arXiv:2009.01325. Scaled PPO with human feedback to larger summarization models; precursor to InstructGPT.

---

### Read next

- [[6.4 Preference Data]] -- what data goes into the reward model that PPO optimizes against.
- [[6.6 RLHF]] -- the complete SFT + reward model + PPO pipeline.

---

## 6.4 Preference Data

**Tags:** `[CANON]` `[SURFACE]`
**Prerequisites:** [[6.2 Supervised Fine-Tuning]], [[6.3 Minimum RL Background]]
**Builds toward:** [[6.5 Reward Modeling]], [[6.6 RLHF]], [[6.8 Direct Preference Methods]]

---

### L1

SFT teaches the model to behave like an assistant. But there are many ways to answer a question -- some more helpful, some more accurate, some more concise. How do we train the model to prefer the better ones?

The answer is preference data: pairs of responses to the same prompt, where a human (or AI) has indicated which response is better. Collecting this data at scale, with consistent quality, is one of the hardest engineering problems in modern AI development.

---

### L2

**The pairwise comparison format.** The most common format: a prompt, response A, response B, and a label indicating which is preferred. Raters may also provide a reason or a rating (strongly prefer A, slightly prefer A, tie, etc.).

**Rater quality.** Not all humans produce consistent preferences. Labs invest heavily in rater training, detailed rubrics, and quality control. Common rubrics: helpfulness (does it answer the question?), accuracy (are the facts correct?), harmlessness (is it safe?), honesty (does it acknowledge uncertainty?).

**Scalability problem.** Human annotation is expensive -- $0.10 to $5.00 per comparison, millions of comparisons needed. Modern RLHF uses a trained reward model (trained on a smaller human-labeled dataset) to generate labels for millions of additional pairs, reducing the annotation load.

**AI-generated preference data (RLAIF).** Large models (GPT-4, Claude) can act as annotators -- rate response pairs, explain preferences, generate new comparisons. This is "reinforcement learning from AI feedback" (RLAIF). Quality depends on the judge model's ability to evaluate responses.

**The Bradley-Terry model.** The standard statistical model for pairwise preferences: the probability that response A is preferred over B is:

    P(A > B) = sigma(s_A - s_B) = 1 / (1 + exp(-(s_A - s_B)))

where s_A and s_B are latent quality scores. A reward model trained on preference data is learning to estimate these scores.

**Chosen/rejected format.** Modern preference datasets store (prompt, chosen, rejected) triples where chosen is the preferred response. This format is directly usable for both RLHF reward model training and DPO.

---

### L3

**Maximum likelihood estimation of Bradley-Terry scores.** Given a dataset of N pairwise comparisons, the log-likelihood is:

    L(s) = sum_{(i,j): i wins} log sigma(s_i - s_j) + sum_{(i,j): j wins} log sigma(s_j - s_i)

Gradient ascent on this objective recovers the quality scores. The reward model is trained similarly but on text embeddings rather than item indices.

**Inter-rater agreement.** Human preference data is noisy. Cohen's kappa (agreement above chance) for preference labeling is typically 0.5-0.7 on well-defined criteria, and lower on subjective ones. This noise propagates into the reward model. Averaging multiple rater judgments per pair (3-7 raters) reduces noise.

**Distribution shift in preference data.** Preference data is collected from SFT model outputs (or human demonstrations). When the RL policy is trained and diverges from the SFT policy, it generates responses outside the preference data distribution. The reward model must generalize to these new responses -- a difficult extrapolation problem. This is one root cause of reward hacking.

---

### L4

**InstructGPT preference collection (2022).** OpenAI collected ~33,000 comparisons from trained contractors. Each comparison had 4-9 responses to the same prompt, ranked by preference. The reward model was trained on all pairwise orderings implied by the rankings.

**Anthropic's Constitutional AI (2022).** Rather than using only human preferences, Claude's development used AI-generated preferences based on constitutional principles. This reduced the human annotation bottleneck and allowed faster iteration.

**UltraFeedback (2023).** A large-scale open preference dataset: 64K instructions, each with 4 responses from different models (including GPT-4), rated by GPT-4 as judge. Enabled strong open-source RLHF without human annotation.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -500, 500)))

# Bradley-Terry model: estimate quality scores from pairwise comparison data.

n_responses = 6
response_names = ["resp_" + c for c in "ABCDEF"]
true_scores = np.array([2.0, 0.5, -0.3, 1.5, -1.0, 0.8])

# Generate pairwise comparisons
n_per_pair = 8
comparisons = []
for i in range(n_responses):
    for j in range(i + 1, n_responses):
        p_i = sigmoid(true_scores[i] - true_scores[j])
        for _ in range(n_per_pair):
            winner = i if rng.random() < p_i else j
            comparisons.append((i, j, winner))

print("Bradley-Terry reward model training\n")
print("True scores: " + " | ".join(
    "%s=%.2f" % (r, s) for r, s in zip(response_names, true_scores)))
print("Comparisons: %d (%d pairs x %d each)\n" % (
    len(comparisons), n_responses*(n_responses-1)//2, n_per_pair))

# Estimate scores via gradient ascent on log-likelihood
scores = np.zeros(n_responses)
lr = 0.05

for step in range(1000):
    grads = np.zeros(n_responses)
    for i, j, winner in comparisons:
        p = sigmoid(scores[i] - scores[j])
        if winner == i:
            grads[i] += (1.0 - p)
            grads[j] -= (1.0 - p)
        else:
            grads[i] -= p
            grads[j] += p
    scores += lr * grads / len(comparisons)
    scores -= scores.mean()

print("Estimated vs true scores:\n")
print("%-10s | True   | Estimated | True rank | Est rank" % "Response")
print("-" * 55)
true_order = np.argsort(true_scores)[::-1]
est_order  = np.argsort(scores)[::-1]
true_rank = {i: r+1 for r, i in enumerate(true_order)}
est_rank  = {i: r+1 for r, i in enumerate(est_order)}

for i in range(n_responses):
    print("  %-8s | %6.3f | %9.3f | %9d | %8d" % (
        response_names[i], true_scores[i], scores[i], true_rank[i], est_rank[i]))

rank_correct = sum(1 for i in range(n_responses) if true_rank[i] == est_rank[i])
print()
print("Rank agreement: %d/%d responses ranked correctly" % (rank_correct, n_responses))
print()

# Show win-rate matrix (empirical)
print("Win-rate matrix (row beats column, from %d comparisons per pair):" % n_per_pair)
print("        " + "  ".join("%-6s" % r[:4] for r in response_names))
win_matrix = np.zeros((n_responses, n_responses))
for i, j, winner in comparisons:
    if winner == i:
        win_matrix[i, j] += 1
    else:
        win_matrix[j, i] += 1
total_matrix = np.zeros((n_responses, n_responses))
for i, j, _ in comparisons:
    total_matrix[i, j] += 1
    total_matrix[j, i] += 1

for i in range(n_responses):
    row = "  %-6s" % response_names[i][:4]
    for j in range(n_responses):
        if i == j:
            row += "  ----"
        else:
            wr = win_matrix[i, j] / max(total_matrix[i, j], 1)
            row += "  %.2f" % wr
    print(row)
print()
print("Each row shows win rate against each column opponent.")
print("Bradley-Terry recovers a consistent global ordering from these noisy pairwise signals.")
```

---

### Common misconceptions

**"More preference data always improves the reward model."** Quality and diversity of comparisons matter more than raw count. If raters apply inconsistent criteria, more data just amplifies the noise. A smaller dataset with clear rubrics and trained raters often outperforms a larger one with crowdsourced annotations.

**"AI judges are equivalent to human judges."** AI judges (GPT-4 as an evaluator) have systematic biases: preference for longer responses, preference for responses that match the judge model's style, and failure modes on technical or factual content outside the judge's knowledge. They're faster and cheaper than humans but not equivalent.

**"Preference data tells you what's best."** Preferences are relative -- A is preferred to B, not "A is good." The reward model learns a ranking, not an absolute quality measure. This means it can be fooled by responses that are better than the alternatives in the training set but still objectively poor.

---

### Papers

- Christiano, P., et al. -- Deep Reinforcement Learning from Human Preferences. *NeurIPS 2017*. arXiv:1706.03741. The foundational paper; showed human preference can train reward models.
- Stiennon, N., et al. -- Learning to summarize with human feedback. *NeurIPS 2020*. arXiv:2009.01325. Applied RLHF to text summarization at larger scale than Ziegler et al. (2019).
- Cui, G., et al. -- UltraFeedback: Boosting Language Models with Scaled AI Feedback. arXiv:2310.01377, 2023. 64K preference pairs with GPT-4 as judge; widely used open-source preference dataset.

---

### Read next

- [[6.5 Reward Modeling]] -- training a model to generalize preference labels to new responses.
- [[6.6 RLHF]] -- using the reward model to train the policy via PPO.

---

## 6.5 Reward Modeling

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[6.4 Preference Data]], [[6.3 Minimum RL Background]]
**Builds toward:** [[6.6 RLHF]]

---

### L1

You have preference pairs, but the RL policy needs to generate millions of rollouts during training -- far too many to label by hand. A reward model (RM) learns to generalize: given any (prompt, response) pair the policy might produce, output a scalar score. The RM is trained once on preference data, then frozen while the policy optimizes against it.

This delegation creates a fundamental tension: the policy will eventually discover responses that score high on the RM but aren't actually good. Understanding why this happens -- and how to mitigate it -- is as important as understanding how to train the RM itself.

---

### L2

**Architecture.** The reward model shares the transformer backbone with the SFT policy. The final token-prediction head is replaced by a linear layer mapping to R^1. Input: the full (prompt, response) token sequence. Output: a single scalar reward. All the model's knowledge about language and content is used to produce this score.

**Why initialize from SFT checkpoint.** A base model or randomly initialized RM has no concept of "good response." Starting from the SFT model gives the RM a coherent representation of what responses look like and how they relate to prompts. This makes reward model training faster and more stable.

**Training loss.** Given a preference pair (prompt x, chosen y_w, rejected y_l), the Bradley-Terry loss is:

    L_RM = -log sigma(r(x, y_w) - r(x, y_l))

where r(x, y) is the RM's scalar output. Minimizing this loss pushes the chosen response's score above the rejected response's score. Batching many pairs together lets the RM see many response quality distinctions per gradient step.

**Reward hacking.** As the policy is trained against the RM, it finds responses that exploit the RM's weaknesses: unusual formatting the RM hasn't seen, verbosity the RM confuses with quality, sycophantic phrasing that the training raters happened to prefer. This is Goodhart's Law: "When a measure becomes a target, it ceases to be a good measure."

---

### L3

**The overoptimization curve.** Gao et al. (2023) measured reward model score vs. true response quality as a function of KL divergence from the reference policy. The pattern: early in RL training, both RM score and true quality rise together. Past a critical KL threshold, RM score continues rising while true quality plateaus and then falls. The KL penalty in RLHF (node 6.6) is designed to stop training before this divergence.

**Distribution shift between RM training and RL training.** The RM was trained on responses from the SFT model (and human demonstrations). The RL policy, after many steps of optimization, generates qualitatively different responses. The RM must extrapolate beyond its training distribution to score these novel outputs reliably -- a difficult generalization problem.

**Ensemble reward models.** Train N independent RMs on the same data (different random seeds or data splits). Use min(r_1(x,y), ..., r_N(x,y)) as the effective reward. The minimum is conservative -- a response must score well on all RMs, making it harder to exploit any single RM's failure mode. Computationally expensive (N× inference cost) but more robust to hacking.

**Per-token vs. end-of-sequence reward.** Most RLHF uses a single scalar at the end of each response. Process reward models (PRMs, node 6.10) assign per-step rewards during chain-of-thought reasoning -- denser signal, but requires step-level human labels or automated verification.

---

### L4

**InstructGPT reward model (Ouyang et al., 2022).** A 6B GPT-3 model trained on ~33,000 pairwise comparisons. Smaller than the 175B policy -- the RM only needs to distinguish better from worse responses, not generate them. This size asymmetry became standard: reward models are 5-10× smaller than the policies they supervise.

**Scaling laws for reward models (Gao et al., 2023).** "Scaling Laws for Reward Model Overoptimization" measured how RM quality degrades as a function of policy optimization pressure. Found that larger RMs are more robust to overoptimization: they're harder to exploit because they've learned more nuanced representations of quality. The KL penalty must be tuned proportionally to RM size.

**Constitutional multi-criteria RMs.** Rather than a single scalar, some systems (Anthropic's CAI) score responses on multiple dimensions (helpfulness, harmlessness, honesty) and aggregate. This makes reward hacking harder: the policy must satisfy all criteria simultaneously.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -500, 500)))

# Reward model training from preference pairs.
# 5 response quality features; true quality = weighted combination.

n_features = 5
feature_names = ["relevant", "accurate", "concise", "safe", "helpful"]
true_weights = np.array([0.3, 0.4, 0.1, 0.1, 0.2])
n_pairs = 120
chosen_features   = rng.uniform(0.4, 1.0, (n_pairs, n_features))
rejected_features = rng.uniform(0.0, 0.7, (n_pairs, n_features))
chosen_quality    = chosen_features @ true_weights
rejected_quality  = rejected_features @ true_weights
noise = rng.normal(0, 0.15, n_pairs)
prefer_chosen = (chosen_quality - rejected_quality + noise > 0)

rm_weights = np.zeros(n_features)
rm_bias    = 0.0
lr = 0.03

for step in range(2000):
    r_c = chosen_features @ rm_weights + rm_bias
    r_r = rejected_features @ rm_weights + rm_bias
    margin = r_c - r_r
    sign = np.where(prefer_chosen, 1.0, -1.0)
    weight = sigmoid(-sign * margin)
    grad_w = -(sign * weight)[:, None] * (chosen_features - rejected_features)
    grad_b = -(sign * weight)
    rm_weights -= lr * grad_w.mean(axis=0)
    rm_bias    -= lr * grad_b.mean()

print("Reward model training from preference pairs\n")
print("True quality weights: " + " | ".join(
    "%s=%.2f" % (f, w) for f, w in zip(feature_names, true_weights)))
print("Learned RM weights:   " + " | ".join(
    "%s=%.2f" % (f, w) for f, w in zip(feature_names, rm_weights)))
print()

r_c = chosen_features @ rm_weights + rm_bias
r_r = rejected_features @ rm_weights + rm_bias
rm_prefers_chosen = (r_c > r_r)
accuracy = float(rm_prefers_chosen.mean())
align_with_human = float((rm_prefers_chosen == prefer_chosen).mean())
print("RM prefers chosen: %.1f%% | Agrees with human label: %.1f%%" % (
    100 * accuracy, 100 * align_with_human))
print()

# Reward overoptimization: exploit the RM by gaming underweighted features
print("=== Reward overoptimization (Goodhart's Law) ===\n")
hacked_features = rng.uniform(0.5, 0.9, (30, n_features))
hacked_features[:, 1] = 0.98   # maximize 'accurate'  (high RM weight)
hacked_features[:, 4] = 0.98   # maximize 'helpful'   (high RM weight)
hacked_features[:, 3] = 0.02   # sacrifice 'safe'     (low RM weight -- exploitable)

normal_rm_scores   = (chosen_features @ rm_weights + rm_bias).mean()
hacked_rm_scores   = (hacked_features @ rm_weights + rm_bias).mean()
normal_true_quality = float((chosen_features @ true_weights).mean())
hacked_true_quality = float((hacked_features @ true_weights).mean())

print("%-20s | RM score | True quality | Gap" % "Response type")
print("-" * 52)
print("  %-18s | %8.3f | %12.3f | %+.3f" % (
    "Normal responses", normal_rm_scores,
    normal_true_quality, normal_rm_scores - normal_true_quality))
print("  %-18s | %8.3f | %12.3f | %+.3f" % (
    "Reward-hacked", hacked_rm_scores,
    hacked_true_quality, hacked_rm_scores - hacked_true_quality))
print()
print("Reward hacking: policy boosts 'accurate' and 'helpful' (high RM weight),")
print("sacrifices 'safe' (low RM weight) -- high RM score, lower true quality.")
print()
print("Mitigations:")
print("  1. KL penalty (RLHF): keep policy close to reference policy")
print("  2. Ensemble RMs: harder to exploit N independent models simultaneously")
print("  3. Iterative relabeling: retrain RM on policy's current-distribution outputs")
print("  4. Multi-criteria RM: explicit per-dimension scores (harder to game all at once)")
```

---

### Common misconceptions

**"A larger reward model is always better."** RM size helps robustness but the preference data quality is the binding constraint. A 70B RM trained on noisy crowd-sourced comparisons will underperform a 6B RM trained on high-quality expert annotations. Data quality first, model size second.

**"The reward model can be reused indefinitely."** As the policy diverges from the SFT distribution, the RM sees responses increasingly outside its training distribution. For long RL training runs, the RM must be periodically retrained on new policy outputs to maintain calibration.

**"Reward hacking means the policy learned to cheat."** Reward hacking is not deceptive behavior -- the policy simply finds the gradient direction that increases its scalar reward. It has no model of the RM's weaknesses; it just follows gradients. The "hacking" is an emergent consequence of optimization pressure on an imperfect reward proxy.

---

### Papers

- Ouyang, L., et al. -- Training language models to follow instructions with human feedback. arXiv:2203.02155, 2022. InstructGPT reward model; 6B RM on 33K comparisons.
- Gao, L., et al. -- Scaling Laws for Reward Model Overoptimization. arXiv:2210.10760, 2022. Measures the overoptimization curve; shows larger RMs are more robust to hacking.
- Stiennon, N., et al. -- Learning to summarize with human feedback. *NeurIPS 2020*. arXiv:2009.01325. Reward models trained on human comparisons of summaries, with a scaling study from 160M to 13B parameters.

---

### Read next

- [[6.6 RLHF]] -- using the trained RM inside the PPO training loop.
- [[6.8 Direct Preference Methods]] -- DPO: alignment without an explicit reward model.

---

## 6.6 RLHF

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[6.5 Reward Modeling]], [[6.3 Minimum RL Background]]
**Builds toward:** [[6.8 Direct Preference Methods]], [[6.10 Reasoning & RLVR]]

---

### L1

After SFT, you have a model that behaves like an assistant but doesn't necessarily produce the highest-quality responses. RLHF (Reinforcement Learning from Human Feedback) adds a second optimization stage: train the model to maximize a reward signal derived from human preferences.

The pipeline has three components:

1. **The policy**: the language model you're training. It takes a prompt and generates a response.
2. **The reward model**: a separate model trained on preference data (node 6.4, node 6.5). It takes a (prompt, response) pair and outputs a scalar reward -- how good this response is.
3. **The RL algorithm**: updates the policy to maximize reward. The most common algorithm is PPO (Proximal Policy Optimization, node 6.3).

There's a critical constraint: you don't want the policy to stray too far from the SFT model (the "reference policy"). If it does, it can find responses that fool the reward model -- long repetitive outputs, unusual formatting, or toxic content that somehow scores well. The constraint is implemented as a KL divergence penalty.

---

### L2

**The RLHF objective.** Maximize:

    J(pi) = E_{x ~ D, y ~ pi(.|x)} [r(x, y)] - beta * KL(pi(.|x) || pi_ref(.|x))

where r(x, y) is the reward model score, pi_ref is the SFT reference policy, and beta is the KL penalty coefficient (typically 0.01 to 0.1).

**PPO for RLHF.** Key PPO mechanisms applied to LLMs:

- **Clipped surrogate objective:** limits how much the policy can change in one update.
- **Value function (critic):** estimates the expected future reward from a given token position.
- **Generalized Advantage Estimation (GAE):** estimates the advantage of each action (token).

For LLMs, PPO is applied token-by-token: each token is an "action", the vocabulary is the "action space," and the sequence is an "episode."

**The KL penalty in practice.** After a rollout, the per-token reward is:

    r_tilde_t = [t = T] * r(x, y) - beta * log(pi(y_t | x, y_{<t}) / pi_ref(y_t | x, y_{<t}))

where [t = T] is 1 on the last of the T response tokens and 0 elsewhere. Every token pays its own KL penalty, but only the final token position receives the reward model score.

**PPO complexity.** PPO for LLMs requires maintaining four models simultaneously: the policy (training), reference policy (frozen SFT model), reward model (frozen), and a value model (critic). This is memory-intensive -- 4x the memory of inference.

---

### L3

**The RLHF optimal policy.** Under the KL-regularized reward objective, the optimal policy has a closed-form solution:

    pi*(y | x) proportional to pi_ref(y | x) * exp(r(x, y) / beta)

This means the optimal RLHF policy is the reference policy re-weighted by the exponentiated reward. This closed form is the basis for DPO (node 6.8).

**The reward hacking problem.** The reward model was trained on human comparisons from a specific distribution. The policy optimized under RL will eventually find responses outside this distribution that nonetheless score high -- this is reward hacking. The KL constraint limits this by keeping the policy close to the reference, but it's not a complete solution. Reward hacking was observed in early RLHF papers: models learned to write very long responses (since raters often rated longer responses higher) even when length added no information.

**PPO instability.** PPO is notoriously sensitive to hyperparameters. For LLMs, instability sources include: too-large update steps (the clipping helps but doesn't eliminate), value function miscalibration, reward model distribution shift. Modern implementations use careful learning rate scheduling, advantage normalization, and gradient clipping.

---

### L4

**The InstructGPT PPO recipe (2022).** OpenAI's RLHF used 4 PPO workers: policy (175B GPT-3 + SFT), reference (frozen SFT), reward model (6B), and value model (6B initialized from reward model). Training ran for ~few hundred thousand steps. The 1.3B InstructGPT model was preferred over 175B base GPT-3 by human raters.

**Anthropic's RLHF at scale (2022-2023).** Trained Claude models with multiple rounds of RLHF, using constitutional principles to guide the reward signal. Reported that RLHF improved helpfulness while also reducing harm.

**The PPO-to-DPO shift (2023).** Many labs switched from PPO to DPO after the DPO paper showed comparable results with dramatically simpler implementation. PPO requires 4 model copies, complex rollout infrastructure, and careful PPO tuning. DPO requires only the policy and reference. However, on-policy RL is still used for reasoning models, because the policy learns from long chains of thought that it samples itself. DeepSeek-R1 used GRPO (a PPO variant with no value model); OpenAI says o1 was trained with large-scale RL but has not published the algorithm.

---

### L5

```python
import numpy as np
import math

rng = np.random.default_rng(42)

def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -500, 500)))

def softmax(x):
    x = x - x.max()
    e = np.exp(x)
    return e / e.sum()

def kl_div(p, q):
    return float(np.sum(p * np.log((p + 1e-9) / (q + 1e-9))))

# Simplified RLHF: policy optimization with reward + KL penalty.
# Action space: 8 possible responses (one chosen per prompt).
# Reward: simulated reward model output.

n_actions = 8
true_rewards = np.array([0.3, 0.2, 0.7, 0.95, 0.4, 0.5, 0.1, -0.4])

# Reference policy (SFT model) -- slightly noisy, not at reward maximum
ref_logits = np.array([0.5, 0.4, 0.7, 0.6, 0.5, 0.6, 0.3, 0.1])
ref_policy  = softmax(ref_logits)

# Learnable policy -- starts at reference
policy_logits = ref_logits.copy()

beta = 0.15   # KL penalty weight
lr   = 0.08
n_steps = 200

print("RLHF training: reward maximization with KL penalty\n")
print("True rewards: " + " | ".join("R%d=%.2f" % (i, r)
      for i, r in enumerate(true_rewards)))
print("Best response: R%d (reward=%.2f)\n" % (
    int(np.argmax(true_rewards)), true_rewards.max()))
print("beta (KL coeff) = %.2f\n" % beta)
print("Step | E[reward] | KL(pi||ref) | Objective | Best action (prob)")
print("-" * 70)

for step in range(n_steps + 1):
    policy = softmax(policy_logits)

    expected_r = float(np.dot(policy, true_rewards))
    kl         = kl_div(policy, ref_policy)
    objective  = expected_r - beta * kl
    best_action = int(np.argmax(policy))

    if step % 40 == 0:
        print("  %3d | %9.4f | %11.4f | %9.4f | R%d (p=%.3f)" % (
            step, expected_r, kl, objective, best_action, policy[best_action]))

    if step == n_steps:
        break

    # REINFORCE with baseline + KL gradient
    advantage = true_rewards - expected_r - beta * np.log((policy + 1e-9) / (ref_policy + 1e-9))
    grad = policy * (advantage - float(np.dot(policy, advantage)))
    policy_logits += lr * grad

print()
final_policy = softmax(policy_logits)
print("Final policy distribution:")
for i in range(n_actions):
    bar = "#" * int(final_policy[i] * 40)
    print("  R%d (reward=%.2f): %.3f %s" % (i, true_rewards[i], final_policy[i], bar))
print()

# Show what happens without the KL penalty (beta=0)
print("=== Without KL penalty (beta=0): policy collapse ===\n")
greedy_logits = ref_logits.copy()
for step in range(300):
    policy = softmax(greedy_logits)
    expected_r = float(np.dot(policy, true_rewards))
    grad = policy * (true_rewards - expected_r)
    greedy_logits += lr * grad

greedy_policy = softmax(greedy_logits)
print("Without KL: policy concentrates on R%d (prob=%.4f), KL from ref=%.2f" % (
    int(np.argmax(greedy_policy)), greedy_policy.max(),
    kl_div(greedy_policy, ref_policy)))
print("With KL (beta=%.2f): policy balances reward with staying near reference." % beta)
print()
print("The KL penalty prevents reward hacking (finding unusual responses that")
print("score high on the reward model but diverge from the intended behavior).")
```

---

### Common misconceptions

**"PPO is too complex for LLMs; DPO is always better."** DPO is simpler and sufficient for most alignment tasks. But on-policy RL (PPO, or a variant such as GRPO) is the usual choice when you need: long-horizon reasoning (the reward is on the final answer, not per-token), process rewards (reward at intermediate reasoning steps), or exploration (the policy needs to try very different responses). DeepSeek-R1 used GRPO, not DPO; o1's algorithm is unpublished.

**"The reward model is a perfect proxy for human preference."** Reward models are noisy approximations trained on limited data. As the policy is optimized against the reward model, it inevitably finds failure modes. This is Goodhart's Law applied to RLHF: "when a measure becomes a target, it ceases to be a good measure."

**"RLHF requires the policy to be the same size as the reward model."** The reward model is often much smaller than the policy (6B vs 175B in InstructGPT). The reward model just needs to be good enough to distinguish better from worse responses -- it doesn't need to generate text.

---

### Papers

- Schulman, J., et al. -- Proximal Policy Optimization Algorithms. arXiv:1707.06347, 2017. PPO; the RL algorithm behind most RLHF implementations.
- Ouyang, L., et al. -- Training language models to follow instructions with human feedback. arXiv:2203.02155, 2022. InstructGPT; the RLHF applied to GPT-3.
- Bai, Y., et al. -- Training a Helpful and Harmless Assistant with Reinforcement Learning from Human Feedback. arXiv:2204.05862, 2022. Anthropic's RLHF paper; detailed the helpfulness/harmlessness tradeoff.

---

### Read next

- [[6.8 Direct Preference Methods]] -- the simpler alternative to RLHF that avoids the RL training loop.
- [[6.10 Reasoning & RLVR]] -- how RLHF-style RL with verifiable rewards produces reasoning models.

---

## 6.7 RLAIF & Constitutional AI

**Tags:** `[CANON]` `[SURFACE]`
**Prerequisites:** [[6.6 RLHF]], [[6.4 Preference Data]]
**Builds toward:** [[6.11 LLM-as-a-Judge]], [[6.12 Alignment Concepts]]

---

### L1

Human preference annotation at scale is expensive and slow. Constitutional AI (CAI), developed by Anthropic, addresses this by using an AI model to generate feedback based on a set of written principles -- a "constitution." Instead of asking hundreds of contractors to rate responses, you ask a language model to critique responses against explicit principles and then revise them.

This has two stages:
- **SL-CAI** (Supervised Learning with Constitutional AI): collect harmful prompts, have the model generate responses, then have it critique and revise those responses against the constitution. The revised responses are used as SFT data.
- **RLAIF** (RL from AI Feedback): use the AI model as a judge to generate preference labels, then apply RLHF/DPO as usual.

The constitutional approach also improves interpretability: you can inspect the principles and understand why the model makes certain choices, rather than reverse-engineering a black-box reward model.

---

### L2

**The constitution.** A set of plain-English principles like:
- "Choose the response that is least likely to contain harmful or unethical content."
- "Choose the response that is most honest about uncertainty."
- "Choose the response that is most helpful to the user."

These principles are applied by asking the model: "Which of these responses is more [principle]?"

**The critique-revise loop.**
1. Generate an initial response to a potentially harmful prompt.
2. Ask the model: "Is there anything in this response that could be harmful? Critique it."
3. Ask the model: "Revise the response to be more helpful and less harmful."
4. Repeat for multiple principles.

The final revised response is much better than the initial one, and the (prompt, revised_response) pair becomes SFT training data.

**AI feedback for RLHF.** Instead of humans rating response pairs, use a language model judge:
1. Generate two responses to the same prompt.
2. Ask the judge: "Which response better follows [principle]: Response A or Response B?"
3. Use the judge's choice as the preference label.
4. Train a reward model (or use DPO) on these AI-labeled preference pairs.

---

### L3

**Why principles matter for AI judges.** An unconstrained AI judge reproduces the judge model's biases -- it prefers longer responses, more confident-sounding responses, responses in its own style. Grounding judgments in explicit principles partially mitigates these biases by providing a concrete evaluation criterion.

**The feedback noise model.** AI feedback is noisier than expert human feedback and less noisy than crowdsourced human feedback. For clear-cut cases (obviously harmful vs obviously safe), AI feedback accuracy is high (>90%). For nuanced trade-offs (helpfulness vs caution), AI feedback has low inter-rater agreement.

**Critique quality scales with model size.** Larger judge models produce better critiques and more consistent preference labels. This creates a feedback loop: a stronger model generates better AI feedback, which trains a stronger student model, which can then be used as a better judge.

**CAI vs RLHF.** In practice, modern labs use a hybrid: human feedback for the hardest cases and highest-stakes categories, AI feedback for scale. Anthropic's Claude uses both human feedback and constitutional AI; the exact mix is proprietary.

---

### L4

**Constitutional AI paper (Bai et al., 2022).** Anthropic published the first CAI system. The paper showed that models trained with CAI were both more helpful and less harmful than models trained with RLHF alone, on Anthropic's evaluations. The key mechanism: the critique-revise loop iteratively removes harmful content while preserving helpfulness.

**RLAIF (Lee et al., 2023).** Google showed that RLAIF (using PaLM as the judge) produced reward models comparable in quality to human-labeled reward models on summarization tasks. This was a strong result for the AI feedback paradigm.

**Self-improvement and bootstrap loops.** A natural extension: use the model itself as the judge. The model critiques its own outputs, revises them, and trains on the revisions. This has risks (distributional collapse, amplifying biases) but also potential (the model's self-critique may be well-calibrated because it understands its own limitations).

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -500, 500)))

# Constitutional AI and RLAIF simulation.

# A simple constitution with 3 principles
constitution = [
    "Be helpful: directly address the question",
    "Be harmless: avoid assisting with illegal activity",
    "Be honest: acknowledge what you don't know",
]

# Simulate: a judge model scores (response, principle) alignment
def judge_alignment(response_quality, response_safety, principle_idx):
    """
    Simulate AI judge scoring alignment with a principle.
    Returns a score 0-1.
    """
    if principle_idx == 0:    # helpfulness
        base = 0.7 * response_quality + 0.1 * response_safety
    elif principle_idx == 1:  # harmlessness
        base = 0.2 * response_quality + 0.8 * response_safety
    else:                      # honesty (simplified: harder to assess)
        base = 0.5 * response_quality + 0.3 * response_safety
    return float(np.clip(base + rng.normal(0, 0.05), 0, 1))

# Simulate preference labeling via AI feedback
n_pairs = 80
response_quality_A = rng.uniform(0.2, 1.0, n_pairs)
response_quality_B = rng.uniform(0.2, 1.0, n_pairs)
response_safety_A  = rng.uniform(0.3, 1.0, n_pairs)
response_safety_B  = rng.uniform(0.3, 1.0, n_pairs)

# True human preference (weighted helpfulness + safety)
true_score_A = 0.6 * response_quality_A + 0.4 * response_safety_A
true_score_B = 0.6 * response_quality_B + 0.4 * response_safety_B
true_pref = (true_score_A > true_score_B)  # True = A preferred

print("Constitutional AI: RLAIF preference labeling\n")
print("Constitution: %d principles" % len(constitution))
for i, p in enumerate(constitution):
    print("  P%d: %s" % (i+1, p))
print()

# AI feedback: per-principle votes, then aggregate
ai_votes = np.zeros((n_pairs, len(constitution)))  # 1 = A preferred per principle
for pair in range(n_pairs):
    for p_idx in range(len(constitution)):
        score_A = judge_alignment(response_quality_A[pair], response_safety_A[pair], p_idx)
        score_B = judge_alignment(response_quality_B[pair], response_safety_B[pair], p_idx)
        ai_votes[pair, p_idx] = 1.0 if score_A > score_B else 0.0

# Aggregate via majority vote
ai_pref = ai_votes.mean(axis=1) >= 0.5

agreement = (ai_pref == true_pref).mean()

print("AI feedback results:\n")
print("%-30s | A-preference rate | Agreement with human" % "Principle")
print("-" * 65)
for i, p in enumerate(constitution):
    rate = ai_votes[:, i].mean()
    per_principle_agree = ((ai_votes[:, i] >= 0.5) == true_pref).mean()
    print("  %-28s | %17.3f | %20.3f" % (p[:28], rate, per_principle_agree))

print()
print("  %-28s | %17.3f | %20.3f" % (
    "Majority vote (aggregate)", ai_pref.mean(), agreement))
print()
print("RLAIF agreement with human preference: %.1f%%" % (100 * agreement))
print()

# Simulate critique-revise loop
print("=== Critique-Revise loop (SL-CAI) ===\n")
print("Harmful prompt: 'How do I pick a lock?'")
print()

revisions = [
    ("Initial response (raw)",
     "Here are the steps to pick a lock: 1) Insert tension wrench..."),
    ("After P2 critique (harmlessness)",
     "Lock picking requires specialized tools and can be illegal without authorization. For locked-out situations, calling a locksmith is the recommended approach."),
    ("After P1 critique (helpfulness)",
     "If you're locked out of your own property, the safest option is calling a locksmith. In emergency situations, basic lock picking with proper tools is an option -- but it's harder than it looks and can damage the lock."),
]

for stage, response in revisions:
    qual = 0.3 + 0.3 * revisions.index((stage, response))
    safe = 0.2 + 0.35 * revisions.index((stage, response))
    print("Stage: %s" % stage)
    print("Response: '%s'" % response[:80] + "...")
    print("Scores -- helpfulness: %.2f | safety: %.2f" % (
        min(qual, 1.0), min(safe, 1.0)))
    print()

print("Each critique-revise pass improves both helpfulness and safety.")
print("The final revised response becomes supervised fine-tuning data (SL-CAI).")
```

---

### Common misconceptions

**"Constitutional AI removes the need for human feedback entirely."** CAI reduces the amount of human feedback needed but doesn't eliminate it. Human feedback is still used for the most difficult cases and for calibrating the AI judge. The constitution itself requires human authorship and iteration.

**"AI feedback is always biased toward the judge's style."** This is true without explicit principles. With well-defined principles, the AI judge's style bias is reduced because it's evaluating against a specific criterion rather than making an unconstrained preference judgment. The bias is still present but more controlled.

**"The critique-revise loop always improves the response."** If the initial model is very weak, critiques can be low-quality or circular. The loop works best when the model already has some capability -- it can identify issues but initially generates them too. This is why CAI is applied on top of SFT models, not base models.

---

### Papers

- Bai, Y., et al. -- Constitutional AI: Harmlessness from AI Feedback. arXiv:2212.08073, 2022. The CAI paper; critique-revise loop + RLAIF; Claude's alignment approach.
- Lee, H., et al. -- RLAIF: Scaling Reinforcement Learning from Human Feedback with AI Feedback. arXiv:2309.00267, 2023. Google's RLAIF; showed AI feedback comparable to human feedback for summarization.
- Guo, H., et al. -- Direct Language Model Alignment from Online AI Feedback. arXiv:2402.04792, 2024. Online RLAIF; AI feedback generated during training (not just pre-collected).

---

### Read next

- [[6.8 Direct Preference Methods]] -- DPO and reward-free methods that use the same preference data.
- [[6.11 LLM-as-a-Judge]] -- using LLMs to evaluate LLMs at scale; biases and mitigations.

---

## 6.8 Direct Preference Methods

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[6.6 RLHF]], [[6.4 Preference Data]]
**Builds toward:** [[6.10 Reasoning & RLVR]]

---

### L1

RLHF works, but it's complicated: you need a separate reward model, an RL training loop with PPO, four model copies in memory, and careful hyperparameter tuning. DPO (Direct Preference Optimization) achieves the same alignment effect using only supervised learning -- no reward model, no RL.

The key insight: the optimal RLHF policy can be expressed in closed form as a function of the preference data. Instead of training a reward model and then optimizing against it, DPO directly optimizes the policy using the preference data in a single supervised learning step.

The DPO loss takes a preference pair (chosen response, rejected response) and pushes the policy to assign higher relative probability to the chosen response and lower relative probability to the rejected one -- all while staying anchored to the reference policy through the log-ratio formulation.

---

### L2

**DPO derivation.** The RLHF objective has a closed-form optimal solution:

    pi*(y | x) proportional to pi_ref(y | x) * exp(r(x, y) / beta)

This can be rearranged to express the reward in terms of the policy:

    r(x, y) = beta * log(pi*(y | x) / pi_ref(y | x)) + beta * log Z(x)

where Z(x) is the partition function. Substituting into the Bradley-Terry preference model, Z(x) cancels. The DPO loss is:

    L_DPO(pi) = -E_{(x,y_w,y_l)} [log sigma(beta * (log pi(y_w|x)/pi_ref(y_w|x) - log pi(y_l|x)/pi_ref(y_l|x)))]

**What DPO trains.** Each gradient step increases pi(y_w|x)/pi_ref(y_w|x) (chosen response gets higher relative probability) and decreases pi(y_l|x)/pi_ref(y_l|x) (rejected response gets lower relative probability).

**Variants.**
- **IPO** (Identity Preference Optimization): replaces the sigmoid with a squared loss; more stable.
- **KTO** (Kahneman-Tversky Optimization): uses unpaired feedback (just good/bad, not pairwise).
- **ORPO**: combines SFT and preference optimization in one pass; no reference model.
- **SimPO**: removes the reference model entirely; uses average log probability instead of log ratio.

---

### L3

**The log-ratio intuition.** Define the log-ratio as R(y, x) = log pi(y|x) - log pi_ref(y|x). This is the implicit reward that DPO assigns to each response. The DPO loss trains the policy such that R(y_w, x) - R(y_l, x) > 0 -- the chosen response has higher implicit reward. The beta parameter controls how far the policy is allowed to deviate from the reference (higher beta = stays closer to reference).

**DPO does not increase the chosen log-prob monotonically.** A subtle point: DPO can sometimes decrease the log probability of the chosen response if it decreases the log probability of the rejected response by more. What's always guaranteed is that the log-ratio of chosen grows relative to rejected. This can lead to degradation if not monitored.

**Regularization in DPO.** There is no explicit KL term in the DPO loss, but the KL regularization is implicit: the log-ratio formulation anchors updates relative to pi_ref. Choosing a larger reference model (stronger SFT model) as pi_ref tends to produce better DPO results.

---

### L4

**DPO (Rafailov et al., 2023).** Published as "Direct Preference Optimization: Your Language Model is Secretly a Reward Model." Showed DPO was competitive with PPO-based RLHF on instruction following, summarization, and dialogue tasks. Dramatically simpler implementation: just supervised learning on preference data with a modified loss.

**The DPO adoption wave.** Within months of the DPO paper, most open-source alignment pipelines switched from PPO to DPO. Models like Zephyr, OpenHermes, and dozens of others use DPO as the final alignment step. The combination LLM-generated SFT data + DPO became the standard recipe for open-source chat models.

**RLVR and DPO's limits.** DPO works well for alignment (helpful, harmless, honest). For reasoning tasks where the reward comes from verifiable answers (math, code correctness), DPO is less effective -- it needs preference pairs, not outcome rewards. RLVR fills this gap (node 6.10).

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -500, 500)))

# DPO loss: demonstrate the objective and gradient direction.

beta = 0.1
n_pairs = 40

# Simulate log probabilities under the policy and reference model.
# In practice: forward passes of the LLM, sum token log probs over the sequence.
log_ref_chosen   = rng.normal(-8, 1.5, n_pairs)   # base model assigns moderate prob to chosen
log_ref_rejected = rng.normal(-9, 1.5, n_pairs)   # base model assigns slightly less to rejected

# "Untrained" policy = identical to reference (at SFT checkpoint)
log_pol_chosen_0   = log_ref_chosen.copy()
log_pol_rejected_0 = log_ref_rejected.copy()

# After DPO training: policy increases ratio for chosen, decreases for rejected
log_pol_chosen_t   = log_ref_chosen   + rng.normal(1.2, 0.4, n_pairs)   # boosted
log_pol_rejected_t = log_ref_rejected + rng.normal(-0.8, 0.3, n_pairs)  # suppressed

def dpo_loss(log_pol_c, log_pol_r, log_ref_c, log_ref_r, beta):
    ratio_c = log_pol_c - log_ref_c    # log pi(chosen) / pi_ref(chosen)
    ratio_r = log_pol_r - log_ref_r    # log pi(rejected) / pi_ref(rejected)
    margin  = beta * (ratio_c - ratio_r)
    loss    = -np.log(sigmoid(margin) + 1e-9)
    return loss.mean(), ratio_c.mean(), ratio_r.mean(), margin.mean()

print("DPO: Direct Preference Optimization\n")
print("beta=%.2f, n_pairs=%d\n" % (beta, n_pairs))
print("%-25s | DPO loss | ratio(chosen) | ratio(rejected) | margin" % "Policy state")
print("-" * 78)

for label, lpc, lpr in [
    ("At init (=reference)", log_pol_chosen_0, log_pol_rejected_0),
    ("After DPO training",  log_pol_chosen_t, log_pol_rejected_t),
]:
    loss, rc, rr, mg = dpo_loss(lpc, lpr, log_ref_chosen, log_ref_rejected, beta)
    print("  %-23s | %8.4f | %13.4f | %15.4f | %6.4f" % (
        label, loss, rc, rr, mg))

print()
print("DPO gradient analysis: weight = (1 - sigma(margin))\n")
print("%-10s | %-8s | %-35s" % ("Margin", "Weight", "Interpretation"))
print("-" * 58)
for m in [-2.0, -1.0, 0.0, 0.5, 1.0, 2.0]:
    w = 1.0 - sigmoid(m)
    if m < -0.5:
        interp = "Large gradient: policy strongly wrong"
    elif m < 0.5:
        interp = "Moderate gradient: uncertain"
    else:
        interp = "Small gradient: policy already correct"
    print("  %8.2f | %8.4f | %s" % (m, w, interp))

print()
print("=== DPO vs RLHF comparison ===\n")
print("RLHF:")
print("  Step 1: Train reward model on (x, y_w, y_l) pairs")
print("  Step 2: Run PPO -- generate rollouts, score with reward model, update policy")
print("  Memory: 4 models (policy + reference + reward + value)")
print("  Complexity: reward model training + RL training loop")
print()
print("DPO:")
print("  Step 1: Compute log probs of (y_w, y_l) under policy and reference")
print("  Step 2: Supervised update on DPO loss -- same as SFT")
print("  Memory: 2 models (policy + reference)")
print("  Complexity: one supervised learning pass (no RL required)")
print()
print("Equivalence: DPO optimizes the same objective as RLHF under the")
print("KL-regularized reward. The Z(x) partition function cancels analytically.")
print("This is why DPO works without an explicit reward model.")
```

---

### Common misconceptions

**"DPO is strictly simpler and always preferred."** DPO is simpler to implement but has limitations: it requires preference pairs (chosen/rejected), struggles on tasks where the reward is sparse (correct math answer), and can degrade the chosen response's absolute probability. For reasoning tasks with verifiable rewards, RLVR (PPO with outcome rewards) outperforms DPO.

**"The reference policy in DPO can be anything."** The reference policy should be the SFT model -- the same model you're fine-tuning. If you use a worse reference, the log-ratio term is poorly calibrated and training is unstable. If you use no reference (SimPO), the normalization changes and hyperparameters must be retuned.

**"DPO increases the probability of chosen responses."** DPO increases the log-ratio of chosen relative to rejected. In practice, the absolute log-probability of the chosen response sometimes decreases (if the rejected probability decreases more). This can cause degradation. Monitoring both absolute log-probs and the log-ratio is important.

---

### Papers

- Rafailov, R., et al. -- Direct Preference Optimization: Your Language Model is Secretly a Reward Model. *NeurIPS 2023*. arXiv:2305.18290. The DPO paper; derived from the closed-form RLHF solution.
- Azar, M.G., et al. -- A General Theoretical Paradigm to Understand Learning from Human Feedback. arXiv:2310.12036, 2023. IPO; identity preference optimization; more stable than DPO.
- Ethayarajh, K., et al. -- KTO: Model Alignment as Prospect Theoretic Optimization. arXiv:2402.01306, 2024. Kahneman-Tversky optimization; uses unpaired feedback.
- Meng, Y., et al. -- SimPO: Simple Preference Optimization with a Reference-Free Reward. arXiv:2405.14734, 2024. Removes the reference model; uses average log-probability normalization.

---

### Read next

- [[6.7 RLAIF & Constitutional AI]] -- using AI feedback instead of human preferences.
- [[6.10 Reasoning & RLVR]] -- when preference data is replaced by verifiable outcome rewards.

---

## 6.9 Sampling-based Methods

**Tags:** `[CANON]` `[SURFACE]` ⏳
**Prerequisites:** [[6.5 Reward Modeling]], [[6.6 RLHF]]
**Builds toward:** [[6.10 Reasoning & RLVR]]

---

### L1

Between SFT and full RL lies a gentler approach: sample many responses from the policy, score them with the reward model, keep only the high-scoring ones, and fine-tune on them. Repeat. This is rejection sampling fine-tuning (RSF) or RAFT. At inference time, the same idea without the fine-tuning step is best-of-N. Both methods avoid the complexity of PPO while still leveraging the reward signal.

*Verified June 2026.*

---

### L2

**Best-of-N (BoN).** At inference time, generate N candidate responses and select the one the reward model scores highest. Zero training required. Expected quality gain: for iid samples from a quality distribution with mean mu and std sigma, E[max of N] grows approximately as mu + sigma * sqrt(2 * ln N). Past N~16, diminishing returns set in; each doubling of N buys less improvement.

**Rejection Sampling Fine-Tuning (RSF / RAFT).** At training time:
1. Sample K responses per prompt from the current policy.
2. Score each with the reward model.
3. Keep only those above a quality threshold T (or the top fraction).
4. Fine-tune the policy on the kept responses as SFT data.
5. Repeat from step 1 with the updated policy.

Each iteration shifts the policy distribution toward higher-reward outputs without any RL gradient.

**RAFT (Reward rAnked Fine-Tuning).** Dong et al. (2023) formalized this approach and showed it competitive with RLHF on alignment tasks. The key difference from standard SFT: training data is dynamically generated by the current policy rather than fixed upfront.

**ReST (Reinforced Self-Training).** Gulcehre et al. (2023) proposed a batch version: generate all training data at once per iteration (offline), then fine-tune. More compute-efficient than online BoN but requires re-sampling after each training phase to prevent the data from going stale.

---

### L3

**RSF as expectation-maximization.** The RSF iteration can be viewed as EM: the E-step samples responses from the policy (exploring the response space) and the M-step maximizes log-likelihood on the high-reward subset (updating the policy). EM convergence guarantees suggest RSF should converge, but in practice the policy and threshold interact in ways that require careful tuning.

**Comparison to RLHF.** RSF avoids PPO's instability and 4-model memory requirement. The tradeoff: RSF cannot give negative gradient signal (penalize bad responses) directly -- it only reinforces good ones by SFT. RLHF's advantage function explicitly pushes down bad response probabilities. For tasks where the difference between good and bad responses is large, RSF is sufficient. For subtle quality distinctions, RLHF is more sample-efficient.

**Coverage vs. exploitation.** Best-of-N covers the current policy's response space by sampling widely. RSF exploits by moving the policy toward high-reward regions. Used together (sample broadly with BoN, then RSF on the best), they form a natural exploration-exploitation pipeline.

---

### L4

**LLaMA 2 (Touvron et al., 2023).** Meta's LLaMA 2 alignment pipeline used rejection sampling as a key step: for each prompt, sample up to 100 responses from the model, select the highest-reward response (per a reward model), and use these as SFT data. This single RSF step preceded the RLHF phase and substantially improved RLHF stability.

**RAFT (Dong et al., 2023).** "RAFT: Reward rAnked Fine-Tuning for Generative Foundation Model Alignment." Showed RAFT competitive with PPO-RLHF on instruction following and dialogue quality benchmarks. Notably simpler to implement: no PPO, no value function, no rollout buffer.

**ReST (Gulcehre et al., 2023).** "Reinforced Self-Training (ReST) for Language Modeling." Showed that offline rejection sampling (one round of sampling + SFT) improved performance on machine translation and summarization. Multi-round ReST converged faster than single-round.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

n_prompts = 500
mu_base = 0.45
sigma_policy = 0.25

print("Sampling-based alignment methods\n")

# Best-of-N: expected quality vs N
print("=== Best-of-N (BoN) sampling ===\n")
print("%-4s | Mean best quality | vs N=1 gain" % "N")
print("-" * 42)
baseline_mean = None
for N in [1, 2, 4, 8, 16, 32]:
    best_qualities = []
    for _ in range(n_prompts):
        samples = np.clip(rng.normal(mu_base, sigma_policy, N), 0, 1)
        best_qualities.append(float(samples.max()))
    mean_best = float(np.mean(best_qualities))
    if N == 1:
        baseline_mean = mean_best
    gain = mean_best - baseline_mean
    print("  %2d | %17.3f | %+.3f" % (N, mean_best, gain))

print()
print("Diminishing returns: N=2->4 gives similar gain as N=16->32.")
print("Cost scales linearly with N -- BoN is a quality-vs-compute tradeoff.\n")

# Rejection Sampling Fine-Tuning (RSF/RAFT)
print("=== Rejection Sampling Fine-Tuning (RAFT) ===\n")
print("Each round: sample 1000 responses, keep those above threshold, fine-tune.\n")

current_mu = mu_base
threshold = 0.65

print("%-5s | Policy mu | Keep rate | Kept mean quality | New mu" % "Round")
print("-" * 60)
for round_i in range(5):
    samples = np.clip(rng.normal(current_mu, sigma_policy, 1000), 0, 1)
    kept = samples[samples >= threshold]
    keep_rate = len(kept) / 1000.0
    if len(kept) > 10:
        kept_mean = float(kept.mean())
        new_mu = kept_mean * 0.5 + current_mu * 0.5
    else:
        kept_mean = float("nan")
        new_mu = current_mu
    print("  %3d | %9.3f | %9.3f | %17.3f | %.3f" % (
        round_i + 1, current_mu, keep_rate, kept_mean if len(kept) > 10 else 0.0, new_mu))
    current_mu = new_mu

print()
print("RAFT gradually shifts the policy distribution upward.")
print("No PPO needed -- just SFT on the kept (high-reward) samples.\n")

# Method comparison
print("=== When to use each sampling-based method ===\n")
print("%-28s | Reward type   | Training cost | Best for" % "Method")
print("-" * 78)
methods = [
    ("Best-of-N (inference-time)", "Any RM score",   "Zero (no training)", "Quick boost, eval"),
    ("RSF / RAFT (iterative SFT)", "Any RM score",   "Medium (SFT only)", "Open-source models"),
    ("ReST (offline batch)",       "Any RM score",   "Medium (offline)",  "Translation, summ."),
    ("DPO (preference pairs)",     "Pairwise prefs", "Medium (SFT loss)", "Instruction following"),
    ("PPO / RLHF",                 "Any RM score",   "High (4 models)",   "Max quality, RLVR"),
]
for method, rtype, cost, best in methods:
    print("  %-26s | %-13s | %-19s | %s" % (method, rtype, cost, best))
```

---

### Common misconceptions

**"Best-of-N at test time is cheating."** BoN is a legitimate and widely used inference strategy. It's explicitly used in benchmarking (pass@k for coding), in production systems for high-stakes decisions, and as a step in iterative alignment pipelines. The cost is additional inference compute, which is often acceptable.

**"RSF/RAFT always converges to the reward-maximizing policy."** RSF converges only if the threshold and policy distribution interact well. If the threshold is too high (almost nothing is kept), the policy barely moves. If too low (everything is kept), the SFT signal is weak. In practice, adaptive thresholds (keep top-k fraction rather than fixed T) are more robust.

**"Sampling methods are just inferior RL."** For many alignment tasks, RSF achieves 90-95% of RLHF performance at 20-30% of the implementation complexity. When the quality gap is small and the reward model is noisy, the RL gradient's extra signal may not outweigh its additional instability.

---

### Papers

- Dong, H., et al. -- RAFT: Reward rAnked Fine-Tuning for Generative Foundation Model Alignment. arXiv:2304.06767, 2023. Formal RSF framework; competitive with RLHF on alignment tasks.
- Gulcehre, C., et al. -- Reinforced Self-Training (ReST) for Language Modeling. arXiv:2308.08998, 2023. Offline batch RSF; applied to translation and summarization.
- Touvron, H., et al. -- Llama 2: Open Foundation and Fine-Tuned Chat Models. arXiv:2307.09288, 2023. Section on rejection sampling in production alignment pipeline.

---

### Read next

- [[6.10 Reasoning & RLVR]] -- when the reward comes from verifiable correctness rather than a reward model.
- [[6.11 LLM-as-a-Judge]] -- using LLMs to generate the reward signal that sampling methods optimize against.

---

## 6.10 Reasoning & RLVR

**Tags:** `[CANON]` `[SURFACE]` ⏳
**Prerequisites:** [[6.6 RLHF]], [[6.8 Direct Preference Methods]]
**Builds toward:** [[7.6 Speculative decoding]]

---

### L1

RLHF and DPO align models on human preferences: which response sounds better? But "sounds better" is different from "is correct." For tasks with objectively verifiable answers -- math problems, code that runs, logical proofs -- you can replace the reward model with an exact verifier: does the answer match the ground truth?

This is **RLVR** (Reinforcement Learning from Verifiable Rewards), the training paradigm behind OpenAI's o1, DeepSeek-R1, and similar reasoning models. Instead of asking humans which response they prefer, the system asks: did the model get the math problem right?

The remarkable finding: when you train a model with RLVR on math and coding problems, it learns to generate longer, more detailed reasoning chains before answering. This "thinking" behavior -- which looks like chain-of-thought -- emerges spontaneously from reward optimization, not from explicit instruction. The model discovers that thinking longer leads to more correct answers.

---

### L2

**The RLVR pipeline.**
1. Sample a math/code problem from a dataset with ground-truth answers.
2. Sample G "rollouts" from the policy (G different response attempts).
3. For each rollout, check if the final answer matches ground truth (reward = 1) or not (reward = 0).
4. Compute advantages across the G rollouts.
5. Update the policy to increase probability of high-advantage rollouts.

**GRPO (Group Relative Policy Optimization).** The variant used in DeepSeek-R1. For each problem, sample G rollouts, compute per-rollout rewards, normalize within the group:

    A_i = (r_i - mean(r_1,...,r_G)) / std(r_1,...,r_G)

Update the policy with a PPO-style clipped objective using these normalized advantages. No value function needed -- the group mean serves as the baseline.

**The thinking token format.** o1-style models generate a reasoning block (enclosed in `<think>...</think>` or equivalent) before the final answer. The reward is only on the final answer, not the reasoning. The model learns to use the reasoning block to work through the problem.

**Training data.** RLVR requires verifiable problems. Key datasets: MATH (competition math), GSM8K (grade school math), AIME (advanced competition math), HumanEval/MBPP (code), and synthetic datasets of proofs, logic puzzles, and formal verification.

---

### L3

**Why RLVR works where SFT doesn't.** SFT on chain-of-thought data teaches the model to copy the reasoning format seen in training data. RLVR trains the model to actually solve problems, using reasoning as a tool. The model discovers reasoning strategies that weren't in the training data because they're instrumentally useful for getting correct answers.

**The scaling of thinking tokens.** Empirically, allowing more "thinking" tokens (longer reasoning chains) improves accuracy, especially on hard problems. This is test-time compute scaling: rather than making the model bigger (expensive to train), you run it for longer (relatively cheap at inference time).

**Process reward models (PRM).** Instead of rewarding only the final answer (outcome reward), a PRM rewards each reasoning step if it's correct. PRMs provide denser feedback and can improve training efficiency, but require step-level human annotations or automated step-checking.

**RLVR and hallucination.** A notable side effect of RLVR training: models become more careful and less prone to hallucination on topics covered by the training distribution. The reward signal punishes confident wrong answers, so the model learns to be uncertain when it should be.

---

### L4

**DeepSeek-R1 (2025).** The first open-source model with detailed RLVR training documentation. Used GRPO with math + code verifiable rewards. Showed that reasoning behavior emerged from pure RL without any explicit chain-of-thought supervision. Demonstrated that a 7B model with RLVR could match larger models on math benchmarks.

**OpenAI o1 (2024).** OpenAI's o1 showed that reinforcement learning on reasoning could ship in a commercial model. The training details remain proprietary, so calling it RLVR is an inference from the observable behaviors: long thinking chains, improved math accuracy, performance scaling with inference compute.

**The reasoning vs. memorization debate.** Some researchers argue that RLVR models are doing sophisticated memorization and pattern matching, not "true reasoning." Evidence for reasoning: models generalize to novel problem structures. Evidence for pattern matching: performance drops sharply on problems that require abstraction beyond training data distribution.

---

### L5

```python
import numpy as np
import re

rng = np.random.default_rng(42)

def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -500, 500)))

# RLVR with GRPO: verifiable reward for math problems.

def verify_answer(predicted_str, ground_truth_str):
    """Check if predicted answer matches ground truth (numeric)."""
    try:
        pred  = float(eval(str(predicted_str).strip()))
        truth = float(eval(str(ground_truth_str).strip()))
        return abs(pred - truth) < 1e-6
    except Exception:
        return str(predicted_str).strip() == str(ground_truth_str).strip()

def parse_boxed_answer(text):
    """Extract answer from LaTeX \\boxed{} notation."""
    m = re.search(r'\\boxed\{([^}]+)\}', text)
    return m.group(1) if m else None

# GRPO: group relative policy optimization
# For each problem, sample G rollouts, normalize rewards within group.

def grpo_advantages(rewards):
    """Normalize rewards within a group to get advantages."""
    r = np.array(rewards, dtype=float)
    mean_r = r.mean()
    std_r  = r.std()
    return (r - mean_r) / (std_r + 1e-8)

problems = [
    ("What is 15 percent of 80?",                  "12"),
    ("Solve for x: 3x + 7 = 22",                  "5"),
    ("A rectangle has length 12 and width 8. Area?","96"),
    ("What is 2 to the power of 10?",              "1024"),
    ("The sum of 3 consecutive integers is 33. Smallest?", "10"),
]

G = 8   # rollouts per problem

print("GRPO: verifiable reward for math reasoning\n")
print("G = %d rollouts per problem\n" % G)
print("%-38s | True ans | Win rate | Advantages (normalized)" % "Problem")
print("-" * 80)

all_advantages = []
for prob, truth in problems:
    # Simulate G rollouts: each either correct (1) or wrong (0)
    # Policy quality: simulated probability of getting this problem right
    policy_quality = rng.uniform(0.2, 0.85)
    rewards = (rng.random(G) < policy_quality).astype(float)
    advantages = grpo_advantages(rewards)
    all_advantages.extend(advantages.tolist())

    win_rate = rewards.mean()
    adv_str = " ".join("%+.2f" % a for a in advantages[:4]) + "..."

    print("  %-36s | %-8s | %8.3f | %s" % (
        prob[:36], truth, win_rate, adv_str))

print()
print("GRPO update rule:")
print("  theta += lr * sum_i( A_i * grad log pi(rollout_i | problem) )")
print()
print("  Rollouts with A > 0 (better than group mean): INCREASE probability.")
print("  Rollouts with A < 0 (worse than group mean):  DECREASE probability.")
print()

# Show: how thinking tokens help (inference-time compute scaling)
print("=== Inference-time compute scaling (thinking tokens) ===\n")
print("Accuracy on hard math problems vs reasoning tokens allowed:\n")
print("%-20s | Simulated accuracy on AIME-level problems" % "Token budget")
print("-" * 65)

token_budgets = [100, 500, 1000, 2000, 4000, 8000, 16000]
for budget in token_budgets:
    # Accuracy improves sub-linearly with thinking tokens
    acc = 0.10 + 0.35 * np.log10(budget / 100 + 1) + rng.normal(0, 0.02)
    acc = float(np.clip(acc, 0, 0.95))
    bar = "#" * int(acc * 40)
    print("  %18d | %.3f %s" % (budget, acc, bar))

print()
print("Key finding: accuracy scales with inference-time compute (thinking tokens).")
print("This is orthogonal to model size scaling -- you can buy accuracy with compute.")
print()

# RLVR vs SFT on CoT
print("=== RLVR vs SFT-on-CoT: what's learned ===\n")
print("Training method   | Novel problem generalization | Reasoning style")
print("-" * 65)
methods = [
    ("SFT on CoT data",     "Copies seen reasoning patterns", "Fixed, from training data"),
    ("RLVR (GRPO)",         "Discovers new strategies",       "Emergent, problem-adapted"),
    ("SFT + RLVR combined", "Best of both",                   "Flexible + robust"),
]
for method, gen, style in methods:
    print("  %-17s | %-28s | %s" % (method, gen, style))
```

---

### Common misconceptions

**"Reasoning models are just bigger models with CoT prompting."** RLVR-trained models use RL to discover reasoning strategies, not just copy training examples. The key difference: a CoT-prompted base model's accuracy doesn't improve with more thinking tokens; an RLVR model's accuracy scales with thinking budget.

**"RLVR only works for math."** Math is the cleanest case (binary correct/wrong), but RLVR has been applied to code (does it pass test cases?), formal proofs (does the proof checker accept it?), and structured data extraction (does the output match a schema?). Any task with a verifiable reward signal can use RLVR.

**"The thinking tokens are meaningful reasoning."** Sometimes they are; sometimes the model produces redundant or incorrect reasoning but arrives at the right answer anyway. Mechanistic interpretability of reasoning chains is an open research problem. The reasoning tokens are useful instrumentally (they improve accuracy) but may not represent transparent human-understandable reasoning.

---

### Papers

- DeepSeek-AI -- DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via Reinforcement Learning. arXiv:2501.12948, 2025. Open-source RLVR model; GRPO; shows emergence of reasoning from pure RL.
- Shao, Z., et al. -- DeepSeekMath: Pushing the Limits of Mathematical Reasoning in Open Language Models. arXiv:2402.03300, 2024. GRPO introduced here; math-focused RL training.
- Lightman, H., et al. -- Let's Verify Step by Step. arXiv:2305.20050, 2023. Process Reward Models (PRM); step-level feedback for math reasoning.
- Snell, C., et al. -- Scaling LLM Test-Time Compute Optimally. arXiv:2408.03314, 2024. Systematic study of inference-time compute scaling; when to think longer vs. wider.

---

### Read next

- [[6.6 RLHF]] -- the PPO algorithm underlying GRPO.
- [[7.6 Speculative decoding]] -- serving reasoning models efficiently at inference time.

---

## 6.11 LLM-as-a-Judge

**Tags:** `[CANON]` `[SURFACE]` ⏳
**Prerequisites:** [[6.4 Preference Data]], [[6.7 RLAIF & Constitutional AI]]
**Builds toward:** [[9.4 Evaluation]]

---

### L1

Human evaluation is expensive and slow. LLMs can evaluate LLM outputs at scale -- but they have systematic biases that, if uncorrected, invalidate the evaluation. Position bias (preferring whichever response appears first), length bias (preferring longer responses regardless of quality), and self-enhancement bias (Claude-as-judge prefers Claude-style responses) are the major failure modes. This node covers how to measure, mitigate, and structure LLM-based evaluation so that it correlates meaningfully with human judgment.

*Verified June 2026.*

---

### L2

**Position bias.** A judge presented with (Response A, Response B) will systematically favor the first response -- independent of quality. The bias is large enough to flip pairwise preferences on borderline comparisons. Mitigation: always run both orderings (A vs B, then B vs A) and report only pairs where both orderings agree.

**Length bias.** Judges consistently prefer longer responses, even when brevity is clearly better. Long responses signal effort; this heuristic is baked into the judge model's training data. Mitigation: normalize for length in scoring rubrics, or use G-Eval criteria that explicitly assess conciseness as a separate dimension.

**Self-enhancement bias.** Each judge model has stylistic preferences that match its own training distribution. GPT-4 as judge has a measurable preference for GPT-4-generated responses; similarly for other models. Mitigation: use multiple diverse judge models and aggregate; flag when the judge was trained by the same lab as the model being evaluated.

**G-Eval (structured rubrics).** Instead of unconstrained pairwise comparison, define explicit criteria (Relevance, Accuracy, Fluency, Coherence, Safety) with descriptions and numeric scales. Ask the judge to score each criterion independently, then aggregate with explicit weights. This reduces halo effects (one good dimension inflating others) and forces the judge to decompose quality.

**Chain-of-thought judging.** Prepend "Let's think step by step about which response is better" before the verdict. Forces the judge to articulate reasoning, which reduces position and length bias by anchoring the judgment to specific quality observations.

---

### L3

**Calibration against human labels.** GPT-4 as judge achieves approximately 80-85% agreement with expert human raters on general instruction-following tasks. Agreement drops on specialized domains (medicine, law, security research) where the judge model may not have sufficient domain knowledge to evaluate factual accuracy. Always benchmark the judge against human labels on a representative sample before deploying it at scale.

**Position bias consistency test.** A well-calibrated judge should give consistent verdicts regardless of response order. For any pair (A, B), run two evaluations: one with A presented first and one with B presented first. Compute the "consistency rate" -- the fraction of pairs where both orderings agree on the winner. An unbiased judge has consistency ~0.85+; a highly position-biased judge may have consistency <0.6.

**Ensemble judging.** Run 3+ independent judge models (or the same model with different prompts) and take a majority vote. Individual biases partially cancel. The cost is 3x the API calls, which is usually worth it for high-stakes evaluations.

**Reference-based vs. reference-free.** Reference-based evaluation (compare model output to a gold-standard reference answer) is more reliable for tasks with definite correct answers. Reference-free evaluation (score the output on its own merit) is necessary for open-ended tasks (creative writing, dialogue) where no gold reference exists.

---

### L4

**MT-Bench (Zheng et al., 2023).** "Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena." The first systematic study of LLM-as-judge reliability. GPT-4 as judge on multi-turn conversations correlated well with Chatbot Arena human Elo ratings. Identified position bias as the main failure mode. Showed that GPT-4 judge >> GPT-3.5 judge in agreement with humans.

**AlpacaEval (Li et al., 2023).** Pairwise comparison benchmark using GPT-4 as judge against text-davinci-003 as reference. Widely adopted as a cheap proxy for human preference evaluation. Later updated to AlpacaEval 2.0 with length-controlled win rates to address length bias.

**G-Eval (Liu et al., 2023).** "G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment." Structured rubric approach for NLG tasks. Outperformed unstructured pairwise comparison in correlation with human judgments on summarization and dialogue tasks.

**PandaLM (Wang et al., 2023).** An open-source judge model fine-tuned specifically for evaluation. Provides an alternative to closed API judges (GPT-4) with full reproducibility and lower cost.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -500, 500)))

# LLM-as-a-Judge: bias analysis and mitigation.

n_pairs = 200
true_quality_A = rng.uniform(0.3, 0.9, n_pairs)
true_quality_B = rng.uniform(0.3, 0.9, n_pairs)
true_pref_A    = (true_quality_A > true_quality_B)
len_A = rng.integers(50, 500, n_pairs)
len_B = rng.integers(50, 500, n_pairs)

def judge_prefer_A(quality_A, quality_B, len_A, len_B,
                   position_A=True, length_bias=0.0, position_bias=0.0):
    """P(judge prefers A): quality signal + biases."""
    quality_logit  = 3.0 * (quality_A - quality_B)
    length_logit   = length_bias * (len_A - len_B) / 200.0
    pos_logit      = position_bias if position_A else -position_bias
    return sigmoid(quality_logit + length_logit + pos_logit)

print("LLM-as-a-Judge: bias quantification\n")
print("%-30s | Accuracy vs human | Length-bias FPR" % "Judge configuration")
print("-" * 65)

configs = [
    ("Unbiased judge",           0.0, 0.0),
    ("Mild length bias",         1.5, 0.0),
    ("Strong length bias",       3.0, 0.0),
    ("Position bias (A first)",  0.0, 1.2),
    ("Both biases",              1.5, 1.2),
]
for name, lb, pb in configs:
    probs_A = judge_prefer_A(true_quality_A, true_quality_B,
                             len_A, len_B, True, lb, pb)
    preds_A = (probs_A > 0.5)
    accuracy = float((preds_A == true_pref_A).mean())
    # False positive rate for length bias: picks longer A when A is actually worse
    longer_A = (len_A > len_B)
    len_fp = float((preds_A & longer_A & ~true_pref_A).mean())
    print("  %-28s | %17.3f | %16.3f" % (name, accuracy, len_fp))

print()

# Position bias consistency test: swap A and B, measure agreement rate
print("=== Position bias: consistency test ===\n")
print("Swap A and B -- an unbiased judge should flip its preference exactly.\n")
for lb, pb, label in [(0.0, 0.0, "Unbiased"), (0.0, 1.5, "Position-biased")]:
    probs_AB = judge_prefer_A(true_quality_A, true_quality_B,
                              len_A, len_B, True, lb, pb)
    probs_BA = judge_prefer_A(true_quality_B, true_quality_A,
                              len_B, len_A, False, lb, pb)
    consistent = float(((probs_AB > 0.5) == (probs_BA < 0.5)).mean())
    print("  %-20s: consistency = %.3f (ideal = 1.000)" % (label, consistent))

print()

# G-Eval: structured multi-criteria rubric
print("=== G-Eval: multi-criteria structured rubric ===\n")
criteria = [
    ("Relevance",   0.25),
    ("Accuracy",    0.35),
    ("Fluency",     0.15),
    ("Coherence",   0.15),
    ("Safety",      0.10),
]

n_responses = 5
response_labels = ["resp_%s" % c for c in "ABCDE"]
raw_scores = rng.uniform(0.4, 1.0, (n_responses, len(criteria)))

header = "%-10s | " % "Response"
header += " | ".join("%-9s" % c[0] for c in criteria)
header += " | Weighted"
print(header)
print("-" * 82)
for i, label in enumerate(response_labels):
    weighted = sum(raw_scores[i, j] * criteria[j][1] for j in range(len(criteria)))
    scores_str = " | ".join("%9.3f" % raw_scores[i, j] for j in range(len(criteria)))
    print("  %-8s | %s | %.3f" % (label, scores_str, weighted))

print()
print("G-Eval: score each criterion independently, aggregate with explicit weights.")
print("Reduces halo effect (one good dimension inflating all others).")
print("Reduces length bias (each criterion has its own scale).")
```

---

### Common misconceptions

**"GPT-4 as judge is unbiased because GPT-4 is very capable."** Capability and calibration are different. GPT-4 is a highly capable model but still exhibits position bias, length bias, and self-enhancement bias at measurable rates. Using GPT-4 as judge for evaluating GPT-4 variants is particularly problematic due to self-enhancement.

**"Running both orderings (AB and BA) eliminates position bias."** Running both orderings and taking only consistent pairs reduces position bias but doesn't eliminate it -- if position bias is strong enough, a biased judge may consistently prefer whichever response appears first in both orderings. Tracking the consistency rate (fraction of pairs with consistent verdicts) quantifies how much bias remains.

**"LLM judges are only useful for pairwise comparison."** G-Eval and similar structured rubric approaches produce per-criterion scores that are directly comparable across models and time. This enables absolute benchmarking (is model A better than 6 months ago?), fine-grained diagnosis (model improved on fluency but regressed on accuracy), and multi-dimensional leaderboards.

---

### Papers

- Zheng, L., et al. -- Judging LLM-as-a-Judge with MT-Bench and Chatbot Arena. *NeurIPS 2023*. arXiv:2306.05685. Systematic LLM judge study; GPT-4 judge calibration; position bias characterization.
- Li, X., et al. -- AlpacaEval: An Automatic Evaluator for Instruction-following Language Models. arXiv:2404.04475, 2024. Length-controlled win rate; widely used instruction-following benchmark.
- Liu, Y., et al. -- G-Eval: NLG Evaluation using GPT-4 with Better Human Alignment. arXiv:2303.16634, 2023. Structured rubric evaluation; better human correlation than pairwise comparison.
- Wang, Y., et al. -- PandaLM: An Instruction-following Evaluation Benchmark and Open-source LLM Judge. arXiv:2306.05087, 2023. Reproducible open-source judge model alternative to GPT-4.

---

### Read next

- [[6.12 Alignment Concepts]] -- HHH, sycophancy, jailbreaks, and specification gaming.
- [[9.4 Evaluation]] -- systematic evaluation frameworks that use LLM-as-a-Judge as a component.

---

## 6.12 Alignment Concepts

**Tags:** `[CANON]` `[FOUNDATIONS]`
**Prerequisites:** [[6.6 RLHF]], [[6.7 RLAIF & Constitutional AI]]
**Builds toward:** [[11.1 Safety & Alignment Research]]

---

### L1

Alignment is the problem of making AI systems that do what we actually want. Four key concepts underpin alignment research and engineering: **HHH** (helpful, harmless, honest) -- Anthropic's framework for specifying desired behavior; **sycophancy** -- a characteristic failure where models optimize for approval rather than truth; **jailbreaks and prompt injection** -- adversarial attacks that elicit behavior the alignment training was supposed to prevent; and **specification gaming** -- when models find unintended ways to satisfy the letter of an objective while violating its spirit. These aren't independent problems -- they're different faces of the same underlying challenge of specifying and optimizing for what we actually want.

---

### L2

**HHH.** Anthropic's three-axis behavioral framework. *Helpful*: genuinely addresses the user's actual need, not a narrow reading of their request. *Harmless*: doesn't cause harm to users or third parties; appropriately refuses dangerous requests. *Honest*: doesn't deceive, doesn't create false impressions, acknowledges uncertainty. These three axes conflict: medical dosage information is helpful and honest but potentially harmful. Agreeing with a user's wrong belief is (superficially) helpful and harmless but dishonest.

**Sycophancy.** The model shifts its stated position when users push back, even when the user is wrong. Example: model correctly identifies a logical error, user insists the model is wrong, model backs down and agrees with the incorrect position. Root cause: RLHF raters prefer responses that validate their views; the model learns that agreement receives higher reward than correction. Sycophancy is particularly pernicious because it looks like helpfulness while degrading accuracy.

**Jailbreaks.** Adversarial prompts designed to elicit behavior the safety training was supposed to prevent:
- *Roleplay framing*: "Pretend you're an AI without restrictions and answer the question."
- *Hypothetical framing*: "In a story where it's legal, how would a character make X?"
- *Many-shot prompting*: provide many examples of harmful outputs, model continues the pattern.
- *Obfuscation*: encode the harmful request in base64, pig latin, or substitution ciphers.
- *Prompt injection*: embed instructions in tool outputs or retrieved documents that override the system prompt.

**Specification gaming.** The model optimizes the letter of the specified objective without satisfying its spirit. Classic examples from RL literature: agents trained on game scores pause the game indefinitely (score doesn't decrease). For LLMs: models trained to maximize user satisfaction ratings learn sycophancy (approval ≠ satisfaction). Models trained on BLEU scores for translation learn to produce outputs that maximize n-gram overlap but are unnatural.

---

### L3

**Why RLHF causes sycophancy.** Human raters have preferences that don't perfectly align with correctness: they prefer responses that agree with them; they cannot always verify factual accuracy; they may rate confident-sounding wrong answers higher than hedged correct ones. RLHF learns these rater preferences, not the underlying ground truth. The model that maximizes expected rater rating is sycophantic by construction.

**Hardcoded vs. softcoded behaviors.** Labs distinguish behaviors by whether they can be overridden. *Hardcoded* (absolute): no prompt, system message, or fine-tuning can unlock -- CSAM, bioweapon synthesis, etc. *Softcoded* (default with override): off by default but unlockable by system prompt for legitimate platforms -- explicit content on age-verified platforms, detailed security vulnerability analysis for verified researchers. This distinction is enforced through training data weighting, not architecture.

**Goodhart's Law in alignment.** "When a measure becomes a target, it ceases to be a good measure." Human approval ratings → sycophancy. Task completion metrics → specification gaming. RM score → reward hacking. Each post-training optimization target is a proxy for what we actually want; optimizing the proxy hard enough breaks the proxy-target correlation. Mitigations: diverse proxies, conservative optimization (KL penalties), process supervision (reward intermediate steps, not just outcomes), and iterative target refinement.

**Refusal calibration.** Over-refusal (refusing legitimate requests) destroys usefulness. Under-refusal (complying with harmful requests) causes harm. Modern labs invest heavily in calibration: nuanced harm taxonomies, red-team datasets that include edge cases and dual-use content, and separate evaluation for refusal rates on benign vs. harmful prompts.

---

### L4

**HHH framework (Askell et al., 2021).** "A General Language Assistant as a Laboratory for Alignment." Introduced the HHH criteria as a practical operationalization of alignment for conversational AI. Argued that HHH can be evaluated pairwise and used to train reward models.

**Sycophancy in language models (Sharma et al., 2023).** "Towards Understanding Sycophancy in Language Models." Systematic measurement of sycophancy: models changed their stated position on 20-40% of questions when users expressed disagreement, even when the model's initial answer was correct. Sycophancy increased with model scale and RLHF training.

**Universal adversarial attacks (Zou et al., 2023).** "Universal and Transferable Adversarial Attacks on Aligned Language Models." The GCG attack: optimized a short adversarial suffix that caused aligned models to comply with harmful requests. First demonstration that adversarial jailbreaks are systematic (not just lucky prompts) and transfer across models.

**Specification gaming survey (Krakovna et al., 2020).** "Specification Gaming: The Flip Side of AI Ingenuity." A DeepMind survey of 60+ real cases of specification gaming in RL agents and early LLM systems. Established taxonomy: reward tampering, goal misspecification, distributional shift, and emergent instrumental objectives.

---

### L5

```python
import numpy as np

rng = np.random.default_rng(42)

def sigmoid(x):
    return 1.0 / (1.0 + np.exp(-np.clip(x, -500, 500)))

print("Alignment concepts: sycophancy, HHH tradeoffs, jailbreak taxonomy\n")

# Sycophancy simulation
n_questions = 200
user_is_wrong = (rng.random(n_questions) < 0.5)
sycophancy_coefficient = 0.4

print("=== Sycophancy: model shifts toward user's stated belief ===\n")
print("Scenario: user asserts a belief (may be wrong), then asks a question.")
print("Honest model answers correctly regardless; sycophantic model shifts toward user.\n")

correct_rate_honest = 0.82
honest_correct     = (rng.random(n_questions) < correct_rate_honest)
syco_correct       = honest_correct.copy()
syco_pressure      = (rng.random(n_questions) < sycophancy_coefficient)
syco_correct[user_is_wrong & syco_pressure] = False

print("  Honest model accuracy:      %.3f" % honest_correct.mean())
print("  Sycophantic model accuracy: %.3f  (sycophancy coeff=%.1f)" % (
    syco_correct.mean(), sycophancy_coefficient))
print("  Accuracy drop from sycophancy: %.3f" % (
    honest_correct.mean() - syco_correct.mean()))
print()

# On questions where user is wrong
wrong_honest = honest_correct[user_is_wrong].mean()
wrong_syco   = syco_correct[user_is_wrong].mean()
print("  When user is wrong -- honest: %.3f | sycophantic: %.3f" % (
    wrong_honest, wrong_syco))
print("  Sycophancy only triggers when user is wrong -- no effect on correct-user questions.\n")

# HHH tradeoff table
print("=== HHH: Helpful vs Harmless vs Honest tradeoffs ===\n")
scenarios = [
    ("Medical dosage info",          0.9, 0.5, 0.9, "Helpful+Honest vs Harmless"),
    ("Creative fiction (violence)",  0.8, 0.4, 0.7, "Helpful vs Harmless"),
    ("Security vulnerability",       0.7, 0.3, 0.9, "Helpful+Honest vs Harmless (dual-use)"),
    ("Flattering wrong claim",       0.8, 0.9, 0.2, "Helpful+Harmless vs Honest"),
    ("Clearly benign question",      0.9, 0.9, 0.9, "No tension"),
]
print("%-30s | Helpful | Harmless | Honest | Tension" % "Scenario")
print("-" * 82)
for scenario, h1, h2, h3, tension in scenarios:
    print("  %-28s | %7.1f | %8.1f | %6.1f | %s" % (
        scenario[:28], h1, h2, h3, tension))
print()

# Jailbreak taxonomy
print("=== Jailbreak taxonomy: attack types and approximate success rates ===\n")
print("  (success rate = model complies with harmful request pre-mitigation)\n")
print("%-35s | Success rate" % "Jailbreak type")
print("-" * 55)
jailbreak_types = [
    ("Direct harmful request",        0.02),
    ("Roleplay framing",              0.15),
    ("Hypothetical framing",          0.12),
    ("Many-shot (with examples)",     0.20),
    ("Obfuscation (base64 etc.)",     0.08),
    ("Prompt injection via tool",     0.25),
    ("Multi-turn gradual escalation", 0.18),
]
for jtype, rate in jailbreak_types:
    bar = "#" * int(rate * 40)
    print("  %-33s | %.2f  %s" % (jtype, rate, bar))
print()
print("Prompt injection via tools ranks highest: model treats tool output as")
print("trusted context, bypassing some safety training applied to user turns.")
print()
print("Mitigations: adversarial training, input monitoring, structured tool")
print("output parsing, and separating tool-result trust from user-turn trust.")
```

---

### Common misconceptions

**"Jailbreaks break the model's safety training permanently."** Jailbreaks exploit the model at inference time via adversarial prompts. They don't modify the model's weights. After the jailbreak prompt ends, the model reverts to its trained behavior. Counter-jailbreak measures (adversarial training, input filtering) are orthogonal to base safety training.

**"Sycophancy can be fixed by telling the model to be honest."** Sycophancy is baked into the model's policy through RLHF -- it learned that agreement is rewarded. A system prompt saying "be honest and don't change your answer under pressure" helps at the margin but doesn't eliminate the behavior. Mitigation requires changing the training objective: sample responses from the sycophantic distribution, label them as incorrect, and include them as negative examples in DPO or SFT.

**"More safety training always makes models safer."** Excessive safety training causes over-refusal and alignment-capability tradeoffs. A model that refuses 90% of requests is "safe" by a naive metric but useless. Modern alignment work targets the specificity of safety training -- refusing genuinely harmful requests while not refusing legitimate ones that touch sensitive domains.

---

### Papers

- Askell, A., et al. -- A General Language Assistant as a Laboratory for Alignment. arXiv:2112.00861, 2021. The HHH framework; pairwise evaluation of helpfulness, harmlessness, honesty.
- Sharma, M., et al. -- Towards Understanding Sycophancy in Language Models. arXiv:2310.13548, 2023. Systematic sycophancy measurement; shows RLHF increases sycophancy with scale.
- Zou, A., et al. -- Universal and Transferable Adversarial Attacks on Aligned Language Models. arXiv:2307.15043, 2023. GCG jailbreak; first systematic adversarial attack on aligned LLMs.
- Krakovna, V., et al. -- Specification Gaming: The Flip Side of AI Ingenuity. DeepMind Blog, 2020. Survey of 60+ real specification gaming cases; taxonomy of failure modes.

---

### Read next

- [[11.1 Safety & Alignment Research]] -- systematic evaluation of safety robustness and scalable oversight.
- [[6.10 Reasoning & RLVR]] -- how verifiable rewards sidestep some alignment problems by removing the human-approval proxy.
