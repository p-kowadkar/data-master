# Part 12 -- Frontier & Open Problems

> **[SURFACE] -- this part rots fastest.** Every node is dated and cites live sources. Facts below were verified as of **June 2026**. Treat anything here as a snapshot: re-verify against the linked sources before relying on it. The L5 code blocks are CANON (the math doesn't age); the surrounding facts are SURFACE (they do).

---

## 12.1 Reasoning-RL Frontier

*Verified June 2026.*

### L1 -- 5-Minute Intuition
In late 2024, OpenAI's o1 showed that letting a model "think" longer before answering -- generating a long internal chain of reasoning -- dramatically improved math and code performance. In January 2025, DeepSeek-R1 showed you could get there with pure reinforcement learning on verifiable rewards (no human-labeled reasoning traces): reward the model only for getting the final answer right, and coherent reasoning *emerges*. The frontier question for 2026 is: how far does this go beyond math and code, where answers are cheap to verify? Process reward models (scoring each reasoning step, not just the final answer) and reward models for "fuzzy" domains are the active battleground.

### L2 -- Engineer's Model
**The R1 recipe (GRPO)**: Group Relative Policy Optimization. For each prompt, sample a *group* of G completions. Reward each with a rule-based checker (does the final answer match ground truth? is it formatted correctly?). Compute each completion's advantage *relative to its group* -- (reward - group mean) / group std -- and do a policy-gradient update. No separate value network (unlike PPO), which is what makes it cheap.

**Verifiable rewards (RLVR)**: the reward comes from an automatic checker, not a learned reward model. Math (symbolic equality), code (unit tests), formal proofs (Lean type-checks). This sidesteps reward hacking because the checker is ground truth.

**Process reward models (PRMs)**: instead of one reward for the final answer (outcome reward, ORM), score each *step*. A trajectory with a correct answer reached via a flawed step gets penalized. PRMs catch lucky-but-wrong reasoning that ORMs reward. Aggregation: min over steps (worst step gates), product (all steps must hold), or mean.

**The 2026 state**: DeepSeek released a **V4 preview series in April 2026** (improving on the V3/R1 architecture) with three modes -- non-reasoning, reasoning, and a "Max" extended-reasoning mode. The open problem: extending verifiable rewards beyond math/code to domains where correctness isn't cheaply checkable (science, law, open-ended writing) without reintroducing the reward-hacking that learned reward models suffer.

### L3 -- Full Math
GRPO objective for a group of G sampled outputs {o_1, ..., o_G} for prompt q:

```
A_i = (r_i - mean(r_1..r_G)) / (std(r_1..r_G) + eps)     # group-relative advantage

J_GRPO = E[ (1/G) sum_i min( rho_i * A_i, clip(rho_i, 1-eps, 1+eps) * A_i ) ] - beta * KL(pi || pi_ref)
```

where rho_i = pi_theta(o_i|q) / pi_old(o_i|q) is the importance ratio. The group-relative baseline replaces PPO's value function -- the advantage is just standardization within the group, which is unbiased when the group is i.i.d. from the current policy.

PRM aggregation for a trajectory of T steps with step scores s_1..s_T:

```
ORM:           R = s_T                       (only the final answer)
PRM (min):     R = min_t s_t                 (worst step gates)
PRM (product): R = prod_t s_t                (compounding -- penalizes any weak step)
```

### L4 -- Research & History
- **OpenAI o1 (Sep 2024)**: introduced inference-time reasoning scaling; kept the method closed.
- **DeepSeek-R1 (Jan 2025, arXiv 2501.12948; published in Nature 2025, s41586-025-09422-z)**: open weights + the GRPO recipe; showed reasoning emerges from pure RL on verifiable rewards. R1-Zero used *no* SFT cold-start at all.
- **R2 never shipped**: the planned R1 successor was replaced by an R1-0528 update in May 2025; the architectural leap came with the **V4 preview (April 2026)**.
- **Process reward models**: Lightman et al. "Let's Verify Step by Step" (2023) established step-level supervision; 2026 work pushes PRMs into agentic and scientific domains.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

# GRPO: group-relative advantage (the core of the R1 recipe)
def grpo_advantages(rewards):
    """Standardize rewards within the sampled group -- replaces PPO's value net."""
    r = np.array(rewards, dtype=np.float64)
    return (r - r.mean()) / (r.std() + 1e-8)

# Rule-based verifiable reward for a math task
def rule_based_reward(is_correct, has_think_tags, answer_extractable):
    reward = 0.0
    if is_correct:
        reward += 1.0          # outcome reward (the only thing that really matters)
    if has_think_tags:
        reward += 0.1          # format shaping
    if answer_extractable:
        reward += 0.1
    return reward

# A group of 8 sampled completions for one problem: (correct, think_tags, extractable)
group = [
    (True,  True,  True),
    (False, True,  True),
    (True,  True,  True),
    (False, False, False),
    (True,  True,  True),
    (False, True,  True),
    (False, True,  False),
    (True,  True,  True),
]
rewards = [rule_based_reward(*c) for c in group]
adv = grpo_advantages(rewards)

print("GRPO group of 8 completions:")
for i, (r, a) in enumerate(zip(rewards, adv)):
    sign = "reinforce" if a > 0 else "suppress"
    print("  completion {}: reward={:.2f}  advantage={:+.3f}  ({})".format(i, r, a, sign))
print("  group mean reward: {:.3f}  (this is the baseline -- no value net needed)".format(
    float(np.mean(rewards))))

# Process reward model vs outcome reward model
def aggregate(step_scores, method):
    s = np.array(step_scores, dtype=np.float64)
    if method == "min":
        return float(s.min())
    if method == "product":
        return float(np.prod(s))
    return float(s.mean())

traj_good   = [0.95, 0.92, 0.97, 0.94]
traj_flawed = [0.95, 0.30, 0.97, 0.94]   # step 2 is a reasoning error, but answer is right

print("\nPRM vs ORM (a flawed middle step that still reaches the right answer):")
print("{:>10s} {:>10s} {:>10s} {:>10s} {:>10s}".format(
    "trajectory", "ORM(final)", "PRM-min", "PRM-prod", "PRM-mean"))
for name, traj in [("good", traj_good), ("flawed", traj_flawed)]:
    print("  {:>8s} {:>10.2f} {:>10.2f} {:>10.3f} {:>10.3f}".format(
        name, traj[-1], aggregate(traj, "min"), aggregate(traj, "product"),
        aggregate(traj, "mean")))
print("  -> ORM gives both 0.94 (can't see the flaw); PRM-min/product catch it")
```

### Papers
- DeepSeek-AI, "DeepSeek-R1: Incentivizing Reasoning Capability in LLMs via RL" (2501.12948, 2025; Nature 2025)
- Shao et al., "DeepSeekMath: GRPO" (2024)
- Lightman et al., "Let's Verify Step by Step" (PRMs, 2023)

### Study Materials
- DeepSeek-R1 GitHub (github.com/deepseek-ai/DeepSeek-R1)
- DeepSeek V4 model card and docs (verify current state at deepseek.com)
- HuggingFace "Open-R1" reproduction effort

### Common Misconceptions
- "RLVR works for any task" -- it only works where rewards are *cheaply verifiable*. Math, code, formal proofs. Extending to open-ended domains is the open problem precisely because verification is the bottleneck.
- "Reasoning models always reason faithfully" -- the chain of thought is optimized for the answer, not for being a true account of the computation. The visible reasoning can be post-hoc.

### Read Next
- 12.2 Agentic RL (RLVR applied to multi-turn agents)
- 6.6 RLHF / 6.x RL post-training (the foundation GRPO builds on)
- 11.2 Interpretability (are the reasoning traces faithful?)

---

## 12.2 Agentic RL

*Verified June 2026.* 🔗 Appendix A.3, A.4

### L1 -- 5-Minute Intuition
A reasoning model thinks in one long burst then answers. An *agent* takes many turns: read a file, run a command, see the error, fix it, run again. Agentic RL asks: instead of orchestrating a frozen model with clever prompting and scaffolding, can we *train* the model end-to-end on the full multi-turn loop, rewarding it only for whether the task ultimately succeeded? Drop the model into a real repo with a failing test suite, let it work, and reward it if the tests pass. The catch: in hard environments, most attempts fail, so almost every trajectory returns zero reward -- and zero reward means zero learning signal.

### L2 -- Engineer's Model
**End-to-end vs orchestration**: the orchestration camp keeps the model frozen and engineers the harness (ReAct loops, tool registries, retries). The end-to-end camp trains the model's weights on trajectories from the actual environment, so the policy *internalizes* tool use and recovery rather than relying on prompt scaffolding.

**RLVR for agents**: same verifiable-reward idea as 12.1, but the reward arrives after a *multi-turn trajectory*. For a coding agent: generate patch -> run tests -> reward = (tests pass). No human annotation.

**The sparse-reward problem**: agentic environments are multi-step with high failure rates. At 5% task success, only ~5% of rollouts carry any gradient -- the other 95% are uniformly zero, so the policy gradient is dominated by noise. This is *the* central difficulty of agentic RL and is qualitatively harder than single-turn math RL.

**2026 frameworks** addressing it: **Agent-RLVR** (arXiv 2506.11425) adds *environment guidance* to turn sparse signals into learnable ones for SWE agents; **RL-PLUS** and **ProRL Agent** (rollout-as-a-service) tackle multi-turn rollout infrastructure; **Nemotron-Cascade** uses cascade RL + on-policy distillation. The unifying theme: the bottleneck has shifted from the RL algorithm to *reward density and rollout infrastructure*.

### L3 -- Full Math
Multi-turn discounted return for a trajectory tau = (s_0, a_0, ..., s_T):

```
R(tau) = sum_{t=0}^{T} gamma^t r_t
```

With outcome-only reward, r_t = 0 for t < T and r_T in {0, 1}. The policy-gradient estimator:

```
grad J = E_tau[ sum_t grad log pi(a_t | s_t) * A_t ]
```

is high-variance when most R(tau) = 0. With success probability p over N rollouts, the number of rollouts with nonzero reward is ~ Binomial(N, p); at small p the *effective* sample size for learning collapses to N*p. Guidance/reward-shaping raises effective p, which is why Agent-RLVR-style environment hints help.

### L4 -- Research & History
- **Agent-RLVR (2506.11425, 2025)**: guidance + environment rewards for software-engineering agents.
- **ProRL Agent (2603.18815, 2026)**: rollout-as-a-service for multi-turn LLM-agent RL.
- **"Rethinking Agentic RL in LLMs" (2604.27859, 2026)**: survey of where naive RLVR breaks in agentic settings.
- **Nemotron-Cascade 2 (2603.19220, 2026)**: cascade RL + multi-domain on-policy distillation.
- Historical root: this is the multi-turn extension of the single-turn RLVR that made R1 work (12.1).

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

# Multi-turn return: outcome-only reward arrives at the final turn
def trajectory_return(turn_rewards, gamma=0.95):
    g = 0.0
    for r in reversed(turn_rewards):
        g = r + gamma * g
    return g

n_turns = 6
sparse = [0.0] * (n_turns - 1) + [1.0]      # tests pass only at the end
shaped = [0.1, 0.1, 0.2, 0.1, 0.2, 1.0]     # intermediate guidance signals

print("Multi-turn credit assignment (gamma=0.95, 6 turns):")
print("  sparse (outcome-only) return: {:.3f}".format(trajectory_return(sparse)))
print("  shaped (guided) return:       {:.3f}".format(trajectory_return(shaped)))

# The sparse-reward problem: how many rollouts carry a learning signal?
print("\nReward sparsity across 256 rollouts (why agentic RL is hard):")
print("{:>14s} {:>10s} {:>18s}".format("task success%", "rollouts", "nonzero-reward"))
for p in [0.05, 0.15, 0.40, 0.70]:
    successes = rng.random(256) < p
    n_signal = int(successes.sum())
    eff = n_signal / 256.0
    print("  {:>11.0f}% {:>10d} {:>18d}".format(p * 100, 256, n_signal))
print("  -> at 5% success only a handful of rollouts give gradient; the rest are zero")

# Agent-RLVR style: environment guidance raises effective success rate
def with_guidance(base_p, boost):
    return min(0.99, base_p + boost)

print("\nEnvironment guidance (Agent-RLVR) raises the effective success rate:")
print("{:>10s} {:>14s} {:>14s}".format("base", "with guidance", "signal gain"))
for p in [0.05, 0.15]:
    boosted = with_guidance(p, 0.25)
    print("  {:>8.0f}% {:>14.0f}% {:>13.1f}x".format(p * 100, boosted * 100, boosted / p))
print("  -> denser signal is what makes long-horizon agentic RL trainable")
```

### Papers
- Su et al., "Agent-RLVR: Training SWE Agents via Guidance and Environment Rewards" (2506.11425, 2025)
- "Rethinking Agentic Reinforcement Learning in LLMs" (2604.27859, 2026)
- "ProRL Agent: Rollout-as-a-Service for Multi-Turn LLM Agents" (2603.18815, 2026)

### Study Materials
- "How Top AI Labs Are Building RL Agents in 2026" (Daily Dose of DS)
- SWE-bench + SWE-gym environments (the canonical agentic-RL testbed)

### Common Misconceptions
- "Agentic RL replaces scaffolding" -- in 2026 it complements it; trained agents still run inside harnesses. The frozen-model orchestration approach (Appendix A) is still dominant in production because training is expensive and brittle.
- "More turns = better" -- longer horizons make credit assignment exponentially harder and reward sparser. There's a real tradeoff, not a free lunch.

### Read Next
- A.3 Agent design / A.4 Multi-agent orchestration (the orchestration alternative)
- 12.1 Reasoning-RL (the single-turn foundation)
- 11.1 Evaluation (agent benchmarks like SWE-bench)

---

## 12.3 Brain-Topology / Neuro-Inspired Models

*Verified June 2026.*

### L1 -- 5-Minute Intuition
Two different questions hide under "brain-inspired AI." One: can we *predict* brain activity from AI model activations -- do the representations a vision/language model learns line up with what the brain actually does? Two: can we *build* architectures whose structure mirrors cortical organization? The first is a thriving science: Meta's TRIBE family predicts human fMRI responses to video/audio/language stimuli with foundation models, and the alignment is strong enough to map multisensory integration across the cortical surface. The second -- architectures genuinely shaped by cortical topology -- is far more speculative and mostly aspirational as of 2026.

### L2 -- Engineer's Model
**Encoding models**: the workhorse of the prediction question. Take model activations for a set of stimuli, fit a (regularized) linear map to measured **fMRI** voxel responses, and measure how well held-out voxels are predicted. High predictivity = the model's representation geometry resembles the brain's.

**Meta TRIBE v2 (April 2026)**: a tri-modal foundation model predicting human fMRI responses to video, audio, and language. Built on >1,000 hours of fMRI across 720 subjects. Feature extractors: **LLaMA 3.2** (text), **V-JEPA2** (video), **Wav2Vec-BERT** (audio), fused through a unified Transformer that maps onto the cortical surface. Reported ~70x resolution improvement over prior state-of-the-art; multimodal beats every unimodal variant in higher-order associative regions where the brain integrates senses.

**RSA (Representational Similarity Analysis)**: a model-agnostic comparison. Build a representational dissimilarity matrix (RDM) -- pairwise distances between stimulus representations -- for both the model and the brain, then correlate the two RDMs. This sidesteps the need to learn a direct mapping and compares *geometries* instead.

**Why fMRI, not EEG**: fMRI gives spatial resolution to localize *where* in the cortex representations live -- essential for topology claims. EEG has poor spatial localization. This line of work is fundamentally fMRI-based.

### L3 -- Full Math
Voxelwise ridge encoding model. Given model features X (n_stimuli x d) and voxel responses Y (n_stimuli x n_voxels):

```
W = argmin_W ||X W - Y||^2 + alpha ||W||^2   ->   W = (X^T X + alpha I)^{-1} X^T Y
score_v = corr( (X_test W)[:, v], Y_test[:, v] )    # per-voxel held-out correlation
```

RSA. Build RDM_model and RDM_brain (each n_stimuli x n_stimuli, entry = 1 - corr between stimulus reps), then:

```
RSA = corr( upper_triangle(RDM_model), upper_triangle(RDM_brain) )
```

### L4 -- Research & History
- **Yamins & DiCarlo (2014, 2016)**: deep nets predict primate ventral-stream (IT cortex) responses -- the origin of the model-brain alignment field.
- **Schrimpf et al., "Brain-Score" (2018-2020)**: standardized benchmark scoring model-brain alignment.
- **Meta TRIBE / TRIBE v2 (2025-2026)**: tri-modal fMRI foundation model; mapped multisensory integration topography across cortex. (Neuroscience News, 2025; Progressive Robot coverage, April 2026.)
- **V-JEPA2**: the video encoder inside TRIBE v2; ties this node back to JEPA (10.9).

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

# Encoding model: predict fMRI voxel responses from model activations (ridge regression)
n_stimuli, n_features, n_voxels = 200, 64, 40

# A shared latent semantic space drives the (simulated) brain responses
semantic = rng.normal(0, 1, (n_stimuli, 16))
true_W   = rng.normal(0, 1, (16, n_voxels))
fmri     = semantic @ true_W + rng.normal(0, 0.5, (n_stimuli, n_voxels))

# Two candidate model representations: one that shares the semantic space, one random
aligned = np.concatenate([semantic, rng.normal(0, 1, (n_stimuli, n_features - 16))], axis=1)
random_ = rng.normal(0, 1, (n_stimuli, n_features))

def ridge_encoding_score(X, Y, alpha=1.0, train_frac=0.7):
    n = X.shape[0]
    n_tr = int(n * train_frac)
    Xtr, Xte, Ytr, Yte = X[:n_tr], X[n_tr:], Y[:n_tr], Y[n_tr:]
    d = Xtr.shape[1]
    W = np.linalg.solve(Xtr.T @ Xtr + alpha * np.eye(d), Xtr.T @ Ytr)
    pred = Xte @ W
    corrs = [np.corrcoef(pred[:, v], Yte[:, v])[0, 1] for v in range(Y.shape[1])]
    corrs = [c for c in corrs if not np.isnan(c)]
    return float(np.mean(corrs))

print("fMRI encoding model (predict voxel responses from model activations):")
print("  brain-aligned features: mean voxel r = {:.3f}".format(ridge_encoding_score(aligned, fmri)))
print("  random features:        mean voxel r = {:.3f}".format(ridge_encoding_score(random_, fmri)))

# Representational Similarity Analysis (RSA): compare geometries directly
def rdm(X):
    Xc = X - X.mean(axis=1, keepdims=True)
    Xn = Xc / (np.linalg.norm(Xc, axis=1, keepdims=True) + 1e-8)
    return 1.0 - (Xn @ Xn.T)

def rsa_score(X, Y):
    rx, ry = rdm(X), rdm(Y)
    iu = np.triu_indices(X.shape[0], k=1)
    return float(np.corrcoef(rx[iu], ry[iu])[0, 1])

print("\nRSA (model representational geometry vs brain geometry):")
print("  brain-aligned vs fMRI: RSA = {:.3f}".format(rsa_score(aligned, fmri)))
print("  random vs fMRI:        RSA = {:.3f}".format(rsa_score(random_, fmri)))
print("  -> alignment shows the model's geometry matches the brain's, not just accuracy")
```

### Papers
- Yamins et al., "Performance-optimized hierarchical models predict neural responses in higher visual cortex" (2014)
- Schrimpf et al., "Brain-Score: Which ANN is most brain-like?" (2018)
- Meta AI, TRIBE / TRIBE v2 technical reports (2025-2026)

### Study Materials
- Brain-Score platform (brain-score.org)
- Meta TRIBE coverage: Neuroscience News, Progressive Robot (April 2026) -- verify against Meta's primary release
- Kriegeskorte et al., RSA tutorial

### Common Misconceptions
- "Models that predict the brain are how the brain works" -- predictivity shows representational similarity, not mechanistic equivalence. A linear map aligning two representations does not mean the brain runs backprop.
- "This uses EEG" -- no. Spatial localization of cortical topography requires fMRI. EEG lacks the spatial resolution for these claims.

### Read Next
- 10.9 JEPA (V-JEPA2 is TRIBE v2's video encoder)
- 11.2 Interpretability (probing/RSA as shared methodology)
- 12.4 Neuromorphic hardware (the *hardware* side of brain-inspiration)

---

## 12.4 Neuromorphic Hardware

*Verified June 2026.*

### L1 -- 5-Minute Intuition
GPUs compute densely: every neuron, every layer, every clock cycle, whether or not anything interesting is happening. Brains don't -- a cortical neuron is silent ~98% of the time and only spends energy when it spikes. Neuromorphic chips copy that: they're event-driven, processing discrete spikes only when they occur, and they co-locate memory with compute to kill the von Neumann memory-bottleneck. The payoff is energy: IBM's NorthPole reports ~25x better energy efficiency than leading GPUs on image recognition. The catch: you have to train and run *spiking* neural networks, which don't map cleanly onto the backprop-on-dense-tensors paradigm that the whole deep-learning stack is built around.

### L2 -- Engineer's Model
**Spiking neuron (LIF)**: the Leaky Integrate-and-Fire model. Membrane potential integrates incoming current, leaks toward rest over time, and emits a spike (then resets) when it crosses a threshold. Information is encoded in spike *timing* and *rate*, not continuous activations.

**Event-driven sparsity = the energy win**: a dense layer costs (neurons x timesteps) operations regardless of activity. A spiking layer costs operations only where spikes fire. At biological ~1-2% activity, that's a 50-100x reduction in compute events.

**Compute-in-memory**: classic von Neumann machines shuttle data between separate memory and compute, and that data movement dominates energy. NorthPole distributes memory across 256 cores *on the same die*, eliminating the off-chip memory trip.

**2026 hardware landscape**:
- **Intel Loihi 3** (early 2026): 4nm, ~8M neurons, ~64B synapses, ~8x density over Loihi 2; asynchronous SNNs.
- **IBM NorthPole**: 256 on-die cores, ~25x energy efficiency vs leading GPUs on image recognition; aimed at edge inference (drones, medical, satellite).
- Also: BrainChip Akida, SpiNNaker (Manchester).

**The open problem**: training. Spikes are non-differentiable, so you need surrogate gradients or ANN-to-SNN conversion. And the software ecosystem (no PyTorch-equivalent maturity) keeps neuromorphic mostly in research/edge niches rather than mainstream LLM serving.

### L3 -- Full Math
LIF neuron dynamics (discrete time, step dt):

```
dv/dt = (-v + I(t)) / tau
v[t]  = v[t-1] + dt * (-v[t-1] + I[t]) / tau
if v[t] >= v_thresh:  emit spike; v[t] <- v_reset
```

tau is the membrane time constant (controls leak rate). Firing rate increases with input current I above the rheobase.

Energy model (event-driven):

```
dense_ops = N_neurons * T_steps
spike_ops = N_neurons * T_steps * activity_sparsity
speedup   = dense_ops / spike_ops = 1 / activity_sparsity
```

### L4 -- Research & History
- **Mead (1980s)**: coined "neuromorphic"; analog VLSI mimicking neural systems.
- **IBM TrueNorth (2014)**: 1M neurons, 256M synapses; NorthPole (2023) is its inference-optimized successor.
- **Intel Loihi (2017) -> Loihi 2 (2021) -> Loihi 3 (2026)**: programmable on-chip learning, asynchronous SNNs.
- **Surrogate gradients (Neftci et al., 2019)**: made gradient-based SNN training practical by smoothing the non-differentiable spike.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

# Leaky Integrate-and-Fire (LIF) spiking neuron
def lif_neuron(input_current, tau=10.0, v_thresh=1.0, v_reset=0.0, dt=1.0):
    v = 0.0
    spikes, trace = [], []
    for i_t in input_current:
        v = v + dt * (-v + i_t) / tau
        if v >= v_thresh:
            spikes.append(1)
            v = v_reset
        else:
            spikes.append(0)
        trace.append(v)
    return np.array(spikes), np.array(trace)

T = 100
for I in [0.8, 1.5, 3.0]:
    spikes, _ = lif_neuron(np.full(T, I))
    n_sp = int(spikes.sum())
    isi = int(T / n_sp) if n_sp > 0 else 0
    print("LIF neuron, input I={:.1f}: {:>2d} spikes / {} steps, "
          "rate={:.2f}, ISI~{} steps".format(I, n_sp, T, spikes.mean(), isi))

# Event-driven energy advantage: ops only happen where spikes fire
def energy_comparison(activity_sparsity, n_neurons=1_000_000, n_timesteps=100):
    dense_ops = n_neurons * n_timesteps
    spike_ops = int(n_neurons * n_timesteps * activity_sparsity)
    return dense_ops, max(1, spike_ops)

print("\nEvent-driven energy advantage (1M neurons x 100 steps):")
print("{:>14s} {:>18s} {:>18s} {:>10s}".format(
    "spike sparsity", "dense ops", "spike-driven ops", "speedup"))
for sparsity in [0.50, 0.10, 0.02, 0.01]:
    dense, spike = energy_comparison(sparsity)
    print("  {:>11.0f}% {:>18,} {:>18,} {:>9.0f}x".format(
        sparsity * 100, dense, spike, dense / spike))
print("  -> cortex runs at ~1-2% activity; that sparsity is the whole energy story")
```

### Papers
- Merolla et al., "A million spiking-neuron integrated circuit (TrueNorth)" (Science, 2014)
- Davies et al., "Loihi: A Neuromorphic Manycore Processor" (2018)
- Modha et al., "Neural inference at the frontier of energy, space, and time (NorthPole)" (Science, 2023)
- Neftci et al., "Surrogate Gradient Learning in Spiking Neural Networks" (2019)

### Study Materials
- Intel Neuromorphic Research Community (Loihi)
- snnTorch / Norse (PyTorch-based SNN training libraries)
- "Neuromorphic Computing in 2026" overviews (verify chip specs against vendor docs)

### Common Misconceptions
- "Neuromorphic chips will replace GPUs for LLMs" -- as of 2026 they target *edge inference* (low power), not training or datacenter LLM serving. The software ecosystem and training story aren't there.
- "SNNs train like normal nets" -- spikes are non-differentiable; you need surrogate gradients or ANN-to-SNN conversion, both with accuracy/latency tradeoffs.

### Read Next
- 12.3 Brain-topology (the representational side of brain-inspiration)
- 8.1 Quantization (the other route to efficient inference -- on conventional hardware)
- 3.x Activation functions (the dense-activation paradigm SNNs depart from)

---

## 12.5 Post-Transformer Architectures

*Verified June 2026.*

### L1 -- 5-Minute Intuition
Attention is O(L^2): doubling context quadruples the compute, and the KV-cache grows linearly with sequence length, eating memory at inference. The post-transformer bet is to replace attention with something that scales *linearly* in sequence length and keeps a *fixed-size* state -- state space models (Mamba), linear attention, modern RNNs (RWKV, xLSTM). In 2026 these moved from research curiosity to production option. The pragmatic consensus that emerged: don't go pure -- build *hybrids* with a small fraction of attention layers, getting most of the efficiency while keeping the few things attention is uniquely good at (precise long-range retrieval).

### L2 -- Engineer's Model
**Why attention is expensive**: the L x L attention matrix is O(L^2) compute and the KV-cache is O(L) memory that you carry for every generated token. At 128K context this dominates both cost and latency.

**SSMs (Mamba)**: a linear recurrence with a fixed-size hidden state. Compute is O(L), and crucially the state is *constant* in L -- no growing KV-cache. The "selective" mechanism (S6 in Mamba, multi-head in Mamba-3) lets the recurrence's dynamics depend on the input, which is what closed most of the quality gap with attention.

**The 2026 lineup** (verify live -- this is the fastest-moving node):
- **Mamba-3** (March 2026; CMU/Princeton/Cartesia/Together AI): multi-head selective SSM; handles 64K-128K contexts at a fraction of transformer GPU cost.
- **RWKV-7** and **xLSTM**: the two other major linear-attention/RNN releases of 2026.
- **Jamba** (AI21): production Transformer-SSM hybrids.

**The hybrid consensus**: pure SSMs underperform on tasks needing precise associative recall (exact copying, retrieval). The emerging rule of thumb is to interleave a small ratio of attention layers -- roughly **1-in-8 to 1-in-10** -- and only go pure Mamba if you've validated your workload doesn't need retrieval.

### L3 -- Full Math
Attention vs SSM cost (per layer):

```
attention_flops ~ 2 * L^2 * d        (quadratic in sequence length)
ssm_flops       ~ L * d * d_state    (linear in sequence length)
```

Inference memory:

```
kv_cache_bytes  = 2 * L * n_layers * n_heads * d_head * bytes   (grows with L)
ssm_state_bytes = d * d_state * n_layers * bytes                (constant in L)
```

Hybrid cost with attention ratio rho over n_layers:

```
cost = (rho * n_layers) * attention_flops + ((1-rho) * n_layers) * ssm_flops
```

### L4 -- Research & History
- **S4 (Gu et al., 2021)**: structured state space sequence models; the breakthrough that made SSMs competitive on long-range tasks.
- **Mamba / S6 (Gu & Dao, 2023)**: input-selective SSM with hardware-aware scan; the model that put SSMs on the LLM map.
- **RWKV (2023+)**: attention-free RNN with transformer-like training parallelism; RWKV-7 (2026).
- **xLSTM (Beck et al., 2024)**: modernized LSTM with exponential gating and matrix memory; 2026 releases.
- **Mamba-3 (March 2026)**: multi-head selective SSM; the current SSM frontier.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

d_model = 4096

def attention_flops(L, d):
    return 2 * (L ** 2) * d            # O(L^2)

def ssm_flops(L, d, d_state=16):
    return L * d * d_state             # O(L)

print("Compute scaling: Transformer attention vs SSM (Mamba-style):")
print("{:>10s} {:>20s} {:>18s} {:>10s}".format("seq_len", "attn FLOPs", "ssm FLOPs", "ratio"))
for L in [512, 2048, 8192, 32768, 131072]:
    a, s = attention_flops(L, d_model), ssm_flops(L, d_model)
    print("  {:>8d} {:>20,} {:>18,} {:>9.0f}x".format(L, a, s, a / s))

# Inference memory: KV-cache grows with L; SSM state is constant
def kv_cache_mb(L, n_layers=32, n_heads=32, d_head=128, bytes_per=2):
    return 2 * L * n_layers * n_heads * d_head * bytes_per / 1e6

def ssm_state_mb(d=4096, d_state=16, n_layers=32, bytes_per=2):
    return d * d_state * n_layers * bytes_per / 1e6

print("\nInference memory (KV-cache vs constant SSM state):")
print("{:>10s} {:>16s} {:>16s}".format("seq_len", "KV-cache (MB)", "SSM state (MB)"))
const_state = ssm_state_mb()
for L in [2048, 8192, 32768, 131072]:
    print("  {:>8d} {:>16.1f} {:>16.1f}".format(L, kv_cache_mb(L), const_state))

# The 2026 hybrid consensus: a small fraction of attention layers
def hybrid_cost(n_layers, attn_ratio, L, d):
    n_attn = max(1, int(round(n_layers * attn_ratio)))
    n_ssm = n_layers - n_attn
    return n_attn * attention_flops(L, d) + n_ssm * ssm_flops(L, d)

print("\nHybrid architecture cost (32 layers, L=32768):")
full = 32 * attention_flops(32768, d_model)
for ratio, label in [(1.0, "pure transformer"), (1/8, "1-in-8 hybrid"), (1/10, "1-in-10 hybrid")]:
    c = hybrid_cost(32, ratio, 32768, d_model)
    print("  {:18s}: {:.3f}x of pure-transformer cost".format(label, c / full))
print("  -> 1-in-8 keeps attention's retrieval strength at a fraction of the cost")
```

### Papers
- Gu et al., "Efficiently Modeling Long Sequences with Structured State Spaces" (S4, 2021)
- Gu & Dao, "Mamba: Linear-Time Sequence Modeling with Selective State Spaces" (2023)
- Beck et al., "xLSTM: Extended Long Short-Term Memory" (2024)
- Mamba-3 release (CMU/Princeton/Cartesia/Together AI, March 2026)

### Study Materials
- Spheron, "Mamba-3 and SSMs on GPU Cloud" (2026 guide) -- verify live
- The Annotated S4 (srush)
- AI21 Jamba technical report

### Common Misconceptions
- "SSMs make transformers obsolete" -- 2026 reality is hybrids, not replacement. Attention is still uniquely good at exact associative recall; pure SSMs regress on retrieval-heavy tasks.
- "Linear time means strictly faster always" -- at short context, attention's constant factors can win; the SSM advantage shows up at long L. Crossover depends on d, d_state, and hardware.

### Read Next
- 4.4 Self-attention / 7.3 The KV cache (what's being replaced)
- 8.7 SSMs basics / 8.x Mamba (the foundation this builds on)
- 7.x Inference & serving (where KV-cache memory bites)

---

## 12.6 Continual / Lifelong Learning & Memory

*Verified June 2026.*

### L1 -- 5-Minute Intuition
Today's LLMs are frozen the day pretraining ends. Want them to know something new? Retrain, or bolt on retrieval. The dream of continual learning is a model that keeps learning *into its weights* over time without forgetting what it already knew. The villain is **catastrophic forgetting**: fine-tune on task B and the model's task-A ability craters, because gradient descent overwrites the parameters that encoded A. The 2026 work splits into two camps -- methods that protect old weights (regularization, replay, architecture) and *memory layers* that keep knowledge *outside* the weights (Mem0 and friends), sidestepping forgetting entirely by not touching the parameters.

### L2 -- Engineer's Model
**Catastrophic forgetting**: sequential fine-tuning interferes destructively. 2026 mechanistic analysis (arXiv 2601.18699) found that **15-23% of attention heads in lower layers** are severely disrupted during continual fine-tuning, and this correlates with early forgetting -- forgetting is localized, not uniform.

**Four families of mitigation** (per the 2026 survey, arXiv 2603.12658):
- **Regularization** (e.g., EWC): penalize changes to parameters important for old tasks, weighted by Fisher information.
- **Replay**: interleave old-task data (or generated pseudo-samples) while learning new tasks.
- **Gradient-based**: project gradients to not interfere with old-task gradients (e.g., orthogonal projection).
- **Architecture**: isolate parameters per task (adapters, masks), so new learning can't overwrite old.

**SDFT (self-distillation fine-tuning)**: a 2026 technique where the model distills from its own prior outputs while learning new skills, letting a single model accumulate skills without regression.

**Memory layers as the pragmatic dodge**: rather than fight forgetting in the weights, keep an external memory. **Mem0** (2025) became a widely adopted agent memory layer (reported ~26% accuracy gains over plain vector retrieval). **MemoryAgentBench** (ICLR 2026) evaluates four competencies: accurate retrieval, test-time learning, long-range understanding, and selective forgetting.

### L3 -- Full Math
Elastic Weight Consolidation. After learning task A with parameters theta_A*, estimate the Fisher information diagonal F (importance of each parameter for A). When learning task B, add the penalty:

```
L_total = L_B(theta) + (lambda/2) * sum_i F_i * (theta_i - theta_A*,i)^2
```

High-Fisher parameters are pinned near their task-A values; low-Fisher ones are free to adapt. F_i is approximated as the mean squared gradient of the log-likelihood at theta_A*.

### L4 -- Research & History
- **Kirkpatrick et al., "Overcoming Catastrophic Forgetting" (EWC, 2017)**: the foundational regularization method.
- **"Continual Learning in LLMs: Methods, Challenges, Opportunities" (2603.12658, 2026)**: the current survey taxonomy.
- **"Mechanistic Analysis of Catastrophic Forgetting" (2601.18699, 2026)**: localized forgetting in lower-layer attention heads.
- **Mem0 (2025)** and **MemoryAgentBench (ICLR 2026)**: the external-memory line.
- Connects to in-context/episodic memory in agents (9.6) and RAG (9.3) as the non-parametric alternative.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

# Elastic Weight Consolidation: protect parameters important to an old task
def fisher_diagonal(grads):
    """Approximate Fisher as mean squared gradient per parameter."""
    return np.mean(np.array(grads) ** 2, axis=0)

def ewc_penalty(theta, theta_old, fisher, lam=1000.0):
    return float(0.5 * lam * np.sum(fisher * (theta - theta_old) ** 2))

d = 10
theta_A = rng.normal(0, 1, d)                 # task-A solution
# Gradients near A's optimum -- some params matter far more than others
importance = np.array([3, 3, 0.1, 0.1, 2, 0.1, 0.1, 1, 0.1, 0.1])
grads_A = rng.normal(0, 1, (50, d)) * importance
fisher_A = fisher_diagonal(grads_A)

# Task B wants to pull every parameter to a new place
theta_B_naive = theta_A + rng.normal(0, 1.5, d)
# EWC shrinks drift in proportion to Fisher importance
theta_B_ewc = theta_A + (theta_B_naive - theta_A) / (1.0 + fisher_A)

print("EWC -- parameter drift after learning task B:")
print("{:>6s} {:>10s} {:>13s} {:>12s}".format("param", "Fisher", "naive drift", "EWC drift"))
for i in range(d):
    print("  {:>4d} {:>10.2f} {:>13.3f} {:>12.3f}".format(
        i, fisher_A[i], abs(theta_B_naive[i] - theta_A[i]), abs(theta_B_ewc[i] - theta_A[i])))
print("  penalty -- naive: {:.1f}   EWC: {:.1f}".format(
    ewc_penalty(theta_B_naive, theta_A, fisher_A),
    ewc_penalty(theta_B_ewc, theta_A, fisher_A)))

# Catastrophic forgetting: old-task accuracy as new tasks arrive
def simulate_forgetting(n_tasks, protection):
    acc = 0.95
    history = [acc]
    for _ in range(n_tasks - 1):
        acc = max(0.30, acc - (1.0 - protection) * 0.15 + rng.normal(0, 0.01))
        history.append(round(acc, 2))
    return history

print("\nOld-task accuracy as 6 new tasks are learned sequentially:")
for prot, label in [(0.0, "no protection"), (0.6, "EWC (lam=1000)"), (0.9, "replay + EWC")]:
    print("  {:18s}: {}".format(label, simulate_forgetting(6, prot)))
print("  -> protection slows the decay; nothing fully eliminates it in the weights")
```

### Papers
- Kirkpatrick et al., "Overcoming catastrophic forgetting in neural networks" (EWC, PNAS 2017)
- "Continual Learning in Large Language Models: Methods, Challenges, and Opportunities" (2603.12658, 2026)
- "Mechanistic Analysis of Catastrophic Forgetting in LLMs" (2601.18699, 2026)
- Chhabra et al. / Mem0 technical report (2025)

### Study Materials
- MemoryAgentBench (ICLR 2026)
- Avalanche continual-learning library
- Cameron Wolfe, "Continual Learning with RL for LLMs" (Substack)

### Common Misconceptions
- "RAG solves continual learning" -- RAG adds *retrievable* knowledge but doesn't update the model's skills or internalized reasoning. It's the non-parametric dodge, not parametric learning.
- "EWC eliminates forgetting" -- it slows it. Over long task sequences, Fisher penalties accumulate and conflict; no single method fully solves lifelong learning as of 2026.

### Read Next
- 9.3 RAG / 9.6 Episodic memory (the non-parametric alternative)
- 8.2 LoRA (adapter-based parameter isolation)
- 12.2 Agentic RL (continual learning for agents that act over time)

---

## 12.7 Multi-Agent Systems & Emergence

🔗 *The roof of the stack -- connects the deep foundations to Appendix A orchestration.*

### L1 -- 5-Minute Intuition
A single model has one perspective and one failure mode. Put several together -- debating, voting, critiquing each other, dividing labor -- and you can get behavior no single agent produces: errors cancel, blind spots get caught, complex tasks decompose. That's the promise of multi-agent systems. But it's not automatic. The math of ensembles says diversity is everything: if your agents make *correlated* mistakes (because they're the same base model with the same biases), stacking more of them buys almost nothing. Emergence is real, but it's gated by independence.

### L2 -- Engineer's Model
**Why this is the "roof"**: everything in Parts 1-11 builds *one* capable model. Multi-agent systems compose those models into something larger -- and the orchestration patterns (sequential, hierarchical, debate, blackboard, swarm, etc.) live in Appendix A. This node is the conceptual bridge: *what does composition actually buy you, and when?*

**Wisdom of crowds, formalized**: a majority vote of n agents each with accuracy p > 0.5 has accuracy that rises toward 1 as n grows -- *if errors are independent* (Condorcet's Jury Theorem). The killer caveat: real agents built on the same base model have *correlated* errors. With high error correlation, the ensemble barely beats a single agent because they all fail on the same inputs together.

**Where emergence shows up**:
- **Debate**: two agents argue opposite sides; a judge picks the winner. Surfaces reasoning a single pass would skip.
- **Generator-critic**: one proposes, another critiques; iterate. Catches errors via a different "lens."
- **Decomposition**: a planner splits a task; specialists solve sub-parts. Beats a monolith on problems that exceed one context.

**The anti-pattern**: adding agents that are near-copies. No diversity, no gain -- just more tokens and more latency. Diversity (different prompts, roles, even different base models) is the lever, not raw count.

### L3 -- Full Math
Condorcet majority vote, independent errors, n agents each correct with probability p:

```
P(ensemble correct) = sum_{k > n/2} C(n,k) p^k (1-p)^(n-k)   -> 1 as n -> inf, if p > 0.5
```

With correlated errors, model a shared-failure component: with probability rho all agents share one common draw (fully correlated), else each draws independently. As rho -> 1, ensemble accuracy -> single-agent accuracy p (no benefit). The effective number of independent agents is roughly n_eff = n / (1 + (n-1) * rho).

### L4 -- Research & History
- **Condorcet (1785)**: the Jury Theorem -- the mathematical root of why ensembles work.
- **Du et al., "Improving Factuality via Multiagent Debate" (2023)**: debate improves reasoning/factuality.
- **Self-consistency (Wang et al., 2022)**: sample many chains, majority-vote the answer -- single-model ensembling.
- **Park et al., "Generative Agents" (2023)**: emergent social behavior in a population of LLM agents.
- Forward pointer: Appendix A.4 catalogs the 12 orchestration patterns this node motivates.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

# When does a multi-agent majority vote beat a single agent?
# It depends on individual accuracy AND error correlation.
def ensemble_accuracy(n_agents, individual_acc, error_corr, n_trials=8000):
    correct = 0
    for _ in range(n_trials):
        if rng.random() < error_corr:
            # correlated regime: agents share one common right/wrong draw
            common = rng.random() < individual_acc
            n_right = n_agents if common else 0
        else:
            # independent regime: each agent draws on its own
            n_right = int(np.sum(rng.random(n_agents) < individual_acc))
        if n_right > n_agents / 2:
            correct += 1
    return correct / n_trials

print("Multi-agent majority vote (each agent accuracy = 0.65):")
print("{:>10s} {:>18s} {:>18s}".format("n_agents", "low corr (0.1)", "high corr (0.7)"))
for n in [1, 3, 5, 9, 15]:
    low  = ensemble_accuracy(n, 0.65, 0.1)
    high = ensemble_accuracy(n, 0.65, 0.7)
    print("  {:>8d} {:>18.3f} {:>18.3f}".format(n, low, high))
print("  -> low correlation: accuracy climbs toward 1.0 (Condorcet)")
print("  -> high correlation: barely moves -- diversity, not count, is the lever")

# Effective number of independent agents under correlation
def n_effective(n, rho):
    return n / (1.0 + (n - 1) * rho)

print("\nEffective independent agents (n=15):")
for rho in [0.0, 0.1, 0.3, 0.7, 1.0]:
    print("  error correlation {:.1f}: n_eff = {:.2f}".format(rho, n_effective(15, rho)))
print("  -> 15 near-identical agents (rho=1.0) act like 1; the rest is wasted tokens")
```

### Papers
- Du et al., "Improving Factuality and Reasoning in Language Models through Multiagent Debate" (2023)
- Wang et al., "Self-Consistency Improves Chain of Thought Reasoning" (2022)
- Park et al., "Generative Agents: Interactive Simulacra of Human Behavior" (2023)

### Study Materials
- Anthropic, "Building Effective Agents" (when multi-agent is/ isn't worth it)
- LangGraph multi-agent docs
- Appendix A.4 of this Atlas (the orchestration patterns)

### Common Misconceptions
- "More agents = better" -- only with low error correlation. Same base model + same prompt = correlated errors = near-zero gain for added cost.
- "Multi-agent always beats single-agent" -- it adds latency, cost, and coordination failure modes. For many tasks a single well-prompted call wins on every axis.

### Read Next
- A.4 Multi-agent orchestration (the 12 patterns)
- A.3 Agent design (the single-agent building block)
- 12.2 Agentic RL (training agents that participate in these systems)

---

## 12.8 The Meta-Skill: Tracking a Field That Moves Faster Than You

*Verified June 2026.*

### L1 -- 5-Minute Intuition
The single most important skill in this field isn't any one technique -- it's *how to keep up* when more ships in a month than any human can read in a year. The arXiv firehose alone is hundreds of AI/ML papers a day; you can deeply read maybe a handful. So the meta-skill is triage: a ruthless, explicit filter that decides what's signal and what's hype, plus habits for reading efficiently and a mental model that separates durable fundamentals (the CANON parts of this Atlas) from churn (the SURFACE parts). You will *never* read it all. Accepting that is step one.

### L2 -- Engineer's Model
**The firehose, quantified**: in 2026, the AI/ML categories on arXiv produce on the order of hundreds of new papers *per day*. A careful researcher reads maybe 3-5 deeply per day. That's well under 1% -- so the question is never "how do I read everything" but "how do I pick the 1% that matters."

**A triage filter** (rank, don't read linearly): score each candidate on a few high-signal axes and read top-k.
- **Source reputation**: track record of the lab/authors.
- **Citation/discussion velocity**: is it being picked up *fast* by people you trust? (Early signal, noisy.)
- **Reproducibility**: is there code? Have results been replicated?
- **Relevance**: does it touch what you're actually building?
- **Novelty vs. noise**: genuinely new mechanism, or a rebrand?

**Separate CANON from SURFACE** (the organizing principle of this whole Atlas): fundamentals (linear algebra, attention, backprop, optimization) compound and barely age -- invest deeply once. Frontier specifics (this exact model, that exact framework version) rot in months -- track them, link out, don't memorize. Spending CANON-level effort memorizing SURFACE facts is the most common way smart people waste time here.

**High-signal habits**: read abstracts/figures first and bail fast; follow a small curated set of people over chasing every release; build something with each major idea (you don't understand a method until you've implemented its core); revisit fundamentals when a "new" idea confuses you (it's often an old idea renamed).

### L3 -- Full Math
The triage is an optimization under a hard budget. With C candidates, read-capacity k << C, and a signal score s_i per candidate, you want the top-k by score:

```
selected = argsort(s)[-k:]          # read the k highest-signal candidates
```

Expected value captured vs. reading randomly:

```
E[value | triage]  = mean of top-k scores
E[value | random]  = mean of all scores
lift = E[value|triage] / E[value|random]
```

The lift grows with how skewed the score distribution is (most papers are low-signal), which is exactly the real-world regime.

### L4 -- Research & History
This node is a *practice*, not a result, so "history" here is the evolution of the tooling and norms:
- arXiv (1991-) made preprints the unit of the field; the volume problem is a direct consequence.
- Papers With Code, Semantic Scholar, Hugging Face (models/datasets/Spaces) became the triage infrastructure.
- The shift (2023-2026) from "read papers" to "read papers + run the model + check the leaderboard" as the unit of understanding.

### L5 -- Runnable Python

```python
import numpy as np

rng = np.random.default_rng(42)

# The firehose: daily volume vs human read capacity (approx 2026 arXiv AI/ML)
papers_per_day = 600
read_capacity = 5
print("The firehose (approx 2026 arXiv cs.AI/cs.LG/cs.CL daily volume):")
print("  new papers/day:      ~{}".format(papers_per_day))
print("  human deep-read/day: ~{}".format(read_capacity))
print("  fraction readable:   {:.2%}".format(read_capacity / papers_per_day))
print("  -> triage is not optional; you cannot read it all")

# A triage scoring heuristic over a day's candidates
def triage_score(source, velocity, repro, relevance, novelty):
    w = {"source": 0.20, "velocity": 0.25, "repro": 0.20, "relevance": 0.25, "novelty": 0.10}
    return (w["source"] * source + w["velocity"] * velocity + w["repro"] * repro +
            w["relevance"] * relevance + w["novelty"] * novelty)

n = papers_per_day
# Most papers are low-signal: skewed (beta) distributions
source    = rng.beta(2, 5, n)
velocity  = rng.beta(1.5, 8, n)
repro     = rng.random(n)
relevance = rng.beta(2, 5, n)
novelty   = rng.random(n)
scores = np.array([triage_score(source[i], velocity[i], repro[i], relevance[i], novelty[i])
                   for i in range(n)])

top = np.argsort(scores)[-read_capacity:][::-1]
print("\nTriage: top {} of {} candidates selected to read".format(read_capacity, n))
for rank, idx in enumerate(top):
    print("  #{}: score={:.3f}  (relevance={:.2f}, velocity={:.2f}, repro={:.2f})".format(
        rank + 1, scores[idx], relevance[idx], velocity[idx], repro[idx]))

random_pick = rng.choice(n, read_capacity, replace=False)
lift = float(scores[top].mean()) / float(scores[random_pick].mean())
print("\nMean score -- triaged: {:.3f}   random: {:.3f}   lift: {:.1f}x".format(
    float(scores[top].mean()), float(scores[random_pick].mean()), lift))
print("  -> an explicit filter beats reading whatever floats by")

# CANON vs SURFACE: where does your study time compound?
print("\nWhere study effort compounds (CANON) vs decays (SURFACE):")
topics = [
    ("Linear algebra / attention / backprop", "CANON",   "years"),
    ("Optimization, probability, info theory", "CANON",   "years"),
    ("This month's specific SOTA model",       "SURFACE", "weeks"),
    ("Exact framework API version",            "SURFACE", "months"),
]
for topic, kind, half_life in topics:
    print("  [{:7s}] half-life ~{:6s}  {}".format(kind, half_life, topic))
print("  -> invest deeply in CANON; track-and-link SURFACE. Don't swap the two.")
```

### Papers
- (Not a paper-driven node.) The relevant artifacts are the *platforms*, not publications.

### Study Materials
- arXiv-sanity / alphaXiv / Semantic Scholar feeds (triage tooling)
- Papers With Code (code + leaderboard as the unit of understanding)
- Hugging Face (run the model, don't just read about it)
- A small curated set of researchers/newsletters over chasing every release

### Common Misconceptions
- "Falling behind means reading more" -- it means *filtering better*. The bottleneck is attention, not access.
- "Everything new is important" -- most isn't. The skewed score distribution is the whole reason triage works; treat novelty claims skeptically until reproduced.
- "Fundamentals are settled, so skip them" -- the opposite: fundamentals are what let you *compress* the firehose, because most "new" ideas are recombinations of old ones.

### Read Next
- 0.4 The research ecosystem (the tooling layer this node depends on)
- The CANON/SURFACE distinction runs through the whole index -- this node is its rationale
- 11.1 Evaluation (how to read benchmark claims without being fooled)
