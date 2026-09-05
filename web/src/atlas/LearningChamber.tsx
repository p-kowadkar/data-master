import { useMemo, useState } from 'react';
import type { Concept } from './types';
import { runAttentionTrial, TRIAL_HINT, TRIAL_STARTER, type AttentionTrialResult } from './gate';

const DEPTHS = [
  { id: 'L1', title: 'The Overlook', subtitle: 'Intuition', icon: '◌' },
  { id: 'L2', title: 'The Workings', subtitle: 'Mechanics', icon: '⌘' },
  { id: 'L3', title: 'The Foundations', subtitle: 'Math', icon: '∑' },
  { id: 'L4', title: 'The Archives', subtitle: 'Research', icon: '⌂' },
  { id: 'L5', title: 'The Forge', subtitle: 'Code', icon: '⚒' },
] as const;

type DepthId = (typeof DEPTHS)[number]['id'];

type Props = {
  concept: Concept;
  depth: DepthId;
  visitedDepths: string[];
  gateCleared: boolean;
  onDepth: (depth: DepthId) => void;
  onGateCleared: () => void;
  onBack: () => void;
};

const SOURCE_CODE = `import torch
import torch.nn.functional as F


def scaled_dot_product_attention(Q, K, V, causal=False):
    """Q, K, V: (batch, heads, seq, d_k)."""
    d_k = Q.size(-1)
    scores = (Q @ K.transpose(-2, -1)) / (d_k ** 0.5)

    if causal:
        seq = scores.size(-1)
        mask = torch.tril(torch.ones(seq, seq, device=Q.device)).bool()
        scores = scores.masked_fill(~mask, float('-inf'))

    attn = scores.softmax(dim=-1)
    return attn @ V, attn`;

