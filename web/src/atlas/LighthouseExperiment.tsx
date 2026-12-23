import { useState } from 'react';
import type { SignalPrediction } from './progress';

const WIDTHS = [4, 8, 12, 16];
const QUERY = [1, -1, 1, -1, 0.5, 1, -0.5, 1, -1, 0.5, 1, 1, 0.5, -1, -1, 1];
const KEYS = [
  [0, 1, 1, 0, 0.5, 0, -0.5, 0, 1, 0, 1, 0, 0.5, 0, -1, 0],
  [1, -1, 0, 0, 1, 1, -1, 1, -1, 1, 1, 0, 1, -1, 0, 1],
  [1, 0, 0, 0, 0, 0, 1, 1, 0, -1, 1, -1, -1, 0, 1, 1],
  [0, 0, 0, 1, 1, -1, 0, 1, 0, 1, 0, 0, 1, 1, 0, 1],
];
const TOWERS = ['A', 'B', 'C', 'D'];

export function readSignals(width: number, divisor = 1, towers = KEYS.length) {
  const scores = KEYS.slice(0, towers).map((key) =>
    QUERY.slice(0, width).reduce((total, value, index) => total + value * key[index], 0));
  const peak = Math.max(...scores);
  const exponentials = scores.map((score) => Math.exp((score - peak) / divisor));
  const total = exponentials.reduce((sum, value) => sum + value, 0);
  return scores.map((score, index) => ({
    tower: TOWERS[index],
    score,
    weight: exponentials[index] / total,
  }));
}

type Signals = ReturnType<typeof readSignals>;

function Harbor({ signals, restored }: { signals: Signals; restored: boolean }) {
  return (
    <svg className={'harbor-scene' + (restored ? ' restored' : '')} viewBox="0 0 600 286" aria-hidden="true">
      <defs>
        <linearGradient id="harbor-sky" x2="0" y2="1">
          <stop stopColor="#10243b" />
          <stop offset="1" stopColor="#274754" />
        </linearGradient>
        <linearGradient id="harbor-water" x2="0" y2="1">
          <stop stopColor="#162d3f" />
          <stop offset="1" stopColor="#101e31" />
        </linearGradient>
      </defs>
      <rect width="600" height="286" fill="url(#harbor-sky)" />
      <circle cx="482" cy="55" r="27" fill="#eedeb4" opacity=".84" />
      <path d="M0 145 48 110 100 132 158 102 207 136 242 128 304 153 376 109 407 122 448 103 490 130 557 95 600 117V219H0Z" fill="#36525d" />
      <path d="M0 166 78 143 150 161 223 140 310 170 396 146 490 157 556 133 600 144V235H0Z" fill="#223c4b" />
      <path d="M0 195Q160 178 290 198T600 185V286H0Z" fill="url(#harbor-water)" />
      <path d="M0 225H85M103 228H154M243 241H318M421 213H470M472 253H582M268 267H315M12 265H118M493 223H559" stroke="#719492" opacity=".32" strokeLinecap="round" />
      {[55, 171, 429, 545].map((x, index) => {
        const weight = signals[index].weight;
        return (
          <g key={x}>
            <path d={`M${x} 126 L300 99`} stroke="#f1ce78" strokeWidth={1 + 6 * weight} opacity={0.14 + 0.81 * weight} className="signal-beam" />
            <path d={`M${x - 25} 205l13 -23 19 -5 18 28z`} fill="#324954" />
            <path d={`M${x - 10} 190l4 -57h12l4 57z`} fill="#82928b" stroke="#101e31" strokeWidth="2" />
            <path d={`M${x - 9} 135v-14h18v14z M${x - 12} 121l12 -10 12 10z`} fill="#192c39" stroke="#a7a48c" strokeWidth="1.4" />
            <circle cx={x} cy="127" r="3.4" fill="#ffe29a" opacity={0.4 + 0.6 * weight} />
            <text x={x} y="226" fill="#ece3c9" textAnchor="middle">{TOWERS[index]}</text>
          </g>
        );
      })}
      {restored && <path d="M300 99 532 252 555 235Z" fill="#f2ce7b" opacity=".32" />}
      <path d="M182 266 220 226 265 214 308 210 366 226 382 248 331 262 279 266 240 285Z" fill="#63746d" stroke="#a9a691" strokeWidth="1.5" />
      <path d="M275 225 283 113 317 113 325 225Z" fill="#d3c5a0" stroke="#192c39" strokeWidth="3" />
      <path d="M279 175h42l2 24h-46z" fill="#9f704e" />
      <path d="M292 225v-21a8 8 0 0 1 16 0v21z" fill="#203746" />
      <path d="M279 112V87h42v25z M271 87l29 -23 29 23z" fill="#203545" stroke="#dbbc75" strokeWidth="2" />
      <circle cx="300" cy="99" r={restored ? 8 : 4} fill={restored ? '#ffe2a0' : '#a89463'} />
      <g className="harbor-boat">
        <path d="M478 244h47l-8 8h-27z M499 244v-28l19 25h-19z" fill="#ead8ac" />
        <path d="M465 258h68" stroke="#8dacb0" opacity=".48" strokeLinecap="round" />
      </g>
    </svg>
  );
}

