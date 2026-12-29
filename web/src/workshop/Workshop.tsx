import { useEffect, useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { lessons, regions } from '../campaign/content';
import type { Lesson } from '../campaign/content';
import { coded } from '../rpg/Dialogue';
import { useMagic } from '../rpg/magic';
import type { WorkshopCheck } from '../rpg/magic';
import { findScroll, patrols, pythonValue } from './exercises';
import type { Exercise, Fixture } from './exercises';
import { keepFile, loadRecords, writeRecord } from './records';
import type { RecordEntry } from './records';
import Apprentice from './Apprentice';
import './workshop.css';

type Props = {
  id?: string;
  onBack: () => void;
  onLibrary: (lesson: Lesson) => void;
  onEncounter: (id: string, verified: boolean) => void;
};

function inputText(exercise: Exercise, sample: Fixture) {
  return sample[0].map((value, i) => exercise.parameters[i] + ' = ' + pythonValue(value)).join('\n');
}

function Workbench({ lesson, exercise, record, onRecord, onEncounter, onLibrary }: {
  lesson: Lesson; exercise: Exercise; record?: RecordEntry;
  onRecord: (id: string, record: RecordEntry) => void;
  onEncounter: Props['onEncounter']; onLibrary: Props['onLibrary'];
}) {
  const cast = useMagic(false);
  const textArea = useRef<HTMLTextAreaElement>(null);
  const running = useRef(false);
  const alive = useRef(true);
  const [code, setCode] = useState(record?.code ?? exercise.starter);
  const [exampleOpen, showExample] = useState(false);
  const [worked, reveal] = useState(false);
  const [mode, setMode] = useState<'example' | 'verify'>();
  const [result, setResult] = useState<{ error: string } | { checks: WorkshopCheck[] }>();
  const [busy, setBusy] = useState(false);
  const [share, setShare] = useState(false);
  const [example] = exercise.cases;
  const verified = mode === 'verify' && result && 'checks' in result &&
    result.checks.length === exercise.cases.length && result.checks.every(check => check.ok);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  // Only some story quests take this same spell. The quests are loaded once there is one to carry.
  const returning = exercise.id.startsWith('return-');
  const solved = !returning && Boolean(record?.solved);
  const [carries, setCarries] = useState(false);
  useEffect(() => {
    if (!solved) return;
    import('../campaign/repairs').then(({ repairs }) => {
      if (alive.current) setCarries(Boolean(repairs.get(lesson.id)?.carries));
    }).catch(() => {});
  }, [solved, lesson.id]);

  async function run(next: 'example' | 'verify') {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setMode(next);
    setResult(undefined);
    try {
      const fixtures = next === 'example' ? [example] : exercise.cases;
      const response = await cast({ chapter: 'workshop', code, parameters: exercise.parameters, cases: fixtures });
      if (!alive.current) return;
      if ('checks' in response) {
        setResult(response);
        if (next === 'verify' && response.checks.length === fixtures.length && response.checks.every(check => check.ok)) {
          onRecord(exercise.id, { code, solved: true, revealed: worked || Boolean(record?.revealed),
            verifiedCode: code, verifiedAt: new Date().toISOString() });
        }
      } else if ('error' in response) {
        setResult({ error: response.error });
      }
    } catch {
      if (alive.current) setResult({ error: 'The Workshop could not start Python. Try again.' });
    } finally {
      running.current = false;
      if (alive.current) setBusy(false);
    }
  }

  function edit(source: string) {
    setCode(source);
    setResult(undefined);
    onRecord(exercise.id, { ...record, code: source, solved: Boolean(record?.solved), revealed: Boolean(record?.revealed) });
  }

  function onKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      void run('verify');
      return;
    }
    if (event.key !== 'Enter' || busy) return;
    const editor = event.currentTarget;
    const before = code.slice(0, editor.selectionStart).split('\n').pop() ?? '';
    const indent = (before.match(/^ */)?.[0] ?? '') + (before.trimEnd().endsWith(':') ? '    ' : '');
    if (!indent) return;
    event.preventDefault();
    editor.setRangeText('\n' + indent, editor.selectionStart, editor.selectionEnd, 'end');
    edit(editor.value);
  }

  const shownCases = mode === 'example' ? [example] : exercise.cases;
  const url = new URL(window.location.href);
  url.hash = 'workshop/' + exercise.id;
  return <div className="workbench">
    <div className="bench-description">
      <p className="camp-topic">{lesson.topic}</p>
      <h2>{returning ? lesson.name + ' · Return patrol' : lesson.name}</h2>
      <p>{coded(exercise.task)}</p>
      <div className="bench-example"><strong>Example</strong><pre>{inputText(exercise, example)}</pre>
        <p>Expected <code>{pythonValue(example[1])}</code></p>
      </div>
      <details className="bench-help">
        <summary>Python helpers and hints</summary>
        <p>Keep the function header. Return a result from <code>solve</code>. The Workshop provides familiar helpers like <code>len</code>,
          {' '}<code>zip</code>, <code>sum</code>, <code>sorted</code>, <code>exp</code>, <code>log</code> and <code>sqrt</code> directly. It has no <code>import</code>, <code>print</code> or second function.</p>
        <button className="academy-btn" onClick={() => {
          reveal(!worked);
          if (!worked) onRecord(exercise.id, { ...record, code, revealed: true, solved: Boolean(record?.solved) });
        }}>{worked ? 'Hide worked example' : 'Show worked example'}</button>
        {worked && <pre>{exercise.solution}</pre>}
      </details>
    </div>
    <div className="bench-editor">
      <label htmlFor="workshop-code">Python solution</label>
      <textarea id="workshop-code" aria-label="Python solution" ref={textArea} value={code} spellCheck={false}
        readOnly={busy} wrap="off" maxLength={3600} autoCapitalize="off" autoCorrect="off"
        onChange={event => edit(event.target.value)} onKeyDown={onKey} />
      <div className="library-actions">
        <button className="academy-btn" aria-disabled={busy} onClick={() => void run('example')}>Try example</button>
        <button className="academy-btn bench-primary" aria-disabled={busy} onClick={() => void run('verify')}>
          {busy ? 'Running Python…' : 'Run all checks'}
        </button>
        <button className="academy-btn" disabled={busy} onClick={() => { edit(exercise.starter); textArea.current?.focus(); }}>Reset draft</button>
      </div>
      <div className="bench-feedback" aria-live="polite">
        {busy && <p>Checking your spell in local Python.</p>}
        {result && 'error' in result && <p role="alert">{result.error}</p>}
        {result && 'checks' in result && <>
          <p><strong>{verified ? 'Verified spell' : result.checks.filter(check => check.ok).length + ' / ' + result.checks.length + ' cases passed'}</strong></p>
          {result.checks.map((check, i) => <details key={i} open={!check.ok || mode === 'example' || undefined}>
            <summary>{check.ok ? 'Pass' : 'Review'} · {i === 0 ? 'Example' : 'Additional case ' + i}</summary>
            <pre>{inputText(exercise, shownCases[i])}</pre>
            <p>Expected <code>{pythonValue(shownCases[i][1])}</code></p>
            <p>{check.error ? (/^[A-Z].*\.$/.test(check.error) ? '' : 'Python says ') + check.error : 'Returned ' + check.actual}</p>
          </details>)}
        </>}
      </div>
      <div className="library-actions bench-travel">
        <button className="academy-btn" onClick={() => onLibrary(lesson)}>Read the lesson</button>
        <button className="academy-btn" onClick={() => onEncounter(lesson.id, carries)}>
          {carries ? 'Carry verified spell into the story' : 'Play the encounter'}
        </button>
        {record?.verifiedCode && <button className="academy-btn" onClick={() =>
          keepFile('atlas-' + exercise.id + '.py', record.verifiedCode + '\n')}>Download verified spell</button>}
        <button className="academy-btn" onClick={() => showExample(!exampleOpen)}>
          {exampleOpen ? 'Hide challenge link' : 'Share this challenge'}
        </button>
      </div>
      {exampleOpen && <div className="bench-share">
        <label htmlFor="workshop-link">Challenge link</label>
        <input id="workshop-link" value={url.href} readOnly onFocus={event => event.target.select()} />
        <button className="academy-btn" onClick={async () => {
          try { await navigator.clipboard.writeText(url.href); setShare(true); } catch { /* The link remains selectable. */ }
        }}>{share ? 'Copied' : 'Copy link'}</button>
      </div>}
    </div>
  </div>;
}