export default function LearningChamber({ concept, depth, visitedDepths, gateCleared, onDepth, onGateCleared, onBack }: Props) {
  const [isGateOpen, setIsGateOpen] = useState(false);
  const isAttention = concept.id === 'attention';
  const current = DEPTHS.find((item) => item.id === depth) ?? DEPTHS[0];

  const content = useMemo(() => {
    if (!isAttention) {
      return {
        eyebrow: `${concept.name} · ${current.subtitle}`,
        title: `${current.title}: ${concept.name}`,
        body: concept.summary,
      };
    }

    const copy: Record<DepthId, { eyebrow: string; title: string; body: string }> = {
      L1: {
        eyebrow: 'ATTENTION OBSERVATORY · THE OVERLOOK',
        title: 'Every token gets to ask: “Who matters right now?”',
        body: 'Mira’s observatory is losing focus. Attention is the mechanism that lets every token look across the sequence, find the relevant signals, and blend them into a new representation. There is no fixed memory bottleneck: every position can reach every other position directly.',
      },
      L2: {
        eyebrow: 'ATTENTION OBSERVATORY · THE WORKINGS',
        title: 'A differentiable dictionary',
        body: 'Queries ask what a token is looking for. Keys describe what each token offers. Values carry the information that will be handed over. Dot products become scores, softmax turns them into weights, and a weighted sum produces the new representation.',
      },
      L3: {
        eyebrow: 'ATTENTION OBSERVATORY · THE FOUNDATIONS',
        title: 'The scale is not decoration',
        body: 'If the components of Q and K have variance 1, their dot product has variance d_k. Large logits saturate softmax and nearly erase its gradient. Dividing by √d_k brings the variance back toward 1, keeping the mechanism trainable and responsive.',
      },
      L4: {
        eyebrow: 'ATTENTION OBSERVATORY · THE ARCHIVES',
        title: 'The field kept paying the quadratic bill',
        body: 'Multi-head attention lets different heads specialize. MQA and GQA shrink the key/value cache. RoPE moves position inside the query/key geometry. FlashAttention keeps the same math but changes the memory traffic. The throughline is simple: preserve the mechanism, pay less for it.',
      },
      L5: {
        eyebrow: 'ATTENTION OBSERVATORY · THE FORGE',
        title: 'Make the machine behave',
        body: 'The source implementation exposes every tensor shape and the causal mask. In the Forge, you will repair the scaling line and run the result against a numeric trial. The gate accepts behavior, not a memorized string.',
      },
    };
    return copy[depth];
  }, [concept.name, concept.summary, current.subtitle, current.title, depth, isAttention]);

  const markVisited = () => {
    if (!visitedDepths.includes(depth)) onDepth(depth);
    else onDepth(depth);
  };

  return (
    <section className="chamber-shell" aria-label={`${concept.name} learning chamber`}>
      <div className="chamber-topline">
        <button className="back-button" onClick={onBack}>← Return to the Atlas</button>
        <div className="chamber-breadcrumb">FOUNDATION MODEL EMPIRE <span>·</span> {concept.nodeRef}</div>
        <div className="chamber-progress">{visitedDepths.length}/5 chambers visited</div>
      </div>

      <div className="chamber-hero">
        <div>
          <div className="chamber-eyebrow">{content.eyebrow}</div>
          <h1>{concept.name}</h1>
          <p className="chamber-lede">Mira, the Attention Engineer, is waiting inside. Descend as far as you need, then help her repair the observatory.</p>
        </div>
        <div className="npc-card compact">
          <div className="npc-avatar mira">M</div>
          <div><strong>Mira Venn</strong><span>Attention Engineer</span><em>“Don’t tell me it is stable. Show me the numbers.”</em></div>
        </div>
      </div>

      <nav className="depth-dial" aria-label="Learning depths">
        {DEPTHS.map((item) => {
          const active = item.id === depth;
          const visited = visitedDepths.includes(item.id);
          return (
            <button key={item.id} className={`depth-stop ${active ? 'active' : ''} ${visited ? 'visited' : ''}`} onClick={() => { onDepth(item.id); setIsGateOpen(false); }}>
              <span className="depth-icon">{item.icon}</span>
              <span><b>{item.id}</b><strong>{item.title}</strong><small>{item.subtitle}</small></span>
              {visited && <i>✓</i>}
            </button>
          );
        })}
      </nav>

      <div className="chamber-body">
        <article className="lesson-scroll">
          <div className="lesson-copy">
            <div className="section-kicker">CHAMBER {depth.slice(1)} OF 5</div>
            <h2>{content.title}</h2>
            <p>{content.body}</p>

            {isAttention && depth === 'L1' && (
              <div className="story-callout"><strong>The problem</strong><span>Three incoming signals are reaching the observatory. The machine is looking everywhere, but it is no longer distinguishing what matters.</span></div>
            )}

            {isAttention && depth === 'L2' && <QKVDiagram />}

            {isAttention && depth === 'L3' && (
              <div className="equation-card"><span>Scaled dot-product attention</span><code>Attention(Q, K, V) = softmax( QKᵀ / √dₖ ) V</code><small>Score every query against every key. Scale before softmax. Then blend the values.</small></div>
            )}

            {isAttention && depth === 'L4' && <ArchiveCards />}

            {isAttention && depth === 'L5' && <CodePreview code={SOURCE_CODE} />}
          </div>

          <aside className="chamber-aside">
            <div className="aside-label">MIRA’S FIELD NOTE</div>
            <blockquote>{concept.spell.curatedText ?? 'Trace the system. Make one prediction. Then test it.'}</blockquote>
            <div className="aside-divider" />
            <div className="aside-label">YOUR OBJECTIVE</div>
            <p>{depth === 'L5' ? 'Repair the scaling line and prove the observatory behaves correctly.' : 'Descend until you can predict what the machine will do.'}</p>
            {depth === 'L5' && (
              <button className={`primary-cta ${gateCleared ? 'success' : ''}`} onClick={() => { markVisited(); setIsGateOpen(true); }}>
                {gateCleared ? '✓ Trial Cleared · Reopen Forge' : 'Enter the Forge Trial →'}
              </button>
            )}
            {depth !== 'L5' && <button className="secondary-cta" onClick={() => { markVisited(); onDepth(DEPTHS[Math.min(4, DEPTHS.findIndex((item) => item.id === depth) + 1)].id); }}>Descend one level ↓</button>}
          </aside>
        </article>
      </div>

      {isGateOpen && isAttention && <GatePanel onCleared={onGateCleared} gateCleared={gateCleared} onClose={() => setIsGateOpen(false)} />}
    </section>
  );
}