type Props = {
  restored: boolean;
  onPrediction: (prediction: SignalPrediction) => void;
  onTrace: () => void;
  onCalibration: () => void;
};

export default function LighthouseExperiment({ restored, onPrediction, onTrace, onCalibration }: Props) {
  const [width, setWidth] = useState(16);
  const [nextWidth, setNextWidth] = useState(4);
  const [last, setLast] = useState<SignalPrediction | null>(null);
  const [previewDivisor, setPreviewDivisor] = useState(1);
  const [previewing, setPreviewing] = useState(false);
  const signals = readSignals(width);
  const repaired = restored ? readSignals(width, Math.sqrt(width)) : null;
  const preview = previewing ? readSignals(width, previewDivisor) : null;
  const comparison = preview ?? repaired;

  function reveal(prediction: SignalPrediction['prediction']) {
    const before = Math.max(...signals.map(({ weight }) => weight));
    const after = Math.max(...readSignals(nextWidth).map(({ weight }) => weight));
    const observed = Math.abs(after - before) < 0.0001 ? 'same' : after > before ? 'grows' : 'shrinks';
    const result = { fromWidth: width, toWidth: nextWidth, prediction, observed } as const;
    setLast(result);
    setWidth(nextWidth);
    setNextWidth(width);
    onPrediction(result);
  }

  return (
    <section className="lighthouse-instruments" aria-labelledby="lighthouse-signals">
      <Harbor signals={comparison ?? signals} restored={restored} />
      <div className="instruments-body">
        <h2 id="lighthouse-signals">Read the towers</h2>
        <p>{restored
          ? 'The beams show the repaired receiver. Compare its weights with those of the original receiver as key width changes.'
          : 'Change the key width and predict what happens to the strongest beam.'}</p>
        <details className="signal-options">
          <summary>Choose a different test width</summary>
          <div className="width-control">
          <label htmlFor="signal-width">Next key width</label>
          <select id="signal-width" value={nextWidth} onChange={(event) => setNextWidth(Number(event.target.value))}>
            {WIDTHS.filter((choice) => choice !== width).map((choice) => <option key={choice} value={choice}>{choice} components</option>)}
          </select>
          </div>
        </details>
        <fieldset className="signal-prediction">
          <legend>From {width} to {nextWidth} components, what happens to the strongest raw beam?</legend>
          <div className="trial-actions">
            <button type="button" className="forge-run" onClick={() => reveal('grows')}>Grows</button>
            <button type="button" className="forge-run" onClick={() => reveal('shrinks')}>Shrinks</button>
            <button type="button" className="forge-run" onClick={() => reveal('same')}>Stays the same</button>
          </div>
        </fieldset>
        <p role="status" className="trace-result">{last && (
          <>At {last.toWidth} components, the strongest weight {last.observed === 'same' ? 'stayed the same' : last.observed === 'grows' ? 'grew' : 'shrank'}. {last.prediction === last.observed ? 'Your prediction matched this trace.' : 'Compare the new scores with the previous trace.'}</>
        )}</p>
        <div className="signal-calibration">
          <button type="button" className="forge-run" aria-pressed={previewing} onClick={() => {
            if (!previewing) onCalibration();
            setPreviewing(!previewing);
          }}>{previewing ? 'Close calibration dial' : 'Try the calibration dial'}</button>
          {previewing && (
            <>
              <label className="signal-dial">
                <span>Divide scores by <strong>{previewDivisor}</strong></span>
                <input type="range" min="1" max="8" step="1" value={previewDivisor}
                  onChange={(event) => setPreviewDivisor(Number(event.target.value))} />
              </label>
              <p>The preview keeps the towers in the same order. Watch how a larger divisor changes their weights, then change the key width and test the same setting again.</p>
            </>
          )}
        </div>
        <details open={Boolean(comparison)}>
          <summary>See the signal readings</summary>
          <table className="signal-table">
          <caption>Receiver trace · {width} components per key</caption>
          <thead><tr><th scope="col">Tower</th><th scope="col">Dot product</th><th scope="col">Raw weight</th>
            {comparison && <th scope="col">{preview ? 'Preview' : 'Repaired weight'}</th>}</tr></thead>
          <tbody>{signals.map(({ tower, score, weight }, index) => (
            <tr key={tower}>
              <th scope="row">{tower}</th><td>{score.toFixed(2)}</td>
              <td>{!comparison && <span className="signal-weight" aria-hidden="true"><i style={{ width: `${weight * 100}%` }} /></span>}{(weight * 100).toFixed(1)}%</td>
              {comparison && <td>{(comparison[index].weight * 100).toFixed(1)}%</td>}
            </tr>
          ))}</tbody>
          </table>
        </details>
        <details onToggle={(event) => { if (event.currentTarget.open) onTrace(); }}>
          <summary>Inspect a worked trace</summary>
          <p>Using the first four components, Tower B scores 2. The receiver multiplies [1, −1, 1, −1] by [1, −1, 0, 0] component by component and sums the products. Softmax turns all four scores into weights that add up to 1.</p>
          <p>For this sample, a wider key spreads the scores apart and makes the strongest weight larger. A different sample can behave differently.</p>
        </details>
      </div>
    </section>
  );
}
