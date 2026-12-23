import { useEffect, useRef, useState } from 'react';
import { CHAPTERS } from './campaign';
import type { ChapterId } from './campaign';

type Result = { passed: boolean; message: string };
type Submit = (result: Result) => void;
type Point = readonly [number, number];

function dot(a: Point, b: Point) {
  return a[0] * b[0] + a[1] * b[1];
}

function VectorGate({ report }: { report: Submit }) {
  const [x, setX] = useState(0);
  const [y, setY] = useState(1);
  const [calibrated, setCalibrated] = useState(false);
  const goals = calibrated ? [0, 5] : [5, 0];
  const readings = [dot([x, y], [2, 1]), dot([x, y], [-1, 2])];
  return (
    <>
      <p>{calibrated
        ? 'Aim both sliders. Set the ridge to 5 and the pass to 0.'
        : 'Move the East slider until the pass reads 5, then fire.'}</p>
      <div className="mission-controls">
        {[{ name: 'East', value: x, change: setX }, { name: 'North', value: y, change: setY }].slice(0, calibrated ? 2 : 1).map(({ name, value, change }) => (
          <label key={name} className="mission-range">
            <span>{name} coordinate <strong>{value}</strong></span>
            <input type="range" min="-3" max="3" value={value} onChange={(event) => change(Number(event.target.value))} />
          </label>
        ))}
      </div>
      <svg className="vector-scope" viewBox="0 0 244 124" aria-hidden="true">
        <path d="M17 62H227 M122 12V112" fill="none" stroke="#517068" />
        <circle cx="122" cy="62" r="44" fill="none" stroke="#38564e" strokeDasharray="3 5" />
        <path d="M122 62l32 -16 M122 62l-16 -32" fill="none" stroke="#7bad9f" strokeWidth="2" strokeDasharray="3 4" />
        <circle cx="122" cy="62" r="3" fill="#d1dfcb" />
        <line x1="122" y1="62" x2={122 + 16 * x} y2={62 - 16 * y} stroke="#f3bc71" strokeWidth="3" />
        <circle cx={122 + 16 * x} cy={62 - 16 * y} r="5" fill="#f3bc71" />
        <text x="158" y="51">Pass</text><text x="82" y="22">Ridge</text>
      </svg>
      <div className="mission-readouts">
        {['Pass receiver', 'Ridge receiver'].slice(0, calibrated ? 2 : 1).map((name, i) => (
          <div key={name} data-match={readings[i] === goals[i]}>
            <span>{name} · Target {goals[i]}</span>
            <strong>{readings[i]}</strong>
            <span>{readings[i] === goals[i] ? 'Aligned' : `Needs ${goals[i] - readings[i] > 0 ? '+' : ''}${goals[i] - readings[i]}`}</span>
          </div>
        ))}
      </div>
      <button className="atlas-primary" onClick={() => {
        const hits = readings.map((reading, i) => reading === goals[i]);
        if (!hits.every(Boolean)) {
          report({
            passed: false,
            message: !calibrated ? 'Keep moving East until the pass reads 5.'
              : `Adjust the ${hits[0] ? 'ridge receiver' : hits[1] ? 'pass receiver' : 'pass and ridge receivers'}. One move changes both readings.`,
          });
        } else if (!calibrated) {
          setCalibrated(true);
          report({ passed: false, message: 'Pass calibrated. Send the next pulse to the ridge.' });
        } else {
          report({ passed: true, message: 'Both receivers are calibrated. The Echo Archive is listening.' });
        }
      }}>Fire the beacon</button>
      <FieldNote title="How the receivers read your vector">
        {`The pass reads 2 × (${x}) + 1 × (${y}) = ${readings[0]}. This is a dot product. Multiply matching components and add the results.${calibrated ? ` The ridge uses different coefficients, −1 × (${x}) + 2 × (${y}) = ${readings[1]}.` : ''}`}
      </FieldNote>
    </>
  );
}

const ECHOES: { label: string; vector: Point }[] = [
  { label: 'Mountain', vector: [12, -4] },
  { label: 'Ferry', vector: [3, 1] },
  { label: 'Market', vector: [-1, 3] },
  { label: 'Harbor', vector: [2, 2] },
];

