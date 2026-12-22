import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import LighthouseExperiment from './LighthouseExperiment';
import { checkAttention } from './pyodide';
import type { TrialResult } from './pyodide';
import { logGateAttempt, readAssistance, saveAssistance, viewedLevels } from './progress';
import type { SignalPrediction, TrialAssistance } from './progress';

const CASE_VERSION = 'silent-lighthouse-v1';
const HINTS = [
  'Compare the dot products at two key widths. When the scores spread out, softmax puts more weight on the largest ones.',
  'For independent, unit-variance components, the dot-product variance grows with key width. Think about how to keep the standard deviation steady.',
];

interface Props {
  conceptId: string;
  gateId: string;
  completed: boolean;
  hidden: boolean;
  onClose: () => void;
  onPass: () => void;
  onRead?: (level: string) => void;
  onContinue?: () => void;
}

export default function GateView({ conceptId, gateId, completed, hidden, onClose, onPass, onRead, onContinue }: Props) {
  const [answer, setAnswer] = useState('');
  const [phase, setPhase] = useState<'loading' | 'checking' | null>(null);
  const [result, setResult] = useState<TrialResult | null>(null);
  const [assistance, setAssistance] = useState(() => readAssistance(gateId));
  const [visibleHints, setVisibleHints] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const worker = useRef<Worker | null>(null);
  const pending = useRef<AbortController | null>(null);
  const prediction = useRef<SignalPrediction | null>(null);

  useEffect(() => {
    if (!hidden) heading.current?.focus();
  }, [hidden]);

  useEffect(() => () => {
    pending.current?.abort();
    worker.current?.terminate();
  }, []);

  function recordAssistance(updated: Partial<TrialAssistance>) {
    const next = { ...assistance, ...updated };
    setAssistance(next);
    saveAssistance(gateId, next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const expression = answer.trim();
    if (!expression || pending.current) return;

    const attempt = { conceptId, gateId, caseVersion: CASE_VERSION, openedLevels: viewedLevels(conceptId),
      assistance, prediction: prediction.current };
    const controller = new AbortController();
    pending.current = controller;
    setPhase('loading');
    setResult(null);

    let checked: TrialResult | null;
    try {
      worker.current ??= new Worker(new URL('./attention.worker.ts', import.meta.url), { type: 'module' });
      checked = await checkAttention(worker.current, expression, controller.signal, () => setPhase('checking'));
    } catch {
      checked = { outcome: 'runtime-error', cases: [], detail: 'The Python worker could not start. Try the check again.' };
    }
    pending.current = null;
    if (!checked || controller.signal.aborted) return;

    if (checked.outcome === 'runtime-error') {
      worker.current?.terminate();
      worker.current = null;
    }
    logGateAttempt({ ...attempt, outcome: checked.outcome, cases: checked.cases });
    setPhase(null);
    setResult(checked);
    if (checked.outcome === 'pass') onPass();
  }

  const failedCases = result?.outcome === 'mismatch' ? result.cases.filter((test) => !test.ok) : [];

  return (
    <aside className="panel lighthouse-mission" aria-labelledby="lighthouse-title" hidden={hidden}>
      <div className="lighthouse-shell">
        <header className="lighthouse-intro">
          <button type="button" className="depth-back" onClick={onClose}>← Back to Attention</button>
          <h1 id="lighthouse-title" ref={heading} tabIndex={-1}>The Silent Lighthouse</h1>
          <p>{completed ? 'The boat has reached the harbor. The receiver is ready for another test.' : 'Four towers are signaling. The lighthouse is listening to one, and a boat is circling in the fog. Find the fault in the receiver.'}</p>
        </header>
        <div className="lighthouse-grid">
          <LighthouseExperiment restored={completed} onTrace={() => recordAssistance({ traceShown: true })}
            onPrediction={(next) => { prediction.current = next; }} />
          <section className="lighthouse-repair" aria-labelledby="lighthouse-repair-title">
            <h2 id="lighthouse-repair-title">Repair the receiver</h2>
            <p>The receiver uses raw dot products. Adjust <code>scores</code> before softmax so the calculation holds across key widths.</p>
            <pre className="gate-scaffold">{`d_k = Q.shape[-1]
scores = Q @ K.T
scores = <your expression>
weights = softmax(scores)
output = weights @ V`}</pre>
            <form onSubmit={submit}>
              <label className="gate-label" htmlFor="gate-fill">Python expression for the adjusted scores</label>
              <input id="gate-fill" className="gate-input" value={answer} placeholder="Enter a Python expression"
                onChange={(event) => setAnswer(event.target.value)}
                maxLength={300} autoCapitalize="off" autoComplete="off" spellCheck={false} />
              <button className="forge-run primary-repair" type="submit" disabled={Boolean(phase) || !answer.trim()}>
                {phase === 'loading' ? 'Loading Python…' : phase === 'checking' ? 'Checking…' : result?.outcome === 'runtime-error' ? 'Retry repair' : 'Test repair'}
              </button>
            </form>
            <div className="repair-feedback" role="status" aria-live="polite">
              {phase && <p>{phase === 'loading' ? 'Starting Python and NumPy in your browser.' : 'Running the repair on five input shapes.'}</p>}
              {result?.outcome === 'pass' && <p><strong>All {result.cases.length} cases passed.</strong> The receiver is working.</p>}
              {result?.outcome === 'mismatch' && (
                <>
                  <p><strong>{failedCases.length} of {result.cases.length} cases differ from the reference.</strong> Compare the failed key widths and tower counts.</p>
                  <ul>{result.cases.map(({ tokens, width, ok }) => <li key={`${tokens}/${width}`}>{tokens} towers · width {width} · {ok ? 'matches' : 'differs'}</li>)}</ul>
                </>
              )}
              {result?.outcome === 'syntax-error' && <p><strong>Python syntax could not be read.</strong> {result.detail}</p>}
              {result?.outcome === 'evaluation-error' && <p><strong>The expression could not run.</strong> {result.detail}</p>}
              {result?.outcome === 'runtime-error' && <p>{result.detail}</p>}
            </div>
            <div className="lighthouse-help">
              <div className="trial-actions">
                {visibleHints < HINTS.length && (
                  <button type="button" className="forge-run" onClick={() => {
                    setVisibleHints(visibleHints + 1);
                    recordAssistance({ hints: Math.max(assistance.hints, visibleHints + 1) });
                  }}>{visibleHints ? 'Next hint' : 'Get a hint'}</button>
                )}
                {onRead && <button type="button" className="forge-run" onClick={() => onRead('L3')}>Read the math</button>}
                <button type="button" className="forge-run" aria-expanded={showSolution} onClick={() => {
                  if (!showSolution) recordAssistance({ solutionShown: true });
                  setShowSolution(!showSolution);
                }}>{showSolution ? 'Hide worked solution' : 'Show worked solution'}</button>
              </div>
              {visibleHints > 0 && <ol className="lighthouse-hints">{HINTS.slice(0, visibleHints).map((hint) => <li key={hint}>{hint}</li>)}</ol>}
              {showSolution && (
                <div className="lighthouse-solution">
                  <code>scores / np.sqrt(d_k)</code>
                  <p>The dot-product variance grows in proportion to key width under the assumptions above. Dividing by its square root keeps the score scale steady across widths.</p>
                </div>
              )}
            </div>
            {completed && (
              <section className="lighthouse-discovery">
                <h2>The boat has arrived</h2>
                <p>The road to The Transformer Block is open. Below the lighthouse, several receivers are trying different views of the same signals.</p>
                <div className="trial-actions">
                  {onRead && <button className="forge-run" type="button" onClick={() => onRead('L4')}>Explore multi-head attention</button>}
                  {onContinue && <button className="forge-run primary-repair" type="button" onClick={onContinue}>Continue to The Transformer Block</button>}
                </div>
              </section>
            )}
          </section>
        </div>
      </div>
    </aside>
  );
}