function QKVDiagram() {
  return <div className="qkv-diagram">
    <div className="qkv-column"><span className="q">Q</span><small>What am I looking for?</small><div className="tensor qbg" /></div>
    <div className="qkv-arrow">×</div>
    <div className="qkv-column"><span className="k">K</span><small>What do I offer?</small><div className="tensor kbg" /></div>
    <div className="qkv-arrow">→</div>
    <div className="qkv-column"><span className="v">V</span><small>What do I hand over?</small><div className="tensor vbg" /></div>
    <div className="qkv-result"><b>weighted blend</b><span>softmax(scores) × V</span></div>
  </div>;
}

function ArchiveCards() {
  return <div className="archive-cards">
    <div><strong>2017</strong><b>Attention Is All You Need</b><span>The original transformer architecture.</span></div>
    <div><strong>2019</strong><b>MQA</b><span>One shared K/V head for lighter decoding.</span></div>
    <div><strong>2022</strong><b>FlashAttention</b><span>The same math, fewer trips to memory.</span></div>
  </div>;
}

function CodePreview({ code }: { code: string }) {
  return <pre className="source-code"><code>{code}</code></pre>;
}

function GatePanel({ onCleared, gateCleared, onClose }: { onCleared: () => void; gateCleared: boolean; onClose: () => void }) {
  const [code, setCode] = useState(TRIAL_STARTER);
  const [result, setResult] = useState<AttentionTrialResult | null>(null);
  const [showHint, setShowHint] = useState(false);

  const run = () => {
    const trial = runAttentionTrial(code);
    setResult(trial);
    if (trial.passed) onCleared();
  };

  return <div className="gate-overlay" role="dialog" aria-modal="true" aria-label="Attention trial">
    <div className="gate-modal">
      <div className="gate-header"><div><span className="section-kicker">THE FORGE · REAL RETRIEVAL GATE</span><h2>Repair the attention signal</h2></div><button className="close-gate" onClick={onClose}>×</button></div>
      <p className="gate-instruction">Mira’s machine is producing saturated scores. Complete the missing scale so the softmax can stay responsive. The check executes your behavior against real numeric cases.</p>
      <div className="gate-grid">
        <div className="editor-wrap"><div className="editor-title"><span>scaled_attention.py</span><span>PYTHON · EXECUTABLE TRIAL</span></div><textarea aria-label="Attention code challenge" spellCheck={false} value={code} onChange={(event) => setCode(event.target.value)} /></div>
        <div className="trial-side"><div className="tensor-card"><span>TRIAL INPUT</span><b>Q (2×4) · K (3×4) · V (3×5)</b><small>The expected scale is derived from the key dimension.</small></div><div className={`result-card ${result?.passed || gateCleared ? 'passed' : result ? 'failed' : ''}`}><span>REAL NUMERIC TEST</span>{result ? <><strong>{result.passed ? '✓ SIGNAL STABILIZED' : '× SIGNAL STILL UNSTABLE'}</strong><p>{result.message}</p>{result.weights.length > 0 && <code>{JSON.stringify(result.weights)}</code>}</> : <p>Run the trial to inspect the resulting attention weights.</p>}</div></div>
      </div>
      <div className="gate-footer"><div className="trial-steps"><span className="done">1 Read</span><span className="done">2 Descend</span><span className="active">3 Execute</span><span className={gateCleared ? 'done' : ''}>4 Unlock</span></div><div className="gate-actions"><button className="hint-button" onClick={() => setShowHint((current) => !current)}>☼ {showHint ? TRIAL_HINT : 'Need a hint?'}</button><button className="run-button" onClick={run}>▶ Run the real check</button></div></div>
    </div>
  </div>;
}
