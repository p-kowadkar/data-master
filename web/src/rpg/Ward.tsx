import { useEffect, useRef, useState } from 'react';
import type { Stone, Training } from './magic';
import { Icon } from './Scene';

export function Gems({ values }: { values: number[] }) {
  return <span className="gems">{values.map((value, i) =>
    <i key={i} role="img" aria-label={value > 0.5 ? 'Lit' : 'Dark'} title={Math.round(100 * value) + '% brightness'}
      className={value > 0.5 ? 'lit' : ''} />)}</span>;
}

function InsideWard({ examples, close }: { examples: Stone[]; close: () => void }) {
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(true);
  // The button that opens this view goes with the old one, so the keyboard starts at the top of the new one.
  const top = useRef<HTMLParagraphElement>(null);
  useEffect(() => top.current?.focus(), []);
  const stone = examples[Number(left) * 2 + Number(right)];
  const count = stone.signals.length;
  return <>
    <p ref={top} tabIndex={-1}>Flip the gems. {count === 2
      ? 'One neuron lights up for at least one lit gem. The other lights up for at most one. Both together signal a trap!'
      : count === 0 ? 'The ward balances the two gems equally and scores every pair at 50%. It calls a tie a trap.'
      : 'Training adjusted how strongly each neuron responds to the gems. The ward combines those signals into a trap score.'}</p>
    <div className="probe">
      <button onClick={() => setLeft(!left)} aria-pressed={left}><Gems values={[Number(left)]} />Left</button>
      <button onClick={() => setRight(!right)} aria-pressed={right}><Gems values={[Number(right)]} />Right</button>
      {count > 0 && <span>Hidden neurons<Gems values={stone.signals.map(v => Number(v > 0))} /></span>}
      <strong role="status">Trap score {Math.round(stone.score * 100)}% · {stone.trap ? 'Trap' : 'Safe'}</strong>
    </div>
    <button className="text-btn" onClick={close}>Back to the fight</button>
  </>;
}

export function Ward({ busy, train, onWin, onMiss, step, advance }: {
  busy: boolean; train: (hidden: number) => Promise<Training | undefined>; onWin: () => void; onMiss: () => void;
  step: number; advance: () => void;
}) {
  const [hidden, setHidden] = useState(0);
  const [report, setReport] = useState<Training>();
  const [trained, setTrained] = useState(0);
  const [scanned, setScanned] = useState(false);
  const [wrong, setWrong] = useState(false);
  const [inside, setInside] = useState(false);
  const trials = report?.trials;
  const correct = trials?.filter(t => t.trap === t.actual).length;
  const row = report && correct === trials?.length ? report.bridge[step] : undefined;
  const line = useRef<HTMLParagraphElement>(null);
  const crossing = Boolean(row);
  // Training that works swaps the controls for the bridge, so the keyboard goes to the news.
  useEffect(() => { if (crossing) line.current?.focus({ preventScroll: true }); }, [crossing]);
  // Coming back out puts the keyboard on the button that led in.
  const door = useRef<HTMLButtonElement>(null);
  const visited = useRef(false);
  useEffect(() => {
    if (!inside && visited.current) door.current?.focus();
    visited.current = inside;
  }, [inside]);

  function cross(stone: Stone) {
    // The bridge itself uses its physical rule, independent of predictions.
    if ((stone.gems[0] > 0.5) !== (stone.gems[1] > 0.5)) {
      onMiss();
      setWrong(true);
    } else if (step === 2) onWin();
    else {
      advance();
      setScanned(false);
      setWrong(false);
    }
  }

  if (inside && report) return <InsideWard examples={report.examples} close={() => setInside(false)} />;
  const inspect = report && <button className="text-btn" ref={door} onClick={() => setInside(true)}>Inside the ward</button>;

  if (row) return <>
    <p role="status" ref={line} tabIndex={-1}>{wrong ? 'Spikes! I pulled you back. Look for two gems that match.' :
      step === 0 ? <><strong>4/4 on new stones!</strong> The ward got them all right, and it had never seen them before. Now scan the bridge and step on a safe stone.</> :
      step === 1 ? 'Good footing. Two more rows to reach the general!' : 'One last step! Strike his armor from the safe stone.'}</p>
    <div className="bridge">
      <span>Row {step + 1} / 3</span>
      {row.map((stone, i) => <button key={i} className="stone" onClick={() => cross(stone)}>
        <Gems values={stone.gems} />
        {scanned ? stone.trap ? 'Trap' : 'Safe' : 'Step ' + (i + 1)}
      </button>)}
      <button className="cast-btn" aria-disabled={scanned} onClick={() => setScanned(true)}>
        <Icon name="wand" />{scanned ? 'Scanned' : 'Scan stones'}
      </button>
    </div>
    {inspect}
  </>;

  return <>
    <p role="status" ref={line}>{trials ?
      <><strong>{correct}/4 with {trained} hidden {trained === 1 ? 'neuron' : 'neurons'}.</strong> {trained === 0
        ? 'On its own, the ward just adds up the two gems, and that can’t tell safe from trap. A hidden neuron is a little helper that watches for one pattern, like “both gems are lit”. Add some.'
        : 'Your one helper learned that two lit gems are safe. It missed that two dark gems are safe too. Add another helper, then train again.'}</> :
      <>Traptrix hid traps on the bridge! Look at the four stones below. Two gems the same means safe. One lit and one dark means a trap.<br />
        Nobody will tell my ward that rule. It is a <strong>neural network</strong>: it guesses, sees its mistakes, and adjusts itself until it guesses better.
        Train it on these stones, and we’ll test it on four new ones.</>}
    </p>
    <div className="samples">
      {trials ? trials.map(({ gems, actual, trap }, i) =>
        <div key={i} className={trap !== actual ? 'mistake' : ''}><Gems values={gems} />
          {trap === actual ? (trap ? 'Trap ✓' : 'Safe ✓') : trap ? 'Missed safe' : 'Missed trap'}</div>) :
        [[0,0], [0,1], [1,0], [1,1]].map((pair, i) =>
          <div key={i}><Gems values={pair} />{pair[0] === pair[1] ? 'Safe' : 'Trap'}</div>)}
    </div>
    <div className="train-control">
      <div className="neuron-control"><span>Hidden neurons</span>
        <button aria-label="Remove neuron" aria-disabled={!hidden || busy}
          onClick={() => { if (hidden && !busy) setHidden(hidden - 1); }}>−</button>
        <b>{hidden}</b>
        <button aria-label="Add neuron" aria-disabled={hidden === 4 || busy}
          onClick={() => { if (hidden < 4 && !busy) setHidden(hidden + 1); }}>+</button>
      </div>
      <button className="cast-btn" aria-disabled={busy} onClick={async () => {
        if (busy) return;
        const result = await train(hidden);
        if (result) { setReport(result); setTrained(hidden); }
      }}><Icon name="wand" />{busy ? 'Training…' : trials ? 'Retrain ward' : 'Train ward'}</button>
    </div>
    {inspect}
  </>;
}
