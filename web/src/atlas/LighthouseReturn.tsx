import { useState } from 'react';
import { readSignals } from './LighthouseExperiment';
import type { ReturnPrediction } from './progress';

const TESTS = [
  { id: 'tower-count', label: 'Remove one tower', towers: 3, width: 16 },
  { id: 'key-width', label: 'Narrow the keys', towers: 4, width: 9 },
] as const;
const ORIGINAL = { towers: 4, width: 16 };

interface Props {
  predictions: ReturnPrediction[];
  onPredict: (prediction: ReturnPrediction) => void;
}

export default function LighthouseReturn({ predictions, onPredict }: Props) {
  const [testId, setTestId] = useState<ReturnPrediction['test']>('tower-count');
  const test = TESTS.find(({ id }) => id === testId) ?? TESTS[0];
  const revealed = predictions.find((prediction) => prediction.test === testId);
  const displayed = revealed ? test : ORIGINAL;
  const copied = readSignals(displayed.width, displayed.towers, displayed.towers);
  const expected = readSignals(displayed.width, Math.sqrt(displayed.width), displayed.towers);

  function reveal(predictedMatch: boolean) {
    const actual = readSignals(test.width, test.towers, test.towers);
    const reference = readSignals(test.width, Math.sqrt(test.width), test.towers);
    const actualMatch = actual.every((signal, index) => Math.abs(signal.weight - reference[index].weight) < 1e-8);
    onPredict({ test: testId, predictedMatch, actualMatch });
  }

  return (
    <section className="lighthouse-instruments" aria-labelledby="return-trace">
      <div className="instruments-body">
        <h2 id="return-trace">Replay the maintenance log</h2>
        <p>The copied repair uses <code>scores / Q.shape[0]</code>. It matches the reference with four towers and a key width of sixteen.</p>
        <fieldset className="signal-prediction">
          <legend>Change one input</legend>
          <div className="trial-actions">
            {TESTS.map(({ id, label }) => (
              <button key={id} type="button" className="forge-run" aria-pressed={id === testId} onClick={() => setTestId(id)}>{label}</button>
            ))}
          </div>
        </fieldset>
        <p>{test.towers} towers · key width {test.width}.</p>
        {revealed ? (
          <p role="status" className="trace-result">
            {revealed.actualMatch ? 'The copied repair matches.' : 'The copied repair diverges.'}{' '}
            {revealed.predictedMatch === revealed.actualMatch ? 'Your prediction matched the trace.' : 'Compare the copied and expected weights.'}
          </p>
        ) : (
          <fieldset className="signal-prediction">
            <legend>Will the copied repair still match?</legend>
            <div className="trial-actions">
              <button type="button" className="forge-run" onClick={() => reveal(true)}>It will match</button>
              <button type="button" className="forge-run" onClick={() => reveal(false)}>It will diverge</button>
            </div>
          </fieldset>
        )}
        <table className="signal-table">
          <caption>{revealed ? 'New trace' : 'Original trace'} · {displayed.towers} towers · key width {displayed.width}</caption>
          <thead><tr><th scope="col">Tower</th><th scope="col">Copied repair</th><th scope="col">Reference</th></tr></thead>
          <tbody>{copied.map(({ tower, weight }, index) => (
            <tr key={tower}><th scope="row">{tower}</th><td>{(weight * 100).toFixed(1)}%</td><td>{(expected[index].weight * 100).toFixed(1)}%</td></tr>
          ))}</tbody>
        </table>
      </div>
    </section>
  );
}
