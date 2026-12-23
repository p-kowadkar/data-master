import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import LighthouseExperiment from './LighthouseExperiment';
import LighthouseReturn from './LighthouseReturn';
import { checkAttention } from './pyodide';
import type { TrialResult, TrialVariant } from './pyodide';
import { logGateAttempt, readAssistance, saveAssistance, timeSinceFirstPass, viewedLevels } from './progress';
import type { ReturnDiagnosis, ReturnPrediction, SignalPrediction, TrialAssistance } from './progress';

const HINTS = [
  'Compare the dot products at two key widths. When the scores spread out, softmax puts more weight on the largest ones.',
  'For independent, unit-variance components, the dot-product variance grows with key width. Think about how to keep the standard deviation steady.',
];
const RETURN_HINTS = [
  'Change the tower count while keeping the key width fixed. Check whether the copied divisor changes.',
  'The original count was four and the key width was sixteen. Compare those values with the standard deviation of the dot product.',
];
const RULE_INPUTS = {
  fixed: { label: 'Fixed value of four', expression: '4' },
  count: { label: 'Tower count', expression: 'Q.shape[0]' },
  width: { label: 'Key width', expression: 'd_k' },
} as const;

interface Props {
  conceptId: string;
  gateId: string;
  variant: TrialVariant;
  completed: boolean;
  returnCompleted: boolean;
  hidden: boolean;
  onClose: () => void;
  onPass: () => void;
  onRead?: (level: string) => void;
  onContinue?: () => void;
  onReturn: () => void;
  exitLabel: string;
}