function EchoArchive({ report }: { report: Submit }) {
  const [selected, setSelected] = useState<number[]>([]);
  const [metric, setMetric] = useState<'cosine' | 'dot'>('dot');
  const [secondRequest, setSecondRequest] = useState(false);
  const query: Point = secondRequest ? [1, -1] : [1, 1];
  const sims = ECHOES.map(({ vector }) => dot(query, vector) / (Math.hypot(...query) * Math.hypot(...vector)));
  return (
    <>
      <p>{secondRequest ? 'The lighthouse sent a second request.' : 'The archive received a call for lighthouse bearings.'}{' '}
        Find the two echoes pointing closest to <strong>[{query.join(', ')}]</strong>.</p>
      <div className="echo-metrics" aria-label="Scanner mode">
        <button aria-pressed={metric === 'dot'} onClick={() => setMetric('dot')}>Raw dot product</button>
        <button aria-pressed={metric === 'cosine'} onClick={() => setMetric('cosine')}>Cosine similarity</button>
      </div>
      <div className="echo-choices">
        {ECHOES.map(({ label, vector }, i) => (
          <button type="button" key={label} aria-pressed={selected.includes(i)}
            disabled={selected.length === 2 && !selected.includes(i)}
            onClick={() => setSelected(selected.includes(i) ? selected.filter((index) => index !== i) : [...selected, i])}>
            <strong>{label}</strong><span>[{vector.join(', ')}]</span>
            <span>{metric === 'dot' ? `Dot product ${dot(query, vector)}` : `Cosine ${sims[i].toFixed(3)}`}</span>
          </button>
        ))}
      </div>
      <button className="atlas-primary" disabled={selected.length !== 2} onClick={() => {
        const top = sims.map((_, i) => i).sort((a, b) => sims[b] - sims[a]).slice(0, 2);
        const passed = top.every((i) => selected.includes(i));
        if (!passed) {
          const unexpected = selected.filter((i) => !top.includes(i)).map((i) => ECHOES[i].label).join(' and ');
          report({ passed, message: `Recheck ${unexpected}. A large dot product can come from a long vector. Change the scanner to cosine to compare directions.` });
        } else if (!secondRequest) {
          setSecondRequest(true);
          setSelected([]);
          report({ passed: false, message: 'First request matched. The query direction has changed. Which echoes move up the ranking?' });
        } else {
          report({ passed, message: 'Both requests matched. The archive has recovered the lighthouse bearings.' });
        }
      }}>Send the echoes</button>
      <FieldNote title="Why the strongest echo can mislead">
        Cosine similarity divides the dot product by both vectors’ lengths. On the first request, Mountain has a dot product of 8 and Harbor has 4. Harbor points exactly along the query, so cosine ranks it first. Search systems can use this comparison to retrieve embeddings that point in similar directions.
      </FieldNote>
    </>
  );
}

function RelayForge({ report }: { report: Submit }) {
  const [first, setFirst] = useState('update');
  const [second, setSecond] = useState('input');
  const [activeRun, setActiveRun] = useState(0);
  const runs = [{ input: 10, attention: 3, ffn: 2 }, { input: 7, attention: 0, ffn: 0 }];
  const traces = runs.map(({ input, attention, ffn }) => {
    const middle = (first === 'input' ? input : attention) + attention;
    const end = (second === 'middle' ? middle : input) + ffn;
    return { middle, end };
  });
  return (
    <>
      <p>The relay drops information when a stage goes silent. Choose which signal each bypass should carry, then run the fault test.</p>
      <div className="mission-controls">
        <label>Attention bypass <select value={first} onChange={(event) => setFirst(event.target.value)}>
          <option value="update">Attention update</option><option value="input">Signal entering attention</option>
        </select></label>
        <label>Feed-forward bypass <select value={second} onChange={(event) => setSecond(event.target.value)}>
          <option value="input">Original signal</option><option value="middle">Signal entering feed-forward</option>
        </select></label>
      </div>
      <div className="echo-metrics" aria-label="Relay test case">
        <button aria-pressed={activeRun === 0} onClick={() => setActiveRun(0)}>Normal operation</button>
        <button aria-pressed={activeRun === 1} onClick={() => setActiveRun(1)}>Cut both updates</button>
      </div>
      <div className="relay-trace" aria-label="Signal through the relay">
        <div><span>Input</span><strong>{runs[activeRun].input}</strong></div>
        <div><span>After attention</span><strong>{traces[activeRun].middle}</strong></div>
        <div><span>After feed-forward</span><strong>{traces[activeRun].end}</strong></div>
      </div>
      <details className="mission-note">
        <summary>Compare both test runs</summary>
        <table className="mission-table">
          <thead><tr><th scope="col">Input</th><th scope="col">Updates</th><th scope="col">Output</th><th scope="col">Target</th></tr></thead>
          <tbody>{runs.map((run, i) => <tr key={run.input}><td>{run.input}</td><td>{run.attention}, {run.ffn}</td><td>{traces[i].end}</td><td>{run.input + run.attention + run.ffn}</td></tr>)}</tbody>
        </table>
      </details>
      <button className="atlas-primary" onClick={() => {
        const passed = runs.every((run, i) => traces[i].middle === run.input + run.attention && traces[i].end === run.input + run.attention + run.ffn);
        const attentionBad = runs.some((run, i) => traces[i].middle !== run.input + run.attention);
        report({ passed, message: passed ? 'The relay preserves the signal even when both updates go silent. The capital hears you.'
          : attentionBad ? 'The first bypass loses the input when attention returns zero. Try the silent trace and make the first stage carry the original signal.'
          : 'The second bypass drops what attention added. Keep the signal arriving at the feed-forward stage.' });
      }}>Power the relay</button>
      <FieldNote title="What a residual connection preserves">
        A residual connection adds a sublayer’s update to that sublayer’s input. The second addition therefore starts from the updated stream. This relay uses scalars to isolate those additions. Actual Transformer blocks perform them on vectors and also apply normalization.
      </FieldNote>
    </>
  );
}

