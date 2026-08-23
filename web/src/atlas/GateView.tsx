import { useState } from 'react';
import { getPyodide } from './pyodide';
import { hasViewedLevel, logGateAttempt } from './progress';

/*
 * The real L5 code (in volumes/Part4_Transformer_Architecture.md) imports
 * torch, which does not run in Pyodide. This is a torch-free NumPy
 * reimplementation of the identical mechanism, graded against THREE
 * genuinely different (n_tokens, d_k) shapes -- a submission that hardcodes
 * a fixed divisor (e.g. always /8) instead of the real sqrt(d_k) argument
 * will pass one shape and fail the others. That's the actual defense
 * against guessing, not the phrasing of the prompt.
 */
const PY_SOURCE = `
import numpy as np, json

def softmax(x):
    x = x - x.max(axis=-1, keepdims=True)
    e = np.exp(x)
    return e / e.sum(axis=-1, keepdims=True)

def reference_attention(Q, K, V):
    d_k = Q.shape[-1]
    scores = (Q @ K.T) / np.sqrt(d_k)
    weights = softmax(scores)
    return weights @ V

def learner_attention(Q, K, V):
    d_k = Q.shape[-1]
    scores = Q @ K.T
    scores = __FILL__
    weights = softmax(scores)
    return weights @ V

def check_gate():
    rng = np.random.default_rng(42)
    results = []
    for n_tokens, d_k in [(3, 4), (3, 8), (4, 16)]:
        Q = rng.normal(size=(n_tokens, d_k))
        K = rng.normal(size=(n_tokens, d_k))
        V = rng.normal(size=(n_tokens, d_k))
        try:
            got = learner_attention(Q, K, V)
            want = reference_attention(Q, K, V)
            ok = bool(np.allclose(got, want, atol=1e-6, rtol=1e-4))
        except Exception as e:
            ok = False
        results.append({"n_tokens": n_tokens, "d_k": d_k, "ok": ok})
    return json.dumps(results)
`;

type CheckResult = { n_tokens: number; d_k: number; ok: boolean };
type GateState = 'idle' | 'checking' | 'pass' | 'fail' | 'error';

interface Props {
  conceptId: string;
  onClose: () => void;
  onPass: () => void;
}

export default function GateView({ conceptId, onClose, onPass }: Props) {
  const [answer, setAnswer] = useState('');
  const [state, setState] = useState<GateState>('idle');
  const [results, setResults] = useState<CheckResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const trimmed = answer.trim();
    if (!trimmed) return;
    setState('checking');
    setError(null);
    try {
      const pyodide = await getPyodide();
      pyodide.runPython(PY_SOURCE.replace('__FILL__', trimmed));
      const raw = pyodide.runPython('check_gate()');
      const parsed = JSON.parse(String(raw)) as CheckResult[];
      const passed = parsed.every((r) => r.ok);
      const descended = hasViewedLevel(conceptId, 'L3');
      logGateAttempt({
        conceptId,
        gateId: 'attention-scaled-dot-product',
        bucket: passed ? (descended ? 'cleared-after-descent' : 'cleared-by-guessing') : 'bounced',
        submittedCode: trimmed,
        results: parsed,
      });
      setResults(parsed);
      setState(passed ? 'pass' : 'fail');
      if (passed) onPass();
    } catch (e) {
      setError(String(e));
      setState('error');
    }
  }

  return (
    <aside className="panel gate-view">
      <button className="depth-back" onClick={onClose}>&larr; Back to dossier</button>
      <div className="depth-concept">Trial: Scaled Dot-Product Attention</div>

      <p className="gate-prompt">
        A learner has drafted <code>learner_attention</code> below but left one line blank. Given{' '}
        <code>scores = Q @ K.T</code>, what do you divide by before the softmax -- and why that specific quantity,
        not just "a small number"? Your line is checked against three different token counts and three different{' '}
        <code>d_k</code> values, so a lucky constant won't pass all three.
      </p>

      <pre className="gate-scaffold">{`def learner_attention(Q, K, V):
    d_k = Q.shape[-1]
    scores = Q @ K.T
    scores = <your line>
    weights = softmax(scores)
    return weights @ V`}</pre>

      <label className="gate-label" htmlFor="gate-fill">Your line (replaces <code>&lt;your line&gt;</code>):</label>
      <input
        id="gate-fill"
        className="gate-input"
        value={answer}
        onChange={(e) => setAnswer(e.target.value)}
        placeholder="e.g. scores / np.sqrt(d_k)"
        spellCheck={false}
        autoComplete="off"
        onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
      />

      <button className="forge-run" onClick={submit} disabled={state === 'checking' || !answer.trim()}>
        {state === 'checking' ? 'Checking…' : 'Submit'}
      </button>

      {state === 'pass' && (
        <p className="forge-result">
          ✓ Passed all three shapes ({results?.map((r) => `n=${r.n_tokens},d_k=${r.d_k}`).join(' · ')}). The road to
          the Transformer Block is open.
        </p>
      )}
      {state === 'fail' && (
        <p className="forge-result forge-error">
          ✕ Not yet -- {results?.filter((r) => !r.ok).map((r) => `n=${r.n_tokens},d_k=${r.d_k} failed`).join(', ')}.
          If it passed one shape but not the others, the scale isn't tracking d_k the way the math argument requires.
        </p>
      )}
      {state === 'error' && <p className="forge-result forge-error">Couldn't run that: {error}</p>}
    </aside>
  );
}
