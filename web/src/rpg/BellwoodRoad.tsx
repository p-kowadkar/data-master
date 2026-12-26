import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { canTravel, explainRoad, initialCases, isRoadSpell, locations, roadQuests } from './bellwood';
import type { Clue, RoadPlace, RoadSave } from './bellwood';
import { Dialogue, SpellEditor } from './Dialogue';
import { Icon } from './Scene';
import type { useMagic, RoadReading, RoadSpell } from './magic';
import type { chime } from './music';
import './bellwood.css';

type RoadProps = {
  road: RoadSave;
  wisp: boolean;
  busy: boolean;
  setBusy: (busy: boolean) => void;
  cast: ReturnType<typeof useMagic>;
  play: typeof chime;
  travel: (place: RoadPlace) => void;
  clear: (id: RoadSpell) => void;
  clue: (clue: Clue) => void;
  drafts: Partial<Record<RoadSpell, string>>;
  draft: (id: RoadSpell, code: string) => void;
  onCoast: () => void;
  onCampaign: () => void;
};

function Route({ places, travel, disabled }: {
  places: RoadPlace[]; travel: RoadProps['travel']; disabled?: boolean;
}) {
  return <nav className="road-route" aria-label="Go to">
    {places.map(place =>
      <button className="text-btn" key={place} disabled={disabled} onClick={() => travel(place)}>
        {locations[place]}
      </button>)}
  </nav>;
}

function RoadScene({ place, wisp, lantern, won, children }: {
  place: RoadPlace; wisp: boolean; lantern: boolean; won?: boolean; children?: ReactNode;
}) {
  const background = place === 'inn' || place === 'bakery' ? 'inn'
    : place === 'sign' || place === 'tree' ? 'road' : 'camp';
  const figure = place === 'wagon' ? 'wagon' : place === 'toll' ? 'phantom' : place === 'fare' ? 'pip' : 'nia';
  return <div className={'battlefield bellwood-scene back-' + background + (won ? ' saved' : '')}>
    <div className="stage-actors" aria-hidden="true">
      <div className="actor player">
        <div className="sprite hero-sprite" />
        {wisp && <i className="wisp" />}
        {lantern && <i className="paper-lantern">✦</i>}
      </div>
      <div className={'actor road-figure figure-' + figure}>
        <div className={'road-sprite ' + figure} />
      </div>
    </div>
    {children && <div className="scene-choices">{children}</div>}
    {place === 'sign' && <span className="stage-sign" aria-hidden="true"><Icon name="arrow" /></span>}
    {place === 'lamps' && won && <div className="lit-caravan" aria-hidden="true">{['left', 'middle', 'right'].map(light =>
      <span key={light} className={light}>✦</span>)}</div>}
    {won && <span className="road-victory" aria-hidden="true"><Icon name="check" /></span>}
  </div>;
}