const POSITIONS = [0, 1, 2, 3];

function FieldNote({ title, children }: { title: string; children: string }) {
  return <details className="mission-note"><summary>{title}</summary><p>{children}</p></details>;
}

function Transmission({ report }: { report: Submit }) {
  const [open, setOpen] = useState(() => new Set(POSITIONS.flatMap((row) => POSITIONS.map((col) => row * POSITIONS.length + col))));
  const [receiver, setReceiver] = useState(1);
  const [futureValue, setFutureValue] = useState(8);
  const leaks = POSITIONS.flatMap((row) => POSITIONS.filter((col) => col > row && open.has(row * POSITIONS.length + col)));
  const blocked = POSITIONS.flatMap((row) => POSITIONS.filter((col) => col <= row && !open.has(row * POSITIONS.length + col)));
  const values = [2, 4, 6, futureValue];
  const received = values.filter((_, col) => open.has(receiver * POSITIONS.length + col));
  const output = received.length ? (received.reduce((sum, value) => sum + value, 0) / received.length).toFixed(2) : 'No signal';
  return (
    <>
      <p>Close channels to future signals. Each row should keep its own position and all earlier positions open.</p>
      <details className="mission-note">
        <summary>Test what a receiver hears</summary>
        <div className="mission-controls receiver-test">
        <label>Inspect receiver<select value={receiver} onChange={(event) => setReceiver(Number(event.target.value))}>
          {POSITIONS.map((row) => <option value={row} key={row}>Position {row + 1}</option>)}
        </select></label>
        <label className="mission-range"><span>Change signal 4 <strong>{futureValue}</strong></span>
          <input type="range" min="0" max="24" step="2" value={futureValue} onChange={(event) => setFutureValue(Number(event.target.value))} />
        </label>
        </div>
        <div className="relay-trace" aria-label="Decoder test output">
        <div><span>Receiver {receiver + 1} hears</span><strong>{received.length ? received.join(', ') : 'None'}</strong></div>
        <div><span>Equal-weight output</span><strong>{output}</strong></div>
        </div>
      </details>
      <table className="mission-table mask-grid">
        <caption>Receiver position × signal position</caption>
        <thead><tr><th scope="col">Hears</th>{POSITIONS.map((col) => <th key={col} scope="col">{col + 1}</th>)}</tr></thead>
        <tbody>{POSITIONS.map((row) => <tr key={row}>
          <th scope="row">{row + 1}</th>
          {POSITIONS.map((col) => {
            const cell = row * POSITIONS.length + col;
            return <td key={col}><button type="button" aria-label={`Position ${row + 1} hears signal ${col + 1}`}
              aria-pressed={open.has(cell)} onClick={() => setOpen((before) => {
                const next = new Set(before);
                if (next.has(cell)) next.delete(cell);
                else next.add(cell);
                return next;
              })}>{open.has(cell) ? 'Open' : 'Closed'}</button></td>;
          })}
        </tr>)}</tbody>
      </table>
      <button className="atlas-primary" onClick={() => {
        const passed = leaks.length === 0 && blocked.length === 0;
        report({ passed, message: passed ? 'The transmission is clear. Future signals can no longer change earlier outputs.'
          : `${leaks.length} future channels still open · ${blocked.length} required channels closed. Scan each row from left to right.` });
      }}>Transmit to the capital</button>
      <FieldNote title="Why decoders mask the future">
        A decoder predicts the next token using what has already arrived. With a causal mask, receiver 2 cannot see signal 4. The test uses equal attention scores so the output is an average of the open signals. A real attention head learns different weights over those allowed positions.
      </FieldNote>
    </>
  );
}

interface Props {
  id: Exclude<ChapterId, 'attention'>;
  completed: boolean;
  onComplete: () => void;
  onExit: () => void;
  onNext?: () => void;
}

export default function CampaignMission({ id, completed, onComplete, onExit, onNext }: Props) {
  const chapter = CHAPTERS.find((chapter) => chapter.id === id)!;
  const [result, setResult] = useState<Result | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const Puzzle = { 'linear-algebra': VectorGate, embeddings: EchoArchive, 'transformer-block': RelayForge, transformers: Transmission }[id];
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  function report(next: Result) {
    setResult(next);
    if (next.passed) onComplete();
  }

  return (
    <main className="campaign-mission" data-chapter={id}>
      <div className="campaign-mission-title">
        <button className="atlas-link" onClick={onExit}>← Expedition</button>
        <h1 ref={heading} tabIndex={-1}>{chapter.name}</h1>
      </div>
      <section className="mission-console" aria-label={chapter.name}>
        <Puzzle report={report} />
        <div className="mission-result" role="status">{result && <p data-passed={result.passed}>{result.message}</p>}</div>
        {completed && (onNext
          ? <button className="atlas-primary" onClick={onNext}>Continue expedition →</button>
          : <button className="atlas-primary" onClick={onExit}>View expedition ending →</button>)}
      </section>
    </main>
  );
}