export default function GateView({ conceptId, gateId, variant, completed, returnCompleted, hidden, onClose, onPass, onRead, onContinue, onReturn, exitLabel }: Props) {
  const isReturn = variant === 'return';
  const caseVersion = isReturn ? 'lighthouse-return-v1' : 'silent-lighthouse-v1';
  const assistanceKey = isReturn ? `${gateId}:return` : gateId;
  const hints = isReturn ? RETURN_HINTS : HINTS;
  const [answer, setAnswer] = useState('');
  const [bench, setBench] = useState<'observe' | 'repair'>('observe');
  const [showPython, setShowPython] = useState(false);
  const [ruleInput, setRuleInput] = useState<keyof typeof RULE_INPUTS>('fixed');
  const [ruleRoot, setRuleRoot] = useState(false);
  const [phase, setPhase] = useState<'loading' | 'checking' | null>(null);
  const [result, setResult] = useState<TrialResult | null>(null);
  const [assistance, setAssistance] = useState(() => readAssistance(assistanceKey));
  const [visibleHints, setVisibleHints] = useState(0);
  const [showSolution, setShowSolution] = useState(false);
  const [predictions, setPredictions] = useState<ReturnPrediction[]>([]);
  const [diagnosis, setDiagnosis] = useState<ReturnDiagnosis | ''>('');
  const [diagnosisOnPass, setDiagnosisOnPass] = useState<ReturnDiagnosis | ''>('');
  const [clearedReturn, setClearedReturn] = useState(returnCompleted);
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
    saveAssistance(assistanceKey, next);
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const operand = RULE_INPUTS[ruleInput].expression;
    const expression = showPython ? answer.trim() : `scores / ${ruleRoot ? `np.sqrt(${operand})` : operand}`;
    if (!expression || pending.current || (isReturn && (!diagnosis || predictions.length < 2))) return;

    const followUp = isReturn && diagnosis ? {
      predictions,
      diagnosis,
      elapsedSinceFirstPassMs: timeSinceFirstPass(conceptId, gateId),
    } : undefined;
    if (!showPython) recordAssistance({ builderUsed: true });
    const attempt = { conceptId, gateId, caseVersion, openedLevels: viewedLevels(conceptId),
      assistance: showPython ? assistance : { ...assistance, builderUsed: true }, prediction: prediction.current, followUp };
    const controller = new AbortController();
    pending.current = controller;
    setPhase('loading');
    setResult(null);

    let checked: TrialResult | null;
    try {
      worker.current ??= new Worker(new URL('./attention.worker.ts', import.meta.url), { type: 'module' });
      checked = await checkAttention(worker.current, expression, variant, controller.signal, () => setPhase('checking'));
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
    if (checked.outcome === 'pass') {
      setDiagnosisOnPass(diagnosis);
      if (followUp?.diagnosis === 'coincidence') setClearedReturn(true);
      if (!isReturn) onPass();
    }
  }

  const failedCases = result?.outcome === 'mismatch' ? result.cases.filter((test) => !test.ok) : [];

  return (
    <aside className="panel lighthouse-mission" aria-labelledby="lighthouse-title" hidden={hidden}>
      <div className="lighthouse-shell">
        <header className="lighthouse-intro">
          <button type="button" className="depth-back" onClick={onClose}>← {exitLabel}</button>
          <h1 id="lighthouse-title" ref={heading} tabIndex={-1}>{isReturn ? 'Return to the Lighthouse' : 'The Silent Lighthouse'}</h1>
          <p>{isReturn
            ? 'A neighboring harbor copied your repair. It worked during inspection, but the night crew reports a fault. Reproduce it and explain what went wrong.'
            : completed ? 'The boat has reached the harbor.' : 'One tower is drowning out the others. Find out what changes when the signals grow.'}</p>
        </header>
        <div className="lighthouse-nav" aria-label="Lighthouse activities">
          <button className="forge-run" type="button" aria-pressed={bench === 'observe'} onClick={() => setBench('observe')}>Look at the signal</button>
          <button className="forge-run" type="button" aria-pressed={bench === 'repair'} onClick={() => setBench('repair')}>Tune the receiver</button>
        </div>
        <div className="lighthouse-grid lighthouse-one-step">
          <div hidden={bench !== 'observe'}>
            {isReturn
            ? <LighthouseReturn predictions={predictions} onPredict={(next) => setPredictions((previous) => [...previous, next])} />
            : <LighthouseExperiment restored={completed} onTrace={() => recordAssistance({ traceShown: true })}
                onCalibration={() => recordAssistance({ calibrationUsed: true })}
                onPrediction={(next) => { prediction.current = next; }} />}
          </div>
          <section className="lighthouse-repair" aria-labelledby="lighthouse-repair-title" hidden={bench !== 'repair'}>
            <h2 id="lighthouse-repair-title">Repair the receiver</h2>
            <p>{isReturn
              ? 'Replace the copied rule with one that works as the number of towers and the key width vary independently.'
              : 'Choose a rule for dividing the scores before they become weights. Try it, then check what happens at different key widths.'}</p>
            <form onSubmit={submit}>
              {isReturn && (
                <div className="return-diagnosis">
                  <label className="gate-label" htmlFor="return-diagnosis">Why did the copied rule pass the original inspection?</label>
                  <select id="return-diagnosis" value={diagnosis} onChange={(event) => setDiagnosis(event.target.value as ReturnDiagnosis | '')}>
                    <option value="">Choose a diagnosis</option>
                    <option value="tower-rule">Tower count is always the right scale</option>
                    <option value="softmax-cancels">Softmax cancels every change in scale</option>
                    <option value="coincidence">Tower count happened to equal the scale required by the key width</option>
                  </select>
                  {predictions.length < 2 && <p className="return-instructions">Predict and reveal both traces before testing the repair.</p>}
                </div>
              )}
              {showPython ? (
                <>
                  <pre className="gate-scaffold">{`d_k = Q.shape[-1]
scores = Q @ K.T
scores = <your expression>
weights = softmax(scores)
output = weights @ V`}</pre>
                  <label className="gate-label" htmlFor="gate-fill">Python expression for the adjusted scores</label>
                  <input id="gate-fill" className="gate-input" value={answer} placeholder="Enter a Python expression"
                    onChange={(event) => setAnswer(event.target.value)}
                    maxLength={300} autoCapitalize="off" autoComplete="off" spellCheck={false} />
                </>
              ) : <div className="lighthouse-rule">
                <label>Divide scores using<select value={ruleInput} onChange={(event) => setRuleInput(event.target.value as keyof typeof RULE_INPUTS)}>
                  {Object.entries(RULE_INPUTS).map(([id, option]) => <option key={id} value={id}>{option.label}</option>)}
                </select></label>
                <label className="rule-checkbox"><input type="checkbox" checked={ruleRoot} onChange={(event) => setRuleRoot(event.target.checked)} /> Take the square root first</label>
              </div>}
              <div className="trial-actions">
                <button className="forge-run primary-repair" type="submit" disabled={Boolean(phase) || (showPython && !answer.trim()) || (isReturn && (!diagnosis || predictions.length < 2))}>
                  {phase === 'loading' ? 'Loading checker…' : phase === 'checking' ? 'Checking…' : result?.outcome === 'runtime-error' ? 'Retry repair' : 'Test repair'}
                </button>
                <button className="forge-run" type="button" onClick={() => setShowPython(!showPython)}>{showPython ? 'Use controls' : 'Use Python'}</button>
              </div>
            </form>
            <div className="repair-feedback" role="status" aria-live="polite">
              {phase && <p>{phase === 'loading' ? 'Starting Python and NumPy in your browser.' : 'Running the repair on five input shapes.'}</p>}
              {result?.outcome === 'pass' && (
                <p><strong>All {result.cases.length} cases passed.</strong>{' '}
                  {isReturn && diagnosisOnPass !== 'coincidence' ? 'The repair works. Revisit why the copied rule passed inspection and submit again.' : 'The receiver is working.'}
                </p>
              )}
              {result?.outcome === 'mismatch' && (
                <>
                  <p><strong>{failedCases.length} of {result.cases.length} cases differ from the reference.</strong> Compare the failed key widths and tower counts.</p>
                  <details><summary>See the five test cases</summary>
                    <ul>{result.cases.map(({ tokens, width, ok }) => <li key={`${tokens}/${width}`}>{tokens} towers · width {width} · {ok ? 'matches' : 'differs'}</li>)}</ul>
                  </details>
                </>
              )}
              {result?.outcome === 'syntax-error' && <p><strong>Python syntax could not be read.</strong> {result.detail}</p>}
              {result?.outcome === 'evaluation-error' && <p><strong>The expression could not run.</strong> {result.detail}</p>}
              {result?.outcome === 'runtime-error' && <p>{result.detail}</p>}
            </div>
            <details className="lighthouse-help">
              <summary>Get help</summary>
              <div className="trial-actions">
                {visibleHints < hints.length && (
                  <button type="button" className="forge-run" onClick={() => {
                    setVisibleHints(visibleHints + 1);
                    recordAssistance({ hints: Math.max(assistance.hints, visibleHints + 1) });
                  }}>{visibleHints ? 'Next hint' : 'Get a hint'}</button>
                )}
                {onRead && <button type="button" className="forge-run" onClick={() => {
                  if (isReturn) recordAssistance({ mathShown: true });
                  onRead('L3');
                }}>Read the math</button>}
                <button type="button" className="forge-run" aria-expanded={showSolution} onClick={() => {
                  if (!showSolution) recordAssistance({ solutionShown: true });
                  setShowSolution(!showSolution);
                }}>{showSolution ? 'Hide worked solution' : 'Show worked solution'}</button>
              </div>
              {visibleHints > 0 && <ol className="lighthouse-hints">{hints.slice(0, visibleHints).map((hint) => <li key={hint}>{hint}</li>)}</ol>}
              {showSolution && (
                <div className="lighthouse-solution">
                  <code>scores / np.sqrt(d_k)</code>
                  <p>With independent, unit-variance components, the dot-product variance grows in proportion to key width. Dividing by its square root keeps the score scale steady across widths.{isReturn ? ' Four towers happened to equal the square root of sixteen.' : ''}</p>
                </div>
              )}
            </details>
            {isReturn && clearedReturn && (
              <section className="lighthouse-discovery">
                <h2>Service restored</h2>
                <p>The neighboring harbor has a new maintenance note. The receiver scales with key width, even when towers go offline.</p>
              </section>
            )}
            {!isReturn && completed && (
              <section className="lighthouse-discovery">
                <h2>The boat has arrived</h2>
                <p>The road to The Transformer Block is open. Below the lighthouse, several receivers are trying different views of the same signals.</p>
                <div className="trial-actions">
                  {onRead && <button className="forge-run" type="button" onClick={() => onRead('L4')}>Explore multi-head attention</button>}
                  <button className="forge-run" type="button" onClick={onReturn}>Try the return mission</button>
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