function Go({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return <button className="cast-btn" onClick={onClick}>{children}<Icon name="arrow" /></button>;
}

function RoadHub(props: RoadProps) {
  const { road, travel, clue, wisp, onCoast, play } = props;
  const { place, cleared, clues } = road;
  const [line, setLine] = useState('');
  const news = useRef<HTMLParagraphElement>(null);
  const withLantern = clues.includes('lantern');
  const saved = cleared.includes('toll');

  function discover(item: Clue, message: string) {
    clue(item);
    play('find');
    setLine(message);
  }

  let choices: ReactNode;
  let dialogue: ReactNode;
  if (place === 'inn') {
    choices = <>
      <button onClick={() => discover('boot', 'A fox tag is tied to the boot. It matches the caravan that left for the old ford.')}>Inspect the boot</button>
      <button onClick={() => {
        if (wisp) discover('drawing', 'The wisp lights a drawing under the table. It shows a wagon with the name Arin torn off.');
        else setLine('Nia follows the last wagon to Bellwood. The innkeeper saw it heading toward the old ford.');
      }}>Talk to Nia</button>
      <button onClick={() => discover('drawing', 'A drawing under the table appears in the stew’s reflection. It shows a wagon and a half-torn name.')}>Look in the stew</button>
    </>;
    dialogue = <>
      <p role="status">{line || (saved
        ? 'The caravan is home. The baker has put aside a loaf for any traveler who takes the second delivery.'
        : '“Please tell me there were two.” Nia points at a single muddy boot. The bell rang, her brother’s chair emptied, and one boot disappeared.')}</p>
      <div className="road-actions">
        <Go onClick={() => travel(cleared.includes('sign') ? 'camp' : 'sign')}>
          {cleared.includes('sign') ? 'Return to camp' : 'Follow the wagon'}
        </Go>
        {saved && <button className="text-btn" onClick={() => travel('bakery')}>Visit the baker</button>}
        <button className="text-btn" onClick={onCoast}>Sail to the Attention Route</button>
      </div>
    </>;
  } else if (place === 'camp') {
    const camp: RoadPlace[] = ['tree', 'lamps', 'fare', 'toll'];
    if (canTravel('wagon', road)) camp.push('wagon');
    choices = camp.map(destination => <button key={destination} onClick={() => travel(destination)}>{locations[destination]}</button>);
    dialogue = <>
      <p>{saved ? 'The restored caravan lights the path. The gate and the roadside spells are yours to revisit.'
        : 'Nia found the convoy. The collector is charging twice and wagons disappear at the gate. Practice with the campers or take on the keeper now.'}</p>
      <details className="case-review">
        <summary>Travel from camp</summary>
        <Route places={['inn', 'sign', ...camp, ...(saved ? ['launch' as const] : [])]} travel={travel} />
      </details>
    </>;
  } else if (place === 'wagon') {
    choices = <button onClick={() => discover('lantern', 'Nia traces Arin’s name in the missing passenger ledger. She hangs his paper lantern beside yours.')}>Open the hidden ledger</button>;
    dialogue = <>
      <p role="status" ref={news} tabIndex={-1}>{line || (withLantern ? 'Your paper lantern still shines beside the wagon. Arin’s name is safe in the ledger.'
        : 'The drawing and the carved name match. A wagon appears in the trees. Its passenger ledger has a torn corner.')}</p>
      {!withLantern && <div className="road-actions"><Go onClick={() => {
        discover('lantern', 'You keep Arin’s paper lantern. Nia folds the passenger ledger into her coat.');
        // The button goes once the lantern is found, so the keyboard goes to what Nia says about it.
        requestAnimationFrame(() => news.current?.focus({ preventScroll: true }));
      }}>Recover the lantern</Go></div>}
      <Route places={['camp', 'inn']} travel={travel} />
    </>;
  } else {
    choices = <button onClick={() => travel('bakery')}>Follow the smell of bread</button>;
    dialogue = <>
      <p><strong>Bellwood is open.</strong> Nia and Pip stand at the launch house. In a dark window, Nia sees her brother reflected beside the caravan. Then the second bell rings.</p>
      <div className="road-actions">
        <Go onClick={props.onCampaign}>Explore the Launchpad</Go>
        <button className="text-btn" onClick={() => travel('bakery')}>Help the baker</button>
      </div>
      <Route places={['camp', 'inn']} travel={travel} />
    </>;
  }

  return <>
    <RoadScene place={place} wisp={wisp} lantern={withLantern}>{choices}</RoadScene>
    <Dialogue speaker="Nia">{dialogue}</Dialogue>
  </>;
}

function CaseDisplay({ id, values, reading, index, onIndex }: {
  id: RoadSpell; values: RoadReading['values']; reading?: RoadReading;
  index: number; onIndex: (index: number) => void;
}) {
  const [traceAt, setTraceAt] = useState<number>();
  const trace = reading?.trace ?? [];
  if (id === 'sign') {
    const stops = values.stops as string[];
    return <div className="wagon-cards" aria-label="Wagon stops">{stops.map((stop, i) =>
      <button key={stop} aria-pressed={index === i} onClick={() => onIndex(i)} className={reading?.actual === stop ? 'chosen' : ''}>
        {stop}<small>{index === i ? 'index ' + i : i}</small>
      </button>
    )}</div>;
  }
  if (id === 'tree') {
    const owners = values.owners as Record<string, string>;
    return <div className="wagon-cards" aria-label="Tree register">{Object.entries(owners).map(([tag, name]) =>
      <div key={tag} className={values.tag === tag ? 'chosen' : ''}>{tag}<small>{name}</small></div>
    )}</div>;
  }
  if (id === 'lamps') {
    const lamps = values.lamps as number[];
    const calls = reading?.spoken.split('\n').filter(word => word === 'oil').length;
    return <div className="wagon-cards" aria-label="Wagon oil readings">
      {lamps.length ? lamps.map((lamp, i) => <div key={i} className={reading?.ok && lamp < Number(values.limit) ? 'chosen' : ''}>
        <span aria-hidden="true">{lamp < Number(values.limit) && !reading?.ok ? '◇' : '✦'} </span>{lamp}
        <small>{lamp < Number(values.limit) ? (reading?.ok ? 'refilled' : 'low') : 'enough'}</small>
      </div>) : <div>No wagons</div>}
      {calls !== undefined && <div>{calls}<small>oil calls</small></div>}
    </div>;
  }
  if (id === 'fare') return null;
  const arrivals = values.arrivals as string[];
  const fares = values.fares as Record<string, number>;
  const followsArrivals = trace.length === arrivals.length && trace.every((step, i) => step.tag === arrivals[i]);
  const visible = traceAt === undefined ? trace.length : traceAt + 1;
  return <>
    <div className="wagon-cards" aria-label="Toll ledger">
      {arrivals.length ? arrivals.map((tag, i) => {
        const charge = followsArrivals && i < visible ? trace[i].total - (trace[i - 1]?.total ?? 0) : undefined;
        const dispute = id === 'toll' && charge !== undefined && charge > 0 && arrivals.indexOf(tag) < i;
        return <div key={i} className={dispute ? 'disputed' : ''}>{tag}
          <small>{charge === undefined ? fares[tag] === undefined ? 'No fare' : fares[tag] + ' coins'
            : dispute ? '+' + charge + ' again' : '+' + charge + ' coins'}</small>
        </div>;
      }) : <div>No arrivals</div>}
      <div><strong>{trace[visible - 1]?.total ?? (traceAt === -1 ? 0 : '—')}</strong><small>Running total</small></div>
    </div>
    {trace.length > 0 && <div className="trace-controls">
      <button className="text-btn" onClick={() => setTraceAt(-1)}>Rewind ledger</button>
      {traceAt !== undefined && <button className="text-btn" aria-disabled={visible >= trace.length}
        onClick={() => { if (visible < trace.length) setTraceAt(traceAt + 1); }}>Next wagon</button>}
      {!followsArrivals && visible > 0 && <span>Spell visited {trace[visible - 1].tag}</span>}
    </div>}
  </>;
}

function RoadEncounter(props: RoadProps & { id: RoadSpell }) {
  const { id, road, wisp, play, travel, cast, busy, setBusy, clear, draft, drafts, clue } = props;
  const quest = roadQuests[id];
  const [won, setWon] = useState(false);
  const [help, setHelp] = useState(0);
  const [error, setError] = useState('');
  const [readings, setReadings] = useState<RoadReading[]>([]);
  const [turn, setTurn] = useState(0);
  const [index, setIndex] = useState(-1);
  const [tags, setTags] = useState(0);
  const [paper, setPaper] = useState<string[]>([]);
  const [viewPaper, setViewPaper] = useState(false);
  const [practice, setPractice] = useState(false);
  const [sample, setSample] = useState(0);
  const victory = useRef<HTMLParagraphElement>(null);
  // The spell editor is gone once the road is won, so the keyboard goes to what comes of it.
  useEffect(() => { if (won) victory.current?.focus({ preventScroll: true }); }, [won]);
  const reading = readings[turn];
  const sampleValues = [{ passengers: 4 }, { passengers: 0 }, { passengers: 1 }, { passengers: 6 }];
  const values = reading?.values ?? (id === 'fare' ? sampleValues[sample] : initialCases[id]);
  const code = drafts[id] ?? quest.starter;
  const inputs = Object.entries(values).map(([name, value]) => name + ' = ' + JSON.stringify(value)).join('\n');
  const next: RoadPlace = id === 'toll' ? 'launch' : id === 'bakery' ? 'inn' : 'camp';
  const neighbors: RoadPlace[] = id === 'sign' ? ['inn'] : ['camp', 'inn'];
  if (id === 'toll' && !won) neighbors.push('lamps', 'fare');
  if (id === 'tree' && canTravel('wagon', road)) neighbors.push('wagon');

  async function attempt(source: string, practiceCase?: number) {
    if (busy) return;
    setBusy(true);
    setError('');
    setReadings([]);
    setHelp(0);
    play('cast');
    try {
      const result = await cast({ quest: id, code: source, chapter: 'bellwood', case: practiceCase });
      setPractice(practiceCase !== undefined);
      if ('error' in result) {
        setError(result.error);
        play('miss');
      } else if ('roadReadings' in result) {
        setReadings(result.roadReadings);
        setTurn(result.roadReadings.length - 1);
        if (result.roadReadings.every(row => row.ok)) {
          play(practiceCase === undefined ? 'clear' : 'find');
          if (practiceCase === undefined) {
            clear(id);
            setWon(true);
          }
        } else play('miss');
      }
    } finally {
      setBusy(false);
    }
  }

  function inspectTag() {
    if (tags >= 1) {
      clue('arin');
      play('find');
    }
    setTags(tags + 1);
  }

  return <>
    <RoadScene place={id} wisp={wisp} lantern={road.clues.includes('lantern')} won={won}>
      {id === 'tree' && <button onClick={inspectTag}>Inspect the carved tag</button>}
    </RoadScene>
    <Dialogue hint={!won && <button className="hint-btn" disabled={busy} onClick={() => setHelp((help + 1) % 4)}>
      <Icon name="hint" />{['Hint', 'Another hint', 'Show spell', 'Back to spell'][help]}
    </button>}>
      {won ? <>
        <p ref={victory} tabIndex={-1}>{quest.victory}</p>
        <p className="insight"><strong>{quest.skill}</strong> · {quest.insight}</p>
        {id === 'tree' && tags > 0 && <p>{road.clues.includes('arin') ? 'Arin’s name is carved on the back.' : 'The carving continues around the back.'}</p>}
        <div className="road-actions"><Go onClick={() => travel(next)}>{id === 'toll' ? 'Enter the launch house' : 'Keep traveling'}</Go></div>
        {readings.length > 0 && <details className="case-review">
          <summary>Review tested wagons</summary>
          <CaseDisplay key={turn} id={id} values={values} reading={reading} index={index} onIndex={setIndex} />
          <p>Case {turn + 1} of {readings.length} · {reading.actual === '' ? 'Silent' : String(reading.actual)}</p>
          <CaseButtons count={readings.length} turn={turn} change={setTurn} />
        </details>}
      </> : <>
        <div role="status">
          {error ? <p>{error}</p> : reading ? <p>{reading.ok && practice ? 'Practice fare accepted. Cast the spell to test all wagons.' : explainRoad(id, reading)}</p> : <p>{quest.prompt}</p>}
          {id === 'tree' && tags > 0 && <p className="insight">{road.clues.includes('arin')
            ? 'Arin’s name is carved on the back.' : 'The carving continues around the back. Look again.'}</p>}
        </div>
        <div role="status">{help > 0 && (help === 3 ? <pre className="answer">{quest.answer}</pre> : <p className="insight">{quest.hints[help - 1]}</p>)}</div>
        <CaseDisplay key={turn + ':' + readings.length} id={id} values={values} reading={reading} index={index} onIndex={setIndex} />
        {readings.length > 1 && <CaseButtons count={readings.length} turn={turn} change={setTurn} />}
        {id === 'fare' && <div className="fare-practice">
          <label>Passengers <select disabled={busy} value={sample} onChange={event => {
            setSample(Number(event.target.value)); setReadings([]);
          }}>{sampleValues.map(({ passengers }, i) => <option value={i} key={passengers}>{passengers}</option>)}</select></label>
          <button className="text-btn" aria-disabled={busy} onClick={() => void attempt(code, sample)}>Try this wagon</button>
          {reading && <span>Till received <strong>{reading.actual === null ? 'nothing' : String(reading.actual)}</strong></span>}
        </div>}
        {id === 'toll' && <details className="case-review" onToggle={event => setViewPaper(event.currentTarget.open)}>
          <summary>Try Sage’s paper tokens</summary>
          {viewPaper && <>
            <p>Mark each wagon paid once. Tapping the same fox again leaves the set unchanged.</p>
            <div className="paper-controls">
              {['fox', 'owl', 'fox'].map((tag, i) => <button key={i} aria-label={'Mark ' + tag + ' token ' + (i + 1)}
                onClick={() => setPaper(marked => marked.includes(tag) ? marked : [...marked, tag])}>{tag}</button>)}
              <span role="status">Seen · {paper.join(', ') || 'empty'}</span>
              <button className="text-btn" onClick={() => setPaper([])}>Clear tokens</button>
            </div>
          </>}
        </details>}
        <SpellEditor quest={{ id, starter: quest.starter }} busy={busy} inputs={inputs}
          cast={attempt} draft={code} onDraft={source => draft(id, source)} />
      </>}
      <Route places={neighbors.filter(place => canTravel(place, road))} travel={travel} disabled={busy} />
    </Dialogue>
  </>;
}

/** At either end the button that leads nowhere is dimmed, not disabled, so the keyboard stays on it. */
function CaseButtons({ count, turn, change }: { count: number; turn: number; change: (turn: number) => void }) {
  const last = turn + 1 >= count;
  return <div className="trace-controls" aria-label="Test case playback">
    <button className="text-btn" aria-disabled={!turn} onClick={() => { if (turn) change(turn - 1); }}>Previous case</button>
    <span>{turn + 1} / {count}</span>
    <button className="text-btn" aria-disabled={last} onClick={() => { if (!last) change(turn + 1); }}>Next case</button>
  </div>;
}

export default function BellwoodRoad(props: RoadProps) {
  const place = props.road.place;
  return isRoadSpell(place) ? <RoadEncounter key={place} {...props} id={place} /> : <RoadHub key={place} {...props} />;
}