export default function Workshop({ id, onBack, onLibrary, onEncounter }: Props) {
  const [selected, select] = useState(id && (['apprentice', 'patrols'].includes(id) || findScroll(id)) ? id : '');
  const [records, setRecords] = useState(loadRecords);
  const [query, setQuery] = useState('');
  const [region, chooseRegion] = useState('');
  const [unverified, requireUnverified] = useState(false);
  const lesson = lessons.find(entry => entry.id === selected.replace(/^return-/, ''));
  const exercise = findScroll(selected);
  const verifiedCount = Object.entries(records).filter(([id, entry]) => !id.startsWith('return-') && entry.solved).length;

  function save(id: string, entry: RecordEntry) {
    writeRecord(id, entry);
    setRecords(previous => ({ ...previous, [id]: entry }));
  }

  // The button that opened a view is not part of it, so the keyboard moves to the view's heading.
  const page = useRef<HTMLElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const heading = page.current?.querySelector<HTMLElement>(selected ? '.academy-main h2' : 'h1');
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
  }, [selected]);

  function open(target: string) {
    moved.current = true;
    select(target);
    const url = new URL(window.location.href);
    url.hash = target ? 'workshop/' + target : 'workshop';
    history.replaceState(null, '', url);
    window.scrollTo(0, 0);
  }

  function exportPortfolio() {
    const proven = Object.entries(records).filter(([, entry]) => entry.solved);
    const portfolio = proven.map(([key, entry]) => ({ lesson: key, code: entry.verifiedCode,
      verifiedAt: entry.verifiedAt, workedExampleOpened: entry.revealed,
      topic: lessons.find(item => item.id === key.replace(/^return-/, ''))?.topic }));
    keepFile('atlas-workshop-portfolio.json', JSON.stringify({ version: 1, portfolio }, null, 2), 'application/json');
  }

  const terms = query.toLowerCase().trim().split(/\s+/);
  const matches = lessons.filter(entry => (!region || entry.region === region) &&
    (!unverified || !records[entry.id]?.solved) && terms.every(term =>
      (entry.id + ' ' + entry.topic + ' ' + entry.name).toLowerCase().includes(term)));
  return <main className="academy atlas-workshop" ref={page}>
    <header className="academy-header">
      <div><p>AI Atlas</p><h1>The Workshop</h1></div>
      <button className="academy-btn" onClick={onBack}>Return to the game</button>
    </header>
    <div className="academy-main">
      {selected === 'patrols' ? <>
        <button className="academy-btn" onClick={() => open('')}>All coding challenges</button>
        <section className="apprentice-project">
          <h2>Return patrols</h2>
          <p>The old spell gets you back to the gate. A new condition tests whether you can adapt it. Return after two days for a recall check, or practice anytime.</p>
          <ul className="apprentice-modules">
            {[...patrols.keys()].map(key => {
              const id = key.replace(/^return-/, '');
              const title = lessons.find(item => item.id === id)?.name;
              const original = records[id];
              const revisit = records[key];
              const due = Date.parse(original?.verifiedAt ?? '') + 2 * 86400000;
              const delayed = revisit && !revisit.revealed && Date.parse(revisit.verifiedAt ?? '') >= due;
              const status = delayed ? 'Verified after a delay' : revisit?.solved ? 'Practice verified'
                : original?.solved && Date.now() >= due ? 'Ready for recall' : original?.solved ? 'Available for early practice' : 'Optional challenge';
              return <li key={key}><div><strong>{title}</strong><small>{id} · {status}</small></div>
                <button className="academy-btn" onClick={() => open(key)}>Start patrol</button>
              </li>;
            })}
          </ul>
        </section>
      </> : selected === 'apprentice' ? <>
        <button className="academy-btn" onClick={() => open('')}>All coding challenges</button>
        <Apprentice records={records} open={open} />
      </> : lesson && exercise ? <>
        <button className="academy-btn" onClick={() => open('')}>All coding challenges</button>
        <button className="academy-btn bench-apprentice-link" onClick={() => open('apprentice')}>Build your apprentice</button>
        {selected.startsWith('return-') && <button className="academy-btn bench-apprentice-link" onClick={() => open('patrols')}>Return patrols</button>}
        <Workbench key={selected} lesson={lesson} exercise={exercise} record={records[selected]}
          onRecord={save} onLibrary={onLibrary} onEncounter={onEncounter} />
      </> : <>
        <p>Sage has left a spell to write for every lesson. Test your code on more than one case and carry verified work into the story.</p>
        <div className="library-search">
          <label>Find a coding challenge<input type="search" placeholder="Try attention, optimization, or A.4" value={query}
            onChange={event => setQuery(event.target.value)} /></label>
          <label>Region<select value={region} onChange={event => chooseRegion(event.target.value)}>
            <option value="">Every region</option>
            {regions.map(entry => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
          </select></label>
        </div>
        <div className="bench-filters">
          <label><input type="checkbox" checked={unverified} onChange={event => requireUnverified(event.target.checked)} /> Show challenges still to verify</label>
          <span role="status">{matches.length} challenges · {verifiedCount} verified</span>
          {verifiedCount > 0 && <button className="academy-btn" onClick={exportPortfolio}>Export my portfolio</button>}
          <button className="academy-btn" onClick={() => open('apprentice')}>Build your apprentice</button>
          <button className="academy-btn" onClick={() => open('patrols')}>Return patrols</button>
        </div>
        {regions.map(entry => {
          const relevant = matches.filter(item => item.region === entry.id);
          return relevant.length ? <section className="library-region" key={entry.id}>
            <h2>{entry.name}</h2>
            <div>{relevant.map(item => <button key={item.id} onClick={() => open(item.id)}>
              <span>{item.id}</span> {item.topic} {records[item.id]?.solved && <small>Verified</small>}
            </button>)}</div>
          </section> : null;
        })}
        {!matches.length && <p>Try another topic or region.</p>}
      </>}
    </div>
  </main>;
}
